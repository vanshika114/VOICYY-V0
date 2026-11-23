import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Globe, ShieldCheck, X } from 'lucide-react';
import { Form } from '../../types/voicyy';
import { getPublishedFormUrl } from '../../utils/formHelpers';
import { useApp } from '../../context/AppContext';

interface ShareFormModalProps {
  form: Form | null;
  onClose: () => void;
}

export const ShareFormModal: React.FC<ShareFormModalProps> = ({ form, onClose }) => {
  const { forms, publishForm, openPublishedForm, pushToast } = useApp();
  const [copied, setCopied] = useState(false);
  const [publishing, setPublishing] = useState(false);

  if (!form) return null;

  const liveForm = forms.find((f) => f.id === form.id) ?? form;
  const isPublished = liveForm.status === 'published';
  const shareUrl = getPublishedFormUrl(liveForm.publishedSlug);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      pushToast('Form link copied to clipboard', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      pushToast('Select and copy the URL manually', 'warning');
    }
  };

  const handlePublishNow = async () => {
    setPublishing(true);
    try {
      await publishForm(liveForm.id);
    } finally {
      setPublishing(false);
    }
  };

  const handleOpenLive = async () => {
    setPublishing(true);
    try {
      let targetSlug = liveForm.publishedSlug;
      if (!isPublished) {
        const published = await publishForm(liveForm.id);
        if (published?.publishedSlug) targetSlug = published.publishedSlug;
      }
      onClose();
      openPublishedForm(targetSlug);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div
        className="w-full max-w-lg border p-6 shadow-xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div
          className="flex items-start justify-between gap-4 pb-4 border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div>
            <h2
              id="share-modal-title"
              className="text-lg font-semibold font-display"
              style={{ color: 'var(--text-primary)' }}
            >
              Share Form
            </h2>
            <p className="text-sm mt-0.5 line-clamp-1" style={{ color: 'var(--text-secondary)' }}>
              {liveForm.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg transition-colors hover:bg-[var(--bg-hover)]"
            style={{ color: 'var(--text-secondary)' }}
            aria-label="Close share modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-5 space-y-5">
          {!isPublished ? (
            <div
              className="p-4 border flex items-start justify-between gap-4"
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <div>
                <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                  Form is currently {liveForm.status}
                </p>
                <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                  Publish this form to activate its shareable respondent link.
                </p>
              </div>
              <button
                type="button"
                disabled={publishing}
                onClick={() => void handlePublishNow()}
                className="px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                {publishing ? 'Publishing...' : 'Publish Now'}
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--status-success)' }}>
                <Globe className="w-4 h-4 shrink-0" />
                <span className="font-medium">
                  Published · Output: {liveForm.outputLanguage === 'hi' ? 'Hindi' : 'English'}
                </span>
              </div>
              {liveForm.anonymousMode && (
                <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--accent-primary)' }}>
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span className="font-medium">
                    Anonymous Feedback Enabled — no respondent identifiers or emails collected
                  </span>
                </div>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="share-url-input"
              className="block text-xs font-medium mb-2"
              style={{ color: 'var(--text-secondary)' }}
            >
              Shareable Respondent URL
            </label>
            <div className="flex items-center gap-2">
              <input
                id="share-url-input"
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 px-3 py-2.5 text-xs font-mono-tabular border bg-transparent min-w-0"
                style={{
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                  backgroundColor: 'var(--bg-secondary)',
                  borderRadius: 'var(--radius-control)',
                }}
              />
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border whitespace-nowrap shrink-0 transition-colors hover:bg-[var(--bg-hover)]"
                style={{
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy Link'}
              </button>
            </div>
          </div>
        </div>

        <div
          className="flex items-center justify-end gap-3 pt-4 border-t"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium transition-colors hover:bg-[var(--bg-hover)]"
            style={{
              color: 'var(--text-secondary)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            Close
          </button>
          <button
            type="button"
            disabled={publishing}
            onClick={() => void handleOpenLive()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <ExternalLink className="w-4 h-4" />
            {publishing ? 'Opening...' : 'Open Respondent View'}
          </button>
        </div>
      </div>
    </div>
  );
};
