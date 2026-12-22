import { Alert, Pressable, Switch, Text, View } from 'react-native';
import {
  Bookmark,
  ChevronRight,
  Clock3,
  Download,
  Gauge,
  Headphones,
  Languages,
  LogOut,
  Sparkles,
  Target,
  Trash2,
  UserRound,
  type LucideIcon,
} from 'lucide-react-native';
import en from '../../../assets/locales/preferences.en.json';
import vi from '../../../assets/locales/preferences.vi.json';
import { ChoiceChip, Eyebrow, List, ScreenTitle } from '@/components/Chrome';
import { PrimaryButton } from '@/components/PrimaryButton';
import { fmt, useI18n } from '@/i18n';
import { GOOGLE_AUTH_CONFIG } from '@/services/auth/googleSignIn';
import type { ScreenProps } from '@/types/screen';
import { useStyles } from './styles/styles';

/**
 * Màn Cá nhân: tài khoản, lối vào các mục học, cài đặt, đăng xuất và xóa tài khoản.
 * Khách chỉ thấy phần không cần đăng nhập. Khi offline thì cài đặt bị khóa.
 */
export function ProfileScreen({
  navigate,
  totalSaved,
  onPreferencesChange,
  preferencesBusy,
  offline,
  history,
  user,
  onGoogleLink,
  googleLinkBusy,
  onLogout,
  onDeleteAccount,
  deletingAccount = false,
}: ScreenProps) {
  const { styles, colors } = useStyles();
  const { strings, locale, setLocale } = useI18n();
  const { profile } = strings;
  const disabled = preferencesBusy || !!offline;
  const prefs = user?.preferences;
  const goal = prefs?.daily_review_goal ?? 15;
  const limits = user?.preference_limits;
  const copy = locale === 'vi' ? vi : en;
  const showGoogleLink = Boolean(GOOGLE_AUTH_CONFIG.webClientId.trim() || user?.google_linked);
  const account = user?.username || user?.email || profile.googleAccountFallback;
  const displayName =
    user?.display_name?.trim() || user?.username || (user ? profile.learner : profile.guest);

  return (
    <>
      <ScreenTitle title={profile.title} />
      <View style={styles.identity}>
        <View style={styles.avatar}>
          {user ? (
            <Text style={styles.avatarLetter}>{(displayName[0] ?? '?').toUpperCase()}</Text>
          ) : (
            <UserRound size={26} color={colors.primaryText} />
          )}
        </View>
        <View style={styles.fill}>
          <Text style={styles.identityName}>{displayName}</Text>
          {(!user || displayName !== account) && (
            <Text style={styles.identitySub}>{user ? account : profile.guestIdentitySub}</Text>
          )}
        </View>
      </View>

      {!user && (
        <PrimaryButton
          label={profile.loginToSync}
          onPress={() => navigate('auth')}
          style={styles.login}
        />
      )}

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
            description={profile.scanQuotaDescription(user.daily_quota_left, user.account_tier)}
          />
        )}
        {user && (
          <MenuItem
            label={strings.offline.title}
            icon={Download}
            onPress={() => navigate('sync')}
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

      {user && (
        <>
          <Eyebrow>{copy.title}</Eyebrow>
          {offline && <Text style={styles.menuHint}>{copy.effectsOffline}</Text>}
          <List style={styles.menu}>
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
                    disabled={disabled || !onPreferencesChange || !supported}
                    trackColor={{ false: colors.line, true: colors.primary }}
                    thumbColor={colors.onPrimary}
                    onValueChange={val => onPreferencesChange?.({ [field]: val })}
                  />
                </View>
              );
            })}
            <MenuItem
              icon={Headphones}
              label={profile.standardVoice}
              description={prefs?.preferred_voice_id ?? 'Joanna'}
            />
            <PreferenceChoices
              label={profile.voiceSpeed}
              values={limits?.allowed_speeds ?? [0.75, 1, 1.25]}
              selected={prefs?.voice_speed ?? 1}
              format={s => `${s}x`}
              disabled={disabled || !onPreferencesChange}
              onChange={val => onPreferencesChange?.({ voice_speed: val })}
            />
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
                disabled={disabled || !onPreferencesChange}
                onChange={val => onPreferencesChange?.({ max_detected_objects: val })}
              />
            )}
            {limits && onPreferencesChange ? (
              <PreferenceChoices
                label={copy.goal}
                hint={
                  limits.effective_daily_review_goal !== undefined
                    ? fmt(copy.reviewLimit, limits.effective_daily_review_goal)
                    : undefined
                }
                values={[...new Set([5, 10, 15, 20, 30, 50, 100, goal])]
                  .filter(v => v <= limits.max_daily_review_goal)
                  .sort((a, b) => a - b)}
                selected={goal}
                disabled={disabled}
                onChange={val => onPreferencesChange({ daily_review_goal: val })}
              />
            ) : (
              <MenuItem icon={Target} label={copy.goal} description={`${goal}`} />
            )}
          </List>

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
                disabled={
                  offline || googleLinkBusy || deletingAccount || Boolean(user.google_linked)
                }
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
            {!offline && (
              <PrimaryButton
                label={deletingAccount ? profile.deletingAccount : profile.deleteAccount}
                variant="secondary"
                icon={Trash2}
                iconPosition="left"
                disabled={deletingAccount}
                style={styles.dangerButton}
                textStyle={styles.dangerButtonText}
                onPress={() =>
                  Alert.alert(
                    profile.deleteAccountConfirmTitle,
                    profile.deleteAccountConfirmMessage,
                    [
                      { text: strings.common.cancel, style: 'cancel' },
                      {
                        text: profile.deleteAccountConfirmAction,
                        style: 'destructive',
                        onPress: () => {
                          onDeleteAccount?.().catch(() => {});
                        },
                      },
                    ],
                  )
                }
              />
            )}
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

/** Một hàng lựa chọn dạng số, như tốc độ đọc. `onChange` chỉ chạy khi chọn giá trị khác. */
function PreferenceChoices({
  label,
  hint,
  values,
  selected,
  format = String,
  disabled,
  onChange,
}: {
  label: string;
  hint?: string;
  values: number[];
  selected: number;
  format?: (val: number) => string;
  disabled: boolean;
  onChange: (val: number) => void;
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
