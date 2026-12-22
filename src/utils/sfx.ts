import Sound from 'react-native-sound';

/** Các hiệu ứng: lật thẻ, trả lời đúng, trả lời sai, hoàn thành bài. */
export type SfxType = 'flip' | 'correct' | 'wrong' | 'levelUp';

// Tên file phải có sẵn trong android/app/src/main/res/raw và ios/LenVocab.
const SFX_FILES: Record<SfxType, string> = {
  flip: 'card_flip.mp3',
  correct: 'answer_correct.mp3',
  wrong: 'answer_wrong.mp3',
  levelUp: 'level_up.mp3',
};

/** Giải phóng âm thanh, bỏ qua lỗi. */
const safeRelease = (sound: Sound | null) => {
  try {
    sound?.release();
  } catch {}
};

/**
 * Phát một hiệu ứng âm thanh ngắn và trả về hàm để dừng. Không ném lỗi ra ngoài.
 * `onEnd` nhận true khi phát xong, false khi lỗi hoặc bị dừng trước lúc tải xong.
 * Trong component nên dùng useSoundEffects để tự dừng khi rời màn hình.
 */
export function playSfx(type: SfxType, onEnd?: (success: boolean) => void): () => void {
  const file = SFX_FILES[type];
  if (!file) {
    onEnd?.(false);
    return () => {};
  }
  try {
    let released = false;
    let sound: Sound | null = null;
    /** Tải xong thì phát, phát xong thì giải phóng bộ nhớ. */
    const onLoaded = (err: unknown) => {
      // Callback có thể chạy trước khi `new Sound` kịp gán vào biến, nên chờ sang lượt kế tiếp.
      if (!sound) {
        Promise.resolve().then(() => onLoaded(err));
        return;
      }
      if (err || released) {
        safeRelease(sound);
        onEnd?.(false);
        return;
      }
      try {
        sound.play((ok: boolean) => {
          safeRelease(sound);
          onEnd?.(ok);
        });
      } catch {
        safeRelease(sound);
        onEnd?.(false);
      }
    };
    sound = new Sound(file, Sound.MAIN_BUNDLE ?? '', onLoaded);
    return () => {
      released = true;
      try {
        sound?.stop(() => safeRelease(sound));
      } catch {}
    };
  } catch {
    onEnd?.(false);
    return () => {};
  }
}

export const sfx = { play: playSfx };
