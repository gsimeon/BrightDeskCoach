import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

import type { ChildProfile } from '../src/types';
import {
  ConsentRecordSummary,
  verifyParentConsent,
} from './services/consentService';
import { verifyLearnerOwnershipAndLoadProfile } from './services/learnerAccessService';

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
  child?: ChildProfile;
  consent?: ConsentRecordSummary;
}

export type FamilyAccessVerifier = (
  params: FamilyAccessCheckParams
) => Promise<FamilyAccessResult>;

const SAFE_CONFIG_ID = /^[a-zA-Z0-9_().-]{1,128}$/;

let warnedProjectMismatch = false;

export function loadFirebaseConfig(): ServerFirebaseConfig {
  const envProjectId = (process.env.FIREBASE_PROJECT_ID ?? '').trim();
  const envDatabaseId = (process.env.FIREBASE_DATABASE_ID ?? '').trim();
  const viteProjectId = (process.env.VITE_FIREBASE_PROJECT_ID ?? '').trim();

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

  const hasValidFileProject =
    Boolean(fileProjectId) &&
    fileProjectId !== 'remixed-project-id' &&
    SAFE_CONFIG_ID.test(fileProjectId);

  const allowEnvProjectOverride =
    Boolean(envProjectId) &&
    (!hasValidFileProject || envProjectId === fileProjectId || viteProjectId === envProjectId);

  if (envProjectId && !allowEnvProjectOverride && !warnedProjectMismatch) {
    warnedProjectMismatch = true;
    console.warn(
      `Ignoring FIREBASE_PROJECT_ID="${envProjectId}" because frontend uses "${fileProjectId}" (set matching VITE_FIREBASE_PROJECT_ID or update firebase-applet-config.json to switch projects).`
    );
  }

  const projectId = allowEnvProjectOverride ? envProjectId : fileProjectId;
  if (!projectId || projectId === 'remixed-project-id' || !SAFE_CONFIG_ID.test(projectId)) {
    throw new Error('Firebase project is not provisioned yet.');
  }

  const databaseId = allowEnvProjectOverride
    ? envDatabaseId || (envProjectId === fileProjectId ? fileDatabaseId : '') || '(default)'
    : fileDatabaseId || envDatabaseId || '(default)';
  if (!SAFE_CONFIG_ID.test(databaseId)) {
    throw new Error('Invalid Firestore database identifier configuration.');
  }

  return { projectId, databaseId };
}

function getFirebaseAdminAuth() {
  const { projectId } = loadFirebaseConfig();
  const appName = `brightdesk-auth-${projectId}`;
  const existing = getApps().find((a) => a.name === appName);
  const app = existing ?? initializeApp({ projectId }, appName);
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

export async function verifyFamilyAndChildAccess(
  params: FamilyAccessCheckParams,
  options?: {
    fetchImpl?: typeof fetch;
    config?: ServerFirebaseConfig;
  }
): Promise<FamilyAccessResult> {
  const { uid, idToken, childId } = params;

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

  if (childId !== undefined && !/^[a-zA-Z0-9_-]{1,128}$/.test(childId)) {
    return {
      allowed: false,
      statusCode: 400,
      reason: 'Invalid learner profile identifier.',
    };
  }

  const [consentResult, learnerResult] = await Promise.all([
    verifyParentConsent({
      uid,
      idToken,
      config,
      fetchImpl: options?.fetchImpl,
    }),
    childId !== undefined
      ? verifyLearnerOwnershipAndLoadProfile({
          uid,
          idToken,
          childId,
          config,
          fetchImpl: options?.fetchImpl,
        })
      : Promise.resolve(null),
  ]);

  if (!consentResult.allowed) {
    return {
      allowed: false,
      statusCode: consentResult.statusCode ?? 403,
      reason: consentResult.reason,
    };
  }

  if (learnerResult && !learnerResult.allowed) {
    return {
      allowed: false,
      statusCode: learnerResult.statusCode ?? 403,
      reason: learnerResult.reason,
    };
  }

  return {
    allowed: true,
    consent: consentResult.consent,
    ...(learnerResult?.child ? { child: learnerResult.child } : {}),
  };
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
