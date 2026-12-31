import crypto from "node:crypto";
import type { CookieOptions } from "express";
import { prisma } from "../config/prisma.js";
import { GUEST_INITIAL_CREDITS } from "./coin.service.js";

export const GUEST_COOKIE_NAME = "guest_token";
export const GUEST_COOKIE_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000; // 1 year
const LAST_SEEN_UPDATE_INTERVAL_MS = 5 * 60 * 1000;

export const getSameSiteOption = (): CookieOptions["sameSite"] =>
  process.env.SAME_SITE === "none"
    ? "none"
    : process.env.SAME_SITE === "lax"
      ? "lax"
      : "strict";

export const getBaseCookieOptions = (): Omit<CookieOptions, "maxAge"> => ({
  httpOnly: true,
  secure: process.env.SECURE === "true",
  sameSite: getSameSiteOption(),
  path: "/",
});

export const getGuestCookieOptions = (): CookieOptions => ({
  ...getBaseCookieOptions(),
  maxAge: GUEST_COOKIE_MAX_AGE_MS,
});

export const hashToken = (token: string): string =>
  crypto.createHash("sha256").update(token).digest("hex");

export const hashIp = (ip?: string): string | null => {
  if (!ip) return null;
  const salt = process.env.GUEST_IP_HASH_SALT || process.env.FIREBASE_PROJECT_ID || "trippflow";
  return crypto.createHash("sha256").update(`${salt}:${ip}`).digest("hex");
};

export const generateGuestToken = (): string =>
  crypto.randomBytes(32).toString("base64url");

export const guestUserSelect = {
  id: true,
  firebaseUid: true,
  email: true,
  name: true,
  photoUrl: true,
  role: true,
  isGuest: true,
  tripCoins: true,
  createdAt: true,
} as const;

export const findGuestSessionByToken = async (rawToken: string) => {
  if (!rawToken || typeof rawToken !== "string" || rawToken.length < 16) {
    return null;
  }

  return prisma.guestSession.findUnique({
    where: {
      tokenHash: hashToken(rawToken),
    },
    include: {
      user: {
        select: guestUserSelect,
      },
    },
  });
};

export const touchGuestSession = async (sessionId: string, lastSeenAt: Date) => {
  if (Date.now() - lastSeenAt.getTime() < LAST_SEEN_UPDATE_INTERVAL_MS) {
    return;
  }

  await prisma.guestSession
    .update({
      where: { id: sessionId },
      data: { lastSeenAt: new Date() },
    })
    .catch(() => {});
};

export const createGuestSession = async (meta: {
  ip?: string;
  userAgent?: string;
}) => {
  const rawToken = generateGuestToken();
  const tokenHash = hashToken(rawToken);
  const ipHash = hashIp(meta.ip);
  const userAgent = meta.userAgent?.slice(0, 256) || null;
  const expiresAt = new Date(Date.now() + GUEST_COOKIE_MAX_AGE_MS);

  const result = await prisma.$transaction(
    async (tx) => {
      const user = await tx.user.create({
        data: {
          name: "Guest",
          isGuest: true,
          role: "USER",
          tripCoins: GUEST_INITIAL_CREDITS,
        },
        select: guestUserSelect,
      });

      await tx.tripCoinTransaction.create({
        data: {
          userId: user.id,
          amount: GUEST_INITIAL_CREDITS,
          type: "CREDIT",
          description: `Welcome bonus — ${GUEST_INITIAL_CREDITS} free TrippFlow credits`,
        },
      });

      const session = await tx.guestSession.create({
        data: {
          tokenHash,
          status: "ACTIVE",
          initialCredits: GUEST_INITIAL_CREDITS,
          ipHash,
          userAgent,
          userId: user.id,
          expiresAt,
        },
      });

      return { user, session };
    },
    {
      maxWait: 15000,
      timeout: 20000,
    }
  );

  return {
    rawToken,
    user: result.user,
    session: result.session,
  };
};

export type ResolveGuestResult =
  | { kind: "converted" }
  | {
      kind: "existing";
      user: {
        id: string;
        firebaseUid: string | null;
        email: string | null;
        name: string | null;
        photoUrl: string | null;
        role: "USER" | "ADMIN";
        isGuest: boolean;
        tripCoins: number;
        createdAt: Date;
      };
    }
  | {
      kind: "created";
      rawToken: string;
      user: {
        id: string;
        firebaseUid: string | null;
        email: string | null;
        name: string | null;
        photoUrl: string | null;
        role: "USER" | "ADMIN";
        isGuest: boolean;
        tripCoins: number;
        createdAt: Date;
      };
    };

export const resolveOrCreateGuestSession = async (
  rawToken: string | undefined,
  meta: { ip?: string; userAgent?: string }
): Promise<ResolveGuestResult> => {
  if (rawToken) {
    const existing = await findGuestSessionByToken(rawToken);

    if (existing) {
      if (existing.status === "CONVERTED") {
        return { kind: "converted" };
      }

      if (
        existing.status === "ACTIVE" &&
        existing.expiresAt > new Date() &&
        existing.user &&
        existing.user.isGuest
      ) {
        await touchGuestSession(existing.id, existing.lastSeenAt);
        return { kind: "existing", user: existing.user };
      }
    }
  }

  const created = await createGuestSession(meta);
  return {
    kind: "created",
    rawToken: created.rawToken,
    user: created.user,
  };
};

export interface GoogleAccountInput {
  firebaseUid: string;
  email: string;
  name?: string | null;
  photoUrl?: string | null;
  guestToken?: string;
}

