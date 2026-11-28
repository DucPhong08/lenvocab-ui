import RNFS from 'react-native-fs';

const CARD_AUDIO_PREFIX = 'lenvocab-card-audio-';
const cachedCardAudioPaths = new Set<string>();

export function getCardAudioPath(cardId: string) {
  const safeId = cardId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${RNFS.CachesDirectoryPath}/${CARD_AUDIO_PREFIX}${safeId}.mp3`;
}

export async function hasCachedCardAudio(path: string): Promise<boolean> {
  if (typeof RNFS.exists !== 'function') return false;
  try {
    return await RNFS.exists(path);
  } catch {
    return false;
  }
}

export function rememberCachedCardAudio(path: string) {
  cachedCardAudioPaths.add(path);
}

export function forgetCachedCardAudio(path: string) {
  cachedCardAudioPaths.delete(path);
}

export async function clearCachedCardAudio(cardId?: string) {
  if (cardId) {
    const path = getCardAudioPath(cardId);
    cachedCardAudioPaths.delete(path);
    await RNFS.unlink(path).catch(() => {});
    return;
  }
  const targets = new Set(cachedCardAudioPaths);
  cachedCardAudioPaths.clear();
  if (typeof RNFS.readDir === 'function' && RNFS.CachesDirectoryPath) {
    try {
      const entries = await RNFS.readDir(RNFS.CachesDirectoryPath);
      for (const entry of entries) {
        if (entry.name.startsWith(CARD_AUDIO_PREFIX)) {
          targets.add(entry.path);
        }
      }
    } catch {
      // Ignore directory listing errors
    }
  }
  await Promise.all(
    [...targets].map(path => RNFS.unlink(path).catch(() => {})),
  );
}

