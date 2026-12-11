import type { ServerFirebaseConfig } from '../auth';

export const CURRENT_CONSENT_VERSION = '2026-12-v1';
export const CONSENT_PURPOSE = 'ai_voice_and_tutoring';

export type ConsentStatus = 'accepted' | 'withdrawn';

export interface ConsentRecordSummary {
  status: ConsentStatus;
  version: string;
  purpose: string;
  acceptedAt?: string;
}

export interface ConsentCheckResult {
  allowed: boolean;
  statusCode?: 403 | 503;
  reason?: string;
  consent?: ConsentRecordSummary;
}

export interface FirestoreConsentDoc {
  fields?: Record<
    string,
    {
      booleanValue?: boolean;
      stringValue?: string;
    }
  >;
}

const SAFE_UID = /^[a-zA-Z0-9_-]{1,128}$/;

export function evaluateFamilyConsentDocument(
  uid: string,
  familyDoc: FirestoreConsentDoc | null
): ConsentCheckResult {
  if (!familyDoc || !familyDoc.fields) {
    return {
      allowed: false,
      statusCode: 403,
      reason: 'Family profile has not been initialized yet.',
    };
  }

  const fields = familyDoc.fields;
  const ownerId = fields.ownerId?.stringValue;
  if (ownerId && ownerId !== uid) {
    return {
      allowed: false,
      statusCode: 403,
      reason: 'Family account ownership mismatch.',
    };
  }

  const rawStatus = fields.consentStatus?.stringValue;
  const consentAccepted = fields.consentAccepted?.booleanValue === true;
  const version = fields.consentVersion?.stringValue || CURRENT_CONSENT_VERSION;
  const purpose = fields.consentPurpose?.stringValue || CONSENT_PURPOSE;
  const acceptedAt = fields.consentAcceptedAt?.stringValue;

  if (rawStatus === 'withdrawn') {
    return {
      allowed: false,
      statusCode: 403,
      reason:
        'Parental AI consent has been withdrawn. Re-accept consent in Parent Corner to resume coaching.',
    };
  }

  if (rawStatus !== undefined && rawStatus !== 'accepted') {
    return {
      allowed: false,
      statusCode: 403,
      reason: 'Parental AI consent status is invalid or inactive.',
    };
  }

  if (!consentAccepted) {
    return {
      allowed: false,
      statusCode: 403,
      reason: 'Parental AI consent must be accepted before coaching can begin.',
    };
  }

  return {
    allowed: true,
    consent: {
      status: 'accepted',
      version,
      purpose,
      ...(acceptedAt ? { acceptedAt } : {}),
    },
  };
}

export async function verifyParentConsent(params: {
  uid: string;
  idToken?: string;
  config: ServerFirebaseConfig;
  fetchImpl?: typeof fetch;
}): Promise<ConsentCheckResult> {
  const { uid, idToken, config, fetchImpl = fetch } = params;

  if (!SAFE_UID.test(uid)) {
    return {
      allowed: false,
      statusCode: 403,
      reason: 'Invalid family account identifier.',
    };
  }

  const token = (idToken ?? '').trim();
  if (!token) {
    return {
      allowed: false,
      statusCode: 403,
      reason: 'Missing parent authorization token for consent verification.',
    };
  }

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    config.projectId
  )}/databases/${encodeURIComponent(config.databaseId)}/documents/families/${encodeURIComponent(
    uid
  )}`;

  try {
    const res = await fetchImpl(url, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5000),
    });

    if (res.status === 404) {
      return {
        allowed: false,
        statusCode: 403,
        reason: 'Family profile has not been initialized yet.',
      };
    }
    if (res.status === 401 || res.status === 403) {
      return {
        allowed: false,
        statusCode: 403,
        reason: 'Parent family authorization failed.',
      };
    }
    if (!res.ok) {
      return {
        allowed: false,
        statusCode: 503,
        reason: 'Unable to verify parental consent with Firestore right now.',
      };
    }

    const doc = (await res.json()) as FirestoreConsentDoc;
    return evaluateFamilyConsentDocument(uid, doc);
  } catch (err) {
    console.error('Consent verification error:', err);
    return {
      allowed: false,
      statusCode: 503,
      reason: 'Unable to verify parental consent right now.',
    };
  }
}
