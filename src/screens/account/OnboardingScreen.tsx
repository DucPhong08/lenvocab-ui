import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Brand } from '@/components/Brand';
import { Eyebrow } from '@/components/Eyebrow';
import { PrimaryButton } from '@/components/PrimaryButton';
import { sceneImage } from '@/theme/sceneImage';
import { getScene } from '@/data/getScene';
import { useI18n } from '@/i18n';
import type { ScreenProps } from '@/types/screen';
import { useStyles } from './styles/styles';

export function OnboardingScreen({ navigate, goBack }: ScreenProps) {
  const { styles } = useStyles();
  const {
    strings: { onboarding },
    locale,
  } = useI18n();
  const [step, setStep] = useState(0);

  const slides = [
    [
      'desk',
      onboarding.slide1Label,
      onboarding.slide1Title,
      onboarding.slide1Desc,
    ],
    [
      'kitchen',
      onboarding.slide2Label,
      onboarding.slide2Title,
      onboarding.slide2Desc,
    ],
    [
      'library',
      onboarding.slide3Label,
      onboarding.slide3Title,
      onboarding.slide3Desc,
    ],
  ];
  const [image, label, title, description] = slides[step];
  const last = step === slides.length - 1;
  return (
    <>
      <View style={styles.onboardTop}>
        <Brand />
        <Pressable
          accessibilityRole="button"
          onPress={goBack ?? (() => navigate('home'))}
          style={styles.skip}
        >
          <Text style={styles.skipText}>{onboarding.skip}</Text>
        </Pressable>
      </View>
      <Image
        source={sceneImage(image)}
        style={styles.onboardImage}
        accessibilityLabel={getScene(image, locale).title}
      />
      <View style={styles.onboardText}>
        <Eyebrow>{label}</Eyebrow>
        <Text
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          style={styles.onboardTitle}
        >
          {title}
        </Text>
        <Text style={styles.onboardDescription}>{description}</Text>
        <View style={styles.dots}>
          {slides.map(([id, stepLabel], index) => (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={onboarding.page(index + 1, stepLabel)}
              accessibilityState={{ selected: index === step }}
              onPress={() => setStep(index)}
              style={styles.dotTarget}
            >
              <View style={[styles.dot, index === step && styles.activeDot]} />
            </Pressable>
          ))}
        </View>
        <PrimaryButton
          label={last ? onboarding.startExplore : onboarding.next}
          onPress={() => (last ? navigate('home') : setStep(step + 1))}
        />
      </View>
    </>
  );
}
