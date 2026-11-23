import {
  Analytics,
  ConditionalLogicGroup,
  ConditionOperator,
  DashboardThemeId,
  DetectedSpokenLanguage,
  Form,
  FormBorderRadius,
  FormFontFamily,
  FormResponse,
  FormSubmissionSettings,
  FormTheme,
  LanguageOption,
  OutputLanguage,
  Question,
  QuestionConditionRule,
  QuestionSummaryMetric,
  QuestionType,
} from '../types/voicyy';

export const SUPPORTED_OUTPUT_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English (EN)', nativeName: 'English', active: true },
  { code: 'hi', label: 'Hindi (हिन्दी)', nativeName: 'हिन्दी', active: true },
];

export const EXTENSIBLE_LANGUAGE_ROADMAP = [
  'Spanish (es)',
  'French (fr)',
  'German (de)',
  'Arabic (ar)',
  'Bengali (bn)',
  'Tamil (ta)',
  'Telugu (te)',
  'Marathi (mr)',
  'Japanese (ja)',
  'Korean (ko)',
  'Portuguese (pt)',
  'Mandarin (zh)',
];

export const DEFAULT_SUBMISSION_SETTINGS: FormSubmissionSettings = {
  showProgressBar: true,
  allowBackNavigation: true,
  allowMultipleSubmissions: true,
};

export const FORM_THEME_PRESETS: Record<string, FormTheme> = {
  classic: {
    presetName: 'Crisp Blue & White',
    backgroundColor: '#F8FAFC',
    cardBackgroundColor: '#FFFFFF',
    primaryColor: '#2563EB',
    accentColor: '#0EA5E9',
    textColor: '#0F172A',
    fontFamily: 'plus_jakarta',
    buttonStyle: 'solid',
    borderRadius: 'md',
    cardAppearance: 'bordered',
    showWelcomeScreen: true,
    welcomeTitle: 'We value your feedback',
    welcomeSubtitle:
      'Share your thoughts by text or voice in English, Hindi, or both. Spoken responses take less than a minute.',
    welcomeCtaText: 'Start Feedback',
    thankYouTitle: 'Thank you for sharing your feedback',
    thankYouMessage:
      'Your response has been saved safely. We appreciate the time and perspective you contributed.',
  },
  soft: {
    presetName: 'Soft Slate & Sky',
    backgroundColor: '#EFF6FF',
    cardBackgroundColor: '#FFFFFF',
    primaryColor: '#1D4ED8',
    accentColor: '#38BDF8',
    textColor: '#0F172A',
    fontFamily: 'dm_sans',
    buttonStyle: 'soft',
    borderRadius: 'lg',
    cardAppearance: 'elevated',
    showWelcomeScreen: true,
    welcomeTitle: 'Quick Feedback Survey',
    welcomeSubtitle: 'Answer by voice or text at your own pace.',
    welcomeCtaText: 'Begin',
    thankYouTitle: 'All done — thank you',
    thankYouMessage: 'Your submission has been recorded.',
  },
  midnight: {
    presetName: 'Midnight Slate',
    backgroundColor: '#0F172A',
    cardBackgroundColor: '#1E293B',
    primaryColor: '#60A5FA',
    accentColor: '#38BDF8',
    textColor: '#F8FAFC',
    fontFamily: 'plus_jakarta',
    buttonStyle: 'solid',
    borderRadius: 'sm',
    cardAppearance: 'bordered',
    showWelcomeScreen: true,
    welcomeTitle: 'Structured Voice & Text Survey',
    welcomeSubtitle: 'Answer using your preferred language—spoken or written.',
    welcomeCtaText: 'Enter Survey',
    thankYouTitle: 'Response Recorded',
    thankYouMessage: 'Your voice and written answers have been logged safely.',
  },
  playful: {
    presetName: 'Warm Coral Studio',
    backgroundColor: '#FFFDF8',
    cardBackgroundColor: '#FFFFFF',
    primaryColor: '#D45D3A',
    accentColor: '#0EA5E9',
    textColor: '#1F1B18',
    fontFamily: 'bricolage',
    buttonStyle: 'solid',
    borderRadius: 'full',
    cardAppearance: 'bordered',
    showWelcomeScreen: true,
    welcomeTitle: 'Tell us how it really felt!',
    welcomeSubtitle: 'Tap the mic and talk freely, or type your response below.',
    welcomeCtaText: 'Let’s Go',
    thankYouTitle: 'Loud and clear — thanks!',
    thankYouMessage: 'Your feedback just landed with our team.',
  },
};

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 48) || 'voicyy-form'
  );
}

