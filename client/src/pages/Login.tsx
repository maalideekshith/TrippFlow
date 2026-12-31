import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { motion } from "motion/react";
import { FcGoogle } from "react-icons/fc";
import { Plane, Sparkles, Wallet, Map, LoaderCircle, ArrowRight } from "lucide-react";
import { isAxiosError } from "axios";
import type { AppDispatch, RootState } from "../redux/store";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

import api from "../lib/axios";
import {
    setCreditConfig,
    setGuestAlreadyConverted,
    setUser,
} from "@/redux/authSlice";
import type { CreditConfig, User } from "@/redux/authSlice";
import { useGoogleAuth } from "@/hooks/useGoogleAuth";
import tripIcon from "../assets/icon.png";
import { FaCoins } from "react-icons/fa";
import { APP_NAME } from "@/lib/helpers";

const features = [
    { icon: Sparkles, title: "AI Itineraries" },
    { icon: Wallet, title: "Smart Budget" },
    { icon: Map, title: "Easy Routes" },
];

// Thin grid lines
const verticalLines = ["15%", "50%", "85%"];
const horizontalLines = ["25%", "75%"];

export default function Login() {
    const dispatch = useDispatch<AppDispatch>();
    const navigate = useNavigate();
    const { user, guestAlreadyConverted, creditConfig } = useSelector(
        (state: RootState) => state.auth
    );
    const { signInWithGoogle, loading, error, setError } = useGoogleAuth();
    const [guestLoading, setGuestLoading] = useState(false);

    const isActiveGuest = Boolean(user?.isGuest);

    const handleGoogleLogin = async () => {
        const result = await signInWithGoogle();
        if (result) {
            navigate("/home", { replace: true });
        }
    };

    const handleContinueAsGuest = async () => {
        if (isActiveGuest) {
            navigate("/home", { replace: true });
            return;
        }

        try {
            setGuestLoading(true);
            setError("");
            const { data } = await api.post<{
                success: boolean;
                user: User;
                creditConfig?: CreditConfig;
            }>("/api/auth/guest");

            if (data.creditConfig) {
                dispatch(setCreditConfig(data.creditConfig));
            }
            dispatch(setUser(data.user));
            navigate("/home", { replace: true });
        } catch (err) {
            if (isAxiosError(err)) {
                if (
                    err.response?.data?.code === "GUEST_ALREADY_CONVERTED" ||
                    err.response?.data?.guestAlreadyConverted
                ) {
                    dispatch(setGuestAlreadyConverted(true));
                }
                setError(
                    err.response?.data?.message ||
                    "Could not start guest session. Please continue with Google."
                );
            } else {
                setError("Could not start guest session. Please try again.");
            }
        } finally {
            setGuestLoading(false);
        }
    };

    return (
        <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-b from-[#e8f0ff] via-white to-[#f3f7ff] p-4 text-slate-900">
            {/* Soft blue blobs */}
            <motion.div
                className="absolute -left-24 top-0 h-72 w-72 rounded-full bg-blue-300/40 blur-3xl sm:h-96 sm:w-96"
                animate={{ y: [0, 50, 0], x: [0, 30, 0] }}
                transition={{ duration: 8, repeat: Infinity }}
            />
            <motion.div
                className="absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-sky-200/60 blur-3xl sm:h-96 sm:w-96"
                animate={{ y: [0, -50, 0], x: [0, -30, 0] }}
                transition={{ duration: 9, repeat: Infinity }}
            />

            {/* Grid lines that draw themselves */}
            {verticalLines.map((left, i) => (
                <motion.div
                    key={left}
                    className="absolute top-0 h-full w-px origin-top bg-blue-300/40"
                    style={{ left }}
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{ duration: 1.2, delay: i * 0.2 }}
                />
            ))}
            {horizontalLines.map((top, i) => (
                <motion.div
                    key={top}
                    className="absolute left-0 h-px w-full origin-left bg-blue-300/40"
                    style={{ top }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 1.2, delay: i * 0.2 }}
                />
            ))}

            {/* Small tech text */}
            <p className="absolute left-[16%] top-[26%] hidden text-sm tracking-[0.6em] text-blue-700/50 sm:block">
                {APP_NAME}
            </p>

            {/* Flying airplane */}
            <motion.div
                className="absolute left-0 top-[25%] flex -translate-y-1/2 items-center"
                initial={{ x: "-20vw" }}
                animate={{ x: "110vw", y: [0, -25, 0, 25, 0] }}
                transition={{ duration: 9, repeat: Infinity, ease: "linear" }}
            >
                <div className="h-px w-32 bg-gradient-to-r from-transparent to-blue-500" />
                <Plane className="h-9 w-9 rotate-45 text-blue-600" />
            </motion.div>

            {/* Login card */}
            <motion.div
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
                className="relative w-full max-w-md"
            >
                <Card className="rounded-3xl border-white/80 bg-white/55 text-slate-900 shadow-[0_8px_30px_rgba(37,99,235,0.08)] backdrop-blur-xl">
                    <CardContent className="space-y-6 p-6 text-center sm:p-8">
                        <div className="flex flex-col items-center gap-2">
                            <motion.img
                                src={tripIcon}
                                alt={APP_NAME}
                                className="h-16 w-16 object-contain"
                                animate={{ y: [0, -8, 0] }}
                                transition={{ duration: 3, repeat: Infinity }}
                            />
                            <p className="bg-gradient-to-r from-slate-900 to-blue-700 bg-clip-text text-xl font-bold tracking-tight text-transparent">
                                {APP_NAME}
                            </p>
                        </div>

                        <Badge className="gap-1 border-blue-200 bg-white/70 text-blue-700">
                            <Sparkles className="h-3 w-3" /> Your next adventure starts here
                        </Badge>

                        <div>
                            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                                Travel more.
                                <br />
                                <span className="text-blue-600">Plan less.</span>
                            </h1>
                            <p className="mt-3 text-sm text-slate-600">
                                {APP_NAME} creates personalized trips based on your interests, dates and budget.
                            </p>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                            {features.map(({ icon: Icon, title }) => (
                                <div key={title} className="rounded-xl border border-white/80 bg-white/60 p-3">
                                    <Icon className="mx-auto mb-1 h-5 w-5 text-blue-600" />
                                    <p className="text-xs text-slate-700">{title}</p>
                                </div>
                            ))}
                        </div>

                        <div className="flex flex-col items-center gap-3">
                            <motion.div className="w-full" whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                                <Button
                                    onClick={handleGoogleLogin}
                                    disabled={loading || guestLoading}
                                    className="h-12 w-full gap-3 rounded-xl bg-blue-600 text-base font-semibold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-700"
                                >
                                    {loading ? (
                                        <LoaderCircle className="h-5 w-5 animate-spin" />
                                    ) : (
                                        <span className="rounded-full bg-white p-1">
                                            <FcGoogle className="h-4 w-4" />
                                        </span>
                                    )}
                                    {loading ? "Signing in..." : "Continue with Google"}
                                    {!loading && <ArrowRight className="h-4 w-4" />}
                                </Button>
                            </motion.div>

                            {!guestAlreadyConverted && (
                                <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                                    <Button
                                        onClick={handleContinueAsGuest}
                                        disabled={loading || guestLoading}
                                        className="h-9 w-fit gap-2 rounded-xl bg-blue-600 px-5 text-xs font-semibold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-700"
                                    >
                                        {guestLoading ? (
                                            <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                                        ) : null}
                                        {isActiveGuest
                                            ? "Back to TrippFlow as Guest"
                                            : `Try as guest with ${creditConfig.guestInitialCredits} free credits`}
                                    </Button>
                                </motion.div>
                            )}
                        </div>

                        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

                        <p className="flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-white/60 px-3 py-2 text-sm text-blue-700">
                            <FaCoins />
                            {isActiveGuest ? (
                                <span>
                                    Keep your <b>{user?.tripCoins ?? 0} remaining credits</b> & saved trips
                                </span>
                            ) : guestAlreadyConverted ? (
                                <span>Sign in with Google to access your trips & credits</span>
                            ) : (
                                <span>
                                    Get <b>{creditConfig.guestInitialCredits} Free Credits</b> to start
                                </span>
                            )}
                        </p>
                    </CardContent>
                </Card>
            </motion.div>
        </main>
    );
}