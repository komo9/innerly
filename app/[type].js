import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { ChevronLeft } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import BreathingAnimation from '../components/BreathingAnimation';
import { colors, spacing, typography } from '../constants/tokens';

const SESSION_MS = 2 * 60 * 1000;
const ENGINE_TICK_MS = 100;

const BREATHING_TYPES = {
  box: [
    { id: 'in', seconds: 4 },
    { id: 'hold', seconds: 4 },
    { id: 'out', seconds: 4 },
    { id: 'hold', seconds: 4 },
  ],
  '4-7-8': [
    { id: 'in', seconds: 4 },
    { id: 'hold', seconds: 7 },
    { id: 'out', seconds: 8 },
  ],
  coherent: [
    { id: 'in', seconds: 5 },
    { id: 'out', seconds: 5 },
  ],
  sigh: [
    { id: 'in', seconds: 2 },
    { id: 'in_peak', seconds: 1 },
    { id: 'out', seconds: 5 },
  ],
};

const PHASE_TEXT = {
  in: 'breathe in',
  in_peak: 'a little more',
  hold: 'stay',
  out: 'let go',
};
const TICK_PATH_LENGTH = 32;
const AnimatedPath = Animated.createAnimatedComponent(Path);

export default function BreathingDetailScreen() {
  const { type } = useLocalSearchParams();
  const router = useRouter();
  
  const [hasStarted, setHasStarted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [phaseText, setPhaseText] = useState(PHASE_TEXT.in);
  const [currentPhase, setCurrentPhase] = useState('in');
  const [displaySeconds, setDisplaySeconds] = useState(120);
  const sessionEndsAtRef = useRef(0);
  const timerTickRef = useRef(null);
  const cycleStartedAtRef = useRef(0);
  const secondFade = useRef(new Animated.Value(1)).current;
  const phaseFade = useRef(new Animated.Value(1)).current;
  const settleFade = useRef(new Animated.Value(0)).current;
  const completionFade = useRef(new Animated.Value(0)).current;
  const completionGroupFade = useRef(new Animated.Value(0)).current;
  const completionGroupScale = useRef(new Animated.Value(0.95)).current;
  const tickDashOffset = useRef(new Animated.Value(TICK_PATH_LENGTH)).current;
  const tickGlow = useRef(new Animated.Value(0)).current;
  const settleTimerRef = useRef(null);
  const phaseIdRef = useRef('');
  const [isSettling, setIsSettling] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [animationSessionKey, setAnimationSessionKey] = useState(0);

  const safeType = useMemo(() => {
    const value = typeof type === 'string' ? type : 'box';
    if (value === 'calm') return 'coherent';
    if (value === 'reset') return 'sigh';
    return ['box', '4-7-8', 'coherent', 'sigh'].includes(value) ? value : 'box';
  }, [type]);

  const phases = useMemo(() => BREATHING_TYPES[safeType] || BREATHING_TYPES.box, [safeType]);
  const cycleMs = useMemo(
    () => phases.reduce((sum, step) => sum + step.seconds * 1000, 0),
    [phases]
  );

  const breathingMeta = useMemo(
    () => ({
      box: { title: 'Box Breathing', description: 'Steady rhythm to settle your mind.', duration: '2 mins', speed: '1x speed' },
      '4-7-8': { title: '4-7-8 Breathing', description: 'A grounding flow to release tension.', duration: '2 mins', speed: '1x speed' },
      coherent: { title: 'Coherent Breathing', description: 'Even 5-5 cadence for calm and focus.', duration: '2 mins', speed: '1x speed' },
      sigh: { title: 'Physiological Sigh', description: 'A quick reset with a long relieving exhale.', duration: '2 mins', speed: '1x speed' },
    }),
    []
  );
  const active = breathingMeta[safeType];

  const applyPhase = useCallback(async (phaseId) => {
      if (isComplete) return;
      if (!phaseId || !PHASE_TEXT[phaseId]) return;
      if (phaseIdRef.current === phaseId) return;
      phaseIdRef.current = phaseId;
      Animated.sequence([
        Animated.timing(phaseFade, { toValue: 0.0, duration: 300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(phaseFade, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]).start();
      setCurrentPhase(phaseId);
      setPhaseText(PHASE_TEXT[phaseId]);
      try {
        if (phaseId === 'in') await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        else if (phaseId === 'hold') await Haptics.selectionAsync();
        else await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
      } catch {}
    },
    [isComplete, phaseFade]
  );

  const stopSessionTimer = useCallback(() => {
    if (timerTickRef.current) {
      clearInterval(timerTickRef.current);
      timerTickRef.current = null;
    }
  }, []);

  const stopSettleTimer = useCallback(() => {
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  const handleBackPress = useCallback(() => {
    stopSessionTimer();
    stopSettleTimer();
    if (typeof router.canGoBack === 'function' && router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/affirmations');
  }, [router, stopSessionTimer, stopSettleTimer]);

  // Clear all timers on unmount
  useEffect(() => {
    return () => {
      stopSessionTimer();
      stopSettleTimer();
    };
  }, [stopSessionTimer, stopSettleTimer]);

  const runBreathingEngine = useCallback(() => {
    if (isComplete) return;
    const msLeft = Math.max(0, sessionEndsAtRef.current - Date.now());
    const nextSeconds = Math.ceil(msLeft / 1000);
    setDisplaySeconds((prev) => {
      if (prev !== nextSeconds) {
        Animated.sequence([
          Animated.timing(secondFade, { toValue: 0.1, duration: 400, useNativeDriver: true }),
          Animated.timing(secondFade, { toValue: 1, duration: 400, useNativeDriver: true }),
        ]).start();
      }
      return nextSeconds;
    });

    if (cycleMs > 0) {
      const elapsedInCycle = (Date.now() - cycleStartedAtRef.current) % cycleMs;
      let cursor = 0;
      let nextPhase = phases[0]?.id || 'in';
      for (const step of phases) {
        cursor += step.seconds * 1000;
        if (elapsedInCycle < cursor) {
          nextPhase = step.id;
          break;
        }
      }
      applyPhase(nextPhase);
    }

    if (msLeft <= 0) {
      stopSessionTimer();
      setIsPlaying(false);
      setIsComplete(true);
      setPhaseText('well done');
      setCurrentPhase('out');
      completionGroupFade.setValue(0);
      completionGroupScale.setValue(0.95);
      tickDashOffset.setValue(TICK_PATH_LENGTH);
      tickGlow.setValue(0);
      Animated.timing(completionFade, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start();
      Animated.timing(completionGroupFade, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start(() => {
        Animated.timing(tickDashOffset, {
          toValue: 0,
          duration: 720,
          easing: Easing.out(Easing.ease),
          useNativeDriver: false,
        }).start(() => {
          Animated.parallel([
            Animated.timing(completionGroupScale, {
              toValue: 1,
              duration: 300,
              easing: Easing.out(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.sequence([
              Animated.timing(tickGlow, {
                toValue: 0.16,
                duration: 220,
                easing: Easing.out(Easing.ease),
                useNativeDriver: true,
              }),
              Animated.timing(tickGlow, {
                toValue: 0,
                duration: 420,
                easing: Easing.inOut(Easing.ease),
                useNativeDriver: true,
              }),
            ]),
          ]).start();
        });
      });
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
      } catch {}
    }
  }, [applyPhase, completionFade, completionGroupFade, completionGroupScale, cycleMs, isComplete, phases, secondFade, stopSessionTimer, tickDashOffset, tickGlow]);

  useEffect(() => {
    if (!hasStarted || !isPlaying || isSettling) {
      stopSessionTimer();
      return;
    }
    runBreathingEngine();
    timerTickRef.current = setInterval(runBreathingEngine, ENGINE_TICK_MS);
    return () => {
      stopSessionTimer();
    };
  }, [
    hasStarted,
    isSettling,
    isPlaying,
    runBreathingEngine,
    stopSessionTimer,
  ]);

  const mm = String(Math.floor(displaySeconds / 60)).padStart(2, '0');
  const ss = String(displaySeconds % 60).padStart(2, '0');

  if (hasStarted) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.deepPlum, paddingTop: 60, paddingHorizontal: spacing.lg }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', zIndex: 20, elevation: 20 }}>
          <TouchableOpacity
            onPress={handleBackPress}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.72)' }}
            activeOpacity={0.85}
          >
            <ChevronLeft size={22} color={colors.deepPlum} />
          </TouchableOpacity>
          <View style={{ width: 40, height: 40 }} />
        </View>

        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', transform: [{ translateY: -26 }] }}>
          <Animated.View
            style={{
              opacity: completionFade.interpolate({ inputRange: [0, 1], outputRange: [1, 0.22] }),
              transform: [
                { scale: completionFade.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) },
              ],
            }}
          >
            {isSettling ? (
              <View
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 999,
                  backgroundColor: colors.white,
                  opacity: 0.55,
                }}
              />
            ) : (
              <BreathingAnimation
                key={animationSessionKey}
                type={safeType}
                isPlaying={isPlaying}
                isSettling={false}
                phase={currentPhase}
                previewMode={false}
                size="large"
                showAura={false}
              />
            )}
          </Animated.View>
          {isSettling && (
            <Animated.Text
              style={{
                position: 'absolute',
                bottom: '36%',
                fontFamily: typography.family.mono,
                fontSize: 26,
                color: colors.white,
                opacity: settleFade,
                letterSpacing: 2,
              }}
            >
              get settled
            </Animated.Text>
          )}
          {!isComplete && !isSettling && (
            <Animated.Text
              style={{
                marginTop: spacing.lg,
                fontFamily: typography.family.mono,
                fontSize: 28,
                color: colors.white,
                opacity: phaseFade,
                letterSpacing: 3,
                textTransform: 'lowercase',
                textAlign: 'center',
              }}
            >
              {phaseText}
            </Animated.Text>
          )}
          {isComplete && (
            <Animated.View
              style={{
                position: 'absolute',
                top: '37%',
                left: 0,
                right: 0,
                alignItems: 'center',
                opacity: completionGroupFade,
                transform: [{ scale: completionGroupScale }],
              }}
            >
              <Svg width={28} height={28} viewBox="0 0 24 24">
                <AnimatedPath
                  d="M5 13l4 4L19 7"
                  fill="none"
                  stroke={colors.white}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={TICK_PATH_LENGTH}
                  strokeDashoffset={tickDashOffset}
                />
              </Svg>
              <Text
                style={{
                  marginTop: 18,
                  fontFamily: typography.family.mono,
                  fontSize: 28,
                  fontWeight: '600',
                  color: colors.white,
                  opacity: 0.86,
                  letterSpacing: 1.2,
                  textTransform: 'lowercase',
                  textAlign: 'center',
                }}
              >
                well done
              </Text>
              <Text
                style={{
                  marginTop: 10,
                  fontFamily: typography.family.mono,
                  fontSize: typography.size.sm,
                  lineHeight: 22,
                  color: colors.white,
                  opacity: 0.56,
                  letterSpacing: 0.8,
                  textTransform: 'lowercase',
                  textAlign: 'center',
                  maxWidth: '70%',
                }}
              >
                take a moment to notice how you feel
              </Text>
            </Animated.View>
          )}

          {!isComplete && (
            <Animated.Text
              style={{
                position: 'absolute',
                bottom: 20,
                fontFamily: typography.family.mono,
                fontSize: 16,
                letterSpacing: 2,
                color: colors.white,
                opacity: secondFade.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.6] }),
              }}
            >
              {mm}:{ss}
            </Animated.Text>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.cream, paddingHorizontal: spacing.lg, paddingTop: 60, paddingBottom: spacing.xl }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', zIndex: 20, elevation: 20 }}>
        <TouchableOpacity
          onPress={handleBackPress}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.72)' }}
          activeOpacity={0.8}
        >
          <ChevronLeft size={22} color={colors.deepPlum} />
        </TouchableOpacity>
        <View style={{ width: 40, height: 40 }} />
      </View>

      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <BreathingAnimation type={safeType} isPlaying previewMode size="large" phase="in" />
        <Text
          style={{
            fontFamily: typography.family.mono,
            fontSize: typography.size.xxl,
            color: colors.deepPlum,
            marginTop: spacing.md,
            marginBottom: spacing.sm,
            textAlign: 'center',
          }}
        >
          {active.title}
        </Text>
        <Text
          style={{
            fontFamily: typography.family.mono,
            fontSize: typography.size.base,
            color: colors.warmPurple,
            opacity: 0.75,
            textAlign: 'center',
            maxWidth: '85%',
          }}
        >
          {active.description}
        </Text>
        <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg, marginBottom: spacing.xl }}>
          <View style={{ minWidth: 96, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: 999, borderWidth: 1, borderColor: colors.lavender, alignItems: 'center' }}>
            <Text style={{ fontFamily: typography.family.mono, fontSize: typography.size.sm, color: colors.deepPlum }}>{active.duration}</Text>
          </View>
        </View>
      </View>

      <TouchableOpacity
        onPress={() => {
          setHasStarted(true);
          setIsPlaying(true);
          setIsComplete(false);
          setDisplaySeconds(120);
          sessionEndsAtRef.current = Date.now() + SESSION_MS;
          cycleStartedAtRef.current = Date.now();
          phaseIdRef.current = '';
          completionFade.setValue(0);
          completionGroupFade.setValue(0);
          completionGroupScale.setValue(0.95);
          tickDashOffset.setValue(TICK_PATH_LENGTH);
          tickGlow.setValue(0);
          setCurrentPhase('in');
          setIsSettling(true);
          setPhaseText('get settled');
          settleFade.setValue(0);
          Animated.timing(settleFade, { toValue: 1, duration: 350, useNativeDriver: true }).start();
          stopSettleTimer();
          settleTimerRef.current = setTimeout(() => {
            Animated.timing(settleFade, { toValue: 0, duration: 260, useNativeDriver: true }).start(() => {
              setIsSettling(false);
              sessionEndsAtRef.current = Date.now() + SESSION_MS;
              cycleStartedAtRef.current = Date.now();
              setAnimationSessionKey((prev) => prev + 1);
              setCurrentPhase('in');
              setPhaseText(PHASE_TEXT.in);
            });
          }, 3000);
        }}
        style={{
          backgroundColor: colors.white,
          borderRadius: 999,
          alignItems: 'center',
          justifyContent: 'center',
          paddingVertical: spacing.md,
          marginBottom: spacing.lg,
          borderWidth: 1,
          borderColor: colors.softPink,
        }}
        activeOpacity={0.85}
      >
        <Text style={{ fontFamily: typography.family.mono, fontSize: typography.size.lg, color: colors.deepPlum }}>Begin</Text>
      </TouchableOpacity>
    </View>
  );
}