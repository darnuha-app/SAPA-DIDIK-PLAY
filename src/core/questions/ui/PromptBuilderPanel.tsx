import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudOff,
  Copy,
  CopyPlus,
  FileText,
  FolderOpen,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  type QuestionType,
} from '../../storage/schema';
import {
  buildEditablePedagogyBlock,
  buildFullAiPrompt,
  buildLockedSystemContract,
  clampReferenceNotes,
  CUSTOM_OPTION_VALUE,
  DEFAULT_PROMPT_CONFIG,
  getActiveQuestionTypes,
  getPromptConfigWarnings,
  JENJANG_FASE_PRESETS,
  JUMLAH_SOAL_PRESETS,
  KESULITAN_PRESETS,
  MAPEL_PRESETS,
  MAX_REFERENCE_CHARS,
  normalizePromptBuilderConfig,
  PG_KOMPLEKS_PRESET_LABEL,
  PG_KOMPLEKS_PRESET_VALUE,
  PROMPT_CONTRACT_VERSION,
  RUJUKAN_PRESETS,
  TOPIK_PRESETS,
  type PromptBuilderConfig,
} from '../promptBuilder';
import {
  deriveTemplateSyncBadge,
  getVisiblePromptTemplates,
  type PromptTemplateRecord,
} from '../promptTemplateLogic';
import {
  clearPromptBuilderDraft,
  loadPromptBuilderDraft,
  savePromptBuilderDraft,
} from '../../../shell/navigationState';
import {
  deletePromptTemplateLocally,
  duplicatePromptTemplateLocally,
  loadLocalPromptTemplates,
  loadPromptTemplateSyncQueue,
  savePromptTemplateLocally,
  syncPromptTemplatesWithCloud,
} from '../promptTemplateSyncService';

