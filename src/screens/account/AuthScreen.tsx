import { useRef, useState } from 'react';
import { GoogleSigninButton } from '@react-native-google-signin/google-signin';
import { Keyboard, Pressable, Text, TextInput, View, type TextInputInstance } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { ScreenTitle, TopBar } from '@/components/Chrome';
import { PrimaryButton } from '@/components/PrimaryButton';
import { useI18n } from '@/i18n';
import { GOOGLE_AUTH_CONFIG } from '@/services/auth/googleSignIn';
import type { ScreenProps } from '@/types/screen';
import { errorMessage } from '@/utils/common';
import { useAuthForm } from './hooks/useAuthForm';
import { useStyles } from './styles/styles';

/**
 * Màn đăng nhập và đăng ký, đổi qua lại bằng `form.mode`.
 * Đăng nhập xong thì AppContent tự chuyển màn khi thấy token, ở đây không gọi navigate.
 */
export function AuthScreen({
  // Các prop lấy từ ScreenProps, giá trị do AppContent truyền xuống.
  navigate,
  goBack,
  onAuth, // đăng nhập hoặc đăng ký bằng username
  onGoogleAuth, // đăng nhập bằng Google
  authBusy, // đang gửi, dùng để khóa ô nhập và nút
  scrollToTop, // cuộn lên đầu khi đổi đăng nhập/đăng ký
  authBack = 'profile', // nơi quay về khi không có goBack
}: ScreenProps) {
  const { styles, colors } = useStyles();
  const { auth, common } = useI18n().strings;
  // Nút Google bị ẩn cho tới khi điền webClientId trong services/auth/googleSignIn.ts.
  const showGoogleAuth = Boolean(GOOGLE_AUTH_CONFIG.webClientId.trim());
  // Dữ liệu trong các ô nhập, câu báo lỗi và hàm gửi form.
  const form = useAuthForm(onAuth);
  const [passwordVisible, setPasswordVisible] = useState(false); // đang hiện mật khẩu dạng chữ
  // Tham chiếu tới ô nhập, để bấm "Tiếp" trên bàn phím thì nhảy sang ô kế tiếp.
  const passwordRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const nameRef = useRef<TextInputInstance>(null);
  const register = form.mode === 'register'; // đang ở chế độ đăng ký
  const PasswordIcon = passwordVisible ? EyeOff : Eye;

  // Props chung của các ô nhập. Thuộc tính viết sau {...input} sẽ ghi đè.
  const input = {
    editable: !authBusy,
    style: styles.authInput,
    placeholderTextColor: colors.muted,
    autoCapitalize: 'none',
    autoCorrect: false,
    returnKeyType: 'next',
    submitBehavior: 'submit',
  } as const;

  /** Ẩn bàn phím rồi gửi form, đang gửi thì bỏ qua. */
  const finish = () => {
    if (authBusy) return;
    Keyboard.dismiss();
    return form.submit();
  };

  return (
    <>
      <TopBar title={auth.title} onBack={goBack ?? (() => navigate(authBack))} />
      {/* Tiêu đề đổi theo chế độ đăng nhập hoặc đăng ký. */}
      <ScreenTitle
        title={register ? auth.startLearning : auth.welcomeBack}
        subtitle={register ? auth.registerDescription : auth.description}
      />
      {/* Đăng nhập bằng Google, chỉ hiện khi đã điền webClientId. */}
      {showGoogleAuth && (
        <>
          {register && <Text style={styles.fieldLabel}>{auth.googleRegisterAction}</Text>}
          <GoogleSigninButton
            accessibilityRole="button"
            accessibilityLabel={register ? auth.googleRegisterAction : auth.googleAction}
            accessibilityState={{ disabled: authBusy }}
            size={GoogleSigninButton.Size.Wide}
            color={GoogleSigninButton.Color.Light}
            style={styles.googleButton}
            disabled={authBusy}
            onPress={() => {
              Keyboard.dismiss();
              form.setError('');
              onGoogleAuth().catch(c => form.setError(errorMessage(c, auth.googleError)));
            }}
          />
          {register && <Text style={styles.fieldHint}>{auth.googleRegisterHint}</Text>}
          {/* Đường kẻ có chữ "hoặc" ở giữa. */}
          <View style={styles.authDivider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerLabel}>{common.or}</Text>
            <View style={styles.dividerLine} />
          </View>
        </>
      )}
      {/* Ô username. Đăng nhập cho nhập dài hơn vì có thể dùng email. */}
      <Text style={styles.fieldLabel}>{auth.usernameLabel}</Text>
      <TextInput
        {...input} // trải các thuộc tính chung đã khai báo ở trên
        accessibilityLabel="Username"
        placeholder={register ? auth.usernameRegisterPlaceholder : auth.usernameLoginPlaceholder}
        value={form.username}
        onChangeText={form.setUsername}
        autoComplete="username"
        maxLength={register ? 30 : 254}
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      {register && <Text style={styles.fieldHint}>{auth.usernameHint}</Text>}
      {/* Ô mật khẩu và nút con mắt để hiện hoặc ẩn. */}
      <Text style={styles.fieldLabel}>{auth.passwordLabel}</Text>
      <View style={styles.passwordField}>
        <TextInput
          {...input}
          ref={passwordRef}
          accessibilityLabel={auth.passwordLabel}
          placeholder={auth.passwordPlaceholder}
          value={form.password}
          onChangeText={form.setPassword}
          secureTextEntry={!passwordVisible} // hiện dấu chấm thay cho chữ
          autoComplete={register ? 'new-password' : 'current-password'}
          style={styles.passwordInput}
          returnKeyType={register ? 'next' : 'done'}
          // Đăng ký còn ô email nên nhảy tiếp, đăng nhập thì gửi luôn.
          onSubmitEditing={register ? () => emailRef.current?.focus() : finish}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={passwordVisible ? auth.hidePassword : auth.showPassword}
          onPress={() => setPasswordVisible(v => !v)}
          style={styles.passwordToggle}
        >
          <PasswordIcon size={21} color={colors.primaryText} />
        </Pressable>
      </View>
      {/* Hai ô chỉ có khi đăng ký, đều không bắt buộc: email và tên hiển thị. */}
      {register && (
        <>
          <Text style={styles.fieldHint}>{auth.passwordHint}</Text>
          <Text style={styles.fieldLabel}>{auth.emailOptionalLabel}</Text>
          <TextInput
            {...input}
            ref={emailRef}
            accessibilityLabel={auth.emailOptionalLabel}
            value={form.email}
            onChangeText={form.setEmail}
            keyboardType="email-address"
            autoComplete="email"
            maxLength={254}
            onSubmitEditing={() => nameRef.current?.focus()}
          />
          <Text style={styles.fieldLabel}>{auth.nameOptionalLabel}</Text>
          <TextInput
            {...input}
            ref={nameRef}
            accessibilityLabel={auth.nameOptionalLabel}
            value={form.name}
            onChangeText={form.setName}
            autoComplete="name"
            autoCapitalize="words"
            maxLength={100}
            returnKeyType="done"
            onSubmitEditing={finish}
          />
        </>
      )}
      {/* Câu báo lỗi, chỉ hiện khi có lỗi. */}
      {!!form.error && (
        <Text accessibilityLiveRegion="polite" style={styles.authError}>
          {form.error}
        </Text>
      )}
      {/* Nút gửi form. */}
      <PrimaryButton
        label={authBusy ? auth.processing : register ? auth.registerAction : auth.loginAction}
        disabled={authBusy}
        onPress={finish}
      />
      {/* Nút đổi giữa đăng nhập và đăng ký. Giữ lại chữ đã nhập, chỉ xóa lỗi và ẩn mật khẩu. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={register ? auth.hasAccountSwitch : auth.noAccountSwitch}
        disabled={authBusy}
        onPress={() => {
          Keyboard.dismiss();
          scrollToTop();
          form.setError('');
          setPasswordVisible(false);
          form.setMode(register ? 'login' : 'register');
        }}
        style={styles.authSwitch}
      >
        <Text style={styles.authSwitchText}>
          {register ? auth.hasAccountSwitch : auth.noAccountSwitch}
        </Text>
      </Pressable>
      {!register && <Text style={styles.fieldHint}>{auth.guestNotice}</Text>}
    </>
  );
}
