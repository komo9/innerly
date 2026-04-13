// ─────────────────────────────────────────────────────
// Root Layout
// Headerless stack navigator with smooth transitions.
// Background defaults to cream for consistent feel.
// ─────────────────────────────────────────────────────

import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Audio } from 'expo-av';
import { colors } from '../constants/tokens';

export default function Layout() {
  useEffect(() => {
    Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
    });
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: colors.cream },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="get-started" />
        <Stack.Screen name="overview" />
        <Stack.Screen name="calendar" />
        <Stack.Screen name="stats" />
        <Stack.Screen name="journaling" />
        <Stack.Screen name="affirmations" />
      </Stack>
    </GestureHandlerRootView>
  );
}
