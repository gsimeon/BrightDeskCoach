import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export interface AuthenticatedParent {
  uid: string;
  email: string;
  idToken?: string;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthenticatedParent;
}

export interface ServerFirebaseConfig {
  projectId: string;
  databaseId: string;
}

export interface FamilyAccessCheckParams {
  uid: string;
  idToken?: string;
  childId?: string;
}

export interface FamilyAccessResult {
  allowed: boolean;
  statusCode?: 400 | 403 | 404 | 503;
  reason?: string;
}

export type FamilyAccessVerifier = (
  params: FamilyAccessCheckParams
) => Promise<FamilyAccessResult>;

const SAFE_FIRESTORE_ID = /^[a-zA-Z0-9_-]{1,128}$/;
const SAFE_CONFIG_ID = /^[a-zA-Z0-9_().-]{1,128}$/;

export function loadFirebaseConfig(): ServerFirebaseConfig {
  const envProjectId = (process.env.FIREBASE_PROJECT_ID ?? '').trim();
  const envDatabaseId = (process.env.FIREBASE_DATABASE_ID ?? '').trim();

  let fileProjectId = '';
  let fileDatabaseId = '';
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    fileProjectId = (parsed.projectId ?? '').trim();
    fileDatabaseId = (parsed.firestoreDatabaseId ?? '').trim();
  }

  const projectId = envProjectId || fileProjectId;
  if (!projectId || projectId === 'remixed-project-id' || !SAFE_CONFIG_ID.test(projectId)) {
    throw new Error('Firebase project is not provisioned yet.');
  }

  const databaseId = envDatabaseId || fileDatabaseId || '(default)';
  if (!SAFE_CONFIG_ID.test(databaseId)) {
    throw new Error('Invalid Firestore database identifier configuration.');
  }

  return { projectId, databaseId };
}

function getFirebaseAdminAuth() {
  const { projectId } = loadFirebaseConfig();
  const app = getApps().length ? getApp() : initializeApp({ projectId });
  return getAuth(app);
}

export async function verifyFirebaseIdToken(
  idToken: string
): Promise<AuthenticatedParent> {
  const trimmed = idToken.trim();
  if (!trimmed || trimmed.length > 8192) {
    throw new Error('Invalid authentication token.');
  }

  const adminAuth = getFirebaseAdminAuth();
  const decoded = await adminAuth.verifyIdToken(trimmed);
  if (!decoded.uid) {
    throw new Error('Token missing user identity.');
  }
  if (decoded.email_verified !== true) {
    throw new Error('Parent email address must be verified.');
  }

  return {
    uid: decoded.uid,
    email: decoded.email ?? '',
    idToken: trimmed,
  };
}

interface FirestoreRestDocResponse {
  fields?: Record<
    string,
    {
      booleanValue?: boolean;
      stringValue?: string;
    }
  >;
}

