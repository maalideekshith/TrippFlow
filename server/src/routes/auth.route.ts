import { Router } from "express";

import { isAuth } from "../middleware/isAuth.js";

import {
  googleAuth,
  getCurrentUser,
  logout,
  startGuestSession,
} from "../controllers/auth.controller.js";
import { authLimiter, guestAuthLimiter } from "../middleware/rateLimit.js";

const authRouter = Router();

authRouter.post(
  "/guest",
  guestAuthLimiter,
  startGuestSession
);

authRouter.post(
  "/google",
  authLimiter,
  googleAuth
);

authRouter.get("/me", isAuth, getCurrentUser);

authRouter.post("/logout", logout);

export default authRouter;