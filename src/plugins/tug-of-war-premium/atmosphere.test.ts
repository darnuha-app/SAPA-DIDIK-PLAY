import test from 'node:test';
import assert from 'node:assert/strict';
import {TUG_PREMIUM_ATMOSPHERE_STORAGE_KEY} from './engine';
import {
  STADIUM_ATMOSPHERE_IDS,
  STADIUM_ATMOSPHERE_PRESETS,
  nextStadiumAtmosphere,
  readStoredAtmosphere,
  writeStoredAtmosphere,
  type StorageLike,
} from './atmosphere';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike & {
  store: Record<string, string>;
} {
  const store: Record<string, string> = {...initial};
  return {
    store,
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(store, key)
        ? store[key]
        : null;
    },
    setItem(key: string, value: string) {
      store[key] = value;
    },
  };
}

test('Atmosphere presets cover Siang, Sore, and Malam with valid Slot 5 metadata', () => {
  assert.deepEqual(STADIUM_ATMOSPHERE_IDS, ['siang', 'sore', 'malam']);
  assert.equal(STADIUM_ATMOSPHERE_PRESETS.siang.beamOpacity, 0);
  assert.ok(STADIUM_ATMOSPHERE_PRESETS.sore.beamOpacity > 0);
  assert.ok(
    STADIUM_ATMOSPHERE_PRESETS.malam.beamOpacity >
      STADIUM_ATMOSPHERE_PRESETS.sore.beamOpacity,
  );
  assert.equal(nextStadiumAtmosphere('siang'), 'sore');
  assert.equal(nextStadiumAtmosphere('sore'), 'malam');
  assert.equal(nextStadiumAtmosphere('malam'), 'siang');
});

test('Atmosphere persistence uses isolated sapadidik_tug_premium_atmosphere_v1 key only', () => {
  assert.equal(
    TUG_PREMIUM_ATMOSPHERE_STORAGE_KEY,
    'sapadidik_tug_premium_atmosphere_v1',
  );

  // Even if legacy free key is set to malam, premium reader defaults cleanly to siang
  const mem = createMemoryStorage({
    sapadidik_tug_atmosphere_v1: 'malam',
  });
  assert.equal(readStoredAtmosphere(mem), 'siang');

  writeStoredAtmosphere('sore', mem);
  assert.equal(readStoredAtmosphere(mem), 'sore');
  assert.equal(mem.store.sapadidik_tug_atmosphere_v1, 'malam');
  assert.equal(mem.store.sapadidik_tug_premium_atmosphere_v1, 'sore');

  writeStoredAtmosphere('malam', mem);
  assert.equal(readStoredAtmosphere(mem), 'malam');
});
