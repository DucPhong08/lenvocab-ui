import { useEffect, useState } from 'react';
import { Keyboard, Text, TextInput, View } from 'react-native';
import { ApiError } from '@/api/client';
import { EmptyState, ScreenTitle, TopBar } from '@/components/Chrome';
import { PrimaryButton } from '@/components/PrimaryButton';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { errorMessage } from '@/utils/common';
import { AvatarPicker } from './components/AvatarPicker';
import { EMAIL_REGEX } from './hooks/useAuthForm';
import { useStyles } from './styles/styles';

/**
 * Màn Chỉnh sửa hồ sơ: đổi ảnh đại diện, tên hiển thị và email khôi phục mật khẩu.
 * Username không đổi được vì là khóa đăng nhập.
 */
export function EditProfileScreen({
  user,
  goBack,
  dataError,
  reloadData,
  avatarBusy,
  onAvatarChange,
  onUpdateProfile,
  profileBusy,
}: ScreenProps) {
  const { styles, colors } = useStyles();
  const { strings } = useI18n();
  const { auth, profile } = strings;
  const [name, setName] = useState(user?.display_name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [error, setError] = useState('');

  useEffect(() => {
    // Đổi tài khoản khi đang mở màn này thì nạp lại giá trị của tài khoản mới.
    setName(user?.display_name ?? '');
    setEmail(user?.email ?? '');
    setError('');
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!user) {
    return (
      <>
        <TopBar title={profile.editEntry} onBack={goBack} />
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

  // Rỗng được hiểu là xóa giá trị, nên so sánh theo dạng đã chuẩn hóa.
  const normalizedName = name.trim() || null;
  const normalizedEmail = email.trim().toLowerCase() || null;
  const dirty =
    normalizedName !== (user.display_name?.trim() || null) ||
    normalizedEmail !== (user.email?.trim().toLowerCase() || null);
  const shownName = user.display_name?.trim() || user.username || profile.learner;

  const save = async () => {
    Keyboard.dismiss();
    if (normalizedEmail && !EMAIL_REGEX.test(normalizedEmail)) {
      setError(auth.invalidEmail);
      return;
    }
    setError('');
    try {
      await onUpdateProfile({ display_name: normalizedName, email: normalizedEmail });
      goBack();
    } catch (cause) {
      // 401 đã được xử lý ở AppContent (về màn đăng nhập), không báo thêm.
      if (!(cause instanceof ApiError && cause.status === 401)) {
        setError(errorMessage(cause, profile.profileSaveErrorTitle));
      }
    }
  };

  return (
    <>
      <TopBar title={profile.editEntry} onBack={goBack} />
      <ScreenTitle title={profile.editEntry} subtitle={profile.editSubtitle} />
      <View style={styles.identity}>
        <AvatarPicker user={user} busy={avatarBusy} onChange={onAvatarChange} />
        <View style={styles.fill}>
          <Text style={styles.identityName}>{shownName}</Text>
          {!!user.username && <Text style={styles.identitySub}>@{user.username}</Text>}
        </View>
      </View>
      {!!user.username && (
        <>
          <Text style={styles.fieldLabel}>{auth.usernameLabel}</Text>
          <TextInput
            accessibilityLabel={auth.usernameLabel}
            editable={false}
            value={user.username}
            style={[styles.authInput, styles.readonlyInput]}
          />
        </>
      )}
      <Text style={styles.fieldLabel}>{profile.displayNameLabel}</Text>
      <TextInput
        accessibilityLabel={profile.displayNameLabel}
        editable={!profileBusy}
        style={styles.authInput}
        placeholder={profile.displayNamePlaceholder}
        placeholderTextColor={colors.muted}
        value={name}
        onChangeText={setName}
        autoComplete="name"
        autoCapitalize="words"
        maxLength={100}
        returnKeyType="next"
      />
      <Text style={styles.fieldLabel}>{profile.recoveryEmailLabel}</Text>
      <TextInput
        accessibilityLabel={profile.recoveryEmailLabel}
        editable={!profileBusy}
        style={styles.authInput}
        placeholder={auth.resetEmailPlaceholder}
        placeholderTextColor={colors.muted}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={254}
        returnKeyType="done"
        onSubmitEditing={dirty ? save : undefined}
      />
      <Text style={styles.fieldHint}>{profile.recoveryEmailHint}</Text>
      {!!error && (
        <Text accessibilityLiveRegion="polite" style={styles.authError}>
          {error}
        </Text>
      )}
      <PrimaryButton
        label={profileBusy ? profile.savingProfile : profile.saveProfile}
        icon={null}
        disabled={profileBusy || !dirty}
        onPress={save}
      />
    </>
  );
}
