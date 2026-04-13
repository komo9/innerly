// ─────────────────────────────────────────────────────
// Entry Router
// Checks whether the user has launched the app before.
// First time  → GetStarted (welcome screen)
// Returning   → Overview   (home timeline)
// ─────────────────────────────────────────────────────

import { useEffect, useRef } from 'react';
import { useRouter } from 'expo-router';
import { View, StyleSheet, Animated as RNAnimated, Easing as RNEasing } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { hasLaunchedBefore } from '../utils/storage';
import { colors } from '../constants/tokens';

const RNAnimatedPath = RNAnimated.createAnimatedComponent(Path);

const SPROUT_PATHS = [
  "M5 21h14", // Base line
  "M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3", // Stem & right leaf
  "M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4", // Left leaf
];

function DrawingPath({ d, delay }) {
  const dash = 40;
  const progress = useRef(new RNAnimated.Value(dash)).current;

  useEffect(() => {
    const anim = RNAnimated.sequence([
      RNAnimated.delay(delay),
      RNAnimated.timing(progress, { toValue: 0, duration: 1000, easing: RNEasing.bezier(0.25, 0.1, 0.25, 1), useNativeDriver: false }),
      RNAnimated.delay(1000),
      RNAnimated.timing(progress, { toValue: dash, duration: 800, easing: RNEasing.bezier(0.25, 0.1, 0.25, 1), useNativeDriver: false }),
      RNAnimated.delay(200),
    ]);
    RNAnimated.loop(anim).start();
  }, [delay, progress]);

  return (
    <RNAnimatedPath
      d={d}
      stroke={colors.deepPlum}
      fill="none"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={dash}
      strokeDashoffset={progress}
    />
  );
}

export default function Index() {
  const router = useRouter();

  useEffect(() => {
    checkFirstLaunch();
  }, []);

  const checkFirstLaunch = async () => {
    try {
      await hasLaunchedBefore();
      router.replace('/get-started');
    } catch (error) {
      console.error('[index] Error checking first launch:', error);
      router.replace('/get-started');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.animationWrapper}>
        <Svg width={72} height={72} viewBox="0 0 24 24">
          {SPROUT_PATHS.map((path, index) => (
            <DrawingPath key={index} d={path} delay={index * 250} />
          ))}
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.cream,
    justifyContent: 'center',
    alignItems: 'center',
  },
  animationWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
  },
});
