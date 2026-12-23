import { Pressable, Switch, Text, View } from 'react-native';
import {
  Bookmark,
  BadgeCheck,
  ChevronRight,
  Clock3,
  Gauge,
  Headphones,
  Languages,
  LogOut,
  Sparkles,
  Target,
  Trash2,
  type LucideIcon,
} from 'lucide-react-native';
import en from '../../../assets/locales/preferences.en.json';
import vi from '../../../assets/locales/preferences.vi.json';
import { ChoiceChip, EmptyState, Eyebrow, List, ScreenTitle } from '@/components/Chrome';
import { PrimaryButton } from '@/components/PrimaryButton';
import { UserAvatar } from '@/components/UserAvatar';
import { fmt, useI18n } from '@/i18n';
import { GOOGLE_AUTH_CONFIG } from '@/services/auth/googleSignIn';
import type { ScreenProps } from '@/types/screen';
import { showAlert } from '@/utils/appAlert';
import { useStyles } from './styles/styles';
import { useAccountPlan } from '@/hooks/useAccountPlan';
import { AvatarPicker } from './components/AvatarPicker';
import { PlusOffer } from './components/PlusOffer';
import { StudyReminderSetting } from './components/StudyReminderSetting';

/**
 * Màn Cá nhân: tài khoản, lối vào các mục học, cài đặt, đăng xuất và xóa tài khoản.
 * Khách chỉ thấy phần không cần đăng nhập.
 */
