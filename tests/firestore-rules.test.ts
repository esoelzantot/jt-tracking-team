import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import {
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  setDoc,
  setLogLevel,
  type Firestore,
} from "firebase/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { toPublic } from "@/lib/access";

// Runs only inside the emulator: npm run test:rules
const emulator = process.env.FIRESTORE_EMULATOR_HOST;
const PROJECT = "demo-jt";
const FULL = ["clients", "agents", "branches"] as const;

const sample = {
  clients: { name: "Shop", code: "J1", branchId: "b", agentId: "1", supportAgentId: null, notes: "private" },
  agents: { name: "Aya", gender: "female", hijab: true, status: "active", coverAgentId: null, phone: "0100", email: "a@example.com", formerIds: ["TMP-aya"] },
  branches: { name: "Giza", area: "GZ", agentIds: ["1"], avgShipmentsPerDay: 9, totalCustomers: 5, sheetAgentIds: ["1"] },
};

describe.skipIf(!emulator)("firestore.rules", () => {
  const apps: FirebaseApp[] = [];
  const as = (uid: string | null): Firestore => {
    const app = initializeApp({ projectId: PROJECT, apiKey: "demo" }, uid ?? "visitor");
    apps.push(app);
    const db = getFirestore(app);
    const [host, port] = emulator!.split(":");
    connectFirestoreEmulator(db, host, Number(port), uid ? { mockUserToken: { sub: uid } } : undefined);
    return db;
  };
  /** Writes past the rules, like the Firebase console. */
  const seed = async (path: string, fields: object) => {
    const res = await fetch(`http://${emulator}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`, {
      method: "PATCH",
      headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
      body: JSON.stringify({ fields }),
    });
    if (!res.ok) throw new Error(await res.text());
  };
  const denied = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: "permission-denied" });

  let visitor: Firestore, member: Firestore, stopped: Firestore, stranger: Firestore, admin: Firestore;
  beforeAll(async () => {
    setLogLevel("silent");
    await seed("admins/admin", {});
    await seed("members/member", { active: { booleanValue: true } });
    await seed("members/stopped", { active: { booleanValue: false } });
    for (const c of FULL) {
      await seed(`${c}/x`, { name: { stringValue: "x" } });
      await seed(`public_${c}/x`, { name: { stringValue: "x" } });
    }
    [visitor, member, stopped, stranger, admin] = [null, "member", "stopped", "stranger", "admin"].map(as);
  });
  afterAll(() => Promise.all(apps.map(deleteApp)));

  it("lets everyone read the public copies", async () => {
    for (const db of [visitor, member, stopped, stranger, admin])
      for (const c of FULL) expect((await getDocs(collection(db, `public_${c}`))).empty).toBe(false);
  });

  it("keeps the full data from visitors, stopped members and accounts nobody approved", async () => {
    for (const db of [visitor, stopped, stranger])
      for (const c of FULL) {
        await denied(getDocs(collection(db, c)));
        await denied(getDoc(doc(db, c, "x")));
      }
  });

  it("lets members and admins read the full data", async () => {
    for (const db of [member, admin]) for (const c of FULL) expect((await getDocs(collection(db, c))).empty).toBe(false);
  });

  it("lets only admins write", async () => {
    for (const db of [visitor, member, stopped, stranger])
      for (const c of FULL)
        for (const path of [c, `public_${c}`]) {
          await denied(setDoc(doc(db, path, "x"), { name: "y" }));
          await denied(deleteDoc(doc(db, path, "x")));
        }
    for (const c of FULL) {
      await setDoc(doc(admin, c, "y"), sample[c]);
      await setDoc(doc(admin, `public_${c}`, "y"), toPublic(c, sample[c]));
      await deleteDoc(doc(admin, `public_${c}`, "y"));
    }
  });

  it("refuses private fields in the public copies, even from an admin", async () => {
    for (const c of FULL) await denied(setDoc(doc(admin, `public_${c}`, "z"), sample[c]));
  });

  it("stops people from giving themselves access", async () => {
    for (const [db, uid] of [[stranger, "stranger"], [stopped, "stopped"], [member, "member"]] as const) {
      await denied(setDoc(doc(db, "members", uid), { active: true }));
      await denied(setDoc(doc(db, "admins", uid), {}));
    }
    await denied(setDoc(doc(admin, "admins", "stranger"), {}));
  });

  it("shows the member list to admins only, and each member their own record", async () => {
    expect((await getDocs(collection(admin, "members"))).size).toBe(2);
    await denied(getDocs(collection(member, "members")));
    await denied(getDoc(doc(member, "members", "stopped")));
    expect((await getDoc(doc(member, "members", "member"))).exists()).toBe(true);
  });
});
