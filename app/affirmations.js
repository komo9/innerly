// ─────────────────────────────────────────────────────
// Affirmations Screen
// Provides gentle breathing exercises and comfort tools
// tailored slightly based on recent mood entries.
// ─────────────────────────────────────────────────────

import { useState, useCallback, useMemo } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Platform, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Home, BarChart2, Calendar as CalendarIcon, Wind } from 'lucide-react-native';
import { colors, spacing, typography, radius, shadows } from '../constants/tokens';
import { getEntries } from '../utils/storage';
import BreathingAnimation from '../components/BreathingAnimation';

const { width } = Dimensions.get('window');
const CARD_MARGIN = 16;
const CARD_GUTTER = 12;
const CARD_WIDTH = (width - (CARD_MARGIN * 2) - CARD_GUTTER) / 2;

const BREATHING_OPTIONS = [
  { id: 'box', title: 'Box Breathing', moodTarget: 'stressed', previewType: 'box' },
  { id: '4-7-8', title: '4-7-8 Breathing', moodTarget: 'stressed', previewType: '4-7-8' },
  { id: 'calm', title: 'Calm Breathing', moodTarget: 'sad', previewType: 'coherent' },
  { id: 'reset', title: 'Physiological Sigh', moodTarget: 'neutral', previewType: 'sigh' },
];

export default function AffirmationsScreen() {
  const router = useRouter();
  const [latestMood, setLatestMood] = useState(null);

  useFocusEffect(
    useCallback(() => {
      const loadData = async () => {
        const entries = await getEntries();
        if (entries.length > 0) {
          setLatestMood(entries[0].mood);
        } else {
          setLatestMood(null);
        }
      };
      loadData();
    }, [])
  );

  const sortedBreathingOptions = useMemo(() => {
    if (!latestMood) return BREATHING_OPTIONS;

    const isStressed = ['stressed', 'anxious', 'tense', 'pressured', 'overworked'].includes(latestMood);
    const isSad = ['sad', 'awful', 'hurt', 'lonely', 'disappointed', 'overwhelmed'].includes(latestMood);

    if (isStressed) {
      return [...BREATHING_OPTIONS].sort((a, b) => (a.moodTarget === 'stressed' ? -1 : b.moodTarget === 'stressed' ? 1 : 0));
    }
    if (isSad) {
      return [...BREATHING_OPTIONS].sort((a, b) => (a.moodTarget === 'sad' ? -1 : b.moodTarget === 'sad' ? 1 : 0));
    }
    return BREATHING_OPTIONS;
  }, [latestMood]);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* 1. Breathing Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Take a moment</Text>
          <Text style={styles.sectionSubtext}>simple breathing to reset your mind</Text>
          <View style={styles.grid}>
            {sortedBreathingOptions.map(item => (
              <TouchableOpacity 
                key={item.id} 
                style={styles.breathingCard} 
                activeOpacity={0.8}
                onPress={() => router.push({ pathname: '/[type]', params: { type: item.id } })}
              >
                <View style={styles.previewWrap}>
                  <View style={styles.previewInner}>
                    <BreathingAnimation
                      type={item.previewType}
                      isPlaying
                      previewMode
                      phase="in"
                      size="default"
                      showAura={false}
                    />
                  </View>
                </View>
                <Text style={styles.breathingCardTitle}>{item.title}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

      </ScrollView>

      {/* Bottom Nav */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/overview')} activeOpacity={0.7}>
          <Home size={24} color={colors.warmPurple} strokeWidth={2} />
          <Text style={styles.navText}>Entries</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} activeOpacity={1}>
          <Wind size={24} color={colors.deepPlum} strokeWidth={2} />
          <Text style={[styles.navText, { color: colors.deepPlum }]}>Breathe</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/stats')} activeOpacity={0.7}>
          <BarChart2 size={24} color={colors.warmPurple} strokeWidth={2} />
          <Text style={styles.navText}>Analyze</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/calendar')} activeOpacity={0.7}>
          <CalendarIcon size={24} color={colors.warmPurple} strokeWidth={2} />
          <Text style={styles.navText}>Calendar</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  scrollContent: { paddingHorizontal: CARD_MARGIN, paddingTop: spacing.lg, paddingBottom: 120 },
  section: { marginBottom: spacing.xl },
  sectionTitle: { fontFamily: typography.family.mono, fontSize: typography.size.xl, color: colors.deepPlum, fontWeight: typography.weight.bold, textAlign: 'center', marginBottom: 4 },
  sectionSubtext: { fontFamily: typography.family.mono, fontSize: typography.size.base, color: colors.warmPurple, textAlign: 'center', marginBottom: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  breathingCard: {
    width: CARD_WIDTH,
    height: CARD_WIDTH * 1.1,
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    marginBottom: CARD_GUTTER,
    ...shadows.soft,
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    overflow: 'hidden',
  },
  previewWrap: {
    width: '100%',
    height: CARD_WIDTH * 0.62,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  previewInner: {
    transform: [{ scale: 0.72 }],
    marginTop: -34,
  },
  breathingCardTitle: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.base,
    color: colors.deepPlum,
    fontWeight: typography.weight.bold,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: colors.white,
    paddingVertical: spacing.md,
    paddingBottom: Platform.OS === 'ios' ? spacing.xl : spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.cream,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  navItem: { alignItems: 'center', gap: 4, flex: 1 },
  navText: { fontFamily: typography.family.mono, fontSize: 10, color: colors.warmPurple, textTransform: 'capitalize' },
});