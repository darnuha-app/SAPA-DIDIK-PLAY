import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ChevronRight,
  Gamepad2,
  LayoutGrid,
  Link2,
  Megaphone,
  RotateCcw,
  Save,
} from 'lucide-react';
import {
  ALL_LOCAL_SVG_ASSETS,
  resolveLocalSvgAsset,
} from '../../design/localShapes';
import type {InspectorState} from '../../shell/InspectorPanel';
import type {
  AnnouncementTone,
  AppRemoteConfig,
} from '../config/remoteConfig';
import {
  EDUCATION_LEVELS,
  EDUCATION_LEVEL_LABELS,
  TIER_LABELS,
  resolveGameCatalogItem,
  type EducationLevel,
  type GameAvailabilityStatus,
  type GameCatalogOverride,
  type SubscriptionTier,
} from '../config/tierLogic';
import {gamePluginRegistry} from '../registry/pluginRegistry';
import type {EducationPhase} from '../storage/schema';

interface AdminTabCatalogPromoProps {
  remoteConfig: AppRemoteConfig;
  isOnline: boolean;
  onSaveRemoteConfig: (
    nextConfig: AppRemoteConfig,
  ) => Promise<{ok: boolean; error?: string; savedToServer?: boolean}>;
  onInspect?: (inspector: InspectorState | null, openPanel?: boolean) => void;
}

const ALL_PHASES: EducationPhase[] = ['A', 'B', 'C', 'D', 'E', 'F'];

