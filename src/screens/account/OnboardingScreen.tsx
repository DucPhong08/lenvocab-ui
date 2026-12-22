import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Brand, Eyebrow } from '@/components/Chrome';
import { PrimaryButton } from '@/components/PrimaryButton';
import { getScene } from '@/data/vocabulary';
import { useI18n } from '@/i18n';
import { sceneImage } from '@/theme';
import type { ScreenProps } from '@/types/screen';
import { useStyles } from './styles/styles';

/** Ba trang giới thiệu app, mở từ màn Cá nhân. */
export function OnboardingScreen({ navigate, goBack }: ScreenProps) {
  const { styles } = useStyles();
  const {
    strings: { onboarding },
    locale,
  } = useI18n();
  const [step, setStep] = useState(0); // trang đang xem, tính từ 0

  // Mỗi trang gồm: ảnh chủ đề, nhãn, tiêu đề, mô tả. Thêm trang thì thêm một dòng.
  const slides = [
    ['desk', onboarding.slide1Label, onboarding.slide1Title, onboarding.slide1Desc],
    ['kitchen', onboarding.slide2Label, onboarding.slide2Title, onboarding.slide2Desc],
    ['library', onboarding.slide3Label, onboarding.slide3Title, onboarding.slide3Desc],
  ] as const;
  const [image, label, title, description] = slides[step];
  const last = step === slides.length - 1; // đang ở trang cuối

  return (
    <>
      {/* Logo và nút bỏ qua. */}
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
      {/* Ảnh, tiêu đề và mô tả của trang đang xem. */}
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
        {/* Các chấm chuyển trang, bấm vào để tới thẳng trang đó. */}
        <View style={styles.dots}>
          {slides.map(([id, stepLabel], i) => (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={onboarding.page(i + 1, stepLabel)}
              accessibilityState={{ selected: i === step }}
              onPress={() => setStep(i)}
              style={styles.dotTarget}
            >
              <View style={[styles.dot, i === step && styles.activeDot]} />
            </Pressable>
          ))}
        </View>
        {/* Trang cuối thì về trang chủ, còn lại thì sang trang kế tiếp. */}
        <PrimaryButton
          label={last ? onboarding.startExplore : onboarding.next}
          onPress={() => (last ? navigate('home') : setStep(step + 1))}
        />
      </View>
    </>
  );
}
