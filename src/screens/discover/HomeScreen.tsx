import { Pressable, Text, View } from 'react-native';
import { useI18n, type Translations } from '@/i18n';
import { Camera, RefreshCw } from 'lucide-react-native';
import { Brand } from '@/components/Brand';
import { SectionHeader } from '@/components/SectionHeader';
import { CardImage } from '@/components/CardImage';
import { WordGrid } from '@/components/WordGrid';
import { LenCamera } from '@/components/LenCamera';
import { StudyCard } from '@/components/StudyCard';
import { PrimaryButton } from '@/components/PrimaryButton';
import { cardWord } from '@/api/mappers/cardWord';
import { allWords } from '@/data/scenes';
import { SESSION_SIZE } from '@/data/study';
import type { ReviewCard } from '@/api/contracts';
import type { ScreenProps } from '@/types/screen';
import { useStyles } from './styles/styles';

function studyAction({ home, review }: Translations, props: ScreenProps) {
  const { user, due, cards, loadingData, dataError, reloadData, navigate } =
    props;
  if (loadingData)
    return { title: review.loadingTitle, description: home.loadingDescription };
  if (dataError)
    return {
      title: review.loadErrorTitle,
      description: home.errorDescription,
      action: home.reloadSchedule,
      icon: RefreshCw,
      onPress: () => reloadData().catch(() => {}),
    };
  if (user && due.length)
    return {
      title: home.dueTitle(due.length),
      label: home.dueLabel,
      action: home.startDue(Math.min(SESSION_SIZE, due.length)),
      onPress: () => navigate('flashcards'),
    };
  if (user && cards.length)
    return {
      title: home.reuseTitle,
      description: home.noDueDescription,
      action: home.startQuiz,
      onPress: () => navigate('quiz'),
    };
  return {
    title: user ? home.createFirstCard : home.captureTitle,
    description: home.captureDescription,
  };
}

function hasSticker(card: ReviewCard) {
  return card.image_style === 'sticker' && !!card.image_url;
}

export function HomeScreen(props: ScreenProps) {
  const {
    navigate,
    token,
    openWord,
    cards,
    user,
    due,
    setSceneId,
    selectImage,
  } = props;
  const { styles } = useStyles();
  const { strings } = useI18n();
  const { home, library, profile } = strings;
  const guest = !token && !user;
  const words = guest ? allWords.slice(0, 2) : cards.slice(0, 2).map(cardWord);
  const study = studyAction(strings, props);
  const camera = (
    <PrimaryButton
      label={home.startCamera}
      variant={study.action ? 'secondary' : 'primary'}
      icon={Camera}
      iconPosition="left"
      onPress={() => navigate('camera')}
    />
  );
  const sticker =
    token && user && (due.find(hasSticker) ?? cards.find(hasSticker));
  return (
    <>
      <View style={styles.homeTop}>
        <Brand />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={profile.title}
          onPress={() => navigate('profile')}
          style={styles.avatar}
        >
          <Text style={styles.avatarText}>
            {(user?.display_name || user?.username || 'K')[0].toUpperCase()}
          </Text>
        </Pressable>
      </View>
      <Text accessibilityRole="header" style={styles.homeTitle}>
        {home.heroTitle}
      </Text>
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
            <PrimaryButton
              label={study.action}
              icon={study.icon}
              onPress={study.onPress}
            />
          ) : (
            camera
          )}
        </StudyCard>
        {!!study.action && camera}
      </View>
      {guest && <Text style={styles.demoNote}>{home.guestNote}</Text>}
      {words.length > 0 && (
        <>
          <SectionHeader
            title={guest ? home.sampleCollectionTitle : home.collectionTitle}
            action={guest ? home.trySample : home.openSaved}
            onAction={() => navigate(guest ? 'flashcards' : 'saved')}
          />
          <WordGrid
            words={words}
            token={token}
            onOpen={word => openWord(word.id)}
          />
        </>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={home.sampleA2B2}
        onPress={() => {
          setSceneId('desk');
          selectImage(null);
          navigate('results');
        }}
        style={styles.sampleLink}
      >
        <Text style={styles.sampleLinkText}>
          {library.samples(allWords.length)}
        </Text>
      </Pressable>
    </>
  );
}
