import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  Auth,
  signInWithPopup,
  signInAnonymously as fbSignInAnonymously,
  signOut as fbSignOut,
  onAuthStateChanged,
  User,
} from "firebase/auth";
import {
  getFirestore,
  Firestore,
  doc,
  setDoc,
  getDoc,
  collection,
  getDocs,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  Unsubscribe,
} from "firebase/firestore";
import { CompanyProfile } from "@/types/company";
import { InvoiceDocument } from "@/types/document";
import { TemplateTheme } from "@/types/template";

// Firebase Configuration for dedicated project: quotai-invoice-maker
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyDaR6rz7gwkUUT86c9wXBT-8Xf4ejqGz74",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "quotai-invoice-maker.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "quotai-invoice-maker",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "quotai-invoice-maker.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "794009846072",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:794009846072:web:7096d45985ce0f588741cd",
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let googleProvider: GoogleAuthProvider | null = null;

if (typeof window !== "undefined" && isFirebaseConfigured) {
  try {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    googleProvider = new GoogleAuthProvider();
  } catch (err) {
    console.warn("Firebase initialization warning:", err);
  }
}

export { app, auth, db, googleProvider };

/**
 * Sign in with Google
 */
export async function signInWithGoogle(): Promise<User | null> {
  if (!auth || !googleProvider) {
    console.info("Firebase not initialized. Using local session.");
    const mockUser: any = {
      uid: "local_user_guest",
      displayName: "Guest Business User",
      email: "user@quotai.local",
    };
    if (typeof window !== "undefined") {
      localStorage.setItem("quotai_demo_user", JSON.stringify(mockUser));
      window.dispatchEvent(new Event("auth_state_changed"));
    }
    return mockUser;
  }

  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    console.error("Google sign in error:", error);
    throw error;
  }
}

/**
 * Anonymous guest sign in for instant Firestore synchronization
 */
export async function ensureAuthenticatedUser(): Promise<User | null> {
  if (!auth) return null;
  if (auth.currentUser) return auth.currentUser;

  try {
    const cred = await fbSignInAnonymously(auth);
    return cred.user;
  } catch (e) {
    console.warn("Anonymous sign-in skipped:", e);
    return null;
  }
}

/**
 * Sign out
 */
export async function signOutUser(): Promise<void> {
  if (typeof window !== "undefined") {
    localStorage.removeItem("quotai_demo_user");
    window.dispatchEvent(new Event("auth_state_changed"));
  }
  if (auth) {
    await fbSignOut(auth);
  }
}

/**
 * Get current user
 */
export function getCurrentUser(): {
  uid: string;
  displayName?: string | null;
  email?: string | null;
  photoURL?: string | null;
  isAnonymous?: boolean;
} | null {
  if (auth && auth.currentUser) {
    return {
      uid: auth.currentUser.uid,
      displayName: auth.currentUser.displayName,
      email: auth.currentUser.email,
      photoURL: auth.currentUser.photoURL,
      isAnonymous: auth.currentUser.isAnonymous,
    };
  }
  if (typeof window !== "undefined") {
    const stored = localStorage.getItem("quotai_demo_user");
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) {
        return null;
      }
    }
  }
  return null;
}

/**
 * Subscribe to Firestore real-time documents for active user
 */
export function subscribeToUserDocuments(
  userId: string,
  onUpdate: (docs: InvoiceDocument[]) => void
): Unsubscribe | null {
  if (!db || !userId) return null;

  try {
    const q = collection(db, `users/${userId}/documents`);
    return onSnapshot(
      q,
      (snapshot) => {
        const docs: InvoiceDocument[] = [];
        snapshot.forEach((snapDoc) => {
          docs.push(snapDoc.data() as InvoiceDocument);
        });
        docs.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        onUpdate(docs);
      },
      (err) => {
        console.warn("Firestore documents subscription error:", err);
      }
    );
  } catch (err) {
    console.warn("Could not subscribe to Firestore:", err);
    return null;
  }
}

/**
 * Deeply removes `undefined` fields so Firestore `setDoc` never throws Unsupported field value: undefined
 */
function cleanFirestoreData<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

/**
 * Save Document to Firestore
 */
export async function saveDocumentToFirestore(
  userId: string,
  document: InvoiceDocument
): Promise<void> {
  if (!db || !userId) return;
  const docRef = doc(db, `users/${userId}/documents`, document.id);
  await setDoc(
    docRef,
    cleanFirestoreData({
      ...document,
      updatedAt: Date.now(),
    })
  );
}

/**
 * Delete Document from Firestore
 */
export async function deleteDocumentFromFirestore(
  userId: string,
  documentId: string
): Promise<void> {
  if (!db || !userId) return;
  const docRef = doc(db, `users/${userId}/documents`, documentId);
  await deleteDoc(docRef);
}

/**
 * Save Company to Firestore
 */
export async function saveCompanyToFirestore(
  userId: string,
  company: CompanyProfile
): Promise<void> {
  if (!db || !userId) return;
  const compRef = doc(db, `users/${userId}/companies`, company.id);
  await setDoc(
    compRef,
    cleanFirestoreData({
      ...company,
      updatedAt: Date.now(),
    })
  );
}

/**
 * Save Template to Firestore
 */
export async function saveTemplateToFirestore(
  userId: string,
  template: TemplateTheme
): Promise<void> {
  if (!db || !userId) return;
  const tplRef = doc(db, `users/${userId}/templates`, template.id);
  await setDoc(tplRef, cleanFirestoreData(template));
}
