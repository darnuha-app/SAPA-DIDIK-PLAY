import {gamePluginRegistry} from '../core/registry/pluginRegistry';
import {calistungWonderlandPlugin} from './calistung-wonderland';
import {ergonomicSandboxPlugin} from './ergonomic-sandbox';
import {holeAbsorbQuizPlugin} from './hole-absorb-quiz';
import {kingdomTowerDefensePlugin} from './kingdom-tower-defense';
import {lccChampionStagePlugin} from './lcc-champion-stage';
import {matchAndConnectPlugin} from './match-and-connect';
import {millionaireQuizPlugin} from './millionaire-quiz';
import {millionaireQuizPremiumPlugin} from './millionaire-quiz-premium';
import {monopolyQuizTourPlugin} from './monopoly-quiz-tour';
import {mysteryRevealPlugin} from './mystery-reveal';
import {numberGhostHunterPlugin} from './number-ghost-hunter';
import {quizKartGrandPrixPlugin} from './quiz-kart-grandprix';
import {skyClimbPlatformerPlugin} from './sky-climb-platformer';
import {sortAndClassifyPlugin} from './sort-and-classify';
import {tkaQuestClimbPlugin} from './tka-quest-climb';
import {tugOfWarPlugin} from './tug-of-war';
import {tugOfWarPremiumPlugin} from './tug-of-war-premium';

let initialized = false;

/**
 * Central declarative registration point for all SapaDidik Play game plugins.
 * Future 20+ games (Tahap 2+) simply register here without refactoring Core Layer.
 */
export function registerAllGamePlugins(): void {
  if (initialized) {
    return;
  }
  gamePluginRegistry.register(tugOfWarPlugin);
  gamePluginRegistry.register(tugOfWarPremiumPlugin);
  gamePluginRegistry.register(matchAndConnectPlugin);
  gamePluginRegistry.register(millionaireQuizPlugin);
  gamePluginRegistry.register(millionaireQuizPremiumPlugin);
  gamePluginRegistry.register(sortAndClassifyPlugin);
  gamePluginRegistry.register(mysteryRevealPlugin);
  gamePluginRegistry.register(tkaQuestClimbPlugin);
  gamePluginRegistry.register(monopolyQuizTourPlugin);
  gamePluginRegistry.register(holeAbsorbQuizPlugin);
  gamePluginRegistry.register(skyClimbPlatformerPlugin);
  gamePluginRegistry.register(calistungWonderlandPlugin);
  gamePluginRegistry.register(lccChampionStagePlugin);
  gamePluginRegistry.register(numberGhostHunterPlugin);
  gamePluginRegistry.register(kingdomTowerDefensePlugin);
  gamePluginRegistry.register(quizKartGrandPrixPlugin);
  gamePluginRegistry.register(ergonomicSandboxPlugin);
  initialized = true;
}
