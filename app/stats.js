// ─────────────────────────────────────────────────────
// Statistics Screen
// Displays weekly consistency, mood distribution, and
// patterns with an emotionally intelligent insight layer.
// ─────────────────────────────────────────────────────

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  Animated as RNAnimated,
  Easing as RNEasing,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Home, BarChart2, Wind, Calendar as CalendarIcon, Check } from 'lucide-react-native';
import Svg, { Circle, Line, Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { moods } from '../constants/moods';
import { colors, spacing, typography, radius, shadows } from '../constants/tokens';
import { getEntries } from '../utils/storage';

const CIRCLE_RADIUS = 110;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;
const HALF_CIRCUMFERENCE = Math.PI * CIRCLE_RADIUS;
const RNAnimatedCircle = RNAnimated.createAnimatedComponent(Circle);
const RNAnimatedPath = RNAnimated.createAnimatedComponent(Path);

// ─── Timeline Chart Component (Weekly Pattern) ───────
const TimelineChartCard = ({ entries, date }) => {
  const progress = useRef(new RNAnimated.Value(0)).current;
  const overlayOpacity = useRef(new RNAnimated.Value(0)).current;

  const Y_MOODS = ['happy', 'calm', 'neutral', 'sad', 'stressed'];
  const X_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  const { activeSegments, ghostPoints, xAxisLabels, validCount } = useMemo(() => {
    const dayOfWeek = date.getDay() || 7; // Convert Sun=0 to 7
    const monday = new Date(date);
    monday.setDate(date.getDate() - dayOfWeek + 1);

    const labels = [];
    let currentSegment = [];
    const segments = [];
    let validDays = 0;

    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const dateStr = d.toISOString().split('T')[0];

      const dayEntries = entries.filter(e => e.date.startsWith(dateStr));
      const baseX = 15 + i * 38.33;
      
      labels.push({ label: X_LABELS[i], x: baseX, hasEntry: dayEntries.length > 0 });

      if (dayEntries.length > 0) {
        validDays++;
        // Chronological order for drawing left-to-right flow
        dayEntries.sort((a, b) => new Date(a.date) - new Date(b.date));
        const n = dayEntries.length;
        
        dayEntries.forEach((entry, j) => {
          const mood = entry.mood;
          const yIndex = Y_MOODS.indexOf(mood);
          const y = (yIndex === -1 ? 2 : yIndex) * 32 + 16;
          
          let x = baseX;
          if (n > 1) {
            const spread = 20; // gentle horizontal spread for multiple intra-day moods
            x = baseX - (spread / 2) + (spread / (n - 1)) * j;
          }
          
          const color = moods[mood]?.color || colors.deepPlum;
          currentSegment.push({ x, y, mood, color, isLatest: j === n - 1 });
        });
      } else {
        if (currentSegment.length > 0) {
          segments.push(currentSegment);
          currentSegment = [];
        }
      }
    }
    if (currentSegment.length > 0) segments.push(currentSegment);
    
    const ghost = [
      { x: 15, y: 80, mood: 'neutral', color: colors.warmPurple, isLatest: true },
      { x: 53.33, y: 48, mood: 'calm', color: colors.warmPurple, isLatest: true },
      { x: 91.66, y: 80, mood: 'neutral', color: colors.warmPurple, isLatest: true },
      { x: 130, y: 112, mood: 'sad', color: colors.warmPurple, isLatest: true },
      { x: 168.33, y: 80, mood: 'neutral', color: colors.warmPurple, isLatest: true },
      { x: 206.66, y: 48, mood: 'happy', color: colors.warmPurple, isLatest: true },
      { x: 245, y: 48, mood: 'happy', color: colors.warmPurple, isLatest: true },
    ];

    return {
      activeSegments: segments,
      ghostPoints: [ghost],
      xAxisLabels: labels,
      validCount: validDays
    };
  }, [entries, date]);

  const isGhost = validCount < 2;

  useEffect(() => {
    progress.setValue(0);
    RNAnimated.timing(progress, {
      toValue: 1,
      duration: 600,
      easing: RNEasing.out(RNEasing.ease),
      useNativeDriver: false,
    }).start();

    if (isGhost) {
      overlayOpacity.setValue(0);
      RNAnimated.timing(overlayOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [validCount, progress, overlayOpacity, isGhost]);

  const renderSegments = isGhost ? ghostPoints : activeSegments;
  const renderPoints = renderSegments.flat();

  // Turn segment coordinates into a smooth Bezier Curve SVG Path
  const generateSmoothPath = (points) => {
    if (points.length < 2) return '';
    let d = `M ${points[0].x},${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const p1 = points[i - 1];
      const p2 = points[i];
      const midX = (p1.x + p2.x) / 2;
      d += ` C ${midX},${p1.y} ${midX},${p2.y} ${p2.x},${p2.y}`;
    }
    return d;
  };

  const pathLength = 300; // Approximated maximum stroke-dasharray

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Your mood timeline</Text>
      <Text style={styles.cardSubtext}>This week</Text>
      
      <View style={styles.timelineContainer}>
        <View style={styles.timelineYAxis}>
          {Y_MOODS.map((m, i) => {
            const Icon = moods[m]?.icon || Home;
            return (
              <View key={m} style={[styles.timelineIconWrap, { top: i * 32 + 16 - 10 }]}>
                <Icon size={20} color={colors.warmPurple} strokeWidth={2} />
              </View>
            );
          })}
        </View>
        
        <View style={styles.timelineChartWrapper}>
          <View style={styles.timelineChart}>
            <Svg width="100%" height={160} viewBox="0 0 260 160">
              <Defs>
                {renderSegments.map((seg, i) => {
                  if (seg.length < 2) return null;
                  const firstX = seg[0].x;
                  const lastX = seg[seg.length - 1].x;
                  return (
                    <LinearGradient key={`grad-${i}`} id={`grad-${i}`} x1={firstX} y1="0" x2={lastX} y2="0" gradientUnits="userSpaceOnUse">
                      {seg.map((p, j) => {
                        const offset = lastX === firstX ? 0 : ((p.x - firstX) / (lastX - firstX)) * 100;
                        return <Stop key={j} offset={`${offset}%`} stopColor={p.color} />
                      })}
                    </LinearGradient>
                  );
                })}
              </Defs>

              {Y_MOODS.map((_, i) => (
                <Line key={`grid-${i}`} x1="0" y1={i * 32 + 16} x2="260" y2={i * 32 + 16} stroke={colors.lavender} strokeWidth="1" strokeDasharray="4 4" opacity={0.4} />
              ))}
              
              {renderSegments.map((seg, i) => {
                if (seg.length < 2) return null;
                return (
                  <RNAnimatedPath
                    key={`path-${i}`}
                    d={generateSmoothPath(seg)}
                    stroke={isGhost ? colors.warmPurple : `url(#grad-${i})`}
                    strokeWidth="3"
                    fill="none"
                    opacity={isGhost ? 0.4 : 0.8}
                    strokeLinecap="round"
                    strokeDasharray={pathLength}
                    strokeDashoffset={progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [pathLength, 0]
                    })}
                  />
                );
              })}
              
              {!isGhost && xAxisLabels.map((l, i) => {
                if (!l.hasEntry) {
                  return <Circle key={`ph-${i}`} cx={l.x} cy={144} r="1.5" fill={colors.lavender} opacity={0.3} />;
                }
                return null;
              })}

              {renderPoints.map((p, i) => {
                if (!p.isLatest) return null; // Avoid clutter, only show node marker at the end of intra-day flows
                return (
                  <RNAnimatedCircle
                    key={`node-${i}`}
                    cx={p.x}
                    cy={p.y}
                    r={progress.interpolate({ inputRange: [0, 1], outputRange: [3, 5] })}
                    fill={p.color}
                    stroke={colors.white}
                    strokeWidth="1.5"
                    opacity={progress}
                  />
                );
              })}
            </Svg>
          </View>
          
          <View style={styles.timelineXAxis}>
            {xAxisLabels.map((l, i) => (
              <Text key={`label-${i}`} style={styles.timelineXLabel}>{l.label}</Text>
            ))}
          </View>
        </View>
      </View>

      {/* Ghost Overlay Layer */}
      {isGhost && (
        <RNAnimated.View 
          style={[styles.ghostOverlay, { opacity: overlayOpacity }]}
          pointerEvents="auto"
        >
          <Text style={styles.ghostOverlayTitle}>We need more moments to show your mood</Text>
          <Text style={styles.ghostOverlaySubtext}>Check back soon 👋</Text>
        </RNAnimated.View>
      )}
    </View>
  );
};

