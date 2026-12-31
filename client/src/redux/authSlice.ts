import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";

export interface User {
  id: string;
  name: string | null;
  email: string | null;
  photoUrl: string | null;
  role: "USER" | "ADMIN";
  isGuest: boolean;
  tripCoins: number;
}

export interface CreditConfig {
  tripCost: number;
  guestInitialCredits: number;
  lowCreditThreshold: number;
}

export type CreditModalReason = "exhausted" | "insufficient" | "purchase_guest";

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  loading: boolean;
  guestAlreadyConverted: boolean;
  creditConfig: CreditConfig;
  creditModal: {
    open: boolean;
    reason: CreditModalReason;
  };
}

const defaultCreditConfig: CreditConfig = {
  tripCost: 50,
  guestInitialCredits: 150,
  lowCreditThreshold: 50,
};

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  loading: true,
  guestAlreadyConverted: false,
  creditConfig: defaultCreditConfig,
  creditModal: {
    open: false,
    reason: "exhausted",
  },
};

const authSlice = createSlice({
  name: "auth",
  initialState,

  reducers: {
    setUser: (
      state,
      action: PayloadAction<User | null>
    ) => {
      state.user = action.payload;
      state.isAuthenticated = Boolean(action.payload);
      state.loading = false;
      if (action.payload) {
        state.guestAlreadyConverted = false;
      }
    },

    setCreditConfig: (state, action: PayloadAction<CreditConfig>) => {
      state.creditConfig = action.payload;
    },

    setGuestAlreadyConverted: (state, action: PayloadAction<boolean>) => {
      state.guestAlreadyConverted = action.payload;
      if (action.payload) {
        state.user = null;
        state.isAuthenticated = false;
        state.loading = false;
      }
    },

    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },

    logoutUser: (state) => {
      state.user = null;
      state.isAuthenticated = false;
      state.loading = false;
      state.creditModal.open = false;
    },

    updateTripCoins: (state, action: PayloadAction<number>) => {
      if (state.user) {
        state.user.tripCoins = action.payload;
      }
    },

    openCreditModal: (state, action: PayloadAction<CreditModalReason>) => {
      state.creditModal = {
        open: true,
        reason: action.payload,
      };
    },

    closeCreditModal: (state) => {
      state.creditModal.open = false;
    },
  },
});

export const {
  setUser,
  setCreditConfig,
  setGuestAlreadyConverted,
  setLoading,
  logoutUser,
  updateTripCoins,
  openCreditModal,
  closeCreditModal,
} = authSlice.actions;

export default authSlice.reducer;