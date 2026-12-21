import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TaxpayerProfile } from '../engine/types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../data');
const PROFILES_FILE = path.join(DATA_DIR, 'profiles.json');
const WATCHER_LOG_FILE = path.join(DATA_DIR, 'watcher_events.json');

export interface SavedProfileRecord {
  id: string;
  userId?: string;
  name: string;
  onboardingComplete?: boolean;
  wizardIndex?: number;
  appliedTacticIds?: string[];
  updatedAt: string;
  profile: TaxpayerProfile;
}

export interface WatcherEventRecord {
  sourceName: string;
  url: string;
  checkedAt: string;
  status: 'UNCHANGED' | 'CHANGED' | 'FIRST_SNAPSHOT' | 'UNREACHABLE';
  sha256?: string;
  note?: string;
}

function ensureDataDir(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function listSavedProfiles(userId?: string): SavedProfileRecord[] {
  ensureDataDir();
  if (!fs.existsSync(PROFILES_FILE)) return [];
  try {
    const all = JSON.parse(fs.readFileSync(PROFILES_FILE, 'utf-8')) as SavedProfileRecord[];
    return userId ? all.filter((p) => p.userId === userId) : all;
  } catch {
    return [];
  }
}

export function saveProfile(
  id: string,
  name: string,
  profile: TaxpayerProfile,
  opts?: { userId?: string; onboardingComplete?: boolean; wizardIndex?: number; appliedTacticIds?: string[] }
): SavedProfileRecord {
  ensureDataDir();
  const list = listSavedProfiles();
  const record: SavedProfileRecord = {
    id,
    userId: opts?.userId,
    name,
    onboardingComplete: opts?.onboardingComplete,
    wizardIndex: opts?.wizardIndex,
    appliedTacticIds: opts?.appliedTacticIds,
    updatedAt: new Date().toISOString(),
    profile
  };
  const idx = list.findIndex((p) => p.id === id);
  if (idx >= 0) list[idx] = record;
  else list.unshift(record);
  fs.writeFileSync(PROFILES_FILE, JSON.stringify(list, null, 2), 'utf-8');
  return record;
}

export function deleteProfile(id: string): boolean {
  ensureDataDir();
  const list = listSavedProfiles();
  const next = list.filter((p) => p.id !== id);
  if (next.length === list.length) return false;
  fs.writeFileSync(PROFILES_FILE, JSON.stringify(next, null, 2), 'utf-8');
  return true;
}

export function deleteUserData(userId: string): number {
  ensureDataDir();
  const list = listSavedProfiles();
  const next = list.filter((p) => p.userId !== userId);
  fs.writeFileSync(PROFILES_FILE, JSON.stringify(next, null, 2), 'utf-8');
  return list.length - next.length;
}

export function listWatcherEvents(): WatcherEventRecord[] {
  ensureDataDir();
  if (!fs.existsSync(WATCHER_LOG_FILE)) return [];
  try {
    return JSON.parse(fs.readFileSync(WATCHER_LOG_FILE, 'utf-8')) as WatcherEventRecord[];
  } catch {
    return [];
  }
}

export function saveWatcherEvents(events: WatcherEventRecord[]): void {
  ensureDataDir();
  fs.writeFileSync(WATCHER_LOG_FILE, JSON.stringify(events, null, 2), 'utf-8');
}
