import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion, useScroll, useTransform } from "motion/react";
import api from "@/lib/axios";
import axios from "axios";
import LoadingScreen from "@/components/LoadingScreen";
import { MapContainer, TileLayer, Marker, Popup, Polyline } from "react-leaflet";
import { FaWhatsapp } from "react-icons/fa";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import {
  ArrowLeft, Wallet, Receipt, PiggyBank, User, CalendarDays, Users, Clock, Phone,
  TriangleAlert, ExternalLink, PackageOpen,
  Plane, MapPin, BedDouble, Utensils, Lightbulb, BookOpen,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import type {
  Trip,
  Activity,
  TravelPackage,
} from "@/types/trip";

import PageLayout from "@/components/PageLayout";
import Img from "@/components/img";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { APP_NAME, glass, money, formatDate } from "@/lib/helpers";

const chartColors = ["#2563eb", "#0ea5e9", "#38bdf8", "#6366f1", "#818cf8", "#94a3b8"];

// Approximate geographical boundaries of India
const INDIA_BOUNDS: L.LatLngBoundsExpression = [
  [6.5, 68],
  [37.6, 97.5],
];



// Create Google Maps style location pins
const numberIcon = (n: number) =>
  L.divIcon({
    className: "",
    html: `
      <div style="position:relative;width:36px;height:44px;">
        <svg width="36" height="44" viewBox="0 0 36 44">
          <path
            d="M18 1C8.6 1 1 8.6 1 18C1 30 18 43 18 43C18 43 35 30 35 18C35 8.6 27.4 1 18 1Z"
            fill="#2563eb"
            stroke="white"
            stroke-width="2"
          />
          <circle cx="18" cy="17" r="11" fill="white"/>
          <text
            x="18"
            y="21"
            text-anchor="middle"
            font-size="12"
            font-weight="bold"
            fill="#2563eb"
          >${n}</text>
        </svg>
      </div>
    `,
    iconSize: [36, 44],
    iconAnchor: [18, 44],
    popupAnchor: [0, -44],
  });

// Calculate the total package price for the group.
const packagePrice = (
  travelPackage: TravelPackage,
  travellers: number
) => {
  return travelPackage.pricingType === "PER_PERSON"
    ? travelPackage.price * travellers
    : travelPackage.price;
};

// Scroll-linked vertical flight path for the Itinerary tab
function ItineraryFlightTrack({ children }: { children: ReactNode }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start 75%", "end 65%"],
  });

  const lineScale = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const planeTop = useTransform(scrollYProgress, [0, 1], ["0%", "96%"]);

  return (
    <div ref={trackRef} className="relative mt-6 pl-10 sm:pl-12">
      {/* Dashed route rail */}
      <div className="pointer-events-none absolute bottom-4 left-[15px] top-2 w-px border-l-2 border-dashed border-blue-200 sm:left-[19px]" />

      {/* Solid blue progress fill */}
      <motion.div
        style={{ scaleY: lineScale, transformOrigin: "top" }}
        className="pointer-events-none absolute bottom-4 left-[15px] top-2 w-[2px] rounded-full bg-gradient-to-b from-blue-600 via-sky-500 to-blue-400 sm:left-[19px]"
      />

      {/* Downward-pointing airplane traveling along the track as you scroll */}
      <motion.div
        style={{ top: planeTop }}
        className="pointer-events-none absolute left-[2px] z-10 flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-[0_6px_18px_rgba(37,99,235,0.4)] ring-4 ring-white sm:left-[6px]"
      >
        <Plane className="h-3.5 w-3.5 rotate-[135deg]" />
      </motion.div>

      {/* Landing pin at bottom of route */}
      <div className="pointer-events-none absolute bottom-1 left-[10px] h-3 w-3 rounded-full border-2 border-white bg-blue-600 shadow-sm sm:left-[14px]" />

      {children}
    </div>
  );
}

