import { memo, useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { UserRound } from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import type { User } from '@/api/contracts';
import { useAccountPlan } from '@/hooks/useAccountPlan';
import { useI18n } from '@/i18n';
import { createStyles } from '@/theme';

/** Bảy sắc cầu vồng của vòng Premium. */
const RAINBOW = ['#F04B4B', '#F78C2B', '#F5C827', '#3DB65A', '#28B5C8', '#3B74E8', '#9450DB'];
/** Điểm thứ `i` trên đường tròn của vòng, trong bản vẽ 100 x 100. */
const point = (i: number) => {
  const angle = (i / RAINBOW.length) * 2 * Math.PI - Math.PI / 2;
  return { x: 50 + 47 * Math.cos(angle), y: 50 + 47 * Math.sin(angle) };
};
// SVG không có màu chuyển theo vòng tròn, nên ghép 7 cung, mỗi cung chuyển sang màu kế tiếp.
// Tính sẵn một lần khi nạp file.
const ARCS = RAINBOW.map((from, i) => {
  const [a, b] = [point(i), point(i + 1)];
  return {
    id: `rainbow${i}`,
    from,
    to: RAINBOW[(i + 1) % RAINBOW.length],
    a,
    b,
    d: `M${a.x} ${a.y}A47 47 0 0 1 ${b.x} ${b.y}`,
  };
});

/** Vòng cầu vồng, phủ kín khung chứa nó. Dùng memo vì hình không đổi, trang chủ vẽ lại nhiều lần. */
const RainbowRing = memo(function Ring({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Defs>
        {ARCS.map(({ id, from, to, a, b }) => (
          <LinearGradient key={id} id={id} gradientUnits="userSpaceOnUse" x1={a.x} y1={a.y} x2={b.x} y2={b.y}>
            <Stop offset="0" stopColor={from} />
            <Stop offset="1" stopColor={to} />
          </LinearGradient>
        ))}
      </Defs>
      {ARCS.map(({ id, d }) => (
        <Path key={id} d={d} stroke={`url(#${id})`} strokeWidth={6} strokeLinecap="round" fill="none" />
      ))}
    </Svg>
  );
});

/**
 * Ảnh đại diện hình tròn. Chưa có ảnh hoặc ảnh lỗi thì hiện chữ cái đầu của tên, khách thì hiện biểu tượng.
 * Tài khoản Premium có vòng cầu vồng bao quanh. `size` là kích thước cả vòng.
 */
export function UserAvatar({ user, size }: { user: User | null; size: number }) {
  const { styles, colors } = useStyles();
  const { profile } = useI18n().strings;
  const url = user?.avatar_url;
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]); // có link mới thì thử tải lại

  const { isPlus: premium } = useAccountPlan(user);
  // Premium: ảnh nhỏ lại để chừa chỗ cho vòng và một khe hở.
  const inner = premium ? Math.round(size * 0.82) : size;
  const circle = { width: inner, height: inner, borderRadius: inner / 2 };
  const name = user?.display_name?.trim() || user?.username || profile.learner;
  return (
    <View style={[styles.frame, { width: size, height: size }]}>
      {premium && (
        <View style={styles.ring}>
          <RainbowRing size={size} />
        </View>
      )}
      {url && !failed ? (
        <Image source={{ uri: url }} style={circle} onError={() => setFailed(true)} />
      ) : (
        <View style={[styles.frame, styles.fallback, circle]}>
          {user ? (
            <Text style={[styles.letter, { fontSize: inner * 0.42 }]} allowFontScaling={false}>
              {(name[0] ?? '?').toUpperCase()}
            </Text>
          ) : (
            <UserRound size={inner / 2} color={colors.primaryText} />
          )}
        </View>
      )}
    </View>
  );
}

const useStyles = createStyles(({ colors, font }) => ({
  frame: { alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', top: 0, left: 0 },
  fallback: { backgroundColor: colors.primaryTint },
  letter: { fontWeight: font.weight.heavy, color: colors.primaryText },
}));
