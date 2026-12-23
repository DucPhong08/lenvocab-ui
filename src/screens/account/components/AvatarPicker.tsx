import { ActivityIndicator, Pressable, View } from 'react-native';
import { Camera } from 'lucide-react-native';
import type { User } from '@/api/contracts';
import { UserAvatar } from '@/components/UserAvatar';
import { useI18n } from '@/i18n';
import { useImagePicker } from '@/screens/discover/hooks/useImagePicker';
import type { ScreenProps } from '@/types/screen';
import { showAlert } from '@/utils/appAlert';
import { useStyles } from '../styles/styles';

/** Ảnh đại diện ở màn Cá nhân. Chạm vào để chọn ảnh, chụp ảnh hoặc gỡ ảnh. */
export function AvatarPicker({
  user,
  disabled,
  busy,
  onChange,
}: {
  user: User;
  disabled: boolean;
  busy: boolean;
  onChange: ScreenProps['onAvatarChange'];
}) {
  const { styles, colors } = useStyles();
  const { avatar, common } = useI18n().strings;
  // Ảnh hiện nhỏ nên chỉ cần 800 px, tải lên nhanh hơn.
  const pick = useImagePicker(onChange, 800);

  const open = () => {
    // Máy chủ bản cũ không trả trường này.
    if (user.avatar_url === undefined) {
      showAlert(avatar.errorTitle, avatar.unsupported);
      return;
    }
    showAlert(
      avatar.title,
      avatar.message,
      [
        { text: avatar.library, isPreferred: true, onPress: () => pick('library') },
        { text: avatar.camera, onPress: () => pick('camera') },
        ...(user.avatar_url
          ? [{ text: avatar.remove, style: 'destructive' as const, onPress: () => onChange(null) }]
          : []),
        { text: common.cancel, style: 'cancel' },
      ],
      'photo',
    );
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={avatar.change}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={open}
    >
      <UserAvatar user={user} size={72} />
      <View style={styles.avatarBadge}>
        {busy ? (
          <ActivityIndicator size={14} color={colors.onPrimary} />
        ) : (
          <Camera size={14} color={colors.onPrimary} />
        )}
      </View>
    </Pressable>
  );
}
