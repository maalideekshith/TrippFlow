import { useState } from "react";
import { useDispatch } from "react-redux";
import { signInWithPopup } from "firebase/auth";
import { isAxiosError } from "axios";

import { auth, provider } from "@/lib/firebase";
import api from "@/lib/axios";
import type { AppDispatch } from "@/redux/store";
import {
  closeCreditModal,
  setCreditConfig,
  setUser,
} from "@/redux/authSlice";
import type { CreditConfig, User } from "@/redux/authSlice";

interface GoogleAuthResponse {
  success: boolean;
  message: string;
  convertedGuest?: boolean;
  mergedIntoExisting?: boolean;
  user: User;
  creditConfig?: CreditConfig;
}

export function useGoogleAuth() {
  const dispatch = useDispatch<AppDispatch>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const signInWithGoogle = async (): Promise<GoogleAuthResponse | null> => {
    try {
      setLoading(true);
      setError("");

      const result = await signInWithPopup(auth, provider);
      const firebaseToken = await result.user.getIdToken();
      const { data } = await api.post<GoogleAuthResponse>("/api/auth/google", {
        firebaseToken,
      });

      if (data.creditConfig) {
        dispatch(setCreditConfig(data.creditConfig));
      }
      dispatch(setUser(data.user));
      dispatch(closeCreditModal());

      return data;
    } catch (err) {
      if (isAxiosError(err)) {
        console.error(err.response?.data || err.message);
        setError(
          err.response?.data?.message ||
            "Google sign-in failed. Please try again."
        );
      } else {
        setError("Google sign-in failed. Please try again.");
      }
      return null;
    } finally {
      setLoading(false);
    }
  };

  return { signInWithGoogle, loading, error, setError };
}
