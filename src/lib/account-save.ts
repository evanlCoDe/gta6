import {
  doc,
  runTransaction,
  serverTimestamp,
  type DocumentData,
} from "firebase/firestore";
import type { AccountUser } from "./firebase-client";
import {
  readFreeTrialState,
  type FreeTrialState,
  writeFreeTrialState,
} from "./free-trial";
import { getFirebaseDatabase, isFirebaseConfigured } from "./firebase-client";

const guestSaveKey = "grand-theft-gta.save.guest.v1";
const accountSavePrefix = "grand-theft-gta.save.account.";
const activeAccountKey = "grand-theft-gta.save.active-account";
const playtimeDeviceKey = "grand-theft-gta.playtime-device.v1";
const settingKeys = [
  "grand-theft-gta.settings.v1",
  "grand-theft-gta.keyboard-bindings.v1",
  "grand-theft-gta.input-method",
] as const;

export type GameProgress = {
  scene: string;
  loadingPercent: number;
  updatedAt: number;
};

export type GameSaveData = {
  version: 1;
  progress: GameProgress;
  progressUpdatedAt: number;
  settings: Record<string, string>;
  settingsUpdatedAt: number;
  trial: FreeTrialState | null;
  achievements: string[];
  totalPlaytimeMs: number;
  playtimeByDevice: Record<string, number>;
  updatedAt: number;
};

const emptySave = (): GameSaveData => ({
  version: 1,
  progress: { scene: "boot", loadingPercent: 0, updatedAt: 0 },
  progressUpdatedAt: 0,
  settings: {},
  settingsUpdatedAt: 0,
  trial: null,
  achievements: [],
  totalPlaytimeMs: 0,
  playtimeByDevice: {},
  updatedAt: 0,
});

function localSaveKey(accountId: string | null) {
  return accountId ? accountSavePrefix + accountId : guestSaveKey;
}

function currentAccountId() {
  return window.localStorage.getItem(activeAccountKey);
}

function validSave(value: unknown): value is GameSaveData {
  if (typeof value !== "object" || value === null) return false;
  const data = value as Partial<GameSaveData>;
  return data.version === 1 &&
    typeof data.progress === "object" &&
    data.progress !== null &&
    typeof data.progress.scene === "string" &&
    Number.isFinite(data.progress.loadingPercent) &&
    Array.isArray(data.achievements) &&
    data.achievements.every((achievement) => typeof achievement === "string") &&
    typeof data.settings === "object" &&
    data.settings !== null &&
    Object.values(data.settings).every((setting) => typeof setting === "string") &&
    typeof data.totalPlaytimeMs === "number" &&
    Number.isFinite(data.totalPlaytimeMs) &&
    data.totalPlaytimeMs >= 0 &&
    (data.playtimeByDevice === undefined ||
      (typeof data.playtimeByDevice === "object" &&
        data.playtimeByDevice !== null &&
        Object.values(data.playtimeByDevice).every((playtime) =>
          Number.isFinite(playtime) && playtime >= 0
        )));
}

function playtimeCounters(data: GameSaveData) {
  if (data.playtimeByDevice && Object.keys(data.playtimeByDevice).length > 0) {
    return data.playtimeByDevice;
  }
  return data.totalPlaytimeMs > 0 ? { legacy: data.totalPlaytimeMs } : {};
}

function getPlaytimeDeviceId() {
  const saved = window.localStorage.getItem(playtimeDeviceKey);
  if (saved) return saved;
  const id = crypto.randomUUID();
  window.localStorage.setItem(playtimeDeviceKey, id);
  return id;
}

function readStoredSave(accountId: string | null) {
  const saved = window.localStorage.getItem(localSaveKey(accountId));
  if (saved === null) return emptySave();
  const value: unknown = JSON.parse(saved);
  if (!validSave(value)) throw new Error("Saved game data is invalid.");
  return value;
}

function readCurrentSettings(accountId: string | null) {
  if (currentAccountId() !== accountId) return {};
  const settings: Record<string, string> = {};
  for (const key of settingKeys) {
    const value = window.localStorage.getItem(key);
    if (value !== null) settings[key] = value;
  }
  return settings;
}

function applySettings(settings: Record<string, string>) {
  for (const key of settingKeys) {
    const value = settings[key];
    if (value === undefined) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  }
}

export function readGameSave(accountId: string | null): GameSaveData {
  const saved = readStoredSave(accountId);
  const currentSettings = readCurrentSettings(accountId);
  const trial = readFreeTrialState();
  return {
    ...saved,
    settings: { ...saved.settings, ...currentSettings },
    settingsUpdatedAt: Object.keys(currentSettings).length > 0
      ? Math.max(saved.settingsUpdatedAt, Date.now())
      : saved.settingsUpdatedAt,
    trial: trial ?? saved.trial,
  };
}

export function writeGameSave(accountId: string | null, data: GameSaveData) {
  window.localStorage.setItem(localSaveKey(accountId), JSON.stringify(data));
  if (currentAccountId() === accountId) applySettings(data.settings);
}

export function activateLocalSave(accountId: string | null) {
  if (
    accountId === null &&
    window.localStorage.getItem(guestSaveKey) === null &&
    currentAccountId() === null
  ) return;

  const data = readStoredSave(accountId);
  if (accountId === null) window.localStorage.removeItem(activeAccountKey);
  else window.localStorage.setItem(activeAccountKey, accountId);
  applySettings(data.settings);
}