export default function TripOverview() {
  const { id } = useParams();
  const navigate = useNavigate();


  // 0 means all days; other values select a single day.
  const [selectedDay, setSelectedDay] = useState(0);

  const [openPackage, setOpenPackage] =
    useState<TravelPackage | null>(null);
  // Store trip details from backend
  const [trip, setTrip] = useState<Trip | null>(null);

  // API loading state
  const [loading, setLoading] = useState(true);

  // API error state
  const [error, setError] = useState("");

  // Matching travel packages from backend
  const [matched, setMatched] = useState<TravelPackage[]>([]);
  const [packagesLoading, setPackagesLoading] = useState(true);
  const [packagesError, setPackagesError] = useState("");
  const [packageRetry, setPackageRetry] = useState(0);

  // Fetch packages once per trip, independently of the trip details.
  useEffect(() => {
    setMatched([]);
    setOpenPackage(null);
    setPackagesError("");
    if (!id) {
      setPackagesLoading(false);
      return;
    }

    const controller = new AbortController();
    const fetchPackages = async () => {
      setPackagesLoading(true);
      try {
        const response = await api.get<{
          success: boolean;
          packages: TravelPackage[];
        }>(`/api/trips/${id}/packages`, {
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setMatched(response.data.packages);
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        setPackagesError(axios.isAxiosError(error)
          ? error.response?.data?.message || "Failed to load travel packages"
          : "Something went wrong");
      } finally {
        if (!controller.signal.aborted) setPackagesLoading(false);
      }
    };
    fetchPackages();
    return () => controller.abort();
  }, [id, packageRetry]);

  // Fetch trip details using URL parameter
  useEffect(() => {

    if (!id) {
      setTrip(null);
      setError("Invalid trip ID");
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    const fetchTrip = async () => {

      try {

        setLoading(true);
        setError("");
        setTrip(null);
        setSelectedDay(0);

        // Fetch trip from backend
        const response = await api.get<{
          success: boolean;
          trip: Trip;
        }>(`/api/trips/${id}`, {
          signal: controller.signal,
        });

        if (!controller.signal.aborted) {
          setTrip(response.data.trip);
        }

      } catch (error) {

        if (controller.signal.aborted) {
          return;
        }

        console.error("Fetch trip error:", error);

        if (axios.isAxiosError(error)) {
          setError(
            error.response?.data?.message ||
            "Failed to load trip"
          );
        } else {
          setError("Something went wrong");
        }

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchTrip();

    // Cancel request when component unmounts
    return () => controller.abort();

  }, [id]);

  // Show loading screen while fetching trip
  if (loading) {
    return <LoadingScreen />;
  }

  // Show error if trip is unavailable
  if (error || !trip) {
    return (
      <PageLayout>

        <div
          className={`mx-auto max-w-md rounded-3xl p-8 text-center ${glass}`}
        >

          <h1 className="text-2xl font-bold">
            Trip unavailable
          </h1>

          <p className="mt-2 text-sm text-slate-600">
            {error || "Trip not found"}
          </p>

          <Button
            onClick={() => navigate("/trips")}
            className="mt-5 bg-blue-600 text-white hover:bg-blue-700"
          >
            Back to My Trips
          </Button>

        </div>

      </PageLayout>
    );
  }

  // Use the backend estimate; calculate the budget warning locally.
  const estimated = trip.estimated;
  const remaining = trip.budget - estimated;
  const withinBudget = remaining >= 0;
  const used = trip.budget > 0 ? Math.round((estimated / trip.budget) * 100) : 0;
  const perPerson = Math.round(estimated / trip.travellers);
  const dayCosts = trip.itinerary.map((d) => ({ day: `Day ${d.day}`, cost: d.estimatedCost }));


  // map points: all days, or only the selected day
  const activities = selectedDay === 0
    ? trip.itinerary.flatMap((d) => d.activities)
    : (trip.itinerary[selectedDay - 1]?.activities ?? []);

  // Skip missing or invalid coordinates before passing them to Leaflet.
  // Only display valid coordinates within India's bounds
  const points = activities.filter(
    (a): a is Activity & {
      lat: number;
      lng: number;
    } =>
      typeof a.lat === "number" &&
      typeof a.lng === "number" &&
      Number.isFinite(a.lat) &&
      Number.isFinite(a.lng) &&
      a.lat >= 6.5 &&
      a.lat <= 37.6 &&
      a.lng >= 68 &&
      a.lng <= 97.5
  );

  // Convert coordinates into Leaflet format

  const line = points.map((p) => [p.lat, p.lng] as [number, number]);

  const summaryCards = [
    { label: "Total budget", value: money(trip.budget), icon: Wallet, color: "" },
    { label: "Estimated", value: money(estimated), icon: Receipt, color: "" },
    { label: "Remaining", value: money(remaining), icon: PiggyBank, color: remaining >= 0 ? "text-emerald-600" : "text-red-600" },
    { label: "Per person", value: money(perPerson), icon: User, color: "" },
    { label: "Duration", value: `${trip.days} Days`, icon: CalendarDays, color: "" },
    { label: "Travellers", value: `${trip.travellers} Guests`, icon: Users, color: "" },
  ];

  // styled info card used in the Overview tab
  const listCard = (
    title: string,
    items: string[],
    Icon: LucideIcon,
    accent: {
      iconBg: string;
      dot: string;
      bar: string;
      iconClass?: string;
    }
  ) => (
    <div className="group relative overflow-hidden rounded-2xl border border-white/90 bg-white/75 p-5 shadow-[0_8px_28px_rgba(37,99,235,0.07)] backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200/80 hover:bg-white/90 hover:shadow-[0_12px_32px_rgba(37,99,235,0.12)]">
      <div className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${accent.bar}`} />
      <div className="flex items-center gap-3">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${accent.iconBg}`}>
          <Icon className={`h-4 w-4 ${accent.iconClass ?? ""}`} />
        </span>
        <h3 className="text-base font-semibold tracking-tight text-slate-900">{title}</h3>
      </div>
      <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-600">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2.5">
            <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${accent.dot}`} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );


  // Share complete trip itinerary on WhatsApp
  const shareOnWhatsApp = () => {

    // Generate day-wise itinerary text
    const itineraryText = trip.itinerary
      .map((day) => {

        const activities = day.activities
          .map(
            (activity) =>
              `• ${activity.time} - ${activity.placeName}
  Duration: ${activity.duration}
  Est. Cost: ${money(activity.estimatedCost)}`
          )
          .join("\n");

        return `
*Day ${day.day}: ${day.title}*
📅 ${formatDate(day.date)}
🚕 ${day.transport}
💰 Day Cost: ${money(day.estimatedCost)}

${activities}
`;
      })
      .join("\n");

    // Generate budget breakdown
    const budgetText = trip.budgetBreakdown
      .map(
        (item) =>
          `• ${item.name}: ${money(item.value)}`
      )
      .join("\n");

    // Complete WhatsApp message
    const message = `
🌍 *${trip.title}*

✨ *TRIP OVERVIEW*

📍 From: ${trip.origin}
📍 Destination: ${trip.destination}
📅 Start: ${formatDate(trip.startDate)}
📅 End: ${formatDate(trip.endDate)}
🗓️ Duration: ${trip.days} Days / ${trip.nights} Nights
👥 Travellers: ${trip.travellers}
💳 Planned Budget: ${money(trip.budget)}
💰 Estimated Expenses: ${money(trip.estimated)}

━━━━━━━━━━━━━━

🗺️ *DAY-WISE ITINERARY*

${itineraryText}

━━━━━━━━━━━━━━

💰 *BUDGET BREAKDOWN*

${budgetText}

*Total Estimated Cost: ${money(trip.estimated)}*

━━━━━━━━━━━━━━

💡 *TRAVEL TIPS*

${trip.tips.map((tip) => `• ${tip}`).join("\n")}

All expenses are estimates for the entire group.

🤖 Planned with *${APP_NAME}*
Travel more. Plan less.
`.trim();

    // Open WhatsApp with generated message
    window.open(
      `https://wa.me/?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <PageLayout>
      {/* top bar */}
      <div className="flex items-center justify-between gap-3">
        <button onClick={() => navigate("/trips")} className="flex items-center gap-1 text-sm text-blue-700 hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to My Trips
        </button>

        <Button
          onClick={shareOnWhatsApp}
          className="gap-2 bg-[#25D366] text-white hover:bg-[#1ebe5d]"
        >
          <FaWhatsapp className="h-5 w-5" />
          Share Trip
        </Button>
      </div>



      {/* hero */}
      <div className="relative mt-4 flex min-h-64 items-end overflow-hidden rounded-3xl sm:min-h-80">
        <Img src={trip.coverImage} className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/20 to-transparent" />
        <div className="relative w-full p-4 pt-24 text-white sm:p-8 sm:pt-32">
          <div className="flex flex-wrap gap-2 text-xs">
            {[`${trip.origin} → ${trip.destination}`, `${trip.days} Days / ${trip.nights} Nights`, `${trip.travellers} Travellers`, `${formatDate(trip.startDate)} - ${formatDate(trip.endDate)}`].map((chip) => (
              <span key={chip} className="rounded-full bg-white/20 px-3 py-1 backdrop-blur">{chip}</span>
            ))}
          </div>
          <h1 className="mt-3 break-words text-2xl font-bold sm:text-3xl lg:text-4xl">{trip.title}</h1>
          <p className="mt-1 hidden sm:block max-w-xl text-sm text-white/85">{trip.summary}</p>
        </div>
      </div>

      {/* summary cards */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {summaryCards.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className={`rounded-2xl p-3 sm:p-4 ${glass}`}>
            <div className="flex items-center justify-between text-xs text-slate-500">
              {label} <Icon className="h-4 w-4 text-blue-600" />
            </div>
            <p className={`mt-1 text-base font-bold sm:text-lg ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* tabs */}
      <Tabs defaultValue="overview" className="mt-6">
        <TabsList className="!flex !h-auto min-h-10 w-full flex-wrap items-center justify-start gap-1 rounded-xl bg-white/60 p-1.5">

          <TabsTrigger className="!h-auto min-h-9" value="overview">
            Overview
          </TabsTrigger>

          <TabsTrigger className="!h-auto min-h-9" value="itinerary">
            Itinerary
          </TabsTrigger>

          <TabsTrigger className="!h-auto min-h-9" value="budget">
            Budget
          </TabsTrigger>

          <TabsTrigger className="!h-auto min-h-9" value="map">
            Map
          </TabsTrigger>

          <TabsTrigger className="!h-auto min-h-9" value="guides">
            Travel Guides
          </TabsTrigger>

        </TabsList>
        {/* ---------- Overview ---------- */}
        <TabsContent value="overview" className={`mt-4 space-y-6 rounded-3xl p-5 sm:p-8 ${glass}`}>
          <div className="relative overflow-hidden rounded-2xl border border-blue-100/90 bg-gradient-to-br from-blue-50/85 via-white/85 to-sky-50/75 p-5 shadow-[0_8px_28px_rgba(37,99,235,0.07)] sm:p-6">
            <Plane className="pointer-events-none absolute -right-4 -top-4 h-28 w-28 rotate-45 text-blue-500/[0.06]" />
            <div className="relative flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-md shadow-blue-600/20">
                <Plane className="h-5 w-5 rotate-45" />
              </span>
              <h2 className="bg-gradient-to-r from-slate-900 to-blue-700 bg-clip-text text-xl font-bold tracking-tight text-transparent sm:text-2xl">
                Destination intro &amp; highlights
              </h2>
            </div>
            <p className="relative mt-3.5 text-sm leading-relaxed text-slate-600 sm:text-[15px]">
              {trip.summary}
            </p>
            <div className="relative mt-4 flex flex-wrap gap-2">
              {trip.highlights.map((h) => (
                <Badge
                  key={h}
                  variant="secondary"
                  className="h-auto max-w-full shrink gap-1.5 whitespace-normal rounded-full border border-blue-200/80 bg-white/85 px-3 py-1.5 text-left text-xs font-medium text-slate-700 shadow-sm"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                  {h}
                </Badge>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {trip.itinerary.slice(0, 3).map((d) => (
              <div
                key={d.day}
                className="overflow-hidden rounded-2xl shadow-md shadow-slate-900/10 ring-1 ring-white/80"
              >
                <Img
                  src={d.activities[0]?.imageUrl || trip.coverImage}
                  className="h-36 w-full transition-transform duration-300 hover:scale-105"
                />
              </div>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {listCard("Best places", trip.attractions, MapPin, {
              iconBg: "bg-blue-100/90 text-blue-600",
              dot: "bg-blue-500",
              bar: "from-blue-600 to-sky-400",
            })}
            {listCard("Where to stay", trip.stays, BedDouble, {
              iconBg: "bg-indigo-100/90 text-indigo-600",
              dot: "bg-indigo-500",
              bar: "from-indigo-500 to-blue-400",
            })}
            {listCard("Local food", trip.food, Utensils, {
              iconBg: "bg-amber-100/90 text-amber-600",
              dot: "bg-amber-500",
              bar: "from-amber-400 to-orange-400",
            })}
            {listCard("Transportation", trip.transport, Plane, {
              iconBg: "bg-sky-100/90 text-sky-600",
              dot: "bg-sky-500",
              bar: "from-sky-500 to-cyan-400",
              iconClass: "rotate-45",
            })}
            {listCard("Travel tips", trip.tips, Lightbulb, {
              iconBg: "bg-emerald-100/90 text-emerald-600",
              dot: "bg-emerald-500",
              bar: "from-emerald-500 to-teal-400",
            })}
            <div className="group relative overflow-hidden rounded-2xl border border-white/90 bg-white/75 p-5 shadow-[0_8px_28px_rgba(37,99,235,0.07)] backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200/80 hover:bg-white/90 hover:shadow-[0_12px_32px_rgba(37,99,235,0.12)]">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-slate-500 to-blue-500" />
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <BookOpen className="h-4 w-4" />
                </span>
                <h3 className="text-base font-semibold tracking-tight text-slate-900">Sources</h3>
              </div>
              <ul className="mt-4 space-y-2 text-sm">
                {trip.sources.map((s) => (
                  <li key={s.url}>
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-2 rounded-xl border border-transparent bg-blue-50/60 px-3 py-2 text-blue-700 transition-colors hover:border-blue-200 hover:bg-blue-50"
                    >
                      <span className="line-clamp-1 font-medium">{s.title}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-70" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </TabsContent>

        {/* ---------- Itinerary ---------- */}
        <TabsContent value="itinerary" className={`mt-4 rounded-3xl p-5 sm:p-8 ${glass}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-md shadow-blue-600/20">
                <Plane className="h-5 w-5 rotate-[135deg]" />
              </span>
              <h2 className="bg-gradient-to-r from-slate-900 to-blue-700 bg-clip-text text-xl font-bold tracking-tight text-transparent sm:text-2xl">
                Day-wise itinerary
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-blue-700 shadow-sm sm:text-sm">
              <CalendarDays className="h-3.5 w-3.5" />
              {trip.days} Days / {trip.nights} Nights
            </span>
          </div>

          <ItineraryFlightTrack>
            <Accordion defaultValue={["day-1"]} className="space-y-4">
              {trip.itinerary.map((d) => (
                <AccordionItem
                  key={d.day}
                  value={`day-${d.day}`}
                  className="relative overflow-hidden rounded-2xl border border-white/90 bg-white/80 px-4 shadow-[0_8px_28px_rgba(37,99,235,0.07)] backdrop-blur-xl transition-all duration-200 hover:border-blue-200/80 hover:shadow-[0_12px_32px_rgba(37,99,235,0.11)] sm:px-5"
                >
                  <AccordionTrigger className="py-4 hover:no-underline">
                    <div className="flex min-w-0 items-center gap-3.5 text-left">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-sm font-bold text-white shadow-md shadow-blue-600/20">
                        {d.day}
                      </span>
                      <div className="min-w-0">
                        <p className="text-base font-bold tracking-tight text-slate-900">
                          Day {d.day}: {d.title}
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500">
                          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-blue-700">
                            <CalendarDays className="h-3 w-3" /> {formatDate(d.date)}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700">
                            {money(d.estimatedCost)}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                            {d.transport}
                          </span>
                        </p>
                      </div>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="border-t border-blue-100/80 pb-5 pt-4">
                    <div className="relative space-y-4 pl-6 sm:pl-7">
                      {/* Inner dashed journey line between activity stops */}
                      <div className="pointer-events-none absolute bottom-5 left-[7px] top-3 w-px border-l-2 border-dashed border-sky-200" />

                      {d.activities.map((a, idx) => (
                        <div key={a.placeName} className="group relative">
                          {/* Stop marker dot */}
                          <span className="absolute -left-6 top-4 flex h-4 w-4 items-center justify-center rounded-full border-2 border-white bg-blue-500 shadow-sm ring-2 ring-blue-100 sm:-left-7">
                            {idx === d.activities.length - 1 ? (
                              <MapPin className="h-2.5 w-2.5 text-white" />
                            ) : (
                              <span className="h-1.5 w-1.5 rounded-full bg-white" />
                            )}
                          </span>

                          <div className="flex flex-col gap-3 rounded-2xl border border-slate-100/90 bg-gradient-to-r from-white to-blue-50/40 p-3 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200/80 hover:shadow-md sm:flex-row sm:p-3.5">
                            <div className="overflow-hidden rounded-xl shadow-sm ring-1 ring-slate-200/60 sm:h-28 sm:w-40 sm:shrink-0 sm:self-start">
                              <Img
                                src={a.imageUrl || trip.coverImage}
                                className="h-40 w-full transition-transform duration-300 group-hover:scale-105 sm:h-full sm:w-full"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="inline-flex items-center gap-1 rounded-full border border-blue-200/70 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                                <Clock className="h-3 w-3" /> {a.time}
                              </span>
                              <p className="mt-1.5 text-base font-semibold tracking-tight text-slate-900">
                                {a.placeName}
                              </p>
                              <p className="mt-0.5 text-sm leading-relaxed text-slate-600">
                                {a.description}
                              </p>
                              <p className="mt-2.5 flex flex-wrap gap-2 text-xs font-medium">
                                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100/90 px-2 py-1 text-slate-600">
                                  <Clock className="h-3 w-3 text-slate-500" /> {a.duration}
                                </span>
                                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-emerald-700">
                                  Est. {money(a.estimatedCost)}
                                </span>
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </ItineraryFlightTrack>
        </TabsContent>

        {/* ---------- Budget ---------- */}
        <TabsContent value="budget" className={`mt-4 space-y-6 rounded-3xl p-5 sm:p-8 ${glass}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-semibold">Budget analytics</h2>
              <p className="text-xs text-slate-500">All expenses are AI estimates, not confirmed booking prices.</p>
            </div>
            {withinBudget ? (
              <Badge className="bg-emerald-100 text-emerald-700">Within budget</Badge>
            ) : (
              <Badge className="gap-1 bg-red-100 text-red-700"><TriangleAlert className="h-3.5 w-3.5" /> Over budget by {money(-remaining)}</Badge>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex justify-between gap-2 text-sm">
              <span>Estimated / Allocated: {money(estimated)} / {money(trip.budget)}</span>
              <span className="shrink-0 font-semibold text-blue-700">{used}%</span>
            </div>
            <Progress
              value={Math.min(100, used)}
              className="[&_[data-slot=progress-track]]:h-2 [&_[data-slot=progress-track]]:rounded-full [&_[data-slot=progress-track]]:bg-blue-100/90 [&_[data-slot=progress-indicator]]:rounded-full [&_[data-slot=progress-indicator]]:bg-gradient-to-r [&_[data-slot=progress-indicator]]:from-blue-600 [&_[data-slot=progress-indicator]]:to-sky-400"
            />
          </div>

          {/* Show a warning without changing the AI-generated estimate. */}
          {!withinBudget && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <h3 className="font-semibold text-amber-800">Budget Alert</h3>
              <p className="mt-1 text-sm text-amber-700">
                Your estimated trip cost exceeds your budget by {money(-remaining)}.
                Consider affordable stays, shared transportation or fewer paid activities.
              </p>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            {/* donut chart */}
            <div className="relative h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={trip.budgetBreakdown} dataKey="value" nameKey="name" innerRadius={65} outerRadius={95} paddingAngle={2}>
                    {trip.budgetBreakdown.map((_, i) => <Cell key={i} fill={chartColors[i]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => money(Number(v))} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <p className="text-xl font-bold">{money(estimated)}</p>
                <p className="text-xs text-slate-500">Total estimated</p>
              </div>
            </div>

            {/* category list */}
            <ul className="space-y-2">
              {trip.budgetBreakdown.map((b, i) => (
                <li key={b.name} className="flex items-center justify-between rounded-xl bg-white/70 px-4 py-2.5 text-sm">
                  <span className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ background: chartColors[i] }} /> {b.name}
                  </span>
                  <span className="font-semibold">{money(b.value)}</span>
                </li>
              ))}
              <li
                className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm shadow-sm ${
                  withinBudget
                    ? "border-emerald-200/90 bg-emerald-50/90 text-emerald-800"
                    : "border-red-200/90 bg-red-50/90 text-red-800"
                }`}
              >
                <span className="flex items-center gap-2 font-medium">
                  <PiggyBank
                    className={`h-4 w-4 ${withinBudget ? "text-emerald-600" : "text-red-600"}`}
                  />
                  Remaining buffer:
                  <b className={`text-base font-bold ${withinBudget ? "text-emerald-700" : "text-red-700"}`}>
                    {money(remaining)}
                  </b>
                </span>
                <span className="text-xs text-slate-600 sm:text-sm">
                  Per traveller: <b className="text-slate-900">{money(perPerson)}</b>
                </span>
              </li>
            </ul>
          </div>

          {/* day-wise bar chart */}
          <div>
            <h3 className="mb-2 font-semibold">Day-wise expenses</h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dayCosts}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                  <YAxis width={50} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v) => money(Number(v))} />
                  <Bar dataKey="cost" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </TabsContent>

        {/* ---------- Map ---------- */}
        <TabsContent value="map" className={`mt-4 space-y-4 rounded-3xl p-5 sm:p-8 ${glass}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">Interactive travel map</h2>
            <div className="flex flex-wrap gap-2">
              {["All", ...trip.itinerary.map((d) => `Day ${d.day}`)].map((label, i) => (
                <Button
                  key={label}
                  size="sm"
                  variant={selectedDay === i ? "default" : "outline"}
                  className={selectedDay === i ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-white/70"}
                  onClick={() => setSelectedDay(i)}
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>

          {/* "relative z-0" keeps the map below the navbar */}
          {/* Interactive travel map */}
          <div className="relative z-0 h-96 overflow-hidden rounded-2xl border border-slate-200 shadow-sm sm:h-[32rem]">

            <MapContainer
              key={`${trip.id}-${selectedDay}`}

              // Automatically focus on available locations
              bounds={line.length > 0 ? line : INDIA_BOUNDS}

              boundsOptions={{
                padding: [50, 50],
                maxZoom: 14,
              }}

              // Restrict map movement
              maxBounds={INDIA_BOUNDS}
              maxBoundsViscosity={1}

              // Zoom configuration
              minZoom={4}
              maxZoom={19}
              zoomControl={true}
              scrollWheelZoom={true}

              className="h-full w-full"
            >

              {/* Google Maps inspired theme */}
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                noWrap={true}
                maxZoom={19}
              />

              {/* Connect available tourist locations */}
              {line.length > 1 && (
                <Polyline
                  positions={line}
                  pathOptions={{
                    color: "#2563eb",
                    weight: 4,
                    opacity: 0.8,
                    dashArray: "8 8",
                    lineCap: "round",
                    lineJoin: "round",
                  }}
                />
              )}

              {/* Display location pins */}
              {points.map((p, i) => (
                <Marker
                  key={i}
                  position={[p.lat, p.lng]}
                  icon={numberIcon(i + 1)}
                >

                  {/* Location details popup */}
                  <Popup>
                    <div className="w-52">

                      <Img
                        src={p.imageUrl || trip.coverImage}
                        className="h-28 w-full rounded-lg"
                      />

                      <h3 className="mt-2 text-sm font-bold text-slate-900">
                        {p.placeName}
                      </h3>

                      <p className="text-xs text-slate-500">
                        {p.time} · {p.duration}
                      </p>

                      <p className="text-xs text-slate-600">
                        Estimated cost: {money(p.estimatedCost)}
                      </p>

                      {/* Open location in actual Google Maps */}
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 block rounded-lg bg-blue-600 px-3 py-2 text-center text-xs font-semibold !text-white"
                      >
                        Open in Google Maps
                      </a>

                    </div>
                  </Popup>

                </Marker>
              ))}

            </MapContainer>
          </div>

          {/* Show message when coordinates are unavailable */}
          {points.length === 0 && (
            <p className="text-center text-sm text-slate-500">
              Location coordinates are unavailable.
            </p>
          )}
          <p className="text-xs text-slate-500">Map lines connect available locations, not actual road routes.</p>
        </TabsContent>

        {/* ---------- Travel guides ---------- */}
        <TabsContent value="guides" className="mt-4">
          <h2 className="text-xl font-semibold">Travel guide plans for your trip</h2>

          {packagesLoading ? (
            <p className="mt-4 py-8 text-center text-sm text-slate-500">Loading travel packages...</p>
          ) : packagesError ? (
            <div role="alert" className={`mt-4 rounded-2xl p-5 text-center ${glass}`}>
              <p className="text-sm text-red-600">{packagesError}</p>
              <Button variant="outline" className="mt-3" onClick={() => setPackageRetry(n => n + 1)}>Retry</Button>
            </div>
          ) : matched.length === 0 ? (
            <div className={`mt-4 flex flex-col items-center rounded-3xl px-6 py-12 text-center ${glass}`}>
              <PackageOpen className="h-10 w-10 text-blue-500" />
              <p className="mt-3 font-semibold">No matching travel packages</p>
              <p className="text-sm text-slate-600">No active packages match your route, duration, traveller count and budget.</p>
            </div>
          ) : (
            <div className="mt-4 grid gap-5 md:grid-cols-2">
              {matched.map((p) => (
                <div key={p.id} className={`overflow-hidden rounded-2xl ${glass}`}>
                  <Img src={p.coverImage} className="h-40 w-full" />
                  <div className="space-y-3 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-semibold">{p.title}</h3>
                      <span className="shrink-0 font-bold text-blue-700">
                        {money(p.price)} <span className="text-xs font-normal text-slate-500">{p.pricingType === "PER_PERSON" ? "/person" : "/group"}</span>
                      </span>
                    </div>
                    <p className="text-sm text-slate-600">{p.description}</p>
                    <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-700">
                      Total for {trip.travellers} travellers: <b>{money(packagePrice(p, trip.travellers))}</b>
                    </p>
                    <p className="text-xs text-slate-600"><b>Inclusions:</b> {p.inclusions.join(", ")}</p>
                    <p className="text-xs text-slate-600"><b>Exclusions:</b> {p.exclusions.join(", ")}</p>
                    <div className="flex flex-col gap-3 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
                      <span className="text-xs text-slate-500">Managed by {p.contactName}</span>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" className="gap-1" onClick={() => (window.location.href = `tel:${p.contactPhone}`)}>
                          <Phone className="h-3.5 w-3.5" /> Contact
                        </Button>
                        <Button size="sm" className="bg-blue-600 text-white hover:bg-blue-700" onClick={() => setOpenPackage(p)}>View Details</Button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="mt-3 text-xs text-slate-500">Packages are recommendations, not confirmed bookings. Excluded services may cost extra.</p>
        </TabsContent>
      </Tabs>

      {/* package details popup */}
      <Dialog open={openPackage !== null} onOpenChange={() => setOpenPackage(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          {openPackage && (
            <>
              <DialogHeader>
                <DialogTitle>{openPackage.title}</DialogTitle>
                <DialogDescription>{openPackage.origin} → {openPackage.destination} · {openPackage.days}D / {openPackage.nights}N</DialogDescription>
              </DialogHeader>
              <Img src={openPackage.coverImage} className="h-44 w-full rounded-xl" />
              <p className="text-sm text-slate-600">{openPackage.description}</p>
              <p className="text-sm">Capacity: {openPackage.minTravellers} - {openPackage.maxTravellers} travellers</p>
              <p className="text-sm"><b>Inclusions:</b> {openPackage.inclusions.join(", ")}</p>
              <p className="text-sm"><b>Exclusions:</b> {openPackage.exclusions.join(", ")}</p>
              <p className="text-sm">Contact: <b>{openPackage.contactName}</b> · {openPackage.contactPhone}</p>
            </>
          )}
        </DialogContent>
      </Dialog>
    </PageLayout>
  );
}