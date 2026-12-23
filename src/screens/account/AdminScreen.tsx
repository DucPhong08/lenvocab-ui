import { Switch, Text, View } from 'react-native';
import type { AdminStats, SystemSettings } from '@/api/contracts';
import { EmptyState, Eyebrow, List, TopBar } from '@/components/Chrome';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { showAlert } from '@/utils/appAlert';
import { errorMessage } from '@/utils/common';
import { PreferenceChoices } from './components/PreferenceChoices';
import { useAdmin } from './hooks/useAdmin';
import { useStyles } from './styles/styles';

const CHART_HEIGHT = 96; // chiều cao cột cao nhất của biểu đồ
/** Các mức có sẵn cộng với mức đang dùng, xếp tăng dần. */
const choices = (presets: number[], current: number) =>
  [...new Set([...presets, current])].sort((a, b) => a - b);

/** Màn quản trị, chỉ tài khoản admin mở được: số liệu chung và cấu hình cho mọi người dùng. */
export function AdminScreen(props: ScreenProps) {
  const { styles, colors } = useStyles();
  const { admin, common } = useI18n().strings;
  const { data, error, saving, reload, save } = useAdmin(props);
  const topBar = <TopBar title={admin.title} onBack={props.goBack} />;

  if (!data) {
    return (
      <>
        {topBar}
        <EmptyState
          loading={!error}
          title={error ? admin.loadErrorTitle : admin.loading}
          description={error ? errorMessage(error) : ''}
          action={error ? common.retry : undefined}
          onPress={reload}
        />
      </>
    );
  }

  const { stats, settings } = data;
  const update = (changes: Partial<SystemSettings>) =>
    save(changes).catch(err => showAlert(admin.saveErrorTitle, errorMessage(err)));
  /** Bật bảo trì thì cả hệ thống ngừng quét ảnh nên phải hỏi lại, tắt thì làm luôn. */
  const onMaintenance = (on: boolean) => {
    if (!on) return update({ maintenance_mode: false });
    showAlert(admin.maintenanceConfirmTitle, admin.maintenanceHint, [
      { text: common.cancel, style: 'cancel' },
      {
        text: admin.maintenanceConfirm,
        style: 'destructive',
        onPress: () => update({ maintenance_mode: true }),
      },
    ]);
  };

  return (
    <>
      {topBar}
      <View style={styles.statGrid}>
        {[
          { label: admin.totalUsers, value: stats.total_users },
          { label: admin.plusUsers, value: stats.plus_users },
          { label: admin.newUsers, value: stats.new_users },
          { label: admin.savedCards, value: stats.saved_cards },
        ].map(({ label, value }) => (
          <View key={label} style={styles.statCard} accessible>
            <Text style={styles.statValue}>{value}</Text>
            <Text style={styles.menuHint}>{label}</Text>
          </View>
        ))}
      </View>

      <Eyebrow>
        {admin.reviews(stats.reviews_by_day.reduce((sum, day) => sum + day.count, 0))}
      </Eyebrow>
      <ReviewChart days={stats.reviews_by_day} />

      <Eyebrow>{admin.settings}</Eyebrow>
      <List style={styles.menu}>
        <PreferenceChoices
          label={admin.freeQuota}
          hint={admin.quotaHint}
          values={choices([5, 10, 20], settings.free_daily_quota)}
          selected={settings.free_daily_quota}
          disabled={saving}
          onChange={val => update({ free_daily_quota: val })}
        />
        <PreferenceChoices
          label={admin.plusQuota}
          values={choices([30, 50, 100], settings.premium_daily_quota)}
          selected={settings.premium_daily_quota}
          disabled={saving}
          onChange={val => update({ premium_daily_quota: val })}
        />
        <View style={styles.menuItem}>
          <View style={styles.fill}>
            <Text style={styles.menuText}>{admin.maintenance}</Text>
            <Text style={styles.menuHint}>{admin.maintenanceHint}</Text>
          </View>
          <Switch
            accessibilityLabel={admin.maintenance}
            value={settings.maintenance_mode}
            disabled={saving}
            trackColor={{ false: colors.line, true: colors.primary }}
            thumbColor={colors.onPrimary}
            onValueChange={onMaintenance}
          />
        </View>
      </List>
    </>
  );
}

/** Biểu đồ cột số lượt ôn mỗi ngày, cột cao nhất ứng với ngày ôn nhiều nhất. */
function ReviewChart({ days }: { days: AdminStats['reviews_by_day'] }) {
  const { styles } = useStyles();
  const max = Math.max(1, ...days.map(day => day.count)); // ít nhất là 1 để không chia cho 0
  return (
    <View style={styles.chart}>
      {days.map(({ date, count }) => {
        const label = `${date.slice(8, 10)}/${date.slice(5, 7)}`; // '2026-12-23' thành '23/12'
        return (
          <View key={date} style={styles.chartColumn} accessible accessibilityLabel={`${label}: ${count}`}>
            <Text style={styles.chartText}>{count}</Text>
            <View style={[styles.chartBar, { height: Math.max(4, (count / max) * CHART_HEIGHT) }]} />
            <Text style={styles.chartText}>{label}</Text>
          </View>
        );
      })}
    </View>
  );
}
