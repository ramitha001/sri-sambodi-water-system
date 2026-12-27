
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCkQGpLuEK6bQuREFfc6_bTD4GJcXBTcLk",
  authDomain: "sri-sambodi-water-system.firebaseapp.com",
  projectId: "sri-sambodi-water-system",
  storageBucket: "sri-sambodi-water-system.firebasestorage.app",
  messagingSenderId: "448773501683",
  appId: "1:448773501683:web:3f0e55a1c5cb71054d3d86"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
