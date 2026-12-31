import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { FaCoins } from "react-icons/fa";
import { FcGoogle } from "react-icons/fc";
import { LoaderCircle } from "lucide-react";
import type { RootState, AppDispatch } from "../redux/store";
import api from "../lib/axios";
import { logoutUser, openCreditModal } from "@/redux/authSlice";
import { APP_NAME } from "@/lib/helpers";
import { useGoogleAuth } from "@/hooks/useGoogleAuth";
import TransactionHistory from "./TransactionHistory";

import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

import logo from "../assets/icon.png";

export default function Navbar() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { user } = useSelector((state: RootState) => state.auth);
  const { signInWithGoogle, loading: googleLoading } = useGoogleAuth();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [showLogout, setShowLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const isGuest = user?.isGuest ?? false;
  const credits = user?.tripCoins ?? 0;

  const handleLogout = async () => {
    try {
      setLoggingOut(true);
      setLogoutError("");
      await api.post("/api/auth/logout");
      dispatch(logoutUser());
      navigate("/login", { replace: true });
    } catch {
      setLogoutError("Couldn't log out, try again.");
    } finally {
      setLoggingOut(false);
    }
  };

  const handleBuyCoinsClick = () => {
    if (isGuest) {
      dispatch(openCreditModal("purchase_guest"));
      return;
    }
    navigate("/home#coins");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/80 bg-white/60 backdrop-blur-xl">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <button onClick={() => navigate("/home")} className="flex items-center gap-2">
          <img src={logo} alt={APP_NAME} className="h-8 w-8 object-contain" />
          <span className="text-lg font-semibold">{APP_NAME}</span>
        </button>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => navigate("/home#coins")}
            title={isGuest ? "Free guest credits remaining" : "Available Trip Coins"}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium transition ${
              credits === 0
                ? "border-amber-200 bg-amber-50/90 text-amber-700 hover:bg-amber-100"
                : "border-blue-200 bg-white/70 text-blue-700 hover:bg-white"
            }`}
          >
            <FaCoins className="text-xs" />
            <span>{credits}</span>
            <span className="hidden text-xs font-normal text-slate-500 sm:inline">
              credits
            </span>
          </button>

          {isGuest && (
            <Button
              size="sm"
              variant="outline"
              onClick={signInWithGoogle}
              disabled={googleLoading}
              className="hidden h-8 gap-1.5 rounded-full border-blue-200 bg-white/80 px-3 text-xs font-medium text-slate-800 hover:bg-white sm:inline-flex"
            >
              {googleLoading ? (
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FcGoogle className="h-3.5 w-3.5" />
              )}
              {googleLoading ? "Signing in..." : "Sign in"}
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2 outline-none">
              <Avatar className="size-8">
                <AvatarImage
                  src={user?.photoUrl ?? undefined}
                  alt={user?.name || "User"}
                  referrerPolicy="no-referrer"
                  className="size-full object-cover"
                />
                <AvatarFallback className={isGuest ? "bg-slate-200 text-slate-700" : "bg-blue-600 text-white"}>
                  {isGuest ? "G" : user?.name?.charAt(0)?.toUpperCase() || "U"}
                </AvatarFallback>
              </Avatar>
              <span className="hidden max-w-28 truncate text-sm lg:block">
                {isGuest ? "Guest" : user?.name}
              </span>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-52">
              {isGuest && (
                <>
                  <div className="px-2 py-1.5">
                    <p className="text-xs font-semibold text-slate-900">Guest Session</p>
                    <p className="text-xs text-slate-500">{credits} free credits left</p>
                  </div>
                  <DropdownMenuSeparator />
                </>
              )}
              {!isGuest && user?.role === "ADMIN" && (
                <DropdownMenuItem onClick={() => navigate("/admin")}>
                  Admin Dashboard
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => navigate("/trips")}>Previous trips</DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate("/plan-trip")}>Plan a trip</DropdownMenuItem>
              <DropdownMenuItem onClick={handleBuyCoinsClick}>Buy coins</DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setHistoryOpen(true)}
                className="cursor-pointer"
              >
                Transaction History
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {isGuest ? (
                <DropdownMenuItem
                  onClick={signInWithGoogle}
                  disabled={googleLoading}
                  className="gap-2 font-medium text-blue-700 focus:text-blue-700"
                >
                  <FcGoogle className="h-4 w-4" />
                  Continue with Google
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  onClick={() => setShowLogout(true)}
                  className="text-red-600 focus:text-red-600"
                >
                  Log out
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          <TransactionHistory
            open={historyOpen}
            onOpenChange={setHistoryOpen}
          />
        </div>
      </nav>

      <Dialog open={showLogout} onOpenChange={setShowLogout}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Log out?</DialogTitle>
            <DialogDescription>You'll need to sign in again next time.</DialogDescription>
          </DialogHeader>
          {logoutError && <p className="text-sm text-red-600" role="alert">{logoutError}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowLogout(false)} disabled={loggingOut}>Cancel</Button>
            <Button variant="destructive" onClick={handleLogout} disabled={loggingOut}>
              {loggingOut ? "Logging out..." : "Log out"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  );
}
