import React, {useEffect} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Flame,
  FolderOpen,
  Minus,
  Mountain,
  Play,
  Plus,
  Repeat,
  ShieldCheck,
  Sun,
  User,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {PHASE_LABELS, type EducationPhase, type QuestionPackRecord} from '../../sdk';
import {
  MILLIONAIRE_PRO_ASSETS,
  MILLIONAIRE_PRO_ATMOSPHERES,
  getAssetSrcWithFallback,
  type AtmospherePreference,
  type MillionaireProAssetKey,
} from './assets';
import {
  SUMMIT_ALTITUDE_MDPL,
  TIMER_SECONDS_OPTIONS,
  WRONG_PENALTY_SECONDS_OPTIONS,
  buildMountainLadder,
  formatAltitudeMdpl,
  normalizeWrongPenaltySeconds,
  type ConfirmationMode,
  type MillionaireProConfig,
  type MillionaireProPlayMode,
  type MillionaireProTimerOption,
  type TeamCompetitionMode,
} from './engine';
import {FeatureInfoTipButton} from './TouchTooltip';

export interface MillionaireProLobbyProps {
  activePack: QuestionPackRecord | null;
  availablePacks?: QuestionPackRecord[];
  onSelectPack?: (packId: string) => void;
  onCreateNewPack?: () => void;
  playableQuestionCount: number;
  skippedMultiSelectCount: number;
  loadingQuestions: boolean;
  config: MillionaireProConfig;
  failedAssets: ReadonlySet<MillionaireProAssetKey>;
  onAssetError: (key: MillionaireProAssetKey) => void;
  onChangeConfig: (next: MillionaireProConfig) => void;
  onStartGame: () => void;
  onExitToHub?: () => void;
  isLicensedOffline?: boolean;
  onRequireUpgrade?: () => void;
  compactLandscape?: boolean;
  isCompactPhone?: boolean;
}

const FRIENDLY_PHASE: Record<EducationPhase, string> = {
  A: 'Kls 1–2 SD',
  B: 'Kls 3–4 SD',
  C: 'Kls 5–6 SD',
  D: 'SMP',
  E: 'SMA E',
  F: 'SMA F',
};

const ATMOSPHERE_OPTIONS: ReadonlyArray<{
  id: AtmospherePreference;
  label: string;
}> = [
  {id: 'auto', label: 'Otomatis'},
  {id: 'pagi', label: 'Pagi'},
  {id: 'siang', label: 'Siang'},
  {id: 'senja', label: 'Senja'},
];

function cleanPackTitle(title: string): string {
  return title.replace(/\s*\(Fase\s+[A-F]\)\s*$/i, '').trim() || title;
}

