import {useCallback, useEffect, useState} from 'react';

export interface FullscreenState {
  isSupported: boolean;
  isFullscreen: boolean;
  feedbackMessage: string | null;
  toggleFullscreen: () => Promise<void>;
}

export function useFullscreen(): FullscreenState {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false,
  );
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const isSupported =
    typeof document !== 'undefined' &&
    Boolean(document.fullscreenEnabled) &&
    typeof document.documentElement?.requestFullscreen === 'function';

  useEffect(() => {
    const handleChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener('fullscreenchange', handleChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleChange);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    setFeedbackMessage(null);
    if (!isSupported) {
      setFeedbackMessage('Layar penuh tidak didukung peramban ini.');
      return;
    }

    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setFeedbackMessage('Mode layar penuh dibatasi oleh jendela peramban.');
    }
  }, [isSupported]);

  return {
    isSupported,
    isFullscreen,
    feedbackMessage,
    toggleFullscreen,
  };
}
