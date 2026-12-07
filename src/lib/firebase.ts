import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { STARTER_CHILDREN_SEED } from '../data/curriculum';
import {
  ChildProfile,
  CoachingLanguage,
  CoachingSession,
  CurriculumLabelMode,
  FamilyProfile,
  SpeechMode,
} from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.toLowerCase().includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration — client is offline.');
      return false;
    }
    return true;
  }
}

export async function signInParentWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signOutParent(): Promise<void> {
  await signOut(auth);
}

function clampStr(val: string, max: number, fallback = ''): string {
  const trimmed = (val ?? '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, max);
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return cleaned || `id_${Date.now()}`;
}

export async function ensureFamilyAndStarterChildren(
  user: User
): Promise<{ family: FamilyProfile; children: ChildProfile[] }> {
  const uid = user.uid;
  const familyPath = `families/${uid}`;
  const familyRef = doc(db, 'families', uid);

  let familySnap;
  try {
    familySnap = await getDoc(familyRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, familyPath);
  }

  let familyData: FamilyProfile;

  if (!familySnap.exists()) {
    const newFamily: FamilyProfile = {
      ownerId: uid,
      displayName: clampStr(user.displayName || 'Family Learning Studio', 80, 'Family Studio'),
      email: clampStr(user.email || 'parent@example.com', 160, 'parent@example.com'),
      curriculumLabelMode: 'dual',
      seededStarterProfiles: false,
    };
    try {
      await setDoc(familyRef, {
        ...newFamily,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, familyPath);
    }
    familyData = newFamily;
  } else {
    familyData = familySnap.data() as FamilyProfile;
  }

  const childrenCollectionPath = `families/${uid}/children`;
  let existingChildren: ChildProfile[] = [];
  try {
    const q = query(
      collection(db, 'families', uid, 'children'),
      where('ownerId', '==', uid),
      limit(20)
    );
    const snap = await getDocs(q);
    existingChildren = snap.docs.map((d) => {
      const raw = d.data() as Omit<ChildProfile, 'id'>;
      return {
        ...raw,
        earnedBadges: Array.isArray(raw.earnedBadges)
          ? raw.earnedBadges.map((b) => String(b))
          : [],
        id: d.id,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, childrenCollectionPath);
  }

  if (existingChildren.length === 0 && !familyData.seededStarterProfiles) {
    const batch = writeBatch(db);
    const created: ChildProfile[] = [];

    for (const seed of STARTER_CHILDREN_SEED) {
      const childRef = doc(db, 'families', uid, 'children', seed.id);
      const docPayload = {
        ownerId: uid,
        name: clampStr(seed.name, 50, 'Child'),
        age: Math.min(18, Math.max(2, Math.round(seed.age))),
        primaryLevel: clampStr(seed.primaryLevel, 40, 'Primary 1'),
        gradeLevel: clampStr(seed.gradeLevel, 40, 'Grade 1'),
        learningTrack: clampStr(seed.learningTrack, 80, 'Personal Growth'),
        speechMode: seed.speechMode,
        pauseToleranceMs: seed.pauseToleranceMs,
        readingSpeed: seed.readingSpeed,
        visualSupportLevel: seed.visualSupportLevel,
        avatarKey: clampStr(seed.avatarKey, 40, 'paracleta'),
        favoriteSubjects: seed.favoriteSubjects.slice(0, 8).map((s) => clampStr(s, 60, 'Reading')),
        parentGuidanceNote: clampStr(seed.parentGuidanceNote, 500, ''),
        lastTopicSummary: clampStr(seed.lastTopicSummary, 400, ''),
        starsEarned: 0,
        sessionsCompleted: 0,
        earnedBadges: [],
        sortOrder: seed.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(childRef, docPayload);
      created.push({ ...seed, earnedBadges: [], ownerId: uid });
    }

    batch.update(familyRef, {
      seededStarterProfiles: true,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      existingChildren = created;
      familyData = { ...familyData, seededStarterProfiles: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, childrenCollectionPath);
    }
  }

  existingChildren.sort((a, b) => a.sortOrder - b.sortOrder);
  return { family: familyData, children: existingChildren };
}

export async function loadFamilySessions(uid: string): Promise<CoachingSession[]> {
  const path = `families/${uid}/sessions`;
  try {
    const q = query(
      collection(db, 'families', uid, 'sessions'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const rawTs = data.createdAt as { toDate?: () => Date } | undefined;
      const createdAtIso = rawTs?.toDate ? rawTs.toDate().toISOString() : new Date().toISOString();
      const rawLang = data.coachingLanguage;
      const coachingLanguage: CoachingLanguage | undefined =
        rawLang === 'english' || rawLang === 'french' || rawLang === 'spanish'
          ? rawLang
          : undefined;
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        childId: String(data.childId ?? ''),
        childName: String(data.childName ?? ''),
        subject: String(data.subject ?? ''),
        topic: String(data.topic ?? ''),
        ...(coachingLanguage ? { coachingLanguage } : {}),
        mode: (data.mode as SpeechMode) ?? 'patient_turn',
        turnsCount: Number(data.turnsCount ?? 0),
        starsAwarded: Number(data.starsAwarded ?? 0),
        highlightSummary: String(data.highlightSummary ?? ''),
        nextStepTip: String(data.nextStepTip ?? ''),
        createdAtIso,
      };
    });
    list.sort((a, b) => (b.createdAtIso ?? '').localeCompare(a.createdAtIso ?? ''));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateFamilyCurriculumMode(
  uid: string,
  displayName: string,
  curriculumLabelMode: CurriculumLabelMode
): Promise<void> {
  const path = `families/${uid}`;
  try {
    await updateDoc(doc(db, 'families', uid), {
      displayName: clampStr(displayName, 80, 'Family Studio'),
      curriculumLabelMode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateChildTuning(
  uid: string,
  child: ChildProfile
): Promise<void> {
  const childId = sanitizeId(child.id);
  const path = `families/${uid}/children/${childId}`;
  const subjects = (child.favoriteSubjects.length > 0 ? child.favoriteSubjects : ['Reading'])
    .slice(0, 8)
    .map((s) => clampStr(s, 60, 'Reading'));

  try {
    await updateDoc(doc(db, 'families', uid, 'children', childId), {
      name: clampStr(child.name, 50, 'Student'),
      age: Math.min(18, Math.max(2, Math.round(child.age))),
      primaryLevel: clampStr(child.primaryLevel, 40, 'Primary 1'),
      gradeLevel: clampStr(child.gradeLevel, 40, 'Grade 1'),
      learningTrack: clampStr(child.learningTrack, 80, 'Core Growth'),
      speechMode: child.speechMode,
      pauseToleranceMs: Math.min(10000, Math.max(1000, Math.round(child.pauseToleranceMs))),
      readingSpeed: child.readingSpeed,
      visualSupportLevel: child.visualSupportLevel,
      favoriteSubjects: subjects,
      parentGuidanceNote: clampStr(child.parentGuidanceNote, 500, ''),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function awardChildBadges(
  uid: string,
  childId: string,
  badgeIds: string[]
): Promise<string[]> {
  const cleanChildId = sanitizeId(childId);
  const path = `families/${uid}/children/${cleanChildId}`;
  const deduped = Array.from(
    new Set(badgeIds.map((b) => clampStr(b, 40, '')).filter(Boolean))
  ).slice(0, 20);

  try {
    await updateDoc(doc(db, 'families', uid, 'children', cleanChildId), {
      earnedBadges: deduped,
      updatedAt: serverTimestamp(),
    });
    return deduped;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCompletedCoachingSession(params: {
  uid: string;
  child: ChildProfile;
  subject: string;
  topic: string;
  coachingLanguage?: CoachingLanguage;
  mode: SpeechMode;
  turnsCount: number;
  starsAwarded: number;
  highlightSummary: string;
  nextStepTip: string;
  earnedBadges?: string[];
}): Promise<CoachingSession> {
  const {
    uid,
    child,
    subject,
    topic,
    coachingLanguage,
    mode,
    turnsCount,
    starsAwarded,
    highlightSummary,
    nextStepTip,
    earnedBadges,
  } = params;

  const childId = sanitizeId(child.id);
  const sessionId = sanitizeId(`sess_${childId}_${Date.now()}`);
  const safeStars = Math.min(50, Math.max(0, Math.round(starsAwarded)));
  const safeTurns = Math.min(500, Math.max(0, Math.round(turnsCount)));
  const safeSummary = clampStr(highlightSummary, 600, `${child.name} practiced ${topic}.`);
  const safeTip = clampStr(nextStepTip, 300, `Keep building on ${topic} next time!`);

  const sessionPayload: Record<string, unknown> = {
    ownerId: uid,
    childId,
    childName: clampStr(child.name, 50, 'Student'),
    subject: clampStr(subject, 60, 'Learning'),
    topic: clampStr(topic, 120, 'Practice'),
    mode,
    turnsCount: safeTurns,
    starsAwarded: safeStars,
    highlightSummary: safeSummary,
    nextStepTip: safeTip,
    createdAt: serverTimestamp(),
  };

  if (coachingLanguage) {
    sessionPayload.coachingLanguage = coachingLanguage;
  }

  const childUpdatePayload: Record<string, unknown> = {
    lastTopicSummary: clampStr(`${topic}: ${safeSummary}`, 400, safeSummary),
    starsEarned: Math.min(100000, child.starsEarned + safeStars),
    sessionsCompleted: Math.min(100000, child.sessionsCompleted + 1),
    updatedAt: serverTimestamp(),
  };

  if (earnedBadges) {
    childUpdatePayload.earnedBadges = Array.from(
      new Set(earnedBadges.map((b) => clampStr(b, 40, '')).filter(Boolean))
    ).slice(0, 20);
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'families', uid, 'sessions', sessionId), sessionPayload);
  batch.update(doc(db, 'families', uid, 'children', childId), childUpdatePayload);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `families/${uid}/sessions/${sessionId}`);
  }

  return {
    id: sessionId,
    ownerId: uid,
    childId,
    childName: String(sessionPayload.childName),
    subject: String(sessionPayload.subject),
    topic: String(sessionPayload.topic),
    ...(coachingLanguage ? { coachingLanguage } : {}),
    mode,
    turnsCount: safeTurns,
    starsAwarded: safeStars,
    highlightSummary: safeSummary,
    nextStepTip: safeTip,
    createdAtIso: new Date().toISOString(),
  };
}