export function ProfileScreen({
  token,
  dataError,
  reloadData,
  navigate,
  totalSaved,
  onPreferencesChange,
  preferencesBusy,
  history,
  user,
  onAvatarChange,
  avatarBusy,
  onGoogleLink,
  googleLinkBusy,
  onLogout,
  onDeleteAccount,
  deletingAccount,
  onActivatePlusTrial,
  plusTrialBusy,
}: ScreenProps) {
  const { styles, colors } = useStyles();
  const { strings, locale, setLocale } = useI18n();
  const { profile } = strings;
  const plan = useAccountPlan(user);
  const prefs = user?.preferences; // cài đặt của người dùng, khách thì undefined
  const goal = prefs?.daily_review_goal ?? 15;
  const limits = user?.preference_limits; // giới hạn theo loại tài khoản
  const copy = locale === 'vi' ? vi : en; // chuỗi riêng của phần cài đặt
  /** Tên giọng kèm giới tính và vùng, giọng chưa có mô tả thì chỉ hiện tên. */
  const voiceLabel = (id: string) => {
    const note = (profile.voices as Record<string, string>)[id];
    return note ? `${id} · ${note}` : id;
  };
  // Hiện nút Google khi đã cấu hình, hoặc khi tài khoản đã liên kết từ trước.
  const showGoogleLink = Boolean(GOOGLE_AUTH_CONFIG.webClientId.trim() || user?.google_linked);
  // Tên hiện lớn: tên hiển thị, không có thì username, cuối cùng là nhãn chung.
  const displayName =
    user?.display_name?.trim() || user?.username || (user ? profile.learner : profile.guest);

  // Đã đăng nhập nhưng chưa có hồ sơ: đang tải hoặc tải lỗi. Không hiện nhầm thành khách.
  if (token && !user) {
    return (
      <>
        <ScreenTitle title={profile.title} />
        <EmptyState
          loading={!dataError}
          title={dataError ? profile.loadErrorTitle : profile.loadingTitle}
          description={dataError ?? strings.review.loadingDescription}
          action={dataError ? strings.common.retry : undefined}
          onPress={() => reloadData().catch(() => {})}
        />
      </>
    );
  }

  return (
    <>
      <ScreenTitle title={profile.title} />
      {/* Phần đầu: ảnh đại diện, chạm vào để đổi, kèm tên và loại tài khoản. */}
      <View style={styles.identity}>
        {user ? (
          <AvatarPicker user={user} busy={avatarBusy} onChange={onAvatarChange} />
        ) : (
          <UserAvatar user={null} size={72} />
        )}
        <View style={styles.fill}>
          <Text style={styles.identityName}>{displayName}</Text>
          {plan.isPlus ? (
            <View style={styles.plusBadge} accessibilityLabel={strings.plus.upgraded}>
              <BadgeCheck size={17} color={colors.onPrimary} />
              <Text style={styles.plusBadgeText}>{strings.plus.upgraded}</Text>
            </View>
          ) : <Text style={styles.identitySub}>{user ? fmt(profile.tierBadge, {tier: 'Free'}) : profile.guestIdentitySub}</Text>}
        </View>
      </View>

      {!user && (
        <PrimaryButton
          label={profile.loginToSave}
          onPress={() => navigate('auth')}
          style={styles.login}
        />
      )}

      {/* Lối vào các mục học. Mục không có onPress chỉ để xem, không bấm được. */}
      <PlusOffer user={user} navigate={navigate} onActivatePlusTrial={onActivatePlusTrial} plusTrialBusy={plusTrialBusy} />
      <Eyebrow>{profile.learningEyebrow}</Eyebrow>
      <List style={styles.menu}>
        <MenuItem
          label={profile.savedWords}
          count={totalSaved}
          icon={Bookmark}
          onPress={() => navigate('saved')}
        />
        <MenuItem
          label={profile.scanHistory}
          count={history.length}
          icon={Clock3}
          onPress={() => navigate('history')}
        />
        {user && (
          <MenuItem
            icon={Gauge}
            label={profile.scanQuotaLabel}
            description={profile.scanQuotaDescription(user.daily_quota_left, plan.tier)}
          />
        )}
        <MenuItem
          label={profile.appIntro}
          icon={Sparkles}
          onPress={() => navigate('onboarding')}
        />
        <MenuItem
          label={profile.languageLabel}
          description={profile.languageValue}
          icon={Languages}
          onPress={() => setLocale(locale === 'vi' ? 'en' : 'vi')}
        />
      </List>

      {/* Phần chỉ dành cho người đã đăng nhập: cài đặt và quản lý tài khoản. */}
      {user && (
        <>
          <Eyebrow>{copy.title}</Eyebrow>
          <List style={styles.menu}>
            <StudyReminderSetting />
            {(['animations_enabled', 'sound_effects_enabled'] as const).map(field => {
              // Máy chủ chưa trả trường này thì khóa công tắc.
              const supported = typeof prefs?.[field] === 'boolean';
              return (
                <View style={styles.menuItem} key={field}>
                  <View style={styles.fill}>
                    <Text style={styles.menuText}>{copy[field]}</Text>
                    <Text style={styles.menuHint}>
                      {supported ? copy[`${field}_hint`] : copy.effectsUnavailable}
                    </Text>
                  </View>
                  <Switch
                    accessibilityLabel={copy[field]}
                    value={prefs?.[field] ?? true}
                    disabled={preferencesBusy || !onPreferencesChange || !supported}
                    trackColor={{ false: colors.line, true: colors.primary }}
                    thumbColor={colors.onPrimary}
                    // [field] lấy tên trường từ biến, ví dụ { animations_enabled: true }.
                    onValueChange={val => onPreferencesChange({ [field]: val })}
                  />
                </View>
              );
            })}
            {/* Gói có nhiều giọng thì cho chọn, không thì chỉ hiện giọng đang dùng. */}
            {limits && limits.allowed_voices.length > 1 ? (
              <PreferenceChoices
                label={profile.voice}
                hint={profile.voiceHint}
                values={limits.allowed_voices}
                selected={prefs?.preferred_voice_id ?? limits.allowed_voices[0]}
                format={voiceLabel}
                disabled={preferencesBusy || !onPreferencesChange}
                onChange={val => onPreferencesChange({ preferred_voice_id: val })}
              />
            ) : (
              <MenuItem
                icon={Headphones}
                label={profile.voice}
                description={voiceLabel(prefs?.preferred_voice_id ?? 'Joanna')}
              />
            )}
            <PreferenceChoices
              label={profile.voiceSpeed}
              values={limits?.allowed_speeds ?? [0.75, 1, 1.25]}
              selected={prefs?.voice_speed ?? 1}
              format={s => `${s}x`}
              disabled={preferencesBusy || !onPreferencesChange}
              onChange={val => onPreferencesChange({ voice_speed: val })}
            />
            {/* Số vật tối đa khi quét ảnh. Danh sách chọn từ 1 tới mức máy chủ cho phép. */}
            {user.scan_settings && (
              <PreferenceChoices
                label={copy.objects}
                hint={fmt(copy.effective, {
                  requested: prefs?.max_detected_objects ?? 5,
                  count: user.scan_settings.max_detected_objects,
                })}
                values={Array.from(
                  { length: user.scan_settings.max_allowed_objects },
                  (_, i) => i + 1,
                )}
                selected={prefs?.max_detected_objects ?? 5}
                disabled={preferencesBusy || !onPreferencesChange}
                onChange={val => onPreferencesChange({ max_detected_objects: val })}
              />
            )}
            {/* Mục tiêu ôn mỗi ngày: đổi được khi biết giới hạn, không thì chỉ hiện con số. */}
            {limits ? (
              <PreferenceChoices
                label={copy.goal}
                hint={
                  limits.effective_daily_review_goal !== undefined
                    ? fmt(copy.reviewLimit, limits.effective_daily_review_goal)
                    : undefined
                }
                // Các mức có sẵn cộng với mức đang dùng, bỏ mức trùng và mức vượt giới hạn, rồi xếp tăng dần.
                values={[...new Set([5, 10, 15, 20, 30, 50, 100, goal])]
                  .filter(v => v <= limits.max_daily_review_goal)
                  .sort((a, b) => a - b)}
                selected={goal}
                disabled={preferencesBusy}
                onChange={val => onPreferencesChange({ daily_review_goal: val })}
              />
            ) : (
              <MenuItem icon={Target} label={copy.goal} description={`${goal}`} />
            )}
          </List>

          {/* Liên kết Google, đăng xuất và xóa tài khoản. */}
          <View style={styles.accountActions}>
            {showGoogleLink && (
              <PrimaryButton
                label={
                  googleLinkBusy
                    ? profile.googleLinking
                    : user.google_linked
                    ? profile.googleLinked
                    : profile.googleLink
                }
                variant="secondary"
                disabled={googleLinkBusy || deletingAccount || Boolean(user.google_linked)}
                onPress={onGoogleLink}
              />
            )}
            <PrimaryButton
              label={profile.logout}
              variant="secondary"
              icon={LogOut}
              iconPosition="left"
              disabled={deletingAccount}
              onPress={onLogout}
            />
            {/* Xóa tài khoản phải xác nhận trước. */}
            <PrimaryButton
              label={deletingAccount ? profile.deletingAccount : profile.deleteAccount}
              variant="secondary"
              icon={Trash2}
              iconPosition="left"
              disabled={deletingAccount}
              style={styles.dangerButton}
              textStyle={styles.dangerButtonText}
              onPress={() =>
                showAlert(
                  profile.deleteAccountConfirmTitle,
                  profile.deleteAccountConfirmMessage,
                  [
                    { text: strings.common.cancel, style: 'cancel' },
                    {
                      text: profile.deleteAccountConfirmAction,
                      style: 'destructive',
                      onPress: () => {
                        onDeleteAccount().catch(() => {});
                      },
                    },
                  ],
                )
              }
            />
          </View>
        </>
      )}
    </>
  );
}

