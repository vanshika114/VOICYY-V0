import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import {
  loadDb,
  mutateDb,
  StoredUserRecord,
  TEST_ACCOUNT_EMAIL,
  TEST_ACCOUNT_ID,
} from './db.js';
import type { User } from '../src/types/voicyy.js';

const SESSION_SECRET =
  process.env.VOICYY_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const revokedTokenIds = new Set<string>();

export interface AuthTokenPayload {
  sub: string;
  email: string;
  jti: string;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  user?: StoredUserRecord;
  tokenId?: string;
}

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const useSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, useSalt, 64).toString('hex');
  return { hash: derived, salt: useSalt };
}

export function verifyPassword(password: string, expectedHash: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function getConfiguredAdminEnvPasscode(): string | null {
  const raw =
    process.env.VOICYY_ADMIN_PASSCODE?.trim() ||
    process.env.ADMIN_PASSCODE?.trim() ||
    '';
  if (!raw || raw === 'MY_VOICYY_ADMIN_PASSCODE') return null;
  return raw;
}

export function verifyAdminEnvPasscode(candidate: string): boolean {
  const envPasscode = getConfiguredAdminEnvPasscode();
  if (!envPasscode) return false;
  const a = Buffer.from(candidate, 'utf8');
  const b = Buffer.from(envPasscode, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function issueBearerToken(user: StoredUserRecord): string {
  const payload: AuthTokenPayload = {
    sub: user.userId,
    email: user.email,
    jti: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

export function verifyBearerToken(token: string): AuthTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const sigBufA = Buffer.from(providedSig, 'utf8');
  const sigBufB = Buffer.from(expectedSig, 'utf8');
  if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as AuthTokenPayload;
    if (!payload.sub || !payload.jti || typeof payload.exp !== 'number') return null;
    if (Date.now() > payload.exp) return null;
    if (revokedTokenIds.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function revokeToken(jti: string): void {
  revokedTokenIds.add(jti);
}

export function toPublicUser(u: StoredUserRecord): User {
  return {
    userId: u.userId,
    displayName: u.displayName,
    email: u.email,
    role: u.role,
    organization: u.organization,
    avatarUrl: u.avatarUrl,
    preferredUiLanguage: u.preferredUiLanguage,
    defaultOutputLanguage: u.defaultOutputLanguage,
    dashboardTheme: u.dashboardTheme,
    notificationPrefs: u.notificationPrefs,
    createdAt: u.createdAt,
  };
}

export async function getAuthStatus() {
  const db = await loadDb();
  const testUser = db.users[TEST_ACCOUNT_ID];
  const envConfigured = Boolean(getConfiguredAdminEnvPasscode());
  const claimedInDb = Boolean(testUser?.passwordHash && testUser?.passwordSalt);

  return {
    needsAdminClaim: !envConfigured && !claimedInDb,
    envPasscodeActive: envConfigured,
    testAccountEmail: TEST_ACCOUNT_EMAIL,
    testAccountDisplayName: testUser?.displayName || 'VOICYY Test Account',
  };
}

export async function claimTestAccountPasscode(passcode: string): Promise<{
  user: User;
  token: string;
}> {
  if (getConfiguredAdminEnvPasscode()) {
    const err = new Error('VOICYY Test Account passcode is already configured. Please sign in.');
    (err as Error & { statusCode?: number }).statusCode = 409;
    throw err;
  }
  if (!passcode || passcode.length < 6) {
    throw new Error('Passcode must be at least 6 characters.');
  }

  const userRecord = await mutateDb((db) => {
    const existing = db.users[TEST_ACCOUNT_ID];
    if (!existing) {
      throw new Error('VOICYY Test Account record not found.');
    }
    if (existing.passwordHash && existing.passwordSalt) {
      const err = new Error('VOICYY Test Account is already initialized. Please sign in.');
      (err as Error & { statusCode?: number }).statusCode = 409;
      throw err;
    }
    const { hash, salt } = hashPassword(passcode);
    existing.passwordHash = hash;
    existing.passwordSalt = salt;
    existing.displayName = 'VOICYY Test Account';
    return existing;
  });

  return {
    user: toPublicUser(userRecord),
    token: issueBearerToken(userRecord),
  };
}

export async function authenticateUser(
  emailInput: string,
  password: string
): Promise<{ user: User; token: string } | null> {
  const email = emailInput.trim().toLowerCase();
  const db = await loadDb();
  const user = Object.values(db.users).find((u) => u.email.toLowerCase() === email);
  if (!user) return null;

  // If environment admin passcode is configured, validate against it on the server
  if (user.userId === TEST_ACCOUNT_ID && getConfiguredAdminEnvPasscode()) {
    if (!verifyAdminEnvPasscode(password)) return null;
    return { user: toPublicUser(user), token: issueBearerToken(user) };
  }

  if (!user.passwordHash || !user.passwordSalt) return null;
  if (!verifyPassword(password, user.passwordHash, user.passwordSalt)) return null;
  return { user: toPublicUser(user), token: issueBearerToken(user) };
}

export async function registerAdminUser(params: {
  email: string;
  password: string;
  displayName: string;
  organization?: string;
}): Promise<{ user: User; token: string }> {
  const email = params.email.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    throw new Error('Valid email address is required.');
  }
  if (!params.password || params.password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const displayName = params.displayName.trim();
  if (!displayName) {
    throw new Error('Display name is required.');
  }

  const created = await mutateDb((db) => {
    const duplicate = Object.values(db.users).some(
      (u) => u.email.toLowerCase() === email
    );
    if (duplicate) {
      throw new Error('An account with this email already exists.');
    }
    const userId = `usr_${crypto.randomBytes(6).toString('hex')}`;
    const { hash, salt } = hashPassword(params.password);
    const record: StoredUserRecord = {
      userId,
      displayName,
      email,
      role: 'Form Administrator',
      organization: params.organization?.trim() || 'VOICYY Workspace',
      avatarUrl: '',
      preferredUiLanguage: 'en',
      defaultOutputLanguage: 'en',
      dashboardTheme: 'classic',
      notificationPrefs: {
        newResponseAlert: true,
        voiceSubmissionAlert: true,
        weeklyDigest: false,
        timerExpirySummary: true,
      },
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
    };
    db.users[userId] = record;
    return record;
  });

  return {
    user: toPublicUser(created),
    token: issueBearerToken(created),
  };
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifyBearerToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session token' });
    return;
  }

  const db = await loadDb();
  const user = db.users[payload.sub];
  if (!user) {
    res.status(401).json({ error: 'Account no longer exists' });
    return;
  }

  req.user = user;
  req.tokenId = payload.jti;
  next();
}
