import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  DocumentData,
  DocumentReference,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  QueryDocumentSnapshot,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  collectFamilyDocsPaginated,
  deleteChildSessionsPaginated,
} from './firebasePagination';
import { DEMO_CHILDREN_SEED, getSubjectSuggestionsForChild } from '../data/curriculum';
import { computeKindStreakUpdate } from '../data/curriculumCatalog';
import {
  ChildProfile,
  CoachingLanguage,
  CoachingSession,
  CoachPersonaId,
  CurriculumFramework,
  CurriculumLabelMode,
  FamilyProfile,
  FluencyHistoryEntry,
  LevelBand,
  MasteryStatus,
  ReadingSpeed,
  SpeechMode,
  VisualSupportLevel,
  VoiceIntonation,
} from '../types';
import {
  DEFAULT_COACH_PERSONA_ID,
  resolveCoachPersona,
  resolveVoiceIntonation,
} from '../data/coachPersonas';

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

export async function reauthenticateParentWithGoogle(): Promise<void> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Parent must be signed in first.');
  }
  await reauthenticateWithPopup(current, googleProvider);
}

export async function getAuthIdToken(): Promise<string> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Please sign in as a parent to continue.');
  }
  return current.getIdToken();
}

export async function signOutParent(): Promise<void> {
  await signOut(auth);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export async function hashParentPin(pin: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const enc = new TextEncoder().encode(pin.trim());
  const keyMaterial = await crypto.subtle.importKey('raw', enc, 'PBKDF2', false, ['deriveBits']);
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `${bytesToHex(salt)}:${bytesToHex(new Uint8Array(derived))}`;
}

export async function verifyParentPin(pin: string, storedHash: string): Promise<boolean> {
  const [saltHex, expectedHex] = storedHash.split(':');
  if (!saltHex || !expectedHex) return false;
  const salt = hexToBytes(saltHex);
  const expected = hexToBytes(expectedHex);
  const enc = new TextEncoder().encode(pin.trim());
  const keyMaterial = await crypto.subtle.importKey('raw', enc, 'PBKDF2', false, ['deriveBits']);
  const derived = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: salt.buffer as ArrayBuffer, iterations: 100000, hash: 'SHA-256' },
      keyMaterial,
      256
    )
  );
  if (derived.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < derived.length; i++) {
    diff |= derived[i] ^ expected[i];
  }
  return diff === 0;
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
      curriculumFramework: 'nerdc',
      coachPersona: DEFAULT_COACH_PERSONA_ID,
      voiceIntonation: 'nigerian_warm',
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
    const rawFam = familySnap.data() as FamilyProfile;
    const curriculumFramework: CurriculumFramework =
      rawFam.curriculumFramework === 'uk' ||
      rawFam.curriculumFramework === 'us' ||
      rawFam.curriculumFramework === 'ib'
        ? rawFam.curriculumFramework
        : 'nerdc';
    const resolvedPersona = resolveCoachPersona(rawFam.coachPersona);
    const resolvedIntonation = resolveVoiceIntonation(rawFam.voiceIntonation, resolvedPersona);
    familyData = {
      ...rawFam,
      curriculumFramework,
      coachPersona: resolvedPersona.id,
      voiceIntonation: resolvedIntonation.id,
    };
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
      const raw = d.data() as Partial<ChildProfile>;
      const speechMode: SpeechMode =
        raw.speechMode === 'live_conversation' ? 'live_conversation' : 'patient_turn';
      const readingSpeed: ReadingSpeed =
        raw.readingSpeed === 'gentle' ||
        raw.readingSpeed === 'steady' ||
        raw.readingSpeed === 'brisk'
          ? raw.readingSpeed
          : 'gentle';
      const visualSupportLevel: VisualSupportLevel =
        raw.visualSupportLevel === 'high_visual' ||
        raw.visualSupportLevel === 'balanced' ||
        raw.visualSupportLevel === 'study_desk'
          ? raw.visualSupportLevel
          : 'high_visual';

      return {
        id: d.id,
        ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : uid,
        name: typeof raw.name === 'string' && raw.name.trim() ? raw.name : 'Learner',
        age: typeof raw.age === 'number' && Number.isFinite(raw.age) ? raw.age : 7,
        primaryLevel:
          typeof raw.primaryLevel === 'string' && raw.primaryLevel.trim()
            ? raw.primaryLevel
            : 'Primary 1',
        gradeLevel:
          typeof raw.gradeLevel === 'string' && raw.gradeLevel.trim()
            ? raw.gradeLevel
            : 'Grade 1',
        learningTrack:
          typeof raw.learningTrack === 'string' && raw.learningTrack.trim()
            ? raw.learningTrack
            : 'Core Growth',
        speechMode,
        pauseToleranceMs:
          typeof raw.pauseToleranceMs === 'number' && Number.isFinite(raw.pauseToleranceMs)
            ? raw.pauseToleranceMs
            : 4000,
        readingSpeed,
        visualSupportLevel,
        avatarKey:
          typeof raw.avatarKey === 'string' && raw.avatarKey.trim()
            ? raw.avatarKey
            : 'paracleta',
        ...(typeof raw.coachPersona === 'string' &&
        (raw.coachPersona === 'aunty_ada' ||
          raw.coachPersona === 'uncle_tunde' ||
          raw.coachPersona === 'malam_musa' ||
          raw.coachPersona === 'coach_sunny')
          ? { coachPersona: raw.coachPersona as CoachPersonaId }
          : {}),
        ...(typeof raw.voiceIntonation === 'string' &&
        (raw.voiceIntonation === 'nigerian_warm' ||
          raw.voiceIntonation === 'nigerian_crisp' ||
          raw.voiceIntonation === 'british_clear' ||
          raw.voiceIntonation === 'neutral_global')
          ? { voiceIntonation: raw.voiceIntonation as VoiceIntonation }
          : {}),
        favoriteSubjects: Array.isArray(raw.favoriteSubjects)
          ? raw.favoriteSubjects.map((s) => String(s)).filter(Boolean)
          : ['Reading', 'Mathematics'],
        parentGuidanceNote:
          typeof raw.parentGuidanceNote === 'string' ? raw.parentGuidanceNote : '',
        lastTopicSummary: typeof raw.lastTopicSummary === 'string' ? raw.lastTopicSummary : '',
        starsEarned:
          typeof raw.starsEarned === 'number' && Number.isFinite(raw.starsEarned)
            ? raw.starsEarned
            : 0,
        sessionsCompleted:
          typeof raw.sessionsCompleted === 'number' && Number.isFinite(raw.sessionsCompleted)
            ? raw.sessionsCompleted
            : 0,
        earnedBadges: Array.isArray(raw.earnedBadges)
          ? raw.earnedBadges.map((b) => String(b))
          : [],
        assignedTopics: Array.isArray(raw.assignedTopics)
          ? raw.assignedTopics.map((t) => String(t)).filter(Boolean).slice(0, 5)
          : [],
        streakDays:
          typeof raw.streakDays === 'number' && Number.isFinite(raw.streakDays)
            ? raw.streakDays
            : 0,
        streakFreezeRemaining:
          typeof raw.streakFreezeRemaining === 'number' && Number.isFinite(raw.streakFreezeRemaining)
            ? raw.streakFreezeRemaining
            : 2,
        ...(typeof raw.lastPracticeDateIso === 'string' && raw.lastPracticeDateIso
          ? { lastPracticeDateIso: raw.lastPracticeDateIso }
          : {}),
        ...(typeof raw.recentFluencyWcpm === 'number' && Number.isFinite(raw.recentFluencyWcpm)
          ? { recentFluencyWcpm: raw.recentFluencyWcpm }
          : {}),
        ...(typeof raw.reminderEnabled === 'boolean'
          ? { reminderEnabled: raw.reminderEnabled }
          : {}),
        ...(typeof raw.reminderTimeHHMM === 'string' &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.reminderTimeHHMM)
          ? { reminderTimeHHMM: raw.reminderTimeHHMM }
          : {}),
        ...(Array.isArray(raw.recentFluencyHistory)
          ? {
              recentFluencyHistory: raw.recentFluencyHistory
                .filter(
                  (e): e is FluencyHistoryEntry =>
                    Boolean(e) &&
                    typeof e === 'object' &&
                    typeof (e as FluencyHistoryEntry).wcpm === 'number' &&
                    typeof (e as FluencyHistoryEntry).accuracyPct === 'number' &&
                    typeof (e as FluencyHistoryEntry).passageTitle === 'string' &&
                    typeof (e as FluencyHistoryEntry).recordedAtIso === 'string'
                )
                .slice(-12),
            }
          : {}),
        sortOrder:
          typeof raw.sortOrder === 'number' && Number.isFinite(raw.sortOrder)
            ? raw.sortOrder
            : 0,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, childrenCollectionPath);
  }

  existingChildren.sort((a, b) => a.sortOrder - b.sortOrder);
  return { family: familyData, children: existingChildren };
}