/** Một dòng menu. Có `onPress` thì bấm được và hiện mũi tên. */
function MenuItem({
  label,
  icon: Icon,
  count,
  description,
  onPress,
}: {
  label: string;
  icon: LucideIcon;
  count?: number;
  description?: string;
  onPress?: () => void;
}) {
  const { styles, colors } = useStyles();
  // Phần ruột dùng chung cho cả dòng bấm được và dòng chỉ để xem.
  const body = (
    <>
      <View style={styles.menuIcon}>
        <Icon size={19} color={colors.primaryText} />
      </View>
      <View style={styles.fill}>
        <Text style={styles.menuText}>{label}</Text>
        {!!description && <Text style={styles.menuHint}>{description}</Text>}
      </View>
      {count !== undefined && <Text style={styles.menuCount}>{count}</Text>}
    </>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.menuItem, pressed && styles.menuPressed]}
    >
      {body}
      <ChevronRight size={18} color={colors.muted} />
    </Pressable>
  ) : (
    <View style={styles.menuItem}>{body}</View>
  );
}

/** Một hàng lựa chọn, như giọng và tốc độ đọc. `onChange` chỉ chạy khi chọn giá trị khác. */
function PreferenceChoices<T extends string | number>({
  label,
  hint,
  values,
  selected,
  format = String, // cách hiện giá trị, ví dụ 1 thành "1x"
  disabled,
  onChange,
}: {
  label: string;
  hint?: string;
  values: T[];
  selected: T;
  format?: (val: T) => string;
  disabled: boolean;
  onChange: (val: T) => void;
}) {
  const { styles } = useStyles();
  return (
    <View style={styles.menuItem}>
      <View style={styles.fill}>
        <Text style={styles.menuText}>{label}</Text>
        {!!hint && <Text style={styles.menuHint}>{hint}</Text>}
        <View style={styles.speedOptions}>
          {values.map(val => (
            <ChoiceChip
              key={val}
              label={format(val)}
              description={`${label}: ${format(val)}`}
              selected={selected === val}
              disabled={disabled}
              onPress={() => selected !== val && onChange(val)}
            />
          ))}
        </View>
      </View>
    </View>
  );
}
