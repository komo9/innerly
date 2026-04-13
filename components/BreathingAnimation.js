import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, View, Dimensions } from 'react-native';
import LottieView from 'lottie-react-native';
import { colors } from '../constants/tokens';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const CENTER = 256;
const FRAMES_PER_SECOND = 30;

const PROFILES = {
  box: { inhale: 4, hold1: 4, exhale: 4, hold2: 4, microFloat: false, deepExhaleFade: false },
  '4-7-8': { inhale: 4, hold1: 7, exhale: 8, hold2: 0, microFloat: true, deepExhaleFade: true },
  coherent: { inhale: 5, hold1: 0, exhale: 5, hold2: 0, microFloat: true, deepExhaleFade: false },
  sigh: { inhale: 2, hold1: 1, exhale: 5, hold2: 0, microFloat: false, deepExhaleFade: true }, // physiological sigh
};

const PREVIEW_PARTICLE_COUNT = 140;
const SESSION_PARTICLE_COUNT = 80;
const PARTICLE_PALETTE = [
  [0.76, 0.64, 0.86, 1], // lavender
  [0.94, 0.78, 0.84, 1], // soft pink
  [0.83, 0.74, 0.90, 1], // mauve pastel
];

function easeKeyframe(t, s, e) {
  return {
    t,
    s,
    e,
    i: { x: [0.42], y: [1] },
    o: { x: [0.58], y: [0] },
  };
}

