import {gamePluginRegistry} from '../core/registry/pluginRegistry';
import {ergonomicSandboxPlugin} from './ergonomic-sandbox';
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
  gamePluginRegistry.register(ergonomicSandboxPlugin);
  initialized = true;
}
