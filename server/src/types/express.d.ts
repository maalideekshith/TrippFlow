import type { Role } from "../generated/prisma/client.js";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        firebaseUid: string | null;
        email: string | null;
        name: string | null;
        photoUrl: string | null;
        role: Role;
        isGuest: boolean;
        tripCoins: number;
      };
    }
  }
}

export {};