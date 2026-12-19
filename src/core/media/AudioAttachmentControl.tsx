import React, {useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Mic,
  Play,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import {getMediaBlobById} from '../storage/indexedDb';
import {
  hybridAudioPlayer,
  MAX_AUDIO_UPLOAD_BYTES,
  validateAudioFileForUpload,
} from './audioEngine';

export interface StagedAudioBlobPayload {
  id: string;
  kind: 'audio';
  mimeType: string;
  label: string;
  blob: Blob;
}

interface AudioAttachmentControlProps {
  disabled: boolean;
  currentAudioType: 'none' | 'tts' | 'blob' | 'url';
  currentAudioContent: string;
  stagedBlob?: StagedAudioBlobPayload;
  onAttachBlob: (staged: StagedAudioBlobPayload) => void;
  onRemoveBlob: () => void;
}

const MAX_RECORDING_SECONDS = 25;

/**
 * Per-question audio attachment control inside Teacher Prep Editor:
 * - Upload small audio file (.mp3, .ogg, .m4a, max 500 KB)
 * - Direct browser Voice Recorder with live timer, playback preview, and graceful fallback when mic is denied/missing
 */
export const AudioAttachmentControl: React.FC<AudioAttachmentControlProps> = ({
  disabled,
  currentAudioType,
  currentAudioContent,
  stagedBlob,
  onAttachBlob,
  onRemoveBlob,
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [feedback, setFeedback] = useState<{
    type: 'error' | 'info' | 'success';
    text: string;
  } | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const cleanupPreviewAudio = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.src = '';
      previewAudioRef.current = null;
    }
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewPlaying(false);
  };

  const cleanupRecordingHandles = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
  };

  useEffect(() => {
    return () => {
      cleanupRecordingHandles();
      cleanupPreviewAudio();
    };
  }, []);

  const hasAttachedBlob =
    currentAudioType === 'blob' && currentAudioContent.trim().length > 0;

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setFeedback(null);
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const validation = validateAudioFileForUpload({
      name: file.name,
      size: file.size,
      type: file.type,
    });

    if (!validation.valid) {
      setFeedback({
        type: 'error',
        text: validation.reason ?? 'File audio tidak dapat digunakan.',
      });
      return;
    }

    const blobId = `audio-up-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    onAttachBlob({
      id: blobId,
      kind: 'audio',
      mimeType: file.type || 'audio/mpeg',
      label: file.name,
      blob: file,
    });
    setFeedback({
      type: 'success',
      text: `Audio "${file.name}" (${Math.max(1, Math.round(file.size / 1024))} KB) siap disimpan ke IndexedDB.`,
    });
  };

  const handleStartRecording = async () => {
    setFeedback(null);
    cleanupPreviewAudio();
    hybridAudioPlayer.stop();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setFeedback({
        type: 'info',
        text: 'Peramban atau perangkat ini tidak mendukung perekaman mikrofon langsung. Silakan gunakan tombol "Unggah Audio" (.mp3 / .ogg / .m4a).',
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      streamRef.current = stream;

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')
          ? 'audio/ogg;codecs=opus'
          : '';

      const recorder = preferredMime
        ? new MediaRecorder(stream, {
            mimeType: preferredMime,
            audioBitsPerSecond: 32000,
          })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const mime = recorder.mimeType || 'audio/webm';
        const recordedBlob = new Blob(chunksRef.current, {type: mime});
        cleanupRecordingHandles();

        if (recordedBlob.size === 0) {
          setFeedback({
            type: 'info',
            text: 'Rekaman terlalu singkat. Coba tekan rekam kembali selama beberapa detik.',
          });
          return;
        }

        if (recordedBlob.size > MAX_AUDIO_UPLOAD_BYTES) {
          const kb = Math.round(recordedBlob.size / 1024);
          setFeedback({
            type: 'error',
            text: `Rekaman (${kb} KB) melebihi batas 500 KB. Coba rekam lebih singkat sekitar 15–20 detik.`,
          });
          return;
        }

        const blobId = `audio-rec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        onAttachBlob({
          id: blobId,
          kind: 'audio',
          mimeType: mime,
          label: `Rekaman Suara (${Math.max(1, Math.round(recordedBlob.size / 1024))} KB)`,
          blob: recordedBlob,
        });
        setFeedback({
          type: 'success',
          text: `Rekaman berhasil disimpan sementara (${Math.max(1, Math.round(recordedBlob.size / 1024))} KB). Klik "Simpan Paket Soal" untuk menyimpan permanen.`,
        });
      };

      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);

      timerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          const next = prev + 1;
          if (next >= MAX_RECORDING_SECONDS) {
            recorder.stop();
          }
          return next;
        });
      }, 1000);
    } catch {
      cleanupRecordingHandles();
      setFeedback({
        type: 'info',
        text: 'Izin mikrofon ditolak atau mikrofon tidak ditemukan. Gunakan tombol "Unggah Audio" (.mp3, .ogg, .m4a maks 500 KB) sebagai alternatif.',
      });
    }
  };

  const handleStopRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    } else {
      cleanupRecordingHandles();
    }
  };

  const handlePreviewPlayback = async () => {
    if (previewPlaying) {
      cleanupPreviewAudio();
      return;
    }

    let blobToPlay: Blob | null = stagedBlob?.blob ?? null;
    if (!blobToPlay && hasAttachedBlob) {
      const stored = await getMediaBlobById(currentAudioContent.trim());
      blobToPlay = stored?.blob ?? null;
    }

    if (!blobToPlay) {
      setFeedback({
        type: 'info',
        text: 'Rekaman audio tidak ditemukan di penyimpanan lokal perangkat ini.',
      });
      return;
    }

    cleanupPreviewAudio();
    const url = URL.createObjectURL(blobToPlay);
    previewUrlRef.current = url;
    const audio = new Audio(url);
    previewAudioRef.current = audio;
    audio.onended = () => cleanupPreviewAudio();
    audio.onerror = () => cleanupPreviewAudio();
    try {
      await audio.play();
      setPreviewPlaying(true);
    } catch {
      cleanupPreviewAudio();
    }
  };

  return (
    <div
      data-testid="audio-attachment-control"
      className="space-y-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-extrabold text-[#0B1324]">
            Audio Kustom Lokal (IndexedDB · Maks 500 KB)
          </p>
          <p className="text-[11px] text-[#475569]">
            Prioritas utama sebelum URL eksternal &amp; TTS. Cocok untuk pelafalan
            Arab, bahasa daerah, atau suara guru langsung.
          </p>
        </div>

        {hasAttachedBlob && (
          <span className="text-[11px] font-bold text-[#047857]">
            {stagedBlob
              ? `Terlampir: ${stagedBlob.label}`
              : `Terlampir di IndexedDB (${currentAudioContent.slice(0, 18)}...)`}
          </span>
        )}
      </div>

      {!disabled && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp3,.ogg,.m4a,audio/*"
            data-testid="audio-file-upload-input"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            data-testid="audio-upload-trigger-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={isRecording}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#0B1324] hover:bg-[#E2E8F0] disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
            <span>Unggah Audio</span>
          </button>

          {!isRecording ? (
            <button
              type="button"
              data-testid="audio-record-start-btn"
              onClick={() => void handleStartRecording()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#0B1324] hover:bg-[#FEF2F2]"
            >
              <Mic className="h-3.5 w-3.5 text-[#B91C1C]" aria-hidden="true" />
              <span>Rekam Suara</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="audio-record-stop-btn"
              onClick={handleStopRecording}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3 text-xs font-bold text-white hover:bg-[#991B1B]"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="tabular-nums">
                Stop Rekam ({recordSeconds}s / {MAX_RECORDING_SECONDS}s)
              </span>
            </button>
          )}

          {hasAttachedBlob && (
            <>
              <button
                type="button"
                data-testid="audio-blob-preview-btn"
                onClick={() => void handlePreviewPlayback()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 text-xs font-bold text-white hover:bg-[#1E40AF]"
              >
                {previewPlaying ? (
                  <>
                    <Square className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hentikan</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Putar Ulang</span>
                  </>
                )}
              </button>

              <button
                type="button"
                data-testid="audio-blob-remove-btn"
                onClick={() => {
                  cleanupPreviewAudio();
                  setFeedback(null);
                  onRemoveBlob();
                }}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#FECACA] bg-white px-2.5 text-xs font-bold text-[#B91C1C] hover:bg-[#FEF2F2]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hapus Audio</span>
              </button>
            </>
          )}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          data-testid="audio-attachment-feedback"
          className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
            feedback.type === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : feedback.type === 'success'
                ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A]'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}
    </div>
  );
};
