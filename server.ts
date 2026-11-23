import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  AUDIO_DIR,
  DatabaseSchema,
  hydrateForm,
  hydrateResponse,
  loadDb,
  mutateDb,
  StoredFormRecord,
  StoredQuestionRecord,
  StoredResponseRecord,
  StoredVoiceResponseRecord,
} from './server/db.js';
import {
  AuthenticatedRequest,
  authenticateUser,
  claimTestAccountPasscode,
  getAuthStatus,
  registerAdminUser,
  requireAuth,
  revokeToken,
  toPublicUser,
} from './server/auth.js';
import { processVoiceResponse } from './server/speechPipeline.js';
import {
  computeAnalytics,
  DEFAULT_SUBMISSION_SETTINGS,
  EvaluableAnswerInput,
  FORM_THEME_PRESETS,
  getVisibleQuestions,
  slugify,
} from './src/utils/formHelpers.js';
import type {
  Form,
  FormResponse,
  FormStatus,
  FormSubmissionSettings,
  OutputLanguage,
  Question,
  TimerSettings,
} from './src/types/voicyy.js';

const PORT = Number(process.env.PORT || 3000);
const MAX_AUDIO_BYTES = 18 * 1024 * 1024; // 18MB audio cap

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

function isValidId(id: string): boolean {
  return typeof id === 'string' && id.length > 0 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function getExtForMime(mime: string): string {
  const base = mime.split(';')[0]?.trim().toLowerCase();
  if (base === 'audio/mp4') return 'm4a';
  if (base === 'audio/ogg') return 'ogg';
  if (base === 'audio/mpeg' || base === 'audio/mp3') return 'mp3';
  if (base === 'audio/wav') return 'wav';
  return 'webm';
}

function decodeAudioDataUrl(dataUrl: string): { buffer: Buffer; mimeType: string } {
  const match = dataUrl.match(/^data:(audio\/[a-z0-9.+-]+(?:;[^;,]+)*);base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    throw new Error('Invalid audio data payload.');
  }
  const mimeType = match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0) {
    throw new Error('Audio recording is empty.');
  }
  if (buffer.length > MAX_AUDIO_BYTES) {
    throw new Error('Audio recording exceeds 18MB limit.');
  }
  return { buffer, mimeType };
}

function sanitizeNullableDateString(val: unknown): string | null {
  if (typeof val !== 'string' || !val.trim()) return null;
  const parsed = Date.parse(val);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString();
}

function sanitizeMaxResponses(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.min(1_000_000, Math.floor(n));
}

function sanitizeSubmissionSettings(val: unknown): FormSubmissionSettings {
  if (!val || typeof val !== 'object') return { ...DEFAULT_SUBMISSION_SETTINGS };
  const obj = val as Partial<FormSubmissionSettings>;
  return {
    showProgressBar: obj.showProgressBar !== false,
    allowBackNavigation: obj.allowBackNavigation !== false,
    allowMultipleSubmissions: obj.allowMultipleSubmissions !== false,
  };
}

function checkPublicFormAvailability(
  db: DatabaseSchema,
  formRecord: StoredFormRecord
): { ok: true } | { ok: false; status: number; error: string } {
  if (formRecord.status !== 'published') {
    return {
      ok: false,
      status: 410,
      error: `This form is currently ${formRecord.status} and is not accepting responses.`,
    };
  }

  const now = Date.now();
  if (formRecord.opensAt) {
    const opensMs = Date.parse(formRecord.opensAt);
    if (!Number.isNaN(opensMs) && now < opensMs) {
      return {
        ok: false,
        status: 410,
        error: `This form is scheduled to open on ${new Date(opensMs).toLocaleString()}.`,
      };
    }
  }
  if (formRecord.closesAt) {
    const closesMs = Date.parse(formRecord.closesAt);
    if (!Number.isNaN(closesMs) && now > closesMs) {
      return {
        ok: false,
        status: 410,
        error: `This form closed on ${new Date(closesMs).toLocaleString()} and is no longer accepting responses.`,
      };
    }
  }
  if (typeof formRecord.maxResponses === 'number' && formRecord.maxResponses > 0) {
    const currentCount = Object.values(db.responses).filter(
      (r) => r.formId === formRecord.formId
    ).length;
    if (currentCount >= formRecord.maxResponses) {
      return {
        ok: false,
        status: 410,
        error: 'This form has reached its maximum response limit.',
      };
    }
  }

  return { ok: true };
}

function appendOwnerActivity(
  db: DatabaseSchema,
  params: {
    ownerId: string;
    type: 'response_received' | 'voice_recorded' | 'form_published' | 'form_created' | 'theme_updated';
    title: string;
    detail: string;
    targetFormId?: string;
    targetResponseId?: string;
  }
) {
  db.activities.unshift({
    id: genId('act'),
    ownerId: params.ownerId,
    type: params.type,
    title: params.title,
    detail: params.detail,
    timestamp: new Date().toISOString(),
    targetFormId: params.targetFormId,
    targetResponseId: params.targetResponseId,
  });
  db.activities = db.activities.slice(0, 100);
}

function appendOwnerNotification(
  db: DatabaseSchema,
  params: {
    ownerId: string;
    title: string;
    message: string;
    targetRoute?: 'forms' | 'responses' | 'analytics';
  }
) {
  db.notifications.unshift({
    id: genId('notif'),
    ownerId: params.ownerId,
    title: params.title,
    message: params.message,
    timestamp: new Date().toISOString(),
    read: false,
    targetRoute: params.targetRoute,
  });
  db.notifications = db.notifications.slice(0, 100);
}

