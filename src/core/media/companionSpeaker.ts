import {getSupabaseClient} from '../auth/supabaseClient';
import {
  hybridAudioPlayer,
  type CompanionAudioTriggerPayload,
} from './audioEngine';

const BROADCAST_EVENT = 'companion_audio_trigger';

function getChannelName(sessionId: string): string {
  return `sapadidik-companion-${sessionId}`;
}

/**
 * Lightweight zero-cost Companion Speaker broadcaster (IFP -> Teacher's HP).
 * Sends ONLY tiny JSON TTS/URL triggers over Supabase Realtime Broadcast (or same-origin BroadcastChannel in local preview)
 * without ever uploading or storing audio files on Supabase.
 */
export async function sendCompanionAudioTrigger(
  sessionId: string,
  payload: CompanionAudioTriggerPayload,
  isLocalPreview = false,
): Promise<boolean> {
  if (!sessionId) return false;

  // Local same-browser tab/window channel fallback for preview testing
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel(getChannelName(sessionId));
      bc.postMessage({event: BROADCAST_EVENT, payload});
      bc.close();
      if (isLocalPreview) {
        return true;
      }
    } catch {
      // Ignore BroadcastChannel restriction
    }
  }

  const client = getSupabaseClient();
  if (!client) {
    return isLocalPreview;
  }

  try {
    const channel = client.channel(getChannelName(sessionId), {
      config: {broadcast: {self: false}},
    });

    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(() => resolve(), 1200);
      channel.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          window.clearTimeout(timer);
          resolve();
        }
      });
    });

    await channel.send({
      type: 'broadcast',
      event: BROADCAST_EVENT,
      payload,
    });

    void client.removeChannel(channel);
    return true;
  } catch {
    return false;
  }
}

/**
 * Lightweight zero-cost Companion Speaker listener for Teacher's HP/Laptop.
 * Listens for triggers from the connected IFP session and plays TTS/audio on the teacher's speaker.
 */
export function subscribeCompanionSpeaker(
  sessionId: string,
  onReceived: (payload: CompanionAudioTriggerPayload) => void,
): () => void {
  const cleanups: Array<() => void> = [];

  const handlePayload = (payload: CompanionAudioTriggerPayload) => {
    if (!payload) return;
    onReceived(payload);
    void hybridAudioPlayer.play({
      questionId: payload.questionId,
      audioType: payload.audioUrl ? 'url' : 'tts',
      audioContent: payload.audioUrl ?? '',
      enableTts: true,
      textToSpeak: payload.text,
      lang: payload.lang || 'id-ID',
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
      muted: false,
    });
  };

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel(getChannelName(sessionId));
      bc.onmessage = (event) => {
        if (event.data?.event === BROADCAST_EVENT && event.data?.payload) {
          handlePayload(event.data.payload as CompanionAudioTriggerPayload);
        }
      };
      cleanups.push(() => bc.close());
    } catch {
      // Ignore
    }
  }

  const client = getSupabaseClient();
  if (client) {
    const channel = client
      .channel(getChannelName(sessionId))
      .on('broadcast', {event: BROADCAST_EVENT}, (msg) => {
        if (msg?.payload) {
          handlePayload(msg.payload as CompanionAudioTriggerPayload);
        }
      })
      .subscribe();

    cleanups.push(() => {
      void client.removeChannel(channel);
    });
  }

  return () => {
    for (const fn of cleanups) {
      fn();
    }
  };
}
