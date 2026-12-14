import { useRef, useState } from 'react';
import { GoogleSigninButton } from '@react-native-google-signin/google-signin';
import {
  Keyboard,
  Pressable,
  Text,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ScreenTitle } from '@/components/ScreenTitle';
import { TopBar } from '@/components/TopBar';
import { useI18n } from '@/i18n';
import { GOOGLE_AUTH_CONFIG } from '@/services/auth/googleConfig';
import type { ScreenProps } from '@/types/screen';
import { useAuthForm } from './hooks/useAuthForm';
import { errorMessage } from '@/utils/errorMessage';
import { useStyles } from './styles/styles';

export function AuthScreen({
  navigate,
  goBack,
  onAuth,
  onGoogleAuth,
  authBusy,
  scrollToTop,
  authBack = 'profile',
}: ScreenProps) {
  const { styles, colors } = useStyles();
  const { auth, common } = useI18n().strings;
  const showGoogleAuth = Boolean(GOOGLE_AUTH_CONFIG.webClientId.trim());
  const {
    username,
    email,
    error,
    mode,
    name,
    password,
    setUsername,
    setEmail,
    setError,
    setMode,
    setName,
    setPassword,
    submit,
  } = useAuthForm(onAuth);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const nameRef = useRef<TextInputInstance>(null);
  const register = mode === 'register';
  const input = {
    editable: !authBusy,
    style: styles.authInput,
    placeholderTextColor: colors.muted,
    autoCapitalize: 'none',
    autoCorrect: false,
    returnKeyType: 'next',
    submitBehavior: 'submit',
  } as const;
  const finish = () => {
    if (authBusy) return;
    Keyboard.dismiss();
    return submit();
  };
  return (
    <>
      <TopBar
        title={auth.title}
        onBack={goBack ?? (() => navigate(authBack))}
      />
      <ScreenTitle
        title={register ? auth.startLearning : auth.welcomeBack}
        subtitle={register ? auth.registerDescription : auth.description}
      />
      <Text style={styles.fieldLabel}>{auth.usernameLabel}</Text>
      <TextInput
        {...input}
        accessibilityLabel="Username"
        placeholder={
          register
            ? auth.usernameRegisterPlaceholder
            : auth.usernameLoginPlaceholder
        }
        value={username}
        onChangeText={setUsername}
        autoComplete="username"
        maxLength={register ? 30 : 254}
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      {register && <Text style={styles.fieldHint}>{auth.usernameHint}</Text>}
      <Text style={styles.fieldLabel}>{auth.passwordLabel}</Text>
      <View style={styles.passwordField}>
        <TextInput
          {...input}
          ref={passwordRef}
          accessibilityLabel={auth.passwordLabel}
          placeholder={auth.passwordPlaceholder}
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!passwordVisible}
          autoComplete={register ? 'new-password' : 'current-password'}
          style={styles.passwordInput}
          returnKeyType={register ? 'next' : 'done'}
          onSubmitEditing={register ? () => emailRef.current?.focus() : finish}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            passwordVisible ? auth.hidePassword : auth.showPassword
          }
          onPress={() => setPasswordVisible(visible => !visible)}
          style={styles.passwordToggle}
        >
          {passwordVisible ? (
            <EyeOff size={21} color={colors.primaryText} />
          ) : (
            <Eye size={21} color={colors.primaryText} />
          )}
        </Pressable>
      </View>
      {register && (
        <>
          <Text style={styles.fieldHint}>{auth.passwordHint}</Text>
          <Text style={styles.fieldLabel}>{auth.emailOptionalLabel}</Text>
          <TextInput
            {...input}
            ref={emailRef}
            accessibilityLabel={auth.emailOptionalLabel}
            value={email}
            onChangeText={setEmail}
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
            value={name}
            onChangeText={setName}
            autoComplete="name"
            autoCapitalize="words"
            maxLength={100}
            returnKeyType="done"
            onSubmitEditing={finish}
          />
        </>
      )}
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.authError}>
          {error}
        </Text>
      ) : null}
      <PrimaryButton
        label={
          authBusy
            ? auth.processing
            : register
            ? auth.registerAction
            : auth.loginAction
        }
        disabled={authBusy}
        onPress={finish}
      />
      {showGoogleAuth && (
        <>
          <View style={styles.authDivider}>
            <View style={styles.dividerLine} />
            <Text style={styles.fieldHint}>{common.or}</Text>
            <View style={styles.dividerLine} />
          </View>
          <GoogleSigninButton
            accessibilityRole="button"
            accessibilityLabel={auth.googleAction}
            accessibilityState={{ disabled: authBusy }}
            size={GoogleSigninButton.Size.Wide}
            color={GoogleSigninButton.Color.Light}
            style={styles.googleButton}
            disabled={authBusy}
            onPress={() => {
              setError('');
              onGoogleAuth().catch(cause =>
                setError(errorMessage(cause, auth.googleError)),
              );
            }}
          />
        </>
      )}
      <Pressable
        accessibilityRole="button"
        disabled={authBusy}
        onPress={() => {
          Keyboard.dismiss();
          scrollToTop();
          setError('');
          setPasswordVisible(false);
          setMode(register ? 'login' : 'register');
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
