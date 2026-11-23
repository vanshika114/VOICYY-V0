/**
 * Core VOICYY domain models and TypeScript interfaces.
 * Aligned with backend persistence (USERS, FORMS, QUESTIONS, RESPONSES,
 * VOICE_RESPONSES, FUTURE_ANALYSIS) and Phase 3 ethical voice intelligence contracts.
 */

export type DashboardThemeId = 'classic' | 'soft' | 'midnight' | 'playful';

export type OutputLanguage = 'en' | 'hi';

export interface LanguageOption {
  code: OutputLanguage;
  label: string;
  nativeName: string;
  active: boolean;
}

export type DetectedSpokenLanguage = 'en' | 'hi' | 'en-hi-mixed' | 'unknown' | 'pending';

export type ProcessingStatus = 'Pending' | 'Processing' | 'Completed' | 'Failed';
export type TranslationProcessingStatus =
  | 'Pending'
  | 'Processing'
  | 'Completed'
  | 'Disabled'
  | 'Failed';

export type QuestionType =
  | 'short_answer'
  | 'long_answer'
  | 'multiple_choice'
  | 'checkboxes'
  | 'dropdown'
  | 'rating_scale'
  | 'linear_scale'
  | 'date'
  | 'voice_response';

export type FormStatus = 'draft' | 'published' | 'closed';

export type TimerMode = 'none' | 'per_question' | 'entire_form';

export type ConditionOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'greater_than'
  | 'less_than'
  | 'is_answered'
  | 'is_not_answered';

export interface QuestionConditionRule {
  id: string;
  sourceQuestionId: string;
  operator: ConditionOperator;
  value?: string;
}

export interface ConditionalLogicGroup {
  enabled: boolean;
  matchType: 'all' | 'any';
  rules: QuestionConditionRule[];
}

export interface FormSubmissionSettings {
  showProgressBar: boolean;
  allowBackNavigation: boolean;
  allowMultipleSubmissions: boolean;
}

export interface NotificationPreferences {
  newResponseAlert: boolean;
  voiceSubmissionAlert: boolean;
  weeklyDigest: boolean;
  timerExpirySummary: boolean;
}

export interface User {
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
  createdAt: string;
}

export interface VoiceSettings {
  enabled: boolean;
  allowTextAlternative: boolean;
  minDurationSeconds: number;
  maxDurationSeconds: number;
  allowPlaybackBeforeSubmit: boolean;
  allowReRecord: boolean;
  enableTranscription: boolean;
  enableTranslatedCaptions: boolean;
  outputLanguage: OutputLanguage;
  autoDetectLanguage: boolean; // Automatic EN / HI / EN-HI code-switching detection
}

export interface QuestionSettings {
  placeholder?: string;
  minSelections?: number;
  maxSelections?: number;
  choices?: string[];
  scaleMin?: number;
  scaleMax?: number;
  scaleMinLabel?: string;
  scaleMaxLabel?: string;
  minLength?: number;
  maxLength?: number;
  validationPattern?: string;
  validationMessage?: string;
  perQuestionTimerSeconds?: number;
  voice?: VoiceSettings;
}

export interface Question {
  id: string;
  formId?: string;
  type: QuestionType;
  title: string;
  description: string;
  required: boolean;
  order: number;
  settings: QuestionSettings;
  conditionalLogic?: ConditionalLogicGroup;
}

export interface TimerSettings {
  mode: TimerMode;
  entireFormDurationSeconds: number;
  defaultQuestionDurationSeconds: number;
  warningThresholdSeconds: number;
  autoSubmitOnExpiry: boolean;
}

export type FormFontFamily = 'plus_jakarta' | 'dm_sans' | 'fraunces' | 'bricolage';
export type FormButtonStyle = 'solid' | 'outline' | 'soft';
export type FormBorderRadius = 'none' | 'sm' | 'md' | 'lg' | 'full';
export type FormCardAppearance = 'bordered' | 'elevated' | 'minimal';

export interface FormTheme {
  presetName?: string;
  backgroundColor: string;
  cardBackgroundColor: string;
  primaryColor: string;
  accentColor: string;
  textColor: string;
  fontFamily: FormFontFamily;
  buttonStyle: FormButtonStyle;
  borderRadius: FormBorderRadius;
  cardAppearance: FormCardAppearance;
  showWelcomeScreen: boolean;
  welcomeTitle: string;
  welcomeSubtitle: string;
  welcomeCtaText: string;
  thankYouTitle: string;
  thankYouMessage: string;
}

export interface Form {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  status: FormStatus;
  outputLanguage: OutputLanguage;
  anonymousMode: boolean;
  maxResponses?: number | null;
  opensAt?: string | null;
  closesAt?: string | null;
  submissionSettings?: FormSubmissionSettings;
  createdAt: string;
  updatedAt: string;
  publishedSlug: string;
  questions: Question[];
  timerSettings: TimerSettings;
  theme: FormTheme;
  responseCount?: number;
  completionRate: number;
}