function noise(seed) {
  const x = Math.sin(seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function buildParticleLayer(index, profile, totalFrames, particleCount, previewMode) {
  // Organic Fibonacci Spiral Distribution
  const phi = (1 + Math.sqrt(5)) / 2;
  const angle = index * Math.PI * 2 * phi;
  const normalizedIndex = index / particleCount; // 0 to 1

  // Nodes are denser at the center, expanding outwards
  const radiusStart = (previewMode ? 20 : 40) + Math.sqrt(normalizedIndex) * (previewMode ? 60 : 120);
  const radiusInhale =
    profile === PROFILES.box
      ? radiusStart + (previewMode ? 40 : 80)
      : profile === PROFILES['4-7-8']
      ? radiusStart + (previewMode ? 30 : 60)
      : profile === PROFILES.sigh
      ? radiusStart + (previewMode ? 20 : 40)
      : radiusStart + (previewMode ? 25 : 55);

  const radiusTopUp = profile === PROFILES.sigh ? radiusInhale + (previewMode ? 10 : 20) : radiusInhale;

  // Staggered motion: Inner particles move first, outer follow up to ~15 frames (500ms) later
  const stagger = Math.round(normalizedIndex * 15);

  const inhaleFrames = Math.round(profile.inhale * FRAMES_PER_SECOND);
  const hold1Frames = Math.round(profile.hold1 * FRAMES_PER_SECOND);
  const exhaleFrames = Math.round(profile.exhale * FRAMES_PER_SECOND);
  const hold2Frames = Math.round(profile.hold2 * FRAMES_PER_SECOND);

  const t0 = 0 + stagger;
  const tInhaleEnd = t0 + inhaleFrames;
  const tHoldEnd = tInhaleEnd + hold1Frames;
  const tExhaleEnd = tHoldEnd + exhaleFrames;
  const tLoopEnd = tExhaleEnd + hold2Frames;

  const pAt = (radius) => [CENTER + Math.cos(angle) * radius, CENTER + Math.sin(angle) * radius, 0];
  const n1 = noise(index + 1), n2 = noise(index + 2);
  const microFloatA = [pAt(radiusInhale)[0] + 1 + n1 * 4, pAt(radiusInhale)[1] - 1 - n2 * 4, 0];
  const microFloatB = [pAt(radiusInhale)[0] - 1 - n2 * 4, pAt(radiusInhale)[1] + 1 + n1 * 4, 0];

  const posKeys = [];
  if (profile === PROFILES.sigh) {
    const topUpEnd = tInhaleEnd + hold1Frames;
    posKeys.push(easeKeyframe(t0, pAt(radiusStart), pAt(radiusInhale)));
    posKeys.push(easeKeyframe(tInhaleEnd, pAt(radiusInhale), pAt(radiusTopUp)));
    posKeys.push(easeKeyframe(topUpEnd, pAt(radiusTopUp), pAt(radiusStart)));
    posKeys.push(easeKeyframe(tExhaleEnd, pAt(radiusStart), pAt(radiusStart)));
  } else if (profile.microFloat && profile.hold1 > 0) {
    posKeys.push(easeKeyframe(t0, pAt(radiusStart), pAt(radiusInhale)));
    posKeys.push(easeKeyframe(tInhaleEnd, pAt(radiusInhale), microFloatA));
    posKeys.push(easeKeyframe(tInhaleEnd + Math.floor(hold1Frames / 2), microFloatA, microFloatB));
    posKeys.push(easeKeyframe(tHoldEnd, microFloatB, pAt(radiusStart)));
    posKeys.push(easeKeyframe(tExhaleEnd, pAt(radiusStart), pAt(radiusStart)));
  } else {
    posKeys.push(easeKeyframe(t0, pAt(radiusStart), pAt(radiusInhale)));
    posKeys.push(easeKeyframe(tInhaleEnd, pAt(radiusInhale), pAt(radiusInhale)));
    posKeys.push(easeKeyframe(tHoldEnd, pAt(radiusInhale), pAt(radiusStart)));
    posKeys.push(easeKeyframe(tExhaleEnd, pAt(radiusStart), pAt(radiusStart)));
  }

  if (tLoopEnd < totalFrames) {
    posKeys.push(easeKeyframe(tLoopEnd, pAt(radiusStart), pAt(radiusStart)));
  }

  // Soft depth using size & opacity variations
  const baseOpacity = 40 + Math.round(n2 * 30); // 0.4 to 0.7 opacity
  const opacityKeys = profile.deepExhaleFade
    ? [
        easeKeyframe(t0, [baseOpacity], [baseOpacity]),
        easeKeyframe(tHoldEnd, [baseOpacity], [Math.max(10, baseOpacity - 20)]),
        easeKeyframe(tExhaleEnd, [Math.max(10, baseOpacity - 20)], [baseOpacity]),
      ]
    : [{ t: 0, s: [baseOpacity], e: [baseOpacity], i: { x: [0.42], y: [1] }, o: { x: [0.58], y: [0] } }];

  const size = previewMode ? 3 + n1 * 5 : 6 + n2 * 9; // Reduced size by ~50%
  const color = PARTICLE_PALETTE[index % PARTICLE_PALETTE.length];

  return {
    ddd: 0,
    ind: index + 1,
    ty: 4,
    nm: `Particle ${index + 1}`,
    sr: 1,
    ks: {
      o: { a: 1, k: opacityKeys },
      r: { a: 0, k: 0 },
      p: { a: 1, k: posKeys },
      a: { a: 0, k: [0, 0, 0] },
      s: { a: 0, k: [100, 100, 100] },
    },
    ao: 0,
    shapes: [
      {
        ty: 'gr',
        it: [
          { ty: 'el', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [size, size] }, d: 1, nm: 'Ellipse Path 1' },
          { ty: 'fl', c: { a: 0, k: color }, o: { a: 0, k: 100 }, r: 1, nm: 'Fill 1' },
          { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 }, sk: { a: 0, k: 0 }, sa: { a: 0, k: 0 } },
        ],
        nm: 'Ellipse Group',
      },
    ],
    ip: 0,
    op: totalFrames,
    st: 0,
    bm: 0,
  };
}

