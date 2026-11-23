import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  HeartPulse,
  Languages,
  ListChecks,
  MessageSquareQuote,
  Mic,
  Plus,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PHASE_3_ETHICAL_DISCLAIMER } from '../../services/voiceIntelligenceService';
import { computeAnalytics, getQuestionTypeLabel } from '../../utils/formHelpers';

export const AnalyticsView: React.FC = () => {
  const { forms, responses, setRoute, createNewFormAndEdit } = useApp();
  const [questionFilterFormId, setQuestionFilterFormId] = useState<string>('all');

  const analytics = useMemo(() => computeAnalytics(forms, responses), [forms, responses]);

  const maxTrendValue = Math.max(1, ...analytics.trends.map((t) => t.total));

  const voicePct =
    analytics.totalSubmissions > 0
      ? Math.round((analytics.voiceSubmissionsCount / analytics.totalSubmissions) * 100)
      : 0;
  const textPct = analytics.totalSubmissions > 0 ? 100 - voicePct : 0;
  const anonymousPct =
    analytics.totalSubmissions > 0
      ? Math.round((analytics.anonymousSubmissionsCount / analytics.totalSubmissions) * 100)
      : 0;

  const totalVoiceSegments = analytics.languageDistribution.reduce((s, item) => s + item.count, 0);

  const filteredQuestionSummaries = useMemo(() => {
    if (questionFilterFormId === 'all') return analytics.questionSummaries;
    return analytics.questionSummaries.filter((q) => q.formId === questionFilterFormId);
  }, [analytics.questionSummaries, questionFilterFormId]);

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const voiceStroke = (voicePct / 100) * circumference;

  const futureModules = [
    {
      title: 'Emotion Analysis (Phase 3)',
      description:
        'Reserved contract for Happy, Sad, Frustrated, Angry, Neutral, Excited, and Uncertain confidence scores.',
      icon: HeartPulse,
    },
    {
      title: 'Sentiment Polarity (Phase 3)',
      description:
        'Reserved polarity scoring contract across English, Hindi, and EN-HI code-switched transcripts.',
      icon: Activity,
    },
    {
      title: 'Speech Patterns (Phase 3)',
      description:
        'Reserved timeline variation and speaking-rate modeling gated by explicit respondent consent.',
      icon: Mic,
    },
    {
      title: 'Thematic Digests (Phase 3)',
      description:
        'Reserved cross-form synthesis layered safely on top of preserved original transcripts.',
      icon: MessageSquareQuote,
    },
  ];

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h1
          className="text-2xl font-bold font-display tracking-tight"
          style={{ color: 'var(--text-primary)' }}
        >
          Analytics
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
          Verified submission metrics, multilingual language distribution, privacy mode split, and
          question-wise breakdowns.
        </p>
      </div>

      {responses.length === 0 ? (
        <div
          className="border p-12 text-center space-y-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-card)',
          }}
        >
          <BarChart3 className="w-9 h-9 mx-auto" style={{ color: 'var(--text-muted)' }} />
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
            Analytics will appear once your forms start receiving responses.
          </h2>
          <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
            {forms.length === 0
              ? 'Create and publish your first voice-enabled form to begin collecting real response analytics.'
              : 'Share one of your forms with respondents to see submission trends and modality breakdowns.'}
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            {forms.length === 0 ? (
              <button
                type="button"
                onClick={() => void createNewFormAndEdit()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <Plus className="w-4 h-4" />
                Create Form
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setRoute('forms')}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border hover:bg-[var(--bg-hover)]"
                style={{
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                Go to My Forms
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Top KPI Row */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              {
                label: 'Total Submissions',
                value: analytics.totalSubmissions,
                sub: `Across ${analytics.totalForms} forms`,
              },
              {
                label: 'Voice Submissions',
                value: analytics.voiceSubmissionsCount,
                sub: `${voicePct}% of responses`,
              },
              {
                label: 'Text-Only',
                value: analytics.textOnlySubmissionsCount,
                sub: `${textPct}% of responses`,
              },
              {
                label: 'Anonymous Responses',
                value: analytics.anonymousSubmissionsCount,
                sub: `${anonymousPct}% anonymous · ${analytics.identifiedSubmissionsCount} identified`,
              },
              {
                label: 'Avg. Completion Rate',
                value: `${analytics.averageCompletionRate}%`,
                sub: `${analytics.activeForms} published forms`,
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="border p-5"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  borderRadius: 'var(--radius-card)',
                  boxShadow: 'var(--shadow-card)',
                }}
              >
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  {kpi.label}
                </span>
                <div
                  className="text-3xl font-bold font-display tabular-nums mt-2"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {kpi.value}
                </div>
                <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                  {kpi.sub}
                </p>
              </div>
            ))}
          </section>

          {/* Charts Row: Trends + Voice vs Text Distribution */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div
              className="lg:col-span-8 border p-5 sm:p-6 space-y-5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-card)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                  <h2
                    className="text-base font-semibold font-display"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    7-Day Response Trend
                  </h2>
                </div>

                <div className="flex items-center gap-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-sm"
                      style={{ backgroundColor: 'var(--accent-primary)' }}
                    />
                    Voice Included
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-sm"
                      style={{ backgroundColor: 'var(--accent-secondary)' }}
                    />
                    Text Only
                  </span>
                </div>
              </div>

              <div className="h-56 flex items-end gap-3 pt-6">
                {analytics.trends.map((point) => {
                  const totalHeightPct = Math.round((point.total / maxTrendValue) * 100);
                  const voiceHeightPct =
                    point.total > 0 ? Math.round((point.voice / point.total) * 100) : 0;

                  return (
                    <div
                      key={point.dateLabel}
                      className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
                    >
                      <span
                        className="text-xs font-mono-tabular"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {point.total}
                      </span>
                      <div
                        className="w-full max-w-[44px] flex flex-col justify-end overflow-hidden transition-all"
                        style={{
                          height: `${Math.max(6, totalHeightPct)}%`,
                          backgroundColor:
                            point.total === 0 ? 'var(--bg-secondary)' : 'var(--accent-secondary)',
                          borderRadius: '6px 6px 2px 2px',
                        }}
                        title={`${point.dateLabel}: ${point.voice} voice, ${point.textOnly} text-only`}
                      >
                        {point.voice > 0 && (
                          <div
                            style={{
                              height: `${voiceHeightPct}%`,
                              backgroundColor: 'var(--accent-primary)',
                            }}
                          />
                        )}
                      </div>
                      <span
                        className="text-[11px] font-mono-tabular whitespace-nowrap"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {point.dateLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div
              className="lg:col-span-4 border p-5 sm:p-6 flex flex-col justify-between gap-5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-card)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div>
                <h2
                  className="text-base font-semibold font-display"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Text vs. Voice Distribution
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Share of submissions containing spoken audio
                </p>
              </div>

              <div className="flex items-center justify-center py-2">
                <div className="relative w-36 h-36 flex items-center justify-center">
                  <svg className="w-36 h-36 -rotate-90" viewBox="0 0 132 132">
                    <circle
                      cx="66"
                      cy="66"
                      r={radius}
                      fill="none"
                      stroke="var(--bg-secondary)"
                      strokeWidth="14"
                    />
                    <circle
                      cx="66"
                      cy="66"
                      r={radius}
                      fill="none"
                      stroke="var(--accent-secondary)"
                      strokeWidth="14"
                    />
                    <circle
                      cx="66"
                      cy="66"
                      r={radius}
                      fill="none"
                      stroke="var(--accent-primary)"
                      strokeWidth="14"
                      strokeDasharray={`${voiceStroke} ${circumference}`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span
                      className="text-2xl font-bold font-display tabular-nums"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {voicePct}%
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Voice
                    </span>
                  </div>
                </div>
              </div>

              <div
                className="space-y-2 pt-3 border-t text-xs tabular-nums"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}>
                    <span
                      className="w-2.5 h-2.5 rounded-sm"
                      style={{ backgroundColor: 'var(--accent-primary)' }}
                    />
                    Voice Responses
                  </span>
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {analytics.voiceSubmissionsCount} ({voicePct}%)
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}>
                    <span
                      className="w-2.5 h-2.5 rounded-sm"
                      style={{ backgroundColor: 'var(--accent-secondary)' }}
                    />
                    Text-Only Responses
                  </span>
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {analytics.textOnlySubmissionsCount} ({textPct}%)
                  </strong>
                </div>
              </div>
            </div>
          </section>

          {/* Language Distribution & Identity Mode Breakdown */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div
              className="border p-5 sm:p-6 space-y-4"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-card)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Languages className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                  <h2
                    className="text-base font-semibold font-display"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Spoken Language Distribution
                  </h2>
                </div>
                <span className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  {totalVoiceSegments} voice clips
                </span>
              </div>

              {analytics.languageDistribution.length === 0 ? (
                <p className="text-xs py-4" style={{ color: 'var(--text-muted)' }}>
                  No spoken voice clips processed yet. Language detection counts appear once voice
                  recordings are submitted.
                </p>
              ) : (
                <div className="space-y-3">
                  {analytics.languageDistribution.map((item) => {
                    const pct =
                      totalVoiceSegments > 0
                        ? Math.round((item.count / totalVoiceSegments) * 100)
                        : 0;
                    return (
                      <div key={item.language} className="space-y-1">
                        <div className="flex items-center justify-between text-xs tabular-nums">
                          <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                            {item.label}
                          </span>
                          <span style={{ color: 'var(--text-secondary)' }}>
                            {item.count} ({pct}%)
                          </span>
                        </div>
                        <div
                          className="h-2 w-full rounded-full overflow-hidden"
                          style={{ backgroundColor: 'var(--bg-secondary)' }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: 'var(--accent-primary)',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div
              className="border p-5 sm:p-6 space-y-4"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-card)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                  <h2
                    className="text-base font-semibold font-display"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Privacy & Identity Breakdown
                  </h2>
                </div>
                <span className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  {forms.filter((f) => f.anonymousMode).length} anonymous forms
                </span>
              </div>

              <div className="space-y-3 pt-1">
                {[
                  {
                    label: 'Anonymous Feedback Submissions',
                    count: analytics.anonymousSubmissionsCount,
                    pct: anonymousPct,
                    color: 'var(--accent-primary)',
                  },
                  {
                    label: 'Identified Submissions',
                    count: analytics.identifiedSubmissionsCount,
                    pct: 100 - anonymousPct,
                    color: 'var(--accent-secondary)',
                  },
                ].map((row) => (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                        {row.label}
                      </span>
                      <span style={{ color: 'var(--text-secondary)' }}>
                        {row.count} ({row.pct}%)
                      </span>
                    </div>
                    <div
                      className="h-2 w-full rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--bg-secondary)' }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${row.pct}%`,
                          backgroundColor: row.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Forms with Anonymous Feedback enabled strip all respondent names, emails, and
                account metadata before persistence.
              </p>
            </div>
          </section>

          {/* Form-wise Breakdown Table */}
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
              className="px-5 py-4 border-b flex items-center gap-2"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <BarChart3 className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <h2
                className="text-base font-semibold font-display"
                style={{ color: 'var(--text-primary)' }}
              >
                Form-Wise Response Counts
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr
                    className="border-b text-xs"
                    style={{
                      borderColor: 'var(--border-hairline)',
                      backgroundColor: 'var(--bg-secondary)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <th className="py-3 px-5 font-medium">Form Title</th>
                    <th className="py-3 px-4 font-medium">Privacy Mode</th>
                    <th className="py-3 px-4 font-medium text-right">Total</th>
                    <th className="py-3 px-4 font-medium text-right">Voice</th>
                    <th className="py-3 px-4 font-medium text-right">Text Only</th>
                    <th className="py-3 px-5 font-medium text-right">Completion Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-sm tabular-nums" style={{ borderColor: 'var(--border-hairline)' }}>
                  {analytics.formBreakdown.map((row) => (
                    <tr key={row.formId} className="hover:bg-[var(--bg-secondary)] transition-colors">
                      <td className="py-3.5 px-5 font-medium" style={{ color: 'var(--text-primary)' }}>
                        {row.formTitle}
                      </td>
                      <td className="py-3.5 px-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {row.anonymousMode ? 'Anonymous' : 'Identified'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular" style={{ color: 'var(--text-primary)' }}>
                        {row.totalResponses}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular" style={{ color: 'var(--accent-primary)' }}>
                        {row.voiceResponses}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular" style={{ color: 'var(--text-secondary)' }}>
                        {row.textOnlyResponses}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono-tabular" style={{ color: 'var(--text-primary)' }}>
                        {row.completionRate > 0 ? `${row.completionRate}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Question-Wise Response Summaries */}
          {analytics.questionSummaries.length > 0 && (
            <section
              className="border p-5 sm:p-6 space-y-5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-card)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ListChecks className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                  <h2
                    className="text-base font-semibold font-display"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Question-Wise Response Summaries
                  </h2>
                </div>

                <select
                  aria-label="Filter question summaries by form"
                  value={questionFilterFormId}
                  onChange={(e) => setQuestionFilterFormId(e.target.value)}
                  className="px-3 py-1.5 text-xs font-medium border max-w-xs truncate"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  <option value="all">All Forms with Responses</option>
                  {forms
                    .filter((f) => responses.some((r) => r.formId === f.id))
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.title}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredQuestionSummaries.map((qSum) => (
                  <div
                    key={`${qSum.formId}_${qSum.questionId}`}
                    className="p-4 border space-y-3"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-hairline)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  >
                    <div>
                      <div
                        className="flex flex-wrap items-center justify-between gap-2 text-[11px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <span className="truncate">{qSum.formTitle}</span>
                        <span className="font-mono-tabular shrink-0">
                          {qSum.totalAnswers} answers · {getQuestionTypeLabel(qSum.questionType)}
                        </span>
                      </div>
                      <h3
                        className="text-sm font-semibold mt-1"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {qSum.questionTitle}
                      </h3>
                    </div>

                    {qSum.averageNumeric !== null && qSum.averageNumeric !== undefined && (
                      <div className="flex items-baseline gap-2 tabular-nums">
                        <span
                          className="text-2xl font-bold font-display"
                          style={{ color: 'var(--accent-primary)' }}
                        >
                          {qSum.averageNumeric}
                        </span>
                        <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                          / {qSum.numericScaleMax ?? 5} average score
                        </span>
                      </div>
                    )}

                    {qSum.choiceBreakdown && qSum.choiceBreakdown.length > 0 && (
                      <div className="space-y-2">
                        {qSum.choiceBreakdown.map((ch) => (
                          <div key={ch.choice} className="space-y-1">
                            <div className="flex items-center justify-between text-xs tabular-nums">
                              <span className="truncate" style={{ color: 'var(--text-primary)' }}>
                                {ch.choice}
                              </span>
                              <span style={{ color: 'var(--text-secondary)' }}>
                                {ch.count} ({ch.percentage}%)
                              </span>
                            </div>
                            <div
                              className="h-1.5 w-full rounded-full overflow-hidden"
                              style={{ backgroundColor: 'var(--bg-surface)' }}
                            >
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${ch.percentage}%`,
                                  backgroundColor: 'var(--accent-primary)',
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {qSum.questionType === 'voice_response' && (
                      <div className="space-y-2">
                        <div
                          className="flex flex-wrap items-center gap-3 text-xs tabular-nums"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          <span>Voice clips: {qSum.voiceCount}</span>
                          <span aria-hidden="true">·</span>
                          <span>Text fallback: {qSum.textCount}</span>
                          <span aria-hidden="true">·</span>
                          <span>Translated: {qSum.translatedCount}</span>
                        </div>
                        {qSum.sampleTranslatedSnippets &&
                          qSum.sampleTranslatedSnippets.length > 0 && (
                            <div className="space-y-1.5">
                              {qSum.sampleTranslatedSnippets.map((snippet, sIdx) => (
                                <p
                                  key={sIdx}
                                  className="text-xs p-2 border line-clamp-2"
                                  style={{
                                    backgroundColor: 'var(--bg-surface)',
                                    borderColor: 'var(--border-hairline)',
                                    color: 'var(--text-secondary)',
                                    borderRadius: '6px',
                                  }}
                                >
                                  “{snippet}”
                                </p>
                              ))}
                            </div>
                          )}
                      </div>
                    )}

                    {(qSum.questionType === 'short_answer' ||
                      qSum.questionType === 'long_answer' ||
                      qSum.questionType === 'date') && (
                      <p className="text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                        {qSum.totalAnswers} written responses recorded
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* Phase 3 Reserved Architecture Contract (No emotion analysis implemented) */}
      <section
        className="border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: 'var(--bg-secondary)',
          borderColor: 'var(--border-hairline)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <h2
              className="text-base font-semibold font-display"
              style={{ color: 'var(--text-primary)' }}
            >
              Phase 3 Reserved Voice Intelligence Architecture
            </h2>
          </div>
          <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Not Implemented (Phase 3)
          </span>
        </div>

        <p className="text-xs leading-relaxed max-w-3xl" style={{ color: 'var(--text-secondary)' }}>
          {PHASE_3_ETHICAL_DISCLAIMER}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          {futureModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.title}
                className="p-4 border space-y-2"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <Icon className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                  <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                    Reserved
                  </span>
                </div>
                <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {mod.title}
                </h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {mod.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
