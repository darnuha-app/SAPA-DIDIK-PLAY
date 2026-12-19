import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import type {GamePluginDefinition} from '../registry/types';
import {
  evaluateLicenseTierRedeem,
  hasTierAccess,
  resolveGameCatalogItem,
  TIER_RANK,
} from './tierLogic';

const MOCK_PLUGIN: GamePluginDefinition = {
  id: 'test-game',
  name: 'Game Default',
  description: 'Deskripsi default',
  supportedPhases: ['A', 'B'],
  supportedQuestionTypes: ['pilihan_ganda'],
  category: 'kuis',
  minTier: 'free',
  component: () => null,
};

describe('Stage 1D Multi-Tier Hierarchy & Game Catalog Resolution', () => {
  it('enforces strict tier ordering: free < plus < pro < platinum', () => {
    assert.ok(TIER_RANK.free < TIER_RANK.plus);
    assert.ok(TIER_RANK.plus < TIER_RANK.pro);
    assert.ok(TIER_RANK.pro < TIER_RANK.platinum);

    assert.equal(hasTierAccess('free', 'free'), true);
    assert.equal(hasTierAccess('free', 'plus'), false);
    assert.equal(hasTierAccess('plus', 'plus'), true);
    assert.equal(hasTierAccess('plus', 'pro'), false);
    assert.equal(hasTierAccess('pro', 'plus'), true);
    assert.equal(hasTierAccess('pro', 'pro'), true);
    assert.equal(hasTierAccess('pro', 'platinum'), false);
    assert.equal(hasTierAccess('platinum', 'platinum'), true);
  });

  it('allows mid-term tier upgrade (plus -> pro) and blocks accidental downgrade (active platinum -> plus)', () => {
    // Active Plus upgrading to Pro -> allowed
    const upgrade = evaluateLicenseTierRedeem({
      currentTier: 'plus',
      isCurrentLicenseActive: true,
      codeTier: 'pro',
    });
    assert.equal(upgrade.allowed, true);
    assert.equal(upgrade.outcome, 'upgrade');
    assert.equal(upgrade.resultingTier, 'pro');

    // Active Platinum attempting to redeem Plus -> blocked (anti-downgrade)
    const downgrade = evaluateLicenseTierRedeem({
      currentTier: 'platinum',
      isCurrentLicenseActive: true,
      codeTier: 'plus',
    });
    assert.equal(downgrade.allowed, false);
    assert.equal(downgrade.outcome, 'blocked_downgrade');
    assert.match(downgrade.message, /platinum/i);

    // Expired Platinum redeeming Plus -> allowed since old tier expired
    const afterExpiry = evaluateLicenseTierRedeem({
      currentTier: 'platinum',
      isCurrentLicenseActive: false,
      codeTier: 'plus',
    });
    assert.equal(afterExpiry.allowed, true);
    assert.equal(afterExpiry.outcome, 'activate');
    assert.equal(afterExpiry.resultingTier, 'plus');
  });

  it('resolves game catalog overrides for locked tier, coming_soon, and hidden maintenance', () => {
    // Tier locked: free teacher vs pro game
    const locked = resolveGameCatalogItem({
      plugin: MOCK_PLUGIN,
      override: {minTier: 'pro', title: 'Game Pro Kustom', displayOrder: 5},
      userTier: 'free',
      isPackCompatible: true,
      fallbackOrder: 10,
    });
    assert.equal(locked.title, 'Game Pro Kustom');
    assert.equal(locked.displayOrder, 5);
    assert.equal(locked.isTierLocked, true);
    assert.equal(locked.canLaunch, false);
    assert.equal(locked.isVisibleToTeacher, true);

    // Coming soon: even platinum cannot launch
    const comingSoon = resolveGameCatalogItem({
      plugin: MOCK_PLUGIN,
      override: {status: 'coming_soon'},
      userTier: 'platinum',
      isPackCompatible: true,
      fallbackOrder: 10,
    });
    assert.equal(comingSoon.status, 'coming_soon');
    assert.equal(comingSoon.canLaunch, false);
    assert.equal(comingSoon.isVisibleToTeacher, true);

    // Maintenance: hidden from regular teacher/IFP hub
    const maintenance = resolveGameCatalogItem({
      plugin: MOCK_PLUGIN,
      override: {status: 'maintenance'},
      userTier: 'platinum',
      isPackCompatible: true,
      fallbackOrder: 10,
    });
    assert.equal(maintenance.isVisibleToTeacher, false);
    assert.equal(maintenance.canLaunch, false);
  });
});
