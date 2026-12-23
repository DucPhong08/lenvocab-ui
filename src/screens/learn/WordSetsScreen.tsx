import { View } from 'react-native';
import { FolderOpen, Library, Lock, Plus } from 'lucide-react-native';
import { EmptyState, SectionHeader, TopBar } from '@/components/Chrome';
import { PrimaryButton } from '@/components/PrimaryButton';
import { getReadySets } from '@/data/vocabulary';
import { useAccountPlan } from '@/hooks/useAccountPlan';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { showAlert } from '@/utils/appAlert';
import { errorMessage } from '@/utils/common';
import { ModeRow } from './components/ModeRow';
import { useWordSets } from './hooks/useWordSets';
import { useStyles } from './styles/styles';

/** Danh sách bộ từ của người dùng, bên dưới là các bộ tạo sẵn dành cho tài khoản Plus. */
export function WordSetsScreen(props: ScreenProps) {
  const { navigate, goBack, openWordSet } = props;
  const { styles } = useStyles();
  const { strings, locale } = useI18n();
  const { wordSets, common } = strings;
  const { isPlus } = useAccountPlan(props.user);
  const { sets, error, reload } = useWordSets(props);
  const create = () => navigate('word-set');
  /** Tài khoản Free bấm vào bộ tạo sẵn thì được mời xem gói Plus ở màn Cá nhân. */
  const offerPlus = () =>
    showAlert(
      wordSets.plusOnlyTitle,
      wordSets.plusOnlyMessage,
      [
        { text: common.close, style: 'cancel' },
        { text: wordSets.viewPlus, isPreferred: true, onPress: () => navigate('profile') },
      ],
      'study',
    );

  return (
    <>
      <TopBar title={wordSets.title} onBack={goBack} />
      {sets?.length ? (
        <View style={styles.studyStack}>
          <PrimaryButton
            label={wordSets.create}
            icon={Plus}
            iconPosition="left"
            variant="secondary"
            onPress={create}
          />
          {sets.map(set => (
            <ModeRow
              key={set.id}
              icon={FolderOpen}
              title={set.name}
              description={wordSets.wordCount(set.card_ids.length)}
              onPress={() => openWordSet(set)}
            />
          ))}
        </View>
      ) : sets ? (
        <EmptyState
          title={wordSets.emptyTitle}
          description={wordSets.emptyDescription}
          action={wordSets.create}
          onPress={create}
        />
      ) : (
        <EmptyState
          loading={!error}
          title={error ? wordSets.loadErrorTitle : wordSets.loading}
          description={error ? errorMessage(error) : ''}
          action={error ? common.retry : undefined}
          onPress={reload}
        />
      )}
      <View style={styles.actionTop}>
        <SectionHeader title={wordSets.readyTitle} kicker={wordSets.readyKicker} />
        <View style={styles.setList}>
          {getReadySets(locale).map(set => (
            <ModeRow
              key={set.id}
              icon={isPlus ? Library : Lock}
              title={set.name}
              description={wordSets.wordCount(set.card_ids.length)}
              onPress={isPlus ? () => openWordSet(set) : offerPlus}
            />
          ))}
        </View>
      </View>
    </>
  );
}
