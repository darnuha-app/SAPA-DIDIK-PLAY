import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  getQuestionItemsByPack,
  recordToUniversalItem,
  saveSessionScore,
  type EducationPhase,
  type GameStagePluginProps,
} from '../../sdk';
import {ArenaCanvas} from './ArenaCanvas';
import {
  type LoadedGhostHunterAssets,
  preloadGhostHunterAssets,
} from './assetManifest';
import {ghostHunterAudio} from './audio';
import {
  createDefaultSessionConfig,
  createGhostHunterEngineState,
  pauseGame,
  resumeGame,
  returnToLobby,
  startMatch,
  submitPlayerAnswer,
} from './engine';
import {LobbyScreen} from './LobbyScreen';
import {PlayerKeypad} from './PlayerKeypad';
import {convertPackItemsToGhostQuestions} from './questionGenerator';
import {SummaryModal} from './SummaryModal';
import {
  NUMBER_GHOST_HUNTER_GAME_ID,
  type GhostHunterEngineState,
  type GhostHunterQuestion,
  type GhostHunterSessionConfig,
} from './types';

function difficultyToPhase(
  diff: GhostHunterSessionConfig['difficulty'],
): EducationPhase {
  if (diff === 'sd_awal') return 'A';
  if (diff === 'sd_lanjut') return 'C';
  if (diff === 'smp') return 'D';
  return 'F';
}

/**
 * Full playable flagship plugin: Pemburu Hantu Angka (Pemburu Cahaya Nusantara).
 * Connects 2.5D Lobby -> 60fps Canvas Arena + 1-4P Multi-Touch Keypad -> Podium Summary.
 */
