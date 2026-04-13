// ─────────────────────────────────────────────────────
// Overview Screen (Home / Entries Feed)
// Displays a chronological feed of past entries grouped
// by day, featuring a dynamic quote based on the user's
// most recent mood, and a bottom navigation layout.
// ─────────────────────────────────────────────────────

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Platform,
  Alert,
  ImageBackground,
  Animated,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus, ChevronLeft, ChevronRight, Home, BarChart2, Wind, Calendar as CalendarIcon } from 'lucide-react-native';
import { moods } from '../constants/moods';
import { colors, spacing, typography, radius, shadows } from '../constants/tokens';
import { getEntries, deleteEntry } from '../utils/storage';

// ─── Inline Mood Selection Component ─────────────────
const InlineMoodItem = ({ mood, isSelected, isAnySelected, onPress }) => {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(scale, {
        toValue: isSelected ? 1.08 : 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: isAnySelected ? (isSelected ? 1 : 0.4) : 1,
        duration: 300,
        useNativeDriver: true,
      })
    ]).start();
  }, [isSelected, isAnySelected]);

  const Icon = mood.icon;

  return (
    <TouchableOpacity onPress={() => onPress(mood.id)} activeOpacity={1}>
      <Animated.View style={{ transform: [{ scale }], opacity, alignItems: 'center', width: 68 }}>
        <View style={[styles.inlineMoodIconBg, { backgroundColor: mood.color }]}>
          <Icon size={28} color={colors.deepPlum} strokeWidth={1.5} />
        </View>
        <Text style={styles.inlineMoodLabel} numberOfLines={1} adjustsFontSizeToFit>{mood.label}</Text>
      </Animated.View>
    </TouchableOpacity>
  );
};

