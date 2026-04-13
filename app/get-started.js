// ─────────────────────────────────────────────────────
// GetStarted Screen (One-time welcome)
// Creates a beautiful first impression with a meticulously
// orchestrated animation of a blooming flower.
// It explicitly grows from the ground up to symbolize
// the app's calming moto: "plant memories".
// ─────────────────────────────────────────────────────

import { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedProps,
  withTiming,
  withDelay,
  withSequence,
  withRepeat,
  withSpring,
  Easing,
} from 'react-native-reanimated';
import Svg, { Path, Circle, G } from 'react-native-svg';
import { colors, spacing, typography, radius, layout, shadows } from '../constants/tokens';
import { markAsLaunched } from '../utils/storage';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const LEAF_PATHS = [
  "M5 21h14",
  "M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3",
  "M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4",
];

function DrawingPath({ d, delay }) {
  const dash = 40;
  const progress = useSharedValue(dash);

  useEffect(() => {
    progress.value = withDelay(
      delay,
      withTiming(0, { duration: 1500, easing: Easing.out(Easing.cubic) })
    );
  }, [delay, progress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: progress.value,
  }));

  return (
    <AnimatedPath
      d={d}
      stroke={colors.deepPlum}
      fill="none"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={dash}
      animatedProps={animatedProps}
    />
  );
}

function DrawingLeaf() {
  const sway = useSharedValue(0);

  useEffect(() => {
    sway.value = withDelay(2000, 
      withRepeat(
        withSequence(
          withTiming(3, { duration: 3500, easing: Easing.inOut(Easing.ease) }),
          withTiming(-3, { duration: 3500, easing: Easing.inOut(Easing.ease) })
        ),
        -1, // infinite loop
        true // reverse loop seamlessly
      )
    );
  }, []);

  const containerStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: 60 },
      { rotate: `${sway.value}deg` },
      { translateY: -60 }
    ]
  }));

  return (
    <Animated.View style={[styles.animationWrapper, containerStyle]}>
      <Svg width={120} height={120} viewBox="0 0 24 24">
        {LEAF_PATHS.map((path, index) => (
          <DrawingPath key={index} d={path} delay={index * 400} />
        ))}
      </Svg>
    </Animated.View>
  );
}

export default function GetStarted() {
  const router = useRouter();

  const textOpacity = useSharedValue(0);
  const textTranslateY = useSharedValue(20);
  const buttonOpacity = useSharedValue(0);
  const buttonTranslateY = useSharedValue(20);

  useEffect(() => {
    // Fade in titles precisely when the bloom settles into its calming spot (~2600ms)
    textOpacity.value = withDelay(2600, withTiming(1, { duration: 1000 }));
    textTranslateY.value = withDelay(2600, withTiming(0, { duration: 1000, easing: Easing.out(Easing.exp) }));
    
    // Fade in the CTA button softly after
    buttonOpacity.value = withDelay(3400, withTiming(1, { duration: 1000 }));
    buttonTranslateY.value = withDelay(3400, withTiming(0, { duration: 1000, easing: Easing.out(Easing.exp) }));
  }, []);

  const animatedTextStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textTranslateY.value }],
  }));

  const animatedButtonStyle = useAnimatedStyle(() => ({
    opacity: buttonOpacity.value,
    transform: [{ translateY: buttonTranslateY.value }],
  }));

  const handleStart = async () => {
    await markAsLaunched();
    router.replace('/overview');
  };

  return (
    <View style={styles.container}>
      {/* ── Centerpiece Animation ── */}
      <View style={styles.flowerContainer}>
        <DrawingLeaf />
      </View>

      {/* ── App Motto ── */}
      <Animated.View style={[styles.textContainer, animatedTextStyle]}>
        <Text style={styles.title}>Understand your emotions</Text>
        <Text style={styles.subtitle}>Track how you feel and see patterns over time</Text>
      </Animated.View>

      {/* ── CTA Button ── */}
      <Animated.View style={[styles.buttonContainer, animatedButtonStyle]}>
        <TouchableOpacity
          style={styles.button}
          onPress={handleStart}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="check in"
        >
          <Text style={styles.buttonText}>Check in</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

// ─── Styles ─────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.cream,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  flowerContainer: {
    height: 160,
    justifyContent: 'center',
    alignItems: 'center',
  },
  animationWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  textContainer: {
    alignItems: 'center',
    marginTop: spacing.md,
  },
  title: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.xxl,
    color: colors.deepPlum,
    textAlign: 'center',
    fontWeight: typography.weight.bold,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.lg,
    color: colors.warmPurple,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  buttonContainer: {
    marginTop: spacing.xxxl,
  },
  button: {
    backgroundColor: colors.lavender,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.xl,
    minWidth: 200,
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.medium,
  },
  buttonText: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    color: colors.deepPlum,
  },
});
