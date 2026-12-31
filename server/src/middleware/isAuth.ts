import type { Request, Response, NextFunction } from "express";
import { auth } from "../config/firebase.js";
import { prisma } from "../config/prisma.js";
import {
  GUEST_COOKIE_NAME,
  findGuestSessionByToken,
  touchGuestSession,
} from "../services/guest.service.js";

export const isAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const sessionCookie = req.cookies?.token;

  // 1. Prefer authenticated Firebase session cookie when present
  if (sessionCookie) {
    let firebaseUid: string;

    try {
      const decodedToken = await auth.verifySessionCookie(
        sessionCookie,
        true
      );

      firebaseUid = decodedToken.uid;
    } catch (error: unknown) {
      console.error("Authentication error:", error);

      res.status(401).json({
        success: false,
        message: "Invalid or expired session. Please login again.",
      });
      return;
    }

    try {
      const user = await prisma.user.findUnique({
        where: {
          firebaseUid,
        },
        select: {
          id: true,
          firebaseUid: true,
          email: true,
          name: true,
          photoUrl: true,
          role: true,
          isGuest: true,
          tripCoins: true,
        },
      });

      if (!user) {
        res.status(401).json({
          success: false,
          message: "User not found",
        });
        return;
      }

      req.user = user;
      next();
      return;
    } catch (error: unknown) {
      console.error("Database error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to authenticate user",
      });
      return;
    }
  }

  // 2. Fall back to active guest session cookie
  const guestToken = req.cookies?.[GUEST_COOKIE_NAME];

  if (!guestToken) {
    res.status(401).json({
      success: false,
      message: "Please login first",
    });
    return;
  }

  try {
    const guestSession = await findGuestSessionByToken(guestToken);

    if (
      !guestSession ||
      guestSession.status !== "ACTIVE" ||
      guestSession.expiresAt <= new Date() ||
      !guestSession.user ||
      !guestSession.user.isGuest
    ) {
      res.status(401).json({
        success: false,
        code:
          guestSession?.status === "CONVERTED"
            ? "GUEST_ALREADY_CONVERTED"
            : "INVALID_GUEST_SESSION",
        message:
          guestSession?.status === "CONVERTED"
            ? "Your guest session has been linked to a Google account. Please sign in with Google."
            : "Guest session expired. Please refresh the page.",
      });
      return;
    }

    await touchGuestSession(guestSession.id, guestSession.lastSeenAt);

    req.user = {
      id: guestSession.user.id,
      firebaseUid: guestSession.user.firebaseUid,
      email: guestSession.user.email,
      name: guestSession.user.name,
      photoUrl: guestSession.user.photoUrl,
      role: guestSession.user.role,
      isGuest: true,
      tripCoins: guestSession.user.tripCoins,
    };

    next();
  } catch (error: unknown) {
    console.error("Guest authentication error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to authenticate guest session",
    });
  }
};

export const requireRegisteredUser = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
    return;
  }

  if (req.user.isGuest) {
    res.status(403).json({
      success: false,
      code: "GOOGLE_SIGNIN_REQUIRED",
      message: "Please continue with Google to complete this action.",
    });
    return;
  }

  next();
};