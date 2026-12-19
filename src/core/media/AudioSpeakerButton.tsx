import React, {useEffect, useState} from 'react';
import {Smartphone, Square, Volume2, VolumeX} from 'lucide-react';
import {
  hybridAudioPlayer,
  resolveAudioPlaybackPlan,
  type CompanionAudioTriggerPayload,
} from './audioEngine';

interface AudioSpeakerButtonProps {
  questionId?: string;
  audioType?: 'none' | 'tts' | 'blob' | 'url';
  audioContent?: string;
  enableTts?: boolean;
  textToSpeak: string;
  lang?: string;
  isOnline: boolean;
  muted?: boolean;
  onToggleMute?: () => void;
  /** Larger 64x64px+ target for IFP / Fase A Child Touch Zone */
  ifpSize?: boolean;
  companionModeActive?: boolean;
  onCompanionDispatch?: (
    payload: CompanionAudioTriggerPayload,
  ) => Promise<boolean>;
  label?: string;
}

/**
 * Ergonomic Core Engine Speaker Button (>= 64x64px in IFP mode).
 * Rapid-tap safe: stops previous playback before restarting, never overlaps voices.
 */
export const AudioSpeakerButton: React.FC<AudioSpeakerButtonProps> = ({
  questionId,
  audioType = 'none',
  audioContent = '',
  enableTts = false,
  textToSpeak,
  lang = 'id-ID',
  isOnline,
  muted = false,
  onToggleMute,
  ifpSize = true,
  companionModeActive = false,
  onCompanionDispatch,
  label = 'Dengarkan Soal',
}) => {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [companionFlash, setCompanionFlash] = useState(false);

  useEffect(() => {
    return hybridAudioPlayer.subscribe(setIsSpeaking);
  }, []);

  const plannedSource = resolveAudioPlaybackPlan({
    audioType,
    audioContent,
    enableTts,
    textToSpeak,
    isOnline,
    muted: false,
  });

  const canSpeak = plannedSource !== 'silent';

  const handlePlayTap = async () => {
    if (muted || !canSpeak) return;

    const outcome = await hybridAudioPlayer.play({
      questionId,
      audioType,
      audioContent,
      enableTts,
      textToSpeak,
      lang,
      isOnline,
      muted,
      companionDispatch: companionModeActive ? onCompanionDispatch : undefined,
    });

    if (outcome.source === 'companion') {
      setCompanionFlash(true);
      window.setTimeout(() => setCompanionFlash(false), 1800);
    }
  };

  const handleStopTap = () => {
    hybridAudioPlayer.stop();
  };

  return (
    <div className="inline-flex items-center gap-2">
      <button
        type="button"
        data-testid="audio-speaker-btn"
        disabled={muted || !canSpeak}
        onClick={() => void handlePlayTap()}
        aria-label={
          muted
            ? 'Suara sedang dibisukan'
            : companionModeActive
              ? 'Putar suara di HP Guru (Companion Speaker)'
              : label
        }
        className={`sdp-pressable inline-flex items-center justify-center gap-2.5 rounded-2xl border-2 font-extrabold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8] whitespace-nowrap ${
          ifpSize ? 'min-h-[64px] min-w-[64px] px-5 text-base' : 'min-h-[48px] min-w-[48px] px-3.5 text-xs'
        } ${
          muted || !canSpeak
            ? 'cursor-not-allowed border-[#D2DAE4] bg-[#E2E8F0] text-[#64748B]'
            : companionFlash
              ? 'border-[#0F766E] bg-[#0F766E] text-white'
              : isSpeaking
                ? 'border-[#163FB0] bg-[#163FB0] text-white'
                : 'border-[#1B4FD8] bg-[#1B4FD8] text-white hover:bg-[#163FB0]'
        }`}
      >
        {isSpeaking ? (
          <span
            aria-hidden="true"
            className="inline-flex h-5 items-end gap-0.5 px-0.5"
          >
            <span className="sdp-eq-bar" />
            <span className="sdp-eq-bar sdp-eq-bar-2" />
            <span className="sdp-eq-bar sdp-eq-bar-3" />
          </span>
        ) : companionModeActive ? (
          <Smartphone className={ifpSize ? 'h-6 w-6 shrink-0' : 'h-4 w-4 shrink-0'} aria-hidden="true" />
        ) : (
          <Volume2 className={ifpSize ? 'h-6 w-6 shrink-0' : 'h-4 w-4 shrink-0'} aria-hidden="true" />
        )}
        <span>
          {companionFlash
            ? 'Dikirim ke HP Guru'
            : isSpeaking
              ? 'Sedang Memutar...'
              : companionModeActive
                ? 'Putar di HP Guru'
                : label}
        </span>
      </button>

      {isSpeaking && (
        <button
          type="button"
          data-testid="audio-stop-btn"
          onClick={handleStopTap}
          aria-label="Hentikan suara"
          className={`inline-flex items-center justify-center rounded-2xl border-2 border-[#CBD5E1] bg-white text-[#0B1324] hover:bg-[#F1F5F9] ${
            ifpSize ? 'min-h-[64px] min-w-[64px]' : 'min-h-[48px] min-w-[48px]'
          }`}
        >
          <Square className={ifpSize ? 'h-6 w-6' : 'h-4 w-4'} aria-hidden="true" />
        </button>
      )}

      {onToggleMute && (
        <button
          type="button"
          data-testid="audio-mute-toggle-btn"
          aria-pressed={muted}
          onClick={() => {
            if (!muted) hybridAudioPlayer.stop();
            onToggleMute();
          }}
          aria-label={muted ? 'Aktifkan suara' : 'Bisukan suara'}
          className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border-2 font-bold transition-colors ${
            ifpSize ? 'min-h-[64px] min-w-[64px] px-4 text-sm' : 'min-h-[48px] min-w-[48px] px-3 text-xs'
          } ${
            muted
              ? 'border-[#B45309] bg-[#FFFBEB] text-[#92400E]'
              : 'border-[#CBD5E1] bg-white text-[#0B1324] hover:bg-[#F1F5F9]'
          }`}
        >
          {muted ? (
            <VolumeX className={ifpSize ? 'h-6 w-6' : 'h-4 w-4'} aria-hidden="true" />
          ) : (
            <Volume2 className={ifpSize ? 'h-6 w-6' : 'h-4 w-4'} aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{muted ? 'Senyap' : 'Suara Aktif'}</span>
        </button>
      )}
    </div>
  );
};