/**
 * Phase 3 Reserved Emotion & Sentiment Analysis Schema (FUTURE_ANALYSIS)
 * Strictly not implemented in the current phase.
 */
export type Phase3EmotionCategory =
  | 'Happy'
  | 'Sad'
  | 'Frustrated'
  | 'Angry'
  | 'Neutral'
  | 'Excited'
  | 'Uncertain';

export interface FutureEmotionSegment {
  startSeconds: number;
  endSeconds: number;
  predictedCategory: Phase3EmotionCategory;
  confidence: number;
}

export interface FutureAnalysisRecord {
  analysisId: string;
  voiceResponseId: string;
  modelVersion: string | null;
  emotionResults: {
    dominantPrediction: Phase3EmotionCategory | null;
    segments: FutureEmotionSegment[];
    disclaimer: string;
  } | null;
  sentimentResults: {
    polarity: 'positive' | 'neutral' | 'negative' | 'mixed' | null;
    score: number | null;
  } | null;
  confidenceScores: Record<Phase3EmotionCategory, number> | null;
  analysisStatus: 'not_implemented_phase_3' | 'consent_required';
  consentGiven: boolean;
  analyzedAt: string | null;
}

/**
 * Preserves original spoken transcript and target translated transcript
 * as strictly independent fields so translations never overwrite raw speech.
 */
export interface Transcript {
  originalLanguageDetected: DetectedSpokenLanguage;
  codeSwitchingDetected: boolean;
  originalText: string | null;
  translatedText: string | null;
  targetOutputLanguage: OutputLanguage;
  transcriptionStatus: ProcessingStatus;
  translationStatus: TranslationProcessingStatus;
  processingError?: string | null;
  processedAt?: string | null;
}

export interface VoiceResponse {
  id: string;
  responseId?: string;
  questionId?: string;
  audioStoragePath: string | null;
  audioMimeType: string;
  durationSeconds: number;
  recordedAt: string;
  transcript: Transcript;
  futureAnalysis?: FutureAnalysisRecord;
}

export interface QuestionAnswer {
  questionId: string;
  questionTitle: string;
  questionType: QuestionType;
  textValue?: string;
  selectedChoices?: string[];
  numericValue?: number;
  dateValue?: string;
  voiceResponse?: VoiceResponse;
  timeSpentSeconds?: number;
}

export interface FormResponse {
  id: string;
  formId: string;
  ownerId: string;
  formTitle: string;
  respondentIdentifier: string;
  respondentEmail?: string;
  isAnonymous: boolean;
  submittedAt: string;
  completionStatus: 'completed' | 'auto_submitted';
  completionTimeSeconds: number;
  autoSubmittedByTimer?: boolean;
  answers: QuestionAnswer[];
  hasVoiceResponses: boolean;
  hasTextResponses: boolean;
}

export interface AnalyticsTrendPoint {
  dateLabel: string;
  total: number;
  voice: number;
  textOnly: number;
}

export interface FormBreakdownMetric {
  formId: string;
  formTitle: string;
  anonymousMode: boolean;
  totalResponses: number;
  voiceResponses: number;
  textOnlyResponses: number;
  anonymousResponses: number;
  completionRate: number;
}

export interface LanguageDistributionMetric {
  language: DetectedSpokenLanguage;
  label: string;
  count: number;
}

export interface QuestionSummaryMetric {
  formId: string;
  formTitle: string;
  questionId: string;
  questionTitle: string;
  questionType: QuestionType;
  totalAnswers: number;
  voiceCount: number;
  textCount: number;
  translatedCount: number;
  averageNumeric?: number | null;
  numericScaleMax?: number;
  choiceBreakdown?: Array<{
    choice: string;
    count: number;
    percentage: number;
  }>;
  sampleTranslatedSnippets?: string[];
}

export interface Analytics {
  totalForms: number;
  activeForms: number;
  totalSubmissions: number;
  voiceSubmissionsCount: number;
  textOnlySubmissionsCount: number;
  anonymousSubmissionsCount: number;
  identifiedSubmissionsCount: number;
  averageCompletionRate: number;
  trends: AnalyticsTrendPoint[];
  formBreakdown: FormBreakdownMetric[];
  languageDistribution: LanguageDistributionMetric[];
  questionSummaries: QuestionSummaryMetric[];
}

export interface ActivityItem {
  id: string;
  ownerId: string;
  type: 'response_received' | 'voice_recorded' | 'form_published' | 'form_created' | 'theme_updated';
  title: string;
  detail: string;
  timestamp: string;
  targetFormId?: string;
  targetResponseId?: string;
}

export interface NotificationItem {
  id: string;
  ownerId: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  targetRoute?: 'forms' | 'responses' | 'analytics';
}

export type AppRoute =
  | 'dashboard'
  | 'forms'
  | 'builder'
  | 'responses'
  | 'analytics'
  | 'themes'
  | 'settings';