export function setGameProgress(accountId: string | null, scene: string, loadingPercent: number) {
  const data = readGameSave(accountId);
  const now = Date.now();
  data.progress = {
    scene,
    loadingPercent: Math.max(0, Math.min(100, Math.floor(loadingPercent))),
    updatedAt: now,
  };
  data.progressUpdatedAt = now;
  data.updatedAt = now;
  writeGameSave(accountId, data);
}

export function addAchievement(accountId: string | null, id: string) {
  if (!id.trim()) return;
  const data = readGameSave(accountId);
  data.achievements = [...new Set([...data.achievements, id])];
  data.updatedAt = Date.now();
  writeGameSave(accountId, data);
}

export function addPlaytime(accountId: string | null, elapsedMs: number) {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return;
  const data = readGameSave(accountId);
  const deviceId = getPlaytimeDeviceId();
  data.playtimeByDevice = playtimeCounters(data);
  data.playtimeByDevice[deviceId] = (data.playtimeByDevice[deviceId] ?? 0) + elapsedMs;
  data.totalPlaytimeMs = Object.values(data.playtimeByDevice)
    .reduce((total, playtimeMs) => total + playtimeMs, 0);
  data.updatedAt = Date.now();
  writeGameSave(accountId, data);
}

export function setSavedSettings(accountId: string | null, key: string, value: string) {
  if (!settingKeys.includes(key as (typeof settingKeys)[number])) return;
  const data = readGameSave(accountId);
  data.settings[key] = value;
  data.settingsUpdatedAt = Date.now();
  data.updatedAt = data.settingsUpdatedAt;
  writeGameSave(accountId, data);
  if (accountId !== null) window.localStorage.setItem(key, value);
}

function remainingTrialMs(trial: FreeTrialState | null, now: number) {
  if (!trial) return null;
  return trial.status === "running" ? Math.max(0, trial.expiresAt - now) : trial.remainingMs;
}

function mergeSaveData(...values: GameSaveData[]): GameSaveData {
  const now = Date.now();
  const merged = emptySave();
  for (const data of values) {
    if (data.progressUpdatedAt >= merged.progressUpdatedAt) {
      merged.progress = data.progress;
      merged.progressUpdatedAt = data.progressUpdatedAt;
    }
    if (data.settingsUpdatedAt >= merged.settingsUpdatedAt) {
      merged.settings = data.settings;
      merged.settingsUpdatedAt = data.settingsUpdatedAt;
    }
    merged.achievements = [...new Set([...merged.achievements, ...data.achievements])];
    for (const [deviceId, playtimeMs] of Object.entries(playtimeCounters(data))) {
      merged.playtimeByDevice[deviceId] = Math.max(
        merged.playtimeByDevice[deviceId] ?? 0,
        playtimeMs,
      );
    }
    merged.updatedAt = Math.max(merged.updatedAt, data.updatedAt);
  }
  merged.totalPlaytimeMs = Object.values(merged.playtimeByDevice)
    .reduce((total, playtimeMs) => total + playtimeMs, 0);

  const trialRemaining = values
    .map((data) => remainingTrialMs(data.trial, now))
    .filter((remaining): remaining is number => remaining !== null);
  if (trialRemaining.length > 0) {
    const remainingMs = Math.min(...trialRemaining);
    merged.trial = values.some((data) => data.trial?.status === "running")
      ? { status: "running", expiresAt: now + remainingMs }
      : { status: "paused", remainingMs };
  }
  merged.updatedAt = now;
  return merged;
}

function cloudSaveFromDocument(value: DocumentData | undefined) {
  if (value?.saveData === undefined) return emptySave();
  if (validSave(value.saveData)) return value.saveData;
  throw new Error("The cloud game save is invalid.");
}

async function transactAccountSave(user: AccountUser, localData: GameSaveData) {
  const database = getFirebaseDatabase();
  const reference = doc(database, "users", user.id);
  return runTransaction(database, async (transaction) => {
    const snapshot = await transaction.get(reference);
    const remoteData = cloudSaveFromDocument(snapshot.data());
    const merged = mergeSaveData(remoteData, localData);
    transaction.set(reference, {
      displayName: user.name,
      photoUrl: user.photoUrl,
      saveData: merged,
      updatedAt: serverTimestamp(),
    }, { merge: true });
    return merged;
  });
}

export async function synchronizeAccountSave(user: AccountUser) {
  const guestSave = readGameSave(null);
  const accountSave = readGameSave(user.id);
  const merged = mergeSaveData(guestSave, accountSave);
  writeGameSave(null, guestSave);
  activateLocalSave(user.id);

  const accountData = writeAfterActivation(user.id, merged);
  if (isFirebaseConfigured) {
    const cloudData = await transactAccountSave(user, accountData);
    writeAfterActivation(user.id, cloudData);
  }
}

function writeAfterActivation(accountId: string, data: GameSaveData) {
  writeGameSave(accountId, data);
  if (data.trial) writeFreeTrialState(data.trial);
  return data;
}

export async function persistAccountSave(user: AccountUser) {
  const data = readGameSave(user.id);
  writeGameSave(user.id, data);
  if (isFirebaseConfigured) {
    const merged = await transactAccountSave(user, data);
    writeGameSave(user.id, merged);
    if (merged.trial) writeFreeTrialState(merged.trial);
  }
}
