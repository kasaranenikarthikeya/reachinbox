import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';

// Standard Firebase Client Config for Google Auth Popup
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyB_demo_reachinbox_key_2026",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "reachinbox-demo.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "reachinbox-demo",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "reachinbox-demo.appspot.com",
  messagingSenderId: "1084285891395",
  appId: "1:1084285891395:web:a1b2c3d4e5f6g7h8i9j0"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export { signInWithPopup };