export default function Overview() {
  const router = useRouter();
  const { date: targetDateStr } = useLocalSearchParams();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(() => targetDateStr ? new Date(targetDateStr) : new Date());

  const [selectedInlineMood, setSelectedInlineMood] = useState(null);

  useEffect(() => {
    if (targetDateStr) {
      setCurrentDate(new Date(targetDateStr));
    }
  }, [targetDateStr]);

  useFocusEffect(
    useCallback(() => {
      const loadEntries = async () => {
        setLoading(true);
        const data = await getEntries();
        setEntries(data);
        setLoading(false);
      };
      loadEntries();
    }, [])
  );

  const handlePrevDay = () => setCurrentDate(prev => {
    const d = new Date(prev);
    d.setDate(d.getDate() - 1);
    return d;
  });
  
  const handleNextDay = () => setCurrentDate(prev => {
    const d = new Date(prev);
    d.setDate(d.getDate() + 1);
    return d;
  });
  
  const isToday = new Date().toDateString() === currentDate.toDateString();
  const dateLabel = isToday 
    ? `Today, ${currentDate.getDate()} ${currentDate.toLocaleString('en', { month: 'short' })}`
    : currentDate.toLocaleString('en', { day: 'numeric', month: 'long', year: 'numeric' });

  // Filter by currently selected day
  const currentDayEntries = useMemo(() => {
    return entries.filter(e => {
      const d = new Date(e.date);
      return d.getDate() === currentDate.getDate() && 
             d.getMonth() === currentDate.getMonth() && 
             d.getFullYear() === currentDate.getFullYear();
    });
  }, [entries, currentDate]);

  // Dynamic Greeting Logic
  const currentHour = new Date().getHours();
  let greeting = 'Good evening';
  let promptText = 'How are you feeling right now?';
  if (currentHour >= 5 && currentHour < 12) {
    greeting = 'Good morning';
    promptText = 'How are you feeling today?';
  } else if (currentHour >= 12 && currentHour < 17) {
    greeting = 'Good afternoon';
    promptText = 'How are you feeling so far?';
  }

  // Dynamic Quote Logic Based on Most Recent Mood of the Selected Day
  const recentMood = currentDayEntries.length > 0 ? currentDayEntries[0].mood : null;
  let quote = greeting;
  
  if (recentMood) {
    if (['sad', 'awful', 'hurt', 'lonely', 'disappointed', 'overwhelmed'].includes(recentMood)) {
      quote = "This moment is heavy, but it will pass";
    } else if (['stressed', 'anxious', 'tense', 'pressured', 'overworked'].includes(recentMood)) {
      quote = "Take it one step at a time";
    } else if (['happy', 'excited', 'proud', 'grateful', 'content'].includes(recentMood)) {
      quote = "Hold onto this feeling";
    } else if (['calm', 'relaxed', 'present', 'balanced', 'at_peace'].includes(recentMood)) {
      quote = "Stay in this moment";
    }
  }

  // Session-based theme adaptation logic
  const activeMoodKey = selectedInlineMood || recentMood;
  const activeMoodColor = activeMoodKey ? moods[activeMoodKey].color : null;

  const handleInlineMoodSelect = (moodId) => {
    if (selectedInlineMood) return; // Prevent rapid double taps
    setSelectedInlineMood(moodId);

    // Auto transition to journaling step 2
    setTimeout(() => {
      router.push({ pathname: '/journaling', params: { date: currentDate.toISOString(), initialMood: moodId, newEntry: 'true' } });
      setTimeout(() => {
        setSelectedInlineMood(null);
      }, 500); // Clean up state after navigation animation completes
    }, 600);
  };

  const confirmDelete = (id) => {
    Alert.alert(
      'Delete memory?',
      'This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteEntry(id);
            const data = await getEntries();
            setEntries(data);
          }
        }
      ]
    );
  };

  const handleEntryOptions = (entry) => {
    Alert.alert(
      'Entry options',
      'What would you like to do?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Edit', onPress: () => router.push({ pathname: '/journaling', params: { date: entry.date, entryId: entry.id } }) },
        { text: 'Delete', style: 'destructive', onPress: () => confirmDelete(entry.id) }
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Gentle session-based full screen tint */}
      {activeMoodColor && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: activeMoodColor, opacity: 0.06, zIndex: -1 }]} />
      )}

      <View style={styles.header}>
        <TouchableOpacity onPress={handlePrevDay} style={styles.monthButton} activeOpacity={0.7}>
          <ChevronLeft size={24} color={colors.deepPlum} />
        </TouchableOpacity>
        <Text style={styles.dateText}>{dateLabel}</Text>
        <TouchableOpacity onPress={handleNextDay} style={[styles.monthButton, isToday && { opacity: 0.3 }]} disabled={isToday} activeOpacity={0.7}>
          <ChevronRight size={24} color={colors.deepPlum} />
        </TouchableOpacity>
      </View>

      <ImageBackground
        source={{ uri: 'https://images.unsplash.com/photo-1557672172-298e090bd0f1?q=80&w=800&auto=format&fit=crop' }}
        style={styles.quoteCard}
        imageStyle={styles.quoteImage}
      >
        <View style={[StyleSheet.absoluteFill, { backgroundColor: activeMoodColor || colors.white, opacity: activeMoodColor ? 0.6 : 0.3, borderRadius: radius.lg }]} />
        <View style={[styles.quoteOverlay, { backgroundColor: 'transparent' }]}>
          <Text style={styles.quoteText}>{quote}</Text>
        </View>
      </ImageBackground>

      <FlatList
        data={currentDayEntries}
        keyExtractor={(item, index) => item?.id ? item.id.toString() : `entry-${index}`}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        renderItem={({ item: entry }) => {
          const moodDef = moods[entry.mood] || { label: 'unknown', icon: Home, color: colors.cream };
          const Icon = moodDef.icon;
          const timeStr = new Date(entry.date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).toLowerCase();

          return (
            <TouchableOpacity style={styles.entryCard} activeOpacity={0.7} onPress={() => handleEntryOptions(entry)}>
              <View style={styles.entryHeader}>
                <View style={styles.entryLeft}>
                  <View style={[styles.moodIconBg, { backgroundColor: moodDef.color }]}>
                    <Icon size={20} color={colors.deepPlum} strokeWidth={2} />
                  </View>
                  <Text style={styles.moodLabel}>{moodDef.label}</Text>
                </View>
                <Text style={styles.timestamp}>{timeStr}</Text>
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          !loading && (
            <View style={styles.emptyState}>
              {isToday ? (
                <>
                  <Text style={styles.emptyTitle}>{promptText}</Text>
                  <View style={styles.inlineMoodGrid}>
                    <View style={styles.inlineMoodRow}>
                          {Object.entries(moods).slice(0, 3).map(([moodId, mood]) => (
                        <InlineMoodItem
                          key={moodId}
                              mood={{ ...mood, id: moodId }}
                              isSelected={selectedInlineMood === moodId}
                          isAnySelected={!!selectedInlineMood}
                              onPress={handleInlineMoodSelect}
                            />
                          ))}
                        </View>
                        <View style={styles.inlineMoodRow}>
                          {Object.entries(moods).slice(3).map(([moodId, mood]) => (
                            <InlineMoodItem
                              key={moodId}
                              mood={{ ...mood, id: moodId }}
                              isSelected={selectedInlineMood === moodId}
                              isAnySelected={!!selectedInlineMood}
                              onPress={handleInlineMoodSelect}
                            />
                          ))}
                        </View>
                  </View>
                </>
                  ) : (
                    <>
                      <Text style={styles.emptyText}>No memories</Text>
                      <Text style={styles.emptyTextSub}>You didn't log anything on this day.</Text>
                    </>
                  )}
            </View>
          )
        }
      />

      {/* Floating Action Button (hidden when inline check-in is active) */}
      {(!isToday || currentDayEntries.length > 0) && (
        <TouchableOpacity style={[styles.fab, activeMoodColor && { backgroundColor: activeMoodColor }]} onPress={() => router.push({ pathname: '/journaling', params: { date: currentDate.toISOString(), newEntry: 'true' } })} activeOpacity={0.8}>
          <Plus size={32} color={colors.deepPlum} strokeWidth={2.5} />
        </TouchableOpacity>
      )}

      {/* Bottom Nav */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem} activeOpacity={1}>
          <Home size={24} color={colors.deepPlum} strokeWidth={2} />
          <Text style={[styles.navText, { color: colors.deepPlum }]}>Entries</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/affirmations')} activeOpacity={0.7}>
          <Wind size={24} color={colors.warmPurple} strokeWidth={2} />
          <Text style={styles.navText}>Breathe</Text>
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
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.lg, gap: spacing.md },
  monthButton: { padding: spacing.sm },
  dateText: { fontFamily: typography.family.mono, fontSize: typography.size.lg, fontWeight: typography.weight.bold, color: colors.deepPlum, minWidth: 160, textAlign: 'center' },
  quoteCard: { marginHorizontal: 16, backgroundColor: colors.lavender, borderRadius: radius.lg, marginBottom: spacing.md, ...shadows.soft },
  quoteImage: { borderRadius: radius.lg, opacity: 0.4 },
  quoteOverlay: { padding: spacing.lg, borderRadius: radius.lg, backgroundColor: 'rgba(255, 251, 247, 0.3)' },
  quoteText: { fontFamily: typography.family.mono, fontSize: typography.size.base, color: colors.deepPlum, textAlign: 'center', fontStyle: 'italic' },
  listContent: { paddingHorizontal: 16, paddingBottom: 100, flexGrow: 1 },
  entryCard: { backgroundColor: colors.white, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm, ...shadows.soft },
  entryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  entryLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  moodIconBg: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  moodLabel: { fontFamily: typography.family.mono, fontSize: typography.size.base, color: colors.deepPlum, fontWeight: typography.weight.bold, textTransform: 'capitalize' },
  timestamp: { fontFamily: typography.family.mono, fontSize: typography.size.sm, color: colors.warmPurple, opacity: 0.7 },
  
  // Empty State & Signature Interaction
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingBottom: spacing.xxl },
  emptyTitle: { fontFamily: typography.family.mono, fontSize: typography.size.lg, color: colors.deepPlum, fontWeight: typography.weight.bold, marginBottom: spacing.lg, textAlign: 'center' },
  emptyText: { fontFamily: typography.family.mono, fontSize: typography.size.base, color: colors.warmPurple, marginBottom: spacing.xs },
  emptyTextSub: { fontFamily: typography.family.mono, fontSize: typography.size.sm, color: colors.warmPurple, opacity: 0.7 },
  inlineMoodGrid: { alignItems: 'center', gap: spacing.md },
  inlineMoodRow: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  inlineMoodIconBg: { width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', marginBottom: 4 },
  inlineMoodLabel: { fontFamily: typography.family.mono, fontSize: typography.size.sm, color: colors.deepPlum, textTransform: 'capitalize', textAlign: 'center' },
  
  fab: { position: 'absolute', bottom: 95, right: 16, width: 64, height: 64, borderRadius: 32, backgroundColor: colors.lavender, justifyContent: 'center', alignItems: 'center', ...shadows.medium, zIndex: 10 },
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
  navItem: { alignItems: 'center', gap: 4 },
  navText: { fontFamily: typography.family.mono, fontSize: 10, color: colors.warmPurple, textTransform: 'capitalize' }
});
