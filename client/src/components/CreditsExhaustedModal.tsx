import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { FcGoogle } from "react-icons/fc";
import { FaCoins } from "react-icons/fa";
import { ArrowRight, LoaderCircle, ShieldCheck, Sparkles } from "lucide-react";

import type { AppDispatch, RootState } from "@/redux/store";
import { closeCreditModal } from "@/redux/authSlice";
import { useGoogleAuth } from "@/hooks/useGoogleAuth";
import { APP_NAME } from "@/lib/helpers";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function CreditsExhaustedModal() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { user, creditConfig, creditModal } = useSelector(
    (state: RootState) => state.auth
  );
  const { signInWithGoogle, loading, error, setError } = useGoogleAuth();

  const isGuest = user?.isGuest ?? false;
  const credits = user?.tripCoins ?? 0;
  const { tripCost, guestInitialCredits } = creditConfig;

  const isPurchasePrompt = creditModal.reason === "purchase_guest";
  const isExhausted = credits === 0;

  const handleOpenChange = (open: boolean) => {
    if (!open && !loading) {
      setError("");
      dispatch(closeCreditModal());
    }
  };

  const handleGoogleContinue = async () => {
    await signInWithGoogle();
  };

  const handleViewTrips = () => {
    dispatch(closeCreditModal());
    navigate("/trips");
  };

  const handleBuyCoins = () => {
    dispatch(closeCreditModal());
    navigate("/home#coins");
  };

  return (
    <Dialog open={creditModal.open} onOpenChange={handleOpenChange}>
      <DialogContent className="w-[95%] max-w-md overflow-hidden rounded-3xl border border-white/80 bg-gradient-to-b from-[#eef4ff] via-white to-[#f6f9ff] p-0 shadow-[0_24px_60px_rgba(37,99,235,0.18)]">
        <div className="relative p-6 text-center sm:p-8">
          <div className="pointer-events-none absolute -top-16 left-1/2 h-40 w-64 -translate-x-1/2 rounded-full bg-blue-300/35 blur-3xl" />

          <div className="relative mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-lg shadow-blue-600/25">
            {isPurchasePrompt ? (
              <ShieldCheck className="h-7 w-7" />
            ) : (
              <FaCoins className="text-2xl" />
            )}
          </div>

          <DialogHeader className="relative items-center text-center">
            <DialogTitle className="text-2xl font-bold tracking-tight text-slate-900">
              {isPurchasePrompt
                ? "Sign in to buy Trip Coins"
                : isGuest && isExhausted
                  ? `You've used all ${guestInitialCredits} free credits`
                  : isGuest
                    ? "Not enough free credits left"
                    : "Not enough Trip Coins"}
            </DialogTitle>
            <DialogDescription className="mt-2 max-w-sm text-sm leading-relaxed text-slate-600">
              {isPurchasePrompt
                ? `Continue with Google so your purchased Trip Coins and saved ${APP_NAME} itineraries stay securely linked to your account.`
                : isGuest && isExhausted
                  ? `Your ${guestInitialCredits} free guest credits have been used. Continue with Google to keep planning trips with ${APP_NAME} — all your saved trips stay with you.`
                  : isGuest
                    ? `You have ${credits} credits remaining, and generating a trip requires ${tripCost} credits. Continue with Google to keep using ${APP_NAME}.`
                    : `You have ${credits} Trip Coins left, and generating a trip requires ${tripCost} coins. Recharge to keep planning.`}
            </DialogDescription>
          </DialogHeader>

          <div className="relative mt-5 flex items-center justify-center gap-3 rounded-2xl border border-blue-100 bg-white/80 px-4 py-3 text-sm">
            <div className="flex items-center gap-1.5 font-semibold text-slate-900">
              <FaCoins className="text-amber-500" />
              <span>{credits} credits left</span>
            </div>
            <span className="h-4 w-px bg-slate-200" />
            <div className="flex items-center gap-1 text-slate-600">
              <Sparkles className="h-3.5 w-3.5 text-blue-600" />
              <span>{tripCost} per trip</span>
            </div>
          </div>

          {isGuest ? (
            <div className="relative mt-6 space-y-3">
              <Button
                onClick={handleGoogleContinue}
                disabled={loading}
                className="h-12 w-full gap-3 rounded-xl bg-blue-600 text-base font-semibold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-700"
              >
                {loading ? (
                  <LoaderCircle className="h-5 w-5 animate-spin" />
                ) : (
                  <span className="rounded-full bg-white p-1">
                    <FcGoogle className="h-4 w-4" />
                  </span>
                )}
                {loading ? "Connecting..." : "Continue with Google"}
                {!loading && <ArrowRight className="h-4 w-4" />}
              </Button>

              <p className="text-xs text-slate-500">
                Your existing trips and activity are preserved automatically.
              </p>

              {error && (
                <p className="text-sm text-red-600" role="alert">
                  {error}
                </p>
              )}

              <Button
                variant="ghost"
                size="sm"
                onClick={handleViewTrips}
                disabled={loading}
                className="text-slate-500 hover:text-slate-800"
              >
                View my saved trips
              </Button>
            </div>
          ) : (
            <div className="relative mt-6 space-y-2">
              <Button
                onClick={handleBuyCoins}
                className="h-12 w-full gap-2 rounded-xl bg-blue-600 text-base font-semibold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-700"
              >
                Buy Trip Coins <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => dispatch(closeCreditModal())}
                className="text-slate-500 hover:text-slate-800"
              >
                Maybe later
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
