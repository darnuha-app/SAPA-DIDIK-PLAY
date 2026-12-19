import {getMediaBlobById} from '../storage/indexedDb';
import {stripLatexForSpeech} from './mathTokenizer';

export type AudioSourceResolution = 'blob' | 'url' | 'tts' | 'silent';

export interface AudioResolutionInput {
  audioType?: 'none' | 'tts' | 'blob' | 'url';
  audioContent?: string;
  hasLocalBlob?: boolean;
  enableTts?: boolean;
  textToSpeak?: string;
  isOnline: boolean;
  muted?: boolean;
}

export interface HybridAudioPlayRequest {
  questionId?: string;
  audioType?: 'none' | 'tts' | 'blob' | 'url';
  audioContent?: string;
  enableTts?: boolean;
  textToSpeak?: string;
  lang?: string;
  isOnline: boolean;
  muted?: boolean;
  /** Optional Companion Speaker dispatcher: routes playback trigger to Teacher's HP instead of IFP speaker */
  companionDispatch?: (payload: CompanionAudioTriggerPayload) => Promise<boolean>;
}

export interface CompanionAudioTriggerPayload {
  questionId: string;
  text: string;
  lang: string;
  audioUrl?: string;
  triggeredAt: number;
}

export interface HybridAudioPlayOutcome {
  played: boolean;
  source: AudioSourceResolution | 'companion';
}

export function isValidExternalAudioUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Pure deterministic priority resolver (strict Blueprint 3.1 / Stage 1C-2 order):
 * 1. audio_blob (IndexedDB media_blobs)
 * 2. audio_url (only when online & valid http/https URL)
 * 3. Web Speech API TTS (id-ID) when enableTts === true & non-empty text
 * 4. Silent safe fallback (never crashes)
 */
export function resolveAudioPlaybackPlan(
  input: AudioResolutionInput,
): AudioSourceResolution {
  if (input.muted) {
    return 'silent';
  }

  const content = (input.audioContent ?? '').trim();

  // Priority 1: Local IndexedDB audio_blob
  if (input.audioType === 'blob' && content && input.hasLocalBlob !== false) {
    return 'blob';
  }

  // Priority 2: External audio_url (only when online and valid URL)
  if (
    input.audioType === 'url' &&
    input.isOnline &&
    isValidExternalAudioUrl(content)
  ) {
    return 'url';
  }

  // Priority 3: Web Speech TTS (id-ID)
  if (input.enableTts && (input.textToSpeak ?? '').trim().length > 0) {
    return 'tts';
  }

  return 'silent';
}

export const MAX_AUDIO_UPLOAD_BYTES = 500 * 1024; // 500 KB strict guardrail
export const ALLOWED_AUDIO_EXTENSIONS = ['.mp3', '.ogg', '.m4a', '.webm', '.wav'] as const;

export interface AudioFileValidationResult {
  valid: boolean;
  reason?: string;
}

export function validateAudioFileForUpload(file: {
  name: string;
  size: number;
  type?: string;
}): AudioFileValidationResult {
  if (file.size <= 0) {
    return {
      valid: false,
      reason: 'File audio kosong. Pilih file audio yang memiliki rekaman suara.',
    };
  }

  if (file.size > MAX_AUDIO_UPLOAD_BYTES) {
    const sizeKb = Math.round(file.size / 1024);
    return {
      valid: false,
      reason: `Ukuran file audio (${sizeKb} KB) melebihi batas maksimal 500 KB. Mohon kompres file atau gunakan rekaman singkat 15–20 detik agar ringan di layar IFP.`,
    };
  }

  const lowerName = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_AUDIO_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext),
  );
  const hasAudioMime = (file.type ?? '').toLowerCase().startsWith('audio/');

  if (!hasAllowedExt && !hasAudioMime) {
    return {
      valid: false,
      reason:
        'Format file tidak didukung. Gunakan file audio .mp3, .ogg, atau .m4a.',
    };
  }

  return {valid: true};
}

/**
 * Centralized singleton Audio Hybrid engine preventing rapid-tap overlapping audio.
 */
class HybridAudioPlayer {
  private activeAudioEl: HTMLAudioElement | null = null;
  private activeObjectUrl: string | null = null;
  private playbackToken = 0;
  private listeners = new Set<(playing: boolean) => void>();
  private isPlayingState = false;

  subscribe(listener: (playing: boolean) => void): () => void {
    this.listeners.add(listener);
    listener(this.isPlayingState);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setPlaying(next: boolean): void {
    if (this.isPlayingState !== next) {
      this.isPlayingState = next;
      for (const listener of this.listeners) {
        listener(next);
      }
    }
  }

  getIsPlaying(): boolean {
    return this.isPlayingState;
  }

  /**
   * Immediately halts any ongoing HTMLAudioElement or Web Speech TTS playback
   * and invalidates pending async plays (rapid-tap safe!).
   */
  stop(): void {
    this.playbackToken += 1;

    if (this.activeAudioEl) {
      try {
        this.activeAudioEl.pause();
        this.activeAudioEl.currentTime = 0;
        this.activeAudioEl.src = '';
      } catch {
        // Ignore browser media cleanup errors
      }
      this.activeAudioEl = null;
    }

    if (this.activeObjectUrl) {
      try {
        URL.revokeObjectURL(this.activeObjectUrl);
      } catch {
        // Ignore
      }
      this.activeObjectUrl = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore unsupported speechSynthesis states
      }
    }

    this.setPlaying(false);
  }

