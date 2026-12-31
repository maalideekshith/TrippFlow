import { tripGraph } from "../graph/trip.graph.js";
import type { TripInput } from "../schemas/trip.schema.js";
import { prisma } from "../config/prisma.js";
import { redis } from "../config/redis.js";
import type { Trip } from "../generated/prisma/client.js";
import {
    TRIP_COST,
    checkTripCoins,
    InsufficientCoinsError
} from "./coin.service.js";

export class TripGenerationInProgressError extends Error {
  constructor() {
    super("A trip is already being generated. Please wait a moment.");
    this.name = "TripGenerationInProgressError";
  }
}

const sanitizeIdempotencyKey = (
  userId: string,
  rawKey?: string
): string | null => {
  if (!rawKey || typeof rawKey !== "string") return null;
  const trimmed = rawKey.trim();
  if (!trimmed || trimmed.length > 128) return null;
  return `${userId}:${trimmed}`;
};

export const generateTrip = async (
  input: TripInput,
  userId: string,
  rawIdempotencyKey?: string
) => {
  const idempotencyKey = sanitizeIdempotencyKey(userId, rawIdempotencyKey);
  const lockKey = `trip:gen:lock:${userId}`;
  const idempCacheKey = idempotencyKey ? `trip:idemp:${idempotencyKey}` : null;

  // 1. Return previously completed result for duplicate retries with the same idempotency key
  if (idempCacheKey) {
    try {
      const cached = await redis.get(idempCacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch (error) {
      console.error("Idempotency cache read error:", error);
    }

    const existingTx = await prisma.tripCoinTransaction.findUnique({
      where: { idempotencyKey: idempotencyKey! },
      select: { id: true },
    });

    if (existingTx) {
      throw new TripGenerationInProgressError();
    }
  }

  // 2. Check if user has enough coins before acquiring lock or invoking AI
  await checkTripCoins(userId);

  // 3. Acquire per-user in-flight lock to prevent duplicate concurrent deductions
  let lockAcquired = false;
  try {
    const lockResult = await redis.set(lockKey, "1", "EX", 240, "NX");
    lockAcquired = lockResult === "OK";
    if (!lockAcquired) {
      throw new TripGenerationInProgressError();
    }
  } catch (error) {
    if (error instanceof TripGenerationInProgressError) {
      throw error;
    }
    console.error("Generation lock error:", error);
  }

  try {
    // Re-check idempotency cache after acquiring lock
    if (idempCacheKey) {
      try {
        const cached = await redis.get(idempCacheKey);
        if (cached) {
          return JSON.parse(cached);
        }
      } catch (error) {
        console.error("Idempotency cache read error:", error);
      }
    }

    // Re-check balance inside lock
    await checkTripCoins(userId);

    console.log("Starting trip generation");

    // 4. Execute all AI agents using LangGraph (if this fails, zero credits are consumed)
    const result = await tripGraph.invoke({
      input,
    });

    // 5. Combine generated data
    const tripData = {
      ...result.research,
      ...result.itinerary,
      ...result.map,
    };

    // 6. Save trip and deduct coins atomically together
    const trip = await prisma.$transaction(async (tx) => {

      // Deduct 50 coins only if balance is still sufficient
      const deduction = await tx.user.updateMany({
        where: {
          id: userId,
          tripCoins: {
            gte: TRIP_COST,
          },
        },
        data: {
          tripCoins: {
            decrement: TRIP_COST,
          },
        },
      });

      // Check if coins were deducted
      if (deduction.count === 0) {
        const latestUser = await tx.user.findUnique({
          where: { id: userId },
          select: { tripCoins: true, isGuest: true },
        });
        throw new InsufficientCoinsError(
          latestUser?.tripCoins ?? 0,
          latestUser?.isGuest ?? false
        );
      }

      // Save trip in PostgreSQL
      const newTrip = await tx.trip.create({
        data: {
          title: tripData.title,
          origin: input.origin,
          destination: input.destination,

          startDate: new Date(input.startDate),
          endDate: new Date(input.endDate),

          travellers: input.travellers,
          budget: input.budget,

          preferences: {
            style: input.style,
            interests: input.interests,
            notes: input.notes ?? "",
          },

          itinerary: tripData,

          userId,
        },
      });

      // Save transaction history (idempotencyKey guarantees no duplicate debit in PostgreSQL)
      await tx.tripCoinTransaction.create({
        data: {
          amount: TRIP_COST,
          type: "DEBIT",
          description: `Trip generated for ${input.destination}`,
          userId,
          ...(idempotencyKey ? { idempotencyKey } : {}),
        },
      });

      return newTrip;
    }, {
      maxWait: 15000,
      timeout: 20000,
    });

    console.log("Trip saved successfully");

    // 7. Get updated coin balance
    const user = await prisma.user.findUniqueOrThrow({
      where: {
        id: userId,
      },
      select: {
        tripCoins: true,
      },
    });

    // 8. Return frontend-friendly response
    const responsePayload = {
      ...tripData,

      id: trip.id,
      origin: trip.origin,
      destination: trip.destination,

      startDate: input.startDate,
      endDate: input.endDate,

      travellers: trip.travellers,
      budget: Number(trip.budget),
      currency: trip.currency,

      createdAt: trip.createdAt.toISOString(),

      tripCoins: user.tripCoins,
    };

    if (idempCacheKey) {
      await redis
        .set(idempCacheKey, JSON.stringify(responsePayload), "EX", 600)
        .catch(() => {});
    }

    return responsePayload;
  } finally {
    if (lockAcquired) {
      await redis.del(lockKey).catch(() => {});
    }
  }
};


// Convert database trip into frontend-compatible format
const formatTrip = (trip: Trip) => {

  const tripData = trip.itinerary;

  // Validate stored itinerary
  if (
    !tripData ||
    typeof tripData !== "object" ||
    Array.isArray(tripData)
  ) {
    throw new Error("Invalid saved trip data");
  }

  return {
    ...tripData,

    id: trip.id,
    title: trip.title,
    origin: trip.origin,
    destination: trip.destination,

    startDate: trip.startDate.toISOString().slice(0, 10),
    endDate: trip.endDate.toISOString().slice(0, 10),

    travellers: trip.travellers,

    // Convert Prisma Decimal into JavaScript number
    budget: Number(trip.budget),

    currency: trip.currency,
    createdAt: trip.createdAt.toISOString(),
  };
};

// Get all trips belonging to the logged-in user
export const getUserTrips = async (userId: string) => {

  const trips = await prisma.trip.findMany({
    where: {
      userId,
    },

    orderBy: {
      createdAt: "desc",
    },
  });

  return trips.map(formatTrip);
};

// Get a single trip
export const getTripById = async (
  tripId: string,
  userId: string
) => {

  const trip = await prisma.trip.findFirst({
    where: {
      id: tripId,
      userId,
    },
  });

  if (!trip) {
    return null;
  }

  return formatTrip(trip);
};

// Delete a trip belonging to the logged-in user
export const deleteUserTrip = async (
  tripId: string,
  userId: string
) => {

  const result = await prisma.trip.deleteMany({
    where: {
      id: tripId,
      userId,
    },
  });

  return result.count > 0;
};

export const getMatchingPackages = async (
  tripId: string,
  userId: string
) => {

  // Get user's trip
  const trip = await prisma.trip.findFirst({
    where: {
      id: tripId,
      userId,
    },
  });

  if (!trip) {
    return null;
  }

  // Calculate days and nights
  const nights = Math.round(
    (trip.endDate.getTime() - trip.startDate.getTime()) /
    (1000 * 60 * 60 * 24)
  );

  const days = nights + 1;

  // Find matching packages
  const packages = await prisma.travelPackage.findMany({
    where: {
      origin: {
        equals: trip.origin.trim(),
        mode: "insensitive",
      },

      destination: {
        equals: trip.destination.trim(),
        mode: "insensitive",
      },

      days,
      nights,

      isActive: true,

      currency: trip.currency,

      minTravellers: {
        lte: trip.travellers,
      },

      maxTravellers: {
        gte: trip.travellers,
      },
    },
  });

  // Calculate total package price
  const matchedPackages = packages.map((pkg) => {

    const price = Number(pkg.price);

    const totalPrice =
      pkg.pricingType === "PER_PERSON"
        ? price * trip.travellers
        : price;

    return {
      ...pkg,
      price,
      totalPrice,
    };

  });

  // Filter packages according to user's budget
  return matchedPackages
    .filter(
      (pkg) => pkg.totalPrice <= Number(trip.budget)
    )
    .sort(
      (a, b) => a.totalPrice - b.totalPrice
    );

};