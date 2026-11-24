import fs from 'fs/promises';
import path from 'path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { AUDIO_DIR, loadDb, mutateDb } from './db.js';
import type { DetectedSpokenLanguage, OutputLanguage } from '../src/types/voicyy.js';

export const PIPELINE_LANGUAGE_MAP: Record<string, string> = {
  en: 'English',
  hi: 'Hindi (Devanagari script)',
};

function getGeminiClient(apiVersion?: string): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeMimeType(mime: string): string {
  const base = mime.split(';')[0]?.trim().toLowerCase();
  if (
    base === 'audio/webm' ||
    base === 'audio/mp4' ||
    base === 'audio/mpeg' ||
    base === 'audio/mp3' ||
    base === 'audio/wav' ||
    base === 'audio/ogg' ||
    base === 'audio/aac' ||
    base === 'audio/flac'
  ) {
    return base;
  }
  return 'audio/webm';
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const status =
    err && typeof err === 'object' && 'status' in err && typeof err.status === 'number'
      ? err.status
      : undefined;

  if (status && [429, 500, 502, 503, 504].includes(status)) {
    return true;
  }
  return (
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('500') ||
    msg.includes('502') ||
    msg.includes('504') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.toLowerCase().includes('overloaded') ||
    msg.toLowerCase().includes('temporarily unavailable') ||
    msg.toLowerCase().includes('fetch failed') ||
    msg.toLowerCase().includes('econnreset') ||
    msg.toLowerCase().includes('etimedout')
  );
}

function isModelNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const status =
    err && typeof err === 'object' && 'status' in err && typeof err.status === 'number'
      ? err.status
      : undefined;
  return status === 404 || msg.includes('404') || msg.includes('NOT_FOUND');
}

interface CandidateCall<T> {
  name: string;
  model: string;
  run: () => Promise<T>;
}

// Tracks temporary model overload / 404 cooldowns so subsequent requests route
// straight to healthy models instead of repeatedly waiting 4-5s on a spiking model.
const candidateCooldownUntil = new Map<string, number>();

async function runWithFastFailover<T>(
  stageLabel: string,
  candidates: Array<CandidateCall<T>>,
  validateResult: (res: T) => boolean
): Promise<T> {
  const errors: string[] = [];
  const failoverNotes: string[] = [];
  let lastErr: unknown;

  const now = Date.now();
  const orderedCandidates = [
    ...candidates.filter((c) => (candidateCooldownUntil.get(c.name) ?? 0) <= now),
    ...candidates.filter((c) => (candidateCooldownUntil.get(c.name) ?? 0) > now),
  ];

  // Pass 1: try every candidate once quickly so a single overloaded/503 model fails over immediately
  // Pass 2 & 3: if all failed with transient/retryable errors, wait with exponential backoff + jitter
  for (let pass = 1; pass <= 3; pass++) {
    if (pass > 1) {
      const baseDelay = pass === 2 ? 1200 : 3000;
      const delay = baseDelay + Math.floor(Math.random() * 600);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    let anyRetryable = false;
    for (const candidate of orderedCandidates) {
      const start = Date.now();
      try {
        const res = await candidate.run();
        if (validateResult(res)) {
          candidateCooldownUntil.delete(candidate.name);
          const noteSuffix =
            failoverNotes.length > 0 ? ` after failover (${failoverNotes.join(', ')})` : '';
          console.info(
            `[VOICYY speechPipeline] ${stageLabel} completed via ${candidate.name} (pass ${pass}, ${Date.now() - start}ms)${noteSuffix}`
          );
          return res;
        }
      } catch (err) {
        lastErr = err;
        const elapsed = Date.now() - start;
        const shortErr = err instanceof Error ? err.message.slice(0, 140) : String(err);
        if (pass === 3) {
          errors.push(`${candidate.model}: ${shortErr}`);
        }
        if (isModelNotFoundError(err)) {
          candidateCooldownUntil.set(candidate.name, Date.now() + 60 * 60 * 1000);
          failoverNotes.push(`${candidate.name}:404@${elapsed}ms`);
          continue;
        }
        if (isRetryableError(err)) {
          anyRetryable = true;
          candidateCooldownUntil.set(candidate.name, Date.now() + 2 * 60 * 1000);
          failoverNotes.push(`${candidate.name}:busy@${elapsed}ms`);
          continue;
        }
        failoverNotes.push(`${candidate.name}:skipped@${elapsed}ms`);
        if (pass === 1) {
          errors.push(`${candidate.model}: ${shortErr}`);
        }
        continue;
      }
    }

    if (!anyRetryable) {
      break;
    }
  }

  console.error(
    `[VOICYY speechPipeline] ${stageLabel} exhausted all candidates: ${errors.join(' | ')}`
  );
  if (errors.length > 0) {
    throw new Error(`${stageLabel} failed across fallback models (${errors.join(' | ')})`);
  }
  if (lastErr) throw lastErr;
  throw new Error(`${stageLabel} returned empty output.`);
}

function parseJsonResponseSafely<T>(rawText: string): T {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      return JSON.parse(match[0]) as T;
    }
    throw new Error('Model returned non-JSON translation response.');
  }
}

