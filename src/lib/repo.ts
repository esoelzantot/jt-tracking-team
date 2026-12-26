import {
  clearIndexedDbPersistence,
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocsFromServer,
  onSnapshot,
  setDoc,
  terminate,
  updateDoc,
  writeBatch,
  getDocs,
} from "firebase/firestore";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
} from "firebase/auth";
import { fromPublic, hasRole, publicDataset, sameRecord, toPublic, type Role } from "./access";
import { firebaseEnabled, getFirebase, withSecondaryAuth } from "./firebase";
import { syncPublicCases } from "./seizedRepo";
import type { Collection, Dataset, Member } from "./types";

export interface SessionUser {
  uid: string;
  email: string | null;
  /** "viewer" here means: signed in, but not (or no longer) a member. */
  role: Role;
  /** The name an admin gave this member. */
  name?: string;
  /** Set when the role couldn't be checked, e.g. no connection. */
  roleError?: string;
}

export interface NewMember {
  name: string;
  email: string;
  password: string;
}

export interface Repo {
  mode: "firebase" | "local";
  /** Viewers get the public copy (no phones, emails, notes or branch volumes); members and admins get everything. */
  subscribe(role: Role, cb: (data: Dataset) => void, onError?: (e: Error) => void): () => void;
  upsert<C extends Collection>(col: C, item: Dataset[C][number]): Promise<void>;
  remove(col: Collection, id: string): Promise<void>;
  /** Writes the whole dataset; when `replace` is true, docs missing from it are deleted. */
  bulkWrite(data: Dataset, replace: boolean): Promise<void>;
  onAuth(cb: (u: SessionUser | null) => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Brings the public search copy in line with the full data and returns how many records changed. */
  syncPublic(): Promise<number>;
  /** Cheap check for whether `syncPublic` is needed (first run, or an interrupted one). */
  publicOutOfDate(): Promise<boolean>;
  subscribeMembers(cb: (members: Member[]) => void, onError?: (e: Error) => void): () => void;
  addMember(m: NewMember): Promise<void>;
  setMemberActive(id: string, active: boolean): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
}

const COLS: Collection[] = ["clients", "agents", "branches"];
const empty = (): Dataset => ({ clients: [], agents: [], branches: [] });

const publicCol = (c: Collection) => `public_${c}`;
const byName = (a: Member, b: Member) => a.name.localeCompare(b.name);

/** Firestore rejects `undefined` values. */
const strip = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

// ---------------------------------------------------------------- Firebase
function firebaseRepo(): Repo {
  const { db, auth } = getFirebase()!;
  let leaving = false;

  type Op = { path: string; id: string; value: object | null };
  /** Every change to a record also updates its public copy, in the same batch. */
  const change = (col: Collection, id: string, value: object | null): Op[] => [
    { path: col, id, value: value && strip({ ...value, updatedAt: Date.now() }) },
    { path: publicCol(col), id, value: value && toPublic(col, value) },
  ];
  const commit = async (ops: Op[]) => {
    // Firestore batches are limited to 500 writes. An even size keeps a record and its public copy together.
    for (let i = 0; i < ops.length; i += 450) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + 450)) {
        const ref = doc(db, op.path, op.id);
        if (op.value) batch.set(ref, op.value);
        else batch.delete(ref);
      }
      await batch.commit();
    }
  };
  const accessOf = async (uid: string): Promise<Pick<SessionUser, "role" | "name">> => {
    if ((await getDoc(doc(db, "admins", uid))).exists()) return { role: "admin" };
    const m = (await getDoc(doc(db, "members", uid))).data();
    return m?.active === true ? { role: "member", name: m.name } : { role: "viewer" };
  };

  return {
    mode: "firebase",
    subscribe(role, cb, onError) {
      const full = hasRole(role, "member");
      const state = empty();
      const ready = new Set<Collection>();
      const unsubs = COLS.map((c) =>
        onSnapshot(
          collection(db, full ? c : publicCol(c)),
          (snap) => {
            (state[c] as unknown[]) = snap.docs.map((d) => (full ? { ...d.data(), id: d.id } : fromPublic(c, d.id, d.data())));
            ready.add(c);
            if (ready.size === COLS.length) cb({ ...state });
          },
          (e) => onError?.(e),
        ),
      );
      return () => unsubs.forEach((u) => u());
    },
    async upsert(col, item) {
      await commit(change(col, item.id, item));
    },
    async remove(col, id) {
      await commit(change(col, id, null));
    },
    async bulkWrite(data, replace) {
      const ops: Op[] = [];
      for (const c of COLS) {
        const ids = new Set(data[c].map((x) => x.id));
        for (const item of data[c]) ops.push(...change(c, item.id, item));
        if (replace) {
          const current = await getDocs(collection(db, c));
          current.docs.forEach((d) => !ids.has(d.id) && ops.push(...change(c, d.id, null)));
        }
      }
      await commit(ops);
    },
    onAuth(cb) {
      let latest = 0;
      return onAuthStateChanged(auth, async (u) => {
        if (leaving) return;
        const turn = ++latest;
        if (!u) return cb(null);
        const session: SessionUser = { uid: u.uid, email: u.email, role: "viewer" };
        try {
          Object.assign(session, await accessOf(u.uid));
        } catch (e) {
          session.roleError = (e as Error).message;
        }
        // Ignore the answer if someone signed in or out meanwhile.
        if (turn === latest) cb(session);
      });
    },
    async signIn(email, password) {
      await signInWithEmailAndPassword(auth, email, password);
    },
    async signOut() {
      leaving = true;
      try {
        await fbSignOut(auth);
        // The offline cache still holds phones and notes: remove it, so the next person on this
        // device can't read them. Clearing is refused while another tab has the app open.
        await terminate(db);
        await clearIndexedDbPersistence(db).catch(() => {});
      } finally {
        window.location.assign("/");
      }
    },
    async syncPublic() {
      const ops: Op[] = [];
      for (const c of COLS) {
        const [source, copy] = await Promise.all([
          getDocsFromServer(collection(db, c)),
          getDocsFromServer(collection(db, publicCol(c))),
        ]);
        const stale = new Map(copy.docs.map((d) => [d.id, d.data()]));
        for (const d of source.docs) {
          const value = toPublic(c, d.data());
          const old = stale.get(d.id);
          stale.delete(d.id);
          if (!old || !sameRecord(old, value)) ops.push({ path: publicCol(c), id: d.id, value });
        }
        for (const id of stale.keys()) ops.push({ path: publicCol(c), id, value: null });
      }
      await commit(ops);
      return ops.length + (await syncPublicCases(db));
    },
    async publicOutOfDate() {
      const counts = await Promise.all(
        COLS.flatMap((c) => [c, publicCol(c)]).map(async (p) => (await getCountFromServer(collection(db, p))).data().count),
      );
      return COLS.some((_, i) => counts[i * 2] !== counts[i * 2 + 1]);
    },
    subscribeMembers(cb, onError) {
      return onSnapshot(
        collection(db, "members"),
        (snap) => cb(snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Member).sort(byName)),
        (e) => onError?.(e),
      );
    },
    async addMember({ name, email, password }) {
      const uid = await withSecondaryAuth(async (second) => {
        try {
          return (await createUserWithEmailAndPassword(second, email, password)).user.uid;
        } catch (e) {
          if ((e as { code?: string }).code !== "auth/email-already-in-use") throw e;
          // The account exists already (e.g. an earlier attempt stopped half way): accept it only with its password.
          return (await signInWithEmailAndPassword(second, email, password)).user.uid;
        }
      });
      await setDoc(doc(db, "members", uid), { name, email, active: true, createdAt: Date.now() });
    },
    async setMemberActive(id, active) {
      await updateDoc(doc(db, "members", id), { active });
    },
    async sendPasswordReset(email) {
      await sendPasswordResetEmail(auth, email);
    },
  };
}

