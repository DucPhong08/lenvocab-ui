import Sound from 'react-native-sound';

export type SfxType = 'flip' | 'correct' | 'wrong' | 'levelUp';

const SFX_FILES: Record<SfxType, string> = {
  flip: 'card_flip.mp3',
  correct: 'answer_correct.mp3',
  wrong: 'answer_wrong.mp3',
  levelUp: 'level_up.mp3',
};

const safeRelease = (sound: Sound | null) => {
  try {
    sound?.release();
  } catch {}
};

export function playSfx(type: SfxType, onEnd?: (success: boolean) => void): () => void {
  const file = SFX_FILES[type];
  if (!file) {
    onEnd?.(false);
    return () => {};
  }
  try {
    let released = false;
    let sound: Sound | null = null;
    const onLoaded = (err: unknown) => {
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
