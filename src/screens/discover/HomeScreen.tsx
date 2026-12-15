import { Pressable, Text, View } from 'react-native';
import { Camera, RefreshCw } from 'lucide-react-native';
import type { ReviewCard } from '@/api/contracts';
import { cardWord } from '@/api/wordMappers';
import { CardImage } from '@/components/CardImage';
import { Brand, LenCamera, SectionHeader, StudyCard } from '@/components/Chrome';
import { PrimaryButton } from '@/components/PrimaryButton';
import { WordGrid } from '@/components/WordGrid';
import { allWords, SESSION_SIZE } from '@/data/vocabulary';
import { useI18n, type Translations } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { useStyles } from './styles/styles';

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

const hasSticker = (c: ReviewCard) => c.image_style === 'sticker' && !!c.image_url;

export function HomeScreen(props: ScreenProps) {
  const { navigate, token, openWord, cards, user, due, totalSaved, setSceneId, selectImage } = props;
  const { styles } = useStyles();
  const { strings, locale } = useI18n();
  const { home, library, profile } = strings;
  const guest = !token && !user;
  const stats = [
    { label: home.statsDue, value: due.length, target: 'review' as const },
    { label: home.statsSaved, value: totalSaved, target: 'saved' as const },
    { label: home.statsQuota, value: user?.daily_quota_left ?? 0, target: 'camera' as const },
  ];
  const words = guest ? allWords.slice(0, 2) : cards.slice(0, 2).map(c => cardWord(c, locale));
  const study = studyAction(strings, props);
  const cameraBtn = (
    <PrimaryButton
      label={home.startCamera}
      variant={study.action ? 'secondary' : 'primary'}
      icon={Camera}
      iconPosition="left"
      onPress={() => navigate('camera')}
    />
  );
  const sticker = token && user && (due.find(hasSticker) ?? cards.find(hasSticker));
  const displayName =
    user?.display_name?.trim() || user?.username || (user ? profile.learner : profile.guest);
  const initial = (displayName[0] ?? '?').toUpperCase();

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
          <Text style={styles.avatarText}>{initial}</Text>
        </Pressable>
      </View>
      <Text accessibilityRole="header" style={styles.homeTitle}>
        {home.heroTitle}
      </Text>
      {!guest && user && (
        <View style={styles.statsRow}>
          {stats.map(stat => (
            <Pressable
              key={stat.target}
              accessibilityRole="button"
              accessibilityLabel={`${stat.label}: ${stat.value}`}
              onPress={() => navigate(stat.target)}
              style={styles.statPill}
            >
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel} numberOfLines={1}>
                {stat.label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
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
        {!!study.action && cameraBtn}
      </View>
      {guest && <Text style={styles.demoNote}>{home.guestNote}</Text>}
      {words.length > 0 && (
        <>
          <SectionHeader
            title={guest ? home.sampleCollectionTitle : home.collectionTitle}
            action={guest ? home.trySample : home.openSaved}
            onAction={() => navigate(guest ? 'flashcards' : 'saved')}
          />
          <WordGrid words={words} token={token} onOpen={w => openWord(w.id)} />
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
        <Text style={styles.sampleLinkText}>{library.samples(allWords.length)}</Text>
      </Pressable>
    </>
  );
}
