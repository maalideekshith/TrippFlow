import { Router } from "express";
import { isAuth, requireRegisteredUser } from "../middleware/isAuth.js";

import {
  createOrder,
  verifyPayment,
} from "../controllers/payment.controller.js";

const paymentRouter = Router();

paymentRouter.post("/create-order", isAuth, requireRegisteredUser, createOrder);

paymentRouter.post("/verify", isAuth, requireRegisteredUser, verifyPayment);

export default paymentRouter;