import {
  collection,
  doc,
  getCountFromServer,
  getDocFromServer,
  getDocsFromServer,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  writeBatch,
  type DocumentData,
  type Firestore,
} from "firebase/firestore";
import { hasRole, type Role } from "./access";
import { firebaseEnabled, getFirebase } from "./firebase";
import { EMPTY_WORK, isClosed, pickPublic, type Assignee, type CaseWork, type NewSeizedCase, type SeizedCase } from "./seized";

/** The shipment already has a case; the first registration is the one that counts. */
export class DuplicateCaseError extends Error {}

export interface SeizedRepo {
  /** Viewers get the public copy: no phones, comments or amounts. */
  subscribe(role: Role, cb: (cases: SeizedCase[]) => void, onError: (e: Error) => void): () => void;
  /** Open to everyone, signed in or not. Throws DuplicateCaseError when the waybill is already there. */
  register(c: NewSeizedCase): Promise<void>;
  /** Gives the case to a member, or to nobody. Members can only take a free case themselves; admins choose any member. */
  assign(c: SeizedCase, to: Assignee | null): Promise<void>;
  save(c: SeizedCase, work: CaseWork): Promise<void>;
  remove(id: string): Promise<void>;
}

const COL = "seized_shipments";
const PUBLIC_COL = "public_seized_shipments";

/** Adds what older public copies are missing, and returns how many changed. Members and admins. */
export async function syncPublicCases(db: Firestore): Promise<number> {
  const [source, copy] = await Promise.all([COL, PUBLIC_COL].map((c) => getDocsFromServer(collection(db, c))));
  const details = new Map(copy.docs.map((d) => [d.id, d.data().details]));
  const stale = source.docs.filter((d) => details.get(d.id) !== d.data().details);
  // The rules look up the full case for every copy, and a batch may make only 20 lookups.
  for (let i = 0; i < stale.length; i += 10) {
    const batch = writeBatch(db);
    for (const d of stale.slice(i, i + 10)) batch.set(doc(db, PUBLIC_COL, d.id), pickPublic(d.data()));
    await batch.commit();
  }
  return stale.length;
}

/** Cheap check for public copies without a description: sorting by a field leaves out documents that don't have it. */
export async function publicCasesOutOfDate(db: Firestore): Promise<boolean> {
  const [all, described] = await Promise.all(
    [collection(db, COL), query(collection(db, PUBLIC_COL), orderBy("details"))].map(async (q) => (await getCountFromServer(q)).data().count),
  );
  return described < all;
}

const newRecord = (c: NewSeizedCase, now: unknown) => ({
  ...c,
  ...EMPTY_WORK,
  submittedAt: now,
  assigneeId: null,
  assigneeName: null,
  closedAt: null,
});
const assignment = (to: Assignee | null) => ({ assigneeId: to?.uid ?? null, assigneeName: to?.name ?? null });
/** Closing stamps the time, reopening clears it, and moving between the two final results keeps it. */
const closing = (c: SeizedCase, work: CaseWork, now: unknown) =>
  isClosed(work.status) === isClosed(c.status) ? {} : { closedAt: isClosed(work.status) ? now : null };

function firebaseSeized(): SeizedRepo {
  const { db } = getFirebase()!;
  const fromDoc = (id: string, data: DocumentData): SeizedCase => {
    const ms = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : null);
    return { ...data, id, submittedAt: ms(data.submittedAt) ?? Date.now(), closedAt: ms(data.closedAt) } as SeizedCase;
  };
  const update = async (c: SeizedCase, patch: object) => {
    const batch = writeBatch(db);
    batch.update(doc(db, COL, c.id), patch);
    // The description is always sent, because older public copies don't have it and would be refused.
    batch.update(doc(db, PUBLIC_COL, c.id), { ...pickPublic(patch), details: c.details });
    await batch.commit();
  };

  let checked = false;
  /** Cases registered before branches could read the description get it the first time the team opens the page. */
  const repairPublic = async () => {
    if (checked) return;
    checked = true;
    try {
      if (await publicCasesOutOfDate(db)) await syncPublicCases(db);
    } catch (e) {
      // The page works without it, and the next visit tries again.
      console.warn("Could not update the public copies of the cases", e);
    }
  };

  return {
    subscribe(role, cb, onError) {
      const isMember = hasRole(role, "member");
      if (isMember) void repairPublic();
      return onSnapshot(
        collection(db, isMember ? COL : PUBLIC_COL),
        (snap) => cb(snap.docs.map((d) => fromDoc(d.id, d.data({ serverTimestamps: "estimate" })))),
        onError,
      );
    },
    async register(c) {
      // Asking the server also fails fast without a connection, instead of waiting forever to save.
      const taken = async () => (await getDocFromServer(doc(db, PUBLIC_COL, c.waybill))).exists();
      if (await taken()) throw new DuplicateCaseError();
      const record = newRecord(c, serverTimestamp());
      const batch = writeBatch(db);
      batch.set(doc(db, COL, c.waybill), record);
      batch.set(doc(db, PUBLIC_COL, c.waybill), pickPublic(record));
      try {
        await batch.commit();
      } catch (e) {
        // Someone else registered it in the meantime.
        if (await taken()) throw new DuplicateCaseError();
        throw e;
      }
    },
    assign: (c, to) => update(c, assignment(to)),
    save: (c, work) => update(c, { ...work, ...closing(c, work, serverTimestamp()) }),
    async remove(id) {
      const batch = writeBatch(db);
      batch.delete(doc(db, COL, id));
      batch.delete(doc(db, PUBLIC_COL, id));
      await batch.commit();
    },
  };
}

const KEY = "jt-hub:seized";

function localSeized(): SeizedRepo {
  const listeners = new Set<(c: SeizedCase[]) => void>();
  const read = (): SeizedCase[] => {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "[]");
    } catch {
      return [];
    }
  };
  const write = (list: SeizedCase[]) => {
    localStorage.setItem(KEY, JSON.stringify(list));
    listeners.forEach((l) => l(list));
  };
  const patch = (id: string, p: object) => write(read().map((c) => (c.id === id ? { ...c, ...p } : c)));
  return {
    subscribe(role, cb) {
      const emit = (list: SeizedCase[]) => cb(hasRole(role, "member") ? list : list.map((c) => ({ ...pickPublic(c), id: c.id }) as SeizedCase));
      listeners.add(emit);
      emit(read());
      return () => listeners.delete(emit);
    },
    async register(c) {
      const list = read();
      if (list.some((x) => x.id === c.waybill)) throw new DuplicateCaseError();
      write([...list, { ...newRecord(c, Date.now()), id: c.waybill } as SeizedCase]);
    },
    assign: async (c, to) => patch(c.id, assignment(to)),
    save: async (c, work) => patch(c.id, { ...work, ...closing(c, work, Date.now()) }),
    remove: async (id) => write(read().filter((c) => c.id !== id)),
  };
}

let repo: SeizedRepo | null = null;
export const getSeizedRepo = () => (repo ??= firebaseEnabled ? firebaseSeized() : localSeized());
