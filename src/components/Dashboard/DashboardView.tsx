import React, { useState } from 'react';
import {
  AlignLeft,
  ArrowRight,
  BarChart3,
  Clock,
  Edit3,
  Eye,
  FileText,
  Inbox,
  Mic,
  Plus,
  Share2,
  Shield,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Form } from '../../types/voicyy';
import { FORM_TEMPLATES, formatRelativeTime, formatShortDate } from '../../utils/formHelpers';
import { ShareFormModal } from '../Common/ShareFormModal';

export const DashboardView: React.FC = () => {
  const {
    user,
    forms,
    responses,
    activities,
    createNewFormAndEdit,
    openFormInBuilder,
    openFormPreview,
    setRoute,
    setFilterResponsesFormId,
  } = useApp();

  const [shareTarget, setShareTarget] = useState<Form | null>(null);

  if (!user) return null;

  const totalForms = forms.length;
  const publishedForms = forms.filter((f) => f.status === 'published').length;
  const totalResponses = responses.length;
  const voiceResponsesCount = responses.filter((r) => r.hasVoiceResponses).length;
  const textResponsesCount = responses.filter((r) => r.hasTextResponses).length;
  const anonymousResponsesCount = responses.filter((r) => Boolean(r.isAnonymous)).length;

  const recentForms = [...forms]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 5);

  const stats = [
    {
      label: 'Total Forms Created',
      value: totalForms,
      detail:
        totalForms === 0
          ? 'No forms created yet'
          : `${forms.filter((f) => f.status === 'draft').length} drafts in progress`,
      icon: FileText,
    },
    {
      label: 'Published Forms',
      value: publishedForms,
      detail: publishedForms === 0 ? 'None published yet' : 'Live and accepting feedback',
      icon: Clock,
    },
    {
      label: 'Total Responses',
      value: totalResponses,
      detail: totalResponses === 0 ? 'No responses received yet' : 'Verified submissions stored',
      icon: Inbox,
    },
    {
      label: 'Voice Responses',
      value: voiceResponsesCount,
      detail:
        totalResponses > 0
          ? `${Math.round((voiceResponsesCount / totalResponses) * 100)}% include spoken audio`
          : 'No voice recordings yet',
      icon: Mic,
    },
    {
      label: 'Text Responses',
      value: textResponsesCount,
      detail:
        totalResponses > 0
          ? `${Math.round((textResponsesCount / totalResponses) * 100)}% include written input`
          : 'No text answers yet',
      icon: AlignLeft,
    },
    {
      label: 'Anonymous Responses',
      value: anonymousResponsesCount,
      detail:
        totalResponses > 0
          ? `${anonymousResponsesCount} submitted without identity`
          : 'Privacy-preserving feedback mode',
      icon: Shield,
    },
  ];

  const statusColor = (status: Form['status']) => {
    if (status === 'published') return 'var(--status-success)';
    if (status === 'closed') return 'var(--text-muted)';
    return 'var(--status-warning)';
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Welcome Banner */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            {user.organization} · {user.email}
          </p>
          <h1
            className="text-2xl sm:text-3xl font-bold font-display mt-1 tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            Welcome, {user.displayName}
          </h1>
          <p className="text-sm mt-1.5 max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
            Create surveys and feedback forms that let anyone respond in text or natural voice
            across English, Hindi, and code-switched speech.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void createNewFormAndEdit()}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: 'var(--accent-contrast)',
            borderRadius: 'var(--radius-control)',
          }}
        >
          <Plus className="w-4 h-4" />
          Create New Form
        </button>
      </section>

      {/* 6 Dynamic Real-Data KPI Cards */}
      <section
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4"
        aria-label="Key metrics"
      >
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="p-4 sm:p-5 border transition-colors"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-card)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  {stat.label}
                </span>
                <Icon className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
              </div>
              <div
                className="text-2xl sm:text-3xl font-bold font-display tabular-nums mt-2.5"
                style={{ color: 'var(--text-primary)' }}
              >
                {stat.value}
              </div>
              <p className="text-[11px] mt-1.5 leading-snug" style={{ color: 'var(--text-muted)' }}>
                {stat.detail}
              </p>
            </div>
          );
        })}
      </section>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Recent Forms */}
        <section
          className="lg:col-span-7 border overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-card)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div
            className="flex items-center justify-between px-5 py-4 border-b"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div>
              <h2
                className="text-base font-semibold font-display"
                style={{ color: 'var(--text-primary)' }}
              >
                Recent Forms
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Feedback forms and surveys in your workspace
              </p>
            </div>
            {forms.length > 0 && (
              <button
                type="button"
                onClick={() => setRoute('forms')}
                className="inline-flex items-center gap-1 text-xs font-medium hover:underline whitespace-nowrap shrink-0"
                style={{ color: 'var(--accent-primary)' }}
              >
                View all forms
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
            {recentForms.length === 0 ? (
              <div className="p-8 text-center space-y-4">
                <div>
                  <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                    No forms created yet. Create your first feedback form or start from a template.
                  </p>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                    Supports written questions, optional voice prompts, conditional branching, and anonymous feedback.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void createNewFormAndEdit()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--accent-contrast)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Blank Survey
                  </button>
                  {FORM_TEMPLATES.slice(0, 2).map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => void createNewFormAndEdit(tpl.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border hover:bg-[var(--bg-hover)] cursor-pointer"
                      style={{
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                        borderRadius: 'var(--radius-control)',
                      }}
                    >
                      {tpl.name}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              recentForms.map((form) => {
                const count = responses.filter((r) => r.formId === form.id).length;
                const voiceQuestionCount = form.questions.filter(
                  (q) => q.type === 'voice_response'
                ).length;

                return (
                  <div
                    key={form.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors hover:bg-[var(--bg-secondary)]"
                  >
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => openFormInBuilder(form.id)}
                        className="text-sm font-semibold text-left hover:underline truncate block w-full"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {form.title}
                      </button>
                      <div
                        className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs mt-1 tabular-nums"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <span
                          className="font-medium capitalize"
                          style={{ color: statusColor(form.status) }}
                        >
                          {form.status}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{form.anonymousMode ? 'Anonymous' : 'Identified'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{count} responses</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {voiceQuestionCount}{' '}
                          {voiceQuestionCount === 1 ? 'voice prompt' : 'voice prompts'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span style={{ color: 'var(--text-muted)' }}>
                          Updated {formatShortDate(form.updatedAt)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openFormInBuilder(form.id)}
                        className="p-2 border transition-colors hover:bg-[var(--bg-hover)]"
                        style={{
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                          borderRadius: 'var(--radius-control)',
                        }}
                        title="Edit form"
                        aria-label={`Edit ${form.title}`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openFormPreview(form.id)}
                        className="p-2 border transition-colors hover:bg-[var(--bg-hover)]"
                        style={{
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                          borderRadius: 'var(--radius-control)',
                        }}
                        title="Preview form"
                        aria-label={`Preview ${form.title}`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setShareTarget(form)}
                        className="p-2 border transition-colors hover:bg-[var(--bg-hover)]"
                        style={{
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                          borderRadius: 'var(--radius-control)',
                        }}
                        title="Share form"
                        aria-label={`Share ${form.title}`}
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFilterResponsesFormId(form.id);
                          setRoute('responses');
                        }}
                        className="px-3 py-1.5 text-xs font-medium border transition-colors hover:bg-[var(--bg-hover)] whitespace-nowrap"
                        style={{
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                          borderRadius: 'var(--radius-control)',
                        }}
                      >
                        Responses
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right Column: Quick Actions + Recent Activity */}
        <div className="lg:col-span-5 space-y-6">
          <section
            className="border p-5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              borderRadius: 'var(--radius-card)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <h2
              className="text-base font-semibold font-display"
              style={{ color: 'var(--text-primary)' }}
            >
              Quick Actions
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4">
              <button
                type="button"
                onClick={() => void createNewFormAndEdit('general_feedback')}
                className="flex items-center gap-3 p-3 text-left border transition-colors hover:bg-[var(--bg-secondary)]"
                style={{
                  borderColor: 'var(--border-hairline)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <Plus className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                    New Feedback Survey
                  </div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                    Text & optional voice
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => void createNewFormAndEdit('event_feedback')}
                className="flex items-center gap-3 p-3 text-left border transition-colors hover:bg-[var(--bg-secondary)]"
                style={{
                  borderColor: 'var(--border-hairline)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <Shield
                  className="w-4 h-4 shrink-0"
                  style={{ color: 'var(--accent-primary)' }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Anonymous Event Poll
                  </div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                    Branching + anonymous
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFilterResponsesFormId(null);
                  setRoute('responses');
                }}
                className="flex items-center gap-3 p-3 text-left border transition-colors hover:bg-[var(--bg-secondary)]"
                style={{
                  borderColor: 'var(--border-hairline)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <Inbox className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Review Responses
                  </div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                    Audio & EN/HI transcripts
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setRoute('analytics')}
                className="flex items-center gap-3 p-3 text-left border transition-colors hover:bg-[var(--bg-secondary)]"
                style={{
                  borderColor: 'var(--border-hairline)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <BarChart3
                  className="w-4 h-4 shrink-0"
                  style={{ color: 'var(--accent-primary)' }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                    View Analytics
                  </div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                    Languages & question stats
                  </div>
                </div>
              </button>
            </div>
          </section>

          <section
            className="border overflow-hidden"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              borderRadius: 'var(--radius-card)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div
              className="px-5 py-4 border-b"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <h2
                className="text-base font-semibold font-display"
                style={{ color: 'var(--text-primary)' }}
              >
                Recent Activity
              </h2>
            </div>

            <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
              {activities.length === 0 ? (
                <div className="p-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                  No activity recorded yet. Create or publish a form to begin.
                </div>
              ) : (
                activities.slice(0, 6).map((item) => (
                  <div key={item.id} className="px-5 py-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {item.title}
                      </span>
                      <span
                        className="text-[11px] font-mono-tabular shrink-0"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {formatRelativeTime(item.timestamp)}
                      </span>
                    </div>
                    <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {item.detail}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      <ShareFormModal form={shareTarget} onClose={() => setShareTarget(null)} />
    </div>
  );
};
