import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  Send,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { Form, Question } from '../../types/voicyy';
import {
  DEFAULT_SUBMISSION_SETTINGS,
  getFormFontCss,
  getFormRadiusPx,
  getVisibleQuestions,
} from '../../utils/formHelpers';
import { formatDuration } from '../../services/audioRecorderService';
import { CapturedVoiceDraft, VoiceResponseRecorder } from './VoiceResponseRecorder';
import { useApp } from '../../context/AppContext';
import { apiClient, PublicFormPayload, PublicSubmitAnswer } from '../../services/apiClient';

interface DraftAnswer {
  questionId: string;
  textValue?: string;
  selectedChoices?: string[];
  numericValue?: number;
  dateValue?: string;
  voiceDraft?: CapturedVoiceDraft;
  phase3ConsentGiven?: boolean;
  timeSpentSeconds?: number;
}

interface RespondentFormViewProps {
  form: Form | PublicFormPayload;
  isPreview?: boolean;
  onExit: () => void;
}

export const RespondentFormView: React.FC<RespondentFormViewProps> = ({
  form,
  isPreview = false,
  onExit,
}) => {
  const { user, pushToast, refreshWorkspace } = useApp();

  const [stage, setStage] = useState<'welcome' | 'questions' | 'submitted'>(() =>
    form.theme.showWelcomeScreen ? 'welcome' : 'questions'
  );
  const [currentQuestionId, setCurrentQuestionId] = useState<string>(
    () => form.questions[0]?.id ?? ''
  );
  const [respondentName, setRespondentName] = useState('');
  const [answersMap, setAnswersMap] = useState<Record<string, DraftAnswer>>({});
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [autoSubmittedNotice, setAutoSubmittedNotice] = useState(false);

  const isAnonymous = Boolean(form.anonymousMode);
  const submissionSettings = {
    ...DEFAULT_SUBMISSION_SETTINGS,
    ...(form.submissionSettings ?? {}),
  };

  // Timer state
  const [entireFormRemaining, setEntireFormRemaining] = useState<number>(
    form.timerSettings.entireFormDurationSeconds
  );
  const [questionRemainingMap, setQuestionRemainingMap] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const q of form.questions) {
      map[q.id] =
        q.settings.perQuestionTimerSeconds ?? form.timerSettings.defaultQuestionDurationSeconds;
    }
    return map;
  });
  const totalElapsedRef = useRef<number>(0);
  const hasSubmittedRef = useRef<boolean>(false);

  // Dynamic conditional branching: only questions visible under current answers
  const visibleQuestions = useMemo(
    () => getVisibleQuestions(form.questions, answersMap),
    [form.questions, answersMap]
  );

  const currentIdx = useMemo(() => {
    if (visibleQuestions.length === 0) return -1;
    const found = visibleQuestions.findIndex((q) => q.id === currentQuestionId);
    return found >= 0 ? found : 0;
  }, [currentQuestionId, visibleQuestions]);

  const currentQuestion: Question | undefined =
    currentIdx >= 0 ? visibleQuestions[currentIdx] : undefined;

  useEffect(() => {
    if (currentQuestion && currentQuestion.id !== currentQuestionId) {
      setCurrentQuestionId(currentQuestion.id);
    }
  }, [currentQuestion, currentQuestionId]);

  const theme = form.theme;
  const radiusPx = getFormRadiusPx(theme.borderRadius);
  const fontFamilyCss = getFormFontCss(theme.fontFamily);

  const buildPublicAnswers = useCallback((): PublicSubmitAnswer[] => {
    return visibleQuestions.map((q) => {
      const existing = answersMap[q.id];
      if (!existing) {
        return { questionId: q.id };
      }
      return {
        questionId: q.id,
        textValue: existing.textValue,
        selectedChoices: existing.selectedChoices,
        numericValue: existing.numericValue,
        dateValue: existing.dateValue,
        timeSpentSeconds: existing.timeSpentSeconds,
        audioDataUrl: existing.voiceDraft?.audioDataUrl,
        durationSeconds: existing.voiceDraft?.durationSeconds,
        phase3ConsentGiven: existing.phase3ConsentGiven,
      };
    });
  }, [answersMap, visibleQuestions]);

  const finalizeSubmit = useCallback(
    async (autoSubmitted = false) => {
      if (hasSubmittedRef.current) return;
      hasSubmittedRef.current = true;
      setSubmitError(null);

      if (isPreview) {
        pushToast('Preview completed (preview responses are not saved)', 'info');
        setAutoSubmittedNotice(autoSubmitted);
        setStage('submitted');
        return;
      }

      setSubmitting(true);
      try {
        const answers = buildPublicAnswers();
        const result = await apiClient.submitPublicForm(form.publishedSlug || form.id, {
          respondentIdentifier: isAnonymous
            ? 'Anonymous Respondent'
            : respondentName.trim() || 'Anonymous Respondent',
          completionTimeSeconds: Math.max(1, totalElapsedRef.current),
          autoSubmittedByTimer: autoSubmitted,
          answers,
        });

        if (user) {
          void refreshWorkspace();
        }

        pushToast(
          autoSubmitted
            ? 'Time expired — your captured responses were submitted automatically.'
            : result.voiceResponsesQueued > 0
            ? 'Response submitted! Audio uploaded and transcription queued.'
            : 'Response submitted successfully!',
          autoSubmitted ? 'warning' : 'success'
        );
        setAutoSubmittedNotice(autoSubmitted);
        setStage('submitted');
      } catch (err) {
        hasSubmittedRef.current = false;
        const msg = err instanceof Error ? err.message : 'Unable to submit response.';
        setSubmitError(msg);
        pushToast(msg, 'warning');
      } finally {
        setSubmitting(false);
      }
    },
    [
      buildPublicAnswers,
      form.id,
      form.publishedSlug,
      isAnonymous,
      isPreview,
      pushToast,
      refreshWorkspace,
      respondentName,
      user,
    ]
  );

  // Elapsed time + Timer countdown loop when in 'questions' stage
  useEffect(() => {
    if (stage !== 'questions') return;

    const interval = window.setInterval(() => {
      totalElapsedRef.current += 1;

      if (form.timerSettings.mode === 'entire_form') {
        setEntireFormRemaining((prev) => {
          if (prev <= 1) {
            if (form.timerSettings.autoSubmitOnExpiry) {
              void finalizeSubmit(true);
            }
            return 0;
          }
          return prev - 1;
        });
      }

      if (form.timerSettings.mode === 'per_question' && currentQuestion) {
        setQuestionRemainingMap((prev) => {
          const curr = prev[currentQuestion.id] ?? 60;
          if (curr <= 1) {
            if (form.timerSettings.autoSubmitOnExpiry) {
              if (currentIdx >= 0 && currentIdx < visibleQuestions.length - 1) {
                setCurrentQuestionId(visibleQuestions[currentIdx + 1].id);
                setValidationError(null);
              } else {
                void finalizeSubmit(true);
              }
            }
            return { ...prev, [currentQuestion.id]: 0 };
          }
          return { ...prev, [currentQuestion.id]: curr - 1 };
        });
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [
    currentIdx,
    currentQuestion,
    finalizeSubmit,
    form.timerSettings.autoSubmitOnExpiry,
    form.timerSettings.mode,
    stage,
    visibleQuestions,
  ]);

  const updateAnswer = (q: Question, patch: Partial<DraftAnswer>) => {
    setValidationError(null);
    setSubmitError(null);
    setAnswersMap((prev) => {
      const curr = prev[q.id] ?? { questionId: q.id };
      return {
        ...prev,
        [q.id]: {
          ...curr,
          ...patch,
        },
      };
    });
  };

  const validateCurrentQuestion = (): boolean => {
    if (!currentQuestion) return true;
    const ans = answersMap[currentQuestion.id];

    if (currentQuestion.required) {
      if (currentQuestion.type === 'voice_response') {
        const hasVoice = Boolean(ans?.voiceDraft);
        const hasText = Boolean(ans?.textValue?.trim());
        if (!hasVoice && !hasText) {
          setValidationError(
            'Please record a voice response (or enter text if permitted) to continue.'
          );
          return false;
        }
      } else if (
        currentQuestion.type === 'short_answer' ||
        currentQuestion.type === 'long_answer'
      ) {
        if (!ans?.textValue?.trim()) {
          setValidationError('This question requires a written answer.');
          return false;
        }
      } else if (
        currentQuestion.type === 'multiple_choice' ||
        currentQuestion.type === 'dropdown'
      ) {
        if (!ans?.selectedChoices?.length) {
          setValidationError('Please select an option to continue.');
          return false;
        }
      } else if (currentQuestion.type === 'checkboxes') {
        const count = ans?.selectedChoices?.length ?? 0;
        const min = currentQuestion.settings.minSelections ?? 1;
        if (count < min) {
          setValidationError(`Please select at least ${min} option(s).`);
          return false;
        }
      } else if (
        currentQuestion.type === 'rating_scale' ||
        currentQuestion.type === 'linear_scale'
      ) {
        if (typeof ans?.numericValue !== 'number') {
          setValidationError('Please select a rating value.');
          return false;
        }
      } else if (currentQuestion.type === 'date') {
        if (!ans?.dateValue) {
          setValidationError('Please choose a date.');
          return false;
        }
      }
    }

    if (
      (currentQuestion.type === 'short_answer' || currentQuestion.type === 'long_answer') &&
      ans?.textValue &&
      currentQuestion.settings.validationPattern
    ) {
      try {
        const regex = new RegExp(currentQuestion.settings.validationPattern);
        if (!regex.test(ans.textValue)) {
          setValidationError(
            currentQuestion.settings.validationMessage || 'Input does not match the required format.'
          );
          return false;
        }
      } catch {
        // Ignore invalid admin regex safely
      }
    }

    if (currentQuestion.type === 'checkboxes' && currentQuestion.settings.maxSelections) {
      const count = ans?.selectedChoices?.length ?? 0;
      if (count > currentQuestion.settings.maxSelections) {
        setValidationError(
          `Please select no more than ${currentQuestion.settings.maxSelections} options.`
        );
        return false;
      }
    }

    return true;
  };

  const handleNext = () => {
    if (submitting) return;
    if (!validateCurrentQuestion()) return;
    if (currentIdx >= 0 && currentIdx < visibleQuestions.length - 1) {
      setCurrentQuestionId(visibleQuestions[currentIdx + 1].id);
      setValidationError(null);
    } else {
      void finalizeSubmit(false);
    }
  };

  const handlePrev = () => {
    if (submitting || !submissionSettings.allowBackNavigation) return;
    setValidationError(null);
    if (currentIdx > 0) {
      setCurrentQuestionId(visibleQuestions[currentIdx - 1].id);
    }
  };

  const buttonStyleObj = useMemo(() => {
    if (theme.buttonStyle === 'outline') {
      return {
        backgroundColor: 'transparent',
        color: theme.primaryColor,
        border: `1.5px solid ${theme.primaryColor}`,
        borderRadius: radiusPx,
      };
    }
    if (theme.buttonStyle === 'soft') {
      return {
        backgroundColor: `${theme.primaryColor}22`,
        color: theme.primaryColor,
        border: '1px solid transparent',
        borderRadius: radiusPx,
      };
    }
    return {
      backgroundColor: theme.primaryColor,
      color: '#FFFFFF',
      border: '1px solid transparent',
      borderRadius: radiusPx,
    };
  }, [radiusPx, theme.buttonStyle, theme.primaryColor]);

  const cardStyleObj: React.CSSProperties = {
    backgroundColor: theme.cardBackgroundColor,
    color: theme.textColor,
    borderRadius: radiusPx,
    border:
      theme.cardAppearance === 'minimal' ? 'none' : `1px solid rgba(128, 128, 128, 0.22)`,
    boxShadow:
      theme.cardAppearance === 'elevated' ? '0 12px 32px rgba(0, 0, 0, 0.08)' : 'none',
  };

  const activeRemaining =
    form.timerSettings.mode === 'entire_form'
      ? entireFormRemaining
      : form.timerSettings.mode === 'per_question' && currentQuestion
      ? questionRemainingMap[currentQuestion.id] ?? 0
      : null;

  const isTimerWarning =
    activeRemaining !== null &&
    activeRemaining > 0 &&
    activeRemaining <= form.timerSettings.warningThresholdSeconds;

  const isTimerExpired = activeRemaining !== null && activeRemaining === 0;

  const progressPct =
    visibleQuestions.length > 0 && currentIdx >= 0
      ? Math.round(((currentIdx + 1) / visibleQuestions.length) * 100)
      : 100;

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        backgroundColor: theme.backgroundColor,
        color: theme.textColor,
        fontFamily: fontFamilyCss,
      }}
    >
      <header className="px-4 sm:px-8 py-4 flex items-center justify-between gap-4 border-b border-black/10 dark:border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-bold tracking-tight text-sm whitespace-nowrap">VOICYY</span>
          <span className="opacity-35" aria-hidden="true">
            ·
          </span>
          <span className="text-xs opacity-75 truncate">{form.title}</span>
          {isAnonymous && (
            <>
              <span className="opacity-35 hidden sm:inline" aria-hidden="true">
                ·
              </span>
              <span
                className="hidden sm:inline-flex items-center gap-1 text-xs font-medium"
                style={{ color: theme.primaryColor }}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Anonymous
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {stage === 'questions' && activeRemaining !== null && (
            <div
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono-tabular font-semibold border"
              style={{
                borderRadius: '8px',
                borderColor:
                  isTimerWarning || isTimerExpired ? '#DC2626' : 'rgba(128,128,128,0.28)',
                color: isTimerWarning || isTimerExpired ? '#DC2626' : theme.textColor,
                backgroundColor:
                  isTimerWarning || isTimerExpired ? 'rgba(220,38,38,0.08)' : 'transparent',
              }}
              aria-live="polite"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                {form.timerSettings.mode === 'per_question' ? 'Q Timer: ' : 'Time Left: '}
                {formatDuration(activeRemaining)}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-black/15 dark:border-white/20 hover:opacity-80"
            style={{ borderRadius: radiusPx }}
          >
            <X className="w-3.5 h-3.5" />
            {isPreview ? 'Exit Preview' : user ? 'Back to Workspace' : 'Exit Form'}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-2xl">
          {/* WELCOME SCREEN */}
          {stage === 'welcome' && (
            <section className="p-7 sm:p-10 space-y-6" style={cardStyleObj}>
              <div className="space-y-3">
                <p
                  className="text-xs font-semibold tracking-wide"
                  style={{ color: theme.primaryColor }}
                >
                  Multilingual Feedback · {form.questions.length} Questions
                  {isAnonymous ? ' · Anonymous Mode' : ''}
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold leading-tight text-balance">
                  {theme.welcomeTitle || form.title}
                </h1>
                <p className="text-sm sm:text-base opacity-80 leading-relaxed">
                  {theme.welcomeSubtitle || form.description}
                </p>
              </div>

              {form.timerSettings.mode !== 'none' && (
                <div
                  className="p-3.5 border text-xs flex items-center gap-2.5"
                  style={{
                    borderColor: 'rgba(128,128,128,0.22)',
                    borderRadius: '10px',
                  }}
                >
                  <Clock className="w-4 h-4 shrink-0" style={{ color: theme.primaryColor }} />
                  <span>
                    {form.timerSettings.mode === 'entire_form'
                      ? `Timed session: ${Math.floor(
                          form.timerSettings.entireFormDurationSeconds / 60
                        )}m ${form.timerSettings.entireFormDurationSeconds % 60}s total.`
                      : `Each question has an individual timer (approx. ${form.timerSettings.defaultQuestionDurationSeconds}s).`}
                    {form.timerSettings.autoSubmitOnExpiry
                      ? ' Auto-submits when time expires.'
                      : ''}
                  </span>
                </div>
              )}

              {isAnonymous ? (
                <div
                  className="p-4 border text-xs flex items-start gap-2.5 leading-relaxed"
                  style={{
                    borderColor: `${theme.primaryColor}55`,
                    backgroundColor: `${theme.primaryColor}0D`,
                    borderRadius: '10px',
                  }}
                >
                  <ShieldCheck
                    className="w-4 h-4 shrink-0 mt-0.5"
                    style={{ color: theme.primaryColor }}
                  />
                  <div>
                    <strong className="block mb-0.5">Anonymous Feedback Enabled</strong>
                    <span className="opacity-85">
                      We do not ask for or store your name, email, or account identifier. Please avoid
                      sharing personally identifying details in your spoken or written response if you
                      wish to remain anonymous.
                    </span>
                  </div>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="respondent-name-input"
                    className="block text-xs font-medium opacity-75 mb-1.5"
                  >
                    Your Name or Identifier (optional)
                  </label>
                  <input
                    id="respondent-name-input"
                    type="text"
                    value={respondentName}
                    onChange={(e) => setRespondentName(e.target.value)}
                    placeholder="e.g., Aisha Sharma or Team Ops"
                    className="w-full px-3.5 py-2.5 text-sm border bg-transparent focus:outline-none"
                    style={{
                      borderColor: 'rgba(128,128,128,0.28)',
                      borderRadius: '10px',
                    }}
                  />
                </div>
              )}

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (visibleQuestions.length > 0) {
                      setCurrentQuestionId(visibleQuestions[0].id);
                      setStage('questions');
                    } else {
                      void finalizeSubmit(false);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold cursor-pointer transition-opacity hover:opacity-90"
                  style={buttonStyleObj}
                >
                  {theme.welcomeCtaText || 'Start'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </section>
          )}

          {/* QUESTION FLOW */}
          {stage === 'questions' && currentQuestion && (
            <section className="space-y-4">
              {isAnonymous && (
                <div
                  className="px-3.5 py-2 border text-xs flex items-center gap-2"
                  style={{
                    borderColor: `${theme.primaryColor}40`,
                    backgroundColor: `${theme.primaryColor}0A`,
                    borderRadius: '10px',
                  }}
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: theme.primaryColor }} />
                  <span className="opacity-85">
                    Anonymous feedback mode — no name, email, or account metadata is collected.
                  </span>
                </div>
              )}

              {submissionSettings.showProgressBar && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs opacity-75 tabular-nums">
                    <span>
                      Question {currentIdx + 1} of {visibleQuestions.length}
                    </span>
                    <span>{progressPct}% complete</span>
                  </div>
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'rgba(128,128,128,0.18)' }}
                  >
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${progressPct}%`,
                        backgroundColor: theme.primaryColor,
                      }}
                    />
                  </div>
                </div>
              )}

              {isTimerWarning && (
                <div
                  className="p-3 text-xs font-medium flex items-center gap-2 border"
                  style={{
                    borderColor: '#DC2626',
                    backgroundColor: 'rgba(220,38,38,0.08)',
                    color: '#DC2626',
                    borderRadius: '10px',
                  }}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Less than {form.timerSettings.warningThresholdSeconds} seconds remaining
                    {form.timerSettings.autoSubmitOnExpiry
                      ? ' — answers will submit automatically on expiry.'
                      : '.'}
                  </span>
                </div>
              )}

              <div className="p-6 sm:p-8 space-y-6" style={cardStyleObj}>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-medium opacity-70">
                    <span>Question {currentIdx + 1}</span>
                    {currentQuestion.required ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span style={{ color: theme.primaryColor }}>Required</span>
                      </>
                    ) : (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Optional</span>
                      </>
                    )}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold leading-snug">
                    {currentQuestion.title}
                  </h2>
                  {currentQuestion.description && (
                    <p className="text-sm opacity-75 leading-relaxed">
                      {currentQuestion.description}
                    </p>
                  )}
                </div>

                <div>
                  {currentQuestion.type === 'voice_response' &&
                    currentQuestion.settings.voice && (
                      <div className="space-y-3">
                        <VoiceResponseRecorder
                          settings={currentQuestion.settings.voice}
                          theme={theme}
                          value={answersMap[currentQuestion.id]?.voiceDraft}
                          textFallbackValue={answersMap[currentQuestion.id]?.textValue ?? ''}
                          onChangeVoice={(vd) =>
                            updateAnswer(currentQuestion, { voiceDraft: vd })
                          }
                          onChangeTextFallback={(txt) =>
                            updateAnswer(currentQuestion, { textValue: txt })
                          }
                        />

                        {answersMap[currentQuestion.id]?.voiceDraft && (
                          <label
                            className="flex items-start gap-2.5 p-3 border text-xs cursor-pointer"
                            style={{
                              borderColor: 'rgba(128,128,128,0.22)',
                              borderRadius: '10px',
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(
                                answersMap[currentQuestion.id]?.phase3ConsentGiven
                              )}
                              onChange={(e) =>
                                updateAnswer(currentQuestion, {
                                  phase3ConsentGiven: e.target.checked,
                                })
                              }
                              className="mt-0.5 w-3.5 h-3.5 shrink-0"
                            />
                            <span className="opacity-75 leading-relaxed">
                              Optional future-research consent: allow this audio recording to be
                              included if automated voice emotion analysis is enabled in a future
                              phase (currently inactive).
                            </span>
                          </label>
                        )}
                      </div>
                    )}

                  {currentQuestion.type === 'short_answer' && (
                    <input
                      type="text"
                      value={answersMap[currentQuestion.id]?.textValue ?? ''}
                      onChange={(e) =>
                        updateAnswer(currentQuestion, { textValue: e.target.value })
                      }
                      placeholder={currentQuestion.settings.placeholder || 'Your answer...'}
                      className="w-full px-4 py-3 text-sm border bg-transparent focus:outline-none"
                      style={{
                        borderColor: 'rgba(128,128,128,0.28)',
                        borderRadius: '10px',
                      }}
                    />
                  )}

                  {currentQuestion.type === 'long_answer' && (
                    <textarea
                      rows={5}
                      value={answersMap[currentQuestion.id]?.textValue ?? ''}
                      onChange={(e) =>
                        updateAnswer(currentQuestion, { textValue: e.target.value })
                      }
                      placeholder={
                        currentQuestion.settings.placeholder || 'Write your detailed response...'
                      }
                      className="w-full px-4 py-3 text-sm border bg-transparent focus:outline-none"
                      style={{
                        borderColor: 'rgba(128,128,128,0.28)',
                        borderRadius: '10px',
                      }}
                    />
                  )}

                  {currentQuestion.type === 'multiple_choice' && (
                    <div className="space-y-2.5">
                      {(currentQuestion.settings.choices ?? []).map((choice, idx) => {
                        const selected =
                          answersMap[currentQuestion.id]?.selectedChoices?.[0] === choice;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() =>
                              updateAnswer(currentQuestion, { selectedChoices: [choice] })
                            }
                            className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-sm border transition-colors cursor-pointer"
                            style={{
                              borderColor: selected
                                ? theme.primaryColor
                                : 'rgba(128,128,128,0.25)',
                              backgroundColor: selected
                                ? `${theme.primaryColor}14`
                                : 'transparent',
                              borderRadius: '10px',
                            }}
                          >
                            <span>{choice}</span>
                            {selected && (
                              <Check className="w-4 h-4 shrink-0" style={{ color: theme.primaryColor }} />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {currentQuestion.type === 'checkboxes' && (
                    <div className="space-y-2.5">
                      {(currentQuestion.settings.choices ?? []).map((choice, idx) => {
                        const currentChoices =
                          answersMap[currentQuestion.id]?.selectedChoices ?? [];
                        const selected = currentChoices.includes(choice);
                        const toggle = () => {
                          const next = selected
                            ? currentChoices.filter((c) => c !== choice)
                            : [...currentChoices, choice];
                          updateAnswer(currentQuestion, { selectedChoices: next });
                        };
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={toggle}
                            className="w-full flex items-center gap-3 px-4 py-3 text-left text-sm border transition-colors cursor-pointer"
                            style={{
                              borderColor: selected
                                ? theme.primaryColor
                                : 'rgba(128,128,128,0.25)',
                              backgroundColor: selected
                                ? `${theme.primaryColor}14`
                                : 'transparent',
                              borderRadius: '10px',
                            }}
                          >
                            <span
                              className="w-4 h-4 rounded border flex items-center justify-center shrink-0"
                              style={{
                                borderColor: selected
                                  ? theme.primaryColor
                                  : 'rgba(128,128,128,0.4)',
                                backgroundColor: selected ? theme.primaryColor : 'transparent',
                                color: '#FFFFFF',
                              }}
                            >
                              {selected && <Check className="w-3 h-3" />}
                            </span>
                            <span>{choice}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {currentQuestion.type === 'dropdown' && (
                    <select
                      value={answersMap[currentQuestion.id]?.selectedChoices?.[0] ?? ''}
                      onChange={(e) =>
                        updateAnswer(currentQuestion, {
                          selectedChoices: e.target.value ? [e.target.value] : [],
                        })
                      }
                      className="w-full px-4 py-3 text-sm border bg-transparent focus:outline-none"
                      style={{
                        borderColor: 'rgba(128,128,128,0.28)',
                        borderRadius: '10px',
                        color: theme.textColor,
                      }}
                    >
                      <option value="">Select an option...</option>
                      {(currentQuestion.settings.choices ?? []).map((choice, idx) => (
                        <option key={idx} value={choice} style={{ color: '#0F172A' }}>
                          {choice}
                        </option>
                      ))}
                    </select>
                  )}

                  {currentQuestion.type === 'rating_scale' && (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {Array.from(
                          { length: currentQuestion.settings.scaleMax ?? 5 },
                          (_, i) => i + 1
                        ).map((val) => {
                          const currentVal = answersMap[currentQuestion.id]?.numericValue ?? 0;
                          const active = val <= currentVal;
                          return (
                            <button
                              key={val}
                              type="button"
                              onClick={() =>
                                updateAnswer(currentQuestion, { numericValue: val })
                              }
                              className="p-2.5 border transition-colors cursor-pointer"
                              style={{
                                borderColor: active
                                  ? theme.primaryColor
                                  : 'rgba(128,128,128,0.25)',
                                backgroundColor: active
                                  ? `${theme.primaryColor}16`
                                  : 'transparent',
                                borderRadius: '10px',
                              }}
                              aria-label={`Rate ${val} out of ${
                                currentQuestion.settings.scaleMax ?? 5
                              }`}
                            >
                              <Star
                                className="w-6 h-6"
                                style={{
                                  color: active ? theme.primaryColor : 'rgba(128,128,128,0.45)',
                                  fill: active ? theme.primaryColor : 'none',
                                }}
                              />
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex justify-between text-xs opacity-65">
                        <span>{currentQuestion.settings.scaleMinLabel}</span>
                        <span>{currentQuestion.settings.scaleMaxLabel}</span>
                      </div>
                    </div>
                  )}

                  {currentQuestion.type === 'linear_scale' && (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {Array.from(
                          {
                            length:
                              (currentQuestion.settings.scaleMax ?? 10) -
                              (currentQuestion.settings.scaleMin ?? 1) +
                              1,
                          },
                          (_, i) => (currentQuestion.settings.scaleMin ?? 1) + i
                        ).map((val) => {
                          const selected = answersMap[currentQuestion.id]?.numericValue === val;
                          return (
                            <button
                              key={val}
                              type="button"
                              onClick={() =>
                                updateAnswer(currentQuestion, { numericValue: val })
                              }
                              className="w-10 h-10 text-sm font-mono-tabular font-semibold border transition-colors cursor-pointer"
                              style={{
                                borderColor: selected
                                  ? theme.primaryColor
                                  : 'rgba(128,128,128,0.28)',
                                backgroundColor: selected ? theme.primaryColor : 'transparent',
                                color: selected ? '#FFFFFF' : theme.textColor,
                                borderRadius: '10px',
                              }}
                            >
                              {val}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex justify-between text-xs opacity-65">
                        <span>{currentQuestion.settings.scaleMinLabel}</span>
                        <span>{currentQuestion.settings.scaleMaxLabel}</span>
                      </div>
                    </div>
                  )}

                  {currentQuestion.type === 'date' && (
                    <input
                      type="date"
                      value={answersMap[currentQuestion.id]?.dateValue ?? ''}
                      onChange={(e) =>
                        updateAnswer(currentQuestion, { dateValue: e.target.value })
                      }
                      className="px-4 py-3 text-sm font-mono-tabular border bg-transparent focus:outline-none"
                      style={{
                        borderColor: 'rgba(128,128,128,0.28)',
                        borderRadius: '10px',
                        color: theme.textColor,
                      }}
                    />
                  )}
                </div>

                {validationError && (
                  <p className="text-xs font-medium" style={{ color: '#DC2626' }}>
                    {validationError}
                  </p>
                )}

                {submitError && (
                  <p className="text-xs font-medium" style={{ color: '#DC2626' }}>
                    {submitError}
                  </p>
                )}

                <div className="flex items-center justify-between gap-3 pt-4 border-t border-black/10 dark:border-white/10">
                  {submissionSettings.allowBackNavigation ? (
                    <button
                      type="button"
                      onClick={handlePrev}
                      disabled={currentIdx <= 0 || submitting}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border border-black/15 dark:border-white/20 disabled:opacity-35 cursor-pointer"
                      style={{ borderRadius: radiusPx }}
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Previous
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="button"
                    onClick={handleNext}
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-60"
                    style={buttonStyleObj}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Uploading & Submitting...
                      </>
                    ) : currentIdx === visibleQuestions.length - 1 ? (
                      <>
                        <Send className="w-4 h-4" />
                        Submit Feedback
                      </>
                    ) : (
                      <>
                        Next
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* THANK YOU SCREEN */}
          {stage === 'submitted' && (
            <section className="p-8 sm:p-10 text-center space-y-5" style={cardStyleObj}>
              <div
                className="w-12 h-12 rounded-full mx-auto flex items-center justify-center"
                style={{
                  backgroundColor: `${theme.primaryColor}1A`,
                  color: theme.primaryColor,
                }}
              >
                <CheckCircle2 className="w-6 h-6" />
              </div>

              <div className="space-y-2">
                <h2 className="text-2xl font-bold">{theme.thankYouTitle}</h2>
                <p className="text-sm opacity-80 max-w-md mx-auto leading-relaxed">
                  {theme.thankYouMessage}
                </p>
                {autoSubmittedNotice && (
                  <p className="text-xs font-medium" style={{ color: theme.primaryColor }}>
                    Submitted automatically when the session timer expired.
                  </p>
                )}
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onExit}
                  className="px-5 py-2.5 text-sm font-semibold cursor-pointer"
                  style={buttonStyleObj}
                >
                  {isPreview ? 'Return to Editor' : user ? 'Back to Dashboard' : 'Close'}
                </button>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
};
