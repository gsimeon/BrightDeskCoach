import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export interface AuthenticatedParent {
  uid: string;
  email: string;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthenticatedParent;
}

function loadFirebaseProjectId(): string {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    throw new Error('Missing firebase-applet-config.json on server.');
  }
  const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
    projectId?: string;
  };
  const projectId = (parsed.projectId ?? '').trim();
  if (!projectId || projectId === 'remixed-project-id') {
    throw new Error('Firebase project is not provisioned yet.');
  }
  return projectId;
}

function getFirebaseAdminAuth() {
  const projectId = loadFirebaseProjectId();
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
