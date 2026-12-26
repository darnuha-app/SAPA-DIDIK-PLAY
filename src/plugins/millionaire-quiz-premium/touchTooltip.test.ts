import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ARENA_QUICK_GUIDE_ITEMS,
  LOBBY_FEATURE_TIPS,
  formatDisabledLifelineFeedback,
  getAtmosphereCycleLabel,
  getLifelineLongPressDescription,
  getNextAtmospherePreference,
} from './TouchTooltip';

test('TAHAP 3 TOOLTIP: disabled lifeline feedback returns clear plain-Indonesian explanations', () => {
  assert.match(
    formatDisabledLifelineFeedback('fifty_fifty', 'Perlu 4 opsi'),
    /4 pilihan/i,
  );
  assert.match(
    formatDisabledLifelineFeedback('ask_class', 'Sudah dipakai'),
    /sudah dipakai/i,
  );
  assert.match(
    formatDisabledLifelineFeedback('hint_or_swap', 'Menunggu giliran'),
    /tunggu giliran/i,
  );
  assert.match(
    formatDisabledLifelineFeedback('walk_away', null),
    /amankan skor/i,
  );
  assert.match(
    getLifelineLongPressDescription('hint_or_swap', 'swap'),
    /soal cadangan/i,
  );
  assert.match(
    getLifelineLongPressDescription('hint_or_swap', 'hint'),
    /petunjuk/i,
  );
});

test('TAHAP 3 TOOLTIP: quick guide and lobby feature tips cover all core expedition features', () => {
  const ids = ARENA_QUICK_GUIDE_ITEMS.map((item) => item.id);
  assert.deepEqual(ids, [
    'fifty_fifty',
    'ask_class',
    'hint_or_swap',
    'walk_away',
    'safe_haven',
    'touch_tip',
  ]);
  for (const item of ARENA_QUICK_GUIDE_ITEMS) {
    assert.ok(item.title.trim().length > 0);
    assert.ok(item.summary.trim().length > 15);
  }
  assert.ok(LOBBY_FEATURE_TIPS.confirmation.body.length > 20);
  assert.ok(LOBBY_FEATURE_TIPS.teamFlow.body.length > 20);
  assert.ok(LOBBY_FEATURE_TIPS.timerOrPenalty.body.length > 20);
  assert.ok(LOBBY_FEATURE_TIPS.atmosphere.body.length > 20);
});

test('TAHAP 3 TOOLTIP: atmosphere preference cycler loops cleanly Auto -> Pagi -> Siang -> Senja -> Auto', () => {
  assert.equal(getNextAtmospherePreference('auto'), 'pagi');
  assert.equal(getNextAtmospherePreference('pagi'), 'siang');
  assert.equal(getNextAtmospherePreference('siang'), 'senja');
  assert.equal(getNextAtmospherePreference('senja'), 'auto');
  assert.equal(getAtmosphereCycleLabel('senja').short, 'Senja');
  assert.match(getAtmosphereCycleLabel('auto').full, /otomatis/i);
});
