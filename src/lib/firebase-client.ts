import { getApp, getApps, initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from "firebase/firestore";

export type AccountUser = {
  id: string;
  email: string;
  name: string;
  photoUrl: string | null;
  mode: "firebase" | "local-demo";
};

type FirebaseServices = {
  auth: ReturnType<typeof getAuth>;
  database: Firestore;
};

type DemoAccount = {
  id: string;
  email: string;
  name: string;
  salt: string;
  passwordHash: string;
};

const demoAccountsKey = "grand-theft-gta.demo-accounts.v1";
const demoSessionKey = "grand-theft-gta.demo-session.v1";
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
};

export const isFirebaseConfigured = Object.values(firebaseConfig).every(Boolean);
export const accountAuthMode = isFirebaseConfigured ? "firebase" as const : "local-demo" as const;

declare global {
  interface Window {
    __gtgtaFirebaseEmulatorsConnected?: boolean;
  }
}

function getFirebaseServices(): FirebaseServices {
  if (!isFirebaseConfigured) throw new Error("Firebase is not configured.");

  const app = getApps().some(({ name }) => name === "gta6-console")
    ? getApp("gta6-console")
    : initializeApp(firebaseConfig, "gta6-console");
  const auth = getAuth(app);
  const database = getFirestore(app);
  if (
    process.env.NEXT_PUBLIC_FIREBASE_USE_EMULATORS === "true" &&
    !window.__gtgtaFirebaseEmulatorsConnected
  ) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(database, "127.0.0.1", 8080);
    window.__gtgtaFirebaseEmulatorsConnected = true;
  }
  return { auth, database };
}

export function getFirebaseDatabase() {
  return getFirebaseServices().database;
}

function displayNameForEmail(email: string) {
  const localPart = email.split("@", 1)[0] ?? "";
  const readable = localPart.replace(/[._-]+/g, " ").trim();
  return readable.replace(/\b\w/g, (letter) => letter.toUpperCase()) || "Player";
}

function safePhotoUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function toAccountUser(user: User): AccountUser {
  return {
    id: user.uid,
    email: user.email ?? "",
    name: user.displayName || displayNameForEmail(user.email ?? ""),
    photoUrl: safePhotoUrl(user.photoURL),
    mode: "firebase",
  };
}

function readDemoAccounts(): DemoAccount[] {
  const saved = window.localStorage.getItem(demoAccountsKey);
  if (saved === null) return [];
  const value: unknown = JSON.parse(saved);
  if (
    !Array.isArray(value) ||
    !value.every((account) =>
      typeof account.id === "string" &&
      typeof account.email === "string" &&
      typeof account.name === "string" &&
      typeof account.salt === "string" &&
      typeof account.passwordHash === "string"
    )
  ) {
    throw new Error("Saved account data is invalid.");
  }
  return value;
}

function toDemoUser(account: DemoAccount): AccountUser {
  return {
    id: account.id,
    email: account.email,
    name: account.name,
    photoUrl: null,
    mode: "local-demo",
  };
}

function readDemoSession() {
  const id = window.localStorage.getItem(demoSessionKey);
  return id ? readDemoAccounts().find((account) => account.id === id) ?? null : null;
}

function randomHex(byteLength: number) {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password: string, salt: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const digest = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 210_000 },
    key,
    256,
  );
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function registerDemoAccount(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const accounts = readDemoAccounts();
  if (accounts.some((account) => account.email === normalizedEmail)) {
    throw new Error("An account with this email already exists.");
  }
  const salt = randomHex(16);
  const account: DemoAccount = {
    id: crypto.randomUUID(),
    email: normalizedEmail,
    name: displayNameForEmail(normalizedEmail),
    salt,
    passwordHash: await hashPassword(password, salt),
  };
  window.localStorage.setItem(demoAccountsKey, JSON.stringify([...accounts, account]));
  window.localStorage.setItem(demoSessionKey, account.id);
  return toDemoUser(account);
}

async function signInDemoAccount(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const account = readDemoAccounts().find((candidate) => candidate.email === normalizedEmail);
  if (!account || await hashPassword(password, account.salt) !== account.passwordHash) {
    throw new Error("Email or password is incorrect.");
  }
  window.localStorage.setItem(demoSessionKey, account.id);
  return toDemoUser(account);
}

export function subscribeToAccountState(
  onChange: (user: AccountUser | null) => void,
  onError: (error: unknown) => void,
) {
  if (isFirebaseConfigured) {
    try {
      const { auth } = getFirebaseServices();
      return onAuthStateChanged(
        auth,
        (user) => onChange(user ? toAccountUser(user) : null),
        onError,
      );
    } catch (error) {
      queueMicrotask(() => onError(error));
      return () => {};
    }
  }

  function update() {
    try {
      const account = readDemoSession();
      onChange(account ? toDemoUser(account) : null);
    } catch (error) {
      onChange(null);
      onError(error);
    }
  }
  update();
  window.addEventListener("storage", update);
  return () => window.removeEventListener("storage", update);
}

export async function registerAccount(email: string, password: string) {
  if (!isFirebaseConfigured) return registerDemoAccount(email, password);

  const { auth } = getFirebaseServices();
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const name = displayNameForEmail(email.trim());
  await updateProfile(credential.user, { displayName: name });
  return toAccountUser(credential.user);
}

export async function signInAccount(email: string, password: string) {
  if (!isFirebaseConfigured) return signInDemoAccount(email, password);

  const { auth } = getFirebaseServices();
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return toAccountUser(credential.user);
}

export async function requestPasswordReset(email: string) {
  if (!isFirebaseConfigured) {
    throw new Error("Password recovery email is unavailable until email authentication is configured.");
  }
  const { auth } = getFirebaseServices();
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resetDemoPassword(email: string, password: string) {
  if (isFirebaseConfigured) throw new Error("Use the password reset email to change a Firebase account password.");
  const normalizedEmail = email.trim().toLowerCase();
  const accounts = readDemoAccounts();
  const index = accounts.findIndex((account) => account.email === normalizedEmail);
  if (index < 0) throw new Error("No account matches this email address.");

  const salt = randomHex(16);
  const updatedAccount = {
    ...accounts[index],
    salt,
    passwordHash: await hashPassword(password, salt),
  };
  accounts[index] = updatedAccount;
  window.localStorage.setItem(demoAccountsKey, JSON.stringify(accounts));
  return toDemoUser(updatedAccount);
}

export async function signOutAccount() {
  if (!isFirebaseConfigured) {
    window.localStorage.removeItem(demoSessionKey);
    return;
  }
  const { auth } = getFirebaseServices();
  await signOut(auth);
}

export function describeAccountError(error: unknown) {
  if (error instanceof Error) {
    const code = "code" in error && typeof error.code === "string" ? error.code : "";
    if (code === "auth/email-already-in-use") return "An account with this email already exists.";
    if (code === "auth/invalid-credential" || code === "auth/user-not-found" || code === "auth/wrong-password") {
      return "Email or password is incorrect.";
    }
    if (code === "auth/weak-password") return "Choose a stronger password.";
    if (code === "auth/invalid-email") return "Enter a valid email address.";
    return error.message;
  }
  return "Something went wrong. Please try again.";
}
