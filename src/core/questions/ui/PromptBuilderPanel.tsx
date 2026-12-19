import React, {useMemo, useState} from 'react';
import {ArrowRight, Check, Copy, Lock, RotateCcw, Sparkles} from 'lucide-react';
import {
  PHASE_LABELS,
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  type EducationPhase,
  type QuestionType,
} from '../../storage/schema';
import {
  buildEditablePedagogyBlock,
  buildFullAiPrompt,
  buildLockedSystemContract,
  COGNITIVE_LEVEL_LABELS,
  createConfigForPhase,
  DEFAULT_PROMPT_CONFIG,
  type CognitiveLevel,
  type PromptBuilderConfig,
} from '../promptBuilder';

interface PromptBuilderPanelProps {
  onProceedToImport: () => void;
  customBlockBTemplate?: string;
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below for restricted iframe permissions
  }

  try {
    const temp = document.createElement('textarea');
    temp.value = text;
    temp.setAttribute('readonly', 'true');
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.appendChild(temp);
    temp.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(temp);
    return ok;
  } catch {
    return false;
  }
}

export const PromptBuilderPanel: React.FC<PromptBuilderPanelProps> = ({
  onProceedToImport,
  customBlockBTemplate,
}) => {
  const [config, setConfig] = useState<PromptBuilderConfig>(
    DEFAULT_PROMPT_CONFIG,
  );
  const [customBlockA, setCustomBlockA] = useState<string | null>(null);
  const [copiedState, setCopiedState] = useState<'idle' | 'copied' | 'error'>(
    'idle',
  );

  const generatedBlockA = useMemo(
    () => buildEditablePedagogyBlock(config),
    [config],
  );
  const effectiveBlockA = customBlockA ?? generatedBlockA;
  const lockedBlockB = useMemo(
    () => buildLockedSystemContract(config, customBlockBTemplate),
    [config, customBlockBTemplate],
  );

  const handlePhaseChange = (nextPhase: EducationPhase) => {
    setConfig((prev) => createConfigForPhase(prev, nextPhase));
    setCustomBlockA(null);
  };

  const updateField = <K extends keyof PromptBuilderConfig>(
    key: K,
    value: PromptBuilderConfig[K],
  ) => {
    setConfig((prev) => ({...prev, [key]: value}));
    setCustomBlockA(null);
  };

  const handleCopyPrompt = async () => {
    const fullPrompt = buildFullAiPrompt(
      config,
      customBlockA ?? undefined,
      customBlockBTemplate,
    );
    const ok = await copyTextSafe(fullPrompt);
    setCopiedState(ok ? 'copied' : 'error');
    window.setTimeout(() => setCopiedState('idle'), 3200);
  };

  return (
    <div className="space-y-6" data-testid="prompt-builder-panel">
      {/* Blok A: Editable Pedagogical Instructions */}
      <section className="rounded-2xl border border-[#CBD5E1] bg-white p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#1D4ED8]">
              Blok A · Dapat Diubah Guru
            </p>
            <h3 className="mt-1 text-lg font-extrabold text-[#0B1324]">
              Instruksi Pedagogis &amp; Spesifikasi Materi
            </h3>
            <p className="mt-1 text-sm text-[#475569]">
              Atur fase, mata pelajaran, topik, tipe soal, dan level kognitif
              sesuai kebutuhan kelas Anda.
            </p>
          </div>
          {customBlockA !== null && (
            <button
              type="button"
              onClick={() => setCustomBlockA(null)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-[#334155] hover:bg-[#F1F5F9]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sinkronkan Ulang dari Form</span>
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label
              htmlFor="pb-fase"
              className="block text-xs font-bold text-[#334155]"
            >
              Jenjang &amp; Fase
            </label>
            <select
              id="pb-fase"
              value={config.fase}
              onChange={(e) =>
                handlePhaseChange(e.target.value as EducationPhase)
              }
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324]"
            >
              {(['A', 'B', 'C', 'D', 'E', 'F'] as EducationPhase[]).map(
                (phase) => (
                  <option key={phase} value={phase}>
                    {PHASE_LABELS[phase]}
                  </option>
                ),
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="pb-kelas"
              className="block text-xs font-bold text-[#334155]"
            >
              Kelas
            </label>
            <input
              id="pb-kelas"
              type="text"
              value={config.kelas}
              onChange={(e) => updateField('kelas', e.target.value)}
              placeholder="Misal: 2 atau 4-5"
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324]"
            />
          </div>

          <div>
            <label
              htmlFor="pb-mapel"
              className="block text-xs font-bold text-[#334155]"
            >
              Mata Pelajaran
            </label>
            <input
              id="pb-mapel"
              type="text"
              value={config.mapel}
              onChange={(e) => updateField('mapel', e.target.value)}
              placeholder="Matematika, IPAS, Bahasa Indonesia..."
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324]"
            />
          </div>

          <div>
            <label
              htmlFor="pb-tipe"
              className="block text-xs font-bold text-[#334155]"
            >
              Tipe Soal (6 Format Dasar)
            </label>
            <select
              id="pb-tipe"
              data-testid="pb-tipe-select"
              value={config.tipeSoal}
              onChange={(e) =>
                updateField('tipeSoal', e.target.value as QuestionType)
              }
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324]"
            >
              {QUESTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {QUESTION_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="pb-jumlah"
              className="block text-xs font-bold text-[#334155]"
            >
              Jumlah Soal (1–30)
            </label>
            <input
              id="pb-jumlah"
              type="number"
              min={1}
              max={30}
              value={config.jumlahSoal}
              onChange={(e) =>
                updateField(
                  'jumlahSoal',
                  Math.max(1, Math.min(30, Number(e.target.value) || 1)),
                )
              }
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324] tabular-nums"
            />
          </div>

          <div>
            <label
              htmlFor="pb-kognitif"
              className="block text-xs font-bold text-[#334155]"
            >
              Level Kognitif (Taksonomi Bloom)
            </label>
            <select
              id="pb-kognitif"
              value={config.levelKognitif}
              onChange={(e) =>
                updateField('levelKognitif', e.target.value as CognitiveLevel)
              }
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324]"
            >
              {(['C1', 'C2', 'C3', 'C4', 'C5', 'C6'] as CognitiveLevel[]).map(
                (lvl) => (
                  <option key={lvl} value={lvl}>
                    {COGNITIVE_LEVEL_LABELS[lvl]}
                  </option>
                ),
              )}
            </select>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div>
            <label
              htmlFor="pb-topik"
              className="block text-xs font-bold text-[#334155]"
            >
              Topik / Tujuan Pembelajaran
            </label>
            <textarea
              id="pb-topik"
              rows={2}
              value={config.topik}
              onChange={(e) => updateField('topik', e.target.value)}
              placeholder="Contoh: Pecahan senilai dan perbandingan dua pecahan sederhana"
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-sm text-[#0B1324]"
            />
          </div>

          <div>
            <label
              htmlFor="pb-distraktor"
              className="block text-xs font-bold text-[#334155]"
            >
              Panduan Kualitas Pengecoh / Konten
            </label>
            <textarea
              id="pb-distraktor"
              rows={2}
              value={config.aturanDistraktor}
              onChange={(e) => updateField('aturanDistraktor', e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-sm text-[#0B1324]"
            />
          </div>
        </div>

        <div className="mt-4">
          <label
            htmlFor="pb-block-a-preview"
            className="block text-xs font-bold text-[#334155]"
          >
            Teks Blok A (Bisa disesuaikan langsung bila perlu)
          </label>
          <textarea
            id="pb-block-a-preview"
            data-testid="prompt-block-a-textarea"
            rows={5}
            value={effectiveBlockA}
            onChange={(e) => setCustomBlockA(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 font-mono-data text-xs leading-relaxed text-[#0B1324]"
          />
        </div>
      </section>

      {/* Blok B: Strictly Read-Only System Contract */}
      <section className="rounded-2xl border-2 border-[#CBD5E1] bg-[#F1F5F9] p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 shrink-0 text-[#334155]" aria-hidden="true" />
            <h3 className="text-base font-extrabold text-[#0B1324]">
              Blok B · System Contract (Terkunci / Read-Only)
            </h3>
          </div>
          <span className="text-xs font-semibold text-[#475569]">
            Otomatis menyesuaikan tipe soal &amp; Fase {config.fase}
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[#475569]">
          Bagian ini sengaja dikunci agar AI selalu mengirim JSON murni, rumus
          LaTeX ber-double-backslash yang aman, serta kunci jawaban yang cocok
          persis dengan opsi.
        </p>

        <textarea
          aria-label="System Contract Terkunci (Read-Only)"
          data-testid="prompt-block-b-locked"
          readOnly
          aria-readonly="true"
          rows={13}
          value={lockedBlockB}
          className="mt-3 w-full cursor-not-allowed rounded-xl border border-[#CBD5E1] bg-[#E2E8F0]/70 p-3.5 font-mono-data text-xs leading-relaxed text-[#1E293B] focus:outline-none"
        />
      </section>

      {/* Primary Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CBD5E1] bg-white p-4">
        <div className="flex items-center gap-2 text-xs font-medium text-[#475569]">
          <Sparkles className="h-4 w-4 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
          <span>
            Salin prompt ini lalu tempel ke ChatGPT, Gemini, atau Claude pilihan
            Anda.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-testid="copy-full-prompt-btn"
            onClick={() => void handleCopyPrompt()}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#1E40AF] whitespace-nowrap"
          >
            {copiedState === 'copied' ? (
              <>
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Prompt Lengkap Tersalin!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Salin Prompt Lengkap untuk AI</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="goto-json-import-btn"
            onClick={onProceedToImport}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-sm font-bold text-[#0B1324] transition-colors hover:bg-[#E2E8F0] whitespace-nowrap"
          >
            <span>Lanjut Tempel JSON</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>

      {copiedState === 'error' && (
        <p className="text-xs font-semibold text-[#B45309]">
          Akses papan klip dibatasi peramban. Anda tetap dapat menyalin Blok A
          dan Blok B secara manual.
        </p>
      )}
    </div>
  );
};
