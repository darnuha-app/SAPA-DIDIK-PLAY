import assert from 'node:assert/strict';
import test from 'node:test';
import {ENEMY_DEFINITIONS, MAX_METEOR_CHARGE, TOWER_DEFINITIONS} from './constants';
import {createInitialGameState, startNewMatch} from './engine';
import {DEFAULT_MAP_ID} from './maps';
import {
  formatKtdDisabledMeteorFeedback,
  formatKtdDisabledQuizFeedback,
  formatKtdUnaffordableBuildFeedback,
  formatKtdUnaffordableUpgradeFeedback,
  getKtdHudTooltipMessage,
  KTD_GUIDE_ENEMY_ENTRIES,
  KTD_GUIDE_TOWER_ENTRIES,
  type KtdHudTooltipId,
} from './TouchTooltip';

test('TAHAP 3 KTD MOBILE: Meteor disabled feedback distinguishes low charge vs 100% waiting for enemies', () => {
  const prep = startNewMatch(DEFAULT_MAP_ID, 'standard', 1000);

  const lowChargeMsg = formatKtdDisabledMeteorFeedback({
    phase: prep.phase,
    meteorCharge: 50,
    enemies: [],
  });
  assert.match(lowChargeMsg, /50%/);
  assert.match(lowChargeMsg, /100%/);

  const readyWaitingMsg = formatKtdDisabledMeteorFeedback({
    phase: prep.phase,
    meteorCharge: MAX_METEOR_CHARGE,
    enemies: [],
  });
  assert.match(readyWaitingMsg, /100%/);
  assert.match(readyWaitingMsg.toLowerCase(), /tunggu musuh/);
});

test('TAHAP 3 KTD MOBILE: Quiz cooldown and unaffordable upgrade/build formatters report exact remaining values', () => {
  const waveCooldownMsg = formatKtdDisabledQuizFeedback({
    phase: 'wave',
    quizCooldownSec: 12.2,
  });
  assert.match(waveCooldownMsg, /13 detik/);

  const prepReadyMsg = formatKtdDisabledQuizFeedback({
    phase: 'prep',
    quizCooldownSec: 0,
  });
  assert.match(prepReadyMsg, /\+60 Mana/);

  const upgradeMsg = formatKtdUnaffordableUpgradeFeedback('Panah Angin', 2, 75, 45);
  assert.match(upgradeMsg, /Lv\.2/);
  assert.match(upgradeMsg, /kurang 30 Mana/i);

  const buildMsg = formatKtdUnaffordableBuildFeedback('Petir Cakrawala', 125, 80);
  assert.match(buildMsg, /kurang 45 Mana/i);
  assert.match(buildMsg, /Isi Mana/i);
});

test('TAHAP 3 KTD MOBILE: all 9 HUD tooltip IDs and Quick Guide catalog entries stay complete & synced', () => {
  const ids: readonly KtdHudTooltipId[] = [
    'hp',
    'mana',
    'wave',
    'speed',
    'pause',
    'mute',
    'fullscreen',
    'guide',
    'exit',
  ];

  const initial = createInitialGameState();
  for (const id of ids) {
    const msg = getKtdHudTooltipMessage(id, {
      hp: initial.hp,
      maxHp: initial.maxHp,
      mana: initial.mana,
      wave: 1,
      totalWaves: initial.totalWaves,
      speed: 1,
      isManuallyPaused: false,
      isMuted: false,
      isFullscreen: false,
    });
    assert.ok(msg.trim().length >= 20, `Tooltip for ${id} should be descriptive`);
  }

  assert.equal(KTD_GUIDE_TOWER_ENTRIES.length, Object.keys(TOWER_DEFINITIONS).length);
  assert.equal(KTD_GUIDE_ENEMY_ENTRIES.length, Object.keys(ENEMY_DEFINITIONS).length);
  assert.deepEqual(
    KTD_GUIDE_ENEMY_ENTRIES.map((e) => e.id),
    ['slime', 'robot', 'bat', 'golem'],
  );
});
