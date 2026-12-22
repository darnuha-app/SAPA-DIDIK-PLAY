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
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type {InspectorState} from '../../shell/InspectorPanel';
import {AudioSpeakerButton} from '../media/AudioSpeakerButton';
import {MathTextRenderer} from '../media/MathTextRenderer';
import {VisualMediaRenderer} from '../media/VisualMediaRenderer';
import type {UniversalQuestionItem} from '../questions/universalSchema';
import type {PackAudienceScope} from '../config/gameCatalogLogic';
import {
  SUBSCRIPTION_TIERS,
  TIER_LABELS,
  TIER_SHORT_LABELS,
  type SubscriptionTier,
} from '../config/tierLogic';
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
import {
  executeSequentialBatchCuration,
  getBatchVisibilityActionLabel,
  getBatchVisibilityConfirmMessage,
  pruneSelectedPackIds,
  togglePackSelection,
  toggleSelectAllVisiblePacks,
  type BatchCurationProgress,
  type BatchCurationSummary,
  type BatchCurationVisibility,
} from './batchCurationLogic';

interface AdminTabContentCurationProps {
  isRootAdmin?: boolean;
  isOnline: boolean;
  onInspect?: (inspector: InspectorState | null, openPanel?: boolean) => void;
}

type InspectorTab = 'preview' | 'metadata';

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
> = ({isRootAdmin = false, isOnline, onInspect}) => {
  const [packs, setPacks] = useState<AdminCloudPackRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [phaseFilter, setPhaseFilter] = useState<EducationPhase | 'ALL'>('ALL');
  const [visFilter, setVisFilter] = useState<PackVisibility | 'ALL'>('ALL');
  const [search, setSearch] = useState('');

  // Bulk selection & sequential publish state (Root Admin only)
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [pendingBulkAction, setPendingBulkAction] =
    useState<BatchCurationVisibility | null>(null);
  const [bulkProgress, setBulkProgress] =
    useState<BatchCurationProgress | null>(null);
  const [bulkSummary, setBulkSummary] = useState<BatchCurationSummary | null>(
    null,
  );

  // Closed by default until admin selects a pack row
  const [selectedPackId, setSelectedPackId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('preview');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSubject, setDraftSubject] = useState('');
  const [draftPhase, setDraftPhase] = useState<EducationPhase>('A');
  const [draftVoiceLabel, setDraftVoiceLabel] = useState('');
  const [draftAuthorLabel, setDraftAuthorLabel] = useState('');
  const [draftStarterFree, setDraftStarterFree] = useState(false);
  const [draftAudienceScope, setDraftAudienceScope] =
    useState<PackAudienceScope>('teacher_only');
  const [draftMinTier, setDraftMinTier] = useState<SubscriptionTier>('free');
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
      setSelectedBatchIds((prev) => pruneSelectedPackIds(prev, res.packs!));
    } else if (res.error) {
      setNotice({type: 'error', text: res.error});
    }
    setLoading(false);
  }, [phaseFilter, visFilter, search]);

  useEffect(() => {
    void loadPacks();
  }, [loadPacks]);

  const selectedBatchIdSet = useMemo(
    () => new Set(selectedBatchIds),
    [selectedBatchIds],
  );

  const allVisibleSelected =
    packs.length > 0 && packs.every((pack) => selectedBatchIdSet.has(pack.id));
  const isBulkRunning = bulkProgress !== null;

  const handleRunBulkVisibility = useCallback(
    async (targetVisibility: BatchCurationVisibility) => {
      if (!isRootAdmin || isBulkRunning) return;
      const targetPacks = packs.filter((pack) =>
        selectedBatchIdSet.has(pack.id),
      );
      if (targetPacks.length === 0) return;

      setPendingBulkAction(null);
      setBulkSummary(null);
      setNotice(null);

      const summary = await executeSequentialBatchCuration({
        packs: targetPacks,
        targetVisibility,
        updateOne: async (pack, nextVisibility) =>
          updateAdminCloudPackCuration({
            packId: pack.id,
            title: pack.title,
            subject: pack.subject,
            phase: pack.phase,
            voiceLabel: pack.voiceLabel,
            authorLabel: pack.authorLabel,
            visibility: nextVisibility,
            isStarterFree:
              nextVisibility === 'private' ? false : pack.isStarterFree,
            audienceScope:
              nextVisibility === 'private'
                ? 'teacher_only'
                : pack.audienceScope,
            minTier: pack.minTier,
          }),
        onProgress: (progress) => setBulkProgress(progress),
      });

      setBulkProgress(null);
      setBulkSummary(summary);
      setNotice({
        type: summary.failedCount === 0 ? 'success' : 'error',
        text: summary.summaryText,
      });

      // Keep only failed packs selected (for easy retry) and clear succeeded ones
      const failedIdSet = new Set(summary.failures.map((f) => f.packId));
      setSelectedBatchIds((prev) => prev.filter((id) => failedIdSet.has(id)));
      await loadPacks();
    },
    [isBulkRunning, isRootAdmin, loadPacks, packs, selectedBatchIdSet],
  );

  const selectedPack = useMemo(
    () => packs.find((p) => p.id === selectedPackId) ?? null,
    [packs, selectedPackId],
  );

  useEffect(() => {
    if (!selectedPack) return;
    setDraftTitle(selectedPack.title);
    setDraftSubject(selectedPack.subject);
    setDraftPhase(selectedPack.phase);
    setDraftVoiceLabel(selectedPack.voiceLabel);
    setDraftAuthorLabel(selectedPack.authorLabel);
    setDraftStarterFree(selectedPack.isStarterFree);
    setDraftAudienceScope(selectedPack.audienceScope);
    setDraftMinTier(selectedPack.minTier);
    setDraftItems(selectedPack.items.map((item) => ({...item})));
  }, [selectedPack]);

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
        audienceScope:
          nextVisibility === 'private' ? 'teacher_only' : draftAudienceScope,
        minTier: draftMinTier,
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
      draftAudienceScope,
      draftAuthorLabel,
      draftItems,
      draftMinTier,
      draftPhase,
      draftStarterFree,
      draftSubject,
      draftTitle,
      draftVoiceLabel,
      loadPacks,
      selectedPack,
    ],
  );

  const updateItemField = useCallback(
    (itemId: string, field: 'pertanyaan' | 'pembahasan', value: string) => {
      setDraftItems((prev) =>
        prev.map((item) =>
          item.id === itemId ? {...item, [field]: value} : item,
        ),
      );
    },
    [],
  );

  // Wide Right Inspector: KaTeX + Visual + Hybrid Audio Preview AND Publish/Retract Controls
  const curationInspector = useMemo<InspectorState | null>(() => {
    if (!selectedPack) return null;

    return {
      title: selectedPack.title,
      subtitle: `Fase ${selectedPack.phase} · ${selectedPack.subject} · ${draftItems.length} soal`,
      wide: true,
      content: (
        <div className="space-y-3.5" data-testid="admin-curation-full-preview">
          {/* Inspector Sub-Tab Switcher: Pratinjau vs Info */}
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#EFECE6] p-1">
            <button
              type="button"
              onClick={() => setInspectorTab('preview')}
              className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold ${
                inspectorTab === 'preview'
                  ? 'bg-white text-[#151B26] shadow-xs'
                  : 'text-[#5F6A7B] hover:text-[#151B26]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pratinjau ({draftItems.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab('metadata')}
              className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold ${
                inspectorTab === 'metadata'
                  ? 'bg-white text-[#151B26] shadow-xs'
                  : 'text-[#5F6A7B] hover:text-[#151B26]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Info Paket</span>
            </button>
          </div>

          {inspectorTab === 'preview' ? (
            <div className="space-y-3">
              {draftItems.map((item, idx) => (
                <article
                  key={item.id}
                  data-testid={`curation-preview-item-${idx}`}
                  className="rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#5F6A7B] tabular-nums">
                      #{idx + 1} · {QUESTION_TYPE_LABELS[item.tipe]}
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
                      label="Putar Audio"
                    />
                  </div>

                  <div className="mt-2 space-y-2">
                    <VisualMediaRenderer
                      visualType={item.visual_type}
                      visualContent={item.visual_content}
                      isOnline={isOnline}
                      size="sm"
                      alt={`Visual butir ${idx + 1}`}
                    />

                    <div className="rounded-lg border border-[#DFDCD4] bg-white p-2.5 text-xs font-semibold text-[#151B26]">
                      <MathTextRenderer text={item.pertanyaan} as="div" />
                    </div>

                    {item.tipe === 'pilihan_ganda' && (
                      <ul className="space-y-1">
                        {item.opsi.map((opt, oIdx) => {
                          const isKey = opt === item.kunci;
                          return (
                            <li
                              key={oIdx}
                              className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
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
                      <p className="text-[11px] font-bold text-[#0F766E]">
                        Kunci: {item.kunci}
                      </p>
                    )}

                    {item.pembahasan && (
                      <div className="rounded-lg bg-white px-2.5 py-1.5 text-[11px] text-[#5F6A7B]">
                        <strong className="text-[#151B26]">Pembahasan: </strong>
                        <MathTextRenderer text={item.pembahasan} />
                      </div>
                    )}

                    <details className="pt-0.5">
                      <summary className="cursor-pointer text-[11px] font-bold text-[#1B4FD8]">
                        Perbaiki teks butir #{idx + 1}
                      </summary>
                      <div className="mt-2 space-y-1.5">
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
                </article>
              ))}
              {draftItems.length === 0 && (
                <p className="py-6 text-center text-xs text-[#5F6A7B]">
                  Paket ini belum memiliki butir soal.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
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
                  Pengisi Suara / Qari
                </label>
                <input
                  type="text"
                  data-testid="curation-voice-label-input"
                  value={draftVoiceLabel}
                  onChange={(e) => setDraftVoiceLabel(e.target.value)}
                  placeholder="Contoh: Ust. Ahmad · Murattal Lambat"
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-semibold text-[#151B26] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#3D4756]">
                  Penyusun
                </label>
                <input
                  type="text"
                  value={draftAuthorLabel}
                  onChange={(e) => setDraftAuthorLabel(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-semibold text-[#151B26] focus:bg-white"
                />
              </div>

              <div className="space-y-3 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] p-3">
                <div>
                  <label
                    htmlFor="curation-audience-select"
                    className="block text-xs font-bold text-[#151B26]"
                  >
                    Akses Siswa &amp; Umum
                  </label>
                  <select
                    id="curation-audience-select"
                    data-testid="curation-audience-select"
                    value={draftAudienceScope}
                    onChange={(e) =>
                      setDraftAudienceScope(e.target.value as PackAudienceScope)
                    }
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-white px-2.5 text-xs font-bold text-[#151B26]"
                  >
                    <option value="teacher_only">Khusus Ruang Guru</option>
                    <option value="public_all">
                      Bisa Dimainkan Siswa &amp; Umum
                    </option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="curation-mintier-select"
                    className="block text-xs font-bold text-[#151B26]"
                  >
                    Minimal Lisensi Paket
                  </label>
                  <select
                    id="curation-mintier-select"
                    data-testid="curation-mintier-select"
                    value={draftMinTier}
                    onChange={(e) =>
                      setDraftMinTier(e.target.value as SubscriptionTier)
                    }
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-white px-2.5 text-xs font-bold text-[#151B26]"
                  >
                    {SUBSCRIPTION_TIERS.map((tier) => (
                      <option key={tier} value={tier}>
                        {TIER_LABELS[tier]}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[11px] text-[#5F6A7B]">
                    Jika terbuka untuk Siswa &amp; Umum, hanya akun dengan
                    lisensi sesuai (atau lebih tinggi) yang dapat memainkan
                    paket ini.
                  </p>
                </div>
              </div>

              <label className="flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#151B26]">
                <input
                  type="checkbox"
                  data-testid="curation-starter-free-checkbox"
                  checked={draftStarterFree}
                  onChange={(e) => setDraftStarterFree(e.target.checked)}
                  className="h-4 w-4 accent-[#1B4FD8]"
                />
                <span>Paket Gratis Resmi (Starter Free)</span>
              </label>
            </div>
          )}
        </div>
      ),
      footer: (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="curation-publish-official-btn"
              disabled={saving}
              onClick={() => void handleSaveCuration('official')}
              className="sdp-pressable inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#0F766E] px-2.5 text-xs font-extrabold text-white hover:bg-[#115E59] disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Terbitkan Resmi</span>
            </button>

            <button
              type="button"
              data-testid="curation-publish-community-btn"
              disabled={saving}
              onClick={() => void handleSaveCuration('community_curated')}
              className="sdp-pressable inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-[#1B4FD8] px-2.5 text-xs font-extrabold text-white hover:bg-[#163FB0] disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Terbitkan Guru</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="curation-retract-private-btn"
              disabled={saving}
              onClick={() => void handleSaveCuration('private')}
              className="sdp-pressable inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-[#DFDCD4] bg-white px-2.5 text-xs font-bold text-[#3D4756] hover:bg-[#EFECE6] disabled:opacity-50"
            >
              <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Tarik Kembali</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveCuration(selectedPack.visibility)}
              className="sdp-pressable inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-[#DFDCD4] bg-white px-2.5 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Simpan</span>
            </button>
          </div>
        </div>
      ),
    };
  }, [
    draftAudienceScope,
    draftAuthorLabel,
    draftItems,
    draftMinTier,
    draftPhase,
    draftStarterFree,
    draftSubject,
    draftTitle,
    draftVoiceLabel,
    handleSaveCuration,
    inspectorTab,
    isOnline,
    saving,
    selectedPack,
    updateItemField,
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
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
            notice.type === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => {
                setNotice(null);
                setBulkSummary(null);
              }}
              className="shrink-0 underline"
            >
              Tutup
            </button>
          </div>
          {bulkSummary && bulkSummary.failures.length > 0 && (
            <ul
              data-testid="curation-bulk-failure-list"
              className="mt-2 list-disc space-y-1 pl-4 text-[11px] font-medium"
            >
              {bulkSummary.failures.map((item) => (
                <li key={item.packId}>
                  <span className="font-bold">{item.title}:</span> {item.reason}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Compact Incoming & Official Free Packs Table */}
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
                placeholder="Cari judul, mapel, pengisi suara..."
                aria-label="Cari paket soal kurasi"
                className="min-h-[38px] w-full rounded-lg border border-[#DFDCD4] bg-white pl-8 pr-3 text-xs font-medium text-[#151B26]"
              />
            </div>

            <select
              aria-label="Filter fase paket kurasi"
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
              aria-label="Filter status terbit"
              value={visFilter}
              onChange={(e) =>
                setVisFilter(e.target.value as PackVisibility | 'ALL')
              }
              className="min-h-[38px] rounded-lg border border-[#DFDCD4] bg-white px-2.5 text-xs font-bold text-[#151B26]"
            >
              <option value="ALL">Semua Status</option>
              <option value="private">Antrean (Privat)</option>
              <option value="official">Resmi</option>
              <option value="community_curated">Kurasi Guru</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isRootAdmin && packs.length > 0 && (
              <button
                type="button"
                data-testid="curation-select-all-btn"
                disabled={loading || isBulkRunning}
                onClick={() => {
                  setPendingBulkAction(null);
                  setSelectedBatchIds((prev) =>
                    toggleSelectAllVisiblePacks(prev, packs),
                  );
                }}
                className="sdp-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#DFDCD4] bg-white px-3 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] disabled:opacity-50 whitespace-nowrap"
              >
                <span>
                  {allVisibleSelected
                    ? 'Batalkan Semua'
                    : `Pilih Semua (${packs.length})`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void loadPacks()}
              disabled={loading || isBulkRunning}
              className="sdp-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#DFDCD4] bg-white px-3 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Segarkan ({packs.length})</span>
            </button>
          </div>
        </div>

        {/* Root Admin Bulk Action Bar (only visible for root_admin when >= 1 pack selected or processing) */}
        {isRootAdmin && (selectedBatchIds.length > 0 || isBulkRunning) && (
          <div
            data-testid="curation-bulk-action-bar"
            className="space-y-2.5 border-b border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3"
          >
            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-start">
                <span
                  data-testid="curation-bulk-selected-count"
                  className="text-xs font-extrabold text-[#1E3A8A] tabular-nums"
                >
                  {selectedBatchIds.length} paket dipilih
                </span>
                {!isBulkRunning && (
                  <button
                    type="button"
                    data-testid="curation-bulk-clear-btn"
                    onClick={() => {
                      setSelectedBatchIds([]);
                      setPendingBulkAction(null);
                    }}
                    className="text-xs font-bold text-[#475569] underline hover:text-[#151B26]"
                  >
                    Batalkan Pilihan
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-center">
                <button
                  type="button"
                  data-testid="curation-bulk-official-btn"
                  disabled={isBulkRunning || selectedBatchIds.length === 0}
                  onClick={() => setPendingBulkAction('official')}
                  className="sdp-pressable inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 text-xs font-extrabold text-white hover:bg-[#115E59] disabled:opacity-50 whitespace-nowrap"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Terbitkan Resmi</span>
                </button>

                <button
                  type="button"
                  data-testid="curation-bulk-curated-btn"
                  disabled={isBulkRunning || selectedBatchIds.length === 0}
                  onClick={() => setPendingBulkAction('community_curated')}
                  className="sdp-pressable inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#1B4FD8] px-3.5 text-xs font-extrabold text-white hover:bg-[#163FB0] disabled:opacity-50 whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Terbitkan Kurasi</span>
                </button>

                <button
                  type="button"
                  data-testid="curation-bulk-private-btn"
                  disabled={isBulkRunning || selectedBatchIds.length === 0}
                  onClick={() => setPendingBulkAction('private')}
                  className="sdp-pressable inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs font-extrabold text-[#3D4756] hover:bg-[#F8FAFC] disabled:opacity-50 whitespace-nowrap"
                >
                  <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Tarik ke Pribadi</span>
                </button>
              </div>
            </div>

            {/* Inline Confirmation Strip (iframe-safe, zero window.confirm) */}
            {pendingBulkAction && !isBulkRunning && (
              <div
                data-testid="curation-bulk-confirm-strip"
                className="flex flex-col gap-2 rounded-xl border border-[#93C5FD] bg-white p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <p className="text-xs font-bold text-[#151B26]">
                  {getBatchVisibilityConfirmMessage(
                    pendingBulkAction,
                    selectedBatchIds.length,
                  )}
                </p>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="curation-bulk-confirm-btn"
                    onClick={() => void handleRunBulkVisibility(pendingBulkAction)}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-lg bg-[#151B26] px-3.5 text-xs font-extrabold text-white hover:bg-[#334155] sm:flex-initial"
                  >
                    Ya, {getBatchVisibilityActionLabel(pendingBulkAction)}
                  </button>
                  <button
                    type="button"
                    data-testid="curation-bulk-cancel-btn"
                    onClick={() => setPendingBulkAction(null)}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs font-bold text-[#475569] hover:text-[#151B26] sm:flex-initial"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}

            {/* Live Sequential Progress Indicator */}
            {bulkProgress && (
              <div
                role="status"
                data-testid="curation-bulk-progress"
                className="space-y-1.5 rounded-xl border border-[#93C5FD] bg-white p-3 text-xs font-bold text-[#1E3A8A]"
              >
                <div className="flex items-center justify-between gap-2 tabular-nums">
                  <span className="truncate">
                    Memproses: {bulkProgress.currentTitle}
                  </span>
                  <span className="shrink-0">
                    {bulkProgress.completed}/{bulkProgress.total} selesai
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#DBEAFE]">
                  <div
                    className="h-full rounded-full bg-[#1B4FD8] transition-all duration-150"
                    style={{
                      width: `${Math.round(
                        (bulkProgress.completed /
                          Math.max(1, bulkProgress.total)) *
                          100,
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead className="bg-[#F9F8F5]">
              <tr className="border-b border-[#EFECE6] text-[11px] text-[#5F6A7B]">
                {isRootAdmin && (
                  <th className="w-11 px-3 py-2.5 text-center">
                    <input
                      type="checkbox"
                      aria-label="Pilih semua paket yang ditampilkan"
                      data-testid="curation-select-all-checkbox"
                      checked={allVisibleSelected}
                      disabled={packs.length === 0 || isBulkRunning}
                      onChange={() => {
                        setPendingBulkAction(null);
                        setSelectedBatchIds((prev) =>
                          toggleSelectAllVisiblePacks(prev, packs),
                        );
                      }}
                      className="h-4 w-4 rounded accent-[#1B4FD8]"
                    />
                  </th>
                )}
                <th className="px-4 py-2.5 font-bold">Judul Paket &amp; Suara</th>
                <th className="px-3 py-2.5 font-bold">Fase / Mapel</th>
                <th className="px-3 py-2.5 text-right font-bold">Soal</th>
                <th className="px-3 py-2.5 font-bold">Status</th>
                <th className="px-4 py-2.5 text-right font-bold">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6] bg-white">
              {packs.map((pack) => {
                const active = selectedPackId === pack.id;
                const isChecked = selectedBatchIdSet.has(pack.id);
                return (
                  <tr
                    key={pack.id}
                    data-testid={`curation-pack-item-${pack.id}`}
                    onClick={() => {
                      setSelectedPackId(pack.id);
                      setInspectorTab('preview');
                      setOpenPulse((p) => p + 1);
                    }}
                    className={`cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#EEF3FF]/80'
                        : isChecked
                          ? 'bg-[#F5F9FF]'
                          : 'hover:bg-[#F9F8F5]'
                    }`}
                  >
                    {isRootAdmin && (
                      <td
                        className="w-11 px-2 py-2 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <label className="inline-flex min-h-[40px] min-w-[36px] cursor-pointer items-center justify-center">
                          <input
                            type="checkbox"
                            data-testid={`curation-pack-checkbox-${pack.id}`}
                            aria-label={`Pilih paket ${pack.title}`}
                            checked={isChecked}
                            disabled={isBulkRunning}
                            onChange={() => {
                              setPendingBulkAction(null);
                              setSelectedBatchIds((prev) =>
                                togglePackSelection(prev, pack.id),
                              );
                            }}
                            className="h-4 w-4 rounded accent-[#1B4FD8]"
                          />
                        </label>
                      </td>
                    )}
                    <td className="max-w-[300px] px-4 py-2.5">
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
                      <p>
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
                              ? 'Kurasi Guru'
                              : 'Antrean'}
                        </span>
                        {pack.isStarterFree && (
                          <span className="ml-1 text-[11px] text-[#5F6A7B]">
                            · Starter
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#5F6A7B]">
                        {pack.audienceScope === 'public_all'
                          ? `Siswa & Umum · ${TIER_SHORT_LABELS[pack.minTier]}`
                          : 'Khusus Guru'}
                      </p>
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
                    colSpan={isRootAdmin ? 6 : 5}
                    className="py-8 text-center font-semibold text-[#5F6A7B]"
                  >
                    Belum ada paket soal pada filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-[#EFECE6] bg-[#F9F8F5] px-4 py-2 text-[11px] font-medium text-[#5F6A7B]">
          <span className="tabular-nums">{packs.length} paket ditemukan</span>
          <span>Klik paket untuk pratinjau soal, audio, &amp; penerbitan</span>
        </div>
      </section>
    </div>
  );
};
