import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import RNFS from 'react-native-fs';
import type Sound from 'react-native-sound';
import { ApiError } from '@/api/client';
import { getCardAudio, type AudioPart } from '@/api/endpoints';
import { useI18n } from '@/i18n';
import { showAlert } from '@/utils/appAlert';
import { errorMessage } from '@/utils/common';

/** Token, giọng, tốc độ đọc và trạng thái offline cho useAudio, do AppContent cung cấp. */
export const AudioContext = createContext<{
  token: string | null;
  offline?: boolean;
  speed: number;
  voice?: string; // giọng khác giọng mặc định, không có là dùng giọng mặc định
  onUnauthorized?: () => Promise<unknown>;
}>({ token: null, speed: 1 });

const CARD_AUDIO_PREFIX = 'lenvocab-card-audio-'; // đầu tên file, để tìm lại khi xóa
// File âm thanh của thẻ đã dùng trong lần mở app này.
const cachedPaths = new Set<string>();
/** Bỏ phần đầu "data:audio/...;base64," chỉ giữ lại dữ liệu. */
const stripDataUri = (b64: string) => b64.replace(/^data:audio\/[\w.+-]+;base64,/, '');
/** Xóa file, bỏ qua lỗi. */
const unlinkQuiet = (path: string | null) =>
  path ? RNFS.unlink(path).catch(() => {}) : Promise.resolve();