export interface CreateChildInput {
  name: string;
  age: number;
  primaryLevel: string;
  gradeLevel: string;
  learningTrack: string;
  speechMode: SpeechMode;
  readingSpeed: ReadingSpeed;
  visualSupportLevel: VisualSupportLevel;
  avatarKey: string;
  coachPersona?: CoachPersonaId;
  voiceIntonation?: VoiceIntonation;
  parentGuidanceNote: string;
  sortOrder: number;
}

export async function createChildProfile(
  uid: string,
  input: CreateChildInput
): Promise<ChildProfile> {
  const cleanName = clampStr(input.name, 50, 'Learner');
  const childId = sanitizeId(
    `learner_${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16) || 'child'}_${Date.now()}`
  );
  const path = `families/${uid}/children/${childId}`;

  const safeAge = Math.min(18, Math.max(2, Math.round(input.age || 6)));
  const safePrimary = clampStr(input.primaryLevel, 40, 'Primary 1');
  const safeGrade = clampStr(input.gradeLevel, 40, 'Grade 1');
  const derivedSubjects = getSubjectSuggestionsForChild({
    id: childId,
    primaryLevel: safePrimary,
    gradeLevel: safeGrade,
    age: safeAge,
  })
    .slice(0, 8)
    .map((s) => clampStr(s.subject, 60, 'Reading'));

  const childData: ChildProfile = {
    id: childId,
    ownerId: uid,
    name: cleanName,
    age: safeAge,
    primaryLevel: safePrimary,
    gradeLevel: safeGrade,
    learningTrack: clampStr(input.learningTrack, 80, `${safePrimary} Core Path`),
    speechMode: input.speechMode,
    pauseToleranceMs: input.speechMode === 'patient_turn' ? 5000 : 2500,
    readingSpeed: input.readingSpeed,
    visualSupportLevel: input.visualSupportLevel,
    avatarKey: clampStr(input.avatarKey, 40, 'paracleta'),
    ...(input.coachPersona ? { coachPersona: input.coachPersona } : {}),
    ...(input.voiceIntonation ? { voiceIntonation: input.voiceIntonation } : {}),
    favoriteSubjects: derivedSubjects.length > 0 ? derivedSubjects : ['Reading', 'Mathematics'],
    parentGuidanceNote: clampStr(
      input.parentGuidanceNote,
      500,
      'Encourage step-by-step reasoning, visual clarity, and effort-first confidence.'
    ),
    lastTopicSummary: `Ready to start learning at ${safePrimary} (${safeGrade}) with ${resolveCoachPersona(input.coachPersona).displayName}.`,
    starsEarned: 0,
    sessionsCompleted: 0,
    earnedBadges: [],
    sortOrder: Math.min(50, Math.max(0, Math.round(input.sortOrder))),
  };

  try {
    await setDoc(doc(db, 'families', uid, 'children', childId), {
      ownerId: childData.ownerId,
      name: childData.name,
      age: childData.age,
      primaryLevel: childData.primaryLevel,
      gradeLevel: childData.gradeLevel,
      learningTrack: childData.learningTrack,
      speechMode: childData.speechMode,
      pauseToleranceMs: childData.pauseToleranceMs,
      readingSpeed: childData.readingSpeed,
      visualSupportLevel: childData.visualSupportLevel,
      avatarKey: childData.avatarKey,
      ...(input.coachPersona ? { coachPersona: input.coachPersona } : {}),
      ...(input.voiceIntonation ? { voiceIntonation: input.voiceIntonation } : {}),
      favoriteSubjects: childData.favoriteSubjects,
      parentGuidanceNote: childData.parentGuidanceNote,
      lastTopicSummary: childData.lastTopicSummary,
      starsEarned: 0,
      sessionsCompleted: 0,
      earnedBadges: [],
      sortOrder: childData.sortOrder,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return childData;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function seedDemoChildrenForFamily(uid: string): Promise<ChildProfile[]> {
  const childrenCollectionPath = `families/${uid}/children`;
  const batch = writeBatch(db);
  const created: ChildProfile[] = [];

  for (const seed of DEMO_CHILDREN_SEED) {
    const childRef = doc(db, 'families', uid, 'children', seed.id);
    const docPayload = {
      ownerId: uid,
      name: clampStr(seed.name, 50, 'Demo Learner'),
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

  batch.update(doc(db, 'families', uid), {
    seededStarterProfiles: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    created.sort((a, b) => a.sortOrder - b.sortOrder);
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, childrenCollectionPath);
  }
}

export async function loadFamilySessions(uid: string): Promise<CoachingSession[]> {
  const path = `families/${uid}/sessions`;
  try {
    const sessionsCol = collection(db, 'families', uid, 'sessions');
    const docs = await collectFamilyDocsPaginated<DocumentReference<DocumentData>>({
      pageSize: 200,
      maxPages: 15,
      fetchPage: async (cursor, pageSize) => {
        const q = cursor
          ? query(
              sessionsCol,
              where('ownerId', '==', uid),
              startAfter(cursor as unknown as QueryDocumentSnapshot<DocumentData>),
              limit(pageSize)
            )
          : query(sessionsCol, where('ownerId', '==', uid), limit(pageSize));
        const snap = await getDocs(q);
        return {
          docs: snap.docs as unknown as Array<
            QueryDocumentSnapshot<DocumentData> & {
              ref: DocumentReference<DocumentData>;
              data: () => Record<string, unknown>;
            }
          >,
        };
      },
    });
    const list = docs.map((d) => {
      const data = d.data();
      const rawTs = data.createdAt as { toDate?: () => Date } | undefined;
      const createdAtIso = rawTs?.toDate ? rawTs.toDate().toISOString() : new Date().toISOString();
      const rawLang = data.coachingLanguage;
      const coachingLanguage: CoachingLanguage | undefined =
        rawLang === 'english' ||
        rawLang === 'french' ||
        rawLang === 'spanish' ||
        rawLang === 'yoruba' ||
        rawLang === 'igbo' ||
        rawLang === 'hausa' ||
        rawLang === 'swahili' ||
        rawLang === 'mandarin' ||
        rawLang === 'arabic'
          ? rawLang
          : undefined;
      const rawBand = data.levelBand;
      const levelBand: LevelBand | undefined =
        rawBand === 'nursery' ||
        rawBand === 'primary' ||
        rawBand === 'jss' ||
        rawBand === 'sss' ||
        rawBand === 'adaptive'
          ? rawBand
          : undefined;
      const rawMastery = data.masteryStatus;
      const masteryStatus: MasteryStatus | undefined =
        rawMastery === 'not_assessed' ||
        rawMastery === 'developing' ||
        rawMastery === 'proficient' ||
        rawMastery === 'mastered'
          ? rawMastery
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
        ...(typeof data.effortStars === 'number' ? { effortStars: data.effortStars } : {}),
        ...(typeof data.curriculumUnitId === 'string'
          ? { curriculumUnitId: data.curriculumUnitId }
          : {}),
        ...(typeof data.curriculumVersion === 'string'
          ? { curriculumVersion: data.curriculumVersion }
          : {}),
        ...(typeof data.curriculumSource === 'string'
          ? { curriculumSource: data.curriculumSource }
          : {}),
        ...(levelBand ? { levelBand } : {}),
        ...(masteryStatus ? { masteryStatus } : {}),
        ...(typeof data.masteryScore === 'number' ? { masteryScore: data.masteryScore } : {}),
        ...(typeof data.assessmentPassedCount === 'number'
          ? { assessmentPassedCount: data.assessmentPassedCount }
          : {}),
        ...(typeof data.assessmentTotalCount === 'number'
          ? { assessmentTotalCount: data.assessmentTotalCount }
          : {}),
        ...(typeof data.masteryAttestation === 'string'
          ? { masteryAttestation: data.masteryAttestation }
          : {}),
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
  curriculumLabelMode: CurriculumLabelMode,
  curriculumFramework?: CurriculumFramework,
  coachPersona?: CoachPersonaId,
  voiceIntonation?: VoiceIntonation
): Promise<void> {
  const path = `families/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      displayName: clampStr(displayName, 80, 'Family Studio'),
      curriculumLabelMode,
      updatedAt: serverTimestamp(),
    };
    if (curriculumFramework) {
      payload.curriculumFramework = curriculumFramework;
    }
    if (coachPersona) {
      payload.coachPersona = coachPersona;
    }
    if (voiceIntonation) {
      payload.voiceIntonation = voiceIntonation;
    }
    await updateDoc(doc(db, 'families', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateFamilyTeacherPrefs(
  uid: string,
  coachPersona: CoachPersonaId,
  voiceIntonation: VoiceIntonation
): Promise<void> {
  const path = `families/${uid}`;
  try {
    await updateDoc(doc(db, 'families', uid), {
      coachPersona,
      voiceIntonation,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export const CURRENT_CONSENT_VERSION = '2026-12-v1';
export const CONSENT_PURPOSE = 'ai_voice_and_tutoring';

export async function saveFamilyParentalConsent(uid: string): Promise<{
  acceptedAt: string;
  version: string;
  purpose: string;
}> {
  const path = `families/${uid}`;
  const acceptedAt = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'families', uid), {
      consentAccepted: true,
      consentAcceptedAt: acceptedAt,
      consentStatus: 'accepted',
      consentVersion: CURRENT_CONSENT_VERSION,
      consentPurpose: CONSENT_PURPOSE,
      consentWithdrawnAt: '',
      updatedAt: serverTimestamp(),
    });
    return {
      acceptedAt,
      version: CURRENT_CONSENT_VERSION,
      purpose: CONSENT_PURPOSE,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function withdrawFamilyParentalConsent(uid: string): Promise<string> {
  const path = `families/${uid}`;
  const withdrawnAt = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'families', uid), {
      consentAccepted: false,
      consentStatus: 'withdrawn',
      consentWithdrawnAt: withdrawnAt,
      updatedAt: serverTimestamp(),
    });
    return withdrawnAt;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveFamilyParentPinHash(
  uid: string,
  parentPinHash: string
): Promise<void> {
  const path = `families/${uid}`;
  try {
    await updateDoc(doc(db, 'families', uid), {
      parentPinHash: clampStr(parentPinHash, 160, ''),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function clearChildSessionHistory(
  uid: string,
  childId: string
): Promise<void> {
  const cleanChildId = sanitizeId(childId);
  const path = `families/${uid}/sessions`;
  try {
    const sessionsCol = collection(db, 'families', uid, 'sessions');
    await deleteChildSessionsPaginated<DocumentReference<DocumentData>>({
      childId: cleanChildId,
      pageSize: 200,
      batchLimit: 400,
      fetchPage: async (cursor, pageSize) => {
        const q = cursor
          ? query(
              sessionsCol,
              where('ownerId', '==', uid),
              startAfter(cursor as unknown as QueryDocumentSnapshot<DocumentData>),
              limit(pageSize)
            )
          : query(sessionsCol, where('ownerId', '==', uid), limit(pageSize));
        const snap = await getDocs(q);
        return {
          docs: snap.docs as unknown as Array<
            QueryDocumentSnapshot<DocumentData> & {
              ref: DocumentReference<DocumentData>;
              data: () => Record<string, unknown>;
            }
          >,
        };
      },
      createBatch: () => writeBatch(db),
    });

    await updateDoc(doc(db, 'families', uid, 'children', cleanChildId), {
      lastTopicSummary: 'Cleared by parent — ready for a fresh start.',
      starsEarned: 0,
      sessionsCompleted: 0,
      earnedBadges: [],
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteChildProfile(
  uid: string,
  childId: string
): Promise<void> {
  const cleanChildId = sanitizeId(childId);
  const childPath = `families/${uid}/children/${cleanChildId}`;
  try {
    const sessionsCol = collection(db, 'families', uid, 'sessions');
    await deleteChildSessionsPaginated<DocumentReference<DocumentData>>({
      childId: cleanChildId,
      pageSize: 200,
      batchLimit: 400,
      fetchPage: async (cursor, pageSize) => {
        const q = cursor
          ? query(
              sessionsCol,
              where('ownerId', '==', uid),
              startAfter(cursor as unknown as QueryDocumentSnapshot<DocumentData>),
              limit(pageSize)
            )
          : query(sessionsCol, where('ownerId', '==', uid), limit(pageSize));
        const snap = await getDocs(q);
        return {
          docs: snap.docs as unknown as Array<
            QueryDocumentSnapshot<DocumentData> & {
              ref: DocumentReference<DocumentData>;
              data: () => Record<string, unknown>;
            }
          >,
        };
      },
      createBatch: () => writeBatch(db),
    });

    await deleteDoc(doc(db, 'families', uid, 'children', cleanChildId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, childPath);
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
      ...(child.coachPersona ? { coachPersona: child.coachPersona } : {}),
      ...(child.voiceIntonation ? { voiceIntonation: child.voiceIntonation } : {}),
      favoriteSubjects: subjects,
      parentGuidanceNote: clampStr(child.parentGuidanceNote, 500, ''),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateChildTeacherPrefs(
  uid: string,
  childId: string,
  coachPersona: CoachPersonaId,
  voiceIntonation: VoiceIntonation
): Promise<void> {
  const cleanChildId = sanitizeId(childId);
  const path = `families/${uid}/children/${cleanChildId}`;
  try {
    await updateDoc(doc(db, 'families', uid, 'children', cleanChildId), {
      coachPersona,
      voiceIntonation,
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

export async function updateChildAssignedTopics(
  uid: string,
  childId: string,
  assignedTopics: string[]
): Promise<string[]> {
  const cleanChildId = sanitizeId(childId);
  const path = `families/${uid}/children/${cleanChildId}`;
  const cleanTopics = Array.from(
    new Set(
      assignedTopics
        .map((t) => clampStr(t, 140, ''))
        .filter((t) => t.length >= 3)
    )
  ).slice(0, 5);

  try {
    await updateDoc(doc(db, 'families', uid, 'children', cleanChildId), {
      assignedTopics: cleanTopics,
      updatedAt: serverTimestamp(),
    });
    return cleanTopics;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateChildReminderPrefs(
  uid: string,
  childId: string,
  pref: { enabled: boolean; timeHHMM: string }
): Promise<{ enabled: boolean; timeHHMM: string }> {
  const cleanChildId = sanitizeId(childId);
  const path = `families/${uid}/children/${cleanChildId}`;
  const cleanTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(pref.timeHHMM)
    ? pref.timeHHMM
    : '16:30';
  const cleanEnabled = Boolean(pref.enabled);

  try {
    await updateDoc(doc(db, 'families', uid, 'children', cleanChildId), {
      reminderEnabled: cleanEnabled,
      reminderTimeHHMM: cleanTime,
      updatedAt: serverTimestamp(),
    });
    return { enabled: cleanEnabled, timeHHMM: cleanTime };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateChildFluencyProgress(
  uid: string,
  childId: string,
  wcpm: number,
  earnedBadges?: string[],
  nextHistory?: FluencyHistoryEntry[]
): Promise<void> {
  const cleanChildId = sanitizeId(childId);
  const path = `families/${uid}/children/${cleanChildId}`;
  const safeWcpm = Math.min(400, Math.max(0, Math.round(wcpm)));
  const payload: Record<string, unknown> = {
    recentFluencyWcpm: safeWcpm,
    updatedAt: serverTimestamp(),
  };
  if (nextHistory) {
    payload.recentFluencyHistory = nextHistory.slice(-12).map((item) => ({
      wcpm: Math.min(400, Math.max(0, Math.round(item.wcpm))),
      accuracyPct: Math.min(100, Math.max(0, Math.round(item.accuracyPct))),
      passageTitle: clampStr(item.passageTitle, 100, 'Read-Along Passage'),
      recordedAtIso: clampStr(item.recordedAtIso, 40, new Date().toISOString()),
    }));
  }
  if (earnedBadges) {
    payload.earnedBadges = Array.from(
      new Set(earnedBadges.map((b) => clampStr(b, 40, '')).filter(Boolean))
    ).slice(0, 20);
  }
  try {
    await updateDoc(doc(db, 'families', uid, 'children', cleanChildId), payload);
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
  effortStars?: number;
  curriculumUnitId?: string;
  curriculumVersion?: string;
  curriculumSource?: string;
  levelBand?: LevelBand;
  masteryStatus?: MasteryStatus;
  masteryScore?: number;
  assessmentPassedCount?: number;
  assessmentTotalCount?: number;
  masteryAttestation?: string;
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
    effortStars,
    curriculumUnitId,
    curriculumVersion,
    curriculumSource,
    levelBand,
    masteryStatus,
    masteryScore,
    assessmentPassedCount,
    assessmentTotalCount,
    masteryAttestation,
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
  if (typeof effortStars === 'number') {
    sessionPayload.effortStars = Math.min(50, Math.max(0, Math.round(effortStars)));
  }
  if (curriculumUnitId) {
    sessionPayload.curriculumUnitId = clampStr(curriculumUnitId, 64, '');
  }
  if (curriculumVersion) {
    sessionPayload.curriculumVersion = clampStr(curriculumVersion, 32, '');
  }
  if (curriculumSource) {
    sessionPayload.curriculumSource = clampStr(curriculumSource, 140, '');
  }
  if (levelBand) {
    sessionPayload.levelBand = levelBand;
  }
  if (masteryStatus) {
    sessionPayload.masteryStatus = masteryStatus;
  }
  if (typeof masteryScore === 'number') {
    sessionPayload.masteryScore = Math.min(100, Math.max(0, Math.round(masteryScore)));
  }
  if (typeof assessmentPassedCount === 'number') {
    sessionPayload.assessmentPassedCount = Math.min(100, Math.max(0, Math.round(assessmentPassedCount)));
  }
  if (typeof assessmentTotalCount === 'number') {
    sessionPayload.assessmentTotalCount = Math.min(100, Math.max(0, Math.round(assessmentTotalCount)));
  }
  if (masteryAttestation && masteryAttestation.trim().length >= 16) {
    sessionPayload.masteryAttestation = clampStr(masteryAttestation, 160, '');
  }

  const streakUpdate = computeKindStreakUpdate(child);

  const childUpdatePayload: Record<string, unknown> = {
    lastTopicSummary: clampStr(`${topic}: ${safeSummary}`, 400, safeSummary),
    starsEarned: Math.min(100000, child.starsEarned + safeStars),
    sessionsCompleted: Math.min(100000, child.sessionsCompleted + 1),
    streakDays: Math.min(3650, streakUpdate.streakDays),
    streakFreezeRemaining: Math.min(5, streakUpdate.streakFreezeRemaining),
    lastPracticeDateIso: clampStr(streakUpdate.lastPracticeDateIso, 20, ''),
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
    ...(typeof sessionPayload.effortStars === 'number'
      ? { effortStars: sessionPayload.effortStars }
      : {}),
    ...(typeof sessionPayload.curriculumUnitId === 'string'
      ? { curriculumUnitId: sessionPayload.curriculumUnitId }
      : {}),
    ...(typeof sessionPayload.curriculumVersion === 'string'
      ? { curriculumVersion: sessionPayload.curriculumVersion }
      : {}),
    ...(typeof sessionPayload.curriculumSource === 'string'
      ? { curriculumSource: sessionPayload.curriculumSource }
      : {}),
    ...(levelBand ? { levelBand } : {}),
    ...(masteryStatus ? { masteryStatus } : {}),
    ...(typeof sessionPayload.masteryScore === 'number'
      ? { masteryScore: sessionPayload.masteryScore }
      : {}),
    ...(typeof sessionPayload.assessmentPassedCount === 'number'
      ? { assessmentPassedCount: sessionPayload.assessmentPassedCount }
      : {}),
    ...(typeof sessionPayload.assessmentTotalCount === 'number'
      ? { assessmentTotalCount: sessionPayload.assessmentTotalCount }
      : {}),
    ...(typeof sessionPayload.masteryAttestation === 'string'
      ? { masteryAttestation: sessionPayload.masteryAttestation }
      : {}),
    highlightSummary: safeSummary,
    nextStepTip: safeTip,
    createdAtIso: new Date().toISOString(),
  };
}
