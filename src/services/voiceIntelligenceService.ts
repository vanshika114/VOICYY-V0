import {
  FutureAnalysisRecord,
  OutputLanguage,
  Phase3EmotionCategory,
  Transcript,
} from '../types/voicyy';

/**
 * VOICYY Voice Intelligence Service Contracts
 * --------------------------------------------------------------------------
 * Phase 1 & 2 (ACTIVE - executed server-side via Gemini API):
 *   - Speech-to-text transcription (English, Hindi, and EN-HI code-switching)
 *   - Automatic language detection
 *   - Multilingual translation preserving original transcript independently
 *
 * Phase 3 (RESERVED - NOT implemented in current phase):
 *   - Emotion classification (Happy, Sad, Frustrated, Angry, Neutral, Excited, Uncertain)
 *   - Emotion confidence scores & emotional variation across recording timeline
 *   - Sentiment analysis & voice-based feedback insights
 *
 * Ethical Guardrails for Phase 3:
 *   1. Vocal emotion predictions are probabilistic model outputs, NOT ground-truth
 *      indicators of a respondent's internal feelings.
 *   2. Never infer personality, honesty, or credibility from voice acoustics.
 *   3. Never fabricate emotion labels without an active, validated model.
 *   4. Always preserve original audio and original transcript untouched.
 *   5. Analysis must remain optional, transparent, and consent-gated.
 */

export const PHASE_3_EMOTION_CATEGORIES: Phase3EmotionCategory[] = [
  'Happy',
  'Sad',
  'Frustrated',
  'Angry',
  'Neutral',
  'Excited',
  'Uncertain',
];

export const PHASE_3_ETHICAL_DISCLAIMER =
  'Acoustic emotion predictions are uncertain statistical estimates and do not represent a person’s true internal state, personality, or credibility. Requires explicit respondent notice and consent.';

export interface IPhase3EmotionAnalysisService {
  analyzeVoiceResponse(params: {
    voiceResponseId: string;
    audioStoragePath: string;
    originalTranscript: string | null;
    consentGiven: boolean;
  }): Promise<FutureAnalysisRecord>;
}

export class ReservedPhase3EmotionService implements IPhase3EmotionAnalysisService {
  async analyzeVoiceResponse(params: {
    voiceResponseId: string;
    audioStoragePath: string;
    originalTranscript: string | null;
    consentGiven: boolean;
  }): Promise<FutureAnalysisRecord> {
    return {
      analysisId: `fa_${params.voiceResponseId}`,
      voiceResponseId: params.voiceResponseId,
      modelVersion: null,
      emotionResults: null,
      sentimentResults: null,
      confidenceScores: null,
      analysisStatus: params.consentGiven ? 'not_implemented_phase_3' : 'consent_required',
      consentGiven: params.consentGiven,
      analyzedAt: null,
    };
  }
}

export const phase3EmotionService = new ReservedPhase3EmotionService();

export function createInitialProcessingTranscript(
  targetOutputLanguage: OutputLanguage,
  enableTranscription: boolean,
  enableTranslatedCaptions: boolean
): Transcript {
  return {
    originalLanguageDetected: 'pending',
    codeSwitchingDetected: false,
    originalText: null,
    translatedText: null,
    targetOutputLanguage,
    transcriptionStatus: enableTranscription ? 'Pending' : 'Failed',
    translationStatus: enableTranslatedCaptions ? 'Pending' : 'Disabled',
    processingError: null,
    processedAt: null,
  };
}
