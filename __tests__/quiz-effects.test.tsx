import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { AppState, AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { defaultTheme } from '@/theme';
import { QuizScreen } from '@/screens/learn/QuizScreen';
import { EffectsContext } from '@/hooks/useEffects';
import { playSfx } from '@/utils/sfx';
import type { ScreenProps } from '@/types/screen';

jest.mock('lucide-react-native');
jest.mock('@/utils/sfx', () => ({ playSfx: jest.fn(() => jest.fn()) }));
jest.mock('@/hooks/useAudio', () => ({ useAudio: () => ({ play: jest.fn(), isPlaying: false }) }));
let mockDone = false;
let mockMissed: { id: string; term: string; meaning: string }[] = [];
jest.mock('@/screens/learn/hooks/useQuiz', () => ({ useQuiz: () => ({
  done: mockDone, index: 0, word: { id: 'cup', term: 'cup', meaning: 'cốc' },
  total: 10, score: 8, questions: [], options: [], missed: mockMissed, remaining: 0,
  selected: null, restart: jest.fn(), more: jest.fn(), retryMissed: jest.fn(),
}) }));
test('completion celebrates once and a later muted round keeps the same quiz result', async () => {
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  const props = { navigate: jest.fn(), practiceWords: [], due: [], cards: [] } as unknown as ScreenProps;
  const view = (soundEnabled: boolean) => <EffectsContext.Provider value={{ animationsEnabled: true, soundEnabled }}><QuizScreen {...props} /></EffectsContext.Provider>;
  let renderer!: Renderer.ReactTestRenderer;
  await act(async () => { renderer = Renderer.create(view(true)); });
  expect(playSfx).not.toHaveBeenCalled();
  await act(async () => { mockDone = true; renderer.update(view(true)); });
  expect(playSfx).toHaveBeenCalledTimes(1);
  expect(playSfx).toHaveBeenCalledWith('levelUp');
  expect(renderer.root.findAllByProps({ testID: 'lottie-view' }).length).toBeGreaterThan(0);
  await act(async () => renderer.update(view(true)));
  expect(playSfx).toHaveBeenCalledTimes(1);
  await act(async () => { mockDone = false; renderer.update(view(false)); });
  await act(async () => { mockDone = true; renderer.update(view(false)); });
  expect(playSfx).toHaveBeenCalledTimes(1);
  const result = JSON.stringify(renderer.toJSON());
  expect(result).toContain('8');
  expect(result).toContain('10');
  await act(async () => renderer.unmount());
  jest.restoreAllMocks();
});

test('missed quiz items render inside bordered white surface cards', async () => {
  mockDone = true;
  mockMissed = [{ id: 'cup', term: 'cup', meaning: 'cốc' }];
  const props = { navigate: jest.fn(), practiceWords: [], due: [], cards: [] } as unknown as ScreenProps;
  let renderer!: Renderer.ReactTestRenderer;
  await act(async () => {
    renderer = Renderer.create(
      <EffectsContext.Provider value={{ animationsEnabled: true, soundEnabled: false }}>
        <QuizScreen {...props} />
      </EffectsContext.Provider>,
    );
  });
  const missedCard = renderer.root.findAll(node => {
    if (node.type !== View) return false;
    const flat = StyleSheet.flatten(node.props.style);
    return (
      flat?.backgroundColor === defaultTheme.colors.surface &&
      flat?.borderColor === defaultTheme.colors.line &&
      flat?.borderWidth === 1 &&
      node.findAllByType(Text).some(item => item.props.children === 'cup')
    );
  });
  expect(missedCard.length).toBeGreaterThan(0);
  await act(async () => renderer.unmount());
  mockDone = false;
  mockMissed = [];
});