// ─── Summary Arc Chart Component (Patterns) ──────────
const StatChartCard = ({ title, subtext, total, stats, emptyTitle, emptySubtext }) => {
  const chartOpacity = useRef(new RNAnimated.Value(0)).current;
  const listOpacity = useRef(new RNAnimated.Value(0)).current;
  const maskOffset = useRef(new RNAnimated.Value(0)).current;
  const [displayCount, setDisplayCount] = useState(0);

  useEffect(() => {
    if (total === 0) {
      setDisplayCount(0);
      return;
    }

    chartOpacity.setValue(0);
    listOpacity.setValue(0);
    maskOffset.setValue(0);

    RNAnimated.sequence([
      RNAnimated.parallel([
        RNAnimated.timing(chartOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
        RNAnimated.timing(maskOffset, { toValue: -HALF_CIRCUMFERENCE, duration: 800, easing: RNEasing.out(RNEasing.cubic), useNativeDriver: false })
      ]),
      RNAnimated.delay(150),
      RNAnimated.timing(listOpacity, { toValue: 1, duration: 500, useNativeDriver: true })
    ]).start();

    let start = 0;
    const stepTime = Math.max(16, Math.floor(800 / total));
    const timer = setInterval(() => {
      start += 1;
      setDisplayCount(start);
      if (start >= total) clearInterval(timer);
    }, stepTime);
    
    return () => clearInterval(timer);
  }, [total]);

  const chartSegments = useMemo(() => {
    let currentOffset = 0;
    return stats.map(item => {
      const percentage = item.count / total;
      let dashLength = percentage * HALF_CIRCUMFERENCE;
      let rotation = 180 + (currentOffset * 180);
      
      if (stats.length > 1) {
        dashLength = Math.max(1, dashLength - 10); 
        rotation += (5 / HALF_CIRCUMFERENCE) * 180; 
      }
      const segment = { ...item, dashLength, rotation };
      currentOffset += percentage;
      return segment;
    });
  }, [stats, total]);

  const renderMoods = () => {
    if (total === 0) return null;

    // Show only dominant top 3 moods for patterns summary
    const topStats = stats.slice(0, 3);
    return <View style={styles.moodGridRow}>{topStats.map((item, idx) => renderMoodItem(item, idx))}</View>;
  };

  const renderMoodItem = (item, idx) => {
    const Icon = item.def.icon;
    return (
      <View key={item?.id || `mood-${idx}`} style={styles.moodStatItem}>
        <View style={[styles.moodStatIconBg, { backgroundColor: item.def.color }]}>
          <Icon size={22} color={item.def.iconColor || colors.deepPlum} strokeWidth={2} />
          <View style={styles.moodStatBadge}>
            <Text style={styles.moodStatBadgeText}>{item.count}</Text>
          </View>
        </View>
        <Text style={styles.moodStatLabel}>{item.def.label}</Text>
      </View>
    );
  };

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{total === 0 ? emptyTitle : title}</Text>
      {subtext && total > 0 && <Text style={styles.cardSubtext}>{subtext}</Text>}
      
      <View style={styles.chartContainer}>
        <RNAnimated.View style={{ opacity: total > 0 ? chartOpacity : 0.2 }}>
          <Svg width={260} height={142} viewBox="0 0 260 142">
            {total === 0 ? (
              <Circle cx={130} cy={130} r={CIRCLE_RADIUS} stroke={colors.cream} strokeWidth={22} strokeLinecap="round" strokeDasharray={`${HALF_CIRCUMFERENCE} ${CIRCLE_CIRCUMFERENCE}`} fill="transparent" transform={`rotate(180, 130, 130)`} />
            ) : (
            chartSegments.map((seg, idx) => (
              <Circle key={seg?.id || `seg-${idx}`} cx={130} cy={130} r={CIRCLE_RADIUS} stroke={seg.def.color} strokeWidth={22} strokeLinecap="round" strokeDasharray={`${seg.dashLength} ${CIRCLE_CIRCUMFERENCE}`} fill="transparent" transform={`rotate(${seg.rotation}, 130, 130)`} />
              ))
            )}
            {total > 0 && (
              <RNAnimatedCircle cx={130} cy={130} r={CIRCLE_RADIUS} stroke={colors.white} strokeWidth={24} strokeLinecap="butt" strokeDasharray={`${HALF_CIRCUMFERENCE} ${CIRCLE_CIRCUMFERENCE}`} strokeDashoffset={maskOffset} transform={`rotate(180, 130, 130)`} fill="transparent" />
            )}
          </Svg>
        </RNAnimated.View>
        
        <View style={styles.chartCenter}>
          <Text style={[styles.insightNumber, total === 0 && { color: colors.warmPurple }]}>{total === 0 ? 0 : displayCount}</Text>
          <Text style={styles.insightLabel}>Entries</Text>
        </View>
      </View>

      <View style={styles.insightDivider} />

      {total === 0 ? (
        <Text style={styles.emptySubtext}>{emptySubtext}</Text>
      ) : (
        <RNAnimated.View style={[styles.moodGrid, { opacity: total > 0 ? listOpacity : 1 }]}>
          {renderMoods()}
        </RNAnimated.View>
      )}
    </View>
  );
};