interface PromptBuilderPanelProps {
  onProceedToImport: () => void;
  customBlockBTemplate?: string;
  isOnline?: boolean;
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
  isOnline = true,
}) => {
  const [initialDraft] = useState(() => loadPromptBuilderDraft());
  const [config, setConfig] = useState<PromptBuilderConfig>(
    () =>
      initialDraft?.config ??
      normalizePromptBuilderConfig(DEFAULT_PROMPT_CONFIG),
  );
  const [customBlockA, setCustomBlockA] = useState<string | null>(
    () => initialDraft?.customBlockA ?? null,
  );
  const [showAdvancedBlockA, setShowAdvancedBlockA] = useState(false);
  const [showLockedBlockB, setShowLockedBlockB] = useState(false);

  // Copy feedback
  const [copiedState, setCopiedState] = useState<'idle' | 'copied' | 'error'>(
    'idle',
  );
  const [copiedTemplateId, setCopiedTemplateId] = useState<string | null>(null);

  // Multi-Template Manager & Sync state
  const [allTemplates, setAllTemplates] = useState<PromptTemplateRecord[]>([]);
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(
    () => initialDraft?.activeTemplateId ?? null,
  );
  const [templateName, setTemplateName] = useState(
    () => initialDraft?.templateName ?? '',
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    savePromptBuilderDraft({
      config,
      customBlockA,
      templateName,
      activeTemplateId,
    });
  }, [config, customBlockA, templateName, activeTemplateId]);
  const [templateNotice, setTemplateNotice] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);

  const visibleTemplates = useMemo(
    () => getVisiblePromptTemplates(allTemplates),
    [allTemplates],
  );

  const hasAdminBlockBOverride = Boolean((customBlockBTemplate ?? '').trim());

  const runCloudSync = useCallback(
    async (silent = true) => {
      setIsSyncing(true);
      const res = await syncPromptTemplatesWithCloud(isOnline);
      setIsSyncing(false);
      setIsAuthenticated(res.isAuthenticated);
      setAllTemplates(res.templates);
      setPendingSyncCount(res.pendingCount);
      setLastSyncError(res.friendlyError);

      if (!silent && res.isAuthenticated) {
        if (res.friendlyError) {
          setTemplateNotice({type: 'info', text: res.friendlyError});
        } else {
          setTemplateNotice({
            type: 'success',
            text: `Sinkronisasi selesai (${res.pushed} diunggah, ${res.pulled} ditarik).`,
          });
        }
      }
    },
    [isOnline],
  );

  // Initial load from IndexedDB + automatic cloud sync when online & logged in
  useEffect(() => {
    let active = true;
    (async () => {
      const [localList, queue] = await Promise.all([
        loadLocalPromptTemplates(),
        loadPromptTemplateSyncQueue(),
      ]);
      if (!active) return;
      setAllTemplates(localList);
      setPendingSyncCount(queue.length);

      const syncRes = await syncPromptTemplatesWithCloud(isOnline);
      if (!active) return;
      setIsAuthenticated(syncRes.isAuthenticated);
      setAllTemplates(syncRes.templates);
      setPendingSyncCount(syncRes.pendingCount);
      setLastSyncError(syncRes.friendlyError);
    })();
    return () => {
      active = false;
    };
  }, [isOnline]);

  const generatedBlockA = useMemo(
    () => buildEditablePedagogyBlock(config),
    [config],
  );
  const effectiveBlockA = customBlockA ?? generatedBlockA;
  const lockedBlockB = useMemo(
    () => buildLockedSystemContract(config, customBlockBTemplate),
    [config, customBlockBTemplate],
  );
  const fullLivePrompt = useMemo(
    () =>
      buildFullAiPrompt(
        config,
        customBlockA ?? undefined,
        customBlockBTemplate,
      ),
    [config, customBlockA, customBlockBTemplate],
  );
  const configWarnings = useMemo(
    () => getPromptConfigWarnings(config),
    [config],
  );
  const activeTypes = useMemo(() => getActiveQuestionTypes(config), [config]);

  const syncBadge = useMemo(
    () =>
      deriveTemplateSyncBadge({
        isOnline,
        isAuthenticated,
        isSyncing,
        pendingCount: pendingSyncCount,
        lastError: lastSyncError,
      }),
    [isOnline, isAuthenticated, isSyncing, pendingSyncCount, lastSyncError],
  );

  const patchConfig = (patch: Partial<PromptBuilderConfig>) => {
    setConfig((prev) => ({...prev, ...patch}));
    setCustomBlockA(null);
  };

  // 1. Jenjang / Fase / Kelas dropdown handler
  const handleJenjangSelect = (value: string) => {
    if (value === CUSTOM_OPTION_VALUE) {
      patchConfig({jenjangFasePreset: CUSTOM_OPTION_VALUE});
      return;
    }
    const preset = JENJANG_FASE_PRESETS.find((item) => item.id === value);
    if (!preset) return;
    patchConfig({
      jenjangFasePreset: preset.id,
      jenjang: preset.jenjang,
      fase: preset.fase,
      kelas: preset.kelas,
    });
  };

  // 2. Mata Pelajaran dropdown handler
  const handleMapelSelect = (value: string) => {
    if (value === CUSTOM_OPTION_VALUE) {
      patchConfig({mapelPreset: CUSTOM_OPTION_VALUE});
      return;
    }
    patchConfig({mapelPreset: value, mapel: value});
  };

  // 3. Topik / Materi dropdown handler
  const handleTopikSelect = (value: string) => {
    if (value === CUSTOM_OPTION_VALUE) {
      patchConfig({topikPreset: CUSTOM_OPTION_VALUE});
      return;
    }
    patchConfig({topikPreset: value, topik: value});
  };

  // 4. Tipe Soal dropdown & multi-type safe toggle
  const handleTipeSelect = (value: string) => {
    if (value === CUSTOM_OPTION_VALUE) {
      const currentSelected =
        config.customSelectedTypes && config.customSelectedTypes.length > 0
          ? config.customSelectedTypes
          : [config.tipeSoal];
      patchConfig({
        tipeSoalPreset: CUSTOM_OPTION_VALUE,
        customSelectedTypes: currentSelected,
      });
      return;
    }
    if (value === PG_KOMPLEKS_PRESET_VALUE) {
      patchConfig({
        tipeSoalPreset: PG_KOMPLEKS_PRESET_VALUE,
        tipeSoal: 'pilihan_ganda',
      });
      return;
    }
    const typed = value as QuestionType;
    patchConfig({
      tipeSoalPreset: typed,
      tipeSoal: typed,
    });
  };

  const toggleCustomOfficialType = (type: QuestionType) => {
    const current = config.customSelectedTypes ?? [config.tipeSoal];
    const exists = current.includes(type);
    if (exists && current.length <= 1) {
      return; // Guardrail: at least 1 official type must stay selected
    }
    const next = exists
      ? current.filter((item) => item !== type)
      : [...current, type];
    patchConfig({
      customSelectedTypes: next,
      tipeSoal: next[0],
    });
  };

  // 5. Jumlah Item Soal dropdown handler
  const handleJumlahSelect = (value: string) => {
    if (value === CUSTOM_OPTION_VALUE) {
      patchConfig({jumlahSoalPreset: CUSTOM_OPTION_VALUE});
      return;
    }
    const preset = JUMLAH_SOAL_PRESETS.find((item) => item.id === value);
    if (!preset) return;
    patchConfig({
      jumlahSoalPreset: preset.id,
      jumlahSoal: preset.count,
    });
  };

  // 6. Tingkat Kesulitan dropdown handler
  const handleKesulitanSelect = (value: string) => {
    if (value === CUSTOM_OPTION_VALUE) {
      patchConfig({kesulitanPreset: CUSTOM_OPTION_VALUE});
      return;
    }
    const preset = KESULITAN_PRESETS.find((item) => item.id === value);
    if (!preset) return;
    patchConfig({
      kesulitanPreset: preset.id,
      levelKognitif: preset.cognitiveFallback,
    });
  };

  // 7. Rujukan Materi / CP / Regulasi / URL dropdown handler
  const handleRujukanSelect = (value: string) => {
    patchConfig({rujukanPreset: value});
  };

  // Multi-Template CRUD Handlers
  const handleSaveTemplate = async (saveAsNew = false) => {
    setTemplateNotice(null);
    const defaultSuggestedName = `${
      config.mapelPreset === CUSTOM_OPTION_VALUE
        ? (config.customMapel ?? '').trim() || config.mapel
        : config.mapel
    } · Fase ${config.fase}`;
    const nameToSave = templateName.trim() || defaultSuggestedName;

    const localRes = await savePromptTemplateLocally({
      id: saveAsNew ? undefined : (activeTemplateId ?? undefined),
      name: nameToSave,
      config,
      customBlockA,
      contractVersion: PROMPT_CONTRACT_VERSION,
    });

    if (!localRes.ok || !localRes.saved) {
      setTemplateNotice({
        type: 'error',
        text: localRes.error ?? 'Gagal menyimpan template.',
      });
      return;
    }

    setAllTemplates(localRes.templates);
    setPendingSyncCount(localRes.pendingCount);
    setActiveTemplateId(localRes.saved.id);
    setTemplateName(localRes.saved.name);
    setTemplateNotice({
      type: 'success',
      text: saveAsNew
        ? `Template baru "${localRes.saved.name}" tersimpan.`
        : `Template "${localRes.saved.name}" diperbarui.`,
    });

    if (isOnline) {
      void runCloudSync(true);
    }
  };

  const handleLoadTemplate = (template: PromptTemplateRecord) => {
    setConfig(normalizePromptBuilderConfig(template.config));
    setCustomBlockA(template.customBlockA);
    setActiveTemplateId(template.id);
    setTemplateName(template.name);
    setConfirmDeleteId(null);
    setTemplateNotice({
      type: 'info',
      text: `Template "${template.name}" dimuat ke form. Ubah seperlunya lalu klik Simpan atau Salin Prompt.`,
    });
  };

  const handleCopySavedTemplate = async (template: PromptTemplateRecord) => {
    const prompt = buildFullAiPrompt(
      template.config,
      template.customBlockA ?? undefined,
      customBlockBTemplate,
    );
    const ok = await copyTextSafe(prompt);
    if (ok) {
      setCopiedTemplateId(template.id);
      window.setTimeout(() => setCopiedTemplateId(null), 2600);
    }
  };

  const handleDuplicateTemplate = async (templateId: string) => {
    setTemplateNotice(null);
    const res = await duplicatePromptTemplateLocally(templateId);
    if (!res.ok || !res.duplicated) {
      setTemplateNotice({
        type: 'error',
        text: res.error ?? 'Gagal menduplikasi template.',
      });
      return;
    }
    setAllTemplates(res.templates);
    setPendingSyncCount(res.pendingCount);
    setTemplateNotice({
      type: 'success',
      text: `Duplikat "${res.duplicated.name}" berhasil dibuat.`,
    });
    if (isOnline) {
      void runCloudSync(true);
    }
  };

  const handleConfirmDeleteTemplate = async (templateId: string) => {
    setTemplateNotice(null);
    const res = await deletePromptTemplateLocally(templateId);
    setAllTemplates(res.templates);
    setPendingSyncCount(res.pendingCount);
    setConfirmDeleteId(null);
    if (activeTemplateId === templateId) {
      setActiveTemplateId(null);
      setTemplateName('');
    }
    setTemplateNotice({
      type: 'info',
      text: 'Template dihapus dan diselaraskan lintas perangkat.',
    });
    if (isOnline) {
      void runCloudSync(true);
    }
  };

  const handleResetForm = () => {
    clearPromptBuilderDraft();
    setConfig(normalizePromptBuilderConfig(DEFAULT_PROMPT_CONFIG));
    setCustomBlockA(null);
    setActiveTemplateId(null);
    setTemplateName('');
    setTemplateNotice({
      type: 'info',
      text: 'Form dikembalikan ke setelan awal.',
    });
  };

  const handleCopyFullPrompt = async () => {
    const ok = await copyTextSafe(fullLivePrompt);
    setCopiedState(ok ? 'copied' : 'error');
    window.setTimeout(() => setCopiedState('idle'), 3200);
  };

  const referenceCharsCount = (config.referenceNotes ?? '').length;

  return (
    <div className="space-y-5" data-testid="prompt-builder-panel">
      {/* Top Status & Version Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFDCD4] bg-white px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            data-testid="pb-contract-version-badge"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C7D7FE] bg-[#EEF3FF] px-2.5 py-1 text-xs font-extrabold text-[#1B4FD8]"
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Kontrak Soal {PROMPT_CONTRACT_VERSION}
              {hasAdminBlockBOverride ? ' · Override Admin' : ''}
            </span>
          </span>
          <span className="text-xs font-medium text-[#5F6A7B]">
            Kompatibel 100% dengan 6 tipe soal &amp; Auto-Sanitizer SapaDidik
            Play
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            data-testid="pb-sync-status-badge"
            title={syncBadge.detail}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${
              syncBadge.phase === 'synced'
                ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                : syncBadge.phase === 'syncing'
                  ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]'
                  : syncBadge.phase === 'waiting_signal'
                    ? 'border-[#FDE68A] bg-[#FEFCE8] text-[#92400E]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]'
            }`}
          >
            {syncBadge.phase === 'synced' || syncBadge.phase === 'syncing' ? (
              <Cloud className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <CloudOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{syncBadge.label}</span>
          </span>

          {isAuthenticated && isOnline && (
            <button
              type="button"
              data-testid="pb-manual-sync-btn"
              disabled={isSyncing}
              onClick={() => void runCloudSync(false)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Sinkronkan</span>
            </button>
          )}
        </div>
      </div>

      {/* Multi-Template Prompt Manager */}
      <section className="rounded-2xl border border-[#DFDCD4] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFECE6] pb-3.5">
          <div className="flex items-start gap-2.5">
            <Bookmark
              className="mt-0.5 h-4 w-4 shrink-0 text-[#1B4FD8]"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h3 className="font-display text-sm font-extrabold text-[#151B26]">
                Template Prompt Tersimpan ({visibleTemplates.length})
              </h3>
              <p className="text-xs text-[#5F6A7B]">
                Simpan banyak template (misal: &ldquo;MTK Pecahan Kls 4&rdquo;,
                &ldquo;PAI Tajwid Fase A&rdquo;) untuk dipakai ulang di HP maupun
                Laptop.
              </p>
            </div>
          </div>
          {activeTemplateId && (
            <button
              type="button"
              onClick={handleResetForm}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#3D4756] hover:bg-[#EFECE6]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Template Baru / Reset</span>
            </button>
          )}
        </div>

        {/* Save Bar */}
        <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <input
            type="text"
            data-testid="pb-template-name-input"
            value={templateName}
            onChange={(e) => setTemplateName(e.target.value)}
            maxLength={160}
            placeholder="Nama template, misal: MTK Pecahan Kls 4 atau PAI Tajwid Fase A"
            className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-sm font-semibold text-[#0B1324] focus:bg-white"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="pb-save-template-btn"
              onClick={() => void handleSaveTemplate(false)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#1B4FD8] px-4 text-xs font-extrabold text-white hover:bg-[#163FB0] whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {activeTemplateId ? 'Perbarui Template' : 'Simpan Template'}
              </span>
            </button>

            {activeTemplateId && (
              <button
                type="button"
                data-testid="pb-save-as-new-btn"
                onClick={() => void handleSaveTemplate(true)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs font-bold text-[#151B26] hover:bg-[#F8FAFC] whitespace-nowrap"
              >
                <CopyPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Simpan Baru</span>
              </button>
            )}
          </div>
        </div>

        {templateNotice && (
          <div
            role="status"
            data-testid="pb-template-notice"
            className={`mt-3 rounded-xl border px-3 py-2 text-xs font-bold ${
              templateNotice.type === 'error'
                ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                : templateNotice.type === 'success'
                  ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                  : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF]'
            }`}
          >
            {templateNotice.text}
          </div>
        )}

        {/* Saved Templates List */}
        {visibleTemplates.length > 0 ? (
          <ul
            data-testid="pb-saved-templates-list"
            className="mt-3.5 divide-y divide-[#EFECE6] rounded-xl border border-[#DFDCD4] bg-[#F9F8F5]"
          >
            {visibleTemplates.map((tpl) => {
              const isSelected = tpl.id === activeTemplateId;
              const isDeleting = confirmDeleteId === tpl.id;
              const tplTypes = getActiveQuestionTypes(tpl.config);
              const tplJenjang =
                tpl.config.jenjangFasePreset === CUSTOM_OPTION_VALUE &&
                (tpl.config.customJenjangFase ?? '').trim()
                  ? (tpl.config.customJenjangFase ?? '').trim()
                  : `${tpl.config.jenjang} Fase ${tpl.config.fase}`;
              const tplMapel =
                tpl.config.mapelPreset === CUSTOM_OPTION_VALUE
                  ? (tpl.config.customMapel ?? '').trim() || tpl.config.mapel
                  : tpl.config.mapel;
              return (
                <li
                  key={tpl.id}
                  data-testid={`pb-saved-template-item-${tpl.id}`}
                  className={`flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:justify-between ${
                    isSelected ? 'bg-[#EEF3FF]/70' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-extrabold text-[#151B26]">
                        {tpl.name}
                      </span>
                      <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#475569] border border-[#E2E8F0]">
                        {tpl.contractVersion}
                      </span>
                      {isSelected && (
                        <span className="text-[11px] font-extrabold text-[#1B4FD8]">
                          · Sedang Diedit
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#5F6A7B]">
                      {tplJenjang} · {tplMapel} ·{' '}
                      {tpl.config.tipeSoalPreset === PG_KOMPLEKS_PRESET_VALUE
                        ? PG_KOMPLEKS_PRESET_LABEL
                        : tplTypes
                            .map((t) => QUESTION_TYPE_LABELS[t])
                            .join(' + ')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid={`pb-template-load-${tpl.id}`}
                      onClick={() => handleLoadTemplate(tpl)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-bold text-[#151B26] hover:bg-[#F1F5F9]"
                    >
                      <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Muat</span>
                    </button>

                    <button
                      type="button"
                      data-testid={`pb-template-copy-${tpl.id}`}
                      onClick={() => void handleCopySavedTemplate(tpl)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#C7D7FE] bg-[#EEF3FF] px-2.5 text-xs font-bold text-[#1B4FD8] hover:bg-[#1B4FD8] hover:text-white"
                    >
                      {copiedTemplateId === tpl.id ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      data-testid={`pb-template-dup-${tpl.id}`}
                      onClick={() => void handleDuplicateTemplate(tpl.id)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-bold text-[#475569] hover:bg-[#F1F5F9]"
                      title="Duplikat template"
                    >
                      <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Duplikat</span>
                    </button>

                    {isDeleting ? (
                      <div className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2 py-1">
                        <button
                          type="button"
                          data-testid={`pb-template-confirm-del-${tpl.id}`}
                          onClick={() =>
                            void handleConfirmDeleteTemplate(tpl.id)
                          }
                          className="rounded bg-[#DC2626] px-2 py-1 text-[11px] font-bold text-white hover:bg-[#B91C1C]"
                        >
                          Ya, Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-1.5 py-1 text-[11px] font-bold text-[#475569]"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-testid={`pb-template-del-${tpl.id}`}
                        onClick={() => setConfirmDeleteId(tpl.id)}
                        className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-[#FECACA] bg-white px-2.5 text-xs font-bold text-[#B91C1C] hover:bg-[#FEF2F2]"
                        aria-label={`Hapus template ${tpl.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 text-xs text-[#64748B]">
            Belum ada template tersimpan. Atur form di bawah lalu beri nama dan
            klik <strong>Simpan Template</strong>.
          </p>
        )}
      </section>

      {/* Blok A: 7 Complete Dropdowns + Mandatory Kustom (Isi Mandiri)... */}
      <section className="rounded-2xl border border-[#DFDCD4] bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFECE6] pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#1B4FD8]">
              Blok A · Spesifikasi Materi Guru (7 Baris Dropdown + Opsi Kustom)
            </p>
            <h3 className="mt-1 font-display text-lg font-extrabold text-[#151B26]">
              Susun Instruksi Pedagogis &amp; Rujukan Materi
            </h3>
            <p className="mt-1 text-sm text-[#475569]">
              Pilih cepat dari daftar atau pilih{' '}
              <strong>Kustom (Isi Mandiri)...</strong> di bagian bawah setiap
              dropdown untuk menulis kebutuhan khusus kelas Anda.
            </p>
          </div>
          {customBlockA !== null && (
            <button
              type="button"
              onClick={() => setCustomBlockA(null)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs font-bold text-[#334155] hover:bg-[#F1F5F9]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sinkronkan Ulang dari Form</span>
            </button>
          )}
        </div>

        {/* Non-blocking friendly warnings when a custom option is still blank */}
        {configWarnings.length > 0 && (
          <div
            role="status"
            data-testid="pb-config-warnings"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FEFCE8] px-3.5 py-2.5 text-xs text-[#92400E]"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <ul className="space-y-0.5">
              {configWarnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* 1. Jenjang / Fase / Kelas */}
          <div>
            <label
              htmlFor="pb-jenjang-fase"
              className="block text-xs font-bold text-[#334155]"
            >
              1. Jenjang / Fase / Kelas
            </label>
            <select
              id="pb-jenjang-fase"
              data-testid="pb-jenjang-select"
              value={config.jenjangFasePreset ?? 'sd_a'}
              onChange={(e) => handleJenjangSelect(e.target.value)}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324]"
            >
              {JENJANG_FASE_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
              <option value={CUSTOM_OPTION_VALUE}>
                Kustom (Isi Mandiri)...
              </option>
            </select>
            {config.jenjangFasePreset === CUSTOM_OPTION_VALUE && (
              <input
                type="text"
                data-testid="pb-jenjang-custom-input"
                value={config.customJenjangFase ?? ''}
                onChange={(e) =>
                  patchConfig({customJenjangFase: e.target.value})
                }
                placeholder="Misal: MI Kelas 4 Fase B atau SMK Kelas 11 Fase F"
                className="mt-2 min-h-[42px] w-full rounded-xl border border-[#93C5FD] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0B1324] focus:bg-white"
              />
            )}
          </div>

          {/* 2. Mata Pelajaran */}
          <div>
            <label
              htmlFor="pb-mapel"
              className="block text-xs font-bold text-[#334155]"
            >
              2. Mata Pelajaran
            </label>
            <select
              id="pb-mapel"
              data-testid="pb-mapel-select"
              value={config.mapelPreset ?? 'Matematika'}
              onChange={(e) => handleMapelSelect(e.target.value)}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324]"
            >
              {MAPEL_PRESETS.map((mapel) => (
                <option key={mapel} value={mapel}>
                  {mapel}
                </option>
              ))}
              <option value={CUSTOM_OPTION_VALUE}>
                Kustom (Isi Mandiri)...
              </option>
            </select>
            {config.mapelPreset === CUSTOM_OPTION_VALUE && (
              <input
                type="text"
                data-testid="pb-mapel-custom-input"
                value={config.customMapel ?? ''}
                onChange={(e) =>
                  patchConfig({
                    customMapel: e.target.value,
                    mapel: e.target.value || 'Umum',
                  })
                }
                placeholder="Tulis nama mata pelajaran, misal: Informatika / Bahasa Sunda"
                className="mt-2 min-h-[42px] w-full rounded-xl border border-[#93C5FD] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0B1324] focus:bg-white"
              />
            )}
          </div>

          {/* 3. Topik / Materi */}
          <div>
            <label
              htmlFor="pb-topik"
              className="block text-xs font-bold text-[#334155]"
            >
              3. Topik / Materi
            </label>
            <select
              id="pb-topik"
              data-testid="pb-topik-select"
              value={config.topikPreset ?? TOPIK_PRESETS[0]}
              onChange={(e) => handleTopikSelect(e.target.value)}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324]"
            >
              {TOPIK_PRESETS.map((topik) => (
                <option key={topik} value={topik}>
                  {topik}
                </option>
              ))}
              <option value={CUSTOM_OPTION_VALUE}>
                Kustom (Isi Mandiri)...
              </option>
            </select>
            {config.topikPreset === CUSTOM_OPTION_VALUE && (
              <input
                type="text"
                data-testid="pb-topik-custom-input"
                value={config.customTopik ?? ''}
                onChange={(e) =>
                  patchConfig({
                    customTopik: e.target.value,
                    topik: e.target.value,
                  })
                }
                placeholder="Tulis topik atau tujuan pembelajaran spesifik kelas Anda..."
                className="mt-2 min-h-[42px] w-full rounded-xl border border-[#93C5FD] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0B1324] focus:bg-white"
              />
            )}
          </div>

          {/* 4. Tipe Soal (6 Tipe Resmi + Campuran Terjaga) */}
          <div>
            <label
              htmlFor="pb-tipe"
              className="block text-xs font-bold text-[#334155]"
            >
              4. Tipe Soal (6 Format Resmi)
            </label>
            <select
              id="pb-tipe"
              data-testid="pb-tipe-select"
              value={config.tipeSoalPreset ?? config.tipeSoal}
              onChange={(e) => handleTipeSelect(e.target.value)}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324]"
            >
              {QUESTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {QUESTION_TYPE_LABELS[type]} ({type})
                </option>
              ))}
              <option value={PG_KOMPLEKS_PRESET_VALUE}>
                {PG_KOMPLEKS_PRESET_LABEL} (pilihan_ganda + kunci_ganda)
              </option>
              <option value={CUSTOM_OPTION_VALUE}>
                Kustom (Campuran / Instruksi Khusus)...
              </option>
            </select>
          </div>

          {/* 5. Jumlah Item Soal */}
          <div>
            <label
              htmlFor="pb-jumlah"
              className="block text-xs font-bold text-[#334155]"
            >
              5. Jumlah Item Soal
            </label>
            <select
              id="pb-jumlah"
              data-testid="pb-jumlah-select"
              value={config.jumlahSoalPreset ?? '5'}
              onChange={(e) => handleJumlahSelect(e.target.value)}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324]"
            >
              {JUMLAH_SOAL_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
              <option value={CUSTOM_OPTION_VALUE}>
                Kustom (Isi Mandiri)...
              </option>
            </select>
            {config.jumlahSoalPreset === CUSTOM_OPTION_VALUE && (
              <input
                type="text"
                data-testid="pb-jumlah-custom-input"
                value={config.customJumlahSoal ?? ''}
                onChange={(e) =>
                  patchConfig({customJumlahSoal: e.target.value})
                }
                placeholder="Misal: 14 butir soal atau 6 pasang kartu"
                className="mt-2 min-h-[42px] w-full rounded-xl border border-[#93C5FD] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0B1324] focus:bg-white"
              />
            )}
          </div>

          {/* 6. Tingkat Kesulitan */}
          <div>
            <label
              htmlFor="pb-kesulitan"
              className="block text-xs font-bold text-[#334155]"
            >
              6. Tingkat Kesulitan
            </label>
            <select
              id="pb-kesulitan"
              data-testid="pb-kesulitan-select"
              value={config.kesulitanPreset ?? 'mudah'}
              onChange={(e) => handleKesulitanSelect(e.target.value)}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324]"
            >
              {KESULITAN_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
              <option value={CUSTOM_OPTION_VALUE}>
                Kustom (Isi Mandiri)...
              </option>
            </select>
            {config.kesulitanPreset === CUSTOM_OPTION_VALUE && (
              <input
                type="text"
                data-testid="pb-kesulitan-custom-input"
                value={config.customKesulitan ?? ''}
                onChange={(e) => patchConfig({customKesulitan: e.target.value})}
                placeholder="Misal: 50% pemahaman konsep dasar, 50% studi kasus sehari-hari"
                className="mt-2 min-h-[42px] w-full rounded-xl border border-[#93C5FD] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0B1324] focus:bg-white"
              />
            )}
          </div>
        </div>

        {/* Guardrail Box for Custom Multi-Type Selection */}
        {config.tipeSoalPreset === CUSTOM_OPTION_VALUE && (
          <div
            data-testid="pb-custom-types-box"
            className="mt-4 rounded-xl border border-[#C7D7FE] bg-[#F5F8FF] p-4"
          >
            <p className="text-xs font-extrabold text-[#1E3A8A]">
              Pilih Tipe Soal Resmi untuk Mode Campuran (Minimal 1 dari 6 tipe —
              menjaga 100% lolos Auto-Sanitizer)
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {QUESTION_TYPES.map((type) => {
                const checked = activeTypes.includes(type);
                return (
                  <label
                    key={type}
                    className={`flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                      checked
                        ? 'border-[#1B4FD8] bg-white text-[#1B4FD8]'
                        : 'border-[#CBD5E1] bg-white/70 text-[#475569]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      data-testid={`pb-custom-type-${type}`}
                      checked={checked}
                      onChange={() => toggleCustomOfficialType(type)}
                      className="h-4 w-4 accent-[#1B4FD8]"
                    />
                    <span className="truncate">
                      {QUESTION_TYPE_LABELS[type]}
                    </span>
                  </label>
                );
              })}
            </div>
            <input
              type="text"
              data-testid="pb-custom-type-note"
              value={config.customTypeInstruction ?? ''}
              onChange={(e) =>
                patchConfig({customTypeInstruction: e.target.value})
              }
              placeholder="Catatan distribusi opsional, misal: 8 pilihan_ganda + 4 boolean untuk Puncak Juara Ilmu"
              className="mt-3 min-h-[42px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-medium text-[#0B1324]"
            />
          </div>
        )}

        {/* 7. Rujukan Materi / CP / Regulasi / URL (NEW) */}
        <div className="mt-4 rounded-2xl border border-[#DFDCD4] bg-[#F9F8F5] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="pb-rujukan"
              className="text-xs font-extrabold text-[#151B26]"
            >
              7. Rujukan Materi / CP / Regulasi / URL (Opsional · Anti-Halusinasi)
            </label>
            <span
              data-testid="pb-reference-char-counter"
              className={`text-[11px] font-bold tabular-nums ${
                referenceCharsCount >= MAX_REFERENCE_CHARS
                  ? 'text-[#B91C1C]'
                  : 'text-[#5F6A7B]'
              }`}
            >
              {referenceCharsCount.toLocaleString('id-ID')} /{' '}
              {MAX_REFERENCE_CHARS.toLocaleString('id-ID')} karakter
            </span>
          </div>

          <select
            id="pb-rujukan"
            data-testid="pb-rujukan-select"
            value={config.rujukanPreset ?? 'kurmer_umum'}
            onChange={(e) => handleRujukanSelect(e.target.value)}
            className="mt-2 min-h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0B1324]"
          >
            {RUJUKAN_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
            <option value={CUSTOM_OPTION_VALUE}>
              Kustom (Isi Mandiri)...
            </option>
          </select>

          {config.rujukanPreset === CUSTOM_OPTION_VALUE && (
            <input
              type="text"
              data-testid="pb-rujukan-custom-input"
              value={config.customRujukanLabel ?? ''}
              onChange={(e) =>
                patchConfig({customRujukanLabel: e.target.value})
              }
              placeholder="Tulis nama rujukan/kurikulum/regulasi sendiri..."
              className="mt-2 min-h-[42px] w-full rounded-xl border border-[#93C5FD] bg-white px-3 text-xs font-semibold text-[#0B1324]"
            />
          )}

          <textarea
            rows={3}
            data-testid="pb-reference-notes"
            maxLength={MAX_REFERENCE_CHARS}
            value={config.referenceNotes ?? ''}
            onChange={(e) =>
              patchConfig({
                referenceNotes: clampReferenceNotes(e.target.value),
              })
            }
            placeholder="Tempel teks CP / TP, nomor regulasi tambahan, ringkasan bab buku, atau URL sumber resmi di sini (maks. 10.000 karakter)..."
            className="mt-2.5 w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-xs leading-relaxed text-[#0B1324]"
          />

          <label className="mt-2.5 flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-xl border border-[#DFDCD4] bg-white px-3.5 py-2.5">
            <input
              type="checkbox"
              data-testid="pb-attach-file-checkbox"
              checked={Boolean(config.attachExternalMaterialFile)}
              onChange={(e) =>
                patchConfig({attachExternalMaterialFile: e.target.checked})
              }
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#1B4FD8]"
            />
            <span className="text-xs leading-relaxed text-[#151B26]">
              <strong className="font-extrabold">
                Saya akan melampirkan file materi (PDF/Word/Foto) langsung di AI
              </strong>
              <span className="block text-[11px] text-[#5F6A7B]">
                Menambahkan instruksi khusus agar AI memprioritaskan isi file
                yang Anda lampirkan di ChatGPT / Gemini / Claude tanpa mengarang
                fakta di luar materi. (File tidak perlu diunggah ke SapaDidik
                Play.)
              </span>
            </span>
          </label>
        </div>

        {/* Optional Distractor & Raw Blok A Fine-Tuning Toggle */}
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setShowAdvancedBlockA((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B4FD8] hover:underline"
          >
            {showAdvancedBlockA ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {showAdvancedBlockA
                ? 'Sembunyikan Setelan Lanjutan Blok A'
                : 'Setelan Lanjutan Blok A (Pengecoh & Edit Teks Manual)'}
            </span>
          </button>

          {showAdvancedBlockA && (
            <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <label
                  htmlFor="pb-distraktor"
                  className="block text-xs font-bold text-[#334155]"
                >
                  Panduan Kualitas Pengecoh / Konten
                </label>
                <textarea
                  id="pb-distraktor"
                  rows={4}
                  value={config.aturanDistraktor}
                  onChange={(e) =>
                    patchConfig({aturanDistraktor: e.target.value})
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-xs text-[#0B1324]"
                />
              </div>

              <div>
                <label
                  htmlFor="pb-block-a-preview"
                  className="block text-xs font-bold text-[#334155]"
                >
                  Teks Blok A (Bisa disesuaikan langsung bila perlu)
                </label>
                <textarea
                  id="pb-block-a-preview"
                  data-testid="prompt-block-a-textarea"
                  rows={4}
                  value={effectiveBlockA}
                  onChange={(e) => setCustomBlockA(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 font-mono-data text-xs leading-relaxed text-[#0B1324]"
                />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Real-Time Live Preview of Complete Master Prompt (Blok A + Blok B v1.0) */}
      <section className="rounded-2xl border-2 border-[#C7D7FE] bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EFECE6] pb-3.5">
          <div className="flex items-start gap-2.5">
            <FileText
              className="mt-0.5 h-4 w-4 shrink-0 text-[#1B4FD8]"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h3 className="font-display text-base font-extrabold text-[#151B26]">
                Pratinjau Live Master Prompt Lengkap (Blok A + Blok B{' '}
                {PROMPT_CONTRACT_VERSION})
              </h3>
              <p className="text-xs text-[#5F6A7B]">
                Otomatis diperbarui seketika setiap kali Anda mengubah dropdown,
                isian kustom, rujukan, atau centang lampiran.
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-[#475569] tabular-nums">
            {fullLivePrompt.length.toLocaleString('id-ID')} karakter
          </span>
        </div>

        <textarea
          aria-label="Pratinjau Live Master Prompt Lengkap"
          data-testid="prompt-live-preview"
          readOnly
          aria-readonly="true"
          rows={14}
          value={fullLivePrompt}
          className="mt-3.5 w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 font-mono-data text-xs leading-relaxed text-[#0B1324]"
        />

        {/* Primary Copy & Next Action Strip */}
        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-[#EFECE6] bg-[#F9F8F5] p-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs font-medium text-[#475569]">
            <Sparkles
              className="h-4 w-4 shrink-0 text-[#1B4FD8]"
              aria-hidden="true"
            />
            <span>
              Salin lalu tempel ke ChatGPT, Gemini, atau Claude pilihan Anda.
            </span>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
            <button
              type="button"
              data-testid="copy-full-prompt-btn"
              onClick={() => void handleCopyFullPrompt()}
              className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold text-white transition-colors whitespace-nowrap sm:w-auto ${
                copiedState === 'copied'
                  ? 'bg-[#059669] hover:bg-[#047857]'
                  : 'bg-[#1B4FD8] hover:bg-[#163FB0]'
              }`}
            >
              {copiedState === 'copied' ? (
                <>
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Prompt Lengkap Tersalin!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>1-Klik Salin Prompt Lengkap</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="goto-json-import-btn"
              onClick={onProceedToImport}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-bold text-[#151B26] transition-colors hover:bg-[#EFECE6] whitespace-nowrap sm:w-auto"
            >
              <span>Tempel Teks Hasil AI</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        {copiedState === 'error' && (
          <p className="mt-2 text-xs font-semibold text-[#B45309]">
            Akses papan klip dibatasi peramban. Anda tetap dapat memilih teks di
            kotak pratinjau lalu menyalinnya secara manual.
          </p>
        )}

        {/* Collapsible Locked Blok B Inspector */}
        <div className="mt-4 border-t border-[#EFECE6] pt-3">
          <button
            type="button"
            data-testid="pb-toggle-locked-block-b"
            onClick={() => setShowLockedBlockB((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#475569] hover:text-[#151B26]"
          >
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {showLockedBlockB
                ? `Sembunyikan Detail Blok B Terkunci (${PROMPT_CONTRACT_VERSION})`
                : `Lihat Detail Blok B Terkunci — Kontrak Soal ${PROMPT_CONTRACT_VERSION}`}
            </span>
          </button>

          {showLockedBlockB && (
            <textarea
              aria-label="System Contract Terkunci (Read-Only)"
              data-testid="prompt-block-b-locked"
              readOnly
              aria-readonly="true"
              rows={11}
              value={lockedBlockB}
              className="mt-2.5 w-full cursor-not-allowed rounded-xl border border-[#CBD5E1] bg-[#F1F5F9] p-3 font-mono-data text-xs leading-relaxed text-[#1E293B] focus:outline-none"
            />
          )}
        </div>
      </section>
    </div>
  );
};
