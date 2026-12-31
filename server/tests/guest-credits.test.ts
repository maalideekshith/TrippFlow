import test, { after } from "node:test";
import assert from "node:assert/strict";
import type { Request, Response } from "express";

import { prisma } from "../src/config/prisma.js";
import { redis } from "../src/config/redis.js";
import {
  GUEST_INITIAL_CREDITS,
  InsufficientCoinsError,
  LOW_CREDIT_THRESHOLD,
  TRIP_COST,
  checkTripCoins,
  getCreditConfig,
} from "../src/services/coin.service.js";
import {
  authenticateAndConvertGuest,
  generateGuestToken,
  hashIp,
  hashToken,
  resolveOrCreateGuestSession,
} from "../src/services/guest.service.js";
import { generateTrip, TripGenerationInProgressError } from "../src/services/trip.service.js";
import { tripGraph } from "../src/graph/trip.graph.js";
import { requireRegisteredUser } from "../src/middleware/isAuth.js";
import { isAdmin } from "../src/middleware/isAdmin.js";
import { createTrip } from "../src/controllers/trip.controller.js";

after(() => {
  redis.disconnect(false);
});

// Lightweight in-memory Prisma store mirroring the User / GuestSession / Trip / TripCoinTransaction relations
function createMemoryDb() {
  let seq = 1;
  const nextId = (prefix: string) => `${prefix}_${seq++}`;

  const users = new Map<string, any>();
  const guestSessions = new Map<string, any>();
  const trips = new Map<string, any>();
  const transactions = new Map<string, any>();

  const pickUser = (u: any, select?: any) => {
    if (!u) return null;
    if (!select) return { ...u };
    const out: any = {};
    for (const k of Object.keys(select)) {
      if (select[k]) out[k] = u[k];
    }
    return out;
  };

  const tx: any = {
    user: {
      findUnique: async ({ where, select }: any) => {
        for (const u of users.values()) {
          if (where.id && u.id === where.id) return pickUser(u, select);
          if (where.firebaseUid && u.firebaseUid === where.firebaseUid) return pickUser(u, select);
          if (where.email && u.email === where.email) return pickUser(u, select);
        }
        return null;
      },
      findUniqueOrThrow: async ({ where, select }: any) => {
        const found = await tx.user.findUnique({ where, select });
        if (!found) throw new Error("User not found");
        return found;
      },
      create: async ({ data, select }: any) => {
        const id = nextId("usr");
        const record = {
          id,
          firebaseUid: null,
          name: null,
          email: null,
          photoUrl: null,
          role: "USER",
          isGuest: false,
          tripCoins: 150,
          convertedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        users.set(id, record);
        return pickUser(record, select);
      },
      update: async ({ where, data, select }: any) => {
        const u = users.get(where.id);
        if (!u) throw new Error("User not found");
        if (data.tripCoins && typeof data.tripCoins === "object" && "decrement" in data.tripCoins) {
          u.tripCoins -= data.tripCoins.decrement;
        } else {
          Object.assign(u, data);
        }
        u.updatedAt = new Date();
        return pickUser(u, select);
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const u of users.values()) {
          if (where.id && u.id !== where.id) continue;
          if (typeof where.isGuest === "boolean" && u.isGuest !== where.isGuest) continue;
          if (where.tripCoins?.gte !== undefined && u.tripCoins < where.tripCoins.gte) continue;
          if (data.tripCoins && typeof data.tripCoins === "object" && "decrement" in data.tripCoins) {
            u.tripCoins -= data.tripCoins.decrement;
          } else {
            Object.assign(u, data);
          }
          u.updatedAt = new Date();
          count++;
        }
        return { count };
      },
      deleteMany: async ({ where }: any) => {
        let count = 0;
        for (const [id, u] of users.entries()) {
          if (where.id && u.id !== where.id) continue;
          if (typeof where.isGuest === "boolean" && u.isGuest !== where.isGuest) continue;
          users.delete(id);
          for (const [tid, t] of trips.entries()) if (t.userId === id) trips.delete(tid);
          for (const [txId, tr] of transactions.entries()) if (tr.userId === id) transactions.delete(txId);
          for (const s of guestSessions.values()) if (s.userId === id) s.userId = null;
          count++;
        }
        return { count };
      },
    },
    guestSession: {
      findUnique: async ({ where, include }: any) => {
        let found: any = null;
        for (const s of guestSessions.values()) {
          if (where.id && s.id === where.id) found = s;
          if (where.tokenHash && s.tokenHash === where.tokenHash) found = s;
        }
        if (!found) return null;
        const copy = { ...found };
        if (include?.user) {
          copy.user = found.userId ? pickUser(users.get(found.userId), include.user.select) : null;
        }
        return copy;
      },
      create: async ({ data }: any) => {
        const id = nextId("gs");
        const record = {
          id,
          status: "ACTIVE",
          initialCredits: 150,
          ipHash: null,
          userAgent: null,
          userId: null,
          convertedToUserId: null,
          convertedAt: null,
          lastSeenAt: new Date(),
          createdAt: new Date(),
          ...data,
        };
        guestSessions.set(id, record);
        return { ...record };
      },
      update: async ({ where, data }: any) => {
        const s = guestSessions.get(where.id);
        if (!s) throw new Error("GuestSession not found");
        Object.assign(s, data);
        return { ...s };
      },
    },
    trip: {
      create: async ({ data }: any) => {
        const id = nextId("trip");
        const record = { id, currency: "INR", createdAt: new Date(), updatedAt: new Date(), ...data };
        trips.set(id, record);
        return { ...record };
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const t of trips.values()) {
          if (where.userId && t.userId !== where.userId) continue;
          Object.assign(t, data);
          count++;
        }
        return { count };
      },
    },
    tripCoinTransaction: {
      findUnique: async ({ where }: any) => {
        for (const tr of transactions.values()) {
          if (where.idempotencyKey && tr.idempotencyKey === where.idempotencyKey) return { ...tr };
          if (where.id && tr.id === where.id) return { ...tr };
        }
        return null;
      },
      create: async ({ data }: any) => {
        if (data.idempotencyKey) {
          for (const tr of transactions.values()) {
            if (tr.idempotencyKey === data.idempotencyKey) {
              throw new Error("Unique constraint failed on idempotencyKey");
            }
          }
        }
        const id = nextId("tx");
        const record = {
          id,
          paymentAmount: null,
          razorpayOrderId: null,
          razorpayPaymentId: null,
          paymentStatus: null,
          idempotencyKey: null,
          createdAt: new Date(),
          ...data,
        };
        transactions.set(id, record);
        return { ...record };
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (const tr of transactions.values()) {
          if (where.userId && tr.userId !== where.userId) continue;
          if (Array.isArray(where.OR)) {
            const matched = where.OR.some((cond: any) => {
              if (cond.type && tr.type === cond.type) return true;
              if (cond.razorpayOrderId?.not === null && tr.razorpayOrderId !== null) return true;
              return false;
            });
            if (!matched) continue;
          }
          Object.assign(tr, data);
          count++;
        }
        return { count };
      },
    },
  };

  return { users, guestSessions, trips, transactions, tx };
}

