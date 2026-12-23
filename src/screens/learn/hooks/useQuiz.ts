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

/**
 * Chuẩn hóa chữ để so đáp án: bỏ khác biệt hoa thường, khoảng trắng thừa và dạng Unicode.
 * Không dùng toLocaleLowerCase vì rất chậm trên Android, làm quiz mở trễ vài giây.
 */
export const normalize = (val: string) =>
  val.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();

/** Giống normalize nhưng bỏ thêm dấu câu, dùng để so nghĩa. */
const meaningKey = (val: string) => normalize(val).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Bỏ từ trùng và từ không có nghĩa. */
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

/** Trả về bản sao đã trộn thứ tự (Fisher-Yates). */
function shuffle<T>(list: T[]) {
  const mixed = [...list];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  return mixed;
}

/** Tạo tối đa 4 đáp án cho một câu, gồm đáp án đúng, đã trộn thứ tự. */
function optionsFor(word: Word, pool: Word[]) {
  const terms = new Set<string>();
  const meanings = new Set<string>();
  const opts: Word[] = [];
  // Dừng ngay khi đủ 4 đáp án, không cần duyệt hết kho từ.
  for (const item of [word, ...shuffle(pool), ...allWords]) {
    const term = normalize(item.term);
    if (!term || terms.has(term)) continue;
    const labels = item.meaning.split(/[,;/]/).map(meaningKey).filter(Boolean);
    // Bỏ từ trùng nghĩa, nếu không một câu có thể có hai đáp án đúng.
    if (!labels.length || labels.some(l => meanings.has(l))) continue;
    opts.push(item);
    terms.add(term);
    labels.forEach(l => meanings.add(l));
    if (opts.length === 4) break;
  }
  return shuffle(opts);
}

/**
 * Tạo câu điền từ: tìm ví dụ chứa từ đúng một lần rồi thay bằng ____.
 * Trả undefined nếu không có ví dụ phù hợp.
 */
function contextFor(words: Word[]) {
  for (const word of words) {
    const escaped = word.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Tự kiểm tra ranh giới từ vì \b chỉ hiểu chữ cái không dấu.
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, 'giu');
    for (const example of [word.example, word.example2]) {
      if (example && [...example.matchAll(re)].length === 1) {
        return { word, example, sentence: example.replace(re, '$1____') };
      }
    }
  }
}

/**
 * Lập bài quiz: tối đa SESSION_SIZE câu chọn nghĩa, thêm một câu điền từ nếu có.
 * Thứ tự câu luôn được trộn, nên từ của câu điền từ cũng đổi theo.
 * `mixPool` là true thì chọn từ ngẫu nhiên trong cả kho, không thì lấy các từ đứng đầu.
 * `remaining` là các từ để dành cho lượt sau.
 */
function createQuiz(words: Word[], mixPool = false) {
  const unique = uniqueWords(words);
  const pool = mixPool ? shuffle(unique) : unique;
  const questions = shuffle(pool.slice(0, SESSION_SIZE));
  return {
    questions,
    optionSets: questions.map(w => optionsFor(w, pool)),
    context: contextFor(questions),
    remaining: pool.slice(SESSION_SIZE),
  };
}