/** Phần đầu tên file âm thanh của một thẻ. Ký tự lạ được thay bằng _ để làm tên file an toàn. */
const cardAudioName = (id: string) => `${CARD_AUDIO_PREFIX}${id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
/**
 * Đường dẫn cache theo id thẻ, phần cần đọc và giọng.
 * Âm thanh của từ và giọng mặc định giữ tên file cũ để dùng lại được các file đã tải trước đây.
 */
const cardAudioPath = (id: string, part: AudioPart, voice?: string) => {
  const suffix = `${part === 'word' ? '' : `-${part}`}${voice ? `-${voice}` : ''}`;
  return `${RNFS.CachesDirectoryPath}/${cardAudioName(id)}${suffix}.mp3`;
};

/** File cache có tồn tại không. Lỗi khi kiểm tra thì coi như chưa có. */
async function hasCachedAudio(path: string): Promise<boolean> {
  return typeof RNFS.exists === 'function' ? RNFS.exists(path).catch(() => false) : false;
}

/**
 * Xóa âm thanh đã tải (mọi phần, mọi giọng): của một thẻ nếu có `cardId`, không thì xóa tất cả.
 * Gọi khi xóa thẻ, đăng xuất hoặc đổi tài khoản.
 */
export async function clearCachedCardAudio(cardId?: string) {
  const prefix = cardId ? cardAudioName(cardId) : CARD_AUDIO_PREFIX;
  const targets = new Set([...cachedPaths].filter(path => path.includes(`/${prefix}`)));
  // Quét cả thư mục cache để xóa file còn sót từ lần mở app trước.
  if (typeof RNFS.readDir === 'function' && RNFS.CachesDirectoryPath) {
    const entries = await RNFS.readDir(RNFS.CachesDirectoryPath).catch(() => []);
    for (const entry of entries) {
      if (entry.name.startsWith(prefix)) targets.add(entry.path);
    }
  }
  targets.forEach(path => cachedPaths.delete(path));
  await Promise.all([...targets].map(unlinkQuiet));
}

/** Nạp thư viện âm thanh lúc cần phát, không nạp ngay khi mở app. */
const loadSound = (): typeof Sound => {
  const mod = require('react-native-sound');
  return mod.default ?? mod;
};

let nextPlayerId = 0; // để hai nơi cùng phát không trùng tên file tạm

/**
 * Hook phát âm thanh của từ. Tự dừng khi rời màn hình hoặc đổi tài khoản.
 * Cách dùng: const { play, stop, isPlaying } = useAudio();
 * play(word.audio, word.userFlashcardId);
 * play(null, word.userFlashcardId, 'example_1'); // đọc câu mẫu của thẻ đã lưu
 */
export function useAudio() {
  const [playerId] = useState(() => ++nextPlayerId); // số riêng của component đang dùng hook
  const { strings } = useI18n();
  // Đọc chuỗi qua ref để câu báo lỗi luôn đúng ngôn ngữ hiện tại.
  const copy = useRef(strings);
  copy.current = strings;
  const { token, speed, voice, onUnauthorized, offline } = useContext(AudioContext);
  const tokenRef = useRef(token);
  tokenRef.current = token;
  const soundRef = useRef<Sound | null>(null);
  const tempRef = useRef<string | null>(null); // file tạm đang dùng
  // Tăng mỗi lần phát hoặc dừng. Việc bất đồng bộ so số này để biết mình đã cũ và tự bỏ.
  const reqRef = useRef(0);
  const [isPlaying, setIsPlaying] = useState(false);

  /**
   * Dừng và giải phóng âm thanh hiện tại.
   * Có `onStopped` nghĩa là người dùng bấm dừng, nên hủy luôn yêu cầu đang chạy.
   */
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

  /** Dừng âm thanh hiện tại để chuẩn bị phát cái khác. */
  const releaseCurrent = useCallback(() => teardown(), [teardown]);

  useEffect(() => {
    // Đổi tài khoản hoặc rời màn hình thì dừng phát và hủy yêu cầu đang chạy.
    setIsPlaying(false);
    return () => {
      reqRef.current += 1;
      releaseCurrent();
    };
  }, [token, releaseCurrent]);

  /** Dừng phát khi người dùng yêu cầu. */
  const stop = useCallback(() => {
    teardown((reqId, tmp) => {
      if (reqId === reqRef.current) setIsPlaying(false);
      unlinkQuiet(tmp);
    });
  }, [teardown]);

  /**
   * Phát `audio` (base64) nếu có, không thì dùng bản cache hoặc tải theo `cardId` và `part`.
   * Lỗi hiện bằng bảng thông báo, không ném ra ngoài.
   */
  const play = useCallback(
    async (audio: string | null | undefined, cardId?: string, part: AudioPart = 'word') => {
      // Âm thanh có sẵn là giọng mặc định, nên thẻ đã lưu đọc giọng khác thì phải tải.
      const base64 = voice && cardId ? null : audio;
      // Có base64 thì phát luôn. Không có thì tìm file đã tải của thẻ.
      const cachedPath = !base64 && cardId && token ? cardAudioPath(cardId, part, voice) : null;
      const hit = cachedPath ? await hasCachedAudio(cachedPath) : false;
      if (offline && !base64 && !hit) {
        showAlert(copy.current.offline.audioTitle, copy.current.offline.audioMessage);
        return;
      }
      if (!base64 && (!cardId || !token)) return;

      const reqId = ++reqRef.current;
      try {
        const SoundModule = loadSound();
        try {
          // iOS: vẫn phát khi máy ở chế độ im lặng, và không tắt nhạc của app khác.
          SoundModule.setCategory('Playback', true);
        } catch {}
        await releaseCurrent();
        if (reqId !== reqRef.current) return;
        setIsPlaying(true);

        let path = cachedPath ?? `${RNFS.CachesDirectoryPath}/lenvocab-audio-${playerId}-${reqId}.mp3`;
        const isTemp = !cachedPath;
        // Thẻ đã lưu: dùng file đã tải, chưa có thì tải về rồi giữ lại cho lần sau.
        if (cachedPath) {
          if (!hit) {
            const { audio_base64 } = await getCardAudio(token!, cardId!, part, voice);
            if (reqId !== reqRef.current) return;
            await RNFS.writeFile(path, stripDataUri(audio_base64), 'base64');
            cachedPaths.add(path);
            if (reqId !== reqRef.current) {
              // Đã đăng xuất trong lúc tải, xóa file để không để lại âm thanh của tài khoản cũ.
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
          // Từ mẫu hoặc từ vừa quét: ghi base64 ra file tạm để phát, phát xong thì xóa.
          tempRef.current = path;
          await RNFS.writeFile(path, stripDataUri(base64!), 'base64');
          if (reqId !== reqRef.current) {
            if (tempRef.current === path) tempRef.current = null;
            await unlinkQuiet(path);
            return;
          }
        }

        /** Dọn dẹp khi phát xong hoặc bị lỗi. */
        const finish = (sound: Sound, failed = false) => {
          if (reqId === reqRef.current) setIsPlaying(false);
          sound.release();
          if (soundRef.current === sound) soundRef.current = null;
          if (isTemp) {
            if (tempRef.current === path) tempRef.current = null;
            unlinkQuiet(path);
          } else if (failed) {
            // File cache hỏng, xóa để lần sau tải lại.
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
        showAlert(
          copy.current.common.audioErrorTitle,
          errorMessage(cause, copy.current.common.retryMessage),
        );
        if (tempRef.current) {
          unlinkQuiet(tempRef.current);
          tempRef.current = null;
        }
      }
    },
    [token, speed, voice, playerId, onUnauthorized, offline, releaseCurrent],
  );

  return { play, stop, isPlaying };
}