export async function verifyFamilyAndChildAccess(
  params: FamilyAccessCheckParams,
  options?: {
    fetchImpl?: typeof fetch;
    config?: ServerFirebaseConfig;
  }
): Promise<FamilyAccessResult> {
  const { uid, idToken, childId } = params;

  if (!SAFE_FIRESTORE_ID.test(uid)) {
    return {
      allowed: false,
      statusCode: 403,
      reason: 'Invalid family account identifier.',
    };
  }

  if (childId !== undefined && !SAFE_FIRESTORE_ID.test(childId)) {
    return {
      allowed: false,
      statusCode: 400,
      reason: 'Invalid learner profile identifier.',
    };
  }

  const token = (idToken ?? '').trim();
  if (!token) {
    return {
      allowed: false,
      statusCode: 403,
      reason: 'Missing parent authorization token for family access check.',
    };
  }

  let config: ServerFirebaseConfig;
  try {
    config = options?.config ?? loadFirebaseConfig();
  } catch (err) {
    return {
      allowed: false,
      statusCode: 503,
      reason: err instanceof Error ? err.message : 'Firebase configuration unavailable.',
    };
  }

  const fetchFn = options?.fetchImpl ?? fetch;
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    config.projectId
  )}/databases/${encodeURIComponent(config.databaseId)}/documents`;

  const headers = {
    Authorization: `Bearer ${token}`,
  };

  const familyUrl = `${baseUrl}/families/${encodeURIComponent(uid)}`;
  const childUrl = childId
    ? `${familyUrl}/children/${encodeURIComponent(childId)}`
    : null;

  try {
    const [familyRes, childRes] = await Promise.all([
      fetchFn(familyUrl, { headers, signal: AbortSignal.timeout(5000) }),
      childUrl
        ? fetchFn(childUrl, { headers, signal: AbortSignal.timeout(5000) })
        : Promise.resolve(null),
    ]);

    if (familyRes.status === 404) {
      return {
        allowed: false,
        statusCode: 403,
        reason: 'Family profile has not been initialized yet.',
      };
    }
    if (familyRes.status === 401 || familyRes.status === 403) {
      return {
        allowed: false,
        statusCode: 403,
        reason: 'Parent family authorization failed.',
      };
    }
    if (!familyRes.ok) {
      return {
        allowed: false,
        statusCode: 503,
        reason: 'Unable to verify parental consent with Firestore right now.',
      };
    }

    const familyDoc = (await familyRes.json()) as FirestoreRestDocResponse;
    const familyOwner = familyDoc.fields?.ownerId?.stringValue;
    if (familyOwner && familyOwner !== uid) {
      return {
        allowed: false,
        statusCode: 403,
        reason: 'Family account ownership mismatch.',
      };
    }
    if (familyDoc.fields?.consentAccepted?.booleanValue !== true) {
      return {
        allowed: false,
        statusCode: 403,
        reason: 'Parental AI consent must be accepted before coaching can begin.',
      };
    }

    if (childRes) {
      if (childRes.status === 404) {
        return {
          allowed: false,
          statusCode: 404,
          reason: 'Learner profile not found in your family account.',
        };
      }
      if (childRes.status === 401 || childRes.status === 403) {
        return {
          allowed: false,
          statusCode: 403,
          reason: 'Learner profile is not accessible to this family account.',
        };
      }
      if (!childRes.ok) {
        return {
          allowed: false,
          statusCode: 503,
          reason: 'Unable to verify learner profile right now.',
        };
      }

      const childDoc = (await childRes.json()) as FirestoreRestDocResponse;
      if (childDoc.fields?.ownerId?.stringValue !== uid) {
        return {
          allowed: false,
          statusCode: 403,
          reason: 'Learner profile does not belong to this parent account.',
        };
      }
    }

    return { allowed: true };
  } catch (err) {
    console.error('Family access verification error:', err);
    return {
      allowed: false,
      statusCode: 503,
      reason: 'Unable to verify parental consent and learner ownership right now.',
    };
  }
}

export async function requireAuthenticatedParent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Authentication required. Please sign in as a verified parent.',
    });
    return;
  }

  const token = authHeader.slice(7).trim();
  try {
    const parent = await verifyFirebaseIdToken(token);
    (req as AuthenticatedRequest).authUser = parent;
    next();
  } catch (error) {
    res.status(401).json({
      error:
        error instanceof Error
          ? error.message
          : 'Your session expired. Please sign in again.',
    });
  }
}

interface RateBucket {
  timestamps: number[];
}

const rateBuckets = new Map<string, RateBucket>();

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const bucket = rateBuckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(key, bucket);
    return { allowed: false, retryAfterSec };
  }

  bucket.timestamps.push(now);
  rateBuckets.set(key, bucket);

  if (rateBuckets.size > 2000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.timestamps.every((ts) => ts <= cutoff)) {
        rateBuckets.delete(k);
      }
    }
  }

  return { allowed: true, retryAfterSec: 0 };
}

const activeLiveSessionsByUid = new Map<string, number>();

export function acquireLiveSlot(uid: string, maxConcurrent = 3): boolean {
  const current = activeLiveSessionsByUid.get(uid) ?? 0;
  if (current >= maxConcurrent) return false;
  activeLiveSessionsByUid.set(uid, current + 1);
  return true;
}

export function releaseLiveSlot(uid: string): void {
  const current = activeLiveSessionsByUid.get(uid) ?? 0;
  if (current <= 1) {
    activeLiveSessionsByUid.delete(uid);
  } else {
    activeLiveSessionsByUid.set(uid, current - 1);
  }
}

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string
): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`${label} timed out after ${Math.round(timeoutMs / 1000)}s.`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
