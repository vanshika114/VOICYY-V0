import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Clock,
  Copy,
  Eye,
  GitBranch,
  GripVertical,
  Languages,
  LayoutList,
  Mic,
  Palette,
  Plus,
  Save,
  Settings,
  Share2,
  Shield,
  Star,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  Form,
  OutputLanguage,
  Question,
  QuestionType,
} from '../../types/voicyy';
import {
  createQuestionByType,
  DEFAULT_SUBMISSION_SETTINGS,
  EXTENSIBLE_LANGUAGE_ROADMAP,
  FORM_TEMPLATES,
  FORM_THEME_PRESETS,
  generateId,
  getQuestionTypeLabel,
  summarizeConditionLogic,
} from '../../utils/formHelpers';
import { ComponentLibraryPanel } from './ComponentLibraryPanel';
import { QuestionSettingsPanel } from './QuestionSettingsPanel';
import { ShareFormModal } from '../Common/ShareFormModal';

function toDateTimeLocalValue(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export const FormBuilderView: React.FC = () => {
  const {
    forms,
    editingFormId,
    setEditingFormId,
    saveForm,
    publishForm,
    openFormPreview,
    createNewFormAndEdit,
    setRoute,
    user,
  } = useApp();

  const activeSourceForm = forms.find((f) => f.id === editingFormId) ?? forms[0] ?? null;

  const [draftForm, setDraftForm] = useState<Form | null>(activeSourceForm);
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(
    activeSourceForm?.questions[0]?.id ?? null
  );
  const [builderView, setBuilderView] = useState<'canvas' | 'settings'>('canvas');
  const [dragOverCanvas, setDragOverCanvas] = useState(false);
  const [draggingQuestionIdx, setDraggingQuestionIdx] = useState<number | null>(null);
  const [shareTarget, setShareTarget] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);

  const saveTimerRef = useRef<number | null>(null);
  const pendingDraftRef = useRef<Form | null>(null);

  const flushPendingSave = useCallback(
    async (silent = true): Promise<Form | null> => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const toSave = pendingDraftRef.current;
      if (!toSave) return null;
      pendingDraftRef.current = null;
      setSaving(true);
      try {
        await saveForm(toSave, silent);
      } finally {
        setSaving(false);
      }
      return toSave;
    },
    [saveForm]
  );

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      if (pendingDraftRef.current) {
        void saveForm(pendingDraftRef.current, true);
        pendingDraftRef.current = null;
      }
    };
  }, [saveForm]);

  useEffect(() => {
    const found = forms.find((f) => f.id === editingFormId) ?? forms[0] ?? null;
    if (found && (!draftForm || draftForm.id !== found.id)) {
      setDraftForm(found);
      setSelectedQuestionId(found.questions[0]?.id ?? null);
    } else if (!found) {
      setDraftForm(null);
      setSelectedQuestionId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingFormId, forms.length]);

  if (!draftForm) {
    return (
      <div className="max-w-3xl mx-auto mt-8 space-y-6">
        <div
          className="p-8 border text-center space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-card)',
          }}
        >
          <h2 className="text-lg font-semibold font-display" style={{ color: 'var(--text-primary)' }}>
            Create a Feedback Form or Survey
          </h2>
          <p className="text-sm max-w-lg mx-auto" style={{ color: 'var(--text-secondary)' }}>
            Start from a blank canvas or pick a survey template with optional voice responses and
            conditional logic ready to customize.
          </p>
          <button
            type="button"
            onClick={() => void createNewFormAndEdit()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <Plus className="w-4 h-4" />
            Create Blank Form
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {FORM_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => void createNewFormAndEdit(tpl.id)}
              className="p-4 border text-left hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              <span className="text-[11px] font-semibold" style={{ color: 'var(--accent-primary)' }}>
                {tpl.category} {tpl.anonymousDefault ? '· Anonymous Default' : ''}
              </span>
              <h3 className="text-sm font-semibold mt-1" style={{ color: 'var(--text-primary)' }}>
                {tpl.name}
              </h3>
              <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                {tpl.description}
              </p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const commitDraft = (next: Form, persistSilently = true) => {
    setDraftForm(next);
    if (persistSilently) {
      pendingDraftRef.current = next;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        void flushPendingSave(true);
      }, 450);
    }
  };

  const handleOutputLanguageChange = (nextLang: OutputLanguage) => {
    const updatedQuestions = draftForm.questions.map((q) => {
      if (q.type === 'voice_response' && q.settings.voice) {
        return {
          ...q,
          settings: {
            ...q.settings,
            voice: {
              ...q.settings.voice,
              outputLanguage: nextLang,
            },
          },
        };
      }
      return q;
    });
    commitDraft({
      ...draftForm,
      outputLanguage: nextLang,
      questions: updatedQuestions,
    });
  };

  const handleAddQuestion = (type: QuestionType, insertAtIndex?: number) => {
    const q = createQuestionByType(
      type,
      draftForm.questions.length,
      draftForm.outputLanguage || user?.defaultOutputLanguage || 'en'
    );
    const updatedQuestions = [...draftForm.questions];
    if (typeof insertAtIndex === 'number') {
      updatedQuestions.splice(insertAtIndex, 0, q);
    } else {
      updatedQuestions.push(q);
    }
    const reordered = updatedQuestions.map((item, idx) => ({ ...item, order: idx }));
    commitDraft({ ...draftForm, questions: reordered });
    setSelectedQuestionId(q.id);
    setBuilderView('canvas');
  };

  const handleUpdateQuestion = (updatedQ: Question) => {
    const nextQuestions = draftForm.questions.map((q) => (q.id === updatedQ.id ? updatedQ : q));
    commitDraft({ ...draftForm, questions: nextQuestions });
  };

  const handleDuplicateQuestion = (idx: number) => {
    const source = draftForm.questions[idx];
    const clone: Question = {
      ...JSON.parse(JSON.stringify(source)),
      id: generateId('q'),
      title: `${source.title} (Copy)`,
    };
    const next = [...draftForm.questions];
    next.splice(idx + 1, 0, clone);
    const reordered = next.map((q, i) => ({ ...q, order: i }));
    commitDraft({ ...draftForm, questions: reordered });
    setSelectedQuestionId(clone.id);
  };

  const handleDeleteQuestion = (idx: number) => {
    const removed = draftForm.questions[idx];
    const next = draftForm.questions
      .filter((_, i) => i !== idx)
      .map((q, i) => {
        // Strip references to deleted question from downstream conditional rules
        if (q.conditionalLogic?.rules?.length) {
          const filteredRules = q.conditionalLogic.rules.filter(
            (r) => r.sourceQuestionId !== removed.id
          );
          return {
            ...q,
            order: i,
            conditionalLogic: {
              ...q.conditionalLogic,
              enabled: filteredRules.length > 0 ? q.conditionalLogic.enabled : false,
              rules: filteredRules,
            },
          };
        }
        return { ...q, order: i };
      });
    commitDraft({ ...draftForm, questions: next });
    if (selectedQuestionId === removed.id) {
      setSelectedQuestionId(next[Math.max(0, idx - 1)]?.id ?? null);
    }
  };

  const handleMoveQuestion = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= draftForm.questions.length || fromIdx === toIdx) return;
    const next = [...draftForm.questions];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    const reordered = next.map((q, i) => ({ ...q, order: i }));
    commitDraft({ ...draftForm, questions: reordered });
  };

  const handleCanvasDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOverCanvas(false);
    const componentType = e.dataTransfer.getData(
      'application/voicyy-component-type'
    ) as QuestionType;
    if (componentType) {
      handleAddQuestion(componentType);
    }
  };

  const handleManualSave = async () => {
    pendingDraftRef.current = draftForm;
    await flushPendingSave(false);
  };

  const handlePublishAndShare = async () => {
    pendingDraftRef.current = draftForm;
    await flushPendingSave(true);
    const published = await publishForm(draftForm.id);
    if (published) {
      setDraftForm(published);
      setShareTarget(published);
    } else {
      setShareTarget(draftForm);
    }
  };

  const handlePreview = async () => {
    await flushPendingSave(true);
    openFormPreview(draftForm.id);
  };

  const selectedQuestion =
    draftForm.questions.find((q) => q.id === selectedQuestionId) ?? null;

  const submissionSettings = draftForm.submissionSettings ?? DEFAULT_SUBMISSION_SETTINGS;

  return (
    <div className="space-y-4 max-w-[1440px] mx-auto">
      {/* Builder Top Toolbar */}
      <div
        className="border px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={async () => {
              await flushPendingSave(true);
              setRoute('forms');
            }}
            className="p-2 border hover:bg-[var(--bg-hover)] shrink-0"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-control)',
            }}
            aria-label="Back to My Forms"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <select
            aria-label="Switch form in builder"
            value={draftForm.id}
            onChange={async (e) => {
              const nextId = e.target.value;
              await flushPendingSave(true);
              setEditingFormId(nextId);
            }}
            className="px-3 py-1.5 text-sm font-semibold font-display border max-w-[220px] sm:max-w-xs truncate"
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            {forms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.id === draftForm.id ? draftForm.title : f.title}
              </option>
            ))}
          </select>

          <div
            className="inline-flex p-1 gap-1"
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <button
              type="button"
              onClick={() => setBuilderView('canvas')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold transition-colors"
              style={{
                borderRadius: 'calc(var(--radius-control) - 2px)',
                backgroundColor: builderView === 'canvas' ? 'var(--bg-surface)' : 'transparent',
                color: builderView === 'canvas' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: builderView === 'canvas' ? 'var(--shadow-card)' : 'none',
              }}
            >
              <LayoutList className="w-3.5 h-3.5" />
              Questions
            </button>
            <button
              type="button"
              onClick={() => setBuilderView('settings')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold transition-colors"
              style={{
                borderRadius: 'calc(var(--radius-control) - 2px)',
                backgroundColor: builderView === 'settings' ? 'var(--bg-surface)' : 'transparent',
                color: builderView === 'settings' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: builderView === 'settings' ? 'var(--shadow-card)' : 'none',
              }}
            >
              <Settings className="w-3.5 h-3.5" />
              Form Settings
            </button>
          </div>

          <span className="hidden xl:inline text-xs capitalize" style={{ color: 'var(--text-muted)' }}>
            <strong style={{ color: 'var(--text-primary)' }}>{draftForm.status}</strong>
            {' · '}
            {draftForm.anonymousMode ? 'Anonymous' : 'Identified'}
            {' · '}
            {draftForm.questions.length} questions
            {saving ? ' · Saving...' : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={async () => {
              await flushPendingSave(true);
              await createNewFormAndEdit();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border hover:bg-[var(--bg-hover)] whitespace-nowrap"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            New Form
          </button>

          <button
            type="button"
            onClick={async () => {
              await flushPendingSave(true);
              setRoute('themes');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border hover:bg-[var(--bg-hover)] whitespace-nowrap"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <Palette className="w-3.5 h-3.5" />
            Appearance
          </button>

          <button
            type="button"
            onClick={() => void handlePreview()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border hover:bg-[var(--bg-hover)] whitespace-nowrap"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <Eye className="w-3.5 h-3.5" />
            Preview
          </button>

          <button
            type="button"
            onClick={() => void handleManualSave()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border hover:bg-[var(--bg-hover)] whitespace-nowrap"
            style={{
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <Save className="w-3.5 h-3.5" />
            Save Form
          </button>

          <button
            type="button"
            onClick={() => void handlePublishAndShare()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium whitespace-nowrap"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <Share2 className="w-3.5 h-3.5" />
            {draftForm.status === 'published' ? 'Share' : 'Publish'}
          </button>
        </div>
      </div>

      {builderView === 'settings' ? (
        /* DEDICATED FORM SETTINGS PANEL */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-5">
            {/* General Info & Language */}
            <section
              className="border p-5 space-y-4"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              <h2 className="text-base font-semibold font-display" style={{ color: 'var(--text-primary)' }}>
                General Form & Language Settings
              </h2>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                    Form Title
                  </label>
                  <input
                    type="text"
                    value={draftForm.title}
                    onChange={(e) => commitDraft({ ...draftForm, title: e.target.value })}
                    className="w-full px-3 py-2 text-sm border"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                    Description / Respondent Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={draftForm.description}
                    onChange={(e) => commitDraft({ ...draftForm, description: e.target.value })}
                    className="w-full px-3 py-2 text-sm border"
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
                    htmlFor="settings-output-lang"
                    className="block text-xs font-medium mb-1"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Preferred Translated Output Language
                  </label>
                  <select
                    id="settings-output-lang"
                    value={draftForm.outputLanguage || 'en'}
                    onChange={(e) => handleOutputLanguageChange(e.target.value as OutputLanguage)}
                    className="w-full px-3 py-2 text-sm border"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  >
                    <option value="en">English (EN)</option>
                    <option value="hi">Hindi (हिन्दी)</option>
                  </select>
                  <p className="text-[11px] mt-1.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    Active languages: English & Hindi (plus automatic Hinglish code-switching). Extensible
                    language registry prepared for: {EXTENSIBLE_LANGUAGE_ROADMAP.slice(0, 6).join(', ')}, and more.
                  </p>
                </div>
              </div>
            </section>

            {/* Anonymous Feedback Mode (Major Feature) */}
            <section
              className="border p-5 space-y-4"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: draftForm.anonymousMode
                  ? 'var(--status-success)'
                  : 'var(--border-hairline)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Shield
                      className="w-4 h-4"
                      style={{
                        color: draftForm.anonymousMode
                          ? 'var(--status-success)'
                          : 'var(--accent-primary)',
                      }}
                    />
                    <h2
                      className="text-base font-semibold font-display"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      Anonymous Feedback
                    </h2>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    When Anonymous Feedback is enabled, VOICYY will not ask for or store
                    respondent names, emails, or account identifiers for this form.
                  </p>
                </div>

                <label className="inline-flex items-center gap-2 cursor-pointer shrink-0 pt-1">
                  <input
                    type="checkbox"
                    aria-label="Enable Anonymous Feedback"
                    checked={Boolean(draftForm.anonymousMode)}
                    onChange={(e) =>
                      commitDraft({ ...draftForm, anonymousMode: e.target.checked })
                    }
                    className="w-4 h-4 accent-[var(--accent-primary)]"
                  />
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {draftForm.anonymousMode ? 'Enabled' : 'Disabled'}
                  </span>
                </label>
              </div>

              <div
                className="p-3 border text-xs leading-relaxed"
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-secondary)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                {draftForm.anonymousMode ? (
                  <span>
                    Privacy guarantee active: Respondent name/email prompts are hidden, no IP
                    addresses or user IDs are attached to database records or audio metadata, and
                    all responses display as <strong>Anonymous Respondent</strong>.
                  </span>
                ) : (
                  <span>
                    Optional respondent identifier prompt is shown on the welcome screen (respondents
                    may still leave it blank to submit anonymously).
                  </span>
                )}
              </div>
            </section>

            {/* Welcome & Thank-you Messages */}
            <section
              className="border p-5 space-y-4"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              <h2 className="text-base font-semibold font-display" style={{ color: 'var(--text-primary)' }}>
                Welcome & Thank-You Screens
              </h2>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Show Welcome Screen Before Questions
                </span>
                <input
                  type="checkbox"
                  checked={draftForm.theme.showWelcomeScreen}
                  onChange={(e) =>
                    commitDraft({
                      ...draftForm,
                      theme: { ...draftForm.theme, showWelcomeScreen: e.target.checked },
                    })
                  }
                  className="w-4 h-4 accent-[var(--accent-primary)]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                    Welcome Title
                  </label>
                  <input
                    type="text"
                    value={draftForm.theme.welcomeTitle}
                    onChange={(e) =>
                      commitDraft({
                        ...draftForm,
                        theme: { ...draftForm.theme, welcomeTitle: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs border"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                    Welcome Button Label
                  </label>
                  <input
                    type="text"
                    value={draftForm.theme.welcomeCtaText}
                    onChange={(e) =>
                      commitDraft({
                        ...draftForm,
                        theme: { ...draftForm.theme, welcomeCtaText: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs border"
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
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Welcome Message
                </label>
                <textarea
                  rows={2}
                  value={draftForm.theme.welcomeSubtitle}
                  onChange={(e) =>
                    commitDraft({
                      ...draftForm,
                      theme: { ...draftForm.theme, welcomeSubtitle: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-xs border"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Thank-You Title
                </label>
                <input
                  type="text"
                  value={draftForm.theme.thankYouTitle}
                  onChange={(e) =>
                    commitDraft({
                      ...draftForm,
                      theme: { ...draftForm.theme, thankYouTitle: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-xs border"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Thank-You Message
                </label>
                <textarea
                  rows={2}
                  value={draftForm.theme.thankYouMessage}
                  onChange={(e) =>
                    commitDraft({
                      ...draftForm,
                      theme: { ...draftForm.theme, thankYouMessage: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-xs border"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                />
              </div>
            </section>
          </div>

          <div className="lg:col-span-5 space-y-5">
            {/* Response Limits & Availability Schedule */}
            <section
              className="border p-5 space-y-4"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              <h2 className="text-base font-semibold font-display" style={{ color: 'var(--text-primary)' }}>
                Response Limits & Schedule
              </h2>

              <div>
                <label
                  htmlFor="settings-max-responses"
                  className="block text-xs font-medium mb-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Maximum Responses (leave empty for unlimited)
                </label>
                <input
                  id="settings-max-responses"
                  type="number"
                  min={1}
                  placeholder="Unlimited"
                  value={draftForm.maxResponses ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value;
                    commitDraft({
                      ...draftForm,
                      maxResponses: raw === '' ? null : Math.max(1, Number(raw)),
                    });
                  }}
                  className="w-full px-3 py-2 text-xs font-mono-tabular border"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="settings-opens-at"
                    className="block text-xs font-medium mb-1"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Start Date & Time (optional)
                  </label>
                  <input
                    id="settings-opens-at"
                    type="datetime-local"
                    value={toDateTimeLocalValue(draftForm.opensAt)}
                    onChange={(e) =>
                      commitDraft({
                        ...draftForm,
                        opensAt: e.target.value ? new Date(e.target.value).toISOString() : null,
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
                <div>
                  <label
                    htmlFor="settings-closes-at"
                    className="block text-xs font-medium mb-1"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    End Date & Time (optional)
                  </label>
                  <input
                    id="settings-closes-at"
                    type="datetime-local"
                    value={toDateTimeLocalValue(draftForm.closesAt)}
                    onChange={(e) =>
                      commitDraft({
                        ...draftForm,
                        closesAt: e.target.value ? new Date(e.target.value).toISOString() : null,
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
              </div>
            </section>

            {/* Submission & Navigation Controls */}
            <section
              className="border p-5 space-y-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              <h2 className="text-base font-semibold font-display" style={{ color: 'var(--text-primary)' }}>
                Submission Settings
              </h2>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <span className="text-xs font-semibold block" style={{ color: 'var(--text-primary)' }}>
                    Show Progress Bar
                  </span>
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Display question step & completion progress
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={submissionSettings.showProgressBar}
                  onChange={(e) =>
                    commitDraft({
                      ...draftForm,
                      submissionSettings: {
                        ...submissionSettings,
                        showProgressBar: e.target.checked,
                      },
                    })
                  }
                  className="w-4 h-4 accent-[var(--accent-primary)]"
                />
              </label>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <span className="text-xs font-semibold block" style={{ color: 'var(--text-primary)' }}>
                    Allow Back Navigation
                  </span>
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Allow respondents to return to earlier questions
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={submissionSettings.allowBackNavigation}
                  onChange={(e) =>
                    commitDraft({
                      ...draftForm,
                      submissionSettings: {
                        ...submissionSettings,
                        allowBackNavigation: e.target.checked,
                      },
                    })
                  }
                  className="w-4 h-4 accent-[var(--accent-primary)]"
                />
              </label>
            </section>

            {/* Quick Form Theme Presets */}
            <section
              className="border p-5 space-y-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold font-display" style={{ color: 'var(--text-primary)' }}>
                  Form Theme Preset
                </h2>
                <button
                  type="button"
                  onClick={async () => {
                    await flushPendingSave(true);
                    setRoute('themes');
                  }}
                  className="text-xs font-medium hover:underline"
                  style={{ color: 'var(--accent-primary)' }}
                >
                  Customize in Studio →
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(FORM_THEME_PRESETS).map(([key, preset]) => {
                  const isCurrent = draftForm.theme.primaryColor === preset.primaryColor;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        commitDraft({
                          ...draftForm,
                          theme: {
                            ...preset,
                            showWelcomeScreen: draftForm.theme.showWelcomeScreen,
                            welcomeTitle: draftForm.theme.welcomeTitle,
                            welcomeSubtitle: draftForm.theme.welcomeSubtitle,
                            welcomeCtaText: draftForm.theme.welcomeCtaText,
                            thankYouTitle: draftForm.theme.thankYouTitle,
                            thankYouMessage: draftForm.theme.thankYouMessage,
                          },
                        })
                      }
                      className="flex items-center gap-2 p-2.5 text-xs font-medium border text-left hover:bg-[var(--bg-secondary)]"
                      style={{
                        borderColor: isCurrent ? 'var(--accent-primary)' : 'var(--border-hairline)',
                        backgroundColor: isCurrent ? 'var(--accent-primary-soft)' : 'transparent',
                        color: 'var(--text-primary)',
                        borderRadius: 'var(--radius-control)',
                      }}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border"
                        style={{
                          backgroundColor: preset.primaryColor,
                          borderColor: 'var(--border-strong)',
                        }}
                      />
                      <span className="truncate">{preset.presetName}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      ) : (
        /* 3-Panel Builder Workspace */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* LEFT PANEL: Component Library */}
          <div className="lg:col-span-3">
            <ComponentLibraryPanel onAddQuestion={(type) => handleAddQuestion(type)} />
          </div>

          {/* CENTER PANEL: Form Editor Canvas */}
          <div
            className="lg:col-span-5 xl:col-span-6 space-y-4 min-w-0"
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverCanvas(true);
            }}
            onDragLeave={() => setDragOverCanvas(false)}
            onDrop={handleCanvasDrop}
          >
            {/* Form Title, Description & Multilingual / Anonymous Quick Settings */}
            <div
              className="border p-5 space-y-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              <div>
                <label htmlFor="builder-form-title" className="sr-only">
                  Form Title
                </label>
                <input
                  id="builder-form-title"
                  type="text"
                  value={draftForm.title}
                  onChange={(e) => commitDraft({ ...draftForm, title: e.target.value })}
                  placeholder="Enter form title..."
                  className="w-full text-xl font-bold font-display bg-transparent border-b pb-1.5 focus:outline-none"
                  style={{
                    color: 'var(--text-primary)',
                    borderColor: 'var(--border-hairline)',
                  }}
                />
              </div>
              <div>
                <label htmlFor="builder-form-desc" className="sr-only">
                  Form Description
                </label>
                <textarea
                  id="builder-form-desc"
                  rows={2}
                  value={draftForm.description}
                  onChange={(e) => commitDraft({ ...draftForm, description: e.target.value })}
                  placeholder="Add a clear form description or respondent instructions..."
                  className="w-full text-sm bg-transparent resize-none focus:outline-none"
                  style={{ color: 'var(--text-secondary)' }}
                />
              </div>

              {/* Output Language & Anonymous Feedback Quick Controls */}
              <div
                className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex items-center gap-2">
                  <Languages className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                  <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Output Language:
                  </span>
                  <select
                    aria-label="Preferred Translation Output Language"
                    value={draftForm.outputLanguage || 'en'}
                    onChange={(e) => handleOutputLanguageChange(e.target.value as OutputLanguage)}
                    className="px-2.5 py-1 text-xs font-medium border"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  >
                    <option value="en">English (EN)</option>
                    <option value="hi">Hindi (हिन्दी)</option>
                  </select>
                </div>

                <label className="inline-flex items-center gap-2 cursor-pointer text-xs">
                  <Shield
                    className="w-3.5 h-3.5 shrink-0"
                    style={{
                      color: draftForm.anonymousMode
                        ? 'var(--status-success)'
                        : 'var(--text-muted)',
                    }}
                  />
                  <span style={{ color: 'var(--text-secondary)' }}>Anonymous Feedback:</span>
                  <input
                    type="checkbox"
                    checked={Boolean(draftForm.anonymousMode)}
                    onChange={(e) =>
                      commitDraft({ ...draftForm, anonymousMode: e.target.checked })
                    }
                    className="w-3.5 h-3.5 accent-[var(--accent-primary)]"
                  />
                  <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {draftForm.anonymousMode ? 'Enabled' : 'Off'}
                  </span>
                </label>
              </div>

              {draftForm.timerSettings.mode !== 'none' && (
                <div
                  className="flex items-center gap-2 pt-2 border-t text-xs tabular-nums"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {draftForm.timerSettings.mode === 'entire_form'
                      ? `Entire Form Timer: ${Math.floor(
                          draftForm.timerSettings.entireFormDurationSeconds / 60
                        )}m ${draftForm.timerSettings.entireFormDurationSeconds % 60}s`
                      : `Per-Question Timer active (default ${draftForm.timerSettings.defaultQuestionDurationSeconds}s)`}
                    {draftForm.timerSettings.autoSubmitOnExpiry ? ' · Auto-submit enabled' : ''}
                  </span>
                </div>
              )}
            </div>

            {/* Question List */}
            <div
              className={`space-y-3 transition-colors p-1 rounded-xl ${
                dragOverCanvas ? 'ring-2 ring-[var(--accent-primary)] bg-[var(--accent-primary-soft)]' : ''
              }`}
            >
              {draftForm.questions.length === 0 ? (
                <div
                  className="border-2 border-dashed p-10 text-center"
                  style={{
                    borderColor: 'var(--border-strong)',
                    borderRadius: 'var(--radius-card)',
                  }}
                >
                  <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                    Your form canvas is empty
                  </p>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                    Click or drag any component from the left library to add your first question.
                  </p>
                </div>
              ) : (
                draftForm.questions.map((question, idx) => {
                  const isSelected = question.id === selectedQuestionId;
                  const isVoice = question.type === 'voice_response';
                  const logicSummary = summarizeConditionLogic(question, draftForm.questions);

                  return (
                    <div
                      key={question.id}
                      draggable
                      onDragStart={() => setDraggingQuestionIdx(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const newType = e.dataTransfer.getData(
                          'application/voicyy-component-type'
                        ) as QuestionType;
                        if (newType) {
                          handleAddQuestion(newType, idx + 1);
                        } else if (draggingQuestionIdx !== null) {
                          handleMoveQuestion(draggingQuestionIdx, idx);
                        }
                        setDraggingQuestionIdx(null);
                        setDragOverCanvas(false);
                      }}
                      onClick={() => setSelectedQuestionId(question.id)}
                      className="border p-4 transition-colors cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: isSelected
                          ? 'var(--accent-primary)'
                          : 'var(--border-hairline)',
                        borderRadius: 'var(--radius-card)',
                        boxShadow: isSelected ? '0 0 0 1px var(--accent-primary)' : 'var(--shadow-card)',
                      }}
                    >
                      {/* Card Top Metadata & Controls */}
                      <div className="flex items-center justify-between gap-2 pb-2.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <GripVertical
                            className="w-4 h-4 shrink-0 cursor-grab"
                            style={{ color: 'var(--text-muted)' }}
                          />
                          <span
                            className="text-xs font-mono-tabular font-medium"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            Q{idx + 1}
                          </span>
                          <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>
                            ·
                          </span>
                          <span
                            className="inline-flex items-center gap-1 text-xs font-medium truncate"
                            style={{
                              color: isVoice ? 'var(--accent-primary)' : 'var(--text-secondary)',
                            }}
                          >
                            {isVoice && <Mic className="w-3 h-3 shrink-0" />}
                            {getQuestionTypeLabel(question.type)}
                          </span>
                          {question.required && (
                            <>
                              <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>
                                ·
                              </span>
                              <span className="text-xs font-medium" style={{ color: 'var(--status-danger)' }}>
                                Required
                              </span>
                            </>
                          )}
                        </div>

                        <div
                          className="flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => handleMoveQuestion(idx, idx - 1)}
                            disabled={idx === 0}
                            className="p-1.5 rounded hover:bg-[var(--bg-hover)] disabled:opacity-30"
                            style={{ color: 'var(--text-secondary)' }}
                            title="Move up"
                            aria-label="Move question up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveQuestion(idx, idx + 1)}
                            disabled={idx === draftForm.questions.length - 1}
                            className="p-1.5 rounded hover:bg-[var(--bg-hover)] disabled:opacity-30"
                            style={{ color: 'var(--text-secondary)' }}
                            title="Move down"
                            aria-label="Move question down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicateQuestion(idx)}
                            className="p-1.5 rounded hover:bg-[var(--bg-hover)]"
                            style={{ color: 'var(--text-secondary)' }}
                            title="Duplicate question"
                            aria-label="Duplicate question"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteQuestion(idx)}
                            className="p-1.5 rounded hover:bg-[var(--bg-hover)]"
                            style={{ color: 'var(--text-muted)' }}
                            title="Delete question"
                            aria-label="Delete question"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {logicSummary && (
                        <div
                          className="mb-2.5 px-2.5 py-1.5 text-[11px] flex items-center gap-1.5 border"
                          style={{
                            borderColor: 'var(--border-hairline)',
                            backgroundColor: 'var(--accent-primary-soft)',
                            color: 'var(--accent-primary)',
                            borderRadius: 'var(--radius-control)',
                          }}
                        >
                          <GitBranch className="w-3 h-3 shrink-0" />
                          <span className="truncate font-medium">Shown when {logicSummary}</span>
                        </div>
                      )}

                      {/* Editable Question Title & Description */}
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={question.title}
                          onChange={(e) =>
                            handleUpdateQuestion({ ...question, title: e.target.value })
                          }
                          placeholder="Question prompt..."
                          aria-label={`Question ${idx + 1} title`}
                          className="w-full text-sm font-semibold bg-transparent focus:outline-none border-b border-transparent focus:border-[var(--border-strong)] pb-0.5"
                          style={{ color: 'var(--text-primary)' }}
                        />
                        <input
                          type="text"
                          value={question.description}
                          onChange={(e) =>
                            handleUpdateQuestion({ ...question, description: e.target.value })
                          }
                          placeholder="Optional helper text or instructions..."
                          aria-label={`Question ${idx + 1} instructions`}
                          className="w-full text-xs bg-transparent focus:outline-none"
                          style={{ color: 'var(--text-secondary)' }}
                        />
                      </div>

                      {/* Non-interactive Miniature Preview of Response Input */}
                      <div className="mt-3 pt-3 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                        {question.type === 'voice_response' && question.settings.voice && (
                          <div
                            className="p-3 flex flex-wrap items-center justify-between gap-2"
                            style={{
                              backgroundColor: 'var(--bg-secondary)',
                              borderRadius: 'var(--radius-control)',
                            }}
                          >
                            <div className="flex items-center gap-2.5">
                              <div
                                className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                                style={{
                                  backgroundColor: 'var(--accent-primary)',
                                  color: 'var(--accent-contrast)',
                                }}
                              >
                                <Mic className="w-4 h-4" />
                              </div>
                              <div>
                                <p className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                                  Voice Recording Prompt ({question.required ? 'Required' : 'Optional'})
                                </p>
                                <p className="text-[11px] font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                                  {question.settings.voice.minDurationSeconds}s–
                                  {question.settings.voice.maxDurationSeconds}s · Output:{' '}
                                  {question.settings.voice.outputLanguage === 'hi'
                                    ? 'Hindi'
                                    : 'English'}{' '}
                                  (Auto EN/HI)
                                </p>
                              </div>
                            </div>
                            {question.settings.voice.allowTextAlternative && (
                              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                                Text fallback enabled
                              </span>
                            )}
                          </div>
                        )}

                        {(question.type === 'short_answer' || question.type === 'long_answer') && (
                          <div
                            className="px-3 py-2 text-xs border"
                            style={{
                              backgroundColor: 'var(--bg-secondary)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-muted)',
                              borderRadius: 'var(--radius-control)',
                            }}
                          >
                            {question.settings.placeholder || 'Respondent text input'}
                          </div>
                        )}

                        {(question.type === 'multiple_choice' || question.type === 'checkboxes') && (
                          <div className="space-y-1.5">
                            {(question.settings.choices ?? []).slice(0, 4).map((c, ci) => (
                              <div
                                key={ci}
                                className="flex items-center gap-2 text-xs"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                <span
                                  className={`w-3.5 h-3.5 border shrink-0 ${
                                    question.type === 'multiple_choice' ? 'rounded-full' : 'rounded-sm'
                                  }`}
                                  style={{ borderColor: 'var(--border-strong)' }}
                                />
                                <span className="truncate">{c}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {question.type === 'dropdown' && (
                          <div
                            className="px-3 py-2 text-xs border flex items-center justify-between"
                            style={{
                              backgroundColor: 'var(--bg-secondary)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-secondary)',
                              borderRadius: 'var(--radius-control)',
                            }}
                          >
                            <span>Select from {question.settings.choices?.length ?? 0} options</span>
                            <span>▾</span>
                          </div>
                        )}

                        {question.type === 'rating_scale' && (
                          <div className="flex items-center gap-2">
                            {Array.from(
                              { length: question.settings.scaleMax ?? 5 },
                              (_, i) => i + 1
                            ).map((n) => (
                              <Star
                                key={n}
                                className="w-4 h-4"
                                style={{ color: 'var(--accent-secondary)' }}
                              />
                            ))}
                          </div>
                        )}

                        {question.type === 'linear_scale' && (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {Array.from(
                              {
                                length:
                                  (question.settings.scaleMax ?? 10) -
                                  (question.settings.scaleMin ?? 1) +
                                  1,
                              },
                              (_, i) => (question.settings.scaleMin ?? 1) + i
                            ).map((n) => (
                              <span
                                key={n}
                                className="w-6 h-6 text-[11px] font-mono-tabular border flex items-center justify-center rounded"
                                style={{
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                {n}
                              </span>
                            ))}
                          </div>
                        )}

                        {question.type === 'date' && (
                          <div
                            className="px-3 py-2 text-xs border w-48"
                            style={{
                              backgroundColor: 'var(--bg-secondary)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-muted)',
                              borderRadius: 'var(--radius-control)',
                            }}
                          >
                            YYYY - MM - DD
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* RIGHT PANEL: Question, Conditional Logic & Timer Settings */}
          <div className="lg:col-span-4 xl:col-span-3">
            <QuestionSettingsPanel
              selectedQuestion={selectedQuestion}
              allQuestions={draftForm.questions}
              timerSettings={draftForm.timerSettings}
              onUpdateQuestion={handleUpdateQuestion}
              onUpdateTimer={(nextTimer) => commitDraft({ ...draftForm, timerSettings: nextTimer })}
            />
          </div>
        </div>
      )}

      <ShareFormModal form={shareTarget} onClose={() => setShareTarget(null)} />
    </div>
  );
};
