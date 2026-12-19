import React, {useMemo, useState} from 'react';
import {
  Gamepad2,
  Link2,
  Megaphone,
  RotateCcw,
  Save,
} from 'lucide-react';
import {ALL_LOCAL_SVG_ASSETS} from '../../design/localShapes';
import type {
  AnnouncementTone,
  AppRemoteConfig,
} from '../config/remoteConfig';
import {
  TIER_LABELS,
  resolveGameCatalogItem,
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
}

const ALL_PHASES: EducationPhase[] = ['A', 'B', 'C', 'D', 'E', 'F'];

export const AdminTabCatalogPromo: React.FC<AdminTabCatalogPromoProps> = ({
  remoteConfig,
  isOnline,
  onSaveRemoteConfig,
}) => {
  const plugins = useMemo(() => gamePluginRegistry.getAll(), []);
  const [draftOverrides, setDraftOverrides] = useState<
    Record<string, GameCatalogOverride>
  >(remoteConfig.gameOverrides);

  const [annEnabled, setAnnEnabled] = useState(remoteConfig.announcementEnabled);
  const [annTitle, setAnnTitle] = useState(remoteConfig.announcementTitle);
  const [annMessage, setAnnMessage] = useState(remoteConfig.announcementMessage);
  const [annTone, setAnnTone] = useState<AnnouncementTone>(
    remoteConfig.announcementTone,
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

  const updateGameOverride = (
    pluginId: string,
    patch: Partial<GameCatalogOverride>,
  ) => {
    setDraftOverrides((prev) => ({
      ...prev,
      [pluginId]: {
        ...(prev[pluginId] ?? {}),
        ...patch,
      },
    }));
  };

  const resetGameOverride = (pluginId: string) => {
    setDraftOverrides((prev) => {
      const next = {...prev};
      delete next[pluginId];
      return next;
    });
  };

  const toggleGamePhase = (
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
  };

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

  return (
    <form
      onSubmit={handleSave}
      className="space-y-6"
      data-testid="admin-tab-catalog-promo"
    >
      {notice && (
        <div
          role="status"
          data-testid="admin-catalog-notice"
          className={`rounded-xl border px-4 py-3 text-xs font-bold ${
            notice.type === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* 1. Katalog Game (Remote Metadata Override over Plugin Registry) */}
      <section className="rounded-3xl border border-[#DFDCD4] bg-white p-5 shadow-xs md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] pb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#1B4FD8]">
              <Gamepad2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold text-[#151B26]">
                Manajer Katalog Game ({plugins.length} Modul Terdaftar)
              </h2>
              <p className="text-xs text-[#475569]">
                Atur judul, deskripsi, ikon, fase, urutan tampil, status
                (Aktif/Segera Hadir/Maintenance), dan Tier Minimum secara remote
                tanpa menyentuh kode game.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-5">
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

            return (
              <div
                key={plugin.id}
                data-testid={`admin-game-override-${plugin.id}`}
                className="rounded-2xl border border-[#DFDCD4] bg-[#F7F6F2] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFDCD4] pb-3">
                  <div className="min-w-0">
                    <p className="font-mono-data truncate text-[11px] font-bold text-[#475569]">
                      Plugin ID: {plugin.id}
                    </p>
                    <h3 className="text-sm font-extrabold text-[#151B26]">
                      {resolved.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => resetGameOverride(plugin.id)}
                    className="sdp-pressable inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-white px-3 text-xs font-bold text-[#334155] hover:bg-[#EFECE6]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset Default Modul</span>
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#334155]">
                      Judul Tampil di Hub IFP
                    </label>
                    <input
                      type="text"
                      data-testid={`admin-game-title-${plugin.id}`}
                      value={ov.title ?? resolved.title}
                      onChange={(e) =>
                        updateGameOverride(plugin.id, {title: e.target.value})
                      }
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-white px-3 text-sm font-semibold text-[#151B26]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#334155]">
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
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-white px-3 text-sm font-bold text-[#151B26]"
                    >
                      <option value="active">Aktif</option>
                      <option value="coming_soon">Segera Hadir</option>
                      <option value="maintenance">
                        Maintenance (Sembunyikan)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#334155]">
                      Tier Minimum Akses
                    </label>
                    <select
                      data-testid={`admin-game-mintier-${plugin.id}`}
                      value={resolved.minTier}
                      onChange={(e) =>
                        updateGameOverride(plugin.id, {
                          minTier: e.target.value as SubscriptionTier,
                        })
                      }
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-white px-3 text-sm font-bold text-[#151B26]"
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

                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="block text-xs font-bold text-[#334155]">
                      Deskripsi Singkat
                    </label>
                    <input
                      type="text"
                      value={ov.description ?? resolved.description}
                      onChange={(e) =>
                        updateGameOverride(plugin.id, {
                          description: e.target.value,
                        })
                      }
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-white px-3 text-sm text-[#151B26]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#334155]">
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
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-white px-3 text-sm font-bold text-[#151B26] tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#334155]">
                      Jenis Ikon
                    </label>
                    <select
                      value={resolved.iconType}
                      onChange={(e) =>
                        updateGameOverride(plugin.id, {
                          iconType: e.target.value as 'emoji' | 'svg' | 'url',
                        })
                      }
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-white px-3 text-sm font-bold text-[#151B26]"
                    >
                      <option value="emoji">Emoji</option>
                      <option value="svg">SVG Lokal</option>
                      <option value="url">URL Gambar</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#334155]">
                      Nilai Ikon ({resolved.iconType})
                    </label>
                    {resolved.iconType === 'svg' ? (
                      <select
                        value={resolved.iconValue}
                        onChange={(e) =>
                          updateGameOverride(plugin.id, {
                            iconValue: e.target.value,
                          })
                        }
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-white px-3 text-sm font-semibold text-[#151B26]"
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
                          updateGameOverride(plugin.id, {
                            iconValue: e.target.value,
                          })
                        }
                        placeholder={
                          resolved.iconType === 'emoji'
                            ? '🎯'
                            : 'https://...'
                        }
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-white px-3 text-sm text-[#151B26]"
                      />
                    )}
                  </div>

                  <div className="sm:col-span-2 lg:col-span-4">
                    <span className="block text-xs font-bold text-[#334155]">
                      Fase yang Didukung
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {ALL_PHASES.map((phase) => {
                        const checked = resolved.supportedPhases.includes(phase);
                        return (
                          <label
                            key={phase}
                            className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
                              checked
                                ? 'border-[#1B4FD8] bg-[#EEF2FF] text-[#1B4FD8]'
                                : 'border-[#DFDCD4] bg-white text-[#475569]'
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
                            <span>Fase {phase}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Banner Pengumuman & Link Bantuan / Checkout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-[#DFDCD4] bg-white p-5 shadow-xs md:p-6">
          <div className="flex items-center justify-between gap-3 border-b border-[#EFECE6] pb-4">
            <div className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-[#1B4FD8]" aria-hidden="true" />
              <h2 className="font-display text-base font-extrabold text-[#151B26]">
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

          <div className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-bold text-[#334155]">
                Gaya Warna Banner
              </label>
              <select
                value={annTone}
                onChange={(e) => setAnnTone(e.target.value as AnnouncementTone)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm font-bold text-[#151B26] focus:bg-white"
              >
                <option value="info">Informasi (Biru)</option>
                <option value="success">Promo / Pembaruan (Hijau)</option>
                <option value="warning">Pemberitahuan Penting (Kuning)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#334155]">
                Judul Pengumuman
              </label>
              <input
                type="text"
                data-testid="admin-announcement-title"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Misal: Promo Paket Sekolah Semester Genap"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm font-semibold text-[#151B26] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#334155]">
                Isi Pesan
              </label>
              <textarea
                rows={3}
                data-testid="admin-announcement-message"
                value={annMessage}
                onChange={(e) => setAnnMessage(e.target.value)}
                placeholder="Sampaikan informasi rilis game baru, jadwal maintenance, atau promo lisensi..."
                className="mt-1 w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] p-3 text-sm text-[#151B26] focus:bg-white"
              />
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-[#DFDCD4] bg-white p-5 shadow-xs md:p-6">
          <div className="flex items-center gap-2 border-b border-[#EFECE6] pb-4">
            <Link2 className="h-5 w-5 text-[#1B4FD8]" aria-hidden="true" />
            <h2 className="font-display text-base font-extrabold text-[#151B26]">
              Link Bantuan, Komunitas, &amp; Checkout
            </h2>
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-bold text-[#334155]">
                Link WhatsApp CS (https://wa.me/...)
              </label>
              <input
                type="url"
                value={waUrl}
                onChange={(e) => setWaUrl(e.target.value)}
                placeholder="https://wa.me/6281234567890"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm text-[#151B26] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#334155]">
                Link Grup Komunitas Guru
              </label>
              <input
                type="url"
                value={communityUrl}
                onChange={(e) => setCommunityUrl(e.target.value)}
                placeholder="https://chat.whatsapp.com/..."
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm text-[#151B26] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#334155]">
                Link Halaman Checkout Lisensi (Mayar / Lynk.id)
              </label>
              <input
                type="url"
                data-testid="admin-checkout-url"
                value={checkoutUrl}
                onChange={(e) => setCheckoutUrl(e.target.value)}
                placeholder="https://sapadidik.mayar.link/..."
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm text-[#151B26] focus:bg-white"
              />
            </div>
          </div>
        </section>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          data-testid="admin-save-catalog-promo-btn"
          disabled={saving || !isOnline}
          className="sdp-pressable inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#1B4FD8] px-6 text-sm font-extrabold text-white shadow-xs hover:bg-[#173FB3] disabled:opacity-50 whitespace-nowrap"
        >
          <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{saving ? 'Menyimpan...' : 'Simpan Katalog & Pengumuman'}</span>
        </button>
      </div>
    </form>
  );
};
