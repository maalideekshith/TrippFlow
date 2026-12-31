import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  Plane,
  LoaderCircle,
  Check,
} from "lucide-react";

import { Progress } from "@/components/ui/progress";

const stages = [
  "Researching your destination",
  "Discovering attractions and places",
  "Creating day-wise itinerary",
  "Calculating travel expenses",
  "Retrieving destination images",
  "Finding location coordinates",
  "Finalizing your trip",
];

export default function GenerationLoading() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setStep((s) =>
        Math.min(s + 1, stages.length - 1)
      );
    }, 2500);

    return () => clearInterval(timer);
  }, []);

  const progressValue = ((step + 1) / (stages.length + 1)) * 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#e2ecff] via-[#f7faff] to-[#e9f4ff] p-4">

      {/* Atmospheric ambient blobs */}
      <motion.div
        className="pointer-events-none absolute -left-32 top-16 h-80 w-80 rounded-full bg-blue-400/30 blur-3xl sm:h-[26rem] sm:w-[26rem]"
        animate={{ scale: [1, 1.12, 1], x: [0, 24, 0] }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="pointer-events-none absolute -right-24 bottom-8 h-80 w-80 rounded-full bg-sky-300/40 blur-3xl sm:h-[26rem] sm:w-[26rem]"
        animate={{ scale: [1, 1.1, 1], y: [0, -20, 0] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[30rem] w-[30rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-200/30 blur-3xl"
        animate={{ opacity: [0.4, 0.75, 0.4] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Subtle faint grid backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(59,130,246,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(59,130,246,0.08) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      {/* Flying airplane behind the card */}
      <motion.div
        className="pointer-events-none absolute left-0 top-[22%] z-0 flex items-center"
        initial={{ x: "-20vw" }}
        animate={{
          x: "110vw",
          y: [0, -22, 0, 22, 0],
        }}
        transition={{
          duration: 7.5,
          repeat: Infinity,
          ease: "linear",
        }}
      >
        <div className="h-px w-36 bg-gradient-to-r from-transparent via-blue-400/70 to-blue-600" />
        <Plane className="h-8 w-8 rotate-45 text-blue-600/85 drop-shadow-[0_4px_12px_rgba(37,99,235,0.35)]" />
      </motion.div>

      {/* Main glass card */}
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-white/90 bg-white/70 p-6 shadow-[0_24px_70px_rgba(37,99,235,0.16)] backdrop-blur-2xl sm:p-8"
      >
        {/* Top subtle accent shimmer */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-600 via-sky-400 to-blue-600" />

        {/* Animated flight emblem */}
        <div className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center">
          <motion.div
            className="absolute inset-0 rounded-full bg-blue-400/20"
            animate={{ scale: [1, 1.32, 1], opacity: [0.6, 0, 0.6] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            className="absolute inset-0 rounded-full border-[1.5px] border-dashed border-blue-400/70"
            animate={{ rotate: 360 }}
            transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
          />
          <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-lg shadow-blue-600/30">
            <motion.div
              animate={{ y: [0, -2, 0], x: [0, 1.5, 0] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            >
              <Plane className="h-6 w-6 rotate-45" />
            </motion.div>
          </div>
        </div>

        <h1 className="bg-gradient-to-r from-slate-900 via-blue-800 to-blue-600 bg-clip-text text-center text-2xl font-bold tracking-tight text-transparent sm:text-[1.7rem]">
          Planning your trip...
        </h1>

        <p className="mt-1.5 text-center text-sm text-slate-600">
          Our AI agents are preparing your personalized trip.
        </p>

        {/* Progress track */}
        <div className="relative mt-6">
          <Progress
            value={progressValue}
            className="[&_[data-slot=progress-track]]:h-2.5 [&_[data-slot=progress-track]]:overflow-hidden [&_[data-slot=progress-track]]:rounded-full [&_[data-slot=progress-track]]:bg-blue-100/90 [&_[data-slot=progress-indicator]]:rounded-full [&_[data-slot=progress-indicator]]:bg-gradient-to-r [&_[data-slot=progress-indicator]]:from-blue-600 [&_[data-slot=progress-indicator]]:to-sky-400 [&_[data-slot=progress-indicator]]:transition-all [&_[data-slot=progress-indicator]]:duration-700"
          />
        </div>

        {/* Stages timeline */}
        <ul className="mt-6 space-y-2">
          {stages.map((text, i) => {
            const isCompleted = i < step;
            const isActive = i === step;

            return (
              <motion.li
                key={text}
                initial={{ opacity: 0.6, x: -4 }}
                animate={{ opacity: isActive || isCompleted ? 1 : 0.55, x: 0 }}
                transition={{ duration: 0.3 }}
                className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-all duration-300 ${
                  isActive
                    ? "border border-blue-200/90 bg-gradient-to-r from-blue-50/95 to-sky-50/70 font-semibold text-blue-700 shadow-[0_4px_14px_rgba(37,99,235,0.08)]"
                    : isCompleted
                      ? "border border-transparent bg-white/40 font-medium text-slate-700"
                      : "border border-transparent text-slate-400"
                }`}
              >
                {isCompleted ? (
                  <motion.span
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-sm"
                  >
                    <Check className="h-3 w-3 stroke-[3]" />
                  </motion.span>
                ) : isActive ? (
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                    <LoaderCircle className="h-5 w-5 animate-spin text-blue-600" />
                  </span>
                ) : (
                  <span className="h-5 w-5 shrink-0 rounded-full border border-slate-300/90 bg-white/60" />
                )}

                <span className="flex-1">{text}</span>

                {isActive && (
                  <motion.span
                    className="h-2 w-2 shrink-0 rounded-full bg-blue-500"
                    animate={{ scale: [1, 1.4, 1], opacity: [1, 0.4, 1] }}
                    transition={{ duration: 1.2, repeat: Infinity }}
                  />
                )}
              </motion.li>
            );
          })}
        </ul>

        <p className="mt-6 text-center text-xs text-slate-500">
          Estimated progress. Please wait for your trip.
        </p>
      </motion.div>
    </div>
  );
}
