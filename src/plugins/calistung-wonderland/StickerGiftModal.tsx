import React, {useState} from 'react';
import {Gift, Sparkles} from 'lucide-react';
import type {CalistungSticker} from './calistungBank';
import {calistungSfx} from './calistungSfx';

interface StickerGiftModalProps {
  sticker: CalistungSticker;
  reducedMotion: boolean;
  onClaimed: () => void;
}

/**
 * Celebratory 2.5D Surprise Sticker Gift Box opened after every 5 challenges.
 */
export const StickerGiftModal: React.FC<StickerGiftModalProps> = ({
  sticker,
  reducedMotion,
  onClaimed,
}) => {
  const [opened, setOpened] = useState(false);

  const handleOpenBox = () => {
    if (opened) return;
    setOpened(true);
    calistungSfx.playGiftOpen();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kotak Hadiah Stiker Kejutan"
      data-testid="calistung-sticker-gift-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1B2D]/55 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl border-4 border-[#FDE047] bg-white p-6 text-center shadow-2xl phone-landscape:p-4!">
        {!opened ? (
          <div className="space-y-4 phone-landscape:space-y-2.5!">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-extrabold text-[#B45309]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>5 Tantangan Selesai!</span>
            </p>
            <h3 className="font-display text-2xl font-black text-[#151B26] phone-landscape:text-xl!">
              Ada Kotak Hadiah Untukmu!
            </h3>
            <p className="text-sm font-semibold text-[#5F6A7B] phone-landscape:text-xs!">
              Ketuk kotak kado di bawah untuk membuka stiker kejutanmu!
            </p>

            <button
              type="button"
              data-testid="open-gift-box-btn"
              onClick={handleOpenBox}
              className={`sdp-pressable mx-auto flex h-36 w-36 flex-col items-center justify-center rounded-3xl border-4 border-b-[10px] border-[#DC2626] bg-gradient-to-b from-[#F87171] to-[#EF4444] text-white shadow-lg phone-landscape:h-24! phone-landscape:w-24! ${
                reducedMotion ? '' : 'animate-bounce'
              }`}
            >
              <Gift className="h-16 w-16 phone-landscape:h-10! phone-landscape:w-10!" aria-hidden="true" />
              <span className="mt-1 text-xs font-black tracking-wide">BUKA!</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4 phone-landscape:space-y-2.5!">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#0F766E]">
              Stiker Baru Terkumpul!
            </p>
            <div
              style={{
                backgroundColor: sticker.bgHex,
                borderColor: sticker.borderHex,
              }}
              className="mx-auto flex h-32 w-32 items-center justify-center rounded-3xl border-4 text-7xl shadow-md phone-landscape:h-20! phone-landscape:w-20! phone-landscape:text-5xl!"
            >
              <span aria-hidden="true">{sticker.emoji}</span>
            </div>
            <div>
              <h3 className="font-display text-2xl font-black text-[#151B26] phone-landscape:text-xl!">
                {sticker.name}
              </h3>
              <p className="mt-1 text-sm font-semibold text-[#3D4756]">
                {sticker.cheerText}
              </p>
            </div>
            <button
              type="button"
              data-testid="claim-sticker-btn"
              onClick={onClaimed}
              className="sdp-pressable min-h-[60px] w-full rounded-2xl border-2 border-b-[6px] border-[#163FB0] bg-[#1B4FD8] px-6 text-base font-black text-white hover:bg-[#163FB0]"
            >
              Simpan ke Album Stiker!
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
