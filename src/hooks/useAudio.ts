import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { ApiError } from '@/api/client/ApiError';
import { getCardAudio } from '@/api/endpoints/getCardAudio';
import {
  clearCachedCardAudio,
  forgetCachedCardAudio,
  getCardAudioPath,
  hasCachedCardAudio,
  rememberCachedCardAudio,
} from '@/services/audio/cardAudioCache';
import { AudioContext } from './audioContext';
import RNFS from 'react-native-fs';
import Sound from 'react-native-sound';
import { useI18n } from '@/i18n';
import { errorMessage } from '@/utils/errorMessage';

try {
  Sound.setCategory('Playback', true);
} catch {
  // Bỏ qua nếu module native chưa sẵn sàng
}

export { clearCachedCardAudio };

/**
 * Phát audio từ chuỗi base64 MP3 (sinh từ AWS Polly).
 * Tự dọn dẹp khi component unmount, hỗ trợ theo dõi trạng thái đang phát (isPlaying).
 */
let nextPlayerId = 0;

export function useAudio() {
  const [playerId] = useState(() => ++nextPlayerId);
  const { strings } = useI18n();
  const copy = useRef(strings);
  copy.current = strings;
  const { token, speed, onUnauthorized, offline } = useContext(AudioContext);
  const currentTokenRef = useRef(token);
  currentTokenRef.current = token;
  const soundRef = useRef<Sound | null>(null);
  const tempFileRef = useRef<string | null>(null);
  const requestRef = useRef(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    setIsPlaying(false);
    return () => {
      requestRef.current += 1;
      const sound = soundRef.current;
      soundRef.current = null;
      try {
        sound?.stop(() => sound.release());
      } catch {
        // Safe cleanup
      }
      const path = tempFileRef.current;
      tempFileRef.current = null;
      if (path) RNFS.unlink(path).catch(() => {});
    };
  }, [token]);

  const stop = useCallback(() => {
    const requestId = ++requestRef.current;
    const path = tempFileRef.current;
    const sound = soundRef.current;
    tempFileRef.current = null;
    soundRef.current = null;
    if (!sound) {
      setIsPlaying(false);
      if (path) RNFS.unlink(path).catch(() => {});
      return;
    }
    try {
      sound.stop(() => {
        sound.release();
        if (requestId === requestRef.current) setIsPlaying(false);
        if (path) RNFS.unlink(path).catch(() => {});
      });
    } catch {
      setIsPlaying(false);
      if (path) RNFS.unlink(path).catch(() => {});
    }
  }, []);

  const play = useCallback(
    async (base64: string | null | undefined, cardId?: string) => {
      const useCardCache = !base64 && !!cardId && !!token;
      const cachedPath = useCardCache ? getCardAudioPath(cardId!) : null;
      const alreadyCached = cachedPath
        ? await hasCachedCardAudio(cachedPath)
        : false;

      if (offline && !base64 && !alreadyCached) {
        Alert.alert(
          copy.current.offline.audioTitle,
          copy.current.offline.audioMessage,
        );
        return;
      }
      if (!base64 && (!cardId || !token)) return;

      const requestId = ++requestRef.current;
      try {
        try {
          Sound.setCategory('Playback', true);
        } catch {
          // Ignore when native module is unavailable
        }
        if (soundRef.current) {
          const previousSound = soundRef.current;
          previousSound.stop(() => previousSound.release());
          soundRef.current = null;
        }
        if (tempFileRef.current) {
          await RNFS.unlink(tempFileRef.current).catch(() => {});
          tempFileRef.current = null;
        }

        if (requestId !== requestRef.current) return;
        setIsPlaying(true);

        let path: string;
        let isTemporary: boolean;
        if (cachedPath) {
          path = cachedPath;
          isTemporary = false;
          if (!alreadyCached) {
            const { audio_base64 } = await getCardAudio(token!, cardId!);
            if (requestId !== requestRef.current) return;
            const content = audio_base64.replace(
              /^data:audio\/[\w.+-]+;base64,/,
              '',
            );
            await RNFS.writeFile(path, content, 'base64');
            rememberCachedCardAudio(path);
            if (requestId !== requestRef.current) {
              if (!currentTokenRef.current) {
                forgetCachedCardAudio(path);
                await RNFS.unlink(path).catch(() => {});
              }
              return;
            }
          } else {
            rememberCachedCardAudio(path);
          }
        } else {
          const content = base64!.replace(/^data:audio\/[\w.+-]+;base64,/, '');
          path = `${RNFS.CachesDirectoryPath}/lenvocab-audio-${playerId}-${requestId}.mp3`;
          isTemporary = true;
          tempFileRef.current = path;
          await RNFS.writeFile(path, content, 'base64');
          if (requestId !== requestRef.current) {
            if (tempFileRef.current === path) tempFileRef.current = null;
            await RNFS.unlink(path).catch(() => {});
            return;
          }
        }

        const sound = new Sound(`file://${path}`, '', error => {
          if (error || requestId !== requestRef.current) {
            if (requestId === requestRef.current) setIsPlaying(false);
            sound.release();
            if (soundRef.current === sound) soundRef.current = null;
            if (isTemporary) {
              if (tempFileRef.current === path) tempFileRef.current = null;
              RNFS.unlink(path).catch(() => {});
            } else if (error) {
              forgetCachedCardAudio(path);
              RNFS.unlink(path).catch(() => {});
            }
            return;
          }
          sound.setSpeed(speed);
          sound.play(_success => {
            if (requestId === requestRef.current) setIsPlaying(false);
            sound.release();
            if (soundRef.current === sound) {
              soundRef.current = null;
            }
            if (isTemporary) {
              if (tempFileRef.current === path) {
                tempFileRef.current = null;
              }
              RNFS.unlink(path).catch(() => {});
            }
          });
        });

        soundRef.current = sound;
      } catch (cause) {
        if (requestId !== requestRef.current) return;
        setIsPlaying(false);
        if (cause instanceof ApiError && cause.status === 401) {
          await onUnauthorized?.();
          return;
        }
        Alert.alert(
          copy.current.common.audioErrorTitle,
          errorMessage(cause, copy.current.common.retryMessage),
        );
        if (tempFileRef.current) {
          RNFS.unlink(tempFileRef.current).catch(() => {});
          tempFileRef.current = null;
        }
      }
    },
    [token, speed, playerId, onUnauthorized, offline],
  );

  return { play, stop, isPlaying };
}
