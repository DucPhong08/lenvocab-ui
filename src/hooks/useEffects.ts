import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AccessibilityInfo, AppState } from 'react-native';
import { playSfx, type SfxType } from '@/utils/sfx';

export const EffectsContext = createContext({
  animationsEnabled: true,
  soundEnabled: true,
});

export function useForeground() {
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const listener = AppState.addEventListener('change', state =>
      setActive(state === 'active'),
    );
    return () => listener.remove();
  }, []);
  return active;
}

export function useReduceMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let active = true;
    let changed = false;
    const listener = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      value => {
        changed = true;
        setReduced(value);
      },
    );
    (async () => {
      try {
        const value = await AccessibilityInfo.isReduceMotionEnabled();
        if (active && !changed) setReduced(value);
      } catch {}
    })();
    return () => {
      active = false;
      listener.remove();
    };
  }, []);
  return reduced;
}

export function useSoundEffects() {
  const { soundEnabled } = useContext(EffectsContext);
  const active = useForeground();
  const stop = useRef<(() => void) | undefined>(undefined);
  useEffect(
    () => () => {
      stop.current?.();
      stop.current = undefined;
    },
    [soundEnabled, active],
  );
  return useCallback(
    (type: SfxType) => {
      stop.current?.();
      stop.current = undefined;
      if (soundEnabled && active) stop.current = playSfx(type);
    },
    [soundEnabled, active],
  );
}
