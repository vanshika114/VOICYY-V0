import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  Clock,
  Copy,
  Download,
  FileAudio,
  Inbox,
  Info,
  Languages,
  Loader2,
  Mic,
  Pause,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import { formatDuration } from '../../services/audioRecorderService';
import { PHASE_3_ETHICAL_DISCLAIMER } from '../../services/voiceIntelligenceService';
import {
  DetectedSpokenLanguage,
  OutputLanguage,
  ProcessingStatus,
  TranslationProcessingStatus,
  VoiceResponse,
} from '../../types/voicyy';
import {
  formatDateTime,
  formatShortDate,
  getQuestionTypeLabel,
  SUPPORTED_OUTPUT_LANGUAGES,
} from '../../utils/formHelpers';

function formatDetectedLanguage(lang: DetectedSpokenLanguage, codeSwitching: boolean): string {
  switch (lang) {
    case 'en':
      return 'English (EN)';
    case 'hi':
      return 'Hindi (हिन्दी)';
    case 'en-hi-mixed':
      return codeSwitching
        ? 'Mixed Hindi–English (Code-Switched)'
        : 'Mixed Hindi–English (EN-HI)';
    case 'unknown':
      return 'Undetermined';
    case 'pending':
    default:
      return 'Auto-detecting...';
  }
}

function getStatusColor(status: ProcessingStatus | TranslationProcessingStatus): string {
  switch (status) {
    case 'Completed':
      return 'var(--status-success)';
    case 'Failed':
      return 'var(--status-danger)';
    case 'Processing':
    case 'Pending':
      return 'var(--status-warning)';
    case 'Disabled':
    default:
      return 'var(--text-muted)';
  }
}