function withMockedDb<T>(fn: (db: ReturnType<typeof createMemoryDb>) => Promise<T>): Promise<T> {
  const db = createMemoryDb();
  const origTransaction = prisma.$transaction;
  const origUser = prisma.user;
  const origGuest = prisma.guestSession;
  const origTx = prisma.tripCoinTransaction;
  const origRedisGet = redis.get;
  const origRedisSet = redis.set;
  const origRedisDel = redis.del;
  const memRedis = new Map<string, string>();

  (prisma as any).$transaction = async (cb: any) => cb(db.tx);
  (prisma as any).user = db.tx.user;
  (prisma as any).guestSession = db.tx.guestSession;
  (prisma as any).tripCoinTransaction = db.tx.tripCoinTransaction;

  (redis as any).get = async (key: string) => memRedis.get(key) ?? null;
  (redis as any).set = async (key: string, val: string, ...args: any[]) => {
    const isNx = args.includes("NX");
    if (isNx && memRedis.has(key)) return null;
    memRedis.set(key, val);
    return "OK";
  };
  (redis as any).del = async (key: string) => {
    memRedis.delete(key);
    return 1;
  };

  return fn(db).finally(() => {
    (prisma as any).$transaction = origTransaction;
    (prisma as any).user = origUser;
    (prisma as any).guestSession = origGuest;
    (prisma as any).tripCoinTransaction = origTx;
    (redis as any).get = origRedisGet;
    (redis as any).set = origRedisSet;
    (redis as any).del = origRedisDel;
  });
}