export const NumberGhostHunterGame: React.FC<GameStagePluginProps> = ({
  activePack,
  childTouchZone,
  teacherProfile,
  onDataMutated,
  onExitToHub,
  initialPlayMode,
}) => {
  const initialMode = initialPlayMode === 'local_teams' ? 'duet' : 'solo';

  const [config, setConfig] = useState<GhostHunterSessionConfig>(() =>
    createDefaultSessionConfig({
      matchMode: initialMode,
      playerCount: initialMode === 'duet' ? 2 : 1,
      sdFriendlyMode: true,
    }),
  );

  const [packQuestions, setPackQuestions] = useState<GhostHunterQuestion[]>([]);
  const [preloadStatus, setPreloadStatus] = useState({loaded: 0, total: 18});
  const [, setHudTick] = useState<number>(0);

  const engineRef = useRef<GhostHunterEngineState>(
    createGhostHunterEngineState(config),
  );
  const assetsRef = useRef<LoadedGhostHunterAssets | null>(null);
  const savedMatchKeyRef = useRef<string | null>(null);
  const autostartDoneRef = useRef<boolean>(false);

  const bumpHud = useCallback(() => {
    setHudTick((t) => (t + 1) % 1000000);
  }, []);

  // 1. Preload all 18 studio assets once
  useEffect(() => {
    let active = true;
    void preloadGhostHunterAssets((loaded, total) => {
      if (active) setPreloadStatus({loaded, total});
    }).then((loadedAssets) => {
      if (active) {
        assetsRef.current = loadedAssets;
        bumpHud();
      }
    });
    return () => {
      active = false;
    };
  }, [bumpHud]);

  // 2. Load compatible PG / Boolean questions from active Bank Soal pack (optional dual-source)
  useEffect(() => {
    let active = true;
    if (!activePack) {
      setPackQuestions([]);
      return;
    }
    void getQuestionItemsByPack(activePack.id)
      .then((records) => {
        if (!active) return;
        const universals = records.map(recordToUniversalItem);
        const converted = convertPackItemsToGhostQuestions(universals, 2026);
        setPackQuestions(converted);
        engineRef.current.packQuestionPool = converted;
      })
      .catch(() => {
        if (active) setPackQuestions([]);
      });
    return () => {
      active = false;
    };
  }, [activePack]);

  // 3. Sync local audio toggle
  useEffect(() => {
    ghostHunterAudio.setLocalEnabled(config.audioEnabled);
  }, [config.audioEnabled]);

  const handleStartMatch = useCallback(
    (overrideConfig?: GhostHunterSessionConfig) => {
      const nextCfg = overrideConfig ?? config;
      savedMatchKeyRef.current = null;
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      startMatch(engineRef.current, nextCfg, packQuestions);
      bumpHud();
    },
    [config, packQuestions, bumpHud],
  );

  // 4. Support `?autostart=1` query param for instant launch / verification
  useEffect(() => {
    if (autostartDoneRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      autostartDoneRef.current = true;
      handleStartMatch();
    }
  }, [handleStartMatch]);

  const engine = engineRef.current;

  // 5. Mirror global state to `document.body.dataset.state` cleanly
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const mapped =
      engine.phase === 'LOBBY'
        ? 'title'
        : engine.phase === 'PAUSED'
          ? 'paused'
          : engine.phase === 'SUMMARY'
            ? 'gameover'
            : 'playing';
    document.body.dataset.state = mapped;
    return () => {
      delete document.body.dataset.state;
    };
  }, [engine.phase]);

  // 6. Save completed match score once to IndexedDB via SDK
  useEffect(() => {
    if (engine.phase !== 'SUMMARY' || !engine.summary) return;
    const matchKey = `${engine.seed}-${engine.elapsedPlayMs}-${engine.totalGhostsSealed}`;
    if (savedMatchKeyRef.current === matchKey) return;
    savedMatchKeyRef.current = matchKey;

    const s = engine.summary;
    const p1 = s.rankings[0];
    const p2 = s.rankings[1];
    const totalCorrect = engine.players.reduce((acc, p) => acc + p.correctCount, 0);
    const totalWrong = engine.players.reduce((acc, p) => acc + p.wrongCount, 0);
    const totalTimeout = engine.players.reduce((acc, p) => acc + p.timeoutCount, 0);

    void saveSessionScore({
      id: `ngh-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      game_id: NUMBER_GHOST_HUNTER_GAME_ID,
      package_id:
        engine.config.questionSource === 'question_pack' && activePack
          ? activePack.id
          : 'built_in_math_17',
      grade:
        teacherProfile.gradeLevel ||
        teacherProfile.activeClassName ||
        engine.config.difficulty.toUpperCase(),
      phase:
        engine.config.questionSource === 'question_pack' && activePack
          ? activePack.phase
          : difficultyToPhase(engine.config.difficulty),
      subject:
        engine.config.questionSource === 'question_pack' && activePack
          ? activePack.subject
          : 'Matematika',
      team_names: [p1?.name ?? 'Pemburu 1', p2?.name ?? 'Hutan Nusantara'],
      team_size: engine.players.length,
      target_steps: engine.totalWaves ?? engine.wave,
      turn_mode: engine.config.matchMode,
      correct_count: totalCorrect,
      incorrect_count: totalWrong,
      timeout_count: totalTimeout,
      final_position: s.totalTeamScore,
      winner: s.victory ? 'left' : 'right',
      duration: Math.max(1, Math.round(s.durationMs / 1000)),
      completed_at: Date.now(),
      synced: false,
    })
      .then(() => onDataMutated())
      .catch(() => {
        // Non-blocking persistence fallback
      });
  }, [
    engine.phase,
    engine.summary,
    engine.seed,
    engine.elapsedPlayMs,
    engine.totalGhostsSealed,
    engine.players,
    engine.config,
    engine.totalWaves,
    engine.wave,
    activePack,
    teacherProfile,
    onDataMutated,
  ]);

  const handleSelectOption = useCallback(
    (playerIndex: number, optionIndex: number) => {
      ghostHunterAudio.unlock();
      const res = submitPlayerAnswer(engineRef.current, playerIndex, optionIndex);
      if (res.accepted) {
        bumpHud();
      }
    },
    [bumpHud],
  );

  const handlePauseToggle = useCallback(() => {
    const st = engineRef.current;
    if (st.phase === 'PAUSED') {
      resumeGame(st);
    } else if (
      st.phase === 'WAVE_ACTIVE' ||
      st.phase === 'COUNTDOWN' ||
      st.phase === 'WAVE_CLEAR'
    ) {
      pauseGame(st);
    }
    bumpHud();
  }, [bumpHud]);

  const handleBackToLobby = useCallback(() => {
    returnToLobby(engineRef.current);
    bumpHud();
  }, [bumpHud]);

  // 7. Global Keyboard Controls (Enter/Space start, Esc/P pause, 1-4 / A-D Solo answer)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      const st = engineRef.current;
      if (st.phase === 'LOBBY') {
        if (e.key === 'Enter') {
          e.preventDefault();
          ghostHunterAudio.unlock();
          handleStartMatch();
        }
        return;
      }

      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        if (st.phase !== 'SUMMARY') {
          e.preventDefault();
          handlePauseToggle();
        }
        return;
      }

      if (st.phase === 'WAVE_ACTIVE' && st.config.matchMode === 'solo') {
        const keyMap: Record<string, number> = {
          '1': 0,
          '2': 1,
          '3': 2,
          '4': 3,
          a: 0,
          b: 1,
          c: 2,
          d: 3,
        };
        const idx = keyMap[e.key.toLowerCase()];
        if (idx !== undefined) {
          e.preventDefault();
          handleSelectOption(0, idx);
        }
      } else if (st.phase === 'WAVE_ACTIVE' && st.config.matchMode === 'duet') {
        const p1Map: Record<string, number> = {'1': 0, '2': 1, '3': 2, '4': 3};
        const p2Map: Record<string, number> = {'7': 0, '8': 1, '9': 2, '0': 3};
        const p1Idx = p1Map[e.key];
        if (p1Idx !== undefined) {
          e.preventDefault();
          handleSelectOption(0, p1Idx);
          return;
        }
        const p2Idx = p2Map[e.key];
        if (p2Idx !== undefined) {
          e.preventDefault();
          handleSelectOption(1, p2Idx);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStartMatch, handlePauseToggle, handleSelectOption]);

  // === RENDER STATE 1: LOBBY ===
  if (engine.phase === 'LOBBY') {
    return (
      <LobbyScreen
        config={config}
        onConfigChange={setConfig}
        onStartGame={() => handleStartMatch()}
        activePackTitle={activePack?.title ?? null}
        compatiblePackCount={packQuestions.length}
        preloadCount={preloadStatus.loaded}
        preloadTotal={preloadStatus.total}
        childTouchZone={childTouchZone}
        onExitToHub={onExitToHub}
      />
    );
  }

  // === RENDER STATE 2: SUMMARY ===
  if (engine.phase === 'SUMMARY' && engine.summary) {
    return (
      <SummaryModal
        summary={engine.summary}
        onPlayAgain={() => handleStartMatch()}
        onBackToLobby={handleBackToLobby}
        onExitToHub={onExitToHub}
      />
    );
  }

  // === RENDER STATE 3: LIVE ARENA (COUNTDOWN / WAVE_ACTIVE / WAVE_CLEAR / PAUSED) ===
  const isCoop = engine.config.matchMode === 'coop';
  const isSolo = engine.config.matchMode === 'solo';
  const playerCount = engine.players.length;
  const beaconSec = (engine.beaconActiveRemainingMs / 1000).toFixed(1);

  return (
    <section
      data-testid="number-ghost-hunter-arena"
      data-game-phase={engine.phase}
      className={`relative flex h-full min-h-0 w-full flex-1 flex-col gap-1.5 overflow-hidden rounded-2xl border border-amber-400/30 bg-[#040C1B] p-1.5 text-slate-100 shadow-2xl sm:gap-2 sm:p-2.5 [@media(max-height:740px)]:gap-1.5 [@media(max-height:740px)]:p-1.5 ${
        childTouchZone ? '[@media(min-height:860px)]:pt-8' : ''
      }`}
    >
      {/* Compact World-Matched Top Perimeter HUD */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/20 bg-[#08172C] px-2.5 py-1 sm:px-3 sm:py-1.5 [@media(max-height:740px)]:py-1">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums sm:gap-3 sm:text-sm">
          <span className="font-display font-black text-amber-200 whitespace-nowrap">
            GELOMBANG {engine.wave}
            {engine.totalWaves ? `/${engine.totalWaves}` : ''}
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="text-sky-200 whitespace-nowrap">
            Tersegel {engine.waveCurrentSeals}/{engine.waveTargetSeals}
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          {engine.beaconActiveRemainingMs > 0 ? (
            <span className="font-extrabold text-amber-300 whitespace-nowrap">
              Lampu Suar {beaconSec} dtk
            </span>
          ) : (
            <span className="text-slate-300 whitespace-nowrap">
              Lampu Suar {Math.round(engine.beaconCharge)}%
            </span>
          )}
          {engine.config.sdFriendlyMode ? (
            <>
              <span aria-hidden="true" className="hidden text-slate-600 sm:inline">
                ·
              </span>
              <span className="hidden text-emerald-300 whitespace-nowrap sm:inline">
                Ramah SD
              </span>
            </>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              const nextAudio = !config.audioEnabled;
              ghostHunterAudio.setLocalEnabled(nextAudio);
              setConfig((prev) => ({...prev, audioEnabled: nextAudio}));
            }}
            aria-label={config.audioEnabled ? 'Matikan suara' : 'Nyalakan suara'}
            className="rounded-lg bg-[#0D213B] px-2.5 py-1 text-xs font-bold text-amber-100 whitespace-nowrap ring-1 ring-slate-700 hover:ring-amber-300/60"
          >
            {config.audioEnabled ? 'Suara On' : 'Senyap'}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              handlePauseToggle();
            }}
            aria-label={engine.phase === 'PAUSED' ? 'Lanjutkan permainan' : 'Jeda permainan'}
            className="rounded-lg bg-amber-400/20 px-3 py-1 text-xs font-extrabold text-amber-200 whitespace-nowrap ring-1 ring-amber-300/50 hover:bg-amber-400/30"
          >
            {engine.phase === 'PAUSED' ? 'Lanjut [P]' : 'Jeda [P]'}
          </button>
        </div>
      </div>

      {/* Main Play Stage: Flex-budgeted Canvas (expands on IFP, compresses cleanly on short laptops) + Priority Lower Keypad Dock */}
      <div className="flex min-h-0 flex-1 flex-col gap-1.5 sm:gap-2 [@media(max-height:500px)_and_(min-width:640px)]:flex-row [@media(max-height:500px)_and_(min-width:640px)]:items-stretch">
        {/* Live 60fps 2.5D Night Forest Corridor Canvas */}
        <div
          className={`relative min-h-[120px] flex-1 overflow-hidden rounded-xl border border-amber-300/25 [@media(max-height:660px)]:min-h-[110px] [@media(max-height:500px)_and_(min-width:640px)]:min-h-0 [@media(max-height:500px)_and_(min-width:640px)]:flex-none ${
            playerCount >= 2
              ? '[@media(max-height:500px)_and_(min-width:640px)]:w-[40%]'
              : '[@media(max-height:500px)_and_(min-width:640px)]:w-[46%]'
          }`}
        >
          <ArenaCanvas
            engineRef={engineRef}
            assetsRef={assetsRef}
            onHudSync={bumpHud}
            className="h-full w-full"
          />
        </div>

        {/* Multi-Touch Player Keypads Dock (Ergonomic Lower/Side Zone for 1-4 Students) */}
        <div
          data-testid="ghost-hunter-keypad-dock"
          className={`min-w-0 shrink-0 [@media(max-height:500px)_and_(min-width:640px)]:flex-1 [@media(max-height:500px)_and_(min-width:640px)]:overflow-y-auto ${
            playerCount === 1
              ? 'mx-auto w-full max-w-2xl'
              : playerCount === 2
                ? 'grid grid-cols-2 gap-1.5 sm:gap-2'
                : playerCount === 3
                  ? 'grid grid-cols-2 gap-1.5 sm:grid-cols-3 sm:gap-2 [@media(max-height:500px)_and_(min-width:640px)]:grid-cols-2 [@media(max-height:680px)]:max-h-[62%] [@media(max-height:680px)]:overflow-y-auto sm:max-h-none sm:overflow-visible'
                  : 'grid grid-cols-2 gap-1.5 sm:gap-2 lg:grid-cols-4 [@media(max-height:500px)_and_(min-width:640px)]:grid-cols-2 [@media(max-height:680px)]:max-h-[62%] [@media(max-height:680px)]:overflow-y-auto lg:max-h-none lg:overflow-visible'
          }`}
        >
          {engine.players.map((player) => {
            const laneIdx = isCoop ? 0 : player.slotIndex;
            const ghost =
              engine.ghosts.find((g) => g.laneIndex === laneIdx) ?? null;
            const spanLastOnMobile = playerCount === 3 && player.slotIndex === 2;
            return (
              <div
                key={`keypad-${player.slotIndex}`}
                className={
                  spanLastOnMobile
                    ? 'col-span-2 sm:col-span-1 [@media(max-height:500px)_and_(min-width:640px)]:col-span-2'
                    : 'min-w-0'
                }
              >
                <PlayerKeypad
                  player={player}
                  ghost={ghost}
                  isCoop={isCoop}
                  sharedHp={engine.sharedHp}
                  sharedMaxHp={engine.sharedMaxHp}
                  sdFriendlyMode={engine.config.sdFriendlyMode}
                  showKeyboardHints={isSolo}
                  compact={playerCount >= 3}
                  multiplayerDense={playerCount >= 2}
                  onSelectOption={handleSelectOption}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Full-Stage Pause Modal Overlay (never clipped on short viewports) */}
      {engine.phase === 'PAUSED' ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Permainan Dijeda"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#040B18]/88 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-amber-300/45 bg-[#091A30] p-4 text-center shadow-2xl sm:p-5">
            <h3 className="font-display text-lg font-black text-amber-100 sm:text-xl">
              Permainan Dijeda
            </h3>
            <p className="mt-1 text-xs text-slate-300 tabular-nums">
              Gelombang {engine.wave} · Total tersegel {engine.totalGhostsSealed}
            </p>
            <div className="mt-3.5 flex flex-col gap-2">
              <button
                type="button"
                onClick={handlePauseToggle}
                className="w-full rounded-xl bg-amber-400 px-4 py-2 text-sm font-black text-slate-950 hover:bg-amber-300 sm:py-2.5"
              >
                Lanjutkan
              </button>
              <button
                type="button"
                onClick={() => handleStartMatch()}
                className="w-full rounded-xl bg-[#102846] px-4 py-2 text-sm font-bold text-amber-100 ring-1 ring-amber-300/35 hover:bg-[#17365C] sm:py-2.5"
              >
                Mulai Ulang
              </button>
              <button
                type="button"
                onClick={handleBackToLobby}
                className="w-full rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-slate-300 ring-1 ring-slate-700 hover:bg-slate-800 sm:py-2.5"
              >
                Kembali ke Lobby
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
};
