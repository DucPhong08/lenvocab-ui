import { Pressable, Text, View } from 'react-native';
import { Camera, RefreshCw, UserRound } from 'lucide-react-native';
import type { ReviewCard } from '@/api/contracts';
import { cardWord } from '@/api/wordMappers';
import { CardImage } from '@/components/CardImage';
import { Brand, List, SectionHeader, StudyCard } from '@/components/Chrome';
import { LenCamera } from '@/components/LenCamera';
import { PrimaryButton } from '@/components/PrimaryButton';
import { WordRow } from '@/components/WordRow';
import { allWords, SESSION_SIZE } from '@/data/vocabulary';
import { useI18n, type Translations } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { useStyles } from './styles/styles';

/**
 * Chọn nội dung thẻ gợi ý theo thứ tự: đang tải, lỗi, có thẻ đến hạn, ôn lại kho, tạo thẻ đầu tiên.
 * Không trả `action` thì trang chủ hiện nút chụp ảnh thay vào đó.
 */
function studyAction({ home, review }: Translations, props: ScreenProps) {
  const { user, due, cards, loadingData, dataError, reloadData, navigate } = props;
  if (loadingData) return { title: review.loadingTitle, description: home.loadingDescription };
  if (dataError) {
    return {
      title: review.loadErrorTitle,
      description: home.errorDescription,
      action: home.reloadSchedule,
      icon: RefreshCw,
      onPress: () => reloadData().catch(() => {}),
    };
  }
  if (user && due.length) {
    return {
      title: home.dueTitle(due.length),
      label: home.dueLabel,
      action: home.startDue(Math.min(SESSION_SIZE, due.length)),
      onPress: () => navigate('flashcards'),
    };
  }
  if (user && cards.length) {
    return {
      title: home.reuseTitle,
      description: home.noDueDescription,
      action: home.startQuiz,
      onPress: () => navigate('quiz'),
    };
  }
  return {
    title: user ? home.createFirstCard : home.captureTitle,
    description: home.captureDescription,
  };
}

/** Thẻ có ảnh dạng sticker (đã tách nền) và đã có link ảnh. */
const hasSticker = (c: ReviewCard) => c.image_style === 'sticker' && !!c.image_url;

/** Trang chủ. Khách thấy 3 từ mẫu, người đã đăng nhập thấy 3 thẻ đầu trong kho. */
export function HomeScreen(props: ScreenProps) {
  const { navigate, token, openWord, cards, user, due, totalSaved, setSceneId, selectImage } = props;
  const { styles, colors } = useStyles();
  const { strings, locale } = useI18n();
  const { home, library, profile } = strings;
  const guest = !token && !user; // chưa đăng nhập
  // Ba từ hiện ở cuối trang: khách thấy từ mẫu, người dùng thấy thẻ của mình.
  const words = guest ? allWords.slice(0, 3) : cards.slice(0, 3).map(c => cardWord(c, locale));
  // Nội dung thẻ gợi ý, tính bằng hàm studyAction ở trên.
  const study = studyAction(strings, props);
  // Lưu JSX vào biến vì nút này có thể nằm ở hai chỗ khác nhau bên dưới.
  const cameraBtn = (
    <PrimaryButton
      label={home.startCamera}
      variant={study.action ? 'secondary' : 'primary'}
      icon={Camera}
      iconPosition="left"
      onPress={() => navigate('camera')}
    />
  );
  // Sticker để trang trí thẻ gợi ý, ưu tiên thẻ đến hạn. Không có thì hiện hình LenCamera.
  const sticker = token && user && (due.find(hasSticker) ?? cards.find(hasSticker));
  // Tên để chào: tên hiển thị, không có thì username, cuối cùng là chữ chung.
  const name = user?.display_name?.trim() || user?.username || profile.learner;

  return (
    <>
      {/* Logo và nút ảnh đại diện mở trang cá nhân. */}
      <View style={styles.homeTop}>
        <Brand />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={profile.title}
          onPress={() => navigate('profile')}
          style={styles.avatar}
        >
          {user ? (
            <Text style={styles.avatarText}>{(name[0] ?? '?').toUpperCase()}</Text>
          ) : (
            <UserRound size={22} color={colors.primaryText} />
          )}
        </Pressable>
      </View>
      <Text accessibilityRole="header" style={styles.homeTitle} numberOfLines={1}>
        {user ? home.greeting(name) : home.heroTitle}
      </Text>
      {/* Dòng tóm tắt: tổng số thẻ và số lượt quét còn lại hôm nay. */}
      {user && (
        <Text style={styles.homeSummary}>
          {home.summary(totalSaved, user.daily_quota_left)}
        </Text>
      )}
      {/* Thẻ gợi ý việc nên làm tiếp và nút mở máy ảnh. */}
      <View style={styles.homeActions}>
        <StudyCard
          label={study.label}
          illustration={
            sticker ? (
              <CardImage
                variant="preview"
                isSticker
                cardId={sticker.user_flashcard_id}
                imageUrl={sticker.image_url}
                token={token}
                fallback={sticker.keyword.charAt(0).toUpperCase()}
                label={sticker.keyword}
              />
            ) : (
              <LenCamera size={72} />
            )
          }
          title={study.title}
          description={study.description}
        >
          {study.action ? (
            <PrimaryButton label={study.action} icon={study.icon} onPress={study.onPress} />
          ) : (
            cameraBtn
          )}
        </StudyCard>
        {/* Thẻ gợi ý đã có nút riêng thì nút máy ảnh nằm ở dưới. */}
        {!!study.action && cameraBtn}
      </View>
      {guest && <Text style={styles.demoNote}>{home.guestNote}</Text>}
      {/* Danh sách ba từ, kèm lối vào kho từ hoặc học thử. */}
      {words.length > 0 && (
        <>
          <SectionHeader
            title={guest ? home.sampleCollectionTitle : home.collectionTitle}
            action={guest ? home.trySample : home.openSaved}
            onAction={() => navigate(guest ? 'flashcards' : 'saved')}
          />
          <List>
            {words.map(w => (
              <WordRow
                key={w.id}
                word={w}
                token={token}
                saved={!guest}
                onOpen={() => openWord(w.id)}
              />
            ))}
          </List>
        </>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={home.sampleA2B2}
        onPress={() => {
          // Bỏ ảnh đang chọn để màn kết quả hiện từ mẫu của chủ đề bàn học.
          setSceneId('desk');
          selectImage(null);
          navigate('results');
        }}
        style={styles.sampleLink}
      >
        <Text style={styles.sampleLinkText}>{library.samples(allWords.length)}</Text>
      </Pressable>
    </>
  );
}
