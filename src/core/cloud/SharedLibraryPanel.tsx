import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  CheckCircle2,
  CloudDownload,
  CopyPlus,
  Mic,
  MonitorPlay,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import {
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  type EducationPhase,
  type QuestionPackRecord,
  type QuestionType,
} from '../storage/schema';
import {
  copySharedLibraryEntryToMyBankSoal,
  downloadSharedLibraryPackForOffline,
  fetchSharedLibraryCatalog,
  type SharedLibraryCatalogEntry,
} from './sharedLibraryService';

interface SharedLibraryPanelProps {
  isOnline: boolean;
  localPacks: QuestionPackRecord[];
  teacherAuthorLabel?: string;
  onPacksMutated: () => Promise<void>;
  onCopiedToBankSoal: (copiedPack: QuestionPackRecord) => void;
  onEnterTeachingMode: (packId: string) => void;
}

const PHASE_FILTERS: Array<EducationPhase | 'ALL'> = [
  'ALL',
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
];

export const SharedLibraryPanel: React.FC<SharedLibraryPanelProps> = ({
  isOnline,
  localPacks,
  teacherAuthorLabel,
  onPacksMutated,
  onCopiedToBankSoal,
  onEnterTeachingMode,
}) => {
  const [catalog, setCatalog] = useState<SharedLibraryCatalogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [offlineNotice, setOfflineNotice] = useState<string | null>(null);
  const [catalogSource, setCatalogSource] = useState<
    'supabase_live' | 'offline_cache' | 'preview_catalog'
  >('preview_catalog');

  const [phaseFilter, setPhaseFilter] = useState<EducationPhase | 'ALL'>('ALL');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<QuestionType | 'ALL'>('ALL');
  const [busyPackId, setBusyPackId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'info' | 'error';
    text: string;
  } | null>(null);

  const cachedLibraryMap = useMemo(() => {
    const map = new Map<string, QuestionPackRecord>();
    for (const pack of localPacks) {
      if (pack.source === 'library_cached') {
        map.set(pack.id, pack);
      }
    }
    return map;
  }, [localPacks]);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    const res = await fetchSharedLibraryCatalog({isOnline});
    setCatalog(res.entries);
    setCatalogSource(res.source);
    setOfflineNotice(res.offlineNotice);
    setLoading(false);
  }, [isOnline]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  // Merge offline cached packs with online catalog so downloaded packs are ALWAYS visible offline!
  const displayedEntries = useMemo(() => {
    const byId = new Map<
      string,
      {
        id: string;
        title: string;
        level: QuestionPackRecord['level'];
        phase: EducationPhase;
        kelas: string;
        subject: string;
        visibility: 'official' | 'community_curated';
        authorLabel: string;
        voiceLabel: string;
        supportedTypes: QuestionType[];
        itemCount: number;
        isDownloaded: boolean;
        catalogEntry?: SharedLibraryCatalogEntry;
      }
    >();

    // First include all already-downloaded library packs from IndexedDB (always playable offline)
    for (const cached of cachedLibraryMap.values()) {
      byId.set(cached.id, {
        id: cached.id,
        title: cached.title,
        level: cached.level,
        phase: cached.phase,
        kelas: cached.kelas ?? '',
        subject: cached.subject,
        visibility:
          cached.visibility === 'official' ? 'official' : 'community_curated',
        authorLabel: cached.authorLabel || 'Tim SapaDidik',
        voiceLabel: cached.voiceLabel || 'Audio Bawaan / TTS',
        supportedTypes: cached.supportedTypes,
        itemCount: cached.itemCount,
        isDownloaded: true,
      });
    }

    // When online, overlay full online catalog entries
    if (isOnline) {
      for (const entry of catalog) {
        byId.set(entry.id, {
          id: entry.id,
          title: entry.title,
          level: entry.level,
          phase: entry.phase,
          kelas: entry.kelas,
          subject: entry.subject,
          visibility: entry.visibility,
          authorLabel: entry.authorLabel,
          voiceLabel: entry.voiceLabel,
          supportedTypes: entry.supportedTypes,
          itemCount: entry.itemCount,
          isDownloaded: cachedLibraryMap.has(entry.id),
          catalogEntry: entry,
        });
      }
    }

    return Array.from(byId.values());
  }, [cachedLibraryMap, catalog, isOnline]);

  const uniqueSubjects = useMemo(() => {
    const set = new Set<string>();
    for (const item of displayedEntries) {
      if (item.subject.trim()) set.add(item.subject.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [displayedEntries]);

  const filteredEntries = useMemo(() => {
    return displayedEntries.filter((entry) => {
      if (phaseFilter !== 'ALL' && entry.phase !== phaseFilter) return false;
      if (subjectFilter !== 'ALL' && entry.subject.trim() !== subjectFilter) {
        return false;
      }
      if (
        typeFilter !== 'ALL' &&
        !entry.supportedTypes.includes(typeFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [displayedEntries, phaseFilter, subjectFilter, typeFilter]);

  const handleDownloadOffline = async (entry: SharedLibraryCatalogEntry) => {
    setBusyPackId(entry.id);
    setFeedback(null);
    try {
      const res = await downloadSharedLibraryPackForOffline(entry);
      await onPacksMutated();
      setFeedback({
        type: 'info',
        text: `Paket "${res.pack.title}" (${entry.voiceLabel}) berhasil diunduh ke perangkat${res.audioDownloaded > 0 ? ` beserta ${res.audioDownloaded} audio` : ''} dan siap dimainkan 100% offline di IFP.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal mengunduh paket dari Perpustakaan Bersama.',
      });
    } finally {
      setBusyPackId(null);
    }
  };

  const handleCopyToMyBank = async (
    packId: string,
    catalogEntry?: SharedLibraryCatalogEntry,
  ) => {
    setBusyPackId(packId);
    setFeedback(null);
    try {
      const copied = await copySharedLibraryEntryToMyBankSoal({
        entry: catalogEntry,
        cachedPackId: cachedLibraryMap.has(packId) ? packId : undefined,
        teacherAuthorLabel,
      });
      await onPacksMutated();
      onCopiedToBankSoal(copied);
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal menyalin paket ke Bank Soal Saya.',
      });
    } finally {
      setBusyPackId(null);
    }
  };

  return (
    <div className="space-y-4" data-testid="shared-library-panel">
      {/* Offline / Source Guidance Banner */}
      {!isOnline ? (
        <div
          role="status"
          data-testid="shared-library-offline-banner"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3.5 text-xs font-semibold text-[#92400E]"
        >
          <div className="flex items-start gap-2.5">
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              {offlineNotice ??
                'Katalog online Perpustakaan Bersama membutuhkan koneksi internet. Paket yang sudah diunduh di bawah ini tetap dapat dibuka dan dimainkan 100% offline.'}
            </p>
          </div>
          <span className="font-bold tabular-nums">
            {cachedLibraryMap.size} paket terunduh
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CBD5E1] bg-white px-4 py-3 text-xs text-[#334155]">
          <div className="flex items-center gap-2">
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-[#1D4ED8]"
              aria-hidden="true"
            />
            <span>
              {catalogSource === 'supabase_live'
                ? 'Menampilkan katalog resmi & kurasi komunitas langsung dari server Perpustakaan Bersama.'
                : 'Menampilkan katalog kurasi Perpustakaan Bersama (pilih versi pengisi suara/Qari sesuai kebutuhan kelas, unduh offline, atau salin ke Bank Soal Anda).'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void loadCatalog()}
            disabled={loading}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs font-bold text-[#0B1324] hover:bg-[#E2E8F0] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Segarkan Katalog</span>
          </button>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          data-testid="shared-library-feedback"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-bold ${
            feedback.type === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="shrink-0 underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Filter Bar: Fase + Mapel + Tipe Soal */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#CBD5E1] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          aria-label="Filter fase Perpustakaan Bersama"
          className="flex flex-wrap items-center gap-1 rounded-xl bg-[#E8EEF5] p-1"
        >
          {PHASE_FILTERS.map((phase) => {
            const active = phaseFilter === phase;
            return (
              <button
                key={phase}
                type="button"
                onClick={() => setPhaseFilter(phase)}
                className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#0B1324] shadow-xs'
                    : 'text-[#475569] hover:text-[#0B1324]'
                }`}
              >
                {phase === 'ALL' ? 'Semua' : `Fase ${phase}`}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter mapel Perpustakaan Bersama"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs font-bold text-[#0B1324]"
          >
            <option value="ALL">Semua Mapel</option>
            {uniqueSubjects.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter tipe soal Perpustakaan Bersama"
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as QuestionType | 'ALL')
            }
            className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs font-bold text-[#0B1324]"
          >
            <option value="ALL">Semua 6 Tipe Soal</option>
            {QUESTION_TYPES.map((type) => (
              <option key={type} value={type}>
                {QUESTION_TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Catalog Grid */}
      {loading ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-8 text-center text-sm font-semibold text-[#475569]">
          Memuat katalog Perpustakaan Bersama...
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-8 text-center">
          <p className="text-base font-bold text-[#0B1324]">
            {!isOnline
              ? 'Belum ada paket Perpustakaan Bersama yang diunduh di perangkat ini.'
              : 'Tidak ada paket di Perpustakaan Bersama yang cocok dengan filter ini.'}
          </p>
          <p className="mt-1 text-sm text-[#475569]">
            {!isOnline
              ? 'Hubungkan ke internet untuk menjelajah dan mengunduh paket resmi atau kurasi guru ke penyimpanan offline.'
              : 'Coba reset filter Fase, Mapel, atau Tipe Soal untuk melihat seluruh katalog.'}
          </p>
          {isOnline && (
            <button
              type="button"
              onClick={() => {
                setPhaseFilter('ALL');
                setSubjectFilter('ALL');
                setTypeFilter('ALL');
              }}
              className="mt-4 min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-bold text-[#0B1324]"
            >
              Reset Filter
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredEntries.map((entry) => {
            const isOfficial = entry.visibility === 'official';
            const busy = busyPackId === entry.id;

            return (
              <article
                key={entry.id}
                data-testid={`library-card-${entry.id}`}
                className="flex flex-col justify-between rounded-2xl border border-[#CBD5E1] bg-white p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                    <span className="text-[#475569]">
                      {entry.level} · Fase {entry.phase}
                      {entry.kelas ? ` (Kls ${entry.kelas})` : ''} ·{' '}
                      {entry.subject}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        isOfficial ? 'text-[#1D4ED8]' : 'text-[#047857]'
                      }`}
                    >
                      {isOfficial ? (
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {isOfficial ? 'Resmi SapaDidik' : 'Kurasi Komunitas'}
                      </span>
                    </span>
                  </div>

                  <h3 className="mt-2 text-base font-extrabold text-[#0B1324]">
                    {entry.title}
                  </h3>

                  {/* Clear Author & Voice/Qari Attribution */}
                  <div className="mt-3 space-y-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs">
                    <p className="font-semibold text-[#334155]">
                      Penyusun:{' '}
                      <span className="font-bold text-[#0B1324]">
                        {entry.authorLabel}
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5 font-semibold text-[#1D4ED8]">
                      <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Pengisi Suara: {entry.voiceLabel}</span>
                    </p>
                  </div>

                  <p className="mt-2.5 text-xs text-[#475569]">
                    {entry.itemCount} butir · Tipe:{' '}
                    {entry.supportedTypes
                      .map((t) => QUESTION_TYPE_LABELS[t])
                      .join(' / ')}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E2E8F0] pt-4">
                  {entry.isDownloaded ? (
                    <button
                      type="button"
                      data-testid={`library-open-ifp-${entry.id}`}
                      onClick={() => onEnterTeachingMode(entry.id)}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#047857] px-3 text-xs font-bold text-white hover:bg-[#065F46]"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Tersimpan Offline · Buka IFP</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid={`library-download-${entry.id}`}
                      disabled={busy || !isOnline || !entry.catalogEntry}
                      onClick={() =>
                        entry.catalogEntry &&
                        void handleDownloadOffline(entry.catalogEntry)
                      }
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1D4ED8] px-3 text-xs font-bold text-white hover:bg-[#1E40AF] disabled:opacity-60"
                    >
                      <CloudDownload
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {busy ? 'Mengunduh...' : 'Unduh untuk Main Offline'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid={`library-copy-${entry.id}`}
                    disabled={busy}
                    onClick={() =>
                      void handleCopyToMyBank(entry.id, entry.catalogEntry)
                    }
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#0B1324] hover:bg-[#F1F5F9] disabled:opacity-60"
                  >
                    <CopyPlus
                      className="h-4 w-4 shrink-0 text-[#1D4ED8]"
                      aria-hidden="true"
                    />
                    <span>Salin ke Bank Soal Saya</span>
                  </button>

                  {entry.isDownloaded && (
                    <button
                      type="button"
                      onClick={() => onEnterTeachingMode(entry.id)}
                      aria-label={`Mainkan ${entry.title} di Layar Mengajar`}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs font-bold text-[#1D4ED8] hover:bg-[#EFF6FF]"
                    >
                      <MonitorPlay className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
