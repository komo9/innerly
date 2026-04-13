// ─────────────────────────────────────────────────────
// Calendar Screen
// Shows all past journal entries as a vertical timeline
// of mood-based plant icons with dates.
// ─────────────────────────────────────────────────────

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  Alert,
  StyleSheet,
  Platform,
  Animated as RNAnimated,
  Easing as RNEasing,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, Home, BarChart2, Wind, Calendar as CalendarIcon, Leaf } from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';
import { moods } from '../constants/moods';
import { colors, spacing, typography, radius, shadows } from '../constants/tokens';
import { getEntries } from '../utils/storage';

const CIRCLE_RADIUS = 110;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;
const HALF_CIRCUMFERENCE = Math.PI * CIRCLE_RADIUS;
const RNAnimatedCircle = RNAnimated.createAnimatedComponent(Circle);

const generateMonthlyCalendar = (baseDate) => {
  const year = baseDate.getFullYear();
  const month = baseDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const startingDayOfWeek = firstDay.getDay(); 
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days = [];
  for (let i = 0; i < startingDayOfWeek; i++) {
    days.push(`pad-start-${i}`);
  }
  for (let i = 1; i <= daysInMonth; i++) {
    const dStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
    days.push(dStr);
  }
  const remaining = days.length % 7;
  if (remaining !== 0) {
    for (let i = 0; i < 7 - remaining; i++) {
      days.push(`pad-end-${i}`);
    }
  }
  return days;
};