/**
 * Hook cho một bài quiz: câu hỏi, đáp án, điểm, từ sai và tiến độ bộ từ mẫu.
 * Lấy từ theo thứ tự: practiceWords, thẻ đến hạn, kho thẻ. Khách thì dùng từ mẫu.
 * Kết quả quiz không làm thay đổi lịch ôn.
 * Cách dùng: const q = useQuiz(props); q.selectOption(id); q.nextQuestion();
 */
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
  // Nguồn từ của bài: từ chọn sẵn, thẻ đến hạn, kho thẻ hoặc từ mẫu.
  const pool =
    practiceWords ?? (user ? (due.length ? due : cards).map(c => cardWord(c, locale)) : allWords);
  // Thẻ đến hạn và từ mẫu phải học theo thứ tự, chỉ kho thẻ mới chọn từ ngẫu nhiên.
  const mixPool = practiceWords === undefined && !!user && !due.length;
  // Đã có đủ dữ liệu để tạo bài chưa.
  const ready = practiceWords !== undefined || !user || (!loadingData && !dataError);
  // Chỉ từ mẫu mới lưu tiến độ trên máy. Thẻ của người dùng thì null.
  const sample =
    practiceWords !== undefined || !user
      ? samplePool(pool, practiceWords !== undefined ? 'practice' : 'guest')
      : null;
  const sampleKey = sample?.key ?? null;
  // Hai ref giữ giá trị mới nhất cho effect và hàm chạy sau khi chờ.
  const latestSample = useRef(sample);
  latestSample.current = sample;
  const latestPool = useRef({ words: pool, mixPool });
  latestPool.current = { words: pool, mixPool };
  // Bài đang làm. Từ mẫu thì chờ đọc tiến độ xong mới tạo bài.
  const [quiz, setQuiz] = useState(() => createQuiz(ready && !sample ? pool : [], mixPool));
  // Dữ liệu chưa sẵn lúc mở màn thì tạo bài khi dữ liệu về.
  const waitingForData = useRef(!ready);
  const prevSampleKey = useRef(sampleKey); // để biết bộ từ có đổi không
  const active = useRef(false); // màn quiz còn mở không
  const retrying = useRef(false); // đang làm lại các từ sai
  const groupCompleted = useRef(false); // đã lưu tiến độ của nhóm này
  const [loadingProgress, setLoadingProgress] = useState(!!sample); // đang đọc tiến độ trên máy
  const [sampleComplete, setSampleComplete] = useState(false); // đã học hết bộ từ mẫu
  const [progressError, setProgressError] = useState(false); // không đọc hoặc ghi được tiến độ
  const [index, setIndex] = useState(0); // câu đang làm, tính từ 0
  const [selected, setSelected] = useState<string | null>(null);
  // Chặn trả lời hai lần trước khi state kịp cập nhật.
  const selectedRef = useRef<string | null>(null);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState<Word[]>([]);
  const [done, setDone] = useState(false);

  /** Nạp bài mới và xóa kết quả của bài cũ. */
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
    // Rời màn quiz thì đánh dấu, để lỗi ghi tiến độ đến muộn không cập nhật state.
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  useEffect(() => {
    // Từ mẫu thì phải đọc tiến độ để bỏ các từ đã học. Thẻ của người dùng thì tạo bài ngay.
    const cur = latestSample.current;
    const changed = prevSampleKey.current !== sampleKey;
    prevSampleKey.current = sampleKey;
    if (!cur) {
      if (changed || (waitingForData.current && ready)) {
        const { words, mixPool: mix } = latestPool.current;
        reset(createQuiz(ready ? words : [], mix));
        waitingForData.current = !ready;
      }
      setLoadingProgress(false);
      return;
    }
    // Đọc tiến độ rồi tạo bài từ các từ chưa học. Đọc lỗi thì vẫn cho học cả bộ, kèm cảnh báo.
    let cancelled = false;
    setLoadingProgress(true);
    setProgressError(false);
    reset(createQuiz([]));
    (async () => {
      try {
        const completed = await loadSampleProgress(cur);
        if (cancelled) return;
        const nextQuiz = createQuiz(latestPool.current.words.filter(w => !completed.includes(w.id)));
        reset(nextQuiz);
        setSampleComplete(nextQuiz.questions.length === 0);
      } catch {
        if (cancelled) return;
        reset(createQuiz(latestPool.current.words));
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
    // Trả lời xong thì cuộn xuống để thấy nhận xét và nút sang câu.
    if (!selected) return;
    // Chờ phần nhận xét hiện ra rồi mới cuộn xuống.
    const timer = setTimeout(scrollToEnd, 100);
    return () => clearTimeout(timer);
  }, [selected, scrollToEnd]);

  // Câu điền từ luôn là câu cuối.
  const isContext = !!quiz.context && index === quiz.questions.length;
  const word = isContext ? quiz.context!.word : quiz.questions[index];
  const options = quiz.optionSets[index] ?? [];
  const total = quiz.questions.length + (quiz.context ? 1 : 0); // tính cả câu điền từ

  /** Ghi tiến độ ở nền. Lỗi chỉ bật cảnh báo, không chặn bài học. */
  const persist = (job: Promise<unknown>, key: string) =>
    job.catch(() => {
      if (active.current && latestSample.current?.key === key) setProgressError(true);
    });

  /** Ghi nhận câu trả lời, mỗi câu chỉ một lần. */
  const answer = (id: string) => {
    if (loadingProgress || selectedRef.current || !word) return;
    selectedRef.current = id;
    setSelected(id);
    if (id === word.id) setScore(v => v + 1);
    else setMissed(list => (list.some(x => x.id === word.id) ? list : [...list, word]));
  };

  /** Bắt đầu bài mới. Có `remainingWords` nghĩa là ôn lại từ sai, không tính vào tiến độ. */
  const start = (words: Word[], remainingWords?: Word[]) => {
    if (loadingProgress) return;
    const nextQuiz = createQuiz(words, mixPool);
    if (remainingWords) nextQuiz.remaining = remainingWords;
    reset(nextQuiz);
    retrying.current = remainingWords !== undefined;
    scrollToTop();
  };

  /** Sang câu kế tiếp. Ở câu cuối thì kết thúc và lưu tiến độ của bộ từ mẫu. */
  const nextQuestion = () => {
    if (!selectedRef.current || done || loadingProgress) return;
    // Câu cuối: kết thúc bài. Ôn lại từ sai thì không lưu tiến độ.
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

  /** Xóa tiến độ và học lại bộ từ từ đầu. */
  const restart = () => {
    if (loadingProgress) return;
    const cur = latestSample.current;
    if (cur) persist(resetSampleProgress(cur), cur.key);
    start(latestPool.current.words);
  };

  return {
    done,
    index,
    nextQuestion,
    options,
    questions: quiz.questions,
    restart,
    // `more` học tiếp các từ còn lại, `retryMissed` làm lại các từ sai.
    more: () => start(quiz.remaining),
    retryMissed: () => start(missed, quiz.remaining),
    remaining: quiz.remaining.length,
    context: quiz.context,
    isContext,
    total,
    answerContext: (val: string) => {
      if (isContext && normalize(val)) {
        // 'incorrect-context' là id giả để đánh dấu trả lời sai.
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
