import React, { useMemo, useState } from 'react';
import {
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  Inbox,
  Mic,
  Plus,
  Search,
  Share2,
  Shield,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Form, FormStatus } from '../../types/voicyy';
import { FORM_TEMPLATES, formatShortDate } from '../../utils/formHelpers';
import { ShareFormModal } from '../Common/ShareFormModal';

type SortOption = 'updated' | 'responses' | 'title';

export const MyFormsView: React.FC = () => {
  const {
    forms,
    responses,
    globalSearch,
    setGlobalSearch,
    createNewFormAndEdit,
    openFormInBuilder,
    openFormPreview,
    openPublishedForm,
    publishForm,
    toggleFormStatus,
    duplicateForm,
    deleteForm,
    setFilterResponsesFormId,
    setRoute,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState<'all' | FormStatus>('all');
  const [sortBy, setSortBy] = useState<SortOption>('updated');
  const [shareTarget, setShareTarget] = useState<Form | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const responseCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of responses) {
      map[r.formId] = (map[r.formId] ?? 0) + 1;
    }
    return map;
  }, [responses]);

  const filteredForms = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return forms
      .filter((f) => {
        if (statusFilter !== 'all' && f.status !== statusFilter) return false;
        if (q && !f.title.toLowerCase().includes(q) && !f.description.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'title') return a.title.localeCompare(b.title);
        if (sortBy === 'responses') {
          return (responseCountMap[b.id] ?? 0) - (responseCountMap[a.id] ?? 0);
        }
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [forms, globalSearch, responseCountMap, sortBy, statusFilter]);

  const statusColor = (status: FormStatus) => {
    if (status === 'published') return 'var(--status-success)';
    if (status === 'closed') return 'var(--text-muted)';
    return 'var(--status-warning)';
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold font-display tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            My Forms
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Manage feedback surveys, anonymous forms, schedules, share links, and submissions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void createNewFormAndEdit()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: 'var(--accent-contrast)',
            borderRadius: 'var(--radius-control)',
          }}
        >
          <Plus className="w-4 h-4" />
          Create Form
        </button>
      </div>

      {/* Filter & Sort Toolbar */}
      <div
        className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center p-1 gap-1"
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderRadius: 'var(--radius-control)',
            }}
            role="tablist"
            aria-label="Filter forms by status"
          >
            {(['all', 'published', 'draft', 'closed'] as const).map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(status)}
                  className="px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap"
                  style={{
                    borderRadius: 'calc(var(--radius-control) - 2px)',
                    backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                    boxShadow: active ? 'var(--shadow-card)' : 'none',
                  }}
                >
                  {status}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1 sm:w-60">
            <Search
              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Filter forms..."
              aria-label="Filter forms by title or description"
              className="w-full pl-8 pr-3 py-1.5 text-xs border"
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
                borderRadius: 'var(--radius-control)',
              }}
            />
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="forms-sort-select"
              className="text-xs whitespace-nowrap"
              style={{ color: 'var(--text-muted)' }}
            >
              Sort by
            </label>
            <select
              id="forms-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="px-2.5 py-1.5 text-xs border font-medium"
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <option value="updated">Recently Updated</option>
              <option value="responses">Most Responses</option>
              <option value="title">Alphabetical</option>
            </select>
          </div>
        </div>
      </div>

      {/* Empty State or Forms Grid */}
      {forms.length === 0 ? (
        <div
          className="p-10 text-center border space-y-6"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-card)',
          }}
        >
          <div>
            <p className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
              No forms created yet. Create your first feedback form or start with a survey template.
            </p>
            <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
              Configure optional or required voice prompts, conditional branching, and anonymous feedback mode.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-left max-w-4xl mx-auto">
            {FORM_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => void createNewFormAndEdit(tpl.id)}
                className="p-4 border hover:bg-[var(--bg-secondary)] transition-colors flex flex-col justify-between gap-2 cursor-pointer"
                style={{
                  borderColor: 'var(--border-hairline)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <div>
                  <span
                    className="text-[11px] font-semibold"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    {tpl.category}
                  </span>
                  <div className="text-xs font-semibold mt-1" style={{ color: 'var(--text-primary)' }}>
                    {tpl.name}
                  </div>
                  <p className="text-[11px] mt-1 leading-snug" style={{ color: 'var(--text-muted)' }}>
                    {tpl.description}
                  </p>
                </div>
                <span className="text-[11px] font-medium" style={{ color: 'var(--accent-primary)' }}>
                  Use template →
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void createNewFormAndEdit()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium cursor-pointer"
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
      ) : filteredForms.length === 0 ? (
        <div
          className="p-12 text-center border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-card)',
          }}
        >
          <p className="text-base font-medium" style={{ color: 'var(--text-primary)' }}>
            No matching forms found
          </p>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Try adjusting your search or status filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setGlobalSearch('');
              setStatusFilter('all');
            }}
            className="mt-4 px-4 py-2 text-xs font-medium border hover:bg-[var(--bg-hover)]"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredForms.map((form) => {
            const respCount = responseCountMap[form.id] ?? 0;
            const hasVoice = form.questions.some((q) => q.type === 'voice_response');
            const isConfirmingDelete = confirmDeleteId === form.id;

            return (
              <article
                key={form.id}
                className="border p-5 flex flex-col justify-between gap-5 transition-colors"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  borderRadius: 'var(--radius-card)',
                  boxShadow: 'var(--shadow-card)',
                }}
              >
                <div>
                  <div
                    className="flex items-center justify-between gap-2 text-xs tabular-nums"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                      <span
                        className="font-semibold capitalize"
                        style={{ color: statusColor(form.status) }}
                      >
                        {form.status}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Created {formatShortDate(form.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{form.questions.length} questions</span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {form.anonymousMode && (
                        <span
                          className="inline-flex items-center gap-1 text-xs font-medium"
                          style={{ color: 'var(--status-success)' }}
                        >
                          <Shield className="w-3.5 h-3.5" />
                          Anonymous
                        </span>
                      )}
                      {hasVoice && (
                        <span
                          className="inline-flex items-center gap-1 text-xs font-medium"
                          style={{ color: 'var(--accent-primary)' }}
                        >
                          <Mic className="w-3.5 h-3.5" />
                          Voice
                        </span>
                      )}
                    </div>
                  </div>

                  <h2
                    className="text-lg font-semibold font-display mt-2.5 leading-snug"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {form.title}
                  </h2>
                  <p
                    className="text-sm mt-1.5 line-clamp-2 leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {form.description || 'No description provided.'}
                  </p>

                  <div
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs mt-4 pt-3 border-t tabular-nums"
                    style={{
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                      {respCount}
                      {form.maxResponses ? ` / ${form.maxResponses}` : ''}{' '}
                      {respCount === 1 ? 'response' : 'responses'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Output: {form.outputLanguage === 'hi' ? 'Hindi' : 'English'}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Timer:{' '}
                      {form.timerSettings.mode === 'none'
                        ? 'None'
                        : form.timerSettings.mode === 'per_question'
                        ? 'Per question'
                        : `${Math.round(form.timerSettings.entireFormDurationSeconds / 60)}m total`}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openFormInBuilder(form.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border hover:bg-[var(--bg-hover)] whitespace-nowrap"
                      style={{
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                        borderRadius: 'var(--radius-control)',
                      }}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => openFormPreview(form.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border hover:bg-[var(--bg-hover)] whitespace-nowrap"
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
                      onClick={() => setShareTarget(form)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border hover:bg-[var(--bg-hover)] whitespace-nowrap"
                      style={{
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                        borderRadius: 'var(--radius-control)',
                      }}
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Share
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setFilterResponsesFormId(form.id);
                        setRoute('responses');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border hover:bg-[var(--bg-hover)] whitespace-nowrap"
                      style={{
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                        borderRadius: 'var(--radius-control)',
                      }}
                    >
                      <Inbox className="w-3.5 h-3.5" />
                      Responses
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    {form.status === 'draft' ? (
                      <button
                        type="button"
                        onClick={() => void publishForm(form.id)}
                        className="px-2.5 py-1.5 text-xs font-medium whitespace-nowrap"
                        style={{
                          backgroundColor: 'var(--accent-primary)',
                          color: 'var(--accent-contrast)',
                          borderRadius: 'var(--radius-control)',
                        }}
                      >
                        Publish
                      </button>
                    ) : form.status === 'published' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openPublishedForm(form.publishedSlug)}
                          className="p-1.5 hover:bg-[var(--bg-hover)] rounded-md"
                          style={{ color: 'var(--accent-primary)' }}
                          title="Open live respondent form"
                          aria-label={`Open live ${form.title}`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleFormStatus(form.id, 'closed')}
                          className="px-2 py-1 text-xs hover:underline"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Close
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void toggleFormStatus(form.id, 'published')}
                        className="px-2 py-1 text-xs hover:underline"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        Reopen
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void duplicateForm(form.id)}
                      className="p-1.5 hover:bg-[var(--bg-hover)] rounded-md"
                      style={{ color: 'var(--text-secondary)' }}
                      title="Duplicate form"
                      aria-label={`Duplicate ${form.title}`}
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>

                    {isConfirmingDelete ? (
                      <button
                        type="button"
                        onClick={() => {
                          void deleteForm(form.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2 py-1 text-xs font-medium"
                        style={{
                          backgroundColor: 'var(--status-danger)',
                          color: '#FFFFFF',
                          borderRadius: 'var(--radius-control)',
                        }}
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(form.id)}
                        className="p-1.5 hover:bg-[var(--bg-hover)] rounded-md"
                        style={{ color: 'var(--text-muted)' }}
                        title="Delete form"
                        aria-label={`Delete ${form.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ShareFormModal form={shareTarget} onClose={() => setShareTarget(null)} />
    </div>
  );
};
