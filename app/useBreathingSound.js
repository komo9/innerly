import { useEffect, useRef, useState } from 'react';
import { Audio } from 'expo-av';

const FALLBACK_AMBIENT_URI =
  'https://cdn.pixabay.com/audio/2022/03/15/audio_c8c8a73467.mp3';
const FALLBACK_AMBIENT_URI_2 =
  'https://cdn.pixabay.com/audio/2022/01/18/audio_d1718ab41e.mp3';
const FALLBACK_AMBIENT_URI_3 =
  'https://cdn.pixabay.com/audio/2021/09/02/audio_4f93c329d6.mp3';

export default function useBreathingSound() {
  const soundRef = useRef(null);
  const loadInProgressRef = useRef(false);
  const [isMuted, setIsMuted] = useState(false);

  const configureAudio = async () => {
    await Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });
  };

  const loadSound = async () => {
    if (loadInProgressRef.current || soundRef.current) return;
    loadInProgressRef.current = true;
    try {
      try {
        await configureAudio();

        let audioSource;
        try {
          audioSource = require('../assets/sounds/ambient.mp3');
        } catch {
          console.warn(
            "Local ambient file missing at assets/sounds/ambient.mp3. Using fallback stream."
          );
          audioSource = { uri: FALLBACK_AMBIENT_URI };
        }

        let created;
        try {
          created = await Audio.Sound.createAsync(
            audioSource,
            { isLooping: true, volume: 0.35, shouldPlay: true }
          );
        } catch {
          try {
            // Fallback #2 if first source is blocked/unavailable.
            created = await Audio.Sound.createAsync(
              { uri: FALLBACK_AMBIENT_URI_2 },
              { isLooping: true, volume: 0.35, shouldPlay: true }
            );
          } catch {
            // Fallback #3 for maximum reliability across networks.
            created = await Audio.Sound.createAsync(
              { uri: FALLBACK_AMBIENT_URI_3 },
              { isLooping: true, volume: 0.35, shouldPlay: true }
            );
          }
        }
        const { sound } = created;
        soundRef.current = sound;
      } catch (error) {
        console.warn("Failed to load ambient audio", error);
      }
    } finally {
      loadInProgressRef.current = false;
    }
  };

  useEffect(() => {
    let isMounted = true;

    async function bootSound() {
      await loadSound();
      if (!isMounted) return;
      try {
        const sound = soundRef.current;
        if (!sound) return;
        const status = await sound.getStatusAsync();
        if (status?.isLoaded && !status.isPlaying) {
          await sound.playAsync();
        }
      } catch {}
    }

    bootSound();

    return () => {
      isMounted = false;
      soundRef.current?.unloadAsync();
      soundRef.current = null;
    };
  }, []);

  const toggleMute = async () => {
    if (!soundRef.current) {
      await loadSound();
      if (!soundRef.current) return;
    }
    const status = await soundRef.current.getStatusAsync();
    await soundRef.current.setIsMutedAsync(!status.isMuted);
    setIsMuted(!status.isMuted);
  };

  const fadeOutAndStop = async (durationMs = 650) => {
    const sound = soundRef.current;
    if (!sound) return;
    try {
      const status = await sound.getStatusAsync();
      if (!status?.isLoaded) return;
      const startVolume = typeof status.volume === 'number' ? status.volume : 1;
      const steps = 8;
      const stepDuration = Math.max(30, Math.floor(durationMs / steps));

      for (let i = 1; i <= steps; i += 1) {
        const nextVolume = Math.max(0, startVolume * (1 - i / steps));
        await sound.setVolumeAsync(nextVolume);
        await new Promise((resolve) => setTimeout(resolve, stepDuration));
      }

      await sound.stopAsync();
      await sound.setVolumeAsync(startVolume);
    } catch (error) {
      console.warn('Failed to fade out ambient audio', error);
    }
  };

  const resumeIfNeeded = async () => {
    if (!soundRef.current) {
      await loadSound();
    }
    const sound = soundRef.current;
    if (!sound) return;
    try {
      await configureAudio();
      const status = await sound.getStatusAsync();
      if (!status?.isLoaded) return;
      if (!status.isPlaying) {
        await sound.setIsLoopingAsync(true);
        await sound.playAsync();
      }
    } catch (error) {
      console.warn('Failed to resume ambient audio', error);
    }
  };

  return { toggleMute, isMuted, fadeOutAndStop, resumeIfNeeded };
}