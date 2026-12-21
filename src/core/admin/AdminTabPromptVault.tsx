import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Check,
  ChevronRight,
  Copy,
  FileCode2,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {InspectorState} from '../../shell/InspectorPanel';
import {PROMPT_CONTRACT_VERSION} from '../questions/promptBuilder';
import {
  BUILTIN_SYSTEM_PROMPTS,
  PROMPT_CATEGORY_LABELS,
  countPromptMetrics,
  mergePromptVaultWithDefaults,
  type PromptVaultCategory,
  type PromptVaultItem,
} from './promptVaultLogic';
import {
  deleteAdminCustomPrompt,
  loadAdminPromptVault,
  resetAdminSystemPrompt,
  saveAdminPromptVaultItem,
} from './promptVaultService';

interface AdminTabPromptVaultProps {
  isOnline: boolean;
  onInspect?: (inspector: InspectorState | null, openPanel?: boolean) => void;
  onOpenPromptBuilder?: () => void;
}

type CategoryFilter = 'all' | PromptVaultCategory;

async function copyPromptToClipboard(text: string): Promise<boolean> {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback inside sandboxed iframes
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export const AdminTabPromptVault: React.FC<AdminTabPromptVaultProps> = ({
  isOnline,
  onInspect,
  onOpenPromptBuilder,
}) => {
  const [items, setItems] = useState<PromptVaultItem[]>(() =>
    mergePromptVaultWithDefaults([]),
  );
  const [loading, setLoading] = useState(true);
  const [syncSource, setSyncSource] = useState<'server' | 'cache'>('cache');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  const [selectedId, setSelectedId] = useState<string | null>(
    BUILTIN_SYSTEM_PROMPTS[0]?.id ?? null,
  );
  const [inspectorMode, setInspectorMode] = useState<'read' | 'edit' | 'create'>(
    'read',
  );
  const [openPulse, setOpenPulse] = useState(0);

  // Draft form state for edit/create inside Column 3 Inspector
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCategory, setDraftCategory] =
    useState<PromptVaultCategory>('custom');
  const [draftSummary, setDraftSummary] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [notice, setNotice] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void loadAdminPromptVault(isOnline)
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setSyncSource(res.source);
        if (res.notice) {
          setNotice({type: 'info', text: res.notice});
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOnline]);

  const filteredItems = useMemo(() => {
    if (categoryFilter === 'all') return items;
    return items.filter((item) => item.category === categoryFilter);
  }, [items, categoryFilter]);

  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [items, selectedId],
  );

  const handleCopyPrompt = useCallback(async (item: PromptVaultItem) => {
    const ok = await copyPromptToClipboard(item.content);
    if (ok) {
      setCopiedId(item.id);
      setNotice({
        type: 'success',
        text: `Prompt "${item.title}" berhasil disalin ke papan klip.`,
      });
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === item.id ? null : prev));
      }, 2200);
    } else {
      setNotice({
        type: 'error',
        text: 'Browser memblokir salin otomatis. Buka panel baca dan salin teks secara manual.',
      });
    }
  }, []);

  const openReadInspector = useCallback((item: PromptVaultItem) => {
    setSelectedId(item.id);
    setInspectorMode('read');
    setConfirmDeleteId(null);
    setOpenPulse((p) => p + 1);
  }, []);

  const openEditInspector = useCallback((item: PromptVaultItem) => {
    setSelectedId(item.id);
    setDraftTitle(item.title);
    setDraftCategory(item.category);
    setDraftSummary(item.summary);
    setDraftContent(item.content);
    setConfirmDeleteId(null);
    setInspectorMode('edit');
    setOpenPulse((p) => p + 1);
  }, []);

  const openCreateInspector = useCallback(() => {
    setSelectedId(null);
    setDraftTitle('');
    setDraftCategory('custom');
    setDraftSummary('');
    setDraftContent('');
    setConfirmDeleteId(null);
    setInspectorMode('create');
    setOpenPulse((p) => p + 1);
  }, []);

  const handleSaveDraft = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      setBusyAction(true);
      setNotice(null);

      const res = await saveAdminPromptVaultItem(
        {
          id: inspectorMode === 'edit' && selectedItem ? selectedItem.id : undefined,
          title: draftTitle,
          category: draftCategory,
          summary: draftSummary,
          content: draftContent,
        },
        isOnline,
      );

      setBusyAction(false);
      if (!res.ok || !res.items) {
        setNotice({
          type: 'error',
          text: res.error ?? 'Gagal menyimpan prompt.',
        });
        return;
      }

      setItems(res.items);
      if (res.savedId) {
        setSelectedId(res.savedId);
      }
      setInspectorMode('read');
      setSyncSource(res.savedToServer ? 'server' : 'cache');
      setNotice({
        type: 'success',
        text: res.savedToServer
          ? 'Prompt tersimpan ke brankas privat Root Admin & cache offline.'
          : 'Prompt tersimpan di cache offline perangkat ini.',
      });
    },
    [
      draftCategory,
      draftContent,
      draftSummary,
      draftTitle,
      inspectorMode,
      isOnline,
      selectedItem,
    ],
  );

  const handleResetSystem = useCallback(
    async (promptId: string) => {
      setBusyAction(true);
      setNotice(null);
      const res = await resetAdminSystemPrompt(promptId, isOnline);
      setBusyAction(false);
      if (!res.ok || !res.items) {
        setNotice({
          type: 'error',
          text: res.error ?? 'Gagal mereset prompt sistem.',
        });
        return;
      }

      setItems(res.items);
      setInspectorMode('read');
      const restored = res.items.find((i) => i.id === promptId);
      if (restored) {
        setDraftTitle(restored.title);
        setDraftSummary(restored.summary);
        setDraftContent(restored.content);
      }
      setNotice({
        type: 'success',
        text: 'Prompt bawaan berhasil dikembalikan ke versi standar repositori.',
      });
    },
    [isOnline],
  );

  const handleDeleteCustom = useCallback(
    async (promptId: string) => {
      setBusyAction(true);
      setNotice(null);
      const res = await deleteAdminCustomPrompt(promptId, isOnline);
      setBusyAction(false);
      if (!res.ok || !res.items) {
        setNotice({
          type: 'error',
          text: res.error ?? 'Gagal menghapus prompt kustom.',
        });
        return;
      }

      setItems(res.items);
      setConfirmDeleteId(null);
      setSelectedId(res.items[0]?.id ?? null);
      setInspectorMode('read');
      setNotice({
        type: 'success',
        text: 'Prompt kustom berhasil dihapus.',
      });
    },
    [isOnline],
  );

  // Build Column 3 Collapsible Inspector Panel content
  const inspectorState = useMemo<InspectorState | null>(() => {
    if (inspectorMode === 'create' || (inspectorMode === 'edit' && selectedItem)) {
      const isEditingSystem =
        inspectorMode === 'edit' && Boolean(selectedItem?.isSystem);
      const draftMetrics = countPromptMetrics(draftContent);

      return {
        title:
          inspectorMode === 'create'
            ? 'Tambah Prompt Kustom'
            : `Edit: ${selectedItem?.title ?? 'Prompt'}`,
        subtitle: isEditingSystem
          ? 'Prompt bawaan repo (dapat di-reset kapan saja)'
          : 'Tersimpan privat khusus akun Root Admin',
        content: (
          <form
            onSubmit={handleSaveDraft}
            className="space-y-3"
            data-testid="prompt-vault-editor-form"
          >
            <div>
              <label
                htmlFor="prompt-draft-title"
                className="block text-xs font-bold text-[#3D4756]"
              >
                Judul Prompt
              </label>
              <input
                id="prompt-draft-title"
                data-testid="prompt-draft-title"
                type="text"
                required
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Contoh: Master Prompt Game IPA Fase C"
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-semibold text-[#151B26] focus:bg-white"
              />
            </div>

            {!isEditingSystem && (
              <div>
                <label
                  htmlFor="prompt-draft-category"
                  className="block text-xs font-bold text-[#3D4756]"
                >
                  Kategori
                </label>
                <select
                  id="prompt-draft-category"
                  data-testid="prompt-draft-category"
                  value={draftCategory}
                  onChange={(e) =>
                    setDraftCategory(e.target.value as PromptVaultCategory)
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 text-xs font-bold text-[#151B26] focus:bg-white"
                >
                  <option value="custom">Kustom Admin</option>
                  <option value="game_sdk">Game SDK &amp; Plugin</option>
                  <option value="question_pack">Paket Soal &amp; Audio</option>
                  <option value="integration">Integrasi Cepat</option>
                </select>
              </div>
            )}

            <div>
              <label
                htmlFor="prompt-draft-summary"
                className="block text-xs font-bold text-[#3D4756]"
              >
                Ringkasan Singkat
              </label>
              <input
                id="prompt-draft-summary"
                data-testid="prompt-draft-summary"
                type="text"
                value={draftSummary}
                onChange={(e) => setDraftSummary(e.target.value)}
                placeholder="Catatan singkat kegunaan prompt ini"
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs text-[#151B26] focus:bg-white"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="prompt-draft-content"
                  className="block text-xs font-bold text-[#3D4756]"
                >
                  Isi Prompt Lengkap
                </label>
                <span className="font-mono-data text-[10px] font-semibold text-[#5F6A7B] tabular-nums">
                  {draftMetrics.words} kata · {draftMetrics.chars} kar
                </span>
              </div>
              <textarea
                id="prompt-draft-content"
                data-testid="prompt-draft-content"
                rows={12}
                required
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                placeholder="Tempel atau tulis instruksi master prompt di sini..."
                className="font-mono-data mt-1 w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] p-2.5 text-[11px] leading-relaxed text-[#151B26] focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="submit"
                data-testid="prompt-save-btn"
                disabled={busyAction}
                className="sdp-pressable inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1B4FD8] px-3 text-xs font-extrabold text-white hover:bg-[#163FB0] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{busyAction ? 'Menyimpan...' : 'Simpan Prompt'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (inspectorMode === 'create' && items.length > 0) {
                    setSelectedId(items[0].id);
                  }
                  setInspectorMode('read');
                }}
                className="sdp-pressable inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-[#DFDCD4] bg-white px-3 text-xs font-bold text-[#3D4756] hover:bg-[#F9F8F5]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Batal</span>
              </button>
            </div>

            {isEditingSystem && selectedItem && (
              <button
                type="button"
                data-testid="prompt-reset-default-btn"
                disabled={busyAction}
                onClick={() => void handleResetSystem(selectedItem.id)}
                className="sdp-pressable flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#3D4756] hover:bg-[#EFECE6] disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Reset ke Bawaan Repo</span>
              </button>
            )}
          </form>
        ),
      };
    }

    if (!selectedItem) return null;

    const metrics = countPromptMetrics(selectedItem.content);
    const isCopied = copiedId === selectedItem.id;

    return {
      title: selectedItem.title,
      subtitle: `${PROMPT_CATEGORY_LABELS[selectedItem.category]} · ${metrics.words} kata`,
      content: (
        <div
          className="space-y-3"
          data-testid={`prompt-vault-detail-${selectedItem.id}`}
        >
          {selectedItem.summary && (
            <p className="text-xs leading-relaxed text-[#475569] break-words">
              {selectedItem.summary}
            </p>
          )}

          {/* Primary 1-Click Copy CTA */}
          <button
            type="button"
            data-testid="prompt-copy-full-btn"
            onClick={() => void handleCopyPrompt(selectedItem)}
            className={`sdp-pressable flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-extrabold text-white transition-colors ${
              isCopied
                ? 'bg-[#0F766E] hover:bg-[#0D665F]'
                : 'bg-[#1B4FD8] hover:bg-[#163FB0]'
            }`}
          >
            {isCopied ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {isCopied ? 'Tersalin ke Papan Klip!' : 'Salin Prompt Lengkap'}
            </span>
          </button>

          {/* Secondary Actions Row */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="prompt-edit-btn"
              onClick={() => openEditInspector(selectedItem)}
              className="sdp-pressable inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-white px-3.5 text-xs font-bold text-[#151B26] hover:bg-[#F9F8F5] whitespace-nowrap"
            >
              <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Edit</span>
            </button>

            {selectedItem.isSystem ? (
              <button
                type="button"
                data-testid="prompt-reset-default-btn"
                disabled={busyAction}
                onClick={() => void handleResetSystem(selectedItem.id)}
                className={`sdp-pressable inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold whitespace-nowrap disabled:opacity-50 ${
                  selectedItem.isModifiedFromDefault
                    ? 'border-[#FDE68A] bg-[#FEF7E6] text-[#92400E] hover:bg-[#FDE68A]/50'
                    : 'border-[#DFDCD4] bg-[#F9F8F5] text-[#475569] hover:bg-[#EFECE6]'
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Reset ke Bawaan Repo</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="prompt-delete-trigger-btn"
                disabled={busyAction}
                onClick={() => setConfirmDeleteId(selectedItem.id)}
                className="sdp-pressable inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 text-xs font-bold text-[#991B1B] hover:bg-[#FEE2E2] whitespace-nowrap disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Hapus</span>
              </button>
            )}
          </div>

          {/* Inline Safe Delete Confirmation (never window.confirm) */}
          {confirmDeleteId === selectedItem.id && !selectedItem.isSystem && (
            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3">
              <p className="text-xs font-bold text-[#991B1B]">
                Hapus prompt kustom ini secara permanen?
              </p>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  data-testid="prompt-delete-confirm-btn"
                  disabled={busyAction}
                  onClick={() => void handleDeleteCustom(selectedItem.id)}
                  className="sdp-pressable min-h-[34px] rounded-lg bg-[#DC2626] px-3 text-xs font-extrabold text-white hover:bg-[#B91C1C]"
                >
                  Ya, Hapus
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="sdp-pressable min-h-[34px] rounded-lg border border-[#DFDCD4] bg-white px-3 text-xs font-bold text-[#3D4756]"
                >
                  Batal
                </button>
              </div>
            </div>
          )}

          {/* Full Prompt Text Preview (Zero Horizontal Overflow) */}
          <div className="overflow-hidden rounded-xl border border-[#DFDCD4] bg-[#F9F8F5]">
            <div className="flex items-center justify-between border-b border-[#EFECE6] px-3 py-2 text-[11px] font-bold text-[#5F6A7B]">
              <span>Isi Prompt</span>
              <span className="font-mono-data tabular-nums">
                {metrics.lines} baris · {metrics.chars} kar
              </span>
            </div>
            <pre
              data-testid="prompt-full-content-preview"
              className="font-mono-data max-h-[52vh] overflow-y-auto whitespace-pre-wrap break-words p-3 text-[11px] leading-relaxed text-[#151B26]"
            >
              {selectedItem.content}
            </pre>
          </div>
        </div>
      ),
    };
  }, [
    busyAction,
    confirmDeleteId,
    copiedId,
    draftCategory,
    draftContent,
    draftSummary,
    draftTitle,
    handleCopyPrompt,
    handleDeleteCustom,
    handleResetSystem,
    handleSaveDraft,
    inspectorMode,
    items,
    openEditInspector,
    selectedItem,
  ]);

  useEffect(() => {
    if (!onInspect || !inspectorState) return;
    onInspect(inspectorState, false);
  }, [inspectorState, onInspect]);

  useEffect(() => {
    if (openPulse > 0 && inspectorState && onInspect) {
      onInspect(inspectorState, true);
    }
  }, [openPulse, inspectorState, onInspect]);

  return (
    <div className="space-y-4" data-testid="admin-tab-prompt-vault">
      {notice && (
        <div
          role="status"
          data-testid="admin-prompt-vault-notice"
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
            notice.type === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : notice.type === 'info'
                ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A]'
                : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
          }`}
        >
          {notice.text}
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-[#DFDCD4] bg-white">
        {/* Header Bar */}
        <div className="flex flex-col justify-between gap-3 border-b border-[#EFECE6] bg-[#F9F8F5] px-4 py-3 lg:flex-row lg:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <FileCode2
                className="h-4 w-4 shrink-0 text-[#1B4FD8]"
                aria-hidden="true"
              />
              <h2 className="font-display truncate text-sm font-extrabold text-[#151B26]">
                Pusat Master Prompt ({items.length})
              </h2>
              <span
                data-testid="prompt-vault-contract-badge"
                className="rounded-md border border-[#C7D7FE] bg-[#EEF3FF] px-2 py-0.5 text-[10px] font-extrabold text-[#1B4FD8]"
              >
                Kontrak Soal {PROMPT_CONTRACT_VERSION}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] font-medium text-[#5F6A7B]">
              Brankas prompt privat khusus Root Admin ·{' '}
              {syncSource === 'server'
                ? 'Tersinkron ke server & siap offline'
                : 'Tersimpan di perangkat (siap disalin offline)'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenPromptBuilder && (
              <button
                type="button"
                data-testid="prompt-vault-open-builder-btn"
                onClick={onOpenPromptBuilder}
                className="sdp-pressable inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#C7D7FE] bg-[#EEF3FF] px-3 text-xs font-extrabold text-[#1B4FD8] hover:bg-[#1B4FD8] hover:text-white whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Buka Form Pembuat Soal (7 Dropdown)</span>
              </button>
            )}

            <button
              type="button"
              data-testid="prompt-add-custom-btn"
              onClick={openCreateInspector}
              className="sdp-pressable inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#1B4FD8] px-3.5 text-xs font-extrabold text-white hover:bg-[#163FB0] whitespace-nowrap"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Tambah Prompt Kustom</span>
            </button>
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-[#EFECE6] px-4 py-2">
          {(
            [
              {id: 'all', label: 'Semua'},
              {id: 'game_sdk', label: 'Game SDK'},
              {id: 'question_pack', label: 'Paket Soal'},
              {id: 'integration', label: 'Integrasi Cepat'},
              {id: 'custom', label: 'Kustom'},
            ] as Array<{id: CategoryFilter; label: string}>
          ).map((tab) => {
            const active = categoryFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`min-h-[32px] shrink-0 rounded-lg px-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#EEF3FF] text-[#1B4FD8]'
                    : 'text-[#5F6A7B] hover:bg-[#F9F8F5] hover:text-[#151B26]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Compact Prompt List */}
        {loading && items.length === 0 ? (
          <div className="p-6 text-center text-xs font-semibold text-[#5F6A7B]">
            Memuat brankas prompt...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-6 text-center text-xs font-semibold text-[#5F6A7B]">
            Belum ada prompt pada kategori ini.
          </div>
        ) : (
          <ul className="divide-y divide-[#EFECE6]">
            {filteredItems.map((item) => {
              const isSelected =
                selectedId === item.id && inspectorMode !== 'create';
              const isCopied = copiedId === item.id;
              const metrics = countPromptMetrics(item.content);

              return (
                <li
                  key={item.id}
                  data-testid={`prompt-list-item-${item.id}`}
                  className={`flex flex-col justify-between gap-3 px-4 py-3.5 transition-colors sm:flex-row sm:items-center ${
                    isSelected ? 'bg-[#EEF3FF]/70' : 'hover:bg-[#F9F8F5]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => openReadInspector(item)}
                    className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8]"
                  >
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-[11px] font-bold text-[#1B4FD8]">
                        {PROMPT_CATEGORY_LABELS[item.category]}
                      </span>
                      <span className="text-[11px] text-[#94A3B8]">·</span>
                      <span
                        className={`text-[11px] font-semibold ${
                          item.isSystem
                            ? item.isModifiedFromDefault
                              ? 'text-[#B45309]'
                              : 'text-[#0F766E]'
                            : 'text-[#5F6A7B]'
                        }`}
                      >
                        {item.isSystem
                          ? item.isModifiedFromDefault
                            ? 'Bawaan Repo (Diedit)'
                            : 'Bawaan Repo'
                          : 'Kustom Admin'}
                      </span>
                      <span className="text-[11px] text-[#94A3B8]">·</span>
                      <span className="font-mono-data text-[11px] text-[#5F6A7B] tabular-nums">
                        {metrics.words} kata
                      </span>
                    </div>

                    <p className="mt-0.5 text-sm font-extrabold text-[#151B26] break-words">
                      {item.title}
                    </p>
                    {item.summary && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-[#5F6A7B] break-words">
                        {item.summary}
                      </p>
                    )}
                  </button>

                  <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                    <button
                      type="button"
                      data-testid={`prompt-quick-copy-${item.id}`}
                      onClick={() => void handleCopyPrompt(item)}
                      className={`sdp-pressable inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors whitespace-nowrap ${
                        isCopied
                          ? 'border-[#0F766E] bg-[#ECFAF8] text-[#0F766E]'
                          : 'border-[#DFDCD4] bg-white text-[#151B26] hover:border-[#1B4FD8] hover:text-[#1B4FD8]'
                      }`}
                    >
                      {isCopied ? (
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{isCopied ? 'Tersalin' : 'Salin'}</span>
                    </button>

                    <button
                      type="button"
                      data-testid={`prompt-open-detail-${item.id}`}
                      onClick={() => openReadInspector(item)}
                      aria-label={`Buka isi lengkap ${item.title}`}
                      className="sdp-pressable inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 text-xs font-bold text-[#3D4756] hover:bg-[#EFECE6] whitespace-nowrap"
                    >
                      <span>Buka</span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
