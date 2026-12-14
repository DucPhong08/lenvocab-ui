import { Image, Pressable, Text, View } from 'react-native';
import { ArrowRight } from 'lucide-react-native';
import { EmptyState } from '@/components/EmptyState';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ScreenTitle } from '@/components/ScreenTitle';
import { TopBar } from '@/components/TopBar';
import { getScene } from '@/data/getScene';
import { sceneImage } from '@/theme/sceneImage';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { useStyles } from './styles/styles';

export function HistoryScreen({
  navigate,
  goBack,
  history,
  openHistory,
}: ScreenProps) {
  const { styles, colors } = useStyles();
  const { strings, locale } = useI18n();
  return (
    <>
      <TopBar
        title={strings.camera.history}
        onBack={goBack ?? (() => navigate('home'))}
      />
      {!history.length ? (
        <EmptyState
          title={strings.history.emptyTitle}
          description={strings.history.emptyDescription}
          onPress={() => navigate('camera')}
          action={strings.history.startDiscover}
        />
      ) : (
        <>
          <ScreenTitle
            title={strings.history.countText(history.length)}
            subtitle={strings.history.subtitle}
          />
          {history.map(entry => {
            const scene = getScene(entry.sceneId, locale);
            const uri = entry.asset?.uri;
            const title =
              entry.result?.keyword ||
              (uri ? strings.history.yourPhoto : scene.title);
            const time = new Date(entry.timestamp).toLocaleString(
              locale === 'vi' ? 'vi-VN' : 'en-US',
              {
                day: 'numeric',
                month: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              },
            );
            return (
              <Pressable
                key={entry.id}
                accessibilityRole="button"
                accessibilityLabel={strings.history.openResult(title, time)}
                onPress={() => openHistory(entry)}
                style={styles.historyRow}
              >
                <Image
                  source={uri ? { uri } : sceneImage(scene.id)}
                  style={styles.historyImage}
                />
                <View style={styles.fill}>
                  <Text style={styles.historyTitle}>{title}</Text>
                  <Text style={styles.historyDate}>{time}</Text>
                  <Text style={styles.historyCaption}>
                    {entry.result
                      ? strings.history.yourPhoto
                      : strings.history.sampleCategory(
                          scene.words.length,
                          scene.category,
                        )}
                  </Text>
                </View>
                <ArrowRight size={17} color={colors.muted} />
              </Pressable>
            );
          })}
          <PrimaryButton
            label={strings.history.discoverMore}
            onPress={() => navigate('camera')}
            style={styles.actionTop18}
          />
        </>
      )}
    </>
  );
}
