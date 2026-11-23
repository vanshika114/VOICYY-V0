import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Keyboard,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Square,
  Trash2,
} from 'lucide-react';
import { FormTheme, VoiceSettings } from '../../types/voicyy';
import {
  blobToDataUrl,
  formatDuration,
  getPreferredAudioMimeType,
  isMediaRecorderSupported,
  RecordingState,
} from '../../services/audioRecorderService';
import { generateId } from '../../utils/formHelpers';

export interface CapturedVoiceDraft {
  id: string;
  audioDataUrl: string;
  audioMimeType: string;
  durationSeconds: number;
  recordedAt: string;
}

interface VoiceResponseRecorderProps {
  settings: VoiceSettings;
  theme: FormTheme;
  value?: CapturedVoiceDraft;
  textFallbackValue?: string;
  onChangeVoice: (voiceDraft: CapturedVoiceDraft | undefined) => void;
  onChangeTextFallback: (text: string) => void;
}

const WAVEFORM_BARS = 36;

export const VoiceResponseRecorder: React.FC<VoiceResponseRecorderProps> = ({
  settings,
  theme,
  value,
  textFallbackValue = '',
  onChangeVoice,
  onChangeTextFallback,
}) => {
  const [recState, setRecState] = useState<RecordingState>(value ? 'stopped' : 'idle');
  const [elapsedSec, setElapsedSec] = useState<number>(value?.durationSeconds ?? 0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [useTextMode, setUseTextMode] = useState<boolean>(
    !settings.enabled && settings.allowTextAlternative
  );
  const [waveformBars, setWaveformBars] = useState<number[]>(() =>
    Array.from({ length: WAVEFORM_BARS }, () => 0.14)
  );
  const [isPlayingBack, setIsPlayingBack] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<number | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const elapsedRef = useRef<number>(value?.durationSeconds ?? 0);

  const supported = isMediaRecorderSupported();

  const cleanupStreams = () => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (animFrameRef.current !== null) {
      window.cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cleanupStreams();
    };
  }, []);

  // Sync external value reset when changing questions
  useEffect(() => {
    if (value) {
      setRecState('stopped');
      setElapsedSec(value.durationSeconds);
      elapsedRef.current = value.durationSeconds;
    } else if (recState === 'stopped') {
      setRecState('idle');
      setElapsedSec(0);
      elapsedRef.current = 0;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value?.id]);

  const startWaveformLoop = () => {
    const analyser = analyserRef.current;
    if (!analyser) return;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const tick = () => {
      if (!analyserRef.current) return;
      analyserRef.current.getByteFrequencyData(dataArray);
      const step = Math.max(1, Math.floor(bufferLength / WAVEFORM_BARS));
      const nextBars: number[] = [];
      for (let i = 0; i < WAVEFORM_BARS; i++) {
        const val = dataArray[i * step] ?? 0;
        const normalized = Math.max(0.12, Math.min(1, val / 210));
        nextBars.push(normalized);
      }
      setWaveformBars(nextBars);
      animFrameRef.current = window.requestAnimationFrame(tick);
    };
    animFrameRef.current = window.requestAnimationFrame(tick);
  };

  const startDurationTimer = () => {
    if (timerIntervalRef.current !== null) window.clearInterval(timerIntervalRef.current);
    timerIntervalRef.current = window.setInterval(() => {
      elapsedRef.current += 1;
      setElapsedSec(elapsedRef.current);
      if (elapsedRef.current >= settings.maxDurationSeconds) {
        handleStopRecording();
      }
    }, 1000);
  };

  const handleStartRecording = async () => {
    setErrorMsg(null);
    if (!supported) {
      setRecState('error');
      setErrorMsg(
        'Microphone recording is not supported in this browser. You can use the text alternative if enabled.'
      );
      return;
    }

    try {
      setRecState('requesting');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioContextRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        source.connect(analyser);
        analyserRef.current = analyser;
        startWaveformLoop();
      }

      const mimeType = getPreferredAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      elapsedRef.current = 0;
      setElapsedSec(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const finalDuration = Math.max(1, elapsedRef.current);
        const usedMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: usedMime });

        cleanupStreams();
        setWaveformBars(
          Array.from({ length: WAVEFORM_BARS }, (_, i) => 0.2 + ((i * 7) % 5) * 0.1)
        );

        if (finalDuration < settings.minDurationSeconds) {
          setErrorMsg(
            `Recording was ${finalDuration}s. Minimum duration is ${settings.minDurationSeconds}s — please record a little longer.`
          );
          setRecState('idle');
          onChangeVoice(undefined);
          return;
        }

        try {
          const dataUrl = await blobToDataUrl(blob);
          onChangeVoice({
            id: generateId('vr'),
            audioDataUrl: dataUrl,
            audioMimeType: usedMime,
            durationSeconds: finalDuration,
            recordedAt: new Date().toISOString(),
          });
          setRecState('stopped');
        } catch {
          setErrorMsg('Unable to encode audio locally. Please try recording again.');
          setRecState('error');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecState('recording');
      startDurationTimer();
    } catch (err) {
      cleanupStreams();
      setRecState('error');
      const message =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Microphone access was denied. Please enable microphone permissions in your browser settings.'
          : 'Could not access a microphone on this device.';
      setErrorMsg(message);
    }
  };

  const handlePauseRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === 'recording' && typeof recorder.pause === 'function') {
      recorder.pause();
      if (timerIntervalRef.current !== null) {
        window.clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
      if (animFrameRef.current !== null) {
        window.cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      setRecState('paused');
    }
  };

  const handleResumeRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === 'paused' && typeof recorder.resume === 'function') {
      recorder.resume();
      setRecState('recording');
      startDurationTimer();
      startWaveformLoop();
    }
  };

  const handleStopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && (recorder.state === 'recording' || recorder.state === 'paused')) {
      recorder.stop();
    }
  };

  const handleDeleteAndReset = () => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
    }
    setIsPlayingBack(false);
    setElapsedSec(0);
    elapsedRef.current = 0;
    setErrorMsg(null);
    setRecState('idle');
    setWaveformBars(Array.from({ length: WAVEFORM_BARS }, () => 0.14));
    onChangeVoice(undefined);
  };

  const togglePlayback = () => {
    const player = audioPlayerRef.current;
    if (!player) return;
    if (player.paused) {
      player.play().catch(() => {});
      setIsPlayingBack(true);
    } else {
      player.pause();
      setIsPlayingBack(false);
    }
  };

  if (useTextMode) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium opacity-75">Written Alternative Response</span>
          {settings.enabled && (
            <button
              type="button"
              onClick={() => setUseTextMode(false)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
              style={{ color: theme.primaryColor }}
            >
              <Mic className="w-3.5 h-3.5" />
              Switch back to Voice
            </button>
          )}
        </div>
        <textarea
          rows={4}
          value={textFallbackValue}
          onChange={(e) => onChangeTextFallback(e.target.value)}
          placeholder="Type your response here..."
          className="w-full p-3.5 text-sm border bg-transparent focus:outline-none"
          style={{
            borderColor: 'rgba(128,128,128,0.28)',
            borderRadius: '10px',
            color: theme.textColor,
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div
        className="p-5 sm:p-6 border space-y-5"
        style={{
          borderColor:
            recState === 'recording' ? theme.primaryColor : 'rgba(128,128,128,0.22)',
          borderRadius: '14px',
          backgroundColor: 'rgba(128,128,128,0.04)',
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold">
            {recState === 'recording' && (
              <>
                <span
                  className="w-2.5 h-2.5 rounded-full animate-pulse"
                  style={{ backgroundColor: '#DC2626' }}
                />
                <span style={{ color: '#DC2626' }}>Recording live</span>
              </>
            )}
            {recState === 'paused' && (
              <span style={{ color: theme.accentColor }}>Recording paused</span>
            )}
            {recState === 'stopped' && value && (
              <span className="inline-flex items-center gap-1.5" style={{ color: '#15803D' }}>
                <CheckCircle2 className="w-4 h-4" />
                Voice response ready to upload
              </span>
            )}
            {(recState === 'idle' || recState === 'requesting') && (
              <span className="opacity-75">
                {recState === 'requesting'
                  ? 'Requesting microphone access...'
                  : 'Tap the microphone to speak naturally'}
              </span>
            )}
            {recState === 'error' && (
              <span className="inline-flex items-center gap-1.5" style={{ color: '#DC2626' }}>
                <AlertCircle className="w-4 h-4" />
                Microphone unavailable
              </span>
            )}
          </div>

          <div className="text-sm font-mono-tabular font-semibold">
            {formatDuration(elapsedSec)}
            <span className="opacity-50 font-normal">
              {' '}
              / {formatDuration(settings.maxDurationSeconds)}
            </span>
          </div>
        </div>

        <div className="h-16 flex items-center justify-center gap-1 px-2" aria-hidden="true">
          {waveformBars.map((heightRatio, idx) => (
            <div
              key={idx}
              className="flex-1 max-w-[6px] rounded-full transition-transform duration-75"
              style={{
                height: `${Math.round(heightRatio * 100)}%`,
                backgroundColor:
                  recState === 'recording'
                    ? theme.primaryColor
                    : recState === 'stopped' && value
                    ? theme.accentColor
                    : 'rgba(128,128,128,0.28)',
              }}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {(recState === 'idle' || recState === 'error' || recState === 'requesting') && (
            <button
              type="button"
              onClick={() => void handleStartRecording()}
              disabled={recState === 'requesting'}
              className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold shadow-sm transition-transform active:scale-[0.98] cursor-pointer"
              style={{
                backgroundColor: theme.primaryColor,
                color: '#FFFFFF',
                borderRadius: '10px',
              }}
            >
              <Mic className="w-5 h-5" />
              {recState === 'requesting' ? 'Connecting...' : 'Start Recording'}
            </button>
          )}

          {recState === 'recording' && (
            <>
              <button
                type="button"
                onClick={handlePauseRecording}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border cursor-pointer"
                style={{
                  borderColor: 'rgba(128,128,128,0.35)',
                  color: theme.textColor,
                  borderRadius: '10px',
                }}
              >
                <Pause className="w-4 h-4" />
                Pause
              </button>
              <button
                type="button"
                onClick={handleStopRecording}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: '#DC2626',
                  color: '#FFFFFF',
                  borderRadius: '10px',
                }}
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop Recording
              </button>
            </>
          )}

          {recState === 'paused' && (
            <>
              <button
                type="button"
                onClick={handleResumeRecording}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: theme.primaryColor,
                  color: '#FFFFFF',
                  borderRadius: '10px',
                }}
              >
                <Play className="w-4 h-4" />
                Resume
              </button>
              <button
                type="button"
                onClick={handleStopRecording}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border cursor-pointer"
                style={{
                  borderColor: 'rgba(128,128,128,0.35)',
                  color: theme.textColor,
                  borderRadius: '10px',
                }}
              >
                <Square className="w-3.5 h-3.5" />
                Finish
              </button>
            </>
          )}

          {recState === 'stopped' && value && (
            <div className="w-full space-y-3">
              {settings.allowPlaybackBeforeSubmit && value.audioDataUrl && (
                <div className="flex flex-col sm:flex-row items-center gap-3 p-3 rounded-lg border border-black/10 dark:border-white/10">
                  <button
                    type="button"
                    onClick={togglePlayback}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold shrink-0"
                    style={{
                      backgroundColor: theme.primaryColor,
                      color: '#FFFFFF',
                      borderRadius: '8px',
                    }}
                  >
                    {isPlayingBack ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        Play Recording
                      </>
                    )}
                  </button>
                  <audio
                    ref={audioPlayerRef}
                    src={value.audioDataUrl}
                    controls
                    onPlay={() => setIsPlayingBack(true)}
                    onPause={() => setIsPlayingBack(false)}
                    onEnded={() => setIsPlayingBack(false)}
                    className="w-full h-9"
                  />
                </div>
              )}

              {settings.allowReRecord && (
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleDeleteAndReset}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border hover:opacity-80"
                    style={{
                      borderColor: 'rgba(128,128,128,0.35)',
                      color: theme.textColor,
                      borderRadius: '8px',
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Delete & Re-record
                  </button>
                </div>
              )}

              {!settings.allowReRecord && (
                <p className="text-center text-xs opacity-70">
                  Re-recording is disabled for this assessment.
                </p>
              )}
            </div>
          )}
        </div>

        {errorMsg && (
          <div
            className="p-3 text-xs flex items-start gap-2 rounded-lg"
            style={{ backgroundColor: 'rgba(220, 38, 38, 0.1)', color: '#DC2626' }}
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="text-center text-[11px] opacity-70 leading-relaxed">
          Speak naturally in English, Hindi, or both. Minimum {settings.minDurationSeconds}s
          {settings.enableTranscription
            ? ` · Automatic language detection & transcription (Target output: ${
                settings.outputLanguage === 'hi' ? 'Hindi (हिन्दी)' : 'English (EN)'
              })`
            : ''}
        </div>
      </div>

      {settings.allowTextAlternative && (
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => setUseTextMode(true)}
            className="inline-flex items-center gap-1.5 text-xs font-medium opacity-75 hover:opacity-100 hover:underline"
            style={{ color: theme.textColor }}
          >
            <Keyboard className="w-3.5 h-3.5" />
            Prefer to type your answer instead?
          </button>

          {value && (
            <button
              type="button"
              onClick={handleDeleteAndReset}
              className="inline-flex items-center gap-1 text-xs opacity-65 hover:opacity-100"
              style={{ color: theme.textColor }}
            >
              <Trash2 className="w-3 h-3" />
              Clear audio
            </button>
          )}
        </div>
      )}
    </div>
  );
};