// ---------------------------------------------------------------- Local demo
const KEY = "jt-hub:data";
const AUTH_KEY = "jt-hub:session";
const MEMBERS_KEY = "jt-hub:members";

function localRepo(): Repo {
  const listeners = new Set<(d: Dataset) => void>();
  const authListeners = new Set<(u: SessionUser | null) => void>();
  const read = (): Dataset => {
    try {
      return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) || "{}") };
    } catch {
      return empty();
    }
  };
  const write = (d: Dataset) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(d));
    } catch {}
    listeners.forEach((l) => l(d));
  };
  const memberListeners = new Set<(m: Member[]) => void>();
  const readMembers = (): Member[] => {
    try {
      return JSON.parse(localStorage.getItem(MEMBERS_KEY) || "[]");
    } catch {
      return [];
    }
  };
  const writeMembers = (m: Member[]) => {
    localStorage.setItem(MEMBERS_KEY, JSON.stringify(m));
    memberListeners.forEach((l) => l([...m].sort(byName)));
  };
  /** Demo roles: an email added as a member signs in as that member, any other email is an admin. */
  const session = (): SessionUser | null => {
    try {
      const saved = JSON.parse(localStorage.getItem(AUTH_KEY) || "null") as { email: string } | null;
      if (!saved) return null;
      const m = readMembers().find((x) => x.email.toLowerCase() === saved.email.toLowerCase());
      return { uid: m?.id ?? "local", email: saved.email, name: m?.name, role: !m ? "admin" : m.active ? "member" : "viewer" };
    } catch {
      return null;
    }
  };

  return {
    mode: "local",
    subscribe(role, cb) {
      const emit = (d: Dataset) => cb(hasRole(role, "member") ? d : publicDataset(d));
      listeners.add(emit);
      emit(read());
      const onStorage = (e: StorageEvent) => e.key === KEY && emit(read());
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(emit);
        window.removeEventListener("storage", onStorage);
      };
    },
    async upsert(col, item) {
      const d = read();
      const list = d[col] as { id: string }[];
      const i = list.findIndex((x) => x.id === item.id);
      const next = { ...item, updatedAt: Date.now() };
      if (i >= 0) list[i] = next;
      else list.push(next);
      write(d);
    },
    async remove(col, id) {
      const d = read();
      (d[col] as { id: string }[]) = (d[col] as { id: string }[]).filter((x) => x.id !== id);
      write(d);
    },
    async bulkWrite(data, replace) {
      if (replace) return write(data);
      const d = read();
      for (const c of COLS) {
        const map = new Map((d[c] as { id: string }[]).map((x) => [x.id, x]));
        (data[c] as { id: string }[]).forEach((x) => map.set(x.id, x));
        (d[c] as unknown[]) = [...map.values()];
      }
      write(d);
    },
    onAuth(cb) {
      authListeners.add(cb);
      cb(session());
      return () => authListeners.delete(cb);
    },
    async signIn(email) {
      localStorage.setItem(AUTH_KEY, JSON.stringify({ email }));
      const u = session();
      authListeners.forEach((l) => l(u));
    },
    async signOut() {
      localStorage.removeItem(AUTH_KEY);
      authListeners.forEach((l) => l(null));
    },
    // The demo derives the public copy on read, so there is nothing to sync.
    syncPublic: async () => 0,
    publicOutOfDate: async () => false,
    subscribeMembers(cb) {
      memberListeners.add(cb);
      cb(readMembers().sort(byName));
      return () => memberListeners.delete(cb);
    },
    async addMember({ name, email }) {
      const rest = readMembers().filter((m) => m.email.toLowerCase() !== email.toLowerCase());
      writeMembers([...rest, { id: `local-${Date.now()}`, name, email, active: true, createdAt: Date.now() }]);
    },
    async setMemberActive(id, active) {
      writeMembers(readMembers().map((m) => (m.id === id ? { ...m, active } : m)));
    },
    sendPasswordReset: async () => {},
  };
}

let repo: Repo | null = null;
export const getRepo = () => (repo ??= firebaseEnabled ? firebaseRepo() : localRepo());
