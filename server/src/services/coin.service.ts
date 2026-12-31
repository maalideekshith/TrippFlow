import { prisma } from "../config/prisma.js";

export const TRIP_COST = 50;
export const GUEST_INITIAL_CREDITS = 150;
export const LOW_CREDIT_THRESHOLD = 50;

export const getCreditConfig = () => ({
    tripCost: TRIP_COST,
    guestInitialCredits: GUEST_INITIAL_CREDITS,
    lowCreditThreshold: LOW_CREDIT_THRESHOLD,
});

// Custom error for insufficient coins
export class InsufficientCoinsError extends Error {
    public readonly tripCoins: number;
    public readonly required: number;
    public readonly isGuest: boolean;

    constructor(tripCoins = 0, isGuest = false, required = TRIP_COST) {
        super(
            isGuest
                ? tripCoins === 0
                    ? `Your ${GUEST_INITIAL_CREDITS} free credits have been used. Continue with Google to keep planning trips.`
                    : `You have ${tripCoins} free credits left, and a trip requires ${required}. Continue with Google to keep using TrippFlow.`
                : "Insufficient Trip Coins. Please buy more coins."
        );
        this.name = "InsufficientCoinsError";
        this.tripCoins = tripCoins;
        this.required = required;
        this.isGuest = isGuest;
    }
}

// Check user balance before AI generation
export const checkTripCoins = async (userId: string) => {

    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { tripCoins: true, isGuest: true }
    });

    if (!user || user.tripCoins < TRIP_COST) {
        throw new InsufficientCoinsError(user?.tripCoins ?? 0, user?.isGuest ?? false);
    }

    return user.tripCoins;
};

// Get user's transaction history
export const getCoinTransactions = async (userId: string) => {

    return await prisma.tripCoinTransaction.findMany({
        where: { userId },
        orderBy: {
            createdAt: "desc"
        }
    });

};