export default function CalendarScreen() {
  const router = useRouter();
  const [rawEntries, setRawEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [filterMood, setFilterMood] = useState(null);
  const [displayCount, setDisplayCount] = useState(0);

  const calendarDays = useMemo(() => generateMonthlyCalendar(currentDate), [currentDate]);

  const handlePrevMonth = () => setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  const handleNextMonth = () => setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  const monthLabel = currentDate.toLocaleString('en', { month: 'short', year: 'numeric' });

  const today = new Date();
  const isCurrentMonth = currentDate.getMonth() === today.getMonth() && currentDate.getFullYear() === today.getFullYear();

  useFocusEffect(
    useCallback(() => {
      const loadEntries = async () => {
        setLoading(true);
        const data = await getEntries();
        setRawEntries(data);
        setLoading(false);
      };
      loadEntries();
    }, [])
  );

  // Filter to just the currently viewed month
  const currentMonthEntries = useMemo(() => {
    return rawEntries.filter(e => {
      const d = new Date(e.date);
      return d.getMonth() === currentDate.getMonth() && d.getFullYear() === currentDate.getFullYear();
    });
  }, [rawEntries, currentDate]);

  // Compute statistics for the Insight Card
  const moodStats = useMemo(() => {
    const counts = {};
    currentMonthEntries.forEach(e => {
      counts[e.mood] = (counts[e.mood] || 0) + 1;
    });
    return Object.keys(counts).map(id => ({
      id,
      count: counts[id],
      def: moods[id] || { label: 'unknown', color: colors.cream, icon: Home }
    })).sort((a, b) => b.count - a.count);
  }, [currentMonthEntries]);

  // Prepare map specifically for rendering the calendar grid dots
  const calendarEntriesMap = useMemo(() => {
    const map = {};
    rawEntries.forEach(e => {
      if (filterMood && e.mood !== filterMood) return; // Hide dot if it doesn't match filter
      const d = new Date(e.date).toISOString().split('T')[0];
      // Always keep the newest logged entry for that day by comparing creation timestamps
      if (!map[d] || parseInt(e.id, 10) > parseInt(map[d].id, 10)) {
        map[d] = e;
      }
    });
    return map;
  }, [rawEntries, filterMood]);

  const totalEntries = currentMonthEntries.length;

  // Compute layout segments for the circular chart
  const chartSegments = useMemo(() => {
    let currentOffset = 0;
    return moodStats.map(item => {
      const percentage = item.count / totalEntries;
      let dashLength = percentage * HALF_CIRCUMFERENCE;
      let rotation = 180 + (currentOffset * 180);
      
      // Add small, perfect visual gaps between segments if multiple moods exist
      if (moodStats.length > 1) {
        dashLength = Math.max(1, dashLength - 10); 
        rotation += (5 / HALF_CIRCUMFERENCE) * 180; 
      }

      const segment = { ...item, dashLength, rotation };
      currentOffset += percentage;
      return segment;
    });
  }, [moodStats, totalEntries]);

  // --- Animations & Counting ---
  const chartOpacity = useRef(new RNAnimated.Value(0)).current;
  const listOpacity = useRef(new RNAnimated.Value(0)).current;
  const maskOffset = useRef(new RNAnimated.Value(0)).current;

  useEffect(() => {
    if (totalEntries === 0) {
      setDisplayCount(0);
      return;
    }

    // Animate the line and list
    chartOpacity.setValue(0);
    listOpacity.setValue(0);
    maskOffset.setValue(0);

    RNAnimated.sequence([
      RNAnimated.parallel([
        RNAnimated.timing(chartOpacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        RNAnimated.timing(maskOffset, {
          toValue: -HALF_CIRCUMFERENCE,
          duration: 800,
          easing: RNEasing.out(RNEasing.cubic),
          useNativeDriver: false,
        })
      ]),
      RNAnimated.delay(150),
      RNAnimated.timing(listOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      })
    ]).start();

    // Animate the number counter
    let start = 0;
    const stepTime = Math.max(16, Math.floor(800 / totalEntries));
    const timer = setInterval(() => {
      start += 1;
      setDisplayCount(start);
      if (start >= totalEntries) clearInterval(timer);
    }, stepTime);
    
    return () => clearInterval(timer);
  }, [totalEntries, currentDate]); // Retrigger when switching months

  const handleCellPress = (dateStr) => {
    router.push({ pathname: '/overview', params: { date: dateStr } });
  };

  const renderCell = ({ item: dateStr, index }) => {
    if (dateStr.startsWith('pad-')) return <View style={styles.gridCell} key={dateStr} />;
    const entry = calendarEntriesMap[dateStr];
    const [y, m, d] = dateStr.split('-');
    const dayDisplay = parseInt(d, 10);

    let Content = <View style={styles.emptyDot} />;
    if (entry && moods[entry.mood]) {
      const moodDef = moods[entry.mood];
      const MoodIcon = moodDef.icon;
      Content = (
        <View style={[styles.moodCircle, { backgroundColor: moodDef.color }]}>
          <MoodIcon size={22} color={moodDef.iconColor || colors.deepPlum} strokeWidth={2} />
        </View>
      );
    }
    return (
      <TouchableOpacity key={dateStr} style={styles.gridCell} activeOpacity={0.7} onPress={() => handleCellPress(dateStr)}>
        <View style={styles.gridCellInner}>{Content}</View>
        <Text style={styles.gridCellDate}>{dayDisplay}</Text>
      </TouchableOpacity>
    );
  };

  const renderInsightCard = () => {
    return (
      <View style={styles.insightCard}>
        {totalEntries === 0 ? (
          <View style={styles.emptyInsight}>
            <Leaf size={40} color={colors.warmPurple} strokeWidth={1.5} style={{ marginBottom: spacing.md }} />
            <Text style={styles.emptyTitle}>Nothing here yet</Text>
            <Text style={styles.emptySubtext}>Start checking in to see your patterns</Text>
            <Text style={styles.emptyHint}>It takes less than 10 seconds</Text>
          </View>
        ) : (
          <>
            <Text style={styles.insightTitle}>Your mood patterns</Text>
            <Text style={styles.insightSubtext}>This month</Text>

            <View style={styles.chartContainer}>
              <RNAnimated.View style={{ opacity: chartOpacity }}>
                <Svg width={260} height={142} viewBox="0 0 260 142">
                  {chartSegments.map((seg) => {
                    const isActive = !filterMood || filterMood === seg.id;
                    return (
                      <Circle
                        key={seg.id}
                        cx={130}
                        cy={130}
                        r={CIRCLE_RADIUS}
                        stroke={seg.def.color}
                        strokeWidth={22}
                        strokeLinecap="round"
                        strokeDasharray={`${seg.dashLength} ${CIRCLE_CIRCUMFERENCE}`}
                        fill="transparent"
                        transform={`rotate(${seg.rotation}, 130, 130)`}
                        opacity={isActive ? 1 : 0.2}
                      />
                    );
                  })}
                  {/* Animated mask to simulate a Lottie stroke draw left-to-right */}
                  <RNAnimatedCircle
                    cx={130}
                    cy={130}
                    r={CIRCLE_RADIUS}
                    stroke={colors.white}
                    strokeWidth={24}
                    strokeLinecap="butt"
                    strokeDasharray={`${HALF_CIRCUMFERENCE} ${CIRCLE_CIRCUMFERENCE}`}
                    strokeDashoffset={maskOffset}
                    transform={`rotate(180, 130, 130)`}
                    fill="transparent"
                  />
                </Svg>
              </RNAnimated.View>
              
              <View style={styles.chartCenter}>
                <Text style={styles.insightNumber}>{displayCount}</Text>
                <Text style={styles.insightLabel}>Entries</Text>
              </View>
            </View>

            <View style={styles.insightDivider} />

            <RNAnimated.View style={[styles.moodGrid, { opacity: listOpacity }]}>
              {moodStats.map(item => {
                const Icon = item.def.icon;
                const isActive = !filterMood || filterMood === item.id;
                return (
                  <TouchableOpacity 
                    key={item.id} 
                    style={[styles.moodStatItem, { opacity: isActive ? 1 : 0.4 }]}
                    onPress={() => setFilterMood(isActive ? null : item.id)}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.moodStatIconBg, { backgroundColor: item.def.color }]}>
                      <Icon size={22} color={item.def.iconColor || colors.deepPlum} strokeWidth={2} />
                      <View style={styles.moodStatBadge}>
                        <Text style={styles.moodStatBadgeText}>{item.count}</Text>
                      </View>
                    </View>
                    <Text style={styles.moodStatLabel}>{item.def.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </RNAnimated.View>
          </>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handlePrevMonth} style={styles.monthButton} activeOpacity={0.7}>
          <ChevronLeft size={24} color={colors.deepPlum} />
        </TouchableOpacity>
        <View style={styles.yearBadge}>
          <Text style={styles.yearText}>{monthLabel}</Text>
        </View>
        <TouchableOpacity onPress={handleNextMonth} style={[styles.monthButton, isCurrentMonth && { opacity: 0.3 }]} disabled={isCurrentMonth} activeOpacity={0.7}>
          <ChevronRight size={24} color={colors.deepPlum} />
        </TouchableOpacity>
      </View>

      <View style={styles.weekdaysRow}>
         {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
           <Text key={day} style={styles.weekdayText}>{day}</Text>
         ))}
      </View>

      <FlatList
        data={calendarDays}
        keyExtractor={(item, index) => item ? item.toString() : `pad-${index}`}
        renderItem={renderCell}
        numColumns={7}
        contentContainerStyle={styles.gridContent}
        ListFooterComponent={renderInsightCard}
        showsVerticalScrollIndicator={false}
      />

      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/overview')} activeOpacity={0.7}>
          <Home size={24} color={colors.warmPurple} strokeWidth={2} />
          <Text style={styles.navText}>Entries</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/affirmations')} activeOpacity={0.7}>
          <Wind size={24} color={colors.warmPurple} strokeWidth={2} />
          <Text style={styles.navText}>Breathe</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/stats')} activeOpacity={0.7}>
          <BarChart2 size={24} color={colors.warmPurple} strokeWidth={2} />
          <Text style={styles.navText}>Analyze</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} activeOpacity={1}>
          <CalendarIcon size={24} color={colors.deepPlum} strokeWidth={2} />
          <Text style={[styles.navText, { color: colors.deepPlum }]}>Calendar</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.cream },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.lg, gap: spacing.lg },
  monthButton: { padding: spacing.sm },
  yearBadge: { backgroundColor: colors.deepPlum, paddingHorizontal: 16, paddingVertical: spacing.sm, borderRadius: radius.full, ...shadows.soft },
  yearText: { fontFamily: typography.family.mono, fontSize: typography.size.base, fontWeight: typography.weight.bold, color: colors.white },
  weekdaysRow: { flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: 16, marginBottom: spacing.xs },
  weekdayText: { flex: 1, textAlign: 'center', fontFamily: typography.family.mono, fontSize: 13, color: colors.deepPlum, opacity: 0.35 },
  gridContent: { paddingHorizontal: 16, paddingTop: spacing.lg, paddingBottom: 140, gap: spacing.sm },
  gridCell: { flex: 1, aspectRatio: 0.8, margin: 2, justifyContent: 'center', alignItems: 'center' },
  gridCellInner: { height: 38, justifyContent: 'center', alignItems: 'center', marginBottom: 4 },
  moodCircle: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  emptyDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.warmPurple, opacity: 0.4 },
  gridCellDate: { fontFamily: typography.family.mono, fontSize: 13, color: colors.deepPlum, opacity: 0.45 },
  
  // --- Insight Card ---
  insightCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: 16,
    marginTop: spacing.xl,
    ...shadows.soft,
  },
  insightTitle: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.lg,
    color: colors.deepPlum,
    fontWeight: typography.weight.bold,
    textAlign: 'center',
    marginBottom: 2,
  },
  insightSubtext: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.sm,
    color: colors.warmPurple,
    textAlign: 'center',
    marginTop: 2,
    opacity: 0.8,
  },
  chartContainer: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: spacing.sm,
    height: 142,
    position: 'relative',
    marginBottom: -12, // Pull divider up to overlap and touch the arc
    zIndex: 0, // Keep arc underneath the divider
  },
  chartCenter: {
    position: 'absolute',
    bottom: 22,
    alignItems: 'center',
    zIndex: 11,
  },
  insightNumber: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.xxxl,
    color: colors.deepPlum,
    fontWeight: typography.weight.bold,
    lineHeight: 48,
    marginBottom: -4,
  },
  insightLabel: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.sm,
    color: colors.warmPurple,
  },
  insightDivider: {
    height: 1,
    backgroundColor: colors.lavender,
    width: '100%',
    marginTop: 0, // Remove gap entirely
    marginBottom: spacing.lg,
    opacity: 0.8,
    zIndex: 10, // Ensure divider is on top of the arc
  },
  moodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.xl,
  },
  moodStatItem: {
    alignItems: 'center',
    width: 60,
  },
  moodStatIconBg: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  moodStatBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: colors.white,
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadows.soft,
  },
  moodStatBadgeText: {
    fontFamily: typography.family.mono,
    fontSize: 10,
    color: colors.deepPlum,
    fontWeight: typography.weight.bold,
  },
  moodStatLabel: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.xs,
    color: colors.deepPlum,
    textAlign: 'center',
    textTransform: 'capitalize',
  },
  emptyInsight: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyTitle: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.lg,
    color: colors.deepPlum,
    fontWeight: typography.weight.bold,
    marginBottom: spacing.xs,
  },
  emptySubtext: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.sm,
    color: colors.warmPurple,
    opacity: 0.8,
    textAlign: 'center',
  },
  emptyHint: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.xs,
    color: colors.warmPurple,
    opacity: 0.5,
    textAlign: 'center',
    marginTop: spacing.md,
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
  navItem: { alignItems: 'center', gap: 4 },
  navText: { fontFamily: typography.family.mono, fontSize: 10, color: colors.warmPurple, textTransform: 'capitalize' }
});