import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Mic,
  RefreshCw,
  Save,
  Search,
  Sparkles,
} from 'lucide-react';
import type {InspectorState} from '../../shell/InspectorPanel';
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
  onInspect?: (inspector: InspectorState | null, openPanel?: boolean) => void;
}

const PHASES: Array<EducationPhase | 'ALL'> = [
  'ALL',
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
];

export const AdminTabContentCuration: React.FC<
  AdminTabContentCurationProps
> = ({isOnline, onInspect}) => {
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
  const [openPulse, setOpenPulse] = useState(0);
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

  const handleSaveCuration = useCallback(
    async (nextVisibility: PackVisibility) => {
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
    },
    [
      draftAuthorLabel,
      draftItems,
      draftPhase,
      draftStarterFree,
      draftSubject,
      draftTitle,
      draftVoiceLabel,
      loadPacks,
      selectedPack,
    ],
  );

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

  // Column 3 Inspector: Metadata Editor & 1-Click Curation Publish Actions
  const curationInspector = useMemo<InspectorState | null>(() => {
    if (!selectedPack) return null;
    return {
      title: 'Editor Kurasi & Terbit',
      subtitle: selectedPack.title,
      content: (
        <div className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[#3D4756]">
              Judul Paket
            </label>
            <input
              type="text"
              data-testid="curation-title-input"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-semibold text-[#151B26] focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#3D4756]">
                Mata Pelajaran
              </label>
              <input
                type="text"
                value={draftSubject}
                onChange={(e) => setDraftSubject(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-semibold text-[#151B26] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#3D4756]">
                Fase
              </label>
              <select
                value={draftPhase}
                onChange={(e) =>
                  setDraftPhase(e.target.value as EducationPhase)
                }
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 text-xs font-semibold text-[#151B26] focus:bg-white"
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
          </div>

          <div>
            <label className="block text-xs font-bold text-[#3D4756]">
              Label Pengisi Suara / Qari
            </label>
            <input
              type="text"
              data-testid="curation-voice-label-input"
              value={draftVoiceLabel}
              onChange={(e) => setDraftVoiceLabel(e.target.value)}
              placeholder="Misal: Suara Ust. Ahmad · Murattal Lambat"
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-semibold text-[#151B26] focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#3D4756]">
              Identitas Penulis / Kontributor
            </label>
            <input
              type="text"
              value={draftAuthorLabel}
              onChange={(e) => setDraftAuthorLabel(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-semibold text-[#151B26] focus:bg-white"
            />
          </div>

          <label className="flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#151B26]">
            <input
              type="checkbox"
              data-testid="curation-starter-free-checkbox"
              checked={draftStarterFree}
              onChange={(e) => setDraftStarterFree(e.target.checked)}
              className="h-4 w-4 accent-[#1B4FD8]"
            />
            <span>Paket Bawaan Gratis (Starter Free)</span>
          </label>

          {/* 1-Click Publish / Retract Actions */}
          <div className="space-y-2 border-t border-[#EFECE6] pt-3">
            <p className="text-xs font-bold text-[#3D4756]">Aksi Penerbitan</p>
            <button
              type="button"
              data-testid="curation-publish-official-btn"
              disabled={saving}
              onClick={() => void handleSaveCuration('official')}
              className="sdp-pressable flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 text-xs font-extrabold text-white hover:bg-[#115E59]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Terbitkan Resmi (Official)</span>
            </button>

            <button
              type="button"
              data-testid="curation-publish-community-btn"
              disabled={saving}
              onClick={() => void handleSaveCuration('community_curated')}
              className="sdp-pressable flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#1B4FD8] px-3.5 text-xs font-extrabold text-white hover:bg-[#163FB0]"
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Terbitkan Kurasi Komunitas</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="curation-retract-private-btn"
                disabled={saving}
                onClick={() => void handleSaveCuration('private')}
                className="sdp-pressable inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-[#DFDCD4] bg-white px-2.5 text-xs font-bold text-[#3D4756] hover:bg-[#F9F8F5]"
              >
                <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Tarik Privat</span>
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveCuration(selectedPack.visibility)}
                className="sdp-pressable inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6]"
              >
                <Save className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Simpan Saja</span>
              </button>
            </div>
          </div>
        </div>
      ),
    };
  }, [
    draftAuthorLabel,
    draftPhase,
    draftStarterFree,
    draftSubject,
    draftTitle,
    draftVoiceLabel,
    handleSaveCuration,
    saving,
    selectedPack,
  ]);

  useEffect(() => {
    if (!onInspect || !curationInspector) return;
    onInspect(curationInspector, false);
  }, [curationInspector, onInspect]);

  useEffect(() => {
    if (openPulse > 0 && curationInspector && onInspect) {
      onInspect(curationInspector, true);
    }
  }, [openPulse, curationInspector, onInspect]);

  return (
    <div className="space-y-4" data-testid="admin-tab-content-curation">
      {notice && (
        <div
          role="status"
          data-testid="admin-curation-notice"
          className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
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

      {/* Compact Cloud Packs Table */}
      <section className="overflow-hidden rounded-2xl border border-[#DFDCD4] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#EFECE6] bg-[#F9F8F5] px-4 py-3">
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="relative w-full sm:w-56">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5F6A7B]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari judul, mapel, label suara..."
                aria-label="Cari paket soal cloud"
                className="min-h-[38px] w-full rounded-lg border border-[#DFDCD4] bg-white pl-8 pr-3 text-xs font-medium text-[#151B26]"
              />
            </div>

            <select
              aria-label="Filter fase paket cloud"
              value={phaseFilter}
              onChange={(e) =>
                setPhaseFilter(e.target.value as EducationPhase | 'ALL')
              }
              className="min-h-[38px] rounded-lg border border-[#DFDCD4] bg-white px-2.5 text-xs font-bold text-[#151B26]"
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
              className="min-h-[38px] rounded-lg border border-[#DFDCD4] bg-white px-2.5 text-xs font-bold text-[#151B26]"
            >
              <option value="ALL">Semua Visibilitas</option>
              <option value="private">Privat (Antrean)</option>
              <option value="official">Resmi (Official)</option>
              <option value="community_curated">Kurasi Komunitas</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => void loadPacks()}
            disabled={loading}
            className="sdp-pressable inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DFDCD4] bg-white px-3 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] whitespace-nowrap"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Muat Ulang ({packs.length})</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[580px] border-collapse text-left text-xs">
            <thead className="bg-[#F9F8F5]">
              <tr className="border-b border-[#EFECE6] text-[11px] text-[#5F6A7B]">
                <th className="px-4 py-2.5 font-bold">Judul Paket &amp; Suara</th>
                <th className="px-3 py-2.5 font-bold">Fase / Mapel</th>
                <th className="px-3 py-2.5 text-right font-bold">Soal</th>
                <th className="px-3 py-2.5 font-bold">Visibilitas</th>
                <th className="px-4 py-2.5 text-right font-bold">Kurasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6] bg-white">
              {packs.map((pack) => {
                const active = selectedPack?.id === pack.id;
                return (
                  <tr
                    key={pack.id}
                    data-testid={`curation-pack-item-${pack.id}`}
                    onClick={() => {
                      setSelectedPackId(pack.id);
                      setOpenPulse((p) => p + 1);
                    }}
                    className={`cursor-pointer transition-colors ${
                      active ? 'bg-[#EEF3FF]/80' : 'hover:bg-[#F9F8F5]'
                    }`}
                  >
                    <td className="max-w-[280px] px-4 py-2.5">
                      <p className="truncate font-bold text-[#151B26]">
                        {pack.title}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-[#5F6A7B]">
                        <span>{pack.ownerName || pack.authorLabel}</span>
                        {pack.voiceLabel && (
                          <>
                            <span>·</span>
                            <Mic
                              className="h-3 w-3 shrink-0 text-[#1B4FD8]"
                              aria-hidden="true"
                            />
                            <span className="truncate text-[#1B4FD8]">
                              {pack.voiceLabel}
                            </span>
                          </>
                        )}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-[#3D4756] whitespace-nowrap">
                      Fase {pack.phase} · {pack.subject}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-data font-bold text-[#151B26] tabular-nums">
                      {pack.itemCount}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span
                        className={`font-bold ${
                          pack.visibility === 'official'
                            ? 'text-[#0F766E]'
                            : pack.visibility === 'community_curated'
                              ? 'text-[#1B4FD8]'
                              : 'text-[#B45309]'
                        }`}
                      >
                        {pack.visibility === 'official'
                          ? 'Resmi'
                          : pack.visibility === 'community_curated'
                            ? 'Komunitas'
                            : 'Privat'}
                      </span>
                      {pack.isStarterFree && (
                        <span className="ml-1 text-[11px] text-[#5F6A7B]">
                          · Starter
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <ChevronRight
                        className="ml-auto h-4 w-4 text-[#5F6A7B]"
                        aria-hidden="true"
                      />
                    </td>
                  </tr>
                );
              })}
              {packs.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center font-semibold text-[#5F6A7B]"
                  >
                    Belum ada paket soal cloud pada filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Full Live Renderer Preview of Selected Pack */}
      {selectedPack && (
        <section
          data-testid="admin-curation-full-preview"
          className="rounded-2xl border border-[#DFDCD4] bg-white p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE6] pb-3">
            <div className="flex min-w-0 items-center gap-2">
              <Eye className="h-4 w-4 shrink-0 text-[#1B4FD8]" aria-hidden="true" />
              <h3 className="font-display truncate text-sm font-extrabold text-[#151B26]">
                Pratinjau Butir Soal: {selectedPack.title} ({draftItems.length}{' '}
                butir)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setOpenPulse((p) => p + 1)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#C7D7FE] bg-[#EEF3FF] px-3 text-xs font-bold text-[#1B4FD8] hover:bg-[#1B4FD8] hover:text-white"
            >
              <span>Buka Editor Kurasi</span>
            </button>
          </div>

          <div className="mt-3.5 space-y-3">
            {draftItems.map((item, idx) => (
              <article
                key={item.id}
                data-testid={`curation-preview-item-${idx}`}
                className="rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#5F6A7B] tabular-nums">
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

                <div className="mt-2.5 flex flex-col gap-3 sm:flex-row sm:items-start">
                  <VisualMediaRenderer
                    visualType={item.visual_type}
                    visualContent={item.visual_content}
                    isOnline={isOnline}
                    size="md"
                    alt={`Visual butir ${idx + 1}`}
                  />

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="rounded-lg border border-[#DFDCD4] bg-white p-2.5 text-sm font-semibold text-[#151B26]">
                      <MathTextRenderer text={item.pertanyaan} as="div" />
                    </div>

                    {item.tipe === 'pilihan_ganda' && (
                      <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {item.opsi.map((opt, oIdx) => {
                          const isKey = opt === item.kunci;
                          return (
                            <li
                              key={oIdx}
                              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                                isKey
                                  ? 'border-[#99F6E4] bg-[#ECFAF8] text-[#0F766E]'
                                  : 'border-[#DFDCD4] bg-white text-[#3D4756]'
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
                      <div className="rounded-lg bg-white px-2.5 py-1.5 text-xs text-[#5F6A7B]">
                        <strong className="text-[#151B26]">Pembahasan: </strong>
                        <MathTextRenderer text={item.pembahasan} />
                      </div>
                    )}

                    <details className="pt-0.5">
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
                          className="w-full rounded-lg border border-[#DFDCD4] bg-white p-2 text-xs text-[#151B26]"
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
                          className="w-full rounded-lg border border-[#DFDCD4] bg-white p-2 text-xs text-[#151B26]"
                        />
                      </div>
                    </details>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
