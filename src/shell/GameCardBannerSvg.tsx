import React from 'react';
import type {GamePluginDefinition} from '../core/registry/types';
import {AnimatedGameSceneThumbnail} from './AnimatedGameSceneThumbnail';

interface GameCardBannerSvgProps {
  pluginId: string;
  category: GamePluginDefinition['category'];
  fallbackEmoji?: string;
}

/**
 * Compatibility wrapper forwarding to the shared 60fps AnimatedGameSceneThumbnail component.
 */
export const GameCardBannerSvg: React.FC<GameCardBannerSvgProps> = ({
  pluginId,
  category,
  fallbackEmoji = '🎮',
}) => {
  return (
    <AnimatedGameSceneThumbnail
      gameId={pluginId}
      category={category}
      fallbackEmoji={fallbackEmoji}
    />
  );
};