function createMockRes() {
  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
  };
  return res as Response & { statusCode: number; body: any };
}

test("token and IP hashing helpers produce secure, non-reversible digests", () => {
  const t1 = generateGuestToken();
  const t2 = generateGuestToken();
  assert.notEqual(t1, t2);
  assert.ok(t1.length >= 40);

  const h1 = hashToken(t1);
  assert.equal(h1.length, 64);
  assert.equal(h1, hashToken(t1));
  assert.notEqual(h1, t1);

  assert.equal(hashIp(undefined), null);
  const ipHash = hashIp("127.0.0.1");
  assert.equal(ipHash?.length, 64);
  assert.notEqual(ipHash, "127.0.0.1");
});

test("credit config exposes 150 initial credits, 50 trip cost, and 50 low threshold", () => {
  const cfg = getCreditConfig();
  assert.equal(cfg.guestInitialCredits, GUEST_INITIAL_CREDITS);
  assert.equal(cfg.guestInitialCredits, 150);
  assert.equal(cfg.tripCost, TRIP_COST);
  assert.equal(cfg.tripCost, 50);
  assert.equal(cfg.lowCreditThreshold, LOW_CREDIT_THRESHOLD);
});

test("new guest gets exactly 150 credits and persists across reloads without resetting", async () => {
  await withMockedDb(async (db) => {
    const first = await resolveOrCreateGuestSession(undefined, { ip: "10.0.0.1", userAgent: "TestBrowser" });
    assert.equal(first.kind, "created");
    if (first.kind !== "created") return;

    assert.equal(first.user.isGuest, true);
    assert.equal(first.user.tripCoins, 150);
    assert.equal(db.transactions.size, 1);

    const welcomeTx = Array.from(db.transactions.values())[0];
    assert.equal(welcomeTx.type, "CREDIT");
    assert.equal(welcomeTx.amount, 150);

    // Deduct 50 credits on backend to simulate a trip
    await db.tx.user.update({ where: { id: first.user.id }, data: { tripCoins: { decrement: 50 } } });

    // Refresh / browser restart with the same cookie restores 100, NOT 150
    const reloaded = await resolveOrCreateGuestSession(first.rawToken, { ip: "10.0.0.1" });
    assert.equal(reloaded.kind, "existing");
    if (reloaded.kind !== "existing") return;
    assert.equal(reloaded.user.id, first.user.id);
    assert.equal(reloaded.user.tripCoins, 100);
  });
});

test("trip generation deducts atomically, refunds nothing on failure, and prevents duplicate deductions", async () => {
  await withMockedDb(async (db) => {
    const created = await resolveOrCreateGuestSession(undefined, { ip: "10.0.0.2" });
    assert.equal(created.kind, "created");
    if (created.kind !== "created") return;
    const guestId = created.user.id;

    const sampleInput = {
      origin: "Delhi",
      destination: "Goa",
      startDate: "2026-12-20",
      endDate: "2026-12-22",
      travellers: 2,
      budget: 20000,
      style: "Comfortable" as const,
      interests: ["Beaches"],
    };

    const origInvoke = tripGraph.invoke;
    try {
      // 1. Failed AI call must NOT deduct credits
      (tripGraph as any).invoke = async () => {
        throw new Error("Simulated LLM failure");
      };
      await assert.rejects(() => generateTrip(sampleInput, guestId, "key-fail-1"), /Simulated LLM failure/);
      assert.equal(db.users.get(guestId).tripCoins, 150);
      assert.equal(db.trips.size, 0);

      // 2. Successful generation deducts exactly 50 credits
      (tripGraph as any).invoke = async () => ({
        research: { summary: "Fun trip" },
        itinerary: { title: "Goa Escape", days: 3, nights: 2, itinerary: [] },
        map: {},
      });

      const trip1 = await generateTrip(sampleInput, guestId, "key-ok-1");
      assert.equal(trip1.tripCoins, 100);
      assert.equal(db.users.get(guestId).tripCoins, 100);
      assert.equal(db.trips.size, 1);

      // 3. Replaying the exact same Idempotency-Key returns cached trip with NO second deduction
      const trip1Replay = await generateTrip(sampleInput, guestId, "key-ok-1");
      assert.equal(trip1Replay.id, trip1.id);
      assert.equal(db.users.get(guestId).tripCoins, 100);
      assert.equal(db.trips.size, 1);

      // 4. Exhaust remaining credits (100 -> 50 -> 0)
      await generateTrip(sampleInput, guestId, "key-ok-2");
      await generateTrip(sampleInput, guestId, "key-ok-3");
      assert.equal(db.users.get(guestId).tripCoins, 0);

      // 5. At 0 credits, backend blocks further generation with InsufficientCoinsError
      await assert.rejects(
        () => checkTripCoins(guestId),
        (err: unknown) => err instanceof InsufficientCoinsError && err.tripCoins === 0 && err.isGuest === true
      );
      await assert.rejects(
        () => generateTrip(sampleInput, guestId, "key-blocked-4"),
        (err: unknown) => err instanceof InsufficientCoinsError && err.tripCoins === 0
      );
    } finally {
      (tripGraph as any).invoke = origInvoke;
    }
  });
});

