import { useState } from "react";
import { useSelector } from "react-redux";
import { FcGoogle } from "react-icons/fc";
import { FaCoins } from "react-icons/fa";
import { LoaderCircle, X } from "lucide-react";

import type { RootState } from "@/redux/store";
import { useGoogleAuth } from "@/hooks/useGoogleAuth";
import { Button } from "@/components/ui/button";

export default function LowCreditBanner() {
  const { user, creditConfig } = useSelector((state: RootState) => state.auth);
  const { signInWithGoogle, loading, error } = useGoogleAuth();
  const [dismissed, setDismissed] = useState(false);

  if (!user || !user.isGuest) {
    return null;
  }

  const credits = user.tripCoins;
  const isExhausted = credits === 0;
  const isLow = credits > 0 && credits <= creditConfig.lowCreditThreshold;

  // Only show when credits are running low or exhausted (and allow dismissing non-zero reminder)
  if (!isExhausted && (!isLow || dismissed)) {
    return null;
  }

  return (
    <div
      className={`mb-6 flex flex-col gap-3 rounded-2xl border px-4 py-3 text-sm backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between ${
        isExhausted
          ? "border-amber-200 bg-amber-50/90 text-amber-950"
          : "border-blue-200/90 bg-white/75 text-slate-800 shadow-[0_4px_20px_rgba(37,99,235,0.08)]"
      }`}
    >
      <div className="flex items-start gap-2.5 sm:items-center">
        <span
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full sm:mt-0 ${
            isExhausted
              ? "bg-amber-100 text-amber-700"
              : "bg-blue-50 text-blue-600"
          }`}
        >
          <FaCoins className="text-sm" />
        </span>
        <div>
          <p className="font-medium">
            {isExhausted
              ? `All ${creditConfig.guestInitialCredits} free credits used`
              : `Only ${credits} free ${credits === 1 ? "credit" : "credits"} left`}
          </p>
          <p className="text-xs text-slate-600">
            {isExhausted
              ? "Continue with Google to keep planning trips — your saved trips are preserved."
              : "Create a free account with Google to save your trips and top up anytime."}
          </p>
          {error && (
            <p className="mt-1 text-xs text-red-600" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Button
          size="sm"
          onClick={signInWithGoogle}
          disabled={loading}
          className="h-9 gap-2 rounded-xl bg-blue-600 px-3.5 text-white hover:bg-blue-700"
        >
          {loading ? (
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <span className="rounded-full bg-white p-0.5">
              <FcGoogle className="h-3.5 w-3.5" />
            </span>
          )}
          {loading ? "Connecting..." : "Continue with Google"}
        </Button>

        {!isExhausted && (
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss reminder"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
