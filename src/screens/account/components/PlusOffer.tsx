import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Sparkles, X } from 'lucide-react-native';
import { PrimaryButton } from '@/components/PrimaryButton';
import { useI18n } from '@/i18n';
import { createStyles } from '@/theme/styles';
import type { ScreenProps } from '@/types/screen';
import { errorMessage } from '@/utils/errorMessage';

export function PlusOffer({
  user,
  offline,
  navigate,
  onActivatePlusTrial,
  plusTrialBusy = false,
}: Pick<
  ScreenProps,
  'user' | 'offline' | 'navigate' | 'onActivatePlusTrial' | 'plusTrialBusy'
>) {
  const { strings, locale } = useI18n();
  const copy = strings.plus;
  const { styles, colors } = useStyles();
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const expiry = user?.plus_trial_expires_at
    ? Date.parse(user.plus_trial_expires_at)
    : null;
  useEffect(() => {
    setNow(Date.now());
    if (!expiry || expiry <= Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, [expiry]);
  const used = Boolean(
    user?.plus_trial_started_at || user?.plus_trial_expires_at,
  );
  const expired = Boolean(used && expiry !== null && expiry <= now);
  const premium = user?.account_tier === 'PREMIUM' && !expired;
  const title = premium
    ? used
      ? copy.trialActive
      : copy.active
    : used
    ? copy.expired
    : copy.upgrade;
  const date =
    expiry && Number.isFinite(expiry)
      ? new Date(expiry).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-US')
      : '';
  const eligible = user?.plus_trial_eligible === true && !used && !premium;
  const activate = async () => {
    if (!user) {
      setVisible(false);
      navigate('auth');
      return;
    }
    if (!eligible || offline || plusTrialBusy || !onActivatePlusTrial) return;
    setError('');
    try {
      await onActivatePlusTrial();
    } catch (cause) {
      setError(errorMessage(cause, copy.error));
    }
  };
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        onPress={() => {
          setError('');
          setVisible(true);
        }}
        style={styles.tile}
      >
        <Sparkles size={24} color={colors.primaryText} />
        <View style={styles.fill}>
          <Text style={styles.tileTitle}>{title}</Text>
          <Text style={styles.caption}>
            {premium
              ? date
                ? copy.expires.replace('{date}', date)
                : copy.active
              : used
              ? copy.expiredHint
              : copy.free}
          </Text>
        </View>
      </Pressable>
      <Modal
        visible={visible}
        animationType="slide"
        transparent
        onRequestClose={() => setVisible(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheet} accessibilityViewIsModal>
            <ScrollView contentContainerStyle={styles.content}>
              <View style={styles.header}>
                <Text style={styles.heading}>{copy.title}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={copy.close}
                  onPress={() => setVisible(false)}
                  style={styles.close}
                >
                  <X size={24} color={colors.text} />
                </Pressable>
              </View>
              <Text style={styles.caption}>{copy.offer}</Text>
              {premium ? (
                <>
                  <Text style={styles.price}>{title}</Text>
                  {!!date && (
                    <Text style={styles.body}>
                      {copy.expires.replace('{date}', date)}
                    </Text>
                  )}
                </>
              ) : used ? (
                <>
                  <Text style={styles.tileTitle}>{copy.expired}</Text>
                  <Text style={styles.body}>{copy.expiredHint}</Text>
                </>
              ) : (
                <>
                  <Text style={styles.originalPrice}>{copy.price}</Text>
                  <Text style={styles.price}>{copy.free}</Text>
                </>
              )}
              <Text style={styles.body}>{copy.description}</Text>
              <View style={styles.notice}>
                <Text style={styles.body}>{copy.notice}</Text>
              </View>
              <Text style={styles.caption}>{copy.once}</Text>
              {!!error && (
                <Text accessibilityLiveRegion="polite" style={styles.error}>
                  {error}
                </Text>
              )}
              {!premium && !used && (
                <>
                  {!!user && offline && (
                    <Text style={styles.caption}>{copy.offline}</Text>
                  )}
                  {!!user && !offline && !eligible && (
                    <Text style={styles.caption}>{copy.unavailable}</Text>
                  )}
                  <PrimaryButton
                    label={
                      !user
                        ? copy.login
                        : plusTrialBusy
                        ? copy.activating
                        : copy.activate
                    }
                    disabled={
                      plusTrialBusy ||
                      Boolean(
                        user && (!eligible || offline || !onActivatePlusTrial),
                      )
                    }
                    onPress={() => {
                      activate().catch(() => {});
                    }}
                  />
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const useStyles = createStyles(({ colors, font }) => ({
  fill: { flex: 1 },
  tile: {
    padding: 20,
    gap: 14,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryTint,
    borderRadius: 20,
    marginBottom: 24,
  },
  tileTitle: {
    ...font.description,
    color: colors.primaryText,
    fontWeight: '700',
  },
  caption: { ...font.note, color: colors.muted, marginTop: 6 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '90%',
  },
  content: { padding: 24, paddingBottom: 40, gap: 16 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  heading: { ...font.heading, color: colors.text, flex: 1 },
  close: { padding: 10 },
  originalPrice: {
    ...font.description,
    color: colors.muted,
    textDecorationLine: 'line-through',
  },
  price: { ...font.heading, fontSize: 30, color: colors.primaryText },
  body: { ...font.description, color: colors.text },
  notice: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.primaryTint,
  },
  error: { ...font.note, color: colors.error },
}));