function csvEscape(val: unknown): string {
  const str = val === null || val === undefined ? '' : String(val);
  const needsQuote = /[",\n\r]/.test(str);
  const safe = str.replace(/"/g, '""');
  return needsQuote ? `"${safe}"` : safe;
}

function buildResponsesCsv(responses: FormResponse[]): string {
  const headers = [
    'Response ID',
    'Form Title',
    'Identity Mode',
    'Respondent',
    'Respondent Email',
    'Submitted At',
    'Completion Status',
    'Completion Seconds',
    'Question',
    'Question Type',
    'Written / Selected Answer',
    'Audio Duration (s)',
    'Detected Language',
    'Original Transcript',
    'Translated Transcript',
    'Target Output Language',
    'Transcription Status',
    'Translation Status',
  ];

  const rows: string[] = [headers.map(csvEscape).join(',')];

  for (const r of responses) {
    const identityLabel = r.isAnonymous ? 'Anonymous' : 'Identified';
    const respondentName = r.isAnonymous ? 'Anonymous Respondent' : r.respondentIdentifier;
    const respondentEmail = r.isAnonymous ? '' : r.respondentEmail || '';

    if (r.answers.length === 0) {
      rows.push(
        [
          r.id,
          r.formTitle,
          identityLabel,
          respondentName,
          respondentEmail,
          r.submittedAt,
          r.completionStatus,
          r.completionTimeSeconds,
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
        ]
          .map(csvEscape)
          .join(',')
      );
      continue;
    }

    for (const a of r.answers) {
      const answerSummary =
        a.textValue ||
        (a.selectedChoices?.length ? a.selectedChoices.join('; ') : undefined) ||
        (typeof a.numericValue === 'number' ? String(a.numericValue) : undefined) ||
        a.dateValue ||
        '';

      rows.push(
        [
          r.id,
          r.formTitle,
          identityLabel,
          respondentName,
          respondentEmail,
          r.submittedAt,
          r.completionStatus,
          r.completionTimeSeconds,
          a.questionTitle,
          a.questionType,
          answerSummary,
          a.voiceResponse ? a.voiceResponse.durationSeconds : '',
          a.voiceResponse ? a.voiceResponse.transcript.originalLanguageDetected : '',
          a.voiceResponse ? a.voiceResponse.transcript.originalText || '' : '',
          a.voiceResponse ? a.voiceResponse.transcript.translatedText || '' : '',
          a.voiceResponse ? a.voiceResponse.transcript.targetOutputLanguage : '',
          a.voiceResponse ? a.voiceResponse.transcript.transcriptionStatus : '',
          a.voiceResponse ? a.voiceResponse.transcript.translationStatus : '',
        ]
          .map(csvEscape)
          .join(',')
      );
    }
  }

  return rows.join('\n');
}

async function startServer() {
  await loadDb();
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // =========================================================================
  // AUTHENTICATION ROUTES
  // =========================================================================
  app.get('/api/auth/status', async (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      const status = await getAuthStatus();
      res.json(status);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Status check failed' });
    }
  });

  app.post('/api/auth/claim-admin', async (req, res) => {
    try {
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
      const result = await claimTestAccountPasscode(passcode);
      res.status(201).json(result);
    } catch (err) {
      const statusCode =
        err && typeof err === 'object' && 'statusCode' in err && typeof err.statusCode === 'number'
          ? err.statusCode
          : 400;
      res.status(statusCode).json({ error: err instanceof Error ? err.message : 'Claim failed' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const result = await authenticateUser(email, password);
      if (!result) {
        res.status(401).json({ error: 'Invalid email or passcode' });
        return;
      }
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Login failed' });
    }
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName : '';
      const organization =
        typeof req.body?.organization === 'string' ? req.body.organization : undefined;
      const result = await registerAdminUser({ email, password, displayName, organization });
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Registration failed' });
    }
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.tokenId) revokeToken(req.tokenId);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: toPublicUser(req.user!) });
  });

  app.patch('/api/user', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.userId;
      const body = req.body ?? {};
      const updated = await mutateDb((db) => {
        const u = db.users[userId];
        if (!u) throw new Error('User not found');
        if (typeof body.displayName === 'string' && body.displayName.trim()) {
          u.displayName = body.displayName.trim().slice(0, 80);
        }
        if (typeof body.role === 'string' && body.role.trim()) {
          u.role = body.role.trim().slice(0, 80);
        }
        if (typeof body.organization === 'string' && body.organization.trim()) {
          u.organization = body.organization.trim().slice(0, 80);
        }
        if (body.preferredUiLanguage === 'en' || body.preferredUiLanguage === 'hi') {
          u.preferredUiLanguage = body.preferredUiLanguage;
        }
        if (body.defaultOutputLanguage === 'en' || body.defaultOutputLanguage === 'hi') {
          u.defaultOutputLanguage = body.defaultOutputLanguage;
        }
        if (
          body.dashboardTheme === 'classic' ||
          body.dashboardTheme === 'soft' ||
          body.dashboardTheme === 'midnight' ||
          body.dashboardTheme === 'playful'
        ) {
          u.dashboardTheme = body.dashboardTheme;
        }
        if (body.notificationPrefs && typeof body.notificationPrefs === 'object') {
          u.notificationPrefs = {
            newResponseAlert: Boolean(body.notificationPrefs.newResponseAlert),
            voiceSubmissionAlert: Boolean(body.notificationPrefs.voiceSubmissionAlert),
            weeklyDigest: Boolean(body.notificationPrefs.weeklyDigest),
            timerExpirySummary: Boolean(body.notificationPrefs.timerExpirySummary),
          };
        }
        return toPublicUser(u);
      });
      res.json({ user: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Update failed' });
    }
  });

  // =========================================================================
  // PROTECTED FORM CRUD ROUTES (Account-isolated by ownerId)
  // =========================================================================
  app.get('/api/forms', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = await loadDb();
    const ownerId = req.user!.userId;
    const forms = Object.values(db.forms)
      .filter((f) => f.ownerId === ownerId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .map((f) => hydrateForm(db, f));
    res.json({ forms });
  });

  app.post('/api/forms', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const ownerId = req.user!.userId;
      const body = req.body as Partial<Form>;
      const now = new Date().toISOString();
      const formId = genId('frm');
      const title =
        typeof body.title === 'string' && body.title.trim()
          ? body.title.trim().slice(0, 160)
          : 'Untitled Feedback Survey';
      const defaultOut: OutputLanguage =
        body.outputLanguage === 'hi' || req.user!.defaultOutputLanguage === 'hi' ? 'hi' : 'en';

      const createdForm = await mutateDb((db) => {
        const slug = `${slugify(title)}-${formId.slice(-5)}`;
        const formRecord: StoredFormRecord = {
          formId,
          ownerId,
          title,
          description:
            typeof body.description === 'string'
              ? body.description.slice(0, 1500)
              : 'Collect spoken and written feedback across English and Hindi.',
          status: 'draft',
          outputLanguage: defaultOut,
          anonymousMode: Boolean(body.anonymousMode),
          maxResponses: sanitizeMaxResponses(body.maxResponses),
          opensAt: sanitizeNullableDateString(body.opensAt),
          closesAt: sanitizeNullableDateString(body.closesAt),
          submissionSettings: sanitizeSubmissionSettings(body.submissionSettings),
          theme: body.theme || { ...FORM_THEME_PRESETS.classic },
          timerSettings: body.timerSettings || {
            mode: 'none',
            entireFormDurationSeconds: 600,
            defaultQuestionDurationSeconds: 90,
            warningThresholdSeconds: 15,
            autoSubmitOnExpiry: false,
          },
          publishedSlug: slug,
          completionRate: 0,
          createdAt: now,
          updatedAt: now,
        };
        db.forms[formId] = formRecord;

        const incomingQuestions: Question[] = Array.isArray(body.questions) ? body.questions : [];
        incomingQuestions.forEach((q, idx) => {
          const qId = isValidId(q.id) ? q.id : genId('q');
          const qRecord: StoredQuestionRecord = {
            questionId: qId,
            formId,
            type: q.type,
            title: String(q.title || 'Untitled Question').slice(0, 300),
            description: String(q.description || '').slice(0, 1000),
            required: Boolean(q.required),
            settings: q.settings || {},
            conditionalLogic: q.conditionalLogic,
            order: idx,
          };
          db.questions[qId] = qRecord;
        });

        appendOwnerActivity(db, {
          ownerId,
          type: 'form_created',
          title: 'New form created',
          detail: `${formRecord.title} created as a draft`,
          targetFormId: formId,
        });

        return hydrateForm(db, formRecord);
      });

      res.status(201).json({ form: createdForm });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create form' });
    }
  });

  app.put('/api/forms/:formId', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { formId } = req.params;
      if (!isValidId(formId)) {
        res.status(400).json({ error: 'Invalid form ID' });
        return;
      }
      const ownerId = req.user!.userId;
      const body = req.body as Partial<Form>;

      const updatedForm = await mutateDb((db) => {
        const existing = db.forms[formId];
        if (!existing) throw new Error('NOT_FOUND');
        if (existing.ownerId !== ownerId) throw new Error('FORBIDDEN');

        if (typeof body.title === 'string') {
          existing.title = body.title.slice(0, 160);
        }
        if (typeof body.description === 'string') {
          existing.description = body.description.slice(0, 1500);
        }
        if (body.outputLanguage === 'en' || body.outputLanguage === 'hi') {
          existing.outputLanguage = body.outputLanguage;
        }
        if (typeof body.anonymousMode === 'boolean') {
          existing.anonymousMode = body.anonymousMode;
        }
        if ('maxResponses' in body) {
          existing.maxResponses = sanitizeMaxResponses(body.maxResponses);
        }
        if ('opensAt' in body) {
          existing.opensAt = sanitizeNullableDateString(body.opensAt);
        }
        if ('closesAt' in body) {
          existing.closesAt = sanitizeNullableDateString(body.closesAt);
        }
        if (body.submissionSettings && typeof body.submissionSettings === 'object') {
          existing.submissionSettings = sanitizeSubmissionSettings(body.submissionSettings);
        }
        if (body.theme && typeof body.theme === 'object') {
          existing.theme = body.theme;
        }
        if (body.timerSettings && typeof body.timerSettings === 'object') {
          existing.timerSettings = body.timerSettings as TimerSettings;
        }
        if (
          body.status === 'draft' ||
          body.status === 'published' ||
          body.status === 'closed'
        ) {
          existing.status = body.status;
        }
        existing.updatedAt = new Date().toISOString();

        // Sync QUESTIONS collection for this form
        if (Array.isArray(body.questions)) {
          for (const [qid, qrec] of Object.entries(db.questions)) {
            if (qrec.formId === formId) {
              delete db.questions[qid];
            }
          }
          body.questions.forEach((q, idx) => {
            const qId = isValidId(q.id) ? q.id : genId('q');
            db.questions[qId] = {
              questionId: qId,
              formId,
              type: q.type,
              title: String(q.title || '').slice(0, 300),
              description: String(q.description || '').slice(0, 1000),
              required: Boolean(q.required),
              settings: q.settings || {},
              conditionalLogic: q.conditionalLogic,
              order: idx,
            };
          });
        }

        return hydrateForm(db, existing);
      });

      res.json({ form: updatedForm });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Update failed';
      if (msg === 'NOT_FOUND') res.status(404).json({ error: 'Form not found' });
      else if (msg === 'FORBIDDEN') res.status(403).json({ error: 'Access denied' });
      else res.status(400).json({ error: msg });
    }
  });

  app.post('/api/forms/:formId/publish', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { formId } = req.params;
      if (!isValidId(formId)) {
        res.status(400).json({ error: 'Invalid form ID' });
        return;
      }
      const ownerId = req.user!.userId;

      const published = await mutateDb((db) => {
        const existing = db.forms[formId];
        if (!existing) throw new Error('NOT_FOUND');
        if (existing.ownerId !== ownerId) throw new Error('FORBIDDEN');

        existing.status = 'published';
        existing.publishedSlug =
          existing.publishedSlug || `${slugify(existing.title)}-${formId.slice(-5)}`;
        existing.updatedAt = new Date().toISOString();

        appendOwnerActivity(db, {
          ownerId,
          type: 'form_published',
          title: 'Form published',
          detail: `${existing.title} is live for respondents`,
          targetFormId: formId,
        });

        return hydrateForm(db, existing);
      });

      res.json({ form: published });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Publish failed';
      if (msg === 'NOT_FOUND') res.status(404).json({ error: 'Form not found' });
      else if (msg === 'FORBIDDEN') res.status(403).json({ error: 'Access denied' });
      else res.status(400).json({ error: msg });
    }
  });

  app.patch('/api/forms/:formId/status', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { formId } = req.params;
      const status = req.body?.status as FormStatus;
      if (!isValidId(formId) || !['draft', 'published', 'closed'].includes(status)) {
        res.status(400).json({ error: 'Invalid form ID or status' });
        return;
      }
      const ownerId = req.user!.userId;
      const updated = await mutateDb((db) => {
        const existing = db.forms[formId];
        if (!existing) throw new Error('NOT_FOUND');
        if (existing.ownerId !== ownerId) throw new Error('FORBIDDEN');
        existing.status = status;
        existing.updatedAt = new Date().toISOString();
        return hydrateForm(db, existing);
      });
      res.json({ form: updated });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Status update failed';
      if (msg === 'NOT_FOUND') res.status(404).json({ error: 'Form not found' });
      else if (msg === 'FORBIDDEN') res.status(403).json({ error: 'Access denied' });
      else res.status(400).json({ error: msg });
    }
  });

  app.post('/api/forms/:formId/duplicate', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { formId } = req.params;
      if (!isValidId(formId)) {
        res.status(400).json({ error: 'Invalid form ID' });
        return;
      }
      const ownerId = req.user!.userId;
      const duplicated = await mutateDb((db) => {
        const source = db.forms[formId];
        if (!source) throw new Error('NOT_FOUND');
        if (source.ownerId !== ownerId) throw new Error('FORBIDDEN');

        const newId = genId('frm');
        const now = new Date().toISOString();
        const copyForm: StoredFormRecord = {
          ...JSON.parse(JSON.stringify(source)),
          formId: newId,
          title: `${source.title} (Copy)`,
          status: 'draft',
          publishedSlug: `${slugify(source.title)}-copy-${newId.slice(-5)}`,
          completionRate: 0,
          createdAt: now,
          updatedAt: now,
        };
        db.forms[newId] = copyForm;

        const sourceQuestions = Object.values(db.questions)
          .filter((q) => q.formId === formId)
          .sort((a, b) => a.order - b.order);

        // Remap question IDs so conditional logic rules stay wired inside the duplicate!
        const idMap: Record<string, string> = {};
        const newIds = sourceQuestions.map((q) => {
          const nextId = genId('q');
          idMap[q.questionId] = nextId;
          return nextId;
        });

        sourceQuestions.forEach((q, idx) => {
          const newQId = newIds[idx];
          const cloned: StoredQuestionRecord = {
            ...JSON.parse(JSON.stringify(q)),
            questionId: newQId,
            formId: newId,
            order: idx,
          };
          if (cloned.conditionalLogic?.rules) {
            cloned.conditionalLogic.rules = cloned.conditionalLogic.rules.map((r) => ({
              ...r,
              sourceQuestionId: idMap[r.sourceQuestionId] || r.sourceQuestionId,
            }));
          }
          db.questions[newQId] = cloned;
        });

        return hydrateForm(db, copyForm);
      });
      res.status(201).json({ form: duplicated });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Duplicate failed';
      if (msg === 'NOT_FOUND') res.status(404).json({ error: 'Form not found' });
      else if (msg === 'FORBIDDEN') res.status(403).json({ error: 'Access denied' });
      else res.status(400).json({ error: msg });
    }
  });

  app.delete('/api/forms/:formId', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { formId } = req.params;
      if (!isValidId(formId)) {
        res.status(400).json({ error: 'Invalid form ID' });
        return;
      }
      const ownerId = req.user!.userId;
      const audioPathsToRemove: string[] = [];

      await mutateDb((db) => {
        const existing = db.forms[formId];
        if (!existing) throw new Error('NOT_FOUND');
        if (existing.ownerId !== ownerId) throw new Error('FORBIDDEN');

        delete db.forms[formId];
        for (const [qid, q] of Object.entries(db.questions)) {
          if (q.formId === formId) delete db.questions[qid];
        }
        for (const [rid, r] of Object.entries(db.responses)) {
          if (r.formId === formId) delete db.responses[rid];
        }
        for (const [vid, vr] of Object.entries(db.voiceResponses)) {
          if (vr.formId === formId) {
            audioPathsToRemove.push(vr.audioStoragePath);
            delete db.voiceResponses[vid];
            delete db.futureAnalysis[`fa_${vid}`];
          }
        }
      });

      for (const fileName of audioPathsToRemove) {
        const safePath = path.resolve(AUDIO_DIR, path.basename(fileName));
        if (safePath.startsWith(AUDIO_DIR + path.sep)) {
          await fs.unlink(safePath).catch(() => {});
        }
      }

      res.json({ ok: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      if (msg === 'NOT_FOUND') res.status(404).json({ error: 'Form not found' });
      else if (msg === 'FORBIDDEN') res.status(403).json({ error: 'Access denied' });
      else res.status(400).json({ error: msg });
    }
  });

  // =========================================================================
  // PROTECTED RESPONSES, EXPORT, AUDIO PLAYBACK & ANALYTICS ROUTES
  // =========================================================================
  app.get('/api/responses', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = await loadDb();
    const ownerId = req.user!.userId;
    const formIdFilter = typeof req.query.formId === 'string' ? req.query.formId : null;

    const responses = Object.values(db.responses)
      .filter((r) => r.ownerId === ownerId && (!formIdFilter || r.formId === formIdFilter))
      .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
      .map((r) => hydrateResponse(db, r));

    res.json({ responses });
  });

  app.get('/api/responses/export', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = await loadDb();
    const ownerId = req.user!.userId;
    const formIdFilter =
      typeof req.query.formId === 'string' && req.query.formId !== 'all' ? req.query.formId : null;
    const format = req.query.format === 'csv' ? 'csv' : 'json';

    const responses = Object.values(db.responses)
      .filter((r) => r.ownerId === ownerId && (!formIdFilter || r.formId === formIdFilter))
      .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
      .map((r) => hydrateResponse(db, r));

    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="voicyy-responses-${new Date().toISOString().slice(0, 10)}.csv"`
      );
      res.send(buildResponsesCsv(responses));
      return;
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="voicyy-responses-${new Date().toISOString().slice(0, 10)}.json"`
    );
    res.json({
      exportedAt: new Date().toISOString(),
      count: responses.length,
      responses,
    });
  });

  app.get('/api/responses/:responseId', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { responseId } = req.params;
    if (!isValidId(responseId)) {
      res.status(400).json({ error: 'Invalid response ID' });
      return;
    }
    const db = await loadDb();
    const record = db.responses[responseId];
    if (!record) {
      res.status(404).json({ error: 'Response not found' });
      return;
    }
    if (record.ownerId !== req.user!.userId) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }
    res.json({ response: hydrateResponse(db, record) });
  });

  app.delete('/api/responses/:responseId', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { responseId } = req.params;
      if (!isValidId(responseId)) {
        res.status(400).json({ error: 'Invalid response ID' });
        return;
      }
      const ownerId = req.user!.userId;
      const audioPathsToRemove: string[] = [];

      await mutateDb((db) => {
        const record = db.responses[responseId];
        if (!record) throw new Error('NOT_FOUND');
        if (record.ownerId !== ownerId) throw new Error('FORBIDDEN');

        delete db.responses[responseId];
        for (const [vid, vr] of Object.entries(db.voiceResponses)) {
          if (vr.responseId === responseId) {
            audioPathsToRemove.push(vr.audioStoragePath);
            delete db.voiceResponses[vid];
            delete db.futureAnalysis[`fa_${vid}`];
          }
        }
      });

      for (const fileName of audioPathsToRemove) {
        const safePath = path.resolve(AUDIO_DIR, path.basename(fileName));
        if (safePath.startsWith(AUDIO_DIR + path.sep)) {
          await fs.unlink(safePath).catch(() => {});
        }
      }
      res.json({ ok: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      if (msg === 'NOT_FOUND') res.status(404).json({ error: 'Response not found' });
      else if (msg === 'FORBIDDEN') res.status(403).json({ error: 'Access denied' });
      else res.status(400).json({ error: msg });
    }
  });

  app.post(
    '/api/voice-responses/:voiceResponseId/retry',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      const { voiceResponseId } = req.params;
      if (!isValidId(voiceResponseId)) {
        res.status(400).json({ error: 'Invalid voice response ID' });
        return;
      }
      const requestedMode = req.body?.mode === 'full' ? 'full' : 'translation_only';
      const requestedLang = req.body?.outputLanguage;

      const db = await loadDb();
      const vr = db.voiceResponses[voiceResponseId];
      if (!vr) {
        res.status(404).json({ error: 'Voice response not found' });
        return;
      }
      if (vr.ownerId !== req.user!.userId) {
        res.status(403).json({ error: 'Access denied' });
        return;
      }

      const hasCompletedTranscript =
        vr.transcriptionStatus === 'Completed' &&
        typeof vr.originalTranscript === 'string' &&
        vr.originalTranscript.trim().length > 0;

      const translationOnly = requestedMode === 'translation_only' && hasCompletedTranscript;

      await mutateDb((draft) => {
        const target = draft.voiceResponses[voiceResponseId];
        if (!target) return;
        if (requestedLang === 'en' || requestedLang === 'hi') {
          target.outputLanguage = requestedLang;
        }
        if (!translationOnly) {
          target.transcriptionStatus = 'Pending';
        }
        target.translationStatus = target.enableTranslatedCaptions ? 'Pending' : 'Disabled';
        target.processingError = null;
      });

      void processVoiceResponse(voiceResponseId, {
        translationOnly,
        forceRetranscribe: requestedMode === 'full',
      });
      res.json({
        ok: true,
        status: 'Processing',
        mode: translationOnly ? 'translation_only' : 'full',
      });
    }
  );

  app.get('/api/audio/:voiceResponseId', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { voiceResponseId } = req.params;
    if (!isValidId(voiceResponseId)) {
      res.status(400).json({ error: 'Invalid voice response ID' });
      return;
    }
    const db = await loadDb();
    const vr = db.voiceResponses[voiceResponseId];
    if (!vr) {
      res.status(404).json({ error: 'Audio recording not found' });
      return;
    }
    if (vr.ownerId !== req.user!.userId) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    const safePath = path.resolve(AUDIO_DIR, path.basename(vr.audioStoragePath));
    if (!safePath.startsWith(AUDIO_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid storage path' });
      return;
    }

    try {
      const stat = await fs.stat(safePath);
      const buffer = await fs.readFile(safePath);
      res.setHeader('Content-Type', vr.audioMimeType.split(';')[0] || 'audio/webm');
      res.setHeader('Content-Length', stat.size);
      res.setHeader('Cache-Control', 'private, no-store');
      res.send(buffer);
    } catch {
      res.status(404).json({ error: 'Audio file missing from storage' });
    }
  });

  app.get('/api/analytics', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = await loadDb();
    const ownerId = req.user!.userId;
    const forms = Object.values(db.forms)
      .filter((f) => f.ownerId === ownerId)
      .map((f) => hydrateForm(db, f));
    const responses = Object.values(db.responses)
      .filter((r) => r.ownerId === ownerId)
      .map((r) => hydrateResponse(db, r));
    res.json({ analytics: computeAnalytics(forms, responses) });
  });

  app.get('/api/activities', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = await loadDb();
    const ownerId = req.user!.userId;
    const activities = db.activities.filter((a) => a.ownerId === ownerId).slice(0, 25);
    res.json({ activities });
  });

  app.get('/api/notifications', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = await loadDb();
    const ownerId = req.user!.userId;
    const notifications = db.notifications.filter((n) => n.ownerId === ownerId).slice(0, 25);
    res.json({ notifications });
  });

  app.post('/api/notifications/read-all', requireAuth, async (req: AuthenticatedRequest, res) => {
    const ownerId = req.user!.userId;
    await mutateDb((db) => {
      db.notifications.forEach((n) => {
        if (n.ownerId === ownerId) n.read = true;
      });
    });
    res.json({ ok: true });
  });

  app.post('/api/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res) => {
    const ownerId = req.user!.userId;
    const { id } = req.params;
    await mutateDb((db) => {
      const target = db.notifications.find((n) => n.id === id && n.ownerId === ownerId);
      if (target) target.read = true;
    });
    res.json({ ok: true });
  });

  app.get('/api/workspace/export', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = await loadDb();
    const ownerId = req.user!.userId;
    const forms = Object.values(db.forms)
      .filter((f) => f.ownerId === ownerId)
      .map((f) => hydrateForm(db, f));
    const responses = Object.values(db.responses)
      .filter((r) => r.ownerId === ownerId)
      .map((r) => hydrateResponse(db, r));
    res.json({
      exportedAt: new Date().toISOString(),
      platform: 'VOICYY',
      user: toPublicUser(req.user!),
      forms,
      responses,
    });
  });

  // =========================================================================
  // PUBLIC RESPONDENT ENDPOINTS (Published forms only; zero private admin leak)
  // =========================================================================
  app.get('/api/public/forms/:slug', async (req, res) => {
    const slug = decodeURIComponent(req.params.slug || '').trim();
    const db = await loadDb();
    const formRecord = Object.values(db.forms).find(
      (f) => f.publishedSlug === slug || f.formId === slug
    );

    if (!formRecord) {
      res.status(404).json({ error: 'Form not found' });
      return;
    }

    const avail = checkPublicFormAvailability(db, formRecord);
    if (!avail.ok) {
      res.status(avail.status).json({
        error: avail.error,
        status: formRecord.status,
        title: formRecord.title,
      });
      return;
    }

    const hydrated = hydrateForm(db, formRecord);
    // Strip ownerId & internal counts from public respondent payload
    res.json({
      form: {
        id: hydrated.id,
        title: hydrated.title,
        description: hydrated.description,
        status: hydrated.status,
        outputLanguage: hydrated.outputLanguage,
        anonymousMode: hydrated.anonymousMode,
        maxResponses: hydrated.maxResponses,
        opensAt: hydrated.opensAt,
        closesAt: hydrated.closesAt,
        submissionSettings: hydrated.submissionSettings,
        publishedSlug: hydrated.publishedSlug,
        questions: hydrated.questions,
        timerSettings: hydrated.timerSettings,
        theme: hydrated.theme,
      },
    });
  });

  app.post('/api/public/forms/:slug/submit', async (req, res) => {
    try {
      const slug = decodeURIComponent(req.params.slug || '').trim();
      const dbSnapshot = await loadDb();
      const formRecord = Object.values(dbSnapshot.forms).find(
        (f) => f.publishedSlug === slug || f.formId === slug
      );

      if (!formRecord) {
        res.status(404).json({ error: 'Form not found' });
        return;
      }
      const avail = checkPublicFormAvailability(dbSnapshot, formRecord);
      if (!avail.ok) {
        res.status(avail.status).json({ error: avail.error });
        return;
      }

      const hydratedForm = hydrateForm(dbSnapshot, formRecord);
      const body = req.body ?? {};
      const isAnonymous = Boolean(hydratedForm.anonymousMode);

      // Anonymous Feedback guarantee: ignore any provided identifier/email/IP/headers when anonymousMode is enabled
      const respondentIdentifier = isAnonymous
        ? 'Anonymous Respondent'
        : typeof body.respondentIdentifier === 'string' && body.respondentIdentifier.trim()
        ? body.respondentIdentifier.trim().slice(0, 120)
        : 'Anonymous Respondent';

      const respondentEmail = isAnonymous
        ? undefined
        : typeof body.respondentEmail === 'string' && body.respondentEmail.trim()
        ? body.respondentEmail.trim().slice(0, 160)
        : undefined;

      const completionTimeSeconds = Math.max(1, Number(body.completionTimeSeconds) || 1);
      const autoSubmittedByTimer = Boolean(body.autoSubmittedByTimer);

      const submittedAnswers: Array<{
        questionId: string;
        textValue?: string;
        selectedChoices?: string[];
        numericValue?: number;
        dateValue?: string;
        timeSpentSeconds?: number;
        audioDataUrl?: string;
        durationSeconds?: number;
        phase3ConsentGiven?: boolean;
      }> = Array.isArray(body.answers) ? body.answers : [];

      // Evaluate conditional visibility so hidden required questions do NOT block submission
      const answerMapForVisibility: Record<string, EvaluableAnswerInput> = {};
      for (const a of submittedAnswers) {
        if (a && typeof a.questionId === 'string') {
          answerMapForVisibility[a.questionId] = a;
        }
      }
      const visibleQuestions = getVisibleQuestions(hydratedForm.questions, answerMapForVisibility);

      const responseId = genId('resp');
      const now = new Date().toISOString();

      // Pre-decode & write audio files to disk before committing DB record
      const audioFilesToProcess: Array<{
        voiceResponseRecord: StoredVoiceResponseRecord;
        consentGiven: boolean;
      }> = [];

      const storedAnswers: StoredResponseRecord['answers'] = [];
      let hasVoiceResponses = false;
      let hasTextResponses = false;
      let answeredVisibleCount = 0;

      for (const question of visibleQuestions) {
        const incoming = answerMapForVisibility[question.id] as
          | (typeof submittedAnswers)[number]
          | undefined;

        const hasAnyValue = Boolean(
          incoming?.audioDataUrl ||
            incoming?.textValue?.trim() ||
            incoming?.selectedChoices?.length ||
            typeof incoming?.numericValue === 'number' ||
            incoming?.dateValue
        );

        if (question.required && !autoSubmittedByTimer && !hasAnyValue) {
          res.status(400).json({
            error: `Required question "${question.title}" is missing an answer.`,
          });
          return;
        }

        if (hasAnyValue) {
          answeredVisibleCount += 1;
        }

        if (question.type === 'voice_response' && incoming?.audioDataUrl) {
          const { buffer, mimeType } = decodeAudioDataUrl(incoming.audioDataUrl);
          const vrId = genId('vr');
          const ext = getExtForMime(mimeType);
          const fileName = `${vrId}.${ext}`;
          const targetPath = path.resolve(AUDIO_DIR, fileName);
          if (!targetPath.startsWith(AUDIO_DIR + path.sep)) {
            throw new Error('Invalid audio destination.');
          }
          await fs.writeFile(targetPath, buffer);

          const voiceCfg = question.settings.voice;
          const outputLanguage: OutputLanguage =
            voiceCfg?.outputLanguage || hydratedForm.outputLanguage || 'en';
          const enableTranscription = voiceCfg?.enableTranscription !== false;
          const enableTranslatedCaptions = voiceCfg?.enableTranslatedCaptions !== false;

          const vrRecord: StoredVoiceResponseRecord = {
            voiceResponseId: vrId,
            responseId,
            questionId: question.id,
            formId: hydratedForm.id,
            ownerId: hydratedForm.ownerId,
            audioStoragePath: fileName,
            audioMimeType: mimeType,
            duration: Math.max(1, Math.round(Number(incoming.durationSeconds) || 1)),
            detectedLanguage: 'pending',
            codeSwitchingDetected: false,
            originalTranscript: null,
            translatedTranscript: null,
            outputLanguage,
            enableTranscription,
            enableTranslatedCaptions,
            transcriptionStatus: enableTranscription ? 'Pending' : 'Failed',
            translationStatus: enableTranslatedCaptions ? 'Pending' : 'Disabled',
            processingError: null,
            processedAt: null,
            createdAt: now,
          };

          audioFilesToProcess.push({
            voiceResponseRecord: vrRecord,
            consentGiven: Boolean(incoming.phase3ConsentGiven),
          });
          hasVoiceResponses = true;

          storedAnswers.push({
            questionId: question.id,
            questionTitle: question.title,
            questionType: question.type,
            voiceResponseId: vrId,
            timeSpentSeconds: incoming.timeSpentSeconds,
          });
        } else {
          const cleanText =
            typeof incoming?.textValue === 'string' ? incoming.textValue.slice(0, 10000) : undefined;
          const cleanChoices = Array.isArray(incoming?.selectedChoices)
            ? incoming.selectedChoices.map((c) => String(c).slice(0, 300)).slice(0, 30)
            : undefined;
          const cleanNum =
            typeof incoming?.numericValue === 'number' && Number.isFinite(incoming.numericValue)
              ? incoming.numericValue
              : undefined;
          const cleanDate =
            typeof incoming?.dateValue === 'string' && incoming.dateValue.trim()
              ? incoming.dateValue.slice(0, 40)
              : undefined;

          if (cleanText?.trim() || cleanChoices?.length || typeof cleanNum === 'number' || cleanDate) {
            hasTextResponses = true;
          }

          storedAnswers.push({
            questionId: question.id,
            questionTitle: question.title,
            questionType: question.type,
            textValue: cleanText,
            selectedChoices: cleanChoices,
            numericValue: cleanNum,
            dateValue: cleanDate,
            timeSpentSeconds: incoming?.timeSpentSeconds,
          });
        }
      }

      const submissionRatio =
        visibleQuestions.length > 0
          ? Math.round((answeredVisibleCount / visibleQuestions.length) * 100)
          : 100;

      await mutateDb((db) => {
        const respRecord: StoredResponseRecord = {
          responseId,
          formId: hydratedForm.id,
          ownerId: hydratedForm.ownerId,
          formTitle: hydratedForm.title,
          respondentId: respondentIdentifier,
          respondentEmail,
          isAnonymous,
          submittedAt: now,
          completionStatus: autoSubmittedByTimer ? 'auto_submitted' : 'completed',
          completionTimeSeconds,
          autoSubmittedByTimer,
          answers: storedAnswers,
          hasVoiceResponses,
          hasTextResponses,
        };
        db.responses[responseId] = respRecord;

        for (const item of audioFilesToProcess) {
          const vr = item.voiceResponseRecord;
          db.voiceResponses[vr.voiceResponseId] = vr;
          db.futureAnalysis[`fa_${vr.voiceResponseId}`] = {
            analysisId: `fa_${vr.voiceResponseId}`,
            voiceResponseId: vr.voiceResponseId,
            modelVersion: null,
            emotionResults: null,
            sentimentResults: null,
            confidenceScores: null,
            analysisStatus: item.consentGiven ? 'not_implemented_phase_3' : 'consent_required',
            consentGiven: item.consentGiven,
            analyzedAt: null,
          };
        }

        const formRef = db.forms[hydratedForm.id];
        if (formRef) {
          const formResps = Object.values(db.responses).filter((r) => r.formId === hydratedForm.id);
          const completedCount = formResps.filter(
            (r) => r.completionStatus === 'completed'
          ).length;
          const baseCompletion =
            formResps.length > 0
              ? Math.round((completedCount / formResps.length) * 100)
              : submissionRatio;
          formRef.completionRate = Math.min(100, Math.max(0, Math.round((baseCompletion + submissionRatio) / 2)));
        }

        appendOwnerActivity(db, {
          ownerId: hydratedForm.ownerId,
          type: hasVoiceResponses ? 'voice_recorded' : 'response_received',
          title: hasVoiceResponses ? 'Voice response submitted' : 'Form response submitted',
          detail: `${respondentIdentifier} completed ${hydratedForm.title}`,
          targetFormId: hydratedForm.id,
          targetResponseId: responseId,
        });

        appendOwnerNotification(db, {
          ownerId: hydratedForm.ownerId,
          title: hasVoiceResponses ? 'New voice submission' : 'New submission received',
          message: `${respondentIdentifier} submitted "${hydratedForm.title}".`,
          targetRoute: 'responses',
        });
      });

      // Kick off real Gemini speech-to-text & translation pipeline asynchronously
      for (const item of audioFilesToProcess) {
        void processVoiceResponse(item.voiceResponseRecord.voiceResponseId);
      }

      res.status(201).json({
        ok: true,
        responseId,
        isAnonymous,
        voiceResponsesQueued: audioFilesToProcess.length,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Submission failed' });
    }
  });

  // =========================================================================
  // VITE / STATIC SERVING
  // =========================================================================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VOICYY server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VOICYY server:', err);
  process.exit(1);
});