  private playHtmlAudio(
    src: string,
    token: number,
    isObjectUrl: boolean,
  ): Promise<boolean> {
    return new Promise((resolve) => {
      if (token !== this.playbackToken || typeof Audio === 'undefined') {
        if (isObjectUrl) URL.revokeObjectURL(src);
        resolve(false);
        return;
      }

      const audio = new Audio();
      this.activeAudioEl = audio;
      if (isObjectUrl) {
        this.activeObjectUrl = src;
      }

      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        if (!ok && token === this.playbackToken) {
          this.setPlaying(false);
        }
        resolve(ok);
      };

      audio.onended = () => {
        if (token === this.playbackToken) {
          this.stop();
        }
      };

      audio.onerror = () => {
        if (token === this.playbackToken) {
          this.stop();
        }
        finish(false);
      };

      audio.src = src;
      audio
        .play()
        .then(() => {
          if (token === this.playbackToken) {
            this.setPlaying(true);
            finish(true);
          } else {
            audio.pause();
            finish(false);
          }
        })
        .catch(() => {
          if (token === this.playbackToken) {
            this.stop();
          }
          finish(false);
        });
    });
  }

  playTts(text: string, lang = 'id-ID', tokenOverride?: number): boolean {
    const cleanSpeech = stripLatexForSpeech(text);
    if (!cleanSpeech) return false;
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      return false;
    }

    const token = tokenOverride ?? ++this.playbackToken;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(cleanSpeech);
      utterance.lang = lang || 'id-ID';
      utterance.rate = 0.95;

      const voices = window.speechSynthesis.getVoices?.() ?? [];
      const indonesianVoice = voices.find((v) =>
        v.lang.toLowerCase().startsWith('id'),
      );
      if (indonesianVoice) {
        utterance.voice = indonesianVoice;
      }

      utterance.onstart = () => {
        if (token === this.playbackToken) {
          this.setPlaying(true);
        }
      };
      utterance.onend = () => {
        if (token === this.playbackToken) {
          this.setPlaying(false);
        }
      };
      utterance.onerror = () => {
        if (token === this.playbackToken) {
          this.setPlaying(false);
        }
      };

      window.speechSynthesis.speak(utterance);
      this.setPlaying(true);
      return true;
    } catch {
      this.setPlaying(false);
      return false;
    }
  }

  /**
   * Executes the strict 2-layer hybrid playback cascade:
   * Companion Dispatch (if active) -> audio_blob (IndexedDB) -> audio_url (online) -> Web Speech TTS (id-ID) -> silent safe fallback.
   */
  async play(req: HybridAudioPlayRequest): Promise<HybridAudioPlayOutcome> {
    // Always halt previous audio first (strict anti-overlap for rapid taps)
    this.stop();
    const token = this.playbackToken;

    if (req.muted) {
      return {played: false, source: 'silent'};
    }

    // Optional Companion Speaker Mode: route trigger cleanly to Teacher's HP without uploading audio files
    if (req.companionDispatch) {
      const cleanText = stripLatexForSpeech(req.textToSpeak ?? '');
      const dispatched = await req.companionDispatch({
        questionId: req.questionId ?? 'stage-audio',
        text: cleanText,
        lang: req.lang ?? 'id-ID',
        audioUrl:
          req.audioType === 'url' && req.audioContent
            ? req.audioContent.trim()
            : undefined,
        triggeredAt: Date.now(),
      });
      if (dispatched) {
        return {played: true, source: 'companion'};
      }
    }

    const content = (req.audioContent ?? '').trim();

    // Priority 1: Local IndexedDB audio_blob
    if (req.audioType === 'blob' && content) {
      try {
        const blobRecord = await getMediaBlobById(content);
        if (token !== this.playbackToken) {
          return {played: false, source: 'silent'};
        }
        if (blobRecord?.blob) {
          const objectUrl = URL.createObjectURL(blobRecord.blob);
          const played = await this.playHtmlAudio(objectUrl, token, true);
          if (played) {
            return {played: true, source: 'blob'};
          }
        }
      } catch {
        // Fall through silently to Priority 2 / 3
      }
    }

    // Priority 2: External audio_url (ONLY when online & valid URL)
    if (
      req.audioType === 'url' &&
      req.isOnline &&
      isValidExternalAudioUrl(content)
    ) {
      const played = await this.playHtmlAudio(content, token, false);
      if (played) {
        return {played: true, source: 'url'};
      }
    }

    if (token !== this.playbackToken) {
      return {played: false, source: 'silent'};
    }

    // Priority 3: Web Speech API TTS (id-ID)
    if (req.enableTts && (req.textToSpeak ?? '').trim().length > 0) {
      const played = this.playTts(
        req.textToSpeak ?? '',
        req.lang ?? 'id-ID',
        token,
      );
      if (played) {
        return {played: true, source: 'tts'};
      }
    }

    // Priority 4: Silent safe fallback
    return {played: false, source: 'silent'};
  }
}

export const hybridAudioPlayer = new HybridAudioPlayer();