export const AdminTabCatalogPromo: React.FC<AdminTabCatalogPromoProps> = ({
  remoteConfig,
  isOnline,
  onSaveRemoteConfig,
  onInspect,
}) => {
  const plugins = useMemo(() => gamePluginRegistry.getAll(), []);
  const [selectedPluginId, setSelectedPluginId] = useState<string | null>(null);
  const [openPulse, setOpenPulse] = useState(0);

  const [draftOverrides, setDraftOverrides] = useState<
    Record<string, GameCatalogOverride>
  >(remoteConfig.gameOverrides);

  const [annEnabled, setAnnEnabled] = useState(
    remoteConfig.announcementEnabled,
  );
  const [annTitle, setAnnTitle] = useState(remoteConfig.announcementTitle);
  const [annMessage, setAnnMessage] = useState(
    remoteConfig.announcementMessage,
  );
  const [annTone, setAnnTone] = useState<AnnouncementTone>(
    remoteConfig.announcementTone,
  );
  const [showcaseStatsStripEnabled, setShowcaseStatsStripEnabled] = useState(
    remoteConfig.showcaseStatsStripEnabled,
  );
  const [showcaseFiltersEnabled, setShowcaseFiltersEnabled] = useState(
    remoteConfig.showcaseFiltersEnabled,
  );
  const [showcaseFootnoteEnabled, setShowcaseFootnoteEnabled] = useState(
    remoteConfig.showcaseFootnoteEnabled,
  );

  const [waUrl, setWaUrl] = useState(remoteConfig.whatsappCsUrl);
  const [communityUrl, setCommunityUrl] = useState(
    remoteConfig.communityGroupUrl,
  );
  const [checkoutUrl, setCheckoutUrl] = useState(remoteConfig.checkoutUrl);

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const updateGameOverride = useCallback(
    (pluginId: string, patch: Partial<GameCatalogOverride>) => {
      setDraftOverrides((prev) => ({
        ...prev,
        [pluginId]: {
          ...(prev[pluginId] ?? {}),
          ...patch,
        },
      }));
    },
    [],
  );

  const resetGameOverride = useCallback((pluginId: string) => {
    setDraftOverrides((prev) => {
      const next = {...prev};
      delete next[pluginId];
      return next;
    });
  }, []);

  const toggleGamePhase = useCallback(
    (
      pluginId: string,
      currentPhases: EducationPhase[],
      phase: EducationPhase,
    ) => {
      const exists = currentPhases.includes(phase);
      const next = exists
        ? currentPhases.filter((p) => p !== phase)
        : [...currentPhases, phase];
      if (next.length === 0) return;
      updateGameOverride(pluginId, {supportedPhases: next});
    },
    [updateGameOverride],
  );

  const toggleGameEducationLevel = useCallback(
    (
      pluginId: string,
      currentLevels: EducationLevel[],
      level: EducationLevel,
    ) => {
      const exists = currentLevels.includes(level);
      const next = exists
        ? currentLevels.filter((l) => l !== level)
        : [...currentLevels, level];
      if (next.length === 0) return;
      updateGameOverride(pluginId, {educationLevels: next});
    },
    [updateGameOverride],
  );

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setNotice(null);

    const nextConfig: AppRemoteConfig = {
      ...remoteConfig,
      gameOverrides: draftOverrides,
      announcementEnabled: annEnabled,
      announcementTitle: annTitle.trim(),
      announcementMessage: annMessage.trim(),
      announcementTone: annTone,
      showcaseStatsStripEnabled,
      showcaseFiltersEnabled,
      showcaseFootnoteEnabled,
      whatsappCsUrl: waUrl.trim(),
      communityGroupUrl: communityUrl.trim(),
      checkoutUrl: checkoutUrl.trim(),
    };

    const res = await onSaveRemoteConfig(nextConfig);
    setSaving(false);
    setNotice({
      type: res.ok ? 'success' : 'error',
      text: res.ok
        ? res.savedToServer
          ? 'Katalog game, banner pengumuman, dan link bantuan tersimpan ke server & cache offline.'
          : 'Katalog game & promo tersimpan ke cache lokal (mode preview).'
        : (res.error ?? 'Gagal menyimpan konfigurasi katalog.'),
    });
  };

  // Column 3 Inspector for Selected Game Override
  const gameInspector = useMemo<InspectorState | null>(() => {
    if (!selectedPluginId) return null;
    const idx = plugins.findIndex((p) => p.id === selectedPluginId);
    if (idx < 0) return null;
    const plugin = plugins[idx];
    const ov = draftOverrides[plugin.id] ?? {};
    const resolved = resolveGameCatalogItem({
      plugin,
      override: ov,
      userTier: 'platinum',
      isRootAdmin: true,
      isPackCompatible: true,
      fallbackOrder: (idx + 1) * 10,
    });

    const previewSvgAsset =
      resolved.iconType === 'svg'
        ? resolveLocalSvgAsset(resolved.iconValue)
        : null;

    return {
      title: resolved.title,
      subtitle: `Plugin ID: ${plugin.id}`,
      content: (
        <div
          className="space-y-3.5"
          data-testid={`admin-game-override-${plugin.id}`}
        >
          {/* Live Card Preview (Icon + Title + Short Description) */}
          <div className="flex items-center gap-3 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] p-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#DFDCD4] bg-white text-2xl">
              {resolved.iconType === 'url' && resolved.iconValue ? (
                <img
                  src={resolved.iconValue}
                  alt={resolved.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : previewSvgAsset ? (
                <img
                  src={previewSvgAsset.svgPath}
                  alt={resolved.title}
                  className="h-8 w-8 object-contain"
                />
              ) : (
                <span aria-hidden="true">{resolved.iconValue || '🎮'}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-extrabold text-[#151B26]">
                {resolved.title}
              </p>
              <p className="mt-0.5 line-clamp-2 text-[11px] text-[#5F6A7B]">
                {resolved.description}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#3D4756]">
              Nama Game di Beranda &amp; Kelas
            </label>
            <input
              type="text"
              data-testid={`admin-game-title-${plugin.id}`}
              value={ov.title ?? resolved.title}
              onChange={(e) =>
                updateGameOverride(plugin.id, {title: e.target.value})
              }
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-semibold text-[#151B26] focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#3D4756]">
              Deskripsi Singkat
            </label>
            <textarea
              rows={2}
              data-testid={`admin-game-description-${plugin.id}`}
              value={ov.description ?? resolved.description}
              onChange={(e) =>
                updateGameOverride(plugin.id, {description: e.target.value})
              }
              className="mt-1 w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] p-2.5 text-xs text-[#151B26] focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#3D4756]">
                Status Katalog
              </label>
              <select
                data-testid={`admin-game-status-${plugin.id}`}
                value={resolved.status}
                onChange={(e) =>
                  updateGameOverride(plugin.id, {
                    status: e.target.value as GameAvailabilityStatus,
                  })
                }
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 text-xs font-bold text-[#151B26]"
              >
                <option value="active">Aktif</option>
                <option value="coming_soon">Segera Hadir</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3D4756]">
                Tier Minimum
              </label>
              <select
                data-testid={`admin-game-mintier-${plugin.id}`}
                value={resolved.minTier}
                onChange={(e) =>
                  updateGameOverride(plugin.id, {
                    minTier: e.target.value as SubscriptionTier,
                  })
                }
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 text-xs font-bold text-[#151B26]"
              >
                {(['free', 'plus', 'pro', 'platinum'] as SubscriptionTier[]).map(
                  (tier) => (
                    <option key={tier} value={tier}>
                      {TIER_LABELS[tier]}
                    </option>
                  ),
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#3D4756]">
                Urutan Tampil
              </label>
              <input
                type="number"
                min={1}
                max={999}
                value={resolved.displayOrder}
                onChange={(e) =>
                  updateGameOverride(plugin.id, {
                    displayOrder: Number(e.target.value) || 10,
                  })
                }
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#151B26] tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3D4756]">
                Jenis Ikon
              </label>
              <select
                value={resolved.iconType}
                onChange={(e) =>
                  updateGameOverride(plugin.id, {
                    iconType: e.target.value as 'emoji' | 'svg' | 'url',
                  })
                }
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 text-xs font-bold text-[#151B26]"
              >
                <option value="emoji">Emoji</option>
                <option value="svg">SVG Lokal</option>
                <option value="url">URL Gambar</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#3D4756]">
              Nilai Ikon ({resolved.iconType})
            </label>
            {resolved.iconType === 'svg' ? (
              <select
                value={resolved.iconValue}
                onChange={(e) =>
                  updateGameOverride(plugin.id, {iconValue: e.target.value})
                }
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 text-xs font-semibold text-[#151B26]"
              >
                {ALL_LOCAL_SVG_ASSETS.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.name} ({asset.id})
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={resolved.iconValue}
                onChange={(e) =>
                  updateGameOverride(plugin.id, {iconValue: e.target.value})
                }
                placeholder={
                  resolved.iconType === 'emoji' ? '🎯' : 'https://...'
                }
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs text-[#151B26]"
              />
            )}
          </div>

          <div>
            <span className="block text-xs font-bold text-[#3D4756]">
              Jenjang Pendidikan (Filter Halaman Utama)
            </span>
            <p className="mt-0.5 text-[11px] text-[#5F6A7B]">
              Centang PAUD bila game ramah anak usia dini.
            </p>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {EDUCATION_LEVELS.map((level) => {
                const checked = resolved.educationLevels.includes(level);
                return (
                  <label
                    key={level}
                    className={`inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border text-xs font-bold transition-colors ${
                      checked
                        ? 'border-[#1B4FD8] bg-[#EEF3FF] text-[#1B4FD8]'
                        : 'border-[#DFDCD4] bg-white text-[#5F6A7B]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      data-testid={`admin-game-level-${plugin.id}-${level}`}
                      checked={checked}
                      onChange={() =>
                        toggleGameEducationLevel(
                          plugin.id,
                          resolved.educationLevels,
                          level,
                        )
                      }
                      className="h-3.5 w-3.5 accent-[#1B4FD8]"
                    />
                    <span>{EDUCATION_LEVEL_LABELS[level]}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold text-[#3D4756]">
              Fase Kurikulum Merdeka (Kecocokan Paket Soal)
            </span>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {ALL_PHASES.map((phase) => {
                const checked = resolved.supportedPhases.includes(phase);
                return (
                  <label
                    key={phase}
                    className={`inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border text-xs font-bold transition-colors ${
                      checked
                        ? 'border-[#1B4FD8] bg-[#EEF3FF] text-[#1B4FD8]'
                        : 'border-[#DFDCD4] bg-white text-[#5F6A7B]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        toggleGamePhase(
                          plugin.id,
                          resolved.supportedPhases,
                          phase,
                        )
                      }
                      className="h-3.5 w-3.5 accent-[#1B4FD8]"
                    />
                    <span>F.{phase}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <label className="flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#151B26]">
            <input
              type="checkbox"
              data-testid={`admin-game-isnew-${plugin.id}`}
              checked={resolved.isNew}
              onChange={(e) =>
                updateGameOverride(plugin.id, {
                  isNew: e.target.checked,
                  publishedAt: e.target.checked
                    ? (ov.publishedAt ?? new Date().toISOString())
                    : ov.publishedAt,
                })
              }
              className="h-4 w-4 accent-[#1B4FD8]"
            />
            <span>Tandai sebagai Game Baru (Filter Terbaru)</span>
          </label>

          <button
            type="button"
            onClick={() => resetGameOverride(plugin.id)}
            className="sdp-pressable flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#3D4756] hover:bg-[#EFECE6]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset ke Default Modul</span>
          </button>
        </div>
      ),
    };
  }, [
    draftOverrides,
    plugins,
    resetGameOverride,
    selectedPluginId,
    toggleGameEducationLevel,
    toggleGamePhase,
    updateGameOverride,
  ]);

  useEffect(() => {
    if (!onInspect || !gameInspector) return;
    onInspect(gameInspector, false);
  }, [gameInspector, onInspect]);

  useEffect(() => {
    if (openPulse > 0 && gameInspector && onInspect) {
      onInspect(gameInspector, true);
    }
  }, [openPulse, gameInspector, onInspect]);

  return (
    <form
      onSubmit={handleSave}
      className="space-y-4"
      data-testid="admin-tab-catalog-promo"
    >
      {notice && (
        <div
          role="status"
          data-testid="admin-catalog-notice"
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
            notice.type === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* 1. Compact Data Table: Katalog Game */}
      <section className="overflow-hidden rounded-2xl border border-[#DFDCD4] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE6] bg-[#F9F8F5] px-4 py-3">
          <div className="flex items-center gap-2">
            <Gamepad2 className="h-4 w-4 text-[#1B4FD8]" aria-hidden="true" />
            <h2 className="font-display text-sm font-extrabold text-[#151B26]">
              Katalog Game ({plugins.length})
            </h2>
          </div>
          <p className="text-[11px] font-semibold text-[#5F6A7B]">
            Klik game untuk ubah judul, ikon, fase, &amp; status
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-xs">
            <thead className="bg-[#F9F8F5]">
              <tr className="border-b border-[#EFECE6] text-[11px] text-[#5F6A7B]">
                <th className="px-4 py-2.5 font-bold">Judul &amp; ID Modul</th>
                <th className="px-3 py-2.5 font-bold">Status</th>
                <th className="px-3 py-2.5 font-bold">Tier Min</th>
                <th className="px-3 py-2.5 font-bold">Fase</th>
                <th className="px-3 py-2.5 text-right font-bold">Urutan</th>
                <th className="px-4 py-2.5 text-right font-bold">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6] bg-white">
              {plugins.map((plugin, idx) => {
                const ov = draftOverrides[plugin.id] ?? {};
                const resolved = resolveGameCatalogItem({
                  plugin,
                  override: ov,
                  userTier: 'platinum',
                  isRootAdmin: true,
                  isPackCompatible: true,
                  fallbackOrder: (idx + 1) * 10,
                });
                const isSelected = selectedPluginId === plugin.id;
                return (
                  <tr
                    key={plugin.id}
                    onClick={() => {
                      setSelectedPluginId(plugin.id);
                      setOpenPulse((p) => p + 1);
                    }}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#EEF3FF]/80' : 'hover:bg-[#F9F8F5]'
                    }`}
                  >
                    <td className="px-4 py-2.5">
                      <p className="font-bold text-[#151B26]">
                        {resolved.title}
                      </p>
                      <p className="font-mono-data text-[11px] text-[#5F6A7B]">
                        {plugin.id}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span
                        className={`font-bold ${
                          resolved.status === 'active'
                            ? 'text-[#0F766E]'
                            : resolved.status === 'coming_soon'
                              ? 'text-[#B45309]'
                              : 'text-[#B91C1C]'
                        }`}
                      >
                        {resolved.status === 'active'
                          ? 'Aktif'
                          : resolved.status === 'coming_soon'
                            ? 'Segera Hadir'
                            : 'Maintenance'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-bold text-[#1B4FD8] whitespace-nowrap">
                      {TIER_LABELS[resolved.minTier]}
                    </td>
                    <td className="px-3 py-2.5 text-[#3D4756] whitespace-nowrap">
                      <span className="font-semibold text-[#151B26]">
                        {resolved.educationLevels
                          .map((l) => EDUCATION_LEVEL_LABELS[l])
                          .join(', ')}
                      </span>
                      <span className="ml-1.5 text-[11px] text-[#5F6A7B]">
                        (F.{resolved.supportedPhases.join(',')})
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-data font-bold text-[#151B26] tabular-nums">
                      {resolved.displayOrder}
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
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Banner Pengumuman & Link Bantuan / Checkout */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border border-[#DFDCD4] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3 border-b border-[#EFECE6] pb-3">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-[#1B4FD8]" aria-hidden="true" />
              <h2 className="font-display text-sm font-extrabold text-[#151B26]">
                Banner Pengumuman Beranda Guru
              </h2>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#151B26]">
              <input
                type="checkbox"
                data-testid="admin-announcement-toggle"
                checked={annEnabled}
                onChange={(e) => setAnnEnabled(e.target.checked)}
                className="h-4 w-4 accent-[#1B4FD8]"
              />
              <span>Tampilkan</span>
            </label>
          </div>

          <div className="mt-3.5 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-[#3D4756]">
                  Gaya Warna
                </label>
                <select
                  value={annTone}
                  onChange={(e) =>
                    setAnnTone(e.target.value as AnnouncementTone)
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#151B26] focus:bg-white"
                >
                  <option value="info">Informasi (Biru)</option>
                  <option value="success">Promo / Rilis (Hijau)</option>
                  <option value="warning">Penting (Kuning)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3D4756]">
                  Judul Pengumuman
                </label>
                <input
                  type="text"
                  data-testid="admin-announcement-title"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Promo Semester Genap"
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-semibold text-[#151B26] focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3D4756]">
                Isi Pesan
              </label>
              <textarea
                rows={2}
                data-testid="admin-announcement-message"
                value={annMessage}
                onChange={(e) => setAnnMessage(e.target.value)}
                placeholder="Sampaikan informasi rilis game baru, jadwal maintenance, atau promo lisensi..."
                className="mt-1 w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] p-2.5 text-xs text-[#151B26] focus:bg-white"
              />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[#DFDCD4] bg-white p-4 sm:p-5">
          <div className="flex items-center gap-2 border-b border-[#EFECE6] pb-3">
            <Link2 className="h-4 w-4 text-[#1B4FD8]" aria-hidden="true" />
            <h2 className="font-display text-sm font-extrabold text-[#151B26]">
              Link Bantuan, Komunitas, &amp; Checkout
            </h2>
          </div>

          <div className="mt-3.5 space-y-2.5">
            <div>
              <label className="block text-xs font-bold text-[#3D4756]">
                Link WhatsApp CS
              </label>
              <input
                type="url"
                value={waUrl}
                onChange={(e) => setWaUrl(e.target.value)}
                placeholder="https://wa.me/6281234567890"
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs text-[#151B26] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3D4756]">
                Link Grup Komunitas Guru
              </label>
              <input
                type="url"
                value={communityUrl}
                onChange={(e) => setCommunityUrl(e.target.value)}
                placeholder="https://chat.whatsapp.com/..."
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs text-[#151B26] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3D4756]">
                Link Checkout Lisensi (Mayar / Lynk.id)
              </label>
              <input
                type="url"
                data-testid="admin-checkout-url"
                value={checkoutUrl}
                onChange={(e) => setCheckoutUrl(e.target.value)}
                placeholder="https://sapadidik.mayar.link/..."
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs text-[#151B26] focus:bg-white"
              />
            </div>
          </div>
        </section>
      </div>

      {/* 3. Visibilitas Elemen Etalase Publik */}
      <section className="rounded-2xl border border-[#DFDCD4] bg-white p-4 sm:p-5">
        <div className="flex items-center gap-2 border-b border-[#EFECE6] pb-3">
          <LayoutGrid className="h-4 w-4 text-[#1B4FD8]" aria-hidden="true" />
          <div>
            <h2 className="font-display text-sm font-extrabold text-[#151B26]">
              Visibilitas Elemen Etalase
            </h2>
            <p className="text-[11px] text-[#5F6A7B]">
              Atur tampilan strip statistik, filter jenjang, dan footnote
              pengembang pada halaman etalase publik.
            </p>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] p-3 hover:border-[#1B4FD8]/40">
            <input
              type="checkbox"
              data-testid="admin-showcase-stats-toggle"
              checked={showcaseStatsStripEnabled}
              onChange={(e) => setShowcaseStatsStripEnabled(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#1B4FD8]"
            />
            <div>
              <span className="block text-xs font-extrabold text-[#151B26]">
                Tampilkan Strip Statistik Etalase (4 Kotak)
              </span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-[#5F6A7B]">
                Menampilkan ringkasan jumlah game, bank soal lokal, mode kelas,
                dan status PWA di bawah Hero.
              </span>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] p-3 hover:border-[#1B4FD8]/40">
            <input
              type="checkbox"
              data-testid="admin-showcase-filters-toggle"
              checked={showcaseFiltersEnabled}
              onChange={(e) => setShowcaseFiltersEnabled(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#1B4FD8]"
            />
            <div>
              <span className="block text-xs font-extrabold text-[#151B26]">
                Tampilkan Filter Kategori &amp; Jenjang (PAUD–SMA)
              </span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-[#5F6A7B]">
                Menampilkan baris tab status/tier dan tombol jenjang di atas
                daftar Siap Dimainkan.
              </span>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] p-3 hover:border-[#1B4FD8]/40">
            <input
              type="checkbox"
              data-testid="admin-showcase-footnote-toggle"
              checked={showcaseFootnoteEnabled}
              onChange={(e) => setShowcaseFootnoteEnabled(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#1B4FD8]"
            />
            <div>
              <span className="block text-xs font-extrabold text-[#151B26]">
                Tampilkan Footnote Pengembang Etalase
              </span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-[#5F6A7B]">
                Menampilkan kredit SapaDidik &amp; tautan WA (081279260055) di
                bagian bawah etalase.
              </span>
            </div>
          </label>
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          data-testid="admin-save-catalog-promo-btn"
          disabled={saving || !isOnline}
          className="sdp-pressable inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1B4FD8] px-5 text-xs font-extrabold text-white hover:bg-[#163FB0] disabled:opacity-50 whitespace-nowrap"
        >
          <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{saving ? 'Menyimpan...' : 'Simpan Katalog & Pengumuman'}</span>
        </button>
      </div>
    </form>
  );
};
