import { Pressable, Text, View } from 'react-native';
import { useI18n } from '@/i18n';
import { Camera } from 'lucide-react-native';
import { Brand } from '@/components/Brand';
import { SectionHeader } from '@/components/SectionHeader';
import { CardImage } from '@/components/CardImage';
import { WordGrid } from '@/components/WordGrid';
import { LenCamera } from '@/components/LenCamera';
import { StudyCard } from '@/components/StudyCard';
import { PrimaryButton } from '@/components/PrimaryButton';
import { EmptyState } from '@/components/EmptyState';
import { cardWord } from '@/api/mappers/cardWord';
import { allWords } from '@/data/scenes';
import { SESSION_SIZE } from '@/data/study';
import type { ReviewCard } from '@/api/contracts';
import type { ScreenProps } from '@/types/screen';
import { useStyles } from './styles/styles';

function hasSticker(card: ReviewCard) {
  return card.image_style === 'sticker' && !!card.image_url;
}

export function HomeScreen({
  navigate,
  token,
  openWord,
  cards,
  user,
  due,
  loadingData,
  dataError,
  reloadData,
  setSceneId,
  selectImage,
}: ScreenProps) {
  const { styles } = useStyles();
  const { strings } = useI18n();
  const words = user ? cards.slice(0, 2).map(cardWord) : allWords.slice(0, 2);
  const count = Math.min(SESSION_SIZE, due.length);
  const hasCards = cards.length > 0;
  const next = user && count ? 'flashcards' : hasCards ? 'quiz' : 'camera';
  const sticker =
    token && user && (due.find(hasSticker) ?? cards.find(hasSticker));
  return (
    <>
      <View style={styles.homeTop}>
        <Brand />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={strings.profile.title}
          onPress={() => navigate('profile')}
          style={styles.avatar}
        >
          <Text style={styles.avatarText}>
            {(user?.display_name || user?.username || 'K')[0].toUpperCase()}
          </Text>
        </Pressable>
      </View>
      <Text accessibilityRole="header" style={styles.homeTitle}>
        {strings.home.heroTitle}
      </Text>
      <View style={styles.homeActions}>
        <StudyCard
          label={next === 'flashcards' ? strings.home.dueLabel : undefined}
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
          title={
            next === 'flashcards'
              ? strings.home.dueTitle(due.length)
              : hasCards
              ? strings.home.reuseTitle
              : strings.home.captureTitle
          }
          description={
            dataError
              ? strings.home.errorDescription
              : loadingData
              ? strings.home.loadingDescription
              : next === 'flashcards'
              ? undefined
              : hasCards
              ? strings.home.noDueDescription
              : strings.home.captureDescription
          }
        >
          <PrimaryButton
            label={
              next === 'flashcards'
                ? strings.home.startDue(count)
                : hasCards
                ? strings.home.startQuiz
                : strings.home.startCamera
            }
            disabled={!!user && loadingData && !hasCards}
            onPress={() => navigate(next)}
          />
        </StudyCard>
        {(hasCards || count > 0) && (
          <PrimaryButton
            label={strings.home.startCamera}
            variant="secondary"
            icon={Camera}
            iconPosition="left"
            onPress={() => navigate('camera')}
          />
        )}
        {dataError && words.length > 0 && (
          <PrimaryButton
            label={strings.home.reloadSchedule}
            variant="secondary"
            onPress={() => reloadData().catch(() => {})}
          />
        )}
      </View>
      {!user && <Text style={styles.demoNote}>{strings.home.guestNote}</Text>}
      <SectionHeader
        title={
          user
            ? strings.home.collectionTitle
            : strings.home.sampleCollectionTitle
        }
        action={user ? strings.home.openSaved : strings.home.trySample}
        onAction={() => navigate(user ? 'saved' : 'flashcards')}
      />
      <WordGrid words={words} token={token} onOpen={openWord} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={strings.home.sampleA2B2}
        onPress={() => {
          setSceneId('desk');
          selectImage(null);
          navigate('results');
        }}
        style={styles.sampleLink}
      >
        <Text style={styles.sampleLinkText}>
          {strings.library.samples(allWords.length)}
        </Text>
      </Pressable>
      {user && !words.length && (
        <EmptyState
          loading={loadingData}
          title={
            loadingData
              ? strings.home.loadingCards
              : dataError
              ? strings.home.loadCardsError
              : strings.home.createFirstCard
          }
          description={dataError || strings.home.captureDescription}
          action={
            loadingData
              ? undefined
              : dataError
              ? strings.home.reloadCards
              : strings.home.scanFirstPhoto
          }
          onPress={
            dataError
              ? () => reloadData().catch(() => {})
              : () => navigate('camera')
          }
        />
      )}
    </>
  );
}
