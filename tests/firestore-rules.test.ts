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
  serverTimestamp,
  setLogLevel,
  writeBatch,
  type Firestore,
} from "firebase/firestore";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { toPublic } from "@/lib/access";
import { EMPTY_WORK, pickPublic } from "@/lib/seized";
import { publicCasesOutOfDate, syncPublicCases } from "@/lib/seizedRepo";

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

  let visitor: Firestore, member: Firestore, other: Firestore, stopped: Firestore, stranger: Firestore, admin: Firestore;
  beforeAll(async () => {
    setLogLevel("silent");
    await seed("admins/admin", {});
    await seed("members/member", { active: { booleanValue: true }, name: { stringValue: "Aya" } });
    await seed("members/other", { active: { booleanValue: true }, name: { stringValue: "Omar" } });
    await seed("members/stopped", { active: { booleanValue: false }, name: { stringValue: "Omar" } });
    for (const c of FULL) {
      await seed(`${c}/x`, { name: { stringValue: "x" } });
      await seed(`public_${c}/x`, { name: { stringValue: "x" } });
    }
    [visitor, member, other, stopped, stranger, admin] = [null, "member", "other", "stopped", "stranger", "admin"].map(as);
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
    expect((await getDocs(collection(admin, "members"))).size).toBe(3);
    await denied(getDocs(collection(member, "members")));
    await denied(getDoc(doc(member, "members", "stopped")));
    expect((await getDoc(doc(member, "members", "member"))).exists()).toBe(true);
  });

  describe("seized shipments", () => {
    const FULL_COL = "seized_shipments";
    const PUBLIC = "public_seized_shipments";
    const wb = (n: number) => `JEG${String(n).padStart(12, "0")}`;
    const record = (id: string, over: object = {}) => ({
      waybill: id, secondWaybill: null, shipperAccount: "J0086000001", shipperName: null, agency: "Cairo AG", branch: "CA-Badr BR",
      scenario: "returned", details: "details", respondent: "Sam", ...EMPTY_WORK, submittedAt: serverTimestamp(),
      assigneeId: null, assigneeName: null, closedAt: null, ...over,
    });
    const register = (db: Firestore, id: string, over: object = {}, pubOver: object = {}) => {
      const b = writeBatch(db);
      b.set(doc(db, FULL_COL, id), record(id, over));
      b.set(doc(db, PUBLIC, id), { ...pickPublic(record(id, over)), ...pubOver });
      return b.commit();
    };
    const work = (db: Firestore, id: string, patch: object) => {
      const b = writeBatch(db);
      b.update(doc(db, FULL_COL, id), patch);
      const pub = pickPublic(patch);
      if (Object.keys(pub).length) b.update(doc(db, PUBLIC, id), pub);
      return b.commit();
    };
    const take = (db: Firestore, id: string, uid: string, name: string) => work(db, id, { assigneeId: uid, assigneeName: name });

    it("lets a branch register without signing in, once per shipment", async () => {
      await register(visitor, wb(1));
      await denied(register(visitor, wb(1)));
      await denied(register(member, wb(1)));
      await denied(register(admin, wb(1)));
      await register(member, wb(2));
    });

    it("refuses bad or pre-filled registrations", async () => {
      await denied(register(visitor, "JEG123"));
      for (const over of [
        { waybill: wb(9) }, { secondWaybill: wb(3) }, { shipperAccount: "unknown" }, { scenario: "x" }, { details: "" },
        { details: "x".repeat(2001) }, { status: "solved" }, { assigneeId: "member", assigneeName: "Aya" }, { submittedAt: new Date(2020, 1, 1) },
        { amountTaken: 5 }, { extra: 1 },
      ])
        await denied(register(visitor, wb(3), over));
      await denied(register(visitor, wb(3), {}, { branch: "other" }));
      await denied(register(visitor, wb(3), {}, { respondent: "leak" }));
      await denied(setDoc(doc(visitor, FULL_COL, wb(3)), record(wb(3))));
      await denied(setDoc(doc(visitor, PUBLIC, wb(3)), pickPublic(record(wb(3)))));
    });

    it("shows visitors the public copy only, and lets them change nothing", async () => {
      expect((await getDocs(collection(visitor, PUBLIC))).empty).toBe(false);
      for (const db of [visitor, stopped, stranger]) {
        await denied(getDocs(collection(db, FULL_COL)));
        await denied(work(db, wb(1), { status: "waiting_shipper" }));
        await denied(deleteDoc(doc(db, PUBLIC, wb(1))));
      }
      expect((await getDocs(collection(member, FULL_COL))).empty).toBe(false);
    });

    it("lets a member take a free case, work on it and give it back", async () => {
      await denied(work(member, wb(1), { status: "waiting_shipper" }));
      await denied(take(member, wb(1), "other", "Omar"));
      await denied(take(member, wb(1), "member", "Someone else"));
      await take(member, wb(1), "member", "Aya");
      await denied(take(other, wb(1), "other", "Omar"));
      await denied(work(other, wb(1), { status: "waiting_shipper" }));
      await work(member, wb(1), { ...EMPTY_WORK, status: "waiting_shipper", contracted: true, amountTaken: 500, receiverPhone: "01000000000" });
      await denied(work(member, wb(1), { amountTaken: -1 }));
      await denied(work(member, wb(1), { details: "rewritten" }));
      await denied(work(member, wb(1), { submittedAt: serverTimestamp() }));
      await work(member, wb(1), { assigneeId: null, assigneeName: null });
      await take(other, wb(1), "other", "Omar");
    });

    it("stamps the closing time once and clears it on reopening", async () => {
      await denied(work(other, wb(1), { status: "solved" }));
      await denied(work(other, wb(1), { status: "solved", closedAt: new Date(2020, 1, 1) }));
      await work(other, wb(1), { status: "solved", closedAt: serverTimestamp() });
      await denied(work(other, wb(1), { closedAt: serverTimestamp() }));
      await work(other, wb(1), { status: "not_solved" });
      await denied(work(other, wb(1), { status: "pending" }));
      await work(other, wb(1), { status: "pending", closedAt: null });
    });

    it("accepts work on a case whose public copy has no description yet, once the copy gets it", async () => {
      const text = { stringValue: "x" }, none = { nullValue: null };
      const old = {
        waybill: { stringValue: wb(7) }, secondWaybill: none, shipperAccount: none, agency: text, branch: text, scenario: { stringValue: "returned" },
        submittedAt: { timestampValue: "2026-12-26T05:49:00.123456Z" }, status: { stringValue: "pending" }, assigneeName: none, closedAt: none,
      };
      await seed(`${PUBLIC}/${wb(7)}`, old);
      await seed(`${FULL_COL}/${wb(7)}`, { ...old, details: text, respondent: text, shipperName: none, assigneeId: none, contracted: none, receiverPhone: none, shipperComment: none, receiverComment: none, amountTaken: none, codAmount: none, deductionParty: none });
      const claim = { assigneeId: "member", assigneeName: "Aya" };
      await denied(work(member, wb(7), claim));
      const b = writeBatch(member);
      b.update(doc(member, FULL_COL, wb(7)), claim);
      b.update(doc(member, PUBLIC, wb(7)), { assigneeName: "Aya", details: "x" });
      await b.commit();
      // Without a description again, any member's visit fills in every copy.
      await seed(`${PUBLIC}/${wb(7)}`, { ...old, assigneeName: { stringValue: "Aya" } });
      expect(await publicCasesOutOfDate(member)).toBe(true);
      await denied(syncPublicCases(visitor));
      expect(await syncPublicCases(member)).toBe(1);
      expect(await publicCasesOutOfDate(member)).toBe(false);
      expect(await syncPublicCases(admin)).toBe(0);
      expect((await getDoc(doc(visitor, PUBLIC, wb(7)))).data()?.details).toBe("x");
    });

    it("lets an admin hand cases to active members but not take them, and only an admin delete", async () => {
      await work(admin, wb(1), { assigneeId: null, assigneeName: null });
      await denied(take(admin, wb(1), "admin", "Admin"));
      await denied(take(admin, wb(1), "stopped", "Omar"));
      await denied(take(admin, wb(1), "nobody", "Omar"));
      await denied(take(admin, wb(1), "member", "Omar"));
      await take(admin, wb(1), "member", "Aya");
      await work(member, wb(1), { status: "waiting_shipper" });
      await take(admin, wb(1), "other", "Omar");
      await work(admin, wb(1), { status: "waiting_customer" });
      await denied(work(member, wb(1), { status: "pending" }));
      await denied(deleteDoc(doc(member, FULL_COL, wb(1))));
      const b = writeBatch(admin);
      for (const c of [FULL_COL, PUBLIC]) b.delete(doc(admin, c, wb(1)));
      await b.commit();
      expect((await getDoc(doc(visitor, PUBLIC, wb(1)))).exists()).toBe(false);
    });
  });
});