export const MillionaireProLobby: React.FC<MillionaireProLobbyProps> = ({
  activePack,
  availablePacks = [],
  onSelectPack,
  onCreateNewPack,
  playableQuestionCount,
  skippedMultiSelectCount,
  loadingQuestions,
  config,
  failedAssets,
  onAssetError,
  onChangeConfig,
  onStartGame,
  onExitToHub,
  isLicensedOffline = true,
  onRequireUpgrade,
  compactLandscape = false,
  isCompactPhone = false,
}) => {
  const isMobileStickyLobby = compactLandscape || isCompactPhone;
  const compatiblePacks = availablePacks.filter(
    (pack) =>
      pack.supportedTypes.includes('pilihan_ganda') ||
      pack.supportedTypes.includes('boolean'),
  );
  const selectablePacks =
    compatiblePacks.length > 0 ? compatiblePacks : availablePacks;

  const canStart =
    !loadingQuestions && Boolean(activePack) && playableQuestionCount > 0;

  const previewLadder = buildMountainLadder(playableQuestionCount);
  const safeHavenLabels = previewLadder
    .filter((node) => node.isSafeHaven)
    .map((node) => `Pos ${node.level}`);

  const previewAtmosphereId =
    config.atmospherePreference === 'auto' ? 'pagi' : config.atmospherePreference;
  const atmosphereSpec = MILLIONAIRE_PRO_ATMOSPHERES[previewAtmosphereId];
  const bgSrc = getAssetSrcWithFallback(atmosphereSpec.assetKey, failedAssets);

  const redTeamName = config.teamNames?.[0] ?? 'Tim Merah';
  const blueTeamName = config.teamNames?.[1] ?? 'Tim Biru';
  const teamFlow: TeamCompetitionMode = config.teamCompetitionMode ?? 'turn_based';
  const isFastRace = config.playMode === 'local_teams' && teamFlow === 'fast_race';
  const isIndependentRace =
    config.playMode === 'local_teams' && teamFlow === 'independent_race';
  const wrongPenaltySec = normalizeWrongPenaltySeconds(config.wrongPenaltySeconds);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!canStart) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'BUTTON')
      ) {
        return;
      }
      if (e.key === 'Enter' && isLicensedOffline) {
        e.preventDefault();
        onStartGame();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canStart, isLicensedOffline, onStartGame]);

  // Guard: empty or incompatible pack (never starts with 0 playable questions)
  if (!loadingQuestions && (!activePack || playableQuestionCount === 0)) {
    return (
      <div
        data-testid="mp-incompatible-pack"
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-3xl p-4"
        style={{background: atmosphereSpec.fallbackGradient}}
      >
        <img
          src={bgSrc}
          alt={MILLIONAIRE_PRO_ASSETS[atmosphereSpec.assetKey].alt}
          referrerPolicy="no-referrer"
          onError={() => onAssetError(atmosphereSpec.assetKey)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          style={{filter: atmosphereSpec.imageFilter}}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-slate-950/55"
        />

        <section className="relative z-10 w-full max-w-xl rounded-3xl border-2 border-amber-300 bg-[#FFFDF7] p-6 text-center text-slate-900 shadow-2xl sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <AlertCircle className="h-9 w-9" aria-hidden="true" />
          </div>
          <h2 className="font-display mt-4 text-xl font-extrabold text-slate-900 sm:text-2xl">
            {skippedMultiSelectCount > 0
              ? 'Paket Khusus PG Kompleks (Multi-Centang)'
              : 'Paket Soal Belum Siap untuk Ekspedisi'}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {activePack
              ? skippedMultiSelectCount > 0
                ? `Paket "${cleanPackTitle(activePack.title)}" berisi ${skippedMultiSelectCount} soal Pilihan Ganda Kompleks. Puncak Juara Ilmu Pro menggunakan Pilihan Ganda tunggal atau Benar/Salah. Pilih paket lain di bawah untuk memulai.`
                : `Paket "${cleanPackTitle(activePack.title)}" belum memiliki soal Pilihan Ganda tunggal atau Benar/Salah.`
              : 'Pilih paket soal Pilihan Ganda atau Benar/Salah untuk memulai Puncak Juara Ilmu Pro.'}
          </p>

          {selectablePacks.length > 0 && onSelectPack && (
            <div className="mt-5 text-left">
              <label
                htmlFor="mp-incompatible-pack-select"
                className="block text-xs font-extrabold text-slate-700"
              >
                Pilih Paket Soal Tersedia
              </label>
              <select
                id="mp-incompatible-pack-select"
                data-testid="lobby-pack-select"
                value={activePack?.id ?? ''}
                onChange={(e) => onSelectPack(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border-2 border-amber-300 bg-white px-3.5 text-sm font-bold text-slate-900"
              >
                {selectablePacks.map((pack) => (
                  <option key={pack.id} value={pack.id}>
                    {cleanPackTitle(pack.title)} · {FRIENDLY_PHASE[pack.phase]} ·{' '}
                    {pack.itemCount} soal
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {onCreateNewPack && (
              <button
                type="button"
                data-testid="lobby-create-pack-btn"
                onClick={onCreateNewPack}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 text-sm font-extrabold text-slate-950 hover:bg-amber-400"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Buat Paket Soal Baru</span>
              </button>
            )}
            {onExitToHub && (
              <button
                type="button"
                data-testid="mp-back-to-hub-btn"
                onClick={onExitToHub}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-slate-300 bg-white px-5 text-sm font-bold text-slate-800 hover:bg-slate-50"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Kembali ke Beranda</span>
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div
      data-testid="mp-lobby"
      data-compact-landscape={compactLandscape ? 'true' : 'false'}
      className={`relative flex min-h-0 flex-1 flex-col items-center justify-start overflow-y-auto rounded-3xl ${
        compactLandscape
          ? 'px-2 py-2'
          : 'px-3 py-4 sm:justify-center sm:px-6 sm:py-5'
      }`}
      style={{background: atmosphereSpec.fallbackGradient}}
    >
      {/* Dynamic Atmosphere Backdrop with Offline Fallback */}
      <img
        src={bgSrc}
        alt={MILLIONAIRE_PRO_ASSETS[atmosphereSpec.assetKey].alt}
        referrerPolicy="no-referrer"
        onError={() => onAssetError(atmosphereSpec.assetKey)}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-all duration-500"
        style={{filter: atmosphereSpec.imageFilter}}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{background: atmosphereSpec.skyScrimGradient}}
      />

      <div className="relative z-10 w-full max-w-5xl">
        {/* Main Split Lobby Container: Brand Hero Left + Clean Setup Right */}
        <section
          className={`grid grid-cols-1 border-2 border-amber-300/90 bg-[#FFFDF7]/95 text-slate-900 shadow-2xl backdrop-blur-md lg:grid-cols-12 ${
            compactLandscape
              ? 'overflow-visible rounded-2xl'
              : isCompactPhone
                ? 'overflow-visible rounded-3xl'
                : 'overflow-hidden rounded-3xl'
          }`}
        >
          {/* Left Visual Identity Panel (Slim Horizontal Bar on Mobile Landscape, Full Crest Hero on Portrait/Desktop) */}
          <div
            className={`relative flex bg-gradient-to-b from-sky-900 via-slate-900 to-emerald-950 text-white lg:col-span-4 ${
              compactLandscape
                ? 'flex-row items-center justify-between gap-3 rounded-t-2xl px-3.5 py-2 text-left'
                : isCompactPhone
                  ? 'flex-row items-center justify-between gap-3 rounded-t-3xl px-4 py-3 text-left'
                  : 'flex-col items-center justify-between p-5 text-center lg:p-6'
            }`}
          >
            <div
              className={`flex items-center ${
                isMobileStickyLobby ? 'min-w-0 flex-row gap-2.5' : 'flex-col'
              }`}
            >
              <img
                src={getAssetSrcWithFallback('logoPro', failedAssets)}
                alt={MILLIONAIRE_PRO_ASSETS.logoPro.alt}
                referrerPolicy="no-referrer"
                onError={() => onAssetError('logoPro')}
                className={
                  compactLandscape
                    ? 'h-11 w-11 shrink-0 object-contain drop-shadow-md'
                    : isCompactPhone
                      ? 'h-14 w-14 shrink-0 object-contain drop-shadow-md'
                      : 'h-28 w-28 object-contain drop-shadow-lg sm:h-32 sm:w-32'
                }
              />
              <div className="min-w-0">
                <h2
                  className={`font-display font-extrabold tracking-tight text-amber-200 ${
                    compactLandscape
                      ? 'truncate text-base leading-tight'
                      : isCompactPhone
                        ? 'truncate text-lg leading-tight'
                        : 'mt-2 text-xl sm:text-2xl'
                  }`}
                >
                  Puncak Juara Ilmu Pro
                </h2>
                <p
                  className={`font-semibold text-sky-100 ${
                    isMobileStickyLobby ? 'mt-0.5 truncate text-[11px]' : 'mt-1 text-xs'
                  }`}
                >
                  Ekspedisi Mahameru · {formatAltitudeMdpl(SUMMIT_ALTITUDE_MDPL)}
                </p>
              </div>
            </div>

            <img
              src={getAssetSrcWithFallback('mascotDuo', failedAssets)}
              alt={MILLIONAIRE_PRO_ASSETS.mascotDuo.alt}
              referrerPolicy="no-referrer"
              onError={() => onAssetError('mascotDuo')}
              className="mt-3 hidden h-44 w-44 object-contain drop-shadow-xl lg:block"
            />

            <div
              className={`flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-semibold text-amber-100/90 ${
                isMobileStickyLobby
                  ? 'shrink-0 justify-end text-right text-[11px]'
                  : 'mt-3 justify-center gap-x-2 text-xs'
              }`}
            >
              <span>{previewLadder.length} Pos</span>
              <span aria-hidden="true">·</span>
              <span>
                {safeHavenLabels.length > 0
                  ? `Aman: ${safeHavenLabels.join(' & ')}`
                  : 'Mode Kilat'}
              </span>
            </div>
          </div>

          {/* Right Configuration Controls */}
          <div
            className={`flex flex-col justify-between lg:col-span-8 ${
              compactLandscape ? 'p-3' : 'p-4 sm:p-6'
            }`}
          >
            <div className={compactLandscape ? 'space-y-3' : 'space-y-4'}>
              {/* Row 1: Pack Selector */}
              <div className="flex flex-col gap-2.5 border-b border-amber-200/80 pb-4 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="mp-lobby-pack-select"
                    className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700"
                  >
                    <FolderOpen className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                    <span>
                      Paket Soal Aktif (
                      {loadingQuestions
                        ? 'memuat...'
                        : `${playableQuestionCount} soal siap${
                            skippedMultiSelectCount > 0
                              ? ` · ${skippedMultiSelectCount} PG Kompleks dilewati`
                              : ''
                          }`}
                      )
                    </span>
                  </label>

                  {selectablePacks.length > 0 && onSelectPack ? (
                    <select
                      id="mp-lobby-pack-select"
                      data-testid="lobby-pack-select"
                      value={activePack?.id ?? ''}
                      onChange={(e) => onSelectPack(e.target.value)}
                      className="mt-1.5 min-h-[48px] w-full rounded-xl border-2 border-amber-300 bg-white px-3.5 text-sm font-extrabold text-slate-900 focus:border-amber-500 focus:outline-none"
                    >
                      {selectablePacks.map((pack) => (
                        <option key={pack.id} value={pack.id}>
                          {cleanPackTitle(pack.title)} · {FRIENDLY_PHASE[pack.phase]} ·{' '}
                          {pack.subject}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="mt-1.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-3 text-sm font-extrabold text-slate-900">
                      {activePack
                        ? `${cleanPackTitle(activePack.title)} · ${PHASE_LABELS[activePack.phase]}`
                        : 'Memuat paket soal...'}
                    </p>
                  )}
                </div>

                {onCreateNewPack && (
                  <button
                    type="button"
                    data-testid="lobby-create-pack-btn"
                    onClick={onCreateNewPack}
                    className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-xl border-2 border-amber-300 bg-amber-50 px-4 text-sm font-extrabold text-amber-950 hover:bg-amber-100 whitespace-nowrap"
                  >
                    <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Paket Baru</span>
                  </button>
                )}
              </div>

              {/* Row 2: Play Mode (2 Tim vs Solo) & Optional Team Names */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <span className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                    <Users className="h-4 w-4 text-blue-600" aria-hidden="true" />
                    <span>Mode Ekspedisi</span>
                  </span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {(
                      [
                        {id: 'local_teams', label: '2 Tim Lokal', icon: Users},
                        {id: 'solo', label: 'Solo Pendaki', icon: User},
                      ] as Array<{
                        id: MillionaireProPlayMode;
                        label: string;
                        icon: typeof Users;
                      }>
                    ).map((mode) => {
                      const active = config.playMode === mode.id;
                      const Icon = mode.icon;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          data-testid={`mp-mode-${mode.id}`}
                          aria-pressed={active}
                          onClick={() =>
                            onChangeConfig({
                              ...config,
                              playMode: mode.id,
                              teamNames:
                                mode.id === 'solo'
                                  ? ['Pendaki Solo', 'Puncak Mahameru']
                                  : [
                                      redTeamName === 'Pendaki Solo'
                                        ? 'Tim Merah'
                                        : redTeamName,
                                      blueTeamName === 'Puncak Mahameru'
                                        ? 'Tim Biru'
                                        : blueTeamName,
                                    ],
                            })
                          }
                          className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border-2 px-3 text-xs font-extrabold transition-colors sm:text-sm ${
                            active
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="whitespace-nowrap">{mode.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Confirmation Mode / Race Speed Indicator */}
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    <span>
                      {isIndependentRace
                        ? 'Aturan Balap Puncak'
                        : isFastRace
                          ? 'Kunci Jawaban (Adu Rebutan)'
                          : 'Konfirmasi Jawaban'}
                    </span>
                    <FeatureInfoTipButton tipKey="confirmation" />
                  </div>
                  {isIndependentRace ? (
                    <div className="mt-1.5 flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-orange-300 bg-orange-50 px-3 text-xs font-extrabold text-orange-950">
                      <Flame className="h-4 w-4 shrink-0 text-orange-600" aria-hidden="true" />
                      <span>Soal mandiri · Tercepat sampai Puncak menang!</span>
                    </div>
                  ) : isFastRace ? (
                    <div className="mt-1.5 flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-amber-300 bg-amber-50 px-3 text-xs font-extrabold text-amber-950">
                      <Zap className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                      <span>Kunci otomatis 1× sentuh (tercepat langsung dikunci)</span>
                    </div>
                  ) : (
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      {(
                        [
                          {id: 'confirm', label: 'Kunci (Yakin?)'},
                          {id: 'direct', label: 'Langsung 1×'},
                        ] as Array<{id: ConfirmationMode; label: string}>
                      ).map((item) => {
                        const active = config.confirmationMode === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            data-testid={`mp-confirm-${item.id}`}
                            aria-pressed={active}
                            onClick={() =>
                              onChangeConfig({...config, confirmationMode: item.id})
                            }
                            className={`flex min-h-[48px] items-center justify-center rounded-xl border-2 px-3 text-xs font-extrabold transition-colors sm:text-sm ${
                              active
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300'
                            }`}
                          >
                            <span className="whitespace-nowrap">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* 2-Team Competition Format (Bergantian vs Adu Rebutan vs Balap Puncak) & Team Names */}
              {config.playMode === 'local_teams' && (
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                      <Zap className="h-4 w-4 text-amber-600" aria-hidden="true" />
                      <span>Format Adu 2 Tim</span>
                      <FeatureInfoTipButton tipKey="teamFlow" />
                    </div>
                    <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {(
                        [
                          {
                            id: 'turn_based',
                            label: 'Bergantian',
                            hint: 'Giliran satu per satu',
                            icon: Repeat,
                          },
                          {
                            id: 'fast_race',
                            label: 'Adu Rebutan',
                            hint: '1 soal rebutan + rebut',
                            icon: Zap,
                          },
                          {
                            id: 'independent_race',
                            label: 'Balap Puncak',
                            hint: 'Balap mandiri ke puncak',
                            icon: Flame,
                          },
                        ] as Array<{
                          id: TeamCompetitionMode;
                          label: string;
                          hint: string;
                          icon: typeof Zap;
                        }>
                      ).map((item) => {
                        const active = teamFlow === item.id;
                        const Icon = item.icon;
                        const activeClass =
                          item.id === 'independent_race'
                            ? 'border-orange-600 bg-orange-600 text-white'
                            : item.id === 'fast_race'
                              ? 'border-amber-500 bg-amber-500 text-slate-950'
                              : 'border-indigo-600 bg-indigo-600 text-white';
                        const activeHintClass =
                          item.id === 'fast_race'
                            ? 'text-slate-900/80'
                            : item.id === 'independent_race'
                              ? 'text-orange-100'
                              : 'text-indigo-100';
                        return (
                          <button
                            key={item.id}
                            type="button"
                            data-testid={`mp-team-flow-${item.id}`}
                            aria-pressed={active}
                            onClick={() =>
                              onChangeConfig({
                                ...config,
                                teamCompetitionMode: item.id,
                              })
                            }
                            className={`flex min-h-[52px] items-center gap-2 rounded-xl border-2 px-3 py-2 text-left transition-colors ${
                              active
                                ? activeClass
                                : 'border-slate-200 bg-white text-slate-700 hover:border-amber-300'
                            }`}
                          >
                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <div className="min-w-0">
                              <p className="text-xs font-black leading-tight sm:text-sm">
                                {item.label}
                              </p>
                              <p
                                className={`truncate text-[11px] font-semibold ${
                                  active ? activeHintClass : 'text-slate-500'
                                }`}
                              >
                                {item.hint}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="flex items-center gap-2 rounded-xl border-2 border-red-200 bg-red-50/70 px-3 py-1.5">
                    <img
                      src={getAssetSrcWithFallback('crestRed', failedAssets)}
                      alt={MILLIONAIRE_PRO_ASSETS.crestRed.alt}
                      referrerPolicy="no-referrer"
                      onError={() => onAssetError('crestRed')}
                      className="h-9 w-9 shrink-0 object-contain"
                    />
                    <input
                      type="text"
                      aria-label="Nama Tim Merah"
                      data-testid="mp-team-red-input"
                      maxLength={24}
                      value={redTeamName}
                      onChange={(e) =>
                        onChangeConfig({
                          ...config,
                          teamNames: [e.target.value, blueTeamName],
                        })
                      }
                      placeholder="Tim Merah"
                      className="min-h-[40px] w-full bg-transparent text-sm font-extrabold text-red-950 placeholder:text-red-400 focus:outline-none"
                    />
                  </label>

                  <label className="flex items-center gap-2 rounded-xl border-2 border-blue-200 bg-blue-50/70 px-3 py-1.5">
                    <img
                      src={getAssetSrcWithFallback('crestBlue', failedAssets)}
                      alt={MILLIONAIRE_PRO_ASSETS.crestBlue.alt}
                      referrerPolicy="no-referrer"
                      onError={() => onAssetError('crestBlue')}
                      className="h-9 w-9 shrink-0 object-contain"
                    />
                    <input
                      type="text"
                      aria-label="Nama Tim Biru"
                      data-testid="mp-team-blue-input"
                      maxLength={24}
                      value={blueTeamName}
                      onChange={(e) =>
                        onChangeConfig({
                          ...config,
                          teamNames: [redTeamName, e.target.value],
                        })
                      }
                      placeholder="Tim Biru"
                      className="min-h-[40px] w-full bg-transparent text-sm font-extrabold text-blue-950 placeholder:text-blue-400 focus:outline-none"
                    />
                  </label>
                  </div>
                </div>
              )}

              {/* Row 3: Timer (or Wrong-Answer Penalty in Balap Puncak) + Atmosphere Preset */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {isIndependentRace ? (
                  <div data-testid="mp-penalty-config">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                        <Clock className="h-4 w-4 text-rose-600" aria-hidden="true" />
                        <span>Penalti Salah (Kunci Tim)</span>
                        <FeatureInfoTipButton tipKey="timerOrPenalty" />
                      </div>
                      <span className="font-mono text-xs font-black text-rose-700 tabular-nums">
                        {wrongPenaltySec} detik
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <div className="grid flex-1 grid-cols-4 gap-1.5">
                        {WRONG_PENALTY_SECONDS_OPTIONS.map((sec) => {
                          const active = wrongPenaltySec === sec;
                          return (
                            <button
                              key={sec}
                              type="button"
                              data-testid={`mp-penalty-${sec}`}
                              aria-pressed={active}
                              onClick={() =>
                                onChangeConfig({
                                  ...config,
                                  wrongPenaltySeconds: sec,
                                })
                              }
                              className={`flex min-h-[44px] items-center justify-center rounded-xl border-2 px-1 text-xs font-extrabold transition-colors ${
                                active
                                  ? 'border-rose-600 bg-rose-600 text-white'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-rose-300'
                              }`}
                            >
                              {sec}d
                            </button>
                          );
                        })}
                      </div>
                      <div
                        className="flex shrink-0 items-center overflow-hidden rounded-xl border-2 border-slate-200 bg-white"
                        aria-label="Atur detik penalti manual"
                      >
                        <button
                          type="button"
                          data-testid="mp-penalty-dec"
                          aria-label="Kurangi 1 detik penalti"
                          disabled={wrongPenaltySec <= 1}
                          onClick={() =>
                            onChangeConfig({
                              ...config,
                              wrongPenaltySeconds: Math.max(1, wrongPenaltySec - 1),
                            })
                          }
                          className="flex h-[40px] w-9 items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-35"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          data-testid="mp-penalty-inc"
                          aria-label="Tambah 1 detik penalti"
                          disabled={wrongPenaltySec >= 15}
                          onClick={() =>
                            onChangeConfig({
                              ...config,
                              wrongPenaltySeconds: Math.min(15, wrongPenaltySec + 1),
                            })
                          }
                          className="flex h-[40px] w-9 items-center justify-center border-l border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-35"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                      <Clock className="h-4 w-4 text-sky-600" aria-hidden="true" />
                      <span>Timer Per Soal</span>
                      <FeatureInfoTipButton tipKey="timerOrPenalty" />
                    </div>
                    <div className="mt-1.5 grid grid-cols-5 gap-1.5">
                      {TIMER_SECONDS_OPTIONS.map((sec: MillionaireProTimerOption) => {
                        const active = config.timerSeconds === sec;
                        return (
                          <button
                            key={sec}
                            type="button"
                            data-testid={`mp-timer-${sec}`}
                            aria-pressed={active}
                            onClick={() =>
                              onChangeConfig({...config, timerSeconds: sec})
                            }
                            className={`flex min-h-[44px] items-center justify-center rounded-xl border-2 px-1 text-xs font-extrabold transition-colors ${
                              active
                                ? 'border-sky-600 bg-sky-600 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300'
                            }`}
                          >
                            {sec === 0 ? 'Off' : `${sec}d`}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                    <Sun className="h-4 w-4 text-amber-600" aria-hidden="true" />
                    <span>Suasana Arena</span>
                    <FeatureInfoTipButton tipKey="atmosphere" />
                  </div>
                  <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                    {ATMOSPHERE_OPTIONS.map((opt) => {
                      const active = config.atmospherePreference === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-testid={`mp-atmo-${opt.id}`}
                          aria-pressed={active}
                          onClick={() =>
                            onChangeConfig({
                              ...config,
                              atmospherePreference: opt.id,
                            })
                          }
                          className={`flex min-h-[44px] items-center justify-center rounded-xl border-2 px-1 text-xs font-extrabold transition-colors ${
                            active
                              ? 'border-amber-500 bg-amber-500 text-slate-950'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-amber-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Actions (Sticky Bottom Launch Bar on Mobile Phones for 1-Tap Start) */}
            <div
              data-testid="mp-lobby-footer-actions"
              className={`flex border-t border-amber-200/80 ${
                isMobileStickyLobby
                  ? compactLandscape
                    ? 'sticky bottom-0 z-20 -mx-3 -mb-3 mt-3 flex-row items-center justify-between gap-2 rounded-b-2xl bg-[#FFFDF7]/96 px-3 py-2 shadow-[0_-6px_16px_rgba(15,23,42,0.08)] backdrop-blur-md'
                    : 'sticky bottom-0 z-20 -mx-4 -mb-4 mt-4 flex-col gap-2 rounded-b-3xl bg-[#FFFDF7]/96 px-4 py-3 shadow-[0_-6px_16px_rgba(15,23,42,0.08)] backdrop-blur-md sm:flex-row sm:items-center sm:justify-between'
                  : 'mt-5 flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="mp-lobby-sfx-toggle"
                  aria-pressed={config.sfxEnabled}
                  onClick={() =>
                    onChangeConfig({...config, sfxEnabled: !config.sfxEnabled})
                  }
                  style={{touchAction: 'manipulation'}}
                  className={`inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white font-extrabold text-slate-700 hover:bg-slate-50 ${
                    compactLandscape
                      ? 'min-h-[38px] px-2.5 text-[11px]'
                      : 'min-h-[44px] px-3 text-xs'
                  }`}
                >
                  {config.sfxEnabled ? (
                    <Volume2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  )}
                  <span>{config.sfxEnabled ? 'Suara Aktif' : 'Suara Bisu'}</span>
                </button>

                <span
                  className={`inline-flex items-center gap-1 font-semibold text-slate-500 ${
                    compactLandscape ? 'text-[11px]' : 'text-xs'
                  }`}
                >
                  <Mountain className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                  <span>
                    {isMobileStickyLobby
                      ? `${previewLadder.length} Pos · Mode lanskap otomatis`
                      : 'Tangga dinamis otomatis · Offline-first'}
                  </span>
                </span>
              </div>

              {!isLicensedOffline ? (
                <button
                  type="button"
                  data-testid="mp-upgrade-required-btn"
                  onClick={() => onRequireUpgrade?.()}
                  style={{touchAction: 'manipulation'}}
                  className={`inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-900 font-display font-extrabold text-amber-300 shadow-md transition-colors hover:bg-slate-800 ${
                    compactLandscape
                      ? 'min-h-[42px] shrink-0 px-5 text-sm'
                      : 'min-h-[54px] w-full px-7 text-base sm:w-auto sm:min-w-[230px]'
                  }`}
                >
                  <span>Aktifkan Lisensi Pro</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="mp-start-btn"
                  data-start="true"
                  disabled={!canStart}
                  onClick={onStartGame}
                  style={{touchAction: 'manipulation'}}
                  className={`inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-amber-400 to-amber-500 font-display font-extrabold text-slate-950 shadow-md transition-transform hover:from-amber-300 hover:to-amber-400 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 ${
                    compactLandscape
                      ? 'min-h-[42px] shrink-0 px-5 text-sm'
                      : 'min-h-[54px] w-full px-7 text-base sm:w-auto sm:min-w-[230px]'
                  }`}
                >
                  <Play className="h-4 w-4 fill-current sm:h-5 sm:w-5" aria-hidden="true" />
                  <span>Mulai Ekspedisi</span>
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