export const authenticateAndConvertGuest = async (
  input: GoogleAccountInput
) => {
  const { firebaseUid, email, name, photoUrl, guestToken } = input;
  const normalizedName = name || null;
  const normalizedPhoto = photoUrl || null;
  const now = new Date();

  const guestTokenHash =
    guestToken && typeof guestToken === "string" && guestToken.length >= 16
      ? hashToken(guestToken)
      : null;

  return prisma.$transaction(
    async (tx) => {
      const existingGoogleUser = await tx.user.findUnique({
        where: { firebaseUid },
        select: guestUserSelect,
      });

      const guestSession = guestTokenHash
        ? await tx.guestSession.findUnique({
            where: { tokenHash: guestTokenHash },
            include: {
              user: {
                select: guestUserSelect,
              },
            },
          })
        : null;

      const hasActiveGuest = Boolean(
        guestSession &&
          guestSession.status === "ACTIVE" &&
          guestSession.userId &&
          guestSession.user &&
          guestSession.user.isGuest
      );

      // Case 1: Active guest converting into a brand-new Google account.
      // Preserve exact balance, trips, and transaction history without granting extra 150 credits.
      if (hasActiveGuest && guestSession && guestSession.user && !existingGoogleUser) {
        const guestUserId = guestSession.user.id;

        const converted = await tx.user.updateMany({
          where: {
            id: guestUserId,
            isGuest: true,
          },
          data: {
            firebaseUid,
            email,
            name: normalizedName,
            photoUrl: normalizedPhoto,
            isGuest: false,
            convertedAt: now,
          },
        });

        if (converted.count === 1) {
          await tx.guestSession.update({
            where: { id: guestSession.id },
            data: {
              status: "CONVERTED",
              convertedToUserId: guestUserId,
              convertedAt: now,
              lastSeenAt: now,
            },
          });

          const user = await tx.user.findUniqueOrThrow({
            where: { id: guestUserId },
            select: guestUserSelect,
          });

          return {
            user,
            convertedGuest: true,
            mergedIntoExisting: false,
            guestUserIdToInvalidate: null as string | null,
          };
        }

        // Concurrent request converted this guest first — fall through to load it.
        const reloaded = await tx.user.findUnique({
          where: { firebaseUid },
          select: guestUserSelect,
        });

        if (reloaded) {
          return {
            user: reloaded,
            convertedGuest: false,
            mergedIntoExisting: false,
            guestUserIdToInvalidate: null as string | null,
          };
        }
      }

      // Case 2: Active guest signing into an ALREADY-EXISTING Google account.
      // Migrate trips and debit history, keep the existing account's coin balance unchanged
      // (never grant another 150 free credits), and retire the guest user cleanly.
      if (hasActiveGuest && guestSession && guestSession.user && existingGoogleUser) {
        const guestUserId = guestSession.user.id;

        const updatedUser = await tx.user.update({
          where: { id: existingGoogleUser.id },
          data: {
            email,
            name: normalizedName,
            photoUrl: normalizedPhoto,
          },
          select: guestUserSelect,
        });

        if (guestUserId !== existingGoogleUser.id) {
          await tx.trip.updateMany({
            where: { userId: guestUserId },
            data: { userId: existingGoogleUser.id },
          });

          // Preserve trip-spend (DEBIT) and any payment-backed transactions; do not copy free welcome bonus.
          await tx.tripCoinTransaction.updateMany({
            where: {
              userId: guestUserId,
              OR: [
                { type: "DEBIT" },
                { razorpayOrderId: { not: null } },
              ],
            },
            data: { userId: existingGoogleUser.id },
          });

          await tx.guestSession.update({
            where: { id: guestSession.id },
            data: {
              status: "CONVERTED",
              userId: null,
              convertedToUserId: existingGoogleUser.id,
              convertedAt: now,
              lastSeenAt: now,
            },
          });

          await tx.user.deleteMany({
            where: {
              id: guestUserId,
              isGuest: true,
            },
          });

          return {
            user: updatedUser,
            convertedGuest: true,
            mergedIntoExisting: true,
            guestUserIdToInvalidate: guestUserId,
          };
        }

        return {
          user: updatedUser,
          convertedGuest: false,
          mergedIntoExisting: false,
          guestUserIdToInvalidate: null as string | null,
        };
      }

      // Case 3: Existing Google user without an active guest session.
      if (existingGoogleUser) {
        const updatedUser = await tx.user.update({
          where: { id: existingGoogleUser.id },
          data: {
            email,
            name: normalizedName,
            photoUrl: normalizedPhoto,
          },
          select: guestUserSelect,
        });

        return {
          user: updatedUser,
          convertedGuest: false,
          mergedIntoExisting: false,
          guestUserIdToInvalidate: null as string | null,
        };
      }

      // Case 4: Brand-new Google user without an active guest session.
      const newUser = await tx.user.create({
        data: {
          firebaseUid,
          email,
          name: normalizedName,
          photoUrl: normalizedPhoto,
          isGuest: false,
          role: "USER",
          tripCoins: GUEST_INITIAL_CREDITS,
        },
        select: guestUserSelect,
      });

      await tx.tripCoinTransaction.create({
        data: {
          userId: newUser.id,
          amount: GUEST_INITIAL_CREDITS,
          type: "CREDIT",
          description: `Welcome bonus — ${GUEST_INITIAL_CREDITS} free TrippFlow credits`,
        },
      });

      return {
        user: newUser,
        convertedGuest: false,
        mergedIntoExisting: false,
        guestUserIdToInvalidate: null as string | null,
      };
    },
    {
      maxWait: 15000,
      timeout: 20000,
    }
  );
};
