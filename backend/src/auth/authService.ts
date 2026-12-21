import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

export interface AppUser {
  id: string;
  email: string;
  name: string;
  picture?: string;
  provider: 'GOOGLE' | 'LOCAL';
  createdAt: string;
  lastLoginAt: string;
}

function readUsers(): AppUser[] {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(USERS_FILE)) return [];
  try {
    return JSON.parse(fs.readFileSync(USERS_FILE, 'utf-8')) as AppUser[];
  } catch {
    return [];
  }
}

function writeUsers(users: AppUser[]): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf-8');
}

export function getGoogleClientId(): string {
  return (process.env.GOOGLE_CLIENT_ID || '').trim();
}

export async function verifyGoogleCredential(idToken: string): Promise<AppUser> {
  const clientId = getGoogleClientId();
  const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
  if (!res.ok) {
    throw new Error('Invalid Google ID token.');
  }
  const info = (await res.json()) as {
    sub: string;
    email: string;
    name?: string;
    picture?: string;
    aud?: string;
    email_verified?: string;
  };
  if (clientId && info.aud !== clientId) {
    throw new Error('Google token audience does not match GOOGLE_CLIENT_ID.');
  }
  if (!info.email || !info.sub) {
    throw new Error('Google token missing required email/sub fields.');
  }

  return upsertUser({
    id: `google_${info.sub}`,
    email: info.email,
    name: info.name || info.email.split('@')[0],
    picture: info.picture,
    provider: 'GOOGLE'
  });
}

export function signInLocalUser(name: string, email?: string): AppUser {
  const cleanName = name.trim();
  const cleanEmail = (email || `${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '.')}@local.advisor`).trim().toLowerCase();
  const hash = crypto.createHash('sha256').update(cleanEmail).digest('hex').slice(0, 12);
  return upsertUser({
    id: `local_${hash}`,
    email: cleanEmail,
    name: cleanName,
    provider: 'LOCAL'
  });
}

function upsertUser(input: Omit<AppUser, 'createdAt' | 'lastLoginAt'>): AppUser {
  const users = readUsers();
  const now = new Date().toISOString();
  const idx = users.findIndex((u) => u.id === input.id);
  if (idx >= 0) {
    users[idx] = { ...users[idx], ...input, lastLoginAt: now };
    writeUsers(users);
    return users[idx];
  }
  const user: AppUser = { ...input, createdAt: now, lastLoginAt: now };
  users.unshift(user);
  writeUsers(users);
  return user;
}
