import { useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";

import { useDispatch, useSelector } from "react-redux";
import axios from "axios";

import api from "./lib/axios";
import type { RootState, AppDispatch } from "./redux/store";
import Admin from "./pages/Admin";
import AdminRoute from "./components/AdminRoute";
import Login from "./pages/Login";
import Home from "./pages/Home";
import PlanTrip from "./pages/PlanTrip";
import TripOverview from "./pages/TripOverview";
import MyTrips from "./pages/MyTrips";
import NotFound from "./pages/NotFound";

import ProtectedRoute from "./components/ProtectedRoute";
import LoadingScreen from "./components/LoadingScreen";
import {
  setCreditConfig,
  setGuestAlreadyConverted,
  setUser,
} from "./redux/authSlice";
import type { CreditConfig, User } from "./redux/authSlice";

interface AuthPayload {
  success: boolean;
  user: User;
  creditConfig?: CreditConfig;
}

// Prevent duplicate guest session creation under React StrictMode double-effects
let authBootstrapPromise: Promise<
  | { kind: "user"; data: AuthPayload }
  | { kind: "converted" }
  | { kind: "none" }
> | null = null;

const bootstrapSession = (allowGuestAutoCreate: boolean) => {
  if (!authBootstrapPromise) {
    authBootstrapPromise = (async () => {
      try {
        const { data } = await api.get<AuthPayload>("/api/auth/me");
        return { kind: "user" as const, data };
      } catch (err) {
        if (
          axios.isAxiosError(err) &&
          err.response?.data?.code === "GUEST_ALREADY_CONVERTED"
        ) {
          return { kind: "converted" as const };
        }

        if (!allowGuestAutoCreate) {
          return { kind: "none" as const };
        }

        try {
          const { data } = await api.post<AuthPayload>("/api/auth/guest");
          return { kind: "user" as const, data };
        } catch (guestErr) {
          if (
            axios.isAxiosError(guestErr) &&
            (guestErr.response?.data?.code === "GUEST_ALREADY_CONVERTED" ||
              guestErr.response?.data?.guestAlreadyConverted)
          ) {
            return { kind: "converted" as const };
          }
          return { kind: "none" as const };
        }
      }
    })();
  }
  return authBootstrapPromise;
};

function AppRoutes() {
  const dispatch = useDispatch<AppDispatch>();
  const location = useLocation();

  const { user, isAuthenticated, loading } = useSelector(
    (state: RootState) => state.auth
  );

  const isRegisteredUser = Boolean(isAuthenticated && user && !user.isGuest);

  useEffect(() => {
    let active = true;
    const isLoginPath = location.pathname === "/login";

    // On initial mount, auto-create a guest session everywhere except /login
    bootstrapSession(!isLoginPath).then((result) => {
      if (!active) return;

      if (result.kind === "user") {
        if (result.data.creditConfig) {
          dispatch(setCreditConfig(result.data.creditConfig));
        }
        dispatch(setUser(result.data.user));
      } else if (result.kind === "converted") {
        dispatch(setGuestAlreadyConverted(true));
      } else {
        dispatch(setUser(null));
      }
    });

    return () => {
      active = false;
    };
    // Run session bootstrap once on app start
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  if (loading) {
    return <LoadingScreen />;
  }

  return (
    <Routes>
      {/* Login / Upgrade Route (guests may visit to link Google) */}
      <Route
        path="/login"
        element={
          isRegisteredUser ? (
            <Navigate to="/home" replace />
          ) : (
            <Login />
          )
        }
      />

      {/* App Routes (accessible to both guests and registered users) */}
      <Route element={<ProtectedRoute />}>
        <Route path="/home" element={<Home />} />
        <Route path="/plan-trip" element={<PlanTrip />} />
        <Route path="/trips" element={<MyTrips />} />
        <Route path="/trip/:id" element={<TripOverview />} />

        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<Admin />} />
        </Route>
      </Route>

      {/* Default Route — land visitors directly inside TrippFlow */}
      <Route
        path="/"
        element={
          <Navigate
            to={isAuthenticated ? "/home" : "/login"}
            replace
          />
        }
      />

      {/* 404 */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;