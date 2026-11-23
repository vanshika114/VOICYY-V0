import React, { useState } from 'react';
import { Clock, GitBranch, Languages, Mic, Plus, Settings2, Trash2 } from 'lucide-react';
import {
  ConditionOperator,
  OutputLanguage,
  Question,
  QuestionConditionRule,
  TimerMode,
  TimerSettings,
  VoiceSettings,
} from '../../types/voicyy';
import {
  generateId,
  getQuestionTypeLabel,
  summarizeConditionLogic,
} from '../../utils/formHelpers';

interface QuestionSettingsPanelProps {
  selectedQuestion: Question | null;
  allQuestions: Question[];
  timerSettings: TimerSettings;
  onUpdateQuestion: (updated: Question) => void;
  onUpdateTimer: (updated: TimerSettings) => void;
}

export const QuestionSettingsPanel: React.FC<QuestionSettingsPanelProps> = ({
  selectedQuestion,
  allQuestions,
  timerSettings,
  onUpdateQuestion,
  onUpdateTimer,
}) => {
  const [activeTab, setActiveTab] = useState<'question' | 'logic' | 'timer'>('question');

  const updateSettings = (patch: Partial<Question['settings']>) => {
    if (!selectedQuestion) return;
    onUpdateQuestion({
      ...selectedQuestion,
      settings: {
        ...selectedQuestion.settings,
        ...patch,
      },
    });
  };

  const updateVoiceSettings = (patch: Partial<VoiceSettings>) => {
    if (!selectedQuestion) return;
    const currentVoice: VoiceSettings = selectedQuestion.settings.voice ?? {
      enabled: true,
      allowTextAlternative: true,
      minDurationSeconds: 2,
      maxDurationSeconds: 120,
      allowPlaybackBeforeSubmit: true,
      allowReRecord: true,
      enableTranscription: true,
      enableTranslatedCaptions: true,
      outputLanguage: 'en',
      autoDetectLanguage: true,
    };
    updateSettings({
      voice: {
        ...currentVoice,
        ...patch,
      },
    });
  };

  const handleChoiceChange = (idx: number, val: string) => {
    if (!selectedQuestion?.settings.choices) return;
    const next = [...selectedQuestion.settings.choices];
    next[idx] = val;
    updateSettings({ choices: next });
  };

  const handleAddChoice = () => {
    const existing = selectedQuestion?.settings.choices ?? [];
    updateSettings({ choices: [...existing, `Option ${existing.length + 1}`] });
  };

  const handleRemoveChoice = (idx: number) => {
    const existing = selectedQuestion?.settings.choices ?? [];
    if (existing.length <= 1) return;
    updateSettings({ choices: existing.filter((_, i) => i !== idx) });
  };

  // Conditional Logic helpers (only reference questions earlier in order)
  const earlierQuestions = selectedQuestion
    ? allQuestions.filter((q) => q.order < selectedQuestion.order)
    : [];

  const currentLogic = selectedQuestion?.conditionalLogic ?? {
    enabled: false,
    matchType: 'all' as const,
    rules: [],
  };

  const updateConditionalLogic = (next: typeof currentLogic) => {
    if (!selectedQuestion) return;
    onUpdateQuestion({
      ...selectedQuestion,
      conditionalLogic: next,
    });
  };

  const handleAddConditionRule = () => {
    if (earlierQuestions.length === 0) return;
    const firstSource = earlierQuestions[0];
    const defaultVal =
      firstSource.settings.choices?.[0] ??
      (firstSource.type === 'rating_scale' || firstSource.type === 'linear_scale'
        ? String(firstSource.settings.scaleMin ?? 1)
        : '');
    const newRule: QuestionConditionRule = {
      id: generateId('cond'),
      sourceQuestionId: firstSource.id,
      operator: 'equals',
      value: defaultVal,
    };
    updateConditionalLogic({
      ...currentLogic,
      enabled: true,
      rules: [...currentLogic.rules, newRule],
    });
  };

  const handleUpdateRule = (ruleId: string, patch: Partial<QuestionConditionRule>) => {
    updateConditionalLogic({
      ...currentLogic,
      rules: currentLogic.rules.map((r) => (r.id === ruleId ? { ...r, ...patch } : r)),
    });
  };

  const handleRemoveRule = (ruleId: string) => {
    const remaining = currentLogic.rules.filter((r) => r.id !== ruleId);
    updateConditionalLogic({
      ...currentLogic,
      enabled: remaining.length > 0 ? currentLogic.enabled : false,
      rules: remaining,
    });
  };

  const hasChoices =
    selectedQuestion &&
    (selectedQuestion.type === 'multiple_choice' ||
      selectedQuestion.type === 'checkboxes' ||
      selectedQuestion.type === 'dropdown');

  const hasScale =
    selectedQuestion &&
    (selectedQuestion.type === 'rating_scale' || selectedQuestion.type === 'linear_scale');

  const isTextInput =
    selectedQuestion &&
    (selectedQuestion.type === 'short_answer' || selectedQuestion.type === 'long_answer');

  const isVoice = selectedQuestion?.type === 'voice_response';
  const logicSummary = selectedQuestion
    ? summarizeConditionLogic(selectedQuestion, allQuestions)
    : null;

  return (
    <aside
      className="border flex flex-col overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
        borderRadius: 'var(--radius-card)',
      }}
      aria-label="Question, conditional logic, and timer settings"
    >
      {/* 3-Tab Switcher */}
      <div
        className="grid grid-cols-3 border-b p-1.5 gap-1"
        style={{
          borderColor: 'var(--border-hairline)',
          backgroundColor: 'var(--bg-secondary)',
        }}
        role="tablist"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'question'}
          onClick={() => setActiveTab('question')}
          className="flex items-center justify-center gap-1 py-2 px-2 text-xs font-semibold transition-colors whitespace-nowrap"
          style={{
            borderRadius: 'calc(var(--radius-control) - 2px)',
            backgroundColor: activeTab === 'question' ? 'var(--bg-surface)' : 'transparent',
            color: activeTab === 'question' ? 'var(--text-primary)' : 'var(--text-secondary)',
            boxShadow: activeTab === 'question' ? 'var(--shadow-card)' : 'none',
          }}
        >
          <Settings2 className="w-3.5 h-3.5" />
          Question
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'logic'}
          onClick={() => setActiveTab('logic')}
          className="flex items-center justify-center gap-1 py-2 px-2 text-xs font-semibold transition-colors whitespace-nowrap"
          style={{
            borderRadius: 'calc(var(--radius-control) - 2px)',
            backgroundColor: activeTab === 'logic' ? 'var(--bg-surface)' : 'transparent',
            color: activeTab === 'logic' ? 'var(--text-primary)' : 'var(--text-secondary)',
            boxShadow: activeTab === 'logic' ? 'var(--shadow-card)' : 'none',
          }}
        >
          <GitBranch className="w-3.5 h-3.5" />
          Logic
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'timer'}
          onClick={() => setActiveTab('timer')}
          className="flex items-center justify-center gap-1 py-2 px-2 text-xs font-semibold transition-colors whitespace-nowrap"
          style={{
            borderRadius: 'calc(var(--radius-control) - 2px)',
            backgroundColor: activeTab === 'timer' ? 'var(--bg-surface)' : 'transparent',
            color: activeTab === 'timer' ? 'var(--text-primary)' : 'var(--text-secondary)',
            boxShadow: activeTab === 'timer' ? 'var(--shadow-card)' : 'none',
          }}
        >
          <Clock className="w-3.5 h-3.5" />
          Timer
        </button>
      </div>

      <div className="p-4 space-y-5 overflow-y-auto max-h-[calc(100vh-220px)]">
        {activeTab === 'question' &&
          (!selectedQuestion ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                No question selected
              </p>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                Click any question in the center editor to configure its rules, choices, or voice
                settings.
              </p>
            </div>
          ) : (
            <>
              {/* Selected question header */}
              <div className="pb-3 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
                <span className="text-[11px] font-medium" style={{ color: 'var(--accent-primary)' }}>
                  {getQuestionTypeLabel(selectedQuestion.type)}
                </span>
                <p
                  className="text-sm font-semibold mt-0.5 truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {selectedQuestion.title || 'Untitled Question'}
                </p>
              </div>

              {/* Required toggle */}
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <span className="text-xs font-semibold block" style={{ color: 'var(--text-primary)' }}>
                    Required Question
                  </span>
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {isVoice
                      ? 'Optional by default; enable only if voice/text is compulsory'
                      : 'Respondent must answer before proceeding'}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={selectedQuestion.required}
                  onChange={(e) =>
                    onUpdateQuestion({ ...selectedQuestion, required: e.target.checked })
                  }
                  className="w-4 h-4 accent-[var(--accent-primary)]"
                />
              </label>

              {/* Per-question timer override when per_question mode active */}
              {timerSettings.mode === 'per_question' && (
                <div
                  className="p-3 border space-y-2"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-hairline)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  <label
                    htmlFor="q-timer-seconds"
                    className="block text-xs font-semibold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Question Time Limit (seconds)
                  </label>
                  <input
                    id="q-timer-seconds"
                    type="number"
                    min={10}
                    max={3600}
                    value={
                      selectedQuestion.settings.perQuestionTimerSeconds ??
                      timerSettings.defaultQuestionDurationSeconds
                    }
                    onChange={(e) =>
                      updateSettings({
                        perQuestionTimerSeconds: Math.max(10, Number(e.target.value) || 30),
                      })
                    }
                    className="w-full px-3 py-1.5 text-xs font-mono-tabular border"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  />
                </div>
              )}

              {/* Choices Editor */}
              {hasChoices && (
                <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      Available Choices
                    </span>
                    <button
                      type="button"
                      onClick={handleAddChoice}
                      className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      <Plus className="w-3 h-3" />
                      Add Choice
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(selectedQuestion.settings.choices ?? []).map((choice, idx) => (
                      <div key={idx} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={choice}
                          onChange={(e) => handleChoiceChange(idx, e.target.value)}
                          className="flex-1 px-2.5 py-1.5 text-xs border min-w-0"
                          style={{
                            backgroundColor: 'var(--bg-secondary)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-primary)',
                            borderRadius: 'var(--radius-control)',
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveChoice(idx)}
                          disabled={(selectedQuestion.settings.choices?.length ?? 0) <= 1}
                          className="p-1.5 rounded hover:bg-[var(--bg-hover)] disabled:opacity-30"
                          style={{ color: 'var(--text-muted)' }}
                          aria-label="Remove choice"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {selectedQuestion.type === 'checkboxes' && (
                    <div className="grid grid-cols-2 gap-2 pt-2">
                      <div>
                        <label
                          className="block text-[11px] mb-1"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          Min Selections
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={selectedQuestion.settings.choices?.length ?? 10}
                          value={selectedQuestion.settings.minSelections ?? 0}
                          onChange={(e) =>
                            updateSettings({ minSelections: Math.max(0, Number(e.target.value)) })
                          }
                          className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border"
                          style={{
                            backgroundColor: 'var(--bg-secondary)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-primary)',
                            borderRadius: 'var(--radius-control)',
                          }}
                        />
                      </div>
                      <div>
                        <label
                          className="block text-[11px] mb-1"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          Max Selections
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={
                            selectedQuestion.settings.maxSelections ??
                            (selectedQuestion.settings.choices?.length || 3)
                          }
                          onChange={(e) =>
                            updateSettings({ maxSelections: Math.max(1, Number(e.target.value)) })
                          }
                          className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border"
                          style={{
                            backgroundColor: 'var(--bg-secondary)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-primary)',
                            borderRadius: 'var(--radius-control)',
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Scale Configuration */}
              {hasScale && (
                <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                  <span className="text-xs font-semibold block" style={{ color: 'var(--text-primary)' }}>
                    Scale Range & Labels
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                        Minimum
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={1}
                        value={selectedQuestion.settings.scaleMin ?? 1}
                        onChange={(e) => updateSettings({ scaleMin: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border"
                        style={{
                          backgroundColor: 'var(--bg-secondary)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                          borderRadius: 'var(--radius-control)',
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                        Maximum
                      </label>
                      <input
                        type="number"
                        min={3}
                        max={10}
                        value={selectedQuestion.settings.scaleMax ?? 5}
                        onChange={(e) =>
                          updateSettings({
                            scaleMax: Math.min(10, Math.max(3, Number(e.target.value) || 5)),
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border"
                        style={{
                          backgroundColor: 'var(--bg-secondary)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                          borderRadius: 'var(--radius-control)',
                        }}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                        Low Label
                      </label>
                      <input
                        type="text"
                        value={selectedQuestion.settings.scaleMinLabel ?? ''}
                        onChange={(e) => updateSettings({ scaleMinLabel: e.target.value })}
                        placeholder="e.g., Poor"
                        className="w-full px-2.5 py-1.5 text-xs border"
                        style={{
                          backgroundColor: 'var(--bg-secondary)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                          borderRadius: 'var(--radius-control)',
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                        High Label
                      </label>
                      <input
                        type="text"
                        value={selectedQuestion.settings.scaleMaxLabel ?? ''}
                        onChange={(e) => updateSettings({ scaleMaxLabel: e.target.value })}
                        placeholder="e.g., Excellent"
                        className="w-full px-2.5 py-1.5 text-xs border"
                        style={{
                          backgroundColor: 'var(--bg-secondary)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                          borderRadius: 'var(--radius-control)',
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Text Input Validation */}
              {isTextInput && (
                <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                  <span className="text-xs font-semibold block" style={{ color: 'var(--text-primary)' }}>
                    Input & Validation
                  </span>
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                      Placeholder Text
                    </label>
                    <input
                      type="text"
                      value={selectedQuestion.settings.placeholder ?? ''}
                      onChange={(e) => updateSettings({ placeholder: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs border"
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                        borderRadius: 'var(--radius-control)',
                      }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                        Min Characters
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={selectedQuestion.settings.minLength ?? 0}
                        onChange={(e) =>
                          updateSettings({ minLength: Math.max(0, Number(e.target.value)) })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border"
                        style={{
                          backgroundColor: 'var(--bg-secondary)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                          borderRadius: 'var(--radius-control)',
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                        Max Characters
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={selectedQuestion.settings.maxLength ?? 500}
                        onChange={(e) =>
                          updateSettings({ maxLength: Math.max(10, Number(e.target.value)) })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border"
                        style={{
                          backgroundColor: 'var(--bg-secondary)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                          borderRadius: 'var(--radius-control)',
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                      Regex Validation (optional)
                    </label>
                    <input
                      type="text"
                      value={selectedQuestion.settings.validationPattern ?? ''}
                      onChange={(e) => updateSettings({ validationPattern: e.target.value })}
                      placeholder="e.g., ^[A-Z]{2}-\d{4}$"
                      className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border"
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                        borderRadius: 'var(--radius-control)',
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Voice Response Settings */}
              {isVoice && selectedQuestion.settings.voice && (
                <div className="space-y-4 pt-3 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                  <div className="flex items-center gap-2">
                    <Mic className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                    <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      Voice Recording Controls
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {(
                      [
                        {
                          key: 'enabled',
                          label: 'Enable Voice Recording',
                          sub: 'Primary microphone capture interface',
                        },
                        {
                          key: 'allowTextAlternative',
                          label: 'Allow Text Alternative',
                          sub: 'Respondents may type if mic is unavailable',
                        },
                        {
                          key: 'allowPlaybackBeforeSubmit',
                          label: 'Allow Playback Before Submit',
                          sub: 'Respondents can listen to their recording',
                        },
                        {
                          key: 'allowReRecord',
                          label: 'Allow Re-record',
                          sub: 'Disable for single-take oral prompts',
                        },
                      ] as const
                    ).map((toggle) => (
                      <label
                        key={toggle.key}
                        className="flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <span className="text-xs font-medium block" style={{ color: 'var(--text-primary)' }}>
                            {toggle.label}
                          </span>
                          <span className="text-[11px] block" style={{ color: 'var(--text-muted)' }}>
                            {toggle.sub}
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          checked={Boolean(selectedQuestion.settings.voice?.[toggle.key])}
                          onChange={(e) =>
                            updateVoiceSettings({ [toggle.key]: e.target.checked })
                          }
                          className="w-4 h-4 shrink-0 accent-[var(--accent-primary)]"
                        />
                      </label>
                    ))}
                  </div>

                  {/* Duration limits */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                        Min Duration (sec)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={selectedQuestion.settings.voice.minDurationSeconds}
                        onChange={(e) =>
                          updateVoiceSettings({
                            minDurationSeconds: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border"
                        style={{
                          backgroundColor: 'var(--bg-secondary)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                          borderRadius: 'var(--radius-control)',
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] mb-1" style={{ color: 'var(--text-secondary)' }}>
                        Max Duration (sec)
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={600}
                        value={selectedQuestion.settings.voice.maxDurationSeconds}
                        onChange={(e) =>
                          updateVoiceSettings({
                            maxDurationSeconds: Math.max(10, Number(e.target.value) || 60),
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border"
                        style={{
                          backgroundColor: 'var(--bg-secondary)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                          borderRadius: 'var(--radius-control)',
                        }}
                      />
                    </div>
                  </div>

                  {/* Multilingual Output & Transcription Pipeline */}
                  <div
                    className="p-3 border space-y-3"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-hairline)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <Languages className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                      <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                        Multilingual Speech Pipeline
                      </span>
                    </div>

                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="text-xs" style={{ color: 'var(--text-primary)' }}>
                        Enable Transcription
                      </span>
                      <input
                        type="checkbox"
                        checked={selectedQuestion.settings.voice.enableTranscription}
                        onChange={(e) =>
                          updateVoiceSettings({ enableTranscription: e.target.checked })
                        }
                        className="w-4 h-4 accent-[var(--accent-primary)]"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="text-xs" style={{ color: 'var(--text-primary)' }}>
                        Enable Translated Captions
                      </span>
                      <input
                        type="checkbox"
                        checked={selectedQuestion.settings.voice.enableTranslatedCaptions}
                        onChange={(e) =>
                          updateVoiceSettings({ enableTranslatedCaptions: e.target.checked })
                        }
                        className="w-4 h-4 accent-[var(--accent-primary)]"
                      />
                    </label>

                    <div>
                      <label
                        htmlFor="voice-output-lang"
                        className="block text-[11px] font-medium mb-1.5"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        Admin Output Language
                      </label>
                      <select
                        id="voice-output-lang"
                        value={selectedQuestion.settings.voice.outputLanguage}
                        onChange={(e) =>
                          updateVoiceSettings({
                            outputLanguage: e.target.value as OutputLanguage,
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-medium border"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                          borderRadius: 'var(--radius-control)',
                        }}
                      >
                        <option value="en">English (EN)</option>
                        <option value="hi">Hindi (हिन्दी)</option>
                      </select>
                    </div>

                    <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      Automatic Language Detection supports English, Hindi, and mid-sentence
                      EN-HI code-switching without respondent selection. Original audio and raw
                      transcripts remain preserved independently from translated captions.
                    </p>
                  </div>
                </div>
              )}
            </>
          ))}

        {activeTab === 'logic' &&
          (!selectedQuestion ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                Select a question
              </p>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                Choose a question card to configure conditional display rules.
              </p>
            </div>
          ) : earlierQuestions.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <GitBranch className="w-6 h-6 mx-auto" style={{ color: 'var(--text-muted)' }} />
              <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                First question is always shown
              </p>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Conditional display logic can be added starting from Question 2 onward based on
                previous answers.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="pb-2 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
                <span className="text-xs font-semibold block" style={{ color: 'var(--text-primary)' }}>
                  Conditional Display Logic
                </span>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Show Q{selectedQuestion.order + 1} only when earlier answers match your rules.
                  Hidden questions are automatically skipped and never trigger required errors.
                </p>
              </div>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Enable Conditional Logic
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(currentLogic.enabled)}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    if (checked && currentLogic.rules.length === 0) {
                      handleAddConditionRule();
                    } else {
                      updateConditionalLogic({ ...currentLogic, enabled: checked });
                    }
                  }}
                  className="w-4 h-4 accent-[var(--accent-primary)]"
                />
              </label>

              {currentLogic.enabled && (
                <>
                  <div>
                    <label
                      htmlFor="cond-match-type"
                      className="block text-[11px] font-medium mb-1"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Condition Combinator
                    </label>
                    <select
                      id="cond-match-type"
                      value={currentLogic.matchType}
                      onChange={(e) =>
                        updateConditionalLogic({
                          ...currentLogic,
                          matchType: e.target.value as 'all' | 'any',
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-medium border"
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                        borderRadius: 'var(--radius-control)',
                      }}
                    >
                      <option value="all">Match ALL rules (AND)</option>
                      <option value="any">Match ANY rule (OR)</option>
                    </select>
                  </div>

                  <div className="space-y-3">
                    {currentLogic.rules.map((rule, rIdx) => {
                      const sourceQ =
                        earlierQuestions.find((q) => q.id === rule.sourceQuestionId) ??
                        earlierQuestions[0];
                      const needsValue =
                        rule.operator !== 'is_answered' && rule.operator !== 'is_not_answered';
                      const sourceChoices = sourceQ?.settings.choices ?? [];

                      return (
                        <div
                          key={rule.id}
                          className="p-3 border space-y-2"
                          style={{
                            backgroundColor: 'var(--bg-secondary)',
                            borderColor: 'var(--border-hairline)',
                            borderRadius: 'var(--radius-control)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="text-[11px] font-semibold"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              Rule {rIdx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveRule(rule.id)}
                              className="p-1 rounded hover:bg-[var(--bg-hover)]"
                              style={{ color: 'var(--text-muted)' }}
                              aria-label="Remove condition rule"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <select
                            aria-label={`Rule ${rIdx + 1} source question`}
                            value={rule.sourceQuestionId}
                            onChange={(e) =>
                              handleUpdateRule(rule.id, { sourceQuestionId: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 text-xs border"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-primary)',
                              borderRadius: 'var(--radius-control)',
                            }}
                          >
                            {earlierQuestions.map((eq) => (
                              <option key={eq.id} value={eq.id}>
                                Q{eq.order + 1}: {eq.title.slice(0, 42)}
                              </option>
                            ))}
                          </select>

                          <select
                            aria-label={`Rule ${rIdx + 1} operator`}
                            value={rule.operator}
                            onChange={(e) =>
                              handleUpdateRule(rule.id, {
                                operator: e.target.value as ConditionOperator,
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs border"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-primary)',
                              borderRadius: 'var(--radius-control)',
                            }}
                          >
                            <option value="equals">equals</option>
                            <option value="not_equals">does not equal</option>
                            <option value="contains">contains</option>
                            <option value="greater_than">is greater than</option>
                            <option value="less_than">is less than</option>
                            <option value="is_answered">is answered</option>
                            <option value="is_not_answered">is not answered</option>
                          </select>

                          {needsValue &&
                            (sourceChoices.length > 0 &&
                            (rule.operator === 'equals' || rule.operator === 'not_equals') ? (
                              <select
                                aria-label={`Rule ${rIdx + 1} value`}
                                value={rule.value ?? ''}
                                onChange={(e) =>
                                  handleUpdateRule(rule.id, { value: e.target.value })
                                }
                                className="w-full px-2.5 py-1.5 text-xs border"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--text-primary)',
                                  borderRadius: 'var(--radius-control)',
                                }}
                              >
                                <option value="">Select choice...</option>
                                {sourceChoices.map((c, ci) => (
                                  <option key={ci} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type="text"
                                aria-label={`Rule ${rIdx + 1} value`}
                                value={rule.value ?? ''}
                                onChange={(e) =>
                                  handleUpdateRule(rule.id, { value: e.target.value })
                                }
                                placeholder="Comparison value (e.g., 3 or Yes)..."
                                className="w-full px-2.5 py-1.5 text-xs border"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--text-primary)',
                                  borderRadius: 'var(--radius-control)',
                                }}
                              />
                            ))}
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={handleAddConditionRule}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border hover:bg-[var(--bg-hover)]"
                    style={{
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--accent-primary)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Condition Rule
                  </button>

                  {logicSummary && (
                    <div
                      className="p-2.5 border text-[11px] leading-relaxed"
                      style={{
                        borderColor: 'var(--accent-primary)',
                        backgroundColor: 'var(--accent-primary-soft)',
                        color: 'var(--text-primary)',
                        borderRadius: 'var(--radius-control)',
                      }}
                    >
                      <strong>Flow Preview:</strong> Show Q{selectedQuestion.order + 1} if{' '}
                      {logicSummary}.
                    </div>
                  )}
                </>
              )}
            </div>
          ))}

        {activeTab === 'timer' && (
          /* TIMER SETTINGS TAB */
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                Timer Mode
              </h3>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Optionally configure timed sessions for surveys, quizzes, or oral assessments.
              </p>
            </div>

            <div className="space-y-2">
              {(
                [
                  {
                    id: 'none',
                    label: 'No Timer',
                    desc: 'Respondents answer at their own pace',
                  },
                  {
                    id: 'per_question',
                    label: 'Per Question Timer',
                    desc: 'Independent countdown for each question',
                  },
                  {
                    id: 'entire_form',
                    label: 'Entire Form Timer',
                    desc: 'Single shared countdown for the whole form',
                  },
                ] as Array<{ id: TimerMode; label: string; desc: string }>
              ).map((opt) => {
                const active = timerSettings.mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateTimer({ ...timerSettings, mode: opt.id })}
                    className="w-full text-left p-3 border transition-colors"
                    style={{
                      borderColor: active ? 'var(--accent-primary)' : 'var(--border-hairline)',
                      backgroundColor: active ? 'var(--accent-primary-soft)' : 'transparent',
                      borderRadius: 'var(--radius-control)',
                    }}
                  >
                    <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {opt.label}
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            {timerSettings.mode === 'entire_form' && (
              <div>
                <label
                  htmlFor="entire-form-seconds"
                  className="block text-xs font-medium mb-1"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Total Form Duration (seconds)
                </label>
                <input
                  id="entire-form-seconds"
                  type="number"
                  min={30}
                  max={7200}
                  value={timerSettings.entireFormDurationSeconds}
                  onChange={(e) =>
                    onUpdateTimer({
                      ...timerSettings,
                      entireFormDurationSeconds: Math.max(30, Number(e.target.value) || 300),
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono-tabular border"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                />
                <p className="text-[11px] mt-1 font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  Equals {Math.floor(timerSettings.entireFormDurationSeconds / 60)}m{' '}
                  {timerSettings.entireFormDurationSeconds % 60}s
                </p>
              </div>
            )}

            {timerSettings.mode === 'per_question' && (
              <div>
                <label
                  htmlFor="default-q-seconds"
                  className="block text-xs font-medium mb-1"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Default Per-Question Limit (seconds)
                </label>
                <input
                  id="default-q-seconds"
                  type="number"
                  min={10}
                  max={1800}
                  value={timerSettings.defaultQuestionDurationSeconds}
                  onChange={(e) =>
                    onUpdateTimer({
                      ...timerSettings,
                      defaultQuestionDurationSeconds: Math.max(10, Number(e.target.value) || 60),
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono-tabular border"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                />
              </div>
            )}

            {timerSettings.mode !== 'none' && (
              <>
                <div>
                  <label
                    htmlFor="warning-threshold"
                    className="block text-xs font-medium mb-1"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Expiry Warning Threshold (seconds)
                  </label>
                  <input
                    id="warning-threshold"
                    type="number"
                    min={5}
                    max={300}
                    value={timerSettings.warningThresholdSeconds}
                    onChange={(e) =>
                      onUpdateTimer({
                        ...timerSettings,
                        warningThresholdSeconds: Math.max(5, Number(e.target.value) || 15),
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono-tabular border"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  />
                </div>

                <label className="flex items-center justify-between gap-2 pt-2 cursor-pointer">
                  <div>
                    <span className="text-xs font-semibold block" style={{ color: 'var(--text-primary)' }}>
                      Auto-Submit on Expiry
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Automatically submit captured answers when time runs out
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={timerSettings.autoSubmitOnExpiry}
                    onChange={(e) =>
                      onUpdateTimer({ ...timerSettings, autoSubmitOnExpiry: e.target.checked })
                    }
                    className="w-4 h-4 accent-[var(--accent-primary)]"
                  />
                </label>
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