test("createTrip controller returns 402 INSUFFICIENT_CREDITS when credits are exhausted", async () => {
  await withMockedDb(async (db) => {
    const user = await db.tx.user.create({
      data: { name: "Guest", isGuest: true, tripCoins: 0 },
    });

    const req = {
      user: {
        id: user.id,
        firebaseUid: null,
        email: null,
        name: "Guest",
        photoUrl: null,
        role: "USER",
        isGuest: true,
        tripCoins: 0,
      },
      headers: {},
      body: {
        origin: "Delhi",
        destination: "Goa",
        startDate: "2026-12-20",
        endDate: "2026-12-22",
        travellers: 2,
        budget: 25000,
        style: "Budget",
        interests: ["Beaches"],
      },
    } as unknown as Request;

    const res = createMockRes();
    await createTrip(req, res);

    assert.equal(res.statusCode, 402);
    assert.equal(res.body.code, "INSUFFICIENT_CREDITS");
    assert.equal(res.body.tripCoins, 0);
    assert.equal(res.body.isGuest, true);
    assert.equal(res.body.required, 50);
  });
});

test("concurrent generation lock prevents parallel double-deduction", async () => {
  await withMockedDb(async (db) => {
    const user = await db.tx.user.create({ data: { name: "Guest", isGuest: true, tripCoins: 150 } });
    await redis.set(`trip:gen:lock:${user.id}`, "1", "EX", 120, "NX");

    await assert.rejects(
      () =>
        generateTrip(
          {
            origin: "Delhi",
            destination: "Manali",
            startDate: "2026-12-20",
            endDate: "2026-12-22",
            travellers: 2,
            budget: 20000,
            style: "Budget",
            interests: ["Mountains"],
          },
          user.id,
          "concurrent-1"
        ),
      (err: unknown) => err instanceof TripGenerationInProgressError
    );
  });
});

test("converting an active guest into a new Google account preserves trips and balance with NO extra 150 credits", async () => {
  await withMockedDb(async (db) => {
    const guest = await resolveOrCreateGuestSession(undefined, { ip: "10.0.0.3" });
    assert.equal(guest.kind, "created");
    if (guest.kind !== "created") return;

    // Guest spends 100 credits on 2 trips (50 remaining)
    await db.tx.user.update({ where: { id: guest.user.id }, data: { tripCoins: 50 } });
    await db.tx.trip.create({
      data: {
        title: "Goa Trip",
        origin: "Delhi",
        destination: "Goa",
        startDate: new Date("2026-12-20"),
        endDate: new Date("2026-12-22"),
        travellers: 2,
        budget: 20000,
        userId: guest.user.id,
      },
    });

    const authResult = await authenticateAndConvertGuest({
      firebaseUid: "fb_new_user_1",
      email: "traveler@example.com",
      name: "New Traveler",
      photoUrl: "https://example.com/photo.png",
      guestToken: guest.rawToken,
    });

    assert.equal(authResult.convertedGuest, true);
    assert.equal(authResult.mergedIntoExisting, false);
    assert.equal(authResult.user.id, guest.user.id);
    assert.equal(authResult.user.isGuest, false);
    assert.equal(authResult.user.email, "traveler@example.com");
    assert.equal(authResult.user.tripCoins, 50); // NOT 200!
    assert.equal(db.trips.size, 1);
    assert.equal(Array.from(db.trips.values())[0].userId, authResult.user.id);

    // After logout, reusing the converted guest cookie must NOT mint a fresh 150-credit guest session
    const retryGuest = await resolveOrCreateGuestSession(guest.rawToken, { ip: "10.0.0.3" });
    assert.equal(retryGuest.kind, "converted");
  });
});

