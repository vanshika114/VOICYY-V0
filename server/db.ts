import fs from 'fs/promises';
import path from 'path';
import type {
  ActivityItem,
  ConditionalLogicGroup,
  DashboardThemeId,
  Form,
  FormResponse,
  FormStatus,
  FormSubmissionSettings,
  FormTheme,
  FutureAnalysisRecord,
  NotificationItem,
  NotificationPreferences,
  OutputLanguage,
  Question,
  QuestionAnswer,
  TimerSettings,
  VoiceResponse,
} from '../src/types/voicyy.js';

export const DATA_DIR = process.env.VOICYY_DATA_DIR
  ? path.resolve(process.env.VOICYY_DATA_DIR)
  : path.resolve(process.cwd(), '.voicyy-data');
export const AUDIO_DIR = path.join(DATA_DIR, 'audio');
const DB_FILE = path.join(DATA_DIR, 'database.json');

export const TEST_ACCOUNT_ID = 'usr_ananya_01';
export const TEST_ACCOUNT_EMAIL = 'ananya@voicyy.io';

export interface StoredUserRecord {
  userId: string;
  displayName: string;
  email: string;
  role: string;
  organization: string;
  avatarUrl: string;
  preferredUiLanguage: OutputLanguage;
  defaultOutputLanguage: OutputLanguage;
  dashboardTheme: DashboardThemeId;
  notificationPrefs: NotificationPreferences;
  passwordHash: string | null;
  passwordSalt: string | null;
  createdAt: string;
}

export interface StoredFormRecord {
  formId: string;
  ownerId: string;
  title: string;
  description: string;
  status: FormStatus;
  outputLanguage: OutputLanguage;
  anonymousMode?: boolean;
  maxResponses?: number | null;
  opensAt?: string | null;
  closesAt?: string | null;
  submissionSettings?: FormSubmissionSettings;
  theme: FormTheme;
  timerSettings: TimerSettings;
  publishedSlug: string;
  completionRate: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoredQuestionRecord {
  questionId: string;
  formId: string;
  type: Question['type'];
  title: string;
  description: string;
  required: boolean;
  settings: Question['settings'];
  conditionalLogic?: ConditionalLogicGroup;
  order: number;
}

export interface StoredResponseRecord {
  responseId: string;
  formId: string;
  ownerId: string;
  formTitle: string;
  respondentId: string;
  respondentEmail?: string;
  isAnonymous?: boolean;
  submittedAt: string;
  completionStatus: 'completed' | 'auto_submitted';
  completionTimeSeconds: number;
  autoSubmittedByTimer?: boolean;
  answers: Array<Omit<QuestionAnswer, 'voiceResponse'> & { voiceResponseId?: string }>;
  hasVoiceResponses: boolean;
  hasTextResponses: boolean;
}

export interface StoredVoiceResponseRecord {
  voiceResponseId: string;
  responseId: string;
  questionId: string;
  formId: string;
  ownerId: string;
  audioStoragePath: string;
  audioMimeType: string;
  duration: number;
  detectedLanguage: VoiceResponse['transcript']['originalLanguageDetected'];
  codeSwitchingDetected: boolean;
  originalTranscript: string | null;
  translatedTranscript: string | null;
  outputLanguage: OutputLanguage;
  enableTranscription: boolean;
  enableTranslatedCaptions: boolean;
  transcriptionStatus: VoiceResponse['transcript']['transcriptionStatus'];
  translationStatus: VoiceResponse['transcript']['translationStatus'];
  processingError: string | null;
  processedAt: string | null;
  createdAt: string;
}

export interface DatabaseSchema {
  users: Record<string, StoredUserRecord>;
  forms: Record<string, StoredFormRecord>;
  questions: Record<string, StoredQuestionRecord>;
  responses: Record<string, StoredResponseRecord>;
  voiceResponses: Record<string, StoredVoiceResponseRecord>;
  futureAnalysis: Record<string, FutureAnalysisRecord>;
  activities: ActivityItem[];
  notifications: NotificationItem[];
}

function createInitialDatabase(): DatabaseSchema {
  return {
    users: {
      [TEST_ACCOUNT_ID]: {
        userId: TEST_ACCOUNT_ID,
        displayName: 'VOICYY Test Account',
        email: TEST_ACCOUNT_EMAIL,
        role: 'Primary Testing Administrator',
        organization: 'VOICYY Studio',
        avatarUrl: '/src/assets/images/voicyy_admin_avatar_1795452439769.jpg',
        preferredUiLanguage: 'en',
        defaultOutputLanguage: 'en',
        dashboardTheme: 'classic',
        notificationPrefs: {
          newResponseAlert: true,
          voiceSubmissionAlert: true,
          weeklyDigest: false,
          timerExpirySummary: true,
        },
        passwordHash: null,
        passwordSalt: null,
        createdAt: '2026-11-10T09:00:00.000Z',
      },
    },
    forms: {},
    questions: {},
    responses: {},
    voiceResponses: {},
    futureAnalysis: {},
    activities: [],
    notifications: [],
  };
}

let writeQueue: Promise<unknown> = Promise.resolve();
let cachedDb: DatabaseSchema | null = null;

async function ensureDirs(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(AUDIO_DIR, { recursive: true });
}

export async function loadDb(): Promise<DatabaseSchema> {
  if (cachedDb) return cachedDb;
  await ensureDirs();
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as DatabaseSchema;
    // Ensure existing Ananya test account retains updated displayName while preserving auth identity
    if (parsed.users?.[TEST_ACCOUNT_ID]) {
      parsed.users[TEST_ACCOUNT_ID].displayName = 'VOICYY Test Account';
    } else {
      parsed.users = parsed.users || {};
      parsed.users[TEST_ACCOUNT_ID] = createInitialDatabase().users[TEST_ACCOUNT_ID];
    }
    cachedDb = {
      users: parsed.users || {},
      forms: parsed.forms || {},
      questions: parsed.questions || {},
      responses: parsed.responses || {},
      voiceResponses: parsed.voiceResponses || {},
      futureAnalysis: parsed.futureAnalysis || {},
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
    };
    return cachedDb;
  } catch {
    const initial = createInitialDatabase();
    cachedDb = initial;
    await persistDb(initial);
    return initial;
  }
}

