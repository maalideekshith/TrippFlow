
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: "trippflow-12702.firebaseapp.com",
  projectId: "trippflow-12702",
  storageBucket: "trippflow-12702.firebasestorage.app",
  messagingSenderId: "434856732711",
  appId: "1:434856732711:web:4ebb6e02fe148eb2d60602",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

const auth = getAuth(app);

const provider = new GoogleAuthProvider()

export {auth , provider}
