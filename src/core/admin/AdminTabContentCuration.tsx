import React, {useCallback, useEffect, useState} from 'react';
import {
  BookOpenCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Mic,
  RefreshCw,
  Save,
  Search,
  Sparkles,
} from 'lucide-react';
import {AudioSpeakerButton} from '../media/AudioSpeakerButton';
import {MathTextRenderer} from '../media/MathTextRenderer';
import {VisualMediaRenderer} from '../media/VisualMediaRenderer';
import type {UniversalQuestionItem} from '../questions/universalSchema';
import {
  PHASE_LABELS,
  QUESTION_TYPE_LABELS,
  type EducationPhase,
  type PackVisibility,
} from '../storage/schema';
import {
  fetchAdminCloudPacks,
  updateAdminCloudPackCuration,
  type AdminCloudPackRecord,
} from './adminService';

interface AdminTabContentCurationProps {
  isOnline: boolean;
}

const PHASES: Array<EducationPhase | 'ALL'> = ['ALL', 'A', 'B', 'C', 'D', 'E', 'F'];

export const AdminTabContentCuration: React.FC<
  AdminTabContentCurationProps
> = ({isOnline}) => {
  const [packs, setPacks] = useState<AdminCloudPackRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [phaseFilter, setPhaseFilter] = useState<EducationPhase | 'ALL'>('ALL');
  const [visFilter, setVisFilter] = useState<PackVisibility | 'ALL'>('ALL');
  const [search, setSearch] = useState('');

  const [selectedPackId, setSelectedPackId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSubject, setDraftSubject] = useState('');
  const [draftPhase, setDraftPhase] = useState<EducationPhase>('A');
  const [draftVoiceLabel, setDraftVoiceLabel] = useState('');
  const [draftAuthorLabel, setDraftAuthorLabel] = useState('');
  const [draftStarterFree, setDraftStarterFree] = useState(false);
  const [draftItems, setDraftItems] = useState<UniversalQuestionItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadPacks = useCallback(async () => {
    setLoading(true);
    const res = await fetchAdminCloudPacks({
      phase: phaseFilter,
      visibility: visFilter,
      search,
    });
    if (res.ok && res.packs) {
      setPacks(res.packs);
    } else if (res.error) {
      setNotice({type: 'error', text: res.error});
    }
    setLoading(false);
  }, [phaseFilter, visFilter, search]);

  useEffect(() => {
    void loadPacks();
  }, [loadPacks]);

  const selectedPack =
    packs.find((p) => p.id === selectedPackId) ?? packs[0] ?? null;

  useEffect(() => {
    if (!selectedPack) return;
    setSelectedPackId(selectedPack.id);
    setDraftTitle(selectedPack.title);
    setDraftSubject(selectedPack.subject);
    setDraftPhase(selectedPack.phase);
    setDraftVoiceLabel(selectedPack.voiceLabel);
    setDraftAuthorLabel(selectedPack.authorLabel);
    setDraftStarterFree(selectedPack.isStarterFree);
    setDraftItems(selectedPack.items.map((item) => ({...item})));
  }, [selectedPack?.id]);

  const handleSaveCuration = async (nextVisibility: PackVisibility) => {
    if (!selectedPack) return;
    setSaving(true);
    setNotice(null);

    const res = await updateAdminCloudPackCuration({
      packId: selectedPack.id,
      title: draftTitle,
      subject: draftSubject,
      phase: draftPhase,
      voiceLabel: draftVoiceLabel,
      authorLabel: draftAuthorLabel,
      visibility: nextVisibility,
      isStarterFree: nextVisibility === 'private' ? false : draftStarterFree,
      editedItems: draftItems,
    });

    setSaving(false);
    setNotice({
      type: res.ok ? 'success' : 'error',
      text: res.ok
        ? (res.message ?? 'Perubahan kurasi disimpan.')
        : (res.error ?? 'Gagal menyimpan kurasi.'),
    });

    if (res.ok) {
      await loadPacks();
    }
  };

  const updateItemField = (
    itemId: string,
    field: 'pertanyaan' | 'pembahasan',
    value: string,
  ) => {
    setDraftItems((prev) =>
      prev.map((item) =>
        item.id === itemId ? {...item, [field]: value} : item,
      ),
    );
  };

  return (
    <div className="space-y-5" data-testid="admin-tab-content-curation">
      {notice && (
        <div
          role="status"
          data-testid="admin-curation-notice"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-bold ${
            notice.type === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="shrink-0 underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#DFDCD4] bg-white p-4 shadow-xs">
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="relative w-full sm:w-60">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul, mapel, label suara..."
              aria-label="Cari paket soal cloud"
              className="min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] pl-9 pr-3 text-xs font-medium text-[#151B26] focus:bg-white"
            />
          </div>

          <select
            aria-label="Filter fase paket cloud"
            value={phaseFilter}
            onChange={(e) =>
              setPhaseFilter(e.target.value as EducationPhase | 'ALL')
            }
            className="min-h-[44px] flex-1 rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-xs font-bold text-[#151B26] sm:flex-none"
          >
            {PHASES.map((phase) => (
              <option key={phase} value={phase}>
                {phase === 'ALL' ? 'Semua Fase' : `Fase ${phase}`}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter status visibilitas"
            value={visFilter}
            onChange={(e) =>
              setVisFilter(e.target.value as PackVisibility | 'ALL')
            }
            className="min-h-[44px] flex-1 rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-xs font-bold text-[#151B26] sm:flex-none"
          >
            <option value="ALL">Semua Visibilitas</option>
            <option value="private">Privat (Antrean Kurasi)</option>
            <option value="official">Resmi SapaDidik (Official)</option>
            <option value="community_curated">Kurasi Komunitas</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => void loadPacks()}
          disabled={loading}
          className="sdp-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3.5 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] whitespace-nowrap"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Muat Ulang ({packs.length})</span>
        </button>
      </section>

      {/* Split Layout: Queue List (Left) + Full Live Renderer Preview & Curation Editor (Right) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="space-y-2.5 lg:col-span-4">
          {packs.map((pack) => {
            const active = selectedPack?.id === pack.id;
            return (
              <button
                key={pack.id}
                type="button"
                data-testid={`curation-pack-item-${pack.id}`}
                onClick={() => setSelectedPackId(pack.id)}
                className={`sdp-pressable w-full rounded-2xl border-2 p-4 text-left transition-colors ${
                  active
                    ? 'border-[#1B4FD8] bg-[#EEF2FF]/70 shadow-xs'
                    : 'border-[#DFDCD4] bg-white hover:border-[#94A3B8]'
                }`}
              >
                <p className="text-[11px] font-bold text-[#475569]">
                  Fase {pack.phase} · {pack.subject} ·{' '}
                  <span
                    className={
                      pack.visibility === 'official'
                        ? 'text-[#0F766E]'
                        : pack.visibility === 'community_curated'
                          ? 'text-[#1B4FD8]'
                          : 'text-[#B45309]'
                    }
                  >
                    {pack.visibility === 'official'
                      ? 'Resmi'
                      : pack.visibility === 'community_curated'
                        ? 'Kurasi Komunitas'
                        : 'Privat'}
                  </span>
                  {pack.isStarterFree ? ' · Starter Free' : ''}
                </p>
                <h3 className="mt-1 line-clamp-2 text-sm font-extrabold text-[#151B26]">
                  {pack.title}
                </h3>
                <p className="mt-1 truncate text-xs text-[#475569] tabular-nums">
                  {pack.itemCount} soal · Oleh {pack.ownerName || pack.authorLabel}
                </p>
                {pack.voiceLabel && (
                  <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-[#1B4FD8]">
                    <Mic className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{pack.voiceLabel}</span>
                  </p>
                )}
              </button>
            );
          })}

          {packs.length === 0 && (
            <div className="rounded-3xl border border-dashed border-[#DFDCD4] bg-white p-6 text-center text-xs font-semibold text-[#64748B]">
              Belum ada paket soal cloud pada filter ini.
            </div>
          )}
        </section>

        {/* Right: Metadata Edit + Full 1C-2 Renderer Preview (KaTeX + Visual 3 Lapis + Audio Hybrid) */}
        <section className="space-y-5 lg:col-span-8">
          {selectedPack ? (
            <>
              <div className="rounded-3xl border border-[#DFDCD4] bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFECE6] pb-4">
                  <div className="min-w-0">
                    <p className="break-all text-xs font-bold text-[#1B4FD8]">
                      Editor Kurasi &amp; Penerbitan · ID: {selectedPack.id}
                    </p>
                    <h2 className="font-display mt-0.5 text-lg font-extrabold text-[#151B26]">
                      {selectedPack.title}
                    </h2>
                  </div>

                  <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3.5 text-xs font-bold text-[#151B26]">
                    <input
                      type="checkbox"
                      data-testid="curation-starter-free-checkbox"
                      checked={draftStarterFree}
                      onChange={(e) => setDraftStarterFree(e.target.checked)}
                      className="h-4 w-4 accent-[#1B4FD8]"
                    />
                    <span>Jadikan Paket Bawaan Gratis (Starter Free)</span>
                  </label>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-[#334155]">
                      Judul Paket
                    </label>
                    <input
                      type="text"
                      data-testid="curation-title-input"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm font-semibold text-[#151B26] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155]">
                      Mata Pelajaran
                    </label>
                    <input
                      type="text"
                      value={draftSubject}
                      onChange={(e) => setDraftSubject(e.target.value)}
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm font-semibold text-[#151B26] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155]">
                      Fase
                    </label>
                    <select
                      value={draftPhase}
                      onChange={(e) =>
                        setDraftPhase(e.target.value as EducationPhase)
                      }
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm font-semibold text-[#151B26] focus:bg-white"
                    >
                      {(['A', 'B', 'C', 'D', 'E', 'F'] as EducationPhase[]).map(
                        (p) => (
                          <option key={p} value={p}>
                            {PHASE_LABELS[p]}
                          </option>
                        ),
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155]">
                      Label Pengisi Suara / Qari (voice_label)
                    </label>
                    <input
                      type="text"
                      data-testid="curation-voice-label-input"
                      value={draftVoiceLabel}
                      onChange={(e) => setDraftVoiceLabel(e.target.value)}
                      placeholder="Misal: Suara Ust. Ahmad · Murattal Lambat"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm font-semibold text-[#151B26] focus:bg-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#334155]">
                      Identitas Penulis / Kontributor
                    </label>
                    <input
                      type="text"
                      value={draftAuthorLabel}
                      onChange={(e) => setDraftAuthorLabel(e.target.value)}
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm font-semibold text-[#151B26] focus:bg-white"
                    />
                  </div>
                </div>

                {/* 1-Click Curation Publish / Retract Actions */}
                <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-[#EFECE6] pt-4">
                  <button
                    type="button"
                    data-testid="curation-publish-official-btn"
                    disabled={saving}
                    onClick={() => void handleSaveCuration('official')}
                    className="sdp-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 text-xs font-extrabold text-white shadow-xs hover:bg-[#115E59] whitespace-nowrap"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Terbitkan Resmi (Official)</span>
                  </button>

                  <button
                    type="button"
                    data-testid="curation-publish-community-btn"
                    disabled={saving}
                    onClick={() => void handleSaveCuration('community_curated')}
                    className="sdp-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#1B4FD8] px-4 text-xs font-extrabold text-white shadow-xs hover:bg-[#173FB3] whitespace-nowrap"
                  >
                    <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Terbitkan Kurasi Komunitas</span>
                  </button>

                  <button
                    type="button"
                    data-testid="curation-retract-private-btn"
                    disabled={saving}
                    onClick={() => void handleSaveCuration('private')}
                    className="sdp-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-white px-4 text-xs font-bold text-[#334155] hover:bg-[#F7F6F2] whitespace-nowrap"
                  >
                    <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Tarik ke Privat</span>
                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      void handleSaveCuration(selectedPack.visibility)
                    }
                    className="sdp-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-4 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] whitespace-nowrap"
                  >
                    <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Simpan Perbaikan Saja</span>
                  </button>
                </div>
              </div>

              {/* Pratinjau Penuh (Reusing exact 1C-2 MathTextRenderer, VisualMediaRenderer, AudioSpeakerButton) */}
              <div
                data-testid="admin-curation-full-preview"
                className="rounded-3xl border border-[#DFDCD4] bg-white p-5 shadow-xs"
              >
                <div className="flex items-center gap-2 border-b border-[#EFECE6] pb-3">
                  <Eye className="h-4 w-4 text-[#1B4FD8]" aria-hidden="true" />
                  <h3 className="font-display text-base font-extrabold text-[#151B26]">
                    Pratinjau Penuh Soal (KaTeX · Visual 3 Lapis · Audio Hybrid)
                  </h3>
                </div>

                <div className="mt-4 space-y-4">
                  {draftItems.map((item, idx) => (
                    <article
                      key={item.id}
                      data-testid={`curation-preview-item-${idx}`}
                      className="rounded-2xl border border-[#DFDCD4] bg-[#F7F6F2] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#475569] tabular-nums">
                          Butir #{idx + 1} · {QUESTION_TYPE_LABELS[item.tipe]}
                        </span>
                        <AudioSpeakerButton
                          questionId={item.id}
                          audioType={item.audio_type}
                          audioContent={item.audio_content}
                          enableTts={item.enable_tts}
                          textToSpeak={item.pertanyaan}
                          lang={selectedPack.bahasa || 'id-ID'}
                          isOnline={isOnline}
                          ifpSize={false}
                          label="Uji Audio"
                        />
                      </div>

                      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start">
                        <VisualMediaRenderer
                          visualType={item.visual_type}
                          visualContent={item.visual_content}
                          isOnline={isOnline}
                          size="md"
                          alt={`Visual butir ${idx + 1}`}
                        />

                        <div className="min-w-0 flex-1 space-y-2.5">
                          <div className="rounded-xl border border-[#DFDCD4] bg-white p-3 text-sm font-semibold text-[#151B26]">
                            <MathTextRenderer text={item.pertanyaan} as="div" />
                          </div>

                          {item.tipe === 'pilihan_ganda' && (
                            <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                              {item.opsi.map((opt, oIdx) => {
                                const isKey = opt === item.kunci;
                                return (
                                  <li
                                    key={oIdx}
                                    className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                                      isKey
                                        ? 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]'
                                        : 'border-[#DFDCD4] bg-white text-[#334155]'
                                    }`}
                                  >
                                    <MathTextRenderer text={opt} />
                                    {isKey ? ' (Kunci)' : ''}
                                  </li>
                                );
                              })}
                            </ul>
                          )}

                          {item.tipe === 'boolean' && (
                            <p className="text-xs font-bold text-[#0F766E]">
                              Kunci: {item.kunci}
                            </p>
                          )}

                          {item.pembahasan && (
                            <div className="rounded-xl bg-white/85 px-3 py-2 text-xs text-[#475569]">
                              <strong className="text-[#151B26]">Pembahasan: </strong>
                              <MathTextRenderer text={item.pembahasan} />
                            </div>
                          )}

                          {/* Inline Quick Typo Correction */}
                          <details className="pt-1">
                            <summary className="cursor-pointer text-xs font-bold text-[#1B4FD8]">
                              Perbaiki salah ketik butir #{idx + 1}
                            </summary>
                            <div className="mt-2 space-y-2">
                              <textarea
                                rows={2}
                                value={item.pertanyaan}
                                onChange={(e) =>
                                  updateItemField(
                                    item.id,
                                    'pertanyaan',
                                    e.target.value,
                                  )
                                }
                                className="w-full rounded-xl border border-[#DFDCD4] bg-white p-2.5 text-xs text-[#151B26]"
                              />
                              <textarea
                                rows={2}
                                value={item.pembahasan}
                                onChange={(e) =>
                                  updateItemField(
                                    item.id,
                                    'pembahasan',
                                    e.target.value,
                                  )
                                }
                                placeholder="Pembahasan..."
                                className="w-full rounded-xl border border-[#DFDCD4] bg-white p-2.5 text-xs text-[#151B26]"
                              />
                            </div>
                          </details>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-3xl border border-[#DFDCD4] bg-white p-8 text-center shadow-xs">
              <BookOpenCheck
                className="mx-auto h-8 w-8 text-[#94A3B8]"
                aria-hidden="true"
              />
              <p className="mt-2 text-sm font-bold text-[#151B26]">
                Pilih paket soal di sisi kiri untuk meninjau &amp; mengkurasi.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
