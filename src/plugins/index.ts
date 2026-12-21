import {gamePluginRegistry} from '../core/registry/pluginRegistry';
import {ergonomicSandboxPlugin} from './ergonomic-sandbox';
import {matchAndConnectPlugin} from './match-and-connect';
import {millionaireQuizPlugin} from './millionaire-quiz';
import {sortAndClassifyPlugin} from './sort-and-classify';
import {tugOfWarPlugin} from './tug-of-war';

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
  gamePluginRegistry.register(matchAndConnectPlugin);
  gamePluginRegistry.register(millionaireQuizPlugin);
  gamePluginRegistry.register(sortAndClassifyPlugin);
  gamePluginRegistry.register(ergonomicSandboxPlugin);
  initialized = true;
}