export default function StatsScreen() {
  const router = useRouter();
  const [entries, setEntries] = useState([]);

  useFocusEffect(
    useCallback(() => {
      const loadEntries = async () => {
        const data = await getEntries();
        setEntries(data);
      };
      loadEntries();
    }, [])
  );

  // ─── Entry Animation (Micro Interaction) ────────────
  const dayAnims = useRef([...Array(7)].map(() => new RNAnimated.Value(0))).current;

  useEffect(() => {
    const animations = dayAnims.map((anim) => {
      anim.setValue(0);
      return RNAnimated.spring(anim, {
        toValue: 1,
        friction: 8,
        tension: 50,
        useNativeDriver: true,
      });
    });
    RNAnimated.stagger(60, animations).start();
  }, [entries.length]);

  // ─── Data Calculations ──────────────────────────────
  const now = new Date();
  
  // Month
  const currentMonthEntries = useMemo(() => {
    return entries.filter(e => {
      const d = new Date(e.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
  }, [entries]);
  const totalMonth = currentMonthEntries.length;

  const moodStatsMonth = useMemo(() => {
    const counts = {};
    currentMonthEntries.forEach(e => counts[e.mood] = (counts[e.mood] || 0) + 1);
    return Object.keys(counts).map(id => ({
      id, count: counts[id], def: moods[id] || { label: 'unknown', color: colors.cream, icon: Home }
    })).sort((a, b) => b.count - a.count);
  }, [currentMonthEntries]);

  // Week
  const weeklyConsistency = useMemo(() => {
    const dayOfWeek = now.getDay() || 7; 
    const monday = new Date(now);
    monday.setDate(now.getDate() - dayOfWeek + 1);
    
    const weekDays = [];
    for(let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const dateStr = d.toISOString().split('T')[0];
      const hasEntry = entries.some(e => e.date.startsWith(dateStr));
      const isToday = now.toISOString().split('T')[0] === dateStr;
      weekDays.push({ label: ['M','T','W','T','F','S','S'][i], hasEntry, isToday });
    }
    return weekDays;
  }, [entries]);

  const daysShowedUp = weeklyConsistency.filter(d => d.hasEntry).length;

  // ─── Feedback Copy ──────────────────────────────────
  const feedbackMessages = ["one step at a time", "just showing up matters", "you’re building a rhythm"];
  const bottomFeedback = daysShowedUp > 0 ? feedbackMessages[daysShowedUp % 3] : "just one check-in is enough";

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* 1. Consistency Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{daysShowedUp > 0 ? "You checked in" : "Start with today"}</Text>
          <Text style={styles.cardPrimary}>{daysShowedUp > 0 ? (daysShowedUp === 1 ? "1 day this week" : `${daysShowedUp} days this week`) : "No check-ins yet"}</Text>
          
          <View style={styles.weekRow}>
            <View style={styles.connectorLine} />
            {weeklyConsistency.map((d, i) => {
              const targetOpacity = d.hasEntry || d.isToday ? 1 : 0.4;
              
              return (
              <View key={i} style={styles.dayCol}>
                <View style={styles.circleContainer}>
                  <View style={[styles.dayCircleBackground, d.isToday && { width: 30, height: 30, borderRadius: 15 }]} />
                  <RNAnimated.View style={[
                    styles.dayCircle,
                    d.hasEntry && styles.dayCircleFilled,
                    d.isToday && styles.dayCircleToday,
                    { opacity: dayAnims[i].interpolate({ inputRange: [0, 1], outputRange: [0, targetOpacity] }) },
                    { transform: [{ scale: dayAnims[i].interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }
                  ]}>
                    {d.hasEntry && <Check size={14} color={colors.lavender} strokeWidth={3} />}
                  </RNAnimated.View>
                </View>
                <Text style={[styles.dayLabel, d.isToday && styles.dayLabelToday]}>{d.label}</Text>
              </View>
              );
            })}
          </View>
          
          <Text style={styles.cardSubtextBottom}>{bottomFeedback}</Text>
        </View>

        {/* 2. Mood Distribution */}
        <TimelineChartCard 
          entries={entries}
          date={now}
        />

        {/* 3. Mood Patterns & Insight */}
        <StatChartCard 
          title="Your mood patterns"
          subtext="This month"
          total={totalMonth}
          stats={moodStatsMonth}
          emptyTitle="No patterns yet"
          emptySubtext="Your patterns will appear here"
        />

      </ScrollView>

      {/* Bottom Nav */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/overview')} activeOpacity={0.7}>
          <Home size={24} color={colors.warmPurple} strokeWidth={2} />
          <Text style={styles.navText}>Entries</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => router.replace('/affirmations')} activeOpacity={0.7}>
          <Wind size={24} color={colors.warmPurple} strokeWidth={2} />
          <Text style={styles.navText}>Breathe</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} activeOpacity={1}>
          <BarChart2 size={24} color={colors.deepPlum} strokeWidth={2} />
          <Text style={[styles.navText, { color: colors.deepPlum }]}>Analyze</Text>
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
  scrollContent: { paddingHorizontal: 16, paddingTop: spacing.lg, paddingBottom: 120 },
  
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: 16,
    marginBottom: spacing.xl,
    ...shadows.soft,
  },
  cardTitle: { fontFamily: typography.family.mono, fontSize: typography.size.lg, color: colors.deepPlum, fontWeight: typography.weight.bold, textAlign: 'center', marginBottom: 2 },
  cardSubtext: { fontFamily: typography.family.mono, fontSize: typography.size.sm, color: colors.warmPurple, textAlign: 'center', marginTop: 2, opacity: 0.8 },
  cardPrimary: { fontFamily: typography.family.mono, fontSize: typography.size.base, color: colors.warmPurple, textAlign: 'center', marginTop: 2, marginBottom: spacing.xl },
  cardSubtextBottom: { fontFamily: typography.family.mono, fontSize: typography.size.sm, color: colors.warmPurple, textAlign: 'center', marginTop: spacing.lg, opacity: 0.8 },
  
  weekRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.sm, position: 'relative' },
  connectorLine: { position: 'absolute', top: 15, left: 24, right: 24, height: 1, backgroundColor: colors.lavender, opacity: 0.5 },
  dayCol: { alignItems: 'center', gap: 4 },
  circleContainer: { width: 30, height: 30, justifyContent: 'center', alignItems: 'center' },
  dayCircleBackground: { position: 'absolute', width: 26, height: 26, borderRadius: 13, backgroundColor: colors.white },
  dayCircle: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.lavender, justifyContent: 'center', alignItems: 'center' },
  dayCircleFilled: { backgroundColor: colors.deepPlum, borderColor: colors.deepPlum },
  dayCircleToday: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: colors.warmPurple },
  dayLabel: { fontFamily: typography.family.mono, fontSize: 12, color: colors.warmPurple },
  dayLabelToday: { color: colors.deepPlum, fontWeight: typography.weight.bold },

  timelineContainer: { flexDirection: 'row', marginTop: spacing.xl, height: 180, position: 'relative' },
  timelineYAxis: { width: 36, height: '100%', position: 'relative' },
  timelineIconWrap: { position: 'absolute', left: 0, width: 36, alignItems: 'center', justifyContent: 'center' },
  timelineChartWrapper: { flex: 1, height: '100%' },
  timelineChart: { height: 160 },
  timelineXAxis: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 5, marginTop: spacing.sm },
  timelineXLabel: { fontFamily: typography.family.mono, fontSize: 10, color: colors.warmPurple, opacity: 0.6, width: 20, textAlign: 'center' },
  
  ghostOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(107, 91, 125, 0.65)',
    borderRadius: radius.xl,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    paddingHorizontal: spacing.md,
  },
  ghostOverlayTitle: { fontFamily: typography.family.mono, fontSize: typography.size.base, color: colors.white, fontWeight: typography.weight.bold, marginBottom: spacing.xs, textAlign: 'center' },
  ghostOverlaySubtext: { fontFamily: typography.family.mono, fontSize: typography.size.sm, color: colors.white, opacity: 0.9, textAlign: 'center' },

  chartContainer: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: spacing.sm,
    height: 142,
    position: 'relative',
    marginBottom: -12,
    zIndex: 0,
  },
  chartCenter: {
    position: 'absolute',
    bottom: 22,
    alignItems: 'center',
    zIndex: 11,
  },
  insightNumber: { fontFamily: typography.family.mono, fontSize: typography.size.xxxl, color: colors.deepPlum, fontWeight: typography.weight.bold, lineHeight: 48, marginBottom: -4 },
  insightLabel: { fontFamily: typography.family.mono, fontSize: typography.size.sm, color: colors.warmPurple },
  insightDivider: { height: 1, backgroundColor: colors.lavender, width: '100%', marginTop: 0, marginBottom: spacing.lg, opacity: 0.8, zIndex: 10 },
  
  moodGrid: { width: '100%', alignItems: 'center' },
  moodRowsContainer: { width: '100%', gap: spacing.lg },
  moodGridRow: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xl, width: '100%' },
  
  moodStatItem: { alignItems: 'center', width: 60 },
  moodStatIconBg: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginBottom: spacing.xs },
  moodStatBadge: { position: 'absolute', top: -2, right: -2, backgroundColor: colors.white, width: 20, height: 20, borderRadius: 10, justifyContent: 'center', alignItems: 'center', ...shadows.soft },
  moodStatBadgeText: { fontFamily: typography.family.mono, fontSize: 10, color: colors.deepPlum, fontWeight: typography.weight.bold },
  moodStatLabel: { fontFamily: typography.family.mono, fontSize: typography.size.xs, color: colors.deepPlum, textAlign: 'center', textTransform: 'capitalize' },
  
  emptySubtext: { fontFamily: typography.family.mono, fontSize: typography.size.sm, color: colors.warmPurple, opacity: 0.8, textAlign: 'center' },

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