async function persistDb(db: DatabaseSchema): Promise<void> {
  await ensureDirs();
  const tmpPath = `${DB_FILE}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  await fs.rename(tmpPath, DB_FILE);
}

export function mutateDb<T>(mutator: (db: DatabaseSchema) => T | Promise<T>): Promise<T> {
  const next = writeQueue.then(async () => {
    const db = await loadDb();
    const result = await mutator(db);
    await persistDb(db);
    return result;
  });
  writeQueue = next.catch(() => {});
  return next;
}

export function hydrateForm(db: DatabaseSchema, formRecord: StoredFormRecord): Form {
  const questions: Question[] = Object.values(db.questions)
    .filter((q) => q.formId === formRecord.formId)
    .sort((a, b) => a.order - b.order)
    .map((q) => ({
      id: q.questionId,
      formId: q.formId,
      type: q.type,
      title: q.title,
      description: q.description,
      required: q.required,
      settings: q.settings,
      conditionalLogic: q.conditionalLogic,
      order: q.order,
    }));

  const responseCount = Object.values(db.responses).filter(
    (r) => r.formId === formRecord.formId
  ).length;

  return {
    id: formRecord.formId,
    ownerId: formRecord.ownerId,
    title: formRecord.title,
    description: formRecord.description,
    status: formRecord.status,
    outputLanguage: formRecord.outputLanguage,
    anonymousMode: Boolean(formRecord.anonymousMode),
    maxResponses: formRecord.maxResponses ?? null,
    opensAt: formRecord.opensAt ?? null,
    closesAt: formRecord.closesAt ?? null,
    submissionSettings: formRecord.submissionSettings ?? {
      showProgressBar: true,
      allowBackNavigation: true,
      allowMultipleSubmissions: true,
    },
    createdAt: formRecord.createdAt,
    updatedAt: formRecord.updatedAt,
    publishedSlug: formRecord.publishedSlug,
    questions,
    timerSettings: formRecord.timerSettings,
    theme: formRecord.theme,
    responseCount,
    completionRate: formRecord.completionRate,
  };
}

export function hydrateVoiceResponse(
  db: DatabaseSchema,
  vr: StoredVoiceResponseRecord
): VoiceResponse {
  const futureAnalysis = db.futureAnalysis[`fa_${vr.voiceResponseId}`] ?? {
    analysisId: `fa_${vr.voiceResponseId}`,
    voiceResponseId: vr.voiceResponseId,
    modelVersion: null,
    emotionResults: null,
    sentimentResults: null,
    confidenceScores: null,
    analysisStatus: 'not_implemented_phase_3',
    consentGiven: false,
    analyzedAt: null,
  };

  return {
    id: vr.voiceResponseId,
    responseId: vr.responseId,
    questionId: vr.questionId,
    audioStoragePath: `/api/audio/${encodeURIComponent(vr.voiceResponseId)}`,
    audioMimeType: vr.audioMimeType,
    durationSeconds: vr.duration,
    recordedAt: vr.createdAt,
    transcript: {
      originalLanguageDetected: vr.detectedLanguage,
      codeSwitchingDetected: vr.codeSwitchingDetected,
      originalText: vr.originalTranscript,
      translatedText: vr.translatedTranscript,
      targetOutputLanguage: vr.outputLanguage,
      transcriptionStatus: vr.transcriptionStatus,
      translationStatus: vr.translationStatus,
      processingError: vr.processingError,
      processedAt: vr.processedAt,
    },
    futureAnalysis,
  };
}

export function hydrateResponse(
  db: DatabaseSchema,
  respRecord: StoredResponseRecord
): FormResponse {
  const answers: QuestionAnswer[] = respRecord.answers.map((ans) => {
    const { voiceResponseId, ...rest } = ans;
    if (voiceResponseId && db.voiceResponses[voiceResponseId]) {
      return {
        ...rest,
        voiceResponse: hydrateVoiceResponse(db, db.voiceResponses[voiceResponseId]),
      };
    }
    return rest;
  });

  const isAnonymous = Boolean(
    respRecord.isAnonymous || respRecord.respondentId === 'Anonymous Respondent'
  );

  return {
    id: respRecord.responseId,
    formId: respRecord.formId,
    ownerId: respRecord.ownerId,
    formTitle: respRecord.formTitle,
    respondentIdentifier: isAnonymous ? 'Anonymous Respondent' : respRecord.respondentId,
    respondentEmail: isAnonymous ? undefined : respRecord.respondentEmail,
    isAnonymous,
    submittedAt: respRecord.submittedAt,
    completionStatus: respRecord.completionStatus,
    completionTimeSeconds: respRecord.completionTimeSeconds,
    autoSubmittedByTimer: respRecord.autoSubmittedByTimer,
    answers,
    hasVoiceResponses: respRecord.hasVoiceResponses,
    hasTextResponses: respRecord.hasTextResponses,
  };
}
