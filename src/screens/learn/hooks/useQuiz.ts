import { useCallback, useEffect, useRef, useState } from 'react';
import { cardWord } from '@/api/wordMappers';
import { allWords, SESSION_SIZE, type Word } from '@/data/vocabulary';
import { useI18n } from '@/i18n';
import {
  completeSampleGroup,
  loadSampleProgress,
  resetSampleProgress,
  samplePool,
} from '@/services/learning/sampleProgress';
import type { ScreenProps } from '@/types/screen';

export const normalize = (val: string) =>
  val.normalize('NFKC').toLocaleLowerCase('vi').replace(/\s+/gu, ' ').trim();

const meaningKey = (val: string) => normalize(val).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

function uniqueWords(words: Word[]) {
  const terms = new Set<string>();
  const ids = new Set<string>();
  return words.filter(w => {
    const term = normalize(w.term);
    if (!term || !meaningKey(w.meaning) || terms.has(term) || ids.has(w.id)) return false;
    terms.add(term);
    ids.add(w.id);
    return true;
  });
}

function optionsFor(word: Word, pool: Word[]) {
  const meanings = new Set<string>();
  const opts: Word[] = [];
  for (const item of uniqueWords([word, ...pool, ...allWords])) {
    const labels = item.meaning.split(/[,;/]/).map(meaningKey).filter(Boolean);
    if (!labels.length || labels.some(l => meanings.has(l))) continue;
    opts.push(item);
    labels.forEach(l => meanings.add(l));
    if (opts.length === 4) break;
  }
  for (let i = opts.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [opts[i], opts[j]] = [opts[j], opts[i]];
  }
  return opts;
}

function contextFor(words: Word[]) {
  for (const word of words) {
    const escaped = word.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, 'giu');
    for (const example of [word.example, word.example2]) {
      if (example && [...example.matchAll(re)].length === 1) {
        return { word, example, sentence: example.replace(re, '$1____') };
      }
    }
  }
}

function createQuiz(words: Word[]) {
  const pool = uniqueWords(words);
  const questions = pool.slice(0, SESSION_SIZE);
  return {
    questions,
    optionSets: questions.map(w => optionsFor(w, pool)),
    context: contextFor(questions),
    remaining: pool.slice(SESSION_SIZE),
  };
}

