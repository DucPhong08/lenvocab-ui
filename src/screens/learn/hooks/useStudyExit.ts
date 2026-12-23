import { useCallback, useEffect } from 'react';
import { BackHandler } from 'react-native';
import type { ScreenProps } from '@/types/screen';
import { useI18n } from '@/i18n';
import { showAlert } from '@/utils/appAlert';

/**
 * Hook thoát màn học, xử lý cả nút Back của Android.
 * Đang lưu điểm (`busy`) thì chặn, đang học dở (`active`) thì hỏi trước, còn lại về màn Ôn tập.
 * Cách dùng: const exit = useStudyExit({ navigate, active: !!word, busy });
 */
export function useStudyExit({
  navigate,
  active,
  busy = false,
}: {
  navigate: ScreenProps['navigate'];
  active: boolean;
  busy?: boolean;
}) {
  const { strings } = useI18n();
  // Ba trường hợp: đang lưu điểm, không có gì dở dang, và đang học dở.
  const exit = useCallback(() => {
    if (busy) {
      showAlert(strings.study.savingTitle, strings.study.savingMessage, [], 'study');
      return;
    }
    if (!active) {
      navigate('review');
      return;
    }
    showAlert(
      strings.study.exitTitle,
      strings.study.exitMessage,
      [
        { text: strings.common.continue, style: 'cancel', isPreferred: true },
        { text: strings.study.exitAction, onPress: () => navigate('review') },
      ],
      'study',
    );
  }, [active, busy, navigate, strings]);
  useEffect(() => {
    // Nút Back của Android cũng chạy hàm exit.
    // Trả true để báo là đã xử lý, hệ thống không tự thoát app.
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      exit();
      return true;
    });
    return () => listener.remove();
  }, [exit]);
  return exit;
}
