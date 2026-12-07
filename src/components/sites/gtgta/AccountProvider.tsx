"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { SESSION_ENDING } from "@/lib/platform-session";
import {
  activateLocalSave,
  addAchievement,
  addPlaytime,
  persistAccountSave,
  readGameSave,
  setGameProgress,
  setSavedSettings,
  synchronizeAccountSave,
  writeGameSave,
} from "@/lib/account-save";
import {
  accountAuthMode,
  describeAccountError,
  registerAccount,
  requestPasswordReset,
  resetDemoPassword,
  signInAccount,
  signOutAccount,
  subscribeToAccountState,
  type AccountUser,
} from "@/lib/firebase-client";

type SyncStatus = "idle" | "saving" | "saved" | "error";
type AccountContextValue = {
  user: AccountUser | null;
  ready: boolean;
  mode: typeof accountAuthMode;
  syncStatus: SyncStatus;
  syncError: string;
  register: (email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  resetDemoPassword: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AccountContext = createContext<AccountContextValue | null>(null);

function messageFromError(error: unknown) {
  return describeAccountError(error);
}

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<AccountUser | null>(null);
  const [ready, setReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [syncError, setSyncError] = useState("");
  const syncTasks = useRef(new Map<string, Promise<void>>());
  const isGameRoute = pathname?.replace(/\/+$/, "").endsWith("/play") ?? false;

  const activateAccount = useCallback((nextUser: AccountUser) => {
    setUser(nextUser);
    const pending = syncTasks.current.get(nextUser.id);
    if (pending) return pending;

    setSyncStatus("saving");
    setSyncError("");
    const task = synchronizeAccountSave(nextUser)
      .then(() => setSyncStatus("saved"))
      .catch((error: unknown) => {
        setSyncStatus("error");
        setSyncError(messageFromError(error));
        throw error;
      })
      .finally(() => syncTasks.current.delete(nextUser.id));
    syncTasks.current.set(nextUser.id, task);
    return task;
  }, []);

  const restoreGuest = useCallback(() => {
    setUser(null);
    try {
      activateLocalSave(null);
      setSyncStatus("idle");
      setSyncError("");
    } catch (error) {
      setSyncStatus("error");
      setSyncError(messageFromError(error));
    }
  }, []);

  useEffect(() => {
    const handleAuthError = (error: unknown) => {
      restoreGuest();
      setReady(true);
      setSyncStatus("error");
      setSyncError(messageFromError(error));
    };

    return subscribeToAccountState((nextUser) => {
      setReady(true);
      if (nextUser) {
        void activateAccount(nextUser).catch(() => {});
      } else {
        restoreGuest();
      }
    }, handleAuthError);
  }, [activateAccount, restoreGuest]);

  useEffect(() => {
    if (!ready) return;

    const accountId = user?.id ?? null;
    let lastPlaytimeAt = Date.now();
    let saveTimeout = 0;

    function saveLocalSnapshot() {
      const data = readGameSave(accountId);
      writeGameSave(accountId, data);
    }

    function saveNow() {
      try {
        saveLocalSnapshot();
        if (user) {
          setSyncStatus("saving");
          void persistAccountSave(user)
            .then(() => {
              setSyncStatus("saved");
              setSyncError("");
            })
            .catch((error: unknown) => {
              setSyncStatus("error");
              setSyncError(messageFromError(error));
            });
        }
      } catch (error) {
        setSyncStatus("error");
        setSyncError(messageFromError(error));
      }
    }

    function queueSave() {
      window.clearTimeout(saveTimeout);
      saveTimeout = window.setTimeout(saveNow, 900);
    }

    function flushPlaytime() {
      if (!isGameRoute) return;
      const now = Date.now();
      const elapsed = now - lastPlaytimeAt;
      lastPlaytimeAt = now;
      try {
        addPlaytime(accountId, elapsed);
        queueSave();
      } catch (error) {
        setSyncStatus("error");
        setSyncError(messageFromError(error));
      }
    }

    function onProgress(event: Event) {
      const detail = (event as CustomEvent<{ scene?: unknown; loadingPercent?: unknown }>).detail;
      if (
        typeof detail?.scene !== "string" ||
        typeof detail.loadingPercent !== "number" ||
        !Number.isFinite(detail.loadingPercent)
      ) return;
      try {
        setGameProgress(accountId, detail.scene, detail.loadingPercent);
        queueSave();
      } catch (error) {
        setSyncStatus("error");
        setSyncError(messageFromError(error));
      }
    }

    function onAchievement(event: Event) {
      const id = (event as CustomEvent<{ id?: unknown }>).detail?.id;
      if (typeof id !== "string") return;
      try {
        addAchievement(accountId, id);
        queueSave();
      } catch (error) {
        setSyncStatus("error");
        setSyncError(messageFromError(error));
      }
    }

    function onSettings(event: Event) {
      const detail = (event as CustomEvent<{ value?: unknown }>).detail;
      if (typeof detail?.value !== "string") return;
      try {
        setSavedSettings(accountId, "grand-theft-gta.settings.v1", detail.value);
        queueSave();
      } catch (error) {
        setSyncStatus("error");
        setSyncError(messageFromError(error));
      }
    }

    function onPageHide() {
      flushPlaytime();
      saveNow();
    }

    function onVisibilityChange() {
      if (document.visibilityState === "hidden") onPageHide();
    }

    const playtimeInterval = isGameRoute
      ? window.setInterval(flushPlaytime, 15_000)
      : null;
    window.addEventListener("gtgta:save-update", queueSave);
    document.addEventListener("keyboardbindingschange", queueSave);
    window.addEventListener("gtgta:game-progress", onProgress);
    window.addEventListener("gtgta:achievement-unlocked", onAchievement);
    window.addEventListener("gtgta:settings-saved", onSettings);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener(SESSION_ENDING, onPageHide);
    document.addEventListener("visibilitychange", onVisibilityChange);
    queueSave();

    return () => {
      if (playtimeInterval !== null) window.clearInterval(playtimeInterval);
      window.removeEventListener("gtgta:save-update", queueSave);
      document.removeEventListener("keyboardbindingschange", queueSave);
      window.removeEventListener("gtgta:game-progress", onProgress);
      window.removeEventListener("gtgta:achievement-unlocked", onAchievement);
      window.removeEventListener("gtgta:settings-saved", onSettings);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener(SESSION_ENDING, onPageHide);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.clearTimeout(saveTimeout);
      flushPlaytime();
      saveNow();
    };
  }, [isGameRoute, ready, user]);

  const value = useMemo<AccountContextValue>(() => ({
    user,
    ready,
    mode: accountAuthMode,
    syncStatus,
    syncError,
    register: async (email, password) => {
      const nextUser = await registerAccount(email, password);
      await activateAccount(nextUser);
    },
    signIn: async (email, password) => {
      const nextUser = await signInAccount(email, password);
      await activateAccount(nextUser);
    },
    requestPasswordReset,
    resetDemoPassword: async (email, password) => {
      await resetDemoPassword(email, password);
    },
    signOut: async () => {
      if (user) await persistAccountSave(user);
      await signOutAccount();
      restoreGuest();
    },
  }), [activateAccount, ready, restoreGuest, syncError, syncStatus, user]);

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  const context = useContext(AccountContext);
  if (!context) throw new Error("useAccount must be used within AccountProvider.");
  return context;
}
