import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import RNFS from 'react-native-fs';
import type Sound from 'react-native-sound';
import { ApiError } from '@/api/client';
import { getCardAudio } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import { errorMessage } from '@/utils/common';

export const AudioContext = createContext<{
  token: string | null;
  offline?: boolean;
  speed: number;
  onUnauthorized?: () => Promise<unknown>;
}>({ token: null, speed: 1 });

const CARD_AUDIO_PREFIX = 'lenvocab-card-audio-';
const cachedPaths = new Set<string>();
const stripDataUri = (b64: string) => b64.replace(/^data:audio\/[\w.+-]+;base64,/, '');
const unlinkQuiet = (path: string | null) =>
  path ? RNFS.unlink(path).catch(() => {}) : Promise.resolve();
const cardAudioPath = (id: string) =>
  `${RNFS.CachesDirectoryPath}/${CARD_AUDIO_PREFIX}${id.replace(/[^a-zA-Z0-9_-]/g, '_')}.mp3`;

async function hasCachedAudio(path: string): Promise<boolean> {
  return typeof RNFS.exists === 'function' ? RNFS.exists(path).catch(() => false) : false;
}

export async function clearCachedCardAudio(cardId?: string) {
  if (cardId) {
    const path = cardAudioPath(cardId);
    cachedPaths.delete(path);
    await unlinkQuiet(path);
    return;
  }
  const targets = new Set(cachedPaths);
  cachedPaths.clear();
  if (typeof RNFS.readDir === 'function' && RNFS.CachesDirectoryPath) {
    const entries = await RNFS.readDir(RNFS.CachesDirectoryPath).catch(() => []);
    for (const entry of entries) {
      if (entry.name.startsWith(CARD_AUDIO_PREFIX)) targets.add(entry.path);
    }
  }
  await Promise.all([...targets].map(unlinkQuiet));
}

const loadSound = (): typeof Sound => {
  const mod = require('react-native-sound');
  return mod.default ?? mod;
};

let nextPlayerId = 0;

export function useAudio() {
  const [playerId] = useState(() => ++nextPlayerId);
  const { strings } = useI18n();
  const copy = useRef(strings);
  copy.current = strings;
  const { token, speed, onUnauthorized, offline } = useContext(AudioContext);
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const soundRef = useRef<Sound | null>(null);
  const tempRef = useRef<string | null>(null);
  const reqRef = useRef(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const teardown = useCallback((onStopped?: (reqId: number, tmp: string | null) => void) => {
    const reqId = onStopped ? ++reqRef.current : reqRef.current;
    const sound = soundRef.current;
    const tmp = tempRef.current;
    soundRef.current = null;
    tempRef.current = null;
    if (!sound) {
      onStopped?.(reqId, tmp);
      return onStopped ? Promise.resolve() : unlinkQuiet(tmp);
    }
    try {
      sound.stop(() => {
        sound.release();
        onStopped?.(reqId, tmp);
      });
    } catch {
      onStopped?.(reqId, tmp);
    }
    return onStopped ? Promise.resolve() : unlinkQuiet(tmp);
  }, []);

  const releaseCurrent = useCallback(() => teardown(), [teardown]);

  useEffect(() => {
    setIsPlaying(false);
    return () => {
      reqRef.current += 1;
      releaseCurrent();
    };
  }, [token, releaseCurrent]);

  const stop = useCallback(() => {
    teardown((reqId, tmp) => {
      if (reqId === reqRef.current) setIsPlaying(false);
      unlinkQuiet(tmp);
    });
  }, [teardown]);

  const play = useCallback(
    async (base64: string | null | undefined, cardId?: string) => {
      const cachedPath = !base64 && cardId && token ? cardAudioPath(cardId) : null;
      const hit = cachedPath ? await hasCachedAudio(cachedPath) : false;
      if (offline && !base64 && !hit) {
        Alert.alert(copy.current.offline.audioTitle, copy.current.offline.audioMessage);
        return;
      }
      if (!base64 && (!cardId || !token)) return;

      const reqId = ++reqRef.current;
      try {
        const SoundModule = loadSound();
        try {
          SoundModule.setCategory('Playback', true);
        } catch {}
        await releaseCurrent();
        if (reqId !== reqRef.current) return;
        setIsPlaying(true);

        let path = cachedPath ?? `${RNFS.CachesDirectoryPath}/lenvocab-audio-${playerId}-${reqId}.mp3`;
        const isTemp = !cachedPath;
        if (cachedPath) {
          if (!hit) {
            const { audio_base64 } = await getCardAudio(token!, cardId!);
            if (reqId !== reqRef.current) return;
            await RNFS.writeFile(path, stripDataUri(audio_base64), 'base64');
            cachedPaths.add(path);
            if (reqId !== reqRef.current) {
              if (!tokenRef.current) {
                cachedPaths.delete(path);
                await unlinkQuiet(path);
              }
              return;
            }
          } else {
            cachedPaths.add(path);
          }
        } else {
          tempRef.current = path;
          await RNFS.writeFile(path, stripDataUri(base64!), 'base64');
          if (reqId !== reqRef.current) {
            if (tempRef.current === path) tempRef.current = null;
            await unlinkQuiet(path);
            return;
          }
        }

        const finish = (sound: Sound, failed = false) => {
          if (reqId === reqRef.current) setIsPlaying(false);
          sound.release();
          if (soundRef.current === sound) soundRef.current = null;
          if (isTemp) {
            if (tempRef.current === path) tempRef.current = null;
            unlinkQuiet(path);
          } else if (failed) {
            cachedPaths.delete(path);
            unlinkQuiet(path);
          }
        };

        const sound = new SoundModule(`file://${path}`, '', err => {
          if (err || reqId !== reqRef.current) {
            finish(sound, !!err);
            return;
          }
          sound.setSpeed(speed);
          sound.play(() => finish(sound));
        });
        soundRef.current = sound;
      } catch (cause) {
        if (reqId !== reqRef.current) return;
        setIsPlaying(false);
        if (cause instanceof ApiError && cause.status === 401) {
          await onUnauthorized?.();
          return;
        }
        Alert.alert(
          copy.current.common.audioErrorTitle,
          errorMessage(cause, copy.current.common.retryMessage),
        );
        if (tempRef.current) {
          unlinkQuiet(tempRef.current);
          tempRef.current = null;
        }
      }
    },
    [token, speed, playerId, onUnauthorized, offline, releaseCurrent],
  );

  return { play, stop, isPlaying };
}