function buildAnimationData(type, previewMode) {
  const profile = PROFILES[type] || PROFILES.box;
  const totalSeconds = profile.inhale + profile.hold1 + profile.exhale + profile.hold2;
  const totalFrames = Math.max(1, Math.round(totalSeconds * FRAMES_PER_SECOND));
  const particleCount = previewMode ? PREVIEW_PARTICLE_COUNT : SESSION_PARTICLE_COUNT;

  const layers = Array.from({ length: particleCount }, (_, i) =>
    buildParticleLayer(i, profile, totalFrames, particleCount, previewMode)
  );

  return {
    v: '5.7.4',
    fr: FRAMES_PER_SECOND,
    ip: 0,
    op: totalFrames,
    w: 512,
    h: 512,
    nm: `breathing-${type}`,
    ddd: 0,
    assets: [],
    layers,
  };
}

export default function BreathingAnimation({
  type = 'box',
  isPlaying = true,
  previewMode = false,
  size = 'default',
  isSettling = false,
  phase = 'in',
  showAura = true,
}) {
  const lottieRef = useRef(null);
  const fade = useRef(new Animated.Value(0)).current;
  const breathScale = useRef(new Animated.Value(1)).current;
  const breathOpacity = useRef(new Animated.Value(0.16)).current;
  
  const profile = PROFILES[type] || PROFILES.box;
  const animationData = useMemo(() => buildAnimationData(type, previewMode), [previewMode, type]);

  useEffect(() => {
    if (!isPlaying || isSettling) return;

    const phaseMap = {
      in: { scale: 1.1, opacity: previewMode ? 0.2 : 0.24, duration: 260 },
      in_peak: { scale: 1.16, opacity: previewMode ? 0.23 : 0.28, duration: 220 },
      hold: { scale: 1.13, opacity: previewMode ? 0.2 : 0.24, duration: 180 },
      out: { scale: 0.92, opacity: previewMode ? 0.12 : 0.16, duration: 300 },
    };

    const target = phaseMap[phase] || phaseMap.in;
    Animated.parallel([
      Animated.timing(breathScale, {
        toValue: target.scale,
        duration: target.duration,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(breathOpacity, {
        toValue: target.opacity,
        duration: target.duration,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start();
  }, [breathOpacity, breathScale, isPlaying, isSettling, phase, previewMode]);

  useEffect(() => {
    Animated.timing(fade, {
      toValue: isPlaying ? 1 : 0,
      duration: 500,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: true,
    }).start();

    if (isPlaying) {
      lottieRef.current?.play();
    } else {
      lottieRef.current?.pause();
    }
  }, [fade, isPlaying]);

  const isLarge = size === 'large';
  const haloSize = previewMode ? (isLarge ? 360 : 320) : isLarge ? 320 : 280;
  const innerGlowSize = previewMode ? (isLarge ? 270 : 240) : isLarge ? 220 : 190;
  const lottieSize = previewMode ? (isLarge ? 420 : 360) : isLarge ? 360 : 300;

  return (
    <Animated.View style={{ alignItems: 'center', justifyContent: 'center', opacity: fade }}>
      {showAura && (
        <Animated.View
          style={{
            width: haloSize,
            height: haloSize,
            borderRadius: 999,
            backgroundColor: colors.lavender,
            opacity: breathOpacity,
            position: 'absolute',
            transform: [{ scale: breathScale }],
          }}
        />
      )}
      {showAura && (
        <Animated.View
          style={{
            width: innerGlowSize,
            height: innerGlowSize,
            borderRadius: 999,
            backgroundColor: colors.softPink,
            opacity: breathOpacity.interpolate({ inputRange: [0.1, 0.3], outputRange: [0.08, 0.14] }),
            position: 'absolute',
            transform: [{ scale: breathScale.interpolate({ inputRange: [0.9, 1.2], outputRange: [0.95, 1.06] }) }],
          }}
        />
      )}
      <LottieView
        ref={lottieRef}
        source={animationData}
        autoPlay={isPlaying}
        loop
        style={{ width: lottieSize, height: lottieSize }}
        speed={1}
      />
    </Animated.View>
  );
}