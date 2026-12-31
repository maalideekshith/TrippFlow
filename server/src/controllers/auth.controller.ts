import type { Request, Response, CookieOptions } from "express";
import { auth } from "../config/firebase.js";
import { prisma } from "../config/prisma.js";
import { redis } from "../config/redis.js";
import { getCreditConfig } from "../services/coin.service.js";
import {
  GUEST_COOKIE_NAME,
  authenticateAndConvertGuest,
  getBaseCookieOptions,
  getGuestCookieOptions,
  resolveOrCreateGuestSession,
} from "../services/guest.service.js";

const cookieOptions: CookieOptions = {
  ...getBaseCookieOptions(),
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

interface GoogleAuthBody {
  firebaseToken: string;
}

const formatPublicUser = (user: {
  id: string;
  name: string | null;
  email: string | null;
  photoUrl: string | null;
  role: "USER" | "ADMIN";
  isGuest: boolean;
  tripCoins: number;
  createdAt?: Date;
}) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  photoUrl: user.photoUrl,
  role: user.role,
  isGuest: user.isGuest,
  tripCoins: user.tripCoins,
  ...(user.createdAt ? { createdAt: user.createdAt } : {}),
});

// Create or restore a Guest Session with 150 free credits
export const startGuestSession = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    // If the visitor already has a valid Firebase session, do not downgrade to guest
    const sessionCookie = req.cookies?.token;
    if (sessionCookie) {
      try {
        const decodedToken = await auth.verifySessionCookie(sessionCookie, true);
        const existingUser = await prisma.user.findUnique({
          where: { firebaseUid: decodedToken.uid },
          select: {
            id: true,
            name: true,
            email: true,
            photoUrl: true,
            role: true,
            isGuest: true,
            tripCoins: true,
            createdAt: true,
          },
        });

        if (existingUser) {
          res.status(200).json({
            success: true,
            user: formatPublicUser(existingUser),
            creditConfig: getCreditConfig(),
          });
          return;
        }
      } catch {
        // Invalid/expired Firebase session cookie — clear it and continue to guest flow
        res.clearCookie("token", getBaseCookieOptions());
      }
    }

    const rawGuestToken = req.cookies?.[GUEST_COOKIE_NAME];
    const result = await resolveOrCreateGuestSession(rawGuestToken, {
      ip: req.ip,
      userAgent: req.headers["user-agent"],
    });

    if (result.kind === "converted") {
      res.status(403).json({
        success: false,
        code: "GUEST_ALREADY_CONVERTED",
        guestAlreadyConverted: true,
        message:
          "Your free guest credits have already been linked to a Google account. Please continue with Google.",
      });
      return;
    }

    if (result.kind === "created") {
      res.cookie(GUEST_COOKIE_NAME, result.rawToken, getGuestCookieOptions());
    }

    res.status(result.kind === "created" ? 201 : 200).json({
      success: true,
      isNewGuest: result.kind === "created",
      user: formatPublicUser(result.user),
      creditConfig: getCreditConfig(),
    });
  } catch (error: unknown) {
    console.error("Start guest session error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to initialize guest session",
    });
  }
};

// Google Authentication (also converts/associates any active guest session)

export const googleAuth = async (
  req: Request<{}, {}, GoogleAuthBody>,
  res: Response
): Promise<void> => {
  try {
    const { firebaseToken } = req.body;

    if (!firebaseToken || typeof firebaseToken !== "string") {
      res.status(400).json({
        success: false,
        message: "Firebase token is required",
      });
      return;
    }

    // Step 1: Verify Firebase ID token

    const decodedToken = await auth.verifyIdToken(
      firebaseToken,
      true
    );

    const {
      uid: firebaseUid,
      email,
      name,
      picture,
      email_verified,
    } = decodedToken;

    if (!email || !email_verified) {
      res.status(400).json({
        success: false,
        message: "Verified email is required",
      });
      return;
    }

    // Allow only Google authentication

    if (decodedToken.firebase.sign_in_provider !== "google.com") {
      res.status(403).json({
        success: false,
        message: "Only Google authentication is allowed",
      });
      return;
    }

    // Require recent authentication

    const currentTime = Math.floor(Date.now() / 1000);

    if (currentTime - decodedToken.auth_time > 5 * 60) {
      res.status(401).json({
        success: false,
        message: "Please sign in again",
      });
      return;
    }

    // Step 2: Find/create user OR convert/merge active guest session without extra 150 credits
    const guestToken = req.cookies?.[GUEST_COOKIE_NAME];

    const {
      user,
      convertedGuest,
      mergedIntoExisting,
      guestUserIdToInvalidate,
    } = await authenticateAndConvertGuest({
      firebaseUid,
      email,
      name: name || null,
      photoUrl: picture || null,
      guestToken,
    });

    // Invalidate trip caches if guest data was moved to an existing account
    if (guestUserIdToInvalidate) {
      await Promise.all([
        redis.del(`trips:${guestUserIdToInvalidate}`),
        redis.del(`trips:${user.id}`),
      ]).catch((err) => console.error("Cache invalidate error:", err));
    }

    // Step 3: Create Firebase session cookie

    const sessionCookie = await auth.createSessionCookie(
      firebaseToken,
      {
        expiresIn: cookieOptions.maxAge!,
      }
    );

    // Step 4: Set HttpOnly cookie

    res.cookie("token", sessionCookie, cookieOptions);

    // Step 5: Send user information

    res.status(200).json({
      success: true,
      message: convertedGuest
        ? mergedIntoExisting
          ? "Signed in with Google and synced your guest trips"
          : "Account created! Your remaining credits and trips have been preserved."
        : "Google login successful",
      convertedGuest,
      mergedIntoExisting,
      user: formatPublicUser(user),
      creditConfig: getCreditConfig(),
    });
  } catch (error: unknown) {
    console.error("Google authentication error:", error);

    const code =
      typeof error === "object" &&
      error !== null &&
      "code" in error
        ? String(error.code)
        : "";

    const invalidTokenCodes = [
      "auth/id-token-expired",
      "auth/id-token-revoked",
      "auth/invalid-id-token",
      "auth/argument-error",
      "auth/user-disabled",
    ];

    if (invalidTokenCodes.includes(code)) {
      res.status(401).json({
        success: false,
        message: "Invalid or expired Firebase token",
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: "Google authentication failed",
    });
  }
};

// Get Current User (authenticated or active guest)

export const getCurrentUser = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
      return;
    }

    const user = await prisma.user.findUnique({
      where: {
        id: req.user.id,
      },
      select: {
        id: true,
        name: true,
        email: true,
        photoUrl: true,
        role: true,
        isGuest: true,
        tripCoins: true,
        createdAt: true,
      },
    });

    if (!user) {
      res.status(404).json({
        success: false,
        message: "User not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      user: formatPublicUser(user),
      creditConfig: getCreditConfig(),
    });
  } catch (error: unknown) {
    console.error("Get current user error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to get current user",
    });
  }
};

// Logout (clears Firebase auth cookie only; never wipes guest_token so converted guests can't reclaim 150 credits)

export const logout = async (
  req: Request,
  res: Response
): Promise<void> => {
  res.clearCookie("token", getBaseCookieOptions());

  res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
};