interface DetectionAndTranslationResult {
  detectedLanguage: DetectedSpokenLanguage;
  codeSwitchingDetected: boolean;
  translatedText: string | null;
}

export interface ProcessVoiceOptions {
  translationOnly?: boolean;
  forceRetranscribe?: boolean;
}

/**
 * Executes real Speech-to-Text (preserving verbatim English, Hindi Devanagari, and EN-HI code-switching)
 * followed by automatic language detection and faithful translation into the administrator's
 * selected outputLanguage.
 *
 * Resilient design:
 * - Retries transient HTTP 503 / 429 / UNAVAILABLE errors with exponential backoff + jitter.
 * - Falls back cleanly between candidate models when a model returns 404 or persistent 503.
 * - Preserves completed original transcripts on translation retries without re-running STT or re-uploading audio.
 */
export async function processVoiceResponse(
  voiceResponseId: string,
  options: ProcessVoiceOptions = {}
): Promise<void> {
  const dbSnapshot = await loadDb();
  const vr = dbSnapshot.voiceResponses[voiceResponseId];
  if (!vr) return;

  if (!vr.enableTranscription) {
    await mutateDb((db) => {
      const target = db.voiceResponses[voiceResponseId];
      if (!target) return;
      target.transcriptionStatus = 'Failed';
      target.translationStatus = 'Disabled';
      target.processingError = 'Transcription was disabled in the question configuration.';
      target.processedAt = new Date().toISOString();
    });
    return;
  }

  const canSkipTranscription =
    !options.forceRetranscribe &&
    vr.transcriptionStatus === 'Completed' &&
    typeof vr.originalTranscript === 'string' &&
    vr.originalTranscript.trim().length > 0;

  await mutateDb((db) => {
    const target = db.voiceResponses[voiceResponseId];
    if (!target) return;
    if (!canSkipTranscription) {
      target.transcriptionStatus = 'Processing';
    }
    target.translationStatus = target.enableTranslatedCaptions ? 'Processing' : 'Disabled';
    target.processingError = null;
  });

  try {
    const aiBeta = getGeminiClient('v1beta');
    const aiDefault = getGeminiClient();

    let originalTranscript = canSkipTranscription ? (vr.originalTranscript as string).trim() : '';

    // Step 1: Verbatim Speech-to-Text (only when not already completed)
    if (!canSkipTranscription) {
      const resolvedAudioPath = path.resolve(AUDIO_DIR, path.basename(vr.audioStoragePath));
      if (!resolvedAudioPath.startsWith(AUDIO_DIR + path.sep)) {
        throw new Error('Invalid audio storage path.');
      }

      const audioBytes = await fs.readFile(resolvedAudioPath);
      if (audioBytes.length === 0) {
        throw new Error('Recorded audio file is empty.');
      }

      const base64Audio = audioBytes.toString('base64');
      const cleanMimeType = normalizeMimeType(vr.audioMimeType);

      const sttParts = [
        {
          inlineData: {
            mimeType: cleanMimeType,
            data: base64Audio,
          },
        },
        {
          text: [
            'Transcribe the spoken audio strictly verbatim.',
            'Rules:',
            '1. Preserve every spoken word in the exact order spoken, with natural punctuation and sentence segmentation.',
            '2. If the speaker speaks English, transcribe English words in Latin script.',
            '3. If the speaker speaks Hindi, transcribe Hindi words in Devanagari script.',
            '4. If the speaker mixes English and Hindi within the same recording or sentence (code-switching), preserve both scripts faithfully (for example: "Today I attended the event and मुझे बहुत अच्छा लगा.").',
            '5. Do NOT translate, rewrite, clean up grammar, or summarize what was said.',
            '6. If the audio contains only silence or no intelligible speech, respond with "[No intelligible speech detected]".',
            '7. Output ONLY the verbatim transcript text with no markdown, labels, or commentary.',
          ].join('\n'),
        },
      ];

      const sttCandidates: Array<{ client: GoogleGenAI; model: string; name: string }> = [
        { client: aiBeta, model: 'gemini-3.5-transcribe', name: 'STT(gemini-3.5-transcribe/v1beta)' },
        { client: aiBeta, model: 'gemini-3.1-flash-lite', name: 'STT(gemini-3.1-flash-lite/v1beta)' },
        { client: aiBeta, model: 'gemini-2.5-flash', name: 'STT(gemini-2.5-flash/v1beta)' },
        { client: aiBeta, model: 'gemini-4-hydrogen', name: 'STT(gemini-4-hydrogen/v1beta)' },
      ];

      const sttResponse = await runWithFastFailover(
        'Speech transcription',
        sttCandidates.map((c) => ({
          name: c.name,
          model: c.model,
          run: () =>
            c.client.models.generateContent({
              model: c.model,
              contents: { parts: sttParts },
              ...(c.model === 'gemini-4-hydrogen'
                ? { config: { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } }
                : {}),
            }),
        })),
        (res) => Boolean(res?.text?.trim())
      );

      originalTranscript = sttResponse.text!.trim();

      // Save verbatim original transcript immediately so it is permanently preserved
      await mutateDb((db) => {
        const target = db.voiceResponses[voiceResponseId];
        if (!target) return;
        target.originalTranscript = originalTranscript;
        target.transcriptionStatus = 'Completed';
      });
    }

    // Step 2: Language Detection + Optional Admin-Selected Output Translation
    if (originalTranscript === '[No intelligible speech detected]') {
      await mutateDb((db) => {
        const target = db.voiceResponses[voiceResponseId];
        if (!target) return;
        target.detectedLanguage = 'unknown';
        target.codeSwitchingDetected = false;
        target.translatedTranscript = target.enableTranslatedCaptions
          ? target.outputLanguage === 'hi'
            ? '[कोई स्पष्ट वाणी नहीं मिली]'
            : '[No intelligible speech detected]'
          : null;
        target.translationStatus = target.enableTranslatedCaptions ? 'Completed' : 'Disabled';
        target.processingError = null;
        target.processedAt = new Date().toISOString();
      });
      return;
    }

    const targetLanguageLabel =
      PIPELINE_LANGUAGE_MAP[vr.outputLanguage] || 'English';
    const shouldTranslate = Boolean(vr.enableTranslatedCaptions);

    const translationPrompt = [
      `Analyze the following verbatim spoken transcript:`,
      `"""`,
      originalTranscript,
      `"""`,
      ``,
      `Tasks:`,
      `1. Identify the spoken language(s):`,
      `   - "en" if entirely English`,
      `   - "hi" if entirely Hindi`,
      `   - "en-hi-mixed" if the speaker uses both English and Hindi (bilingual code-switching)`,
      `   - "unknown" if neither or unintelligible`,
      `2. Set codeSwitchingDetected to true if both English and Hindi appear in the transcript.`,
      shouldTranslate
        ? `3. Faithfully translate the full meaning of the transcript into ${targetLanguageLabel}, preserving tone, punctuation, and details without omitting or summarizing anything.`
        : `3. Return an empty string for translatedText because translated captions are disabled.`,
      `Return ONLY valid JSON with keys: detectedLanguage, codeSwitchingDetected, translatedText.`,
    ].join('\n');

    const translationCandidates: Array<{
      client: GoogleGenAI;
      model: string;
      name: string;
      useJsonMode: boolean;
    }> = [
      { client: aiBeta, model: 'gemini-3.1-flash-lite', name: 'Translate(gemini-3.1-flash-lite/v1beta)', useJsonMode: true },
      { client: aiBeta, model: 'gemini-2.5-flash', name: 'Translate(gemini-2.5-flash/v1beta)', useJsonMode: true },
      { client: aiBeta, model: 'gemini-4-hydrogen', name: 'Translate(gemini-4-hydrogen/v1beta)', useJsonMode: true },
      { client: aiDefault, model: 'gemini-3.1-flash-lite', name: 'Translate(gemini-3.1-flash-lite/v1)', useJsonMode: false },
      { client: aiDefault, model: 'gemini-2.5-flash', name: 'Translate(gemini-2.5-flash/v1)', useJsonMode: false },
    ];

    const analysisResponse = await runWithFastFailover(
      'Translation',
      translationCandidates.map((c) => ({
        name: c.name,
        model: c.model,
        run: () =>
          c.client.models.generateContent({
            model: c.model,
            contents: translationPrompt,
            ...(c.useJsonMode
              ? {
                  config: {
                    ...(c.model === 'gemini-4-hydrogen'
                      ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                      : {}),
                    responseMimeType: 'application/json',
                    responseSchema: {
                      type: Type.OBJECT,
                      properties: {
                        detectedLanguage: {
                          type: Type.STRING,
                          description: 'One of: en, hi, en-hi-mixed, unknown',
                        },
                        codeSwitchingDetected: {
                          type: Type.BOOLEAN,
                          description: 'True when both English and Hindi are present in the transcript.',
                        },
                        translatedText: {
                          type: Type.STRING,
                          description: `Faithful translation into ${targetLanguageLabel}, or empty string if disabled.`,
                        },
                      },
                      required: ['detectedLanguage', 'codeSwitchingDetected', 'translatedText'],
                    },
                  },
                }
              : {}),
          }),
      })),
      (res) => Boolean(res?.text?.trim())
    );

    const parsed = parseJsonResponseSafely<Partial<DetectionAndTranslationResult>>(
      analysisResponse.text!
    );

    const allowedLangs: DetectedSpokenLanguage[] = ['en', 'hi', 'en-hi-mixed', 'unknown'];
    const detectedLanguage: DetectedSpokenLanguage = allowedLangs.includes(
      parsed.detectedLanguage as DetectedSpokenLanguage
    )
      ? (parsed.detectedLanguage as DetectedSpokenLanguage)
      : 'unknown';

    await mutateDb((db) => {
      const target = db.voiceResponses[voiceResponseId];
      if (!target) return;
      target.detectedLanguage = detectedLanguage;
      target.codeSwitchingDetected = Boolean(parsed.codeSwitchingDetected);
      if (target.enableTranslatedCaptions) {
        const translated = (parsed.translatedText || '').trim();
        target.translatedTranscript = translated || null;
        target.translationStatus = translated ? 'Completed' : 'Failed';
        if (!translated) {
          target.processingError = 'Translation returned empty output.';
        } else {
          target.processingError = null;
        }
      } else {
        target.translatedTranscript = null;
        target.translationStatus = 'Disabled';
        target.processingError = null;
      }
      target.processedAt = new Date().toISOString();
    });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Unexpected transcription pipeline error.';
    const friendlyMessage = rawMsg.includes('503') || rawMsg.includes('UNAVAILABLE')
      ? `Translation/speech service temporarily unavailable (HTTP 503 after automatic retries). Please retry translation without re-uploading audio. Details: ${rawMsg}`
      : rawMsg;

    await mutateDb((db) => {
      const target = db.voiceResponses[voiceResponseId];
      if (!target) return;
      if (target.transcriptionStatus !== 'Completed') {
        target.transcriptionStatus = 'Failed';
      }
      if (target.enableTranslatedCaptions && target.translationStatus !== 'Completed') {
        target.translationStatus = 'Failed';
      }
      target.processingError = friendlyMessage;
      target.processedAt = new Date().toISOString();
    });
  }
}

export function describeOutputLanguage(lang: OutputLanguage): string {
  return lang === 'hi' ? 'Hindi (हिन्दी)' : 'English';
}