export function formatShortDate(isoString: string): string {
  try {
    const date = new Date(isoString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return isoString;
  }
}

export function formatDateTime(isoString: string): string {
  try {
    const date = new Date(isoString);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

export function formatRelativeTime(isoString: string): string {
  try {
    const date = new Date(isoString);
    const diffMs = Date.now() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return formatShortDate(isoString);
  } catch {
    return isoString;
  }
}

export function createQuestionByType(
  type: QuestionType,
  order: number,
  defaultOutputLanguage: OutputLanguage = 'en'
): Question {
  const id = generateId('q');

  switch (type) {
    case 'short_answer':
      return {
        id,
        type,
        title: 'Short answer question',
        description: '',
        required: false,
        order,
        settings: {
          placeholder: 'Type your short response...',
        },
      };
    case 'long_answer':
      return {
        id,
        type,
        title: 'Detailed written feedback',
        description: 'Share as much context or suggestion detail as helpful.',
        required: false,
        order,
        settings: {
          placeholder: 'Write your detailed answer here...',
        },
      };
    case 'multiple_choice':
      return {
        id,
        type,
        title: 'Select one option',
        description: '',
        required: true,
        order,
        settings: {
          choices: ['Option A', 'Option B', 'Option C'],
        },
      };
    case 'checkboxes':
      return {
        id,
        type,
        title: 'Select all that apply',
        description: '',
        required: false,
        order,
        settings: {
          minSelections: 1,
          maxSelections: 3,
          choices: ['Choice 1', 'Choice 2', 'Choice 3'],
        },
      };
    case 'dropdown':
      return {
        id,
        type,
        title: 'Choose from the list',
        description: '',
        required: false,
        order,
        settings: {
          choices: ['Option 1', 'Option 2', 'Option 3'],
        },
      };
    case 'rating_scale':
      return {
        id,
        type,
        title: 'How would you rate your overall experience?',
        description: '',
        required: true,
        order,
        settings: {
          scaleMin: 1,
          scaleMax: 5,
          scaleMinLabel: 'Poor',
          scaleMaxLabel: 'Excellent',
        },
      };
    case 'linear_scale':
      return {
        id,
        type,
        title: 'On a scale from 1 to 10, how likely are you to recommend this?',
        description: '',
        required: false,
        order,
        settings: {
          scaleMin: 1,
          scaleMax: 10,
          scaleMinLabel: 'Not likely',
          scaleMaxLabel: 'Very likely',
        },
      };
    case 'date':
      return {
        id,
        type,
        title: 'Select a date',
        description: '',
        required: false,
        order,
        settings: {},
      };
    case 'voice_response':
      return {
        id,
        type,
        title: 'Share your feedback in your own voice (optional)',
        description:
          'Speak naturally in English, Hindi, or both. You may also type your feedback if you prefer.',
        required: false,
        order,
        settings: {
          voice: {
            enabled: true,
            allowTextAlternative: true,
            minDurationSeconds: 2,
            maxDurationSeconds: 120,
            allowPlaybackBeforeSubmit: true,
            allowReRecord: true,
            enableTranscription: true,
            enableTranslatedCaptions: true,
            outputLanguage: defaultOutputLanguage,
            autoDetectLanguage: true,
          },
        },
      };
  }
}

export interface FormTemplateDefinition {
  id: string;
  name: string;
  category: string;
  description: string;
  anonymousDefault: boolean;
  buildForm: (ownerId: string, defaultOutputLanguage: OutputLanguage) => Form;
}

export function createBlankForm(
  ownerId: string,
  defaultOutputLanguage: OutputLanguage = 'en'
): Form {
  const now = new Date().toISOString();
  const id = generateId('frm');
  const q1 = createQuestionByType('rating_scale', 0, defaultOutputLanguage);
  q1.title = 'How was your overall experience?';
  const q2 = createQuestionByType('voice_response', 1, defaultOutputLanguage);
  q2.title = 'What worked well, and what could we improve?';
  q2.required = false;

  return {
    id,
    ownerId,
    title: 'Untitled Feedback Survey',
    description: 'Collect genuine spoken and written feedback across English and Hindi.',
    status: 'draft',
    outputLanguage: defaultOutputLanguage,
    anonymousMode: false,
    maxResponses: null,
    opensAt: null,
    closesAt: null,
    submissionSettings: { ...DEFAULT_SUBMISSION_SETTINGS },
    createdAt: now,
    updatedAt: now,
    publishedSlug: `feedback-${id.slice(-6)}`,
    completionRate: 0,
    timerSettings: {
      mode: 'none',
      entireFormDurationSeconds: 600,
      defaultQuestionDurationSeconds: 90,
      warningThresholdSeconds: 15,
      autoSubmitOnExpiry: false,
    },
    theme: { ...FORM_THEME_PRESETS.classic },
    questions: [q1, q2],
  };
}

export const FORM_TEMPLATES: FormTemplateDefinition[] = [
  {
    id: 'general_feedback',
    name: 'General Feedback Survey',
    category: 'Survey',
    description: 'Overall rating, topic selection, and optional voice or text feedback.',
    anonymousDefault: false,
    buildForm: (ownerId, lang) => {
      const base = createBlankForm(ownerId, lang);
      const q1 = createQuestionByType('rating_scale', 0, lang);
      q1.title = 'How satisfied are you overall?';
      const q2 = createQuestionByType('long_answer', 1, lang);
      q2.title = 'Any written suggestions or comments?';
      q2.required = false;
      const q3 = createQuestionByType('voice_response', 2, lang);
      q3.title = 'Prefer to speak? Share your thoughts by voice';
      q3.required = false;
      return {
        ...base,
        title: 'General Feedback Survey',
        description: 'Quick feedback form supporting both written answers and natural voice notes.',
        questions: [q1, q2, q3],
      };
    },
  },
  {
    id: 'event_feedback',
    name: 'Event & Workshop Feedback',
    category: 'Events',
    description: 'Includes conditional follow-up based on session rating plus optional voice review.',
    anonymousDefault: true,
    buildForm: (ownerId, lang) => {
      const base = createBlankForm(ownerId, lang);
      const q1 = createQuestionByType('rating_scale', 0, lang);
      q1.title = 'How would you rate the event overall?';
      const q2 = createQuestionByType('long_answer', 1, lang);
      q2.title = 'What could we improve for future events?';
      q2.description = 'Shown when rating is 3 or lower.';
      q2.required = true;
      q2.conditionalLogic = {
        enabled: true,
        matchType: 'all',
        rules: [
          {
            id: generateId('cond'),
            sourceQuestionId: q1.id,
            operator: 'less_than',
            value: '4',
          },
        ],
      };
      const q3 = createQuestionByType('voice_response', 2, lang);
      q3.title = 'Share a quick voice takeaway from the event';
      q3.required = false;
      return {
        ...base,
        title: 'Event & Workshop Feedback',
        description: 'Anonymous post-event survey with conditional follow-up and voice notes.',
        anonymousMode: true,
        questions: [q1, q2, q3],
      };
    },
  },
  {
    id: 'campus_course',
    name: 'Course & Campus Experience',
    category: 'Education',
    description: 'Anonymous student feedback with linear scale, checkboxes, and voice suggestions.',
    anonymousDefault: true,
    buildForm: (ownerId, lang) => {
      const base = createBlankForm(ownerId, lang);
      const q1 = createQuestionByType('linear_scale', 0, lang);
      q1.title = 'How clearly were the concepts explained?';
      const q2 = createQuestionByType('checkboxes', 1, lang);
      q2.title = 'Which aspects helped you most?';
      q2.settings.choices = [
        'Live discussions',
        'Course materials',
        'Hands-on exercises',
        'Peer collaboration',
      ];
      const q3 = createQuestionByType('voice_response', 2, lang);
      q3.title = 'Share suggestions in English, Hindi, or both';
      q3.required = false;
      return {
        ...base,
        title: 'Course & Campus Experience Survey',
        description: 'Collect candid student feedback anonymously across spoken and written formats.',
        anonymousMode: true,
        questions: [q1, q2, q3],
      };
    },
  },
  {
    id: 'product_ux',
    name: 'Product & Service Review',
    category: 'Product',
    description: 'Branching product feedback form for teams and customers.',
    anonymousDefault: false,
    buildForm: (ownerId, lang) => {
      const base = createBlankForm(ownerId, lang);
      const q1 = createQuestionByType('multiple_choice', 0, lang);
      q1.title = 'Did you encounter any friction while using our product?';
      q1.settings.choices = ['Yes, something felt confusing', 'No, everything was smooth'];
      const q2 = createQuestionByType('voice_response', 1, lang);
      q2.title = 'Describe what felt confusing (voice or text)';
      q2.required = false;
      q2.conditionalLogic = {
        enabled: true,
        matchType: 'all',
        rules: [
          {
            id: generateId('cond'),
            sourceQuestionId: q1.id,
            operator: 'equals',
            value: 'Yes, something felt confusing',
          },
        ],
      };
      const q3 = createQuestionByType('rating_scale', 2, lang);
      q3.title = 'Rate overall ease of use';
      return {
        ...base,
        title: 'Product & Service Experience Feedback',
        description: 'Discover usability friction quickly with branching follow-ups and voice.',
        questions: [q1, q2, q3],
      };
    },
  },
];

export interface EvaluableAnswerInput {
  questionId?: string;
  textValue?: string;
  selectedChoices?: string[];
  numericValue?: number;
  dateValue?: string;
  audioDataUrl?: string;
  voiceDraft?: { audioDataUrl?: string };
}

function isAnswerProvided(ans?: EvaluableAnswerInput): boolean {
  if (!ans) return false;
  return Boolean(
    ans.audioDataUrl ||
      ans.voiceDraft?.audioDataUrl ||
      (typeof ans.textValue === 'string' && ans.textValue.trim().length > 0) ||
      (Array.isArray(ans.selectedChoices) && ans.selectedChoices.length > 0) ||
      typeof ans.numericValue === 'number' ||
      (typeof ans.dateValue === 'string' && ans.dateValue.trim().length > 0)
  );
}

function extractRuleComparableStrings(ans?: EvaluableAnswerInput): string[] {
  if (!ans) return [];
  const values: string[] = [];
  if (typeof ans.textValue === 'string' && ans.textValue.trim()) {
    values.push(ans.textValue.trim());
  }
  if (Array.isArray(ans.selectedChoices)) {
    for (const c of ans.selectedChoices) {
      if (typeof c === 'string' && c.trim()) values.push(c.trim());
    }
  }
  if (typeof ans.numericValue === 'number' && Number.isFinite(ans.numericValue)) {
    values.push(String(ans.numericValue));
  }
  if (typeof ans.dateValue === 'string' && ans.dateValue.trim()) {
    values.push(ans.dateValue.trim());
  }
  if (ans.audioDataUrl || ans.voiceDraft?.audioDataUrl) {
    values.push('[voice_recorded]');
  }
  return values;
}

export function evaluateConditionRule(
  rule: QuestionConditionRule,
  answersByQuestionId: Record<string, EvaluableAnswerInput | undefined>,
  visibleByQuestionId?: Record<string, boolean>
): boolean {
  if (visibleByQuestionId && visibleByQuestionId[rule.sourceQuestionId] === false) {
    // Hidden source questions do not hold active answers
    return rule.operator === 'is_not_answered' || rule.operator === 'not_equals';
  }

  const ans = answersByQuestionId[rule.sourceQuestionId];
  const answered = isAnswerProvided(ans);

  if (rule.operator === 'is_answered') return answered;
  if (rule.operator === 'is_not_answered') return !answered;

  const expected = (rule.value ?? '').trim();
  const actuals = extractRuleComparableStrings(ans);

  switch (rule.operator) {
    case 'equals':
      return actuals.some((a) => a.toLowerCase() === expected.toLowerCase());
    case 'not_equals':
      return !actuals.some((a) => a.toLowerCase() === expected.toLowerCase());
    case 'contains':
      return expected.length > 0 && actuals.some((a) => a.toLowerCase().includes(expected.toLowerCase()));
    case 'greater_than': {
      const targetNum = Number(expected);
      if (!Number.isFinite(targetNum) || typeof ans?.numericValue !== 'number') return false;
      return ans.numericValue > targetNum;
    }
    case 'less_than': {
      const targetNum = Number(expected);
      if (!Number.isFinite(targetNum) || typeof ans?.numericValue !== 'number') return false;
      return ans.numericValue < targetNum;
    }
    default:
      return true;
  }
}

export function evaluateQuestionVisibility(
  question: Question,
  answersByQuestionId: Record<string, EvaluableAnswerInput | undefined>,
  visibleByQuestionId?: Record<string, boolean>
): boolean {
  const logic: ConditionalLogicGroup | undefined = question.conditionalLogic;
  if (!logic || !logic.enabled || !Array.isArray(logic.rules) || logic.rules.length === 0) {
    return true;
  }

  const validRules = logic.rules.filter((r) => Boolean(r.sourceQuestionId));
  if (validRules.length === 0) return true;

  if (logic.matchType === 'any') {
    return validRules.some((rule) =>
      evaluateConditionRule(rule, answersByQuestionId, visibleByQuestionId)
    );
  }
  return validRules.every((rule) =>
    evaluateConditionRule(rule, answersByQuestionId, visibleByQuestionId)
  );
}

export function getVisibleQuestions(
  questions: Question[],
  answersByQuestionId: Record<string, EvaluableAnswerInput | undefined>
): Question[] {
  const sorted = [...questions].sort((a, b) => a.order - b.order);
  const visibleMap: Record<string, boolean> = {};
  const visibleList: Question[] = [];

  for (const q of sorted) {
    const isVisible = evaluateQuestionVisibility(q, answersByQuestionId, visibleMap);
    visibleMap[q.id] = isVisible;
    if (isVisible) {
      visibleList.push(q);
    }
  }
  return visibleList;
}

export function getConditionOperatorLabel(op: ConditionOperator): string {
  const map: Record<ConditionOperator, string> = {
    equals: 'equals',
    not_equals: 'does not equal',
    contains: 'contains',
    greater_than: 'is greater than',
    less_than: 'is less than',
    is_answered: 'is answered',
    is_not_answered: 'is not answered',
  };
  return map[op];
}

export function summarizeConditionLogic(
  question: Question,
  allQuestions: Question[]
): string | null {
  const logic = question.conditionalLogic;
  if (!logic?.enabled || !logic.rules.length) return null;
  const parts = logic.rules
    .map((rule) => {
      const idx = allQuestions.findIndex((q) => q.id === rule.sourceQuestionId);
      if (idx === -1) return null;
      const opLabel = getConditionOperatorLabel(rule.operator);
      const valPart =
        rule.operator === 'is_answered' || rule.operator === 'is_not_answered'
          ? ''
          : ` "${rule.value ?? ''}"`;
      return `Q${idx + 1} ${opLabel}${valPart}`;
    })
    .filter(Boolean);
  if (parts.length === 0) return null;
  const joiner = logic.matchType === 'any' ? ' OR ' : ' AND ';
  return parts.join(joiner);
}

export function getQuestionTypeLabel(type: QuestionType): string {
  const map: Record<QuestionType, string> = {
    short_answer: 'Short Answer',
    long_answer: 'Long Answer',
    multiple_choice: 'Multiple Choice',
    checkboxes: 'Checkboxes',
    dropdown: 'Dropdown',
    rating_scale: 'Rating Scale',
    linear_scale: 'Linear Scale',
    date: 'Date',
    voice_response: 'Voice Response',
  };
  return map[type];
}

export function getFormFontCss(font: FormFontFamily): string {
  switch (font) {
    case 'plus_jakarta':
      return "'Plus Jakarta Sans', system-ui, sans-serif";
    case 'dm_sans':
      return "'DM Sans', system-ui, sans-serif";
    case 'fraunces':
      return "'Fraunces', Georgia, serif";
    case 'bricolage':
      return "'Bricolage Grotesque', system-ui, sans-serif";
  }
}

export function getFormRadiusPx(radius: FormBorderRadius): string {
  switch (radius) {
    case 'none':
      return '2px';
    case 'sm':
      return '8px';
    case 'md':
      return '14px';
    case 'lg':
      return '22px';
    case 'full':
      return '28px';
  }
}

export function getPublishedFormUrl(slug: string): string {
  if (typeof window === 'undefined') return `#/f/${slug}`;
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/f/${slug}`;
}

function getLanguageDisplayLabel(lang: DetectedSpokenLanguage): string {
  switch (lang) {
    case 'en':
      return 'English';
    case 'hi':
      return 'Hindi';
    case 'en-hi-mixed':
      return 'Hinglish (EN-HI Mixed)';
    case 'pending':
      return 'Pending Detection';
    case 'unknown':
    default:
      return 'Undetermined';
  }
}

export function computeAnalytics(forms: Form[], responses: FormResponse[]): Analytics {
  const totalForms = forms.length;
  const activeForms = forms.filter((f) => f.status === 'published').length;
  const totalSubmissions = responses.length;
  const voiceSubmissionsCount = responses.filter((r) => r.hasVoiceResponses).length;
  const textOnlySubmissionsCount = responses.filter((r) => !r.hasVoiceResponses).length;
  const anonymousSubmissionsCount = responses.filter((r) => Boolean(r.isAnonymous)).length;
  const identifiedSubmissionsCount = totalSubmissions - anonymousSubmissionsCount;

  const formsWithResponses = forms.filter((f) =>
    responses.some((r) => r.formId === f.id)
  );
  const averageCompletionRate =
    formsWithResponses.length > 0
      ? Math.round(
          formsWithResponses.reduce((acc, f) => acc + (f.completionRate || 100), 0) /
            formsWithResponses.length
        )
      : 0;

  // Dynamic 7-day trend buckets anchored to current date
  const dayBuckets: Record<string, { total: number; voice: number; textOnly: number }> = {};
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    dayBuckets[label] = { total: 0, voice: 0, textOnly: 0 };
  }

  // Language distribution from real voice transcripts
  const langCounts: Partial<Record<DetectedSpokenLanguage, number>> = {};

  for (const resp of responses) {
    const d = new Date(resp.submittedAt);
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (dayBuckets[label]) {
      dayBuckets[label].total += 1;
      if (resp.hasVoiceResponses) dayBuckets[label].voice += 1;
      else dayBuckets[label].textOnly += 1;
    }

    for (const ans of resp.answers) {
      if (ans.voiceResponse) {
        const lang = ans.voiceResponse.transcript.originalLanguageDetected || 'unknown';
        langCounts[lang] = (langCounts[lang] ?? 0) + 1;
      }
    }
  }

  const trends = Object.entries(dayBuckets).map(([dateLabel, counts]) => ({
    dateLabel,
    ...counts,
  }));

  const languageDistribution = (Object.entries(langCounts) as Array<[DetectedSpokenLanguage, number]>)
    .map(([language, count]) => ({
      language,
      label: getLanguageDisplayLabel(language),
      count,
    }))
    .sort((a, b) => b.count - a.count);

  const formBreakdown = forms.map((form) => {
    const formResponses = responses.filter((r) => r.formId === form.id);
    const voiceResponses = formResponses.filter((r) => r.hasVoiceResponses).length;
    const textOnlyResponses = formResponses.length - voiceResponses;
    const anonymousResponses = formResponses.filter((r) => Boolean(r.isAnonymous)).length;
    return {
      formId: form.id,
      formTitle: form.title,
      anonymousMode: Boolean(form.anonymousMode),
      totalResponses: formResponses.length,
      voiceResponses,
      textOnlyResponses,
      anonymousResponses,
      completionRate: formResponses.length > 0 ? form.completionRate || 100 : 0,
    };
  });

  // Question-wise real response summaries (preserving choice counts, averages, and translated snippets)
  const questionSummaries: QuestionSummaryMetric[] = [];
  for (const form of forms) {
    const formResponses = responses.filter((r) => r.formId === form.id);
    if (formResponses.length === 0) continue;

    for (const question of form.questions) {
      const matchingAnswers = formResponses
        .map((r) => r.answers.find((a) => a.questionId === question.id))
        .filter((a): a is NonNullable<typeof a> => Boolean(a));

      let voiceCount = 0;
      let textCount = 0;
      let translatedCount = 0;
      const numericValues: number[] = [];
      const choiceCounts: Record<string, number> = {};
      const translatedSnippets: string[] = [];

      for (const ans of matchingAnswers) {
        if (ans.voiceResponse) {
          voiceCount += 1;
          const t = ans.voiceResponse.transcript;
          if (t.translatedText && t.translationStatus === 'Completed') {
            translatedCount += 1;
            if (translatedSnippets.length < 3) {
              translatedSnippets.push(t.translatedText);
            }
          } else if (t.originalText && translatedSnippets.length < 3) {
            translatedSnippets.push(t.originalText);
          }
        }
        if (ans.textValue?.trim()) {
          textCount += 1;
          if (question.type === 'voice_response' && translatedSnippets.length < 3) {
            translatedSnippets.push(ans.textValue.trim());
          }
        }
        if (typeof ans.numericValue === 'number' && Number.isFinite(ans.numericValue)) {
          numericValues.push(ans.numericValue);
        }
        if (Array.isArray(ans.selectedChoices)) {
          for (const choice of ans.selectedChoices) {
            choiceCounts[choice] = (choiceCounts[choice] ?? 0) + 1;
          }
        }
      }

      const hasChoices =
        question.type === 'multiple_choice' ||
        question.type === 'checkboxes' ||
        question.type === 'dropdown';

      const choiceOptions = question.settings.choices ?? Object.keys(choiceCounts);
      const totalAnsweredForQ = matchingAnswers.filter(
        (a) =>
          Boolean(a.voiceResponse) ||
          Boolean(a.textValue?.trim()) ||
          Boolean(a.selectedChoices?.length) ||
          typeof a.numericValue === 'number' ||
          Boolean(a.dateValue)
      ).length;

      const choiceBreakdown = hasChoices
        ? choiceOptions.map((c) => {
            const count = choiceCounts[c] ?? 0;
            return {
              choice: c,
              count,
              percentage: totalAnsweredForQ > 0 ? Math.round((count / totalAnsweredForQ) * 100) : 0,
            };
          })
        : undefined;

      const averageNumeric =
        numericValues.length > 0
          ? Number(
              (numericValues.reduce((sum, n) => sum + n, 0) / numericValues.length).toFixed(2)
            )
          : null;

      questionSummaries.push({
        formId: form.id,
        formTitle: form.title,
        questionId: question.id,
        questionTitle: question.title,
        questionType: question.type,
        totalAnswers: totalAnsweredForQ,
        voiceCount,
        textCount,
        translatedCount,
        averageNumeric,
        numericScaleMax: question.settings.scaleMax ?? (question.type === 'linear_scale' ? 10 : 5),
        choiceBreakdown,
        sampleTranslatedSnippets:
          translatedSnippets.length > 0 ? translatedSnippets : undefined,
      });
    }
  }

  return {
    totalForms,
    activeForms,
    totalSubmissions,
    voiceSubmissionsCount,
    textOnlySubmissionsCount,
    anonymousSubmissionsCount,
    identifiedSubmissionsCount,
    averageCompletionRate,
    trends,
    formBreakdown,
    languageDistribution,
    questionSummaries,
  };
}

export const DASHBOARD_THEMES: Array<{
  id: DashboardThemeId;
  name: string;
  subtitle: string;
  swatches: [string, string, string, string];
  isDark: boolean;
}> = [
  {
    id: 'classic',
    name: 'Blue & White',
    subtitle: 'Clean white surfaces with crisp blue accents',
    swatches: ['#F8FAFC', '#FFFFFF', '#2563EB', '#DBEAFE'],
    isDark: false,
  },
  {
    id: 'soft',
    name: 'Soft Slate',
    subtitle: 'Airy sky tint & rounded editorial cards',
    swatches: ['#F1F5FE', '#FFFFFF', '#1D4ED8', '#93C5FD'],
    isDark: false,
  },
  {
    id: 'midnight',
    name: 'Midnight',
    subtitle: 'Deep slate dark mode with bright blue contrast',
    swatches: ['#0F172A', '#1E293B', '#60A5FA', '#38BDF8'],
    isDark: true,
  },
  {
    id: 'playful',
    name: 'Warm Studio',
    subtitle: 'Warm cream, coral & teal highlights',
    swatches: ['#FFFDF8', '#F6EFE2', '#D45D3A', '#0EA5E9'],
    isDark: false,
  },
];