export function useQuiz({
  scrollToEnd,
  scrollToTop,
  user,
  cards,
  due,
  loadingData,
  dataError,
  practiceWords,
}: Pick<
  ScreenProps,
  | 'scrollToEnd'
  | 'scrollToTop'
  | 'user'
  | 'cards'
  | 'due'
  | 'loadingData'
  | 'dataError'
  | 'practiceWords'
>) {
  const { locale } = useI18n();
  const pool =
    practiceWords ?? (user ? (due.length ? due : cards).map(c => cardWord(c, locale)) : allWords);
  const ready = practiceWords !== undefined || !user || (!loadingData && !dataError);
  const sample =
    practiceWords !== undefined || !user
      ? samplePool(pool, practiceWords !== undefined ? 'practice' : 'guest')
      : null;
  const sampleKey = sample?.key ?? null;
  const latestSample = useRef(sample);
  latestSample.current = sample;
  const latestPool = useRef(pool);
  latestPool.current = pool;
  const [quiz, setQuiz] = useState(() => createQuiz(ready && !sample ? pool : []));
  const waitingForData = useRef(!ready);
  const prevSampleKey = useRef(sampleKey);
  const active = useRef(false);
  const retrying = useRef(false);
  const groupCompleted = useRef(false);
  const [loadingProgress, setLoadingProgress] = useState(!!sample);
  const [sampleComplete, setSampleComplete] = useState(false);
  const [progressError, setProgressError] = useState(false);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const selectedRef = useRef<string | null>(null);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState<Word[]>([]);
  const [done, setDone] = useState(false);

  const reset = useCallback((nextQuiz: ReturnType<typeof createQuiz>) => {
    setQuiz(nextQuiz);
    setIndex(0);
    setScore(0);
    setMissed([]);
    selectedRef.current = null;
    setSelected(null);
    setDone(false);
    setSampleComplete(false);
    retrying.current = false;
    groupCompleted.current = false;
  }, []);

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  useEffect(() => {
    const cur = latestSample.current;
    const changed = prevSampleKey.current !== sampleKey;
    prevSampleKey.current = sampleKey;
    if (!cur) {
      if (changed || (waitingForData.current && ready)) {
        reset(createQuiz(ready ? latestPool.current : []));
        waitingForData.current = !ready;
      }
      setLoadingProgress(false);
      return;
    }
    let cancelled = false;
    setLoadingProgress(true);
    setProgressError(false);
    reset(createQuiz([]));
    (async () => {
      try {
        const completed = await loadSampleProgress(cur);
        if (cancelled) return;
        const nextQuiz = createQuiz(latestPool.current.filter(w => !completed.includes(w.id)));
        reset(nextQuiz);
        setSampleComplete(nextQuiz.questions.length === 0);
      } catch {
        if (cancelled) return;
        reset(createQuiz(latestPool.current));
        setProgressError(true);
      } finally {
        if (!cancelled) setLoadingProgress(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sampleKey, ready, reset]);

  useEffect(() => {
    if (!selected) return;
    const timer = setTimeout(scrollToEnd, 100);
    return () => clearTimeout(timer);
  }, [selected, scrollToEnd]);

  const isContext = !!quiz.context && index === quiz.questions.length;
  const word = isContext ? quiz.context!.word : quiz.questions[index];
  const options = quiz.optionSets[index] ?? [];
  const total = quiz.questions.length + (quiz.context ? 1 : 0);

  const persist = (job: Promise<unknown>, key: string) =>
    job.catch(() => {
      if (active.current && latestSample.current?.key === key) setProgressError(true);
    });

  const answer = (id: string) => {
    if (loadingProgress || selectedRef.current || !word) return;
    selectedRef.current = id;
    setSelected(id);
    if (id === word.id) setScore(v => v + 1);
    else setMissed(list => (list.some(x => x.id === word.id) ? list : [...list, word]));
  };

  const start = (words: Word[], remainingWords?: Word[]) => {
    if (loadingProgress) return;
    const nextQuiz = createQuiz(words);
    if (remainingWords) nextQuiz.remaining = remainingWords;
    reset(nextQuiz);
    retrying.current = remainingWords !== undefined;
    scrollToTop();
  };

  const nextQuestion = () => {
    if (!selectedRef.current || done || loadingProgress) return;
    if (index === total - 1) {
      setDone(true);
      const cur = latestSample.current;
      if (cur && !retrying.current && !groupCompleted.current) {
        groupCompleted.current = true;
        persist(
          completeSampleGroup(
            cur,
            quiz.questions.map(q => q.id),
          ),
          cur.key,
        );
      }
    } else {
      setIndex(v => v + 1);
      selectedRef.current = null;
      setSelected(null);
    }
    scrollToTop();
  };

  const restart = () => {
    if (loadingProgress) return;
    const cur = latestSample.current;
    if (cur) persist(resetSampleProgress(cur), cur.key);
    start(latestPool.current);
  };

  return {
    done,
    index,
    nextQuestion,
    options,
    questions: quiz.questions,
    restart,
    more: () => start(quiz.remaining),
    retryMissed: () => start(missed, quiz.remaining),
    remaining: quiz.remaining.length,
    context: quiz.context,
    isContext,
    total,
    answerContext: (val: string) => {
      if (isContext && normalize(val)) {
        answer(normalize(val) === normalize(word.term) ? word.id : 'incorrect-context');
      }
    },
    missed,
    score,
    selected,
    selectOption: (id: string) => {
      if (!isContext && options.some(o => o.id === id)) answer(id);
    },
    word,
    loadingProgress,
    sampleComplete,
    progressError,
  };
}