const AuthenticatedAudioPlayer: React.FC<{
  audioStoragePath: string | null;
  recordedAt: string;
  durationSeconds: number;
}> = ({ audioStoragePath, recordedAt, durationSeconds }) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    let createdUrl: string | null = null;
    setPlaying(false);

    if (!audioStoragePath) {
      setBlobUrl(null);
      setError('Audio file reference missing.');
      return;
    }

    setLoading(true);
    setError(null);
    apiClient
      .fetchAudioBlobUrl(audioStoragePath)
      .then((url) => {
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setBlobUrl(url);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load audio recording.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [audioStoragePath]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  return (
    <div
      className="p-4 border space-y-3"
      style={{
        backgroundColor: 'var(--bg-secondary)',
        borderColor: 'var(--border-hairline)',
        borderRadius: 'var(--radius-control)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className="inline-flex items-center gap-1.5 text-xs font-semibold"
          style={{ color: 'var(--text-primary)' }}
        >
          <Volume2 className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
          A. Original Audio
        </span>
        <div
          className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular"
          style={{ color: 'var(--text-secondary)' }}
        >
          <span>Duration: {formatDuration(durationSeconds)}</span>
          <span aria-hidden="true">·</span>
          <span>Recorded {formatDateTime(recordedAt)}</span>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-xs py-2" style={{ color: 'var(--text-secondary)' }}>
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading original audio recording...</span>
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 text-xs py-2" style={{ color: 'var(--status-danger)' }}>
          <FileAudio className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : blobUrl ? (
        <div className="flex flex-col sm:flex-row items-center gap-2.5">
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <audio
            ref={audioRef}
            controls
            src={blobUrl}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
            className="w-full h-10"
          />
        </div>
      ) : null}
    </div>
  );
};

const VoiceResponseInspector: React.FC<{
  voiceResponse: VoiceResponse;
  responseId: string;
}> = ({ voiceResponse, responseId }) => {
  const { retryVoiceProcessing, pushToast } = useApp();
  const [copiedOrig, setCopiedOrig] = useState(false);
  const [copiedTrans, setCopiedTrans] = useState(false);
  const [retryingMode, setRetryingMode] = useState<'translation_only' | 'full' | null>(null);
  const [targetLang, setTargetLang] = useState<OutputLanguage>(
    voiceResponse.transcript.targetOutputLanguage || 'en'
  );

  useEffect(() => {
    setTargetLang(voiceResponse.transcript.targetOutputLanguage || 'en');
  }, [voiceResponse.id, voiceResponse.transcript.targetOutputLanguage]);

  const { transcript, futureAnalysis } = voiceResponse;

  const handleCopy = async (text: string | null, which: 'orig' | 'trans') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'orig') {
        setCopiedOrig(true);
        setTimeout(() => setCopiedOrig(false), 1800);
      } else {
        setCopiedTrans(true);
        setTimeout(() => setCopiedTrans(false), 1800);
      }
      pushToast('Copied to clipboard', 'success');
    } catch {
      pushToast('Unable to copy text automatically', 'warning');
    }
  };

  const handleRetry = async (mode: 'translation_only' | 'full') => {
    setRetryingMode(mode);
    try {
      await retryVoiceProcessing(voiceResponse.id, responseId, {
        mode,
        outputLanguage: targetLang,
      });
    } finally {
      setRetryingMode(null);
    }
  };

  const isInProgress =
    transcript.transcriptionStatus === 'Pending' ||
    transcript.transcriptionStatus === 'Processing' ||
    transcript.translationStatus === 'Pending' ||
    transcript.translationStatus === 'Processing';

  const canRetryTranslationOnly =
    transcript.transcriptionStatus === 'Completed' && Boolean(transcript.originalText);

  return (
    <div className="mt-3 space-y-3">
      {/* A. Original Audio */}
      <AuthenticatedAudioPlayer
        audioStoragePath={voiceResponse.audioStoragePath}
        recordedAt={voiceResponse.recordedAt}
        durationSeconds={voiceResponse.durationSeconds}
      />

      {/* B. Original Transcript */}
      <div
        className="p-4 border space-y-2.5"
        style={{
          borderColor: 'var(--border-hairline)',
          borderRadius: 'var(--radius-control)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <span
              className="inline-flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              <Mic className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              B. Original Transcript
            </span>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Detected Language:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                {formatDetectedLanguage(
                  transcript.originalLanguageDetected,
                  transcript.codeSwitchingDetected
                )}
              </strong>
            </p>
          </div>

          <button
            type="button"
            disabled={!transcript.originalText}
            onClick={() => void handleCopy(transcript.originalText, 'orig')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border hover:bg-[var(--bg-hover)] disabled:opacity-40"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            {copiedOrig ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedOrig ? 'Copied' : 'Copy Transcript'}
          </button>
        </div>

        <div
          className="p-3 border text-sm leading-relaxed whitespace-pre-wrap"
          style={{
            backgroundColor: 'var(--bg-secondary)',
            borderColor: 'var(--border-hairline)',
            color: transcript.originalText ? 'var(--text-primary)' : 'var(--text-muted)',
            borderRadius: '8px',
          }}
        >
          {transcript.originalText ? (
            transcript.originalText
          ) : transcript.transcriptionStatus === 'Failed' ? (
            <span className="italic">
              Transcription failed. Review processing details below and retry.
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 italic text-xs">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Transcribing original speech (preserving English, Hindi, and code-switching)...
            </span>
          )}
        </div>
      </div>

      {/* C. Translated Transcript */}
      <div
        className="p-4 border space-y-2.5"
        style={{
          borderColor: 'var(--border-hairline)',
          borderRadius: 'var(--radius-control)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <span
              className="inline-flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              <Languages className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              C. Translated Transcript
            </span>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Target Output Language:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                {transcript.targetOutputLanguage === 'hi' ? 'Hindi (हिन्दी)' : 'English (EN)'}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canRetryTranslationOnly && (
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Target translation language"
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value as OutputLanguage)}
                  className="px-2 py-1 text-xs border"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  {SUPPORTED_OUTPUT_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={retryingMode !== null || isInProgress}
                  onClick={() => void handleRetry('translation_only')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border hover:bg-[var(--bg-hover)] disabled:opacity-40"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                  title="Translate the saved original transcript without re-uploading audio"
                >
                  <RefreshCw
                    className={`w-3 h-3 ${retryingMode === 'translation_only' ? 'animate-spin' : ''}`}
                  />
                  {transcript.translationStatus === 'Failed'
                    ? 'Retry Translation'
                    : targetLang !== transcript.targetOutputLanguage
                    ? 'Translate'
                    : 'Re-translate'}
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={!transcript.translatedText}
              onClick={() => void handleCopy(transcript.translatedText, 'trans')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border hover:bg-[var(--bg-hover)] disabled:opacity-40"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              {copiedTrans ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedTrans ? 'Copied' : 'Copy Translation'}
            </button>
          </div>
        </div>

        <div
          className="p-3 border text-sm leading-relaxed whitespace-pre-wrap"
          style={{
            backgroundColor: 'var(--bg-secondary)',
            borderColor: 'var(--border-hairline)',
            color: transcript.translatedText ? 'var(--text-primary)' : 'var(--text-muted)',
            borderRadius: '8px',
          }}
        >
          {transcript.translationStatus === 'Disabled' ? (
            <span className="italic text-xs">
              Translated captions are disabled for this question in form settings.
            </span>
          ) : transcript.translatedText ? (
            transcript.translatedText
          ) : transcript.translationStatus === 'Failed' ? (
            <span className="italic text-xs">
              Translation could not be completed. Original transcript remains preserved above — click
              Retry Translation to translate the saved transcript.
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 italic text-xs">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Translating into{' '}
              {transcript.targetOutputLanguage === 'hi' ? 'Hindi' : 'English'}...
            </span>
          )}
        </div>
      </div>

      {/* D. Processing Information */}
      <div
        className="p-4 border space-y-3"
        style={{
          backgroundColor: 'var(--bg-secondary)',
          borderColor: 'var(--border-hairline)',
          borderRadius: 'var(--radius-control)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 text-xs font-semibold"
            style={{ color: 'var(--text-primary)' }}
          >
            <Info className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            D. Processing Information
          </span>

          <div className="flex flex-wrap items-center gap-2">
            {canRetryTranslationOnly && transcript.translationStatus === 'Failed' && (
              <button
                type="button"
                disabled={retryingMode !== null || isInProgress}
                onClick={() => void handleRetry('translation_only')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border hover:bg-[var(--bg-surface)] disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  borderColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <RefreshCw
                  className={`w-3 h-3 ${
                    retryingMode === 'translation_only' ? 'animate-spin' : ''
                  }`}
                />
                Retry Translation Only
              </button>
            )}

            <button
              type="button"
              disabled={retryingMode !== null || isInProgress}
              onClick={() => void handleRetry('full')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border hover:bg-[var(--bg-surface)] disabled:opacity-45"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <RefreshCw className={`w-3 h-3 ${retryingMode === 'full' || isInProgress ? 'animate-spin' : ''}`} />
              {isInProgress
                ? 'Processing...'
                : canRetryTranslationOnly
                ? 'Re-run Full Pipeline'
                : 'Retry Transcription & Translation'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Transcription Status
            </span>
            <span
              className="font-semibold mt-0.5 inline-flex items-center gap-1"
              style={{ color: getStatusColor(transcript.transcriptionStatus) }}
            >
              {transcript.transcriptionStatus}
            </span>
          </div>

          <div>
            <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Translation Status
            </span>
            <span
              className="font-semibold mt-0.5 inline-flex items-center gap-1"
              style={{ color: getStatusColor(transcript.translationStatus) }}
            >
              {transcript.translationStatus}
            </span>
          </div>

          <div>
            <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Processed Timestamp
            </span>
            <span className="font-mono-tabular mt-0.5 block" style={{ color: 'var(--text-primary)' }}>
              {transcript.processedAt ? formatDateTime(transcript.processedAt) : 'Pending'}
            </span>
          </div>
        </div>

        {transcript.processingError && (
          <div
            className="p-2.5 border text-xs flex items-start gap-2"
            style={{
              borderColor: 'var(--status-danger)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--status-danger)',
              borderRadius: '8px',
            }}
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{transcript.processingError}</span>
          </div>
        )}

        {/* Phase 3 Reserved Emotion Analysis Contract */}
        {futureAnalysis && (
          <div
            className="pt-2.5 border-t text-[11px] space-y-1"
            style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 font-medium">
                <Sparkles className="w-3 h-3" />
                Phase 3 Emotion Analysis: Not Implemented (Architecture Reserved)
              </span>
              <span>
                Respondent Consent: {futureAnalysis.consentGiven ? 'Granted' : 'Not granted'}
              </span>
            </div>
            <p>{PHASE_3_ETHICAL_DISCLAIMER}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export const ResponsesView: React.FC = () => {
  const {
    forms,
    responses,
    filterResponsesFormId,
    setFilterResponsesFormId,
    selectedResponseId,
    setSelectedResponseId,
    deleteResponse,
    refreshSingleResponse,
    globalSearch,
    pushToast,
  } = useApp();

  const [modalityFilter, setModalityFilter] = useState<'all' | 'voice' | 'text_only'>('all');
  const [identityFilter, setIdentityFilter] = useState<'all' | 'anonymous' | 'identified'>('all');
  const [datePreset, setDatePreset] = useState<'all' | 'today' | '7d' | '30d' | 'custom'>('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [localSearch, setLocalSearch] = useState('');
  const [exportingFormat, setExportingFormat] = useState<'csv' | 'json' | null>(null);

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredResponses = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;
    const thirtyDaysAgo = now.getTime() - 30 * 24 * 60 * 60 * 1000;
    const customStartMs = customStartDate ? new Date(`${customStartDate}T00:00:00`).getTime() : null;
    const customEndMs = customEndDate ? new Date(`${customEndDate}T23:59:59.999`).getTime() : null;

    return responses.filter((r) => {
      if (filterResponsesFormId && r.formId !== filterResponsesFormId) return false;
      if (modalityFilter === 'voice' && !r.hasVoiceResponses) return false;
      if (modalityFilter === 'text_only' && r.hasVoiceResponses) return false;
      if (identityFilter === 'anonymous' && !r.isAnonymous) return false;
      if (identityFilter === 'identified' && r.isAnonymous) return false;

      if (datePreset !== 'all') {
        const subMs = new Date(r.submittedAt).getTime();
        if (datePreset === 'today' && subMs < startOfToday) return false;
        if (datePreset === '7d' && subMs < sevenDaysAgo) return false;
        if (datePreset === '30d' && subMs < thirtyDaysAgo) return false;
        if (datePreset === 'custom') {
          if (customStartMs !== null && Number.isFinite(customStartMs) && subMs < customStartMs) {
            return false;
          }
          if (customEndMs !== null && Number.isFinite(customEndMs) && subMs > customEndMs) {
            return false;
          }
        }
      }

      if (effectiveSearch) {
        const matchesMeta =
          r.respondentIdentifier.toLowerCase().includes(effectiveSearch) ||
          r.formTitle.toLowerCase().includes(effectiveSearch) ||
          (!r.isAnonymous && (r.respondentEmail?.toLowerCase().includes(effectiveSearch) ?? false));
        const matchesAnswer = r.answers.some(
          (a) =>
            a.textValue?.toLowerCase().includes(effectiveSearch) ||
            a.voiceResponse?.transcript.originalText?.toLowerCase().includes(effectiveSearch) ||
            a.voiceResponse?.transcript.translatedText?.toLowerCase().includes(effectiveSearch)
        );
        if (!matchesMeta && !matchesAnswer) return false;
      }
      return true;
    });
  }, [
    customEndDate,
    customStartDate,
    datePreset,
    effectiveSearch,
    filterResponsesFormId,
    identityFilter,
    modalityFilter,
    responses,
  ]);

  useEffect(() => {
    if (
      filteredResponses.length > 0 &&
      (!selectedResponseId || !filteredResponses.some((r) => r.id === selectedResponseId))
    ) {
      setSelectedResponseId(filteredResponses[0].id);
    }
  }, [filteredResponses, selectedResponseId, setSelectedResponseId]);

  const activeResponse =
    filteredResponses.find((r) => r.id === selectedResponseId) ?? filteredResponses[0] ?? null;

  // Poll every 2 seconds while any voice answer in the selected response is Pending or Processing
  const activeNeedsPolling = Boolean(
    activeResponse?.answers.some((a) => {
      const t = a.voiceResponse?.transcript;
      if (!t) return false;
      return (
        t.transcriptionStatus === 'Pending' ||
        t.transcriptionStatus === 'Processing' ||
        t.translationStatus === 'Pending' ||
        t.translationStatus === 'Processing'
      );
    })
  );

  useEffect(() => {
    if (!activeResponse || !activeNeedsPolling) return;
    const timer = window.setInterval(() => {
      void refreshSingleResponse(activeResponse.id);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [activeNeedsPolling, activeResponse, refreshSingleResponse]);

  const handleExport = async (format: 'csv' | 'json') => {
    setExportingFormat(format);
    try {
      const blob = await apiClient.downloadResponsesExport(format, filterResponsesFormId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `voicyy-responses-${new Date().toISOString().slice(0, 10)}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast(`Responses exported as ${format.toUpperCase()}`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Export failed', 'warning');
    } finally {
      setExportingFormat(null);
    }
  };

  const voiceTotal = filteredResponses.filter((r) => r.hasVoiceResponses).length;
  const textOnlyTotal = filteredResponses.length - voiceTotal;
  const anonymousTotal = filteredResponses.filter((r) => r.isAnonymous).length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold font-display tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            Responses
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Inspect audio recordings, original multilingual transcripts, and translated feedback.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex items-center gap-3 text-xs tabular-nums"
            style={{ color: 'var(--text-secondary)' }}
          >
            <span>
              Total: <strong style={{ color: 'var(--text-primary)' }}>{filteredResponses.length}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Voice: <strong style={{ color: 'var(--accent-primary)' }}>{voiceTotal}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Text: <strong style={{ color: 'var(--text-primary)' }}>{textOnlyTotal}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Anonymous: <strong style={{ color: 'var(--text-primary)' }}>{anonymousTotal}</strong>
            </span>
          </div>

          {responses.length > 0 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={exportingFormat !== null}
                onClick={() => void handleExport('csv')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border hover:bg-[var(--bg-hover)] disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <Download className="w-3.5 h-3.5" />
                {exportingFormat === 'csv' ? 'Exporting...' : 'CSV'}
              </button>
              <button
                type="button"
                disabled={exportingFormat !== null}
                onClick={() => void handleExport('json')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border hover:bg-[var(--bg-hover)] disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <Download className="w-3.5 h-3.5" />
                {exportingFormat === 'json' ? 'Exporting...' : 'JSON'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div
        className="border p-3 space-y-2.5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter responses by form"
              value={filterResponsesFormId ?? 'all'}
              onChange={(e) =>
                setFilterResponsesFormId(e.target.value === 'all' ? null : e.target.value)
              }
              className="px-3 py-1.5 text-xs font-medium border max-w-xs truncate"
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <option value="all">All Forms ({responses.length})</option>
              {forms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.title}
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
              {(
                [
                  { id: 'all', label: 'All Types' },
                  { id: 'voice', label: 'Voice' },
                  { id: 'text_only', label: 'Text Only' },
                ] as const
              ).map((tab) => {
                const active = modalityFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setModalityFilter(tab.id)}
                    className="px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap"
                    style={{
                      borderRadius: 'calc(var(--radius-control) - 2px)',
                      backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                      color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <select
              aria-label="Filter by identity"
              value={identityFilter}
              onChange={(e) =>
                setIdentityFilter(e.target.value as 'all' | 'anonymous' | 'identified')
              }
              className="px-3 py-1.5 text-xs font-medium border"
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <option value="all">All Respondents</option>
              <option value="anonymous">Anonymous Only</option>
              <option value="identified">Identified Only</option>
            </select>

            <div className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
              <select
                aria-label="Filter by submission date"
                value={datePreset}
                onChange={(e) =>
                  setDatePreset(
                    e.target.value as 'all' | 'today' | '7d' | '30d' | 'custom'
                  )
                }
                className="px-3 py-1.5 text-xs font-medium border"
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <option value="all">All Dates</option>
                <option value="today">Today</option>
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
                <option value="custom">Custom Range</option>
              </select>
            </div>
          </div>

          <div className="relative w-full lg:w-64">
            <Search
              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search respondent or transcript..."
              aria-label="Search responses"
              className="w-full pl-8 pr-3 py-1.5 text-xs border"
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
                borderRadius: 'var(--radius-control)',
              }}
            />
          </div>
        </div>

        {datePreset === 'custom' && (
          <div
            className="flex flex-wrap items-center gap-3 pt-2 border-t text-xs"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <span style={{ color: 'var(--text-secondary)' }}>Date range:</span>
            <input
              type="date"
              aria-label="Start date"
              value={customStartDate}
              onChange={(e) => setCustomStartDate(e.target.value)}
              className="px-2.5 py-1 border font-mono-tabular"
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
                borderRadius: 'var(--radius-control)',
              }}
            />
            <span style={{ color: 'var(--text-muted)' }}>to</span>
            <input
              type="date"
              aria-label="End date"
              value={customEndDate}
              onChange={(e) => setCustomEndDate(e.target.value)}
              className="px-2.5 py-1 border font-mono-tabular"
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
                borderRadius: 'var(--radius-control)',
              }}
            />
          </div>
        )}
      </div>

      {/* Master-Detail View */}
      {responses.length === 0 ? (
        <div
          className="border p-12 text-center"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-card)',
          }}
        >
          <Inbox className="w-8 h-8 mx-auto mb-3" style={{ color: 'var(--text-muted)' }} />
          <p className="text-base font-medium" style={{ color: 'var(--text-primary)' }}>
            No responses received yet.
          </p>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Publish a form and share its respondent link to collect voice and written feedback.
          </p>
        </div>
      ) : filteredResponses.length === 0 ? (
        <div
          className="border p-12 text-center"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-card)',
          }}
        >
          <Inbox className="w-8 h-8 mx-auto mb-3" style={{ color: 'var(--text-muted)' }} />
          <p className="text-base font-medium" style={{ color: 'var(--text-primary)' }}>
            No matching submissions
          </p>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Try adjusting your form, identity, date, or search filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Submission List */}
          <div
            className="lg:col-span-5 border overflow-hidden divide-y"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              borderRadius: 'var(--radius-card)',
            }}
          >
            {filteredResponses.map((resp) => {
              const selected = activeResponse?.id === resp.id;
              return (
                <button
                  key={resp.id}
                  type="button"
                  onClick={() => setSelectedResponseId(resp.id)}
                  className="w-full text-left px-4 py-3.5 transition-colors hover:bg-[var(--bg-secondary)]"
                  style={{
                    backgroundColor: selected ? 'var(--accent-primary-soft)' : 'transparent',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-sm font-semibold truncate inline-flex items-center gap-1.5"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {resp.isAnonymous && (
                        <ShieldCheck
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: 'var(--accent-primary)' }}
                        />
                      )}
                      {resp.isAnonymous ? 'Anonymous Respondent' : resp.respondentIdentifier}
                    </span>
                    <span
                      className="text-[11px] font-mono-tabular shrink-0"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {formatShortDate(resp.submittedAt)}
                    </span>
                  </div>
                  <p className="text-xs truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    {resp.formTitle}
                  </p>
                  <div
                    className="flex flex-wrap items-center gap-2 text-[11px] mt-1.5 tabular-nums"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {resp.hasVoiceResponses && (
                      <span
                        className="inline-flex items-center gap-1 font-medium"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        <Mic className="w-3 h-3" />
                        Voice
                      </span>
                    )}
                    {resp.hasVoiceResponses && resp.hasTextResponses && (
                      <span aria-hidden="true">·</span>
                    )}
                    {resp.hasTextResponses && <span>Text</span>}
                    {resp.isAnonymous && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Anonymous</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{formatDuration(resp.completionTimeSeconds)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detailed Response Inspector */}
          {activeResponse && (
            <div
              className="lg:col-span-7 border overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-card)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div
                className="px-5 py-4 border-b flex flex-wrap items-start justify-between gap-3"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div>
                  <h2
                    className="text-lg font-semibold font-display inline-flex items-center gap-2"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {activeResponse.isAnonymous && (
                      <ShieldCheck
                        className="w-4 h-4 shrink-0"
                        style={{ color: 'var(--accent-primary)' }}
                      />
                    )}
                    {activeResponse.isAnonymous
                      ? 'Anonymous Respondent'
                      : activeResponse.respondentIdentifier}
                  </h2>
                  <div
                    className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs mt-1 tabular-nums"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <span>{activeResponse.formTitle}</span>
                    <span aria-hidden="true">·</span>
                    <span>Submitted {formatDateTime(activeResponse.submittedAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDuration(activeResponse.completionTimeSeconds)}
                    </span>
                    {!activeResponse.isAnonymous && activeResponse.respondentEmail && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeResponse.respondentEmail}</span>
                      </>
                    )}
                    {activeResponse.isAnonymous && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span style={{ color: 'var(--accent-primary)' }}>
                          Identity Stripped (Anonymous)
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void deleteResponse(activeResponse.id)}
                  className="p-2 border hover:bg-[var(--bg-hover)]"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-muted)',
                    borderRadius: 'var(--radius-control)',
                  }}
                  title="Delete submission"
                  aria-label="Delete submission"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-5 divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                {activeResponse.answers.map((ans, idx) => (
                  <div key={ans.questionId} className={idx > 0 ? 'pt-5' : ''}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                        Q{idx + 1} · {getQuestionTypeLabel(ans.questionType)}
                      </span>
                      {typeof ans.timeSpentSeconds === 'number' && (
                        <span
                          className="text-[11px] font-mono-tabular"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Time spent: {formatDuration(ans.timeSpentSeconds)}
                        </span>
                      )}
                    </div>

                    <h3
                      className="text-sm font-semibold mt-1"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {ans.questionTitle}
                    </h3>

                    {ans.voiceResponse ? (
                      <VoiceResponseInspector
                        voiceResponse={ans.voiceResponse}
                        responseId={activeResponse.id}
                      />
                    ) : (
                      <div
                        className="mt-2.5 p-3 text-sm border"
                        style={{
                          backgroundColor: 'var(--bg-secondary)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                          borderRadius: 'var(--radius-control)',
                        }}
                      >
                        {ans.textValue ? (
                          <p className="whitespace-pre-wrap leading-relaxed">{ans.textValue}</p>
                        ) : ans.selectedChoices?.length ? (
                          <p className="font-medium">{ans.selectedChoices.join(', ')}</p>
                        ) : typeof ans.numericValue === 'number' ? (
                          <p className="font-mono-tabular font-semibold">
                            Score: {ans.numericValue}
                          </p>
                        ) : ans.dateValue ? (
                          <p className="font-mono-tabular">{ans.dateValue}</p>
                        ) : (
                          <p className="text-xs italic" style={{ color: 'var(--text-muted)' }}>
                            No answer provided
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