test("signing a guest into an existing Google account migrates trips and debits without granting 150 free credits", async () => {
  await withMockedDb(async (db) => {
    const existingGoogle = await db.tx.user.create({
      data: {
        firebaseUid: "fb_existing_1",
        email: "existing@example.com",
        name: "Existing User",
        isGuest: false,
        tripCoins: 250,
      },
    });

    const guest = await resolveOrCreateGuestSession(undefined, { ip: "10.0.0.4" });
    assert.equal(guest.kind, "created");
    if (guest.kind !== "created") return;

    await db.tx.user.update({ where: { id: guest.user.id }, data: { tripCoins: 100 } });
    await db.tx.trip.create({
      data: {
        title: "Kerala Backwaters",
        origin: "Mumbai",
        destination: "Kerala",
        startDate: new Date("2026-12-20"),
        endDate: new Date("2026-12-23"),
        travellers: 2,
        budget: 35000,
        userId: guest.user.id,
      },
    });
    await db.tx.tripCoinTransaction.create({
      data: {
        userId: guest.user.id,
        amount: 50,
        type: "DEBIT",
        description: "Trip generated for Kerala",
      },
    });

    const authResult = await authenticateAndConvertGuest({
      firebaseUid: "fb_existing_1",
      email: "existing@example.com",
      name: "Existing User",
      guestToken: guest.rawToken,
    });

    assert.equal(authResult.convertedGuest, true);
    assert.equal(authResult.mergedIntoExisting, true);
    assert.equal(authResult.user.id, existingGoogle.id);
    assert.equal(authResult.user.tripCoins, 250); // Existing balance unchanged (no free +150 or +100!)
    assert.equal(db.users.has(guest.user.id), false); // Orphaned guest cleaned up
    assert.equal(Array.from(db.trips.values())[0].userId, existingGoogle.id);

    const migratedDebits = Array.from(db.transactions.values()).filter(
      (t) => t.userId === existingGoogle.id && t.type === "DEBIT"
    );
    assert.equal(migratedDebits.length, 1);

    const postMergeGuestAttempt = await resolveOrCreateGuestSession(guest.rawToken, { ip: "10.0.0.4" });
    assert.equal(postMergeGuestAttempt.kind, "converted");
  });
});

test("brand-new Google user without guest session receives exactly 150 welcome credits", async () => {
  await withMockedDb(async (db) => {
    const authResult = await authenticateAndConvertGuest({
      firebaseUid: "fb_direct_1",
      email: "direct@example.com",
      name: "Direct User",
    });

    assert.equal(authResult.convertedGuest, false);
    assert.equal(authResult.user.isGuest, false);
    assert.equal(authResult.user.tripCoins, 150);
    assert.equal(db.transactions.size, 1);
  });
});

test("middleware blocks guests from payment and admin endpoints", () => {
  let calledNext = false;
  const guestReq = {
    user: { id: "g1", firebaseUid: null, email: null, name: "Guest", photoUrl: null, role: "USER", isGuest: true, tripCoins: 150 },
  } as unknown as Request;
  const res1 = createMockRes();
  requireRegisteredUser(guestReq, res1, () => {
    calledNext = true;
  });
  assert.equal(calledNext, false);
  assert.equal(res1.statusCode, 403);
  assert.equal(res1.body.code, "GOOGLE_SIGNIN_REQUIRED");

  const adminGuestReq = {
    user: { id: "g2", firebaseUid: null, email: null, name: "Guest", photoUrl: null, role: "ADMIN", isGuest: true, tripCoins: 150 },
  } as unknown as Request;
  const res2 = createMockRes();
  isAdmin(adminGuestReq, res2, () => {
    calledNext = true;
  });
  assert.equal(calledNext, false);
  assert.equal(res2.statusCode, 403);

  const realUserReq = {
    user: { id: "u1", firebaseUid: "fb1", email: "a@b.com", name: "A", photoUrl: null, role: "USER", isGuest: false, tripCoins: 150 },
  } as unknown as Request;
  const res3 = createMockRes();
  requireRegisteredUser(realUserReq, res3, () => {
    calledNext = true;
  });
  assert.equal(calledNext, true);
});
