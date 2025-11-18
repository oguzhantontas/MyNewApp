import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Pressable,
  TextInput,
  StyleSheet,
  FlatList,
  Modal,
  Platform,
  Animated,
  Easing,
  Dimensions,
  Alert,
  LayoutAnimation,
  UIManager,
  TouchableWithoutFeedback,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Calendar } from 'react-native-calendars';
import Svg, { Path, Circle } from 'react-native-svg';
import * as Animatable from 'react-native-animatable';
import { LinearGradient } from 'expo-linear-gradient';

// Enable LayoutAnimation on Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// -----------------------------
// Colors & Helpers (UTC-safe)
// -----------------------------
const COLORS = {
  deep: '#3E1C9C',
  deep2: '#5C31D6',
  coral: '#FF6F61',
  pinkDrop: '#FF5AA8',
  pinkSoft: '#FFE3F1',
  bg: '#F5F6FC',
  card: '#FFFFFF',
  muted: '#85889A',
  fertile: '#FFB74D',
  fertileDot: '#E5989B',
  input: '#EFF0F6',
  white: '#FFFFFF',
  danger: '#D64545',
  overlay: 'rgba(8,6,20,0.55)',
};

function getTodayUTCString() {
  const t = new Date();
  const utc = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate());
  return new Date(utc).toISOString().slice(0, 10);
}
function createUTCDate(s) {
  return new Date(`${s}T00:00:00Z`);
}
function formatDate(s) {
  if (!s) return '';
  const [y, m, d] = s.split('-');
  return `${d}/${m}/${y}`;
}
function getDatesInRange(a, b) {
  const out = [];
  const cur = createUTCDate(a);
  const end = createUTCDate(b);
  while (cur <= end) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

function getNextPeriodStartDate(period, cycleLen, today) {
  if (!period || !period.startDate) return null;
  const start = createUTCDate(period.startDate);
  const end = period.endDate ? createUTCDate(period.endDate) : null;
  if (start > today) return start;
  const next = new Date(start);
  next.setUTCDate(next.getUTCDate() + cycleLen);
  if (end && today <= end) {
    return next;
  }
  while (next <= today) {
    next.setUTCDate(next.getUTCDate() + cycleLen);
  }
  return next;
}

const symptomsList = ['Cramps', 'Headache', 'Mood Swings', 'Fatigue', 'Bloating', 'Back Pain'];
const { width: SCREEN_W } = Dimensions.get('window');

// -----------------------------
// Small animated SVG components
// -----------------------------
function WaterDrop({ size = 40 }) {
  const scale = useRef(new Animated.Value(1)).current;
  const float = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(scale, { toValue: 1.08, duration: 900, useNativeDriver: true, easing: Easing.inOut(Easing.quad) }),
          Animated.timing(scale, { toValue: 1.0, duration: 900, useNativeDriver: true, easing: Easing.inOut(Easing.quad) }),
        ]),
        Animated.sequence([
          Animated.timing(float, { toValue: -5, duration: 1200, useNativeDriver: true, easing: Easing.inOut(Easing.quad) }),
          Animated.timing(float, { toValue: 0, duration: 1200, useNativeDriver: true, easing: Easing.inOut(Easing.quad) }),
        ]),
      ]),
    ).start();
  }, [float, scale]);
  return (
    <Animated.View style={{ width: size, height: size, transform: [{ scale }, { translateY: float }] }}>
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Path d="M32 6C32 6 14 26 14 41C14 51.4934 22.5066 60 33 60C43.4934 60 52 51.4934 52 41C52 26 34 6 34 6H32Z" fill={COLORS.pinkDrop} />
        <Path d="M42 18c0-1.657-2.686-4.5-4-5.5-1.569-1.192-4 0-4 0s3.04 1.96 3.5 3.5C38.2 18.5 42 20 42 18z" fill="rgba(255,255,255,0.15)" />
      </Svg>
    </Animated.View>
  );
}

// ... entire file continues identically as currently in your project (HomeScreen, CalendarScreen, LogScreen, SettingsScreen, nav, styles, etc.) ...
function Particle({ left = 0.2, delay = 0, scale = 0.9, duration = 3000 }) {
  const animY = useRef(new Animated.Value(0)).current;
  const animOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.parallel([
          Animated.timing(animY, {
            toValue: -70,
            duration,
            useNativeDriver: true,
            easing: Easing.out(Easing.quad),
          }),
          Animated.sequence([
            Animated.timing(animOpacity, { toValue: 1, duration: 350, useNativeDriver: true }),
            Animated.timing(animOpacity, {
              toValue: 0,
              duration: 600,
              delay: duration - 950,
              useNativeDriver: true,
            }),
          ]),
        ]),
        Animated.timing(animY, { toValue: 0, duration: 1, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [animOpacity, animY, delay, duration]);

  const leftPx = left * SCREEN_W;
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: leftPx,
        bottom: 12,
        transform: [{ translateY: animY }, { scale }],
        opacity: animOpacity,
      }}
    >
      <WaterDrop size={18} />
    </Animated.View>
  );
}

function ParticleField({ count = 10, style }) {
  const particles = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => ({
        id: i,
        left: Math.random(),
        delay: Math.random() * 2000,
        scale: 0.6 + Math.random() * 0.8,
        duration: 2000 + Math.random() * 3000,
      })),
    [count],
  );
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>{particles.map((p) => <Particle key={p.id} {...p} />)}</View>;
}

// -----------------------------
// FAB with ripple and float
// -----------------------------
function AddFAB({ onPress }) {
  const scale = useRef(new Animated.Value(1)).current;
  const ripple = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(scale, {
          toValue: 1.06,
          duration: 1600,
          useNativeDriver: true,
          easing: Easing.inOut(Easing.quad),
        }),
        Animated.timing(scale, {
          toValue: 1.0,
          duration: 1600,
          useNativeDriver: true,
          easing: Easing.inOut(Easing.quad),
        }),
      ]),
    ).start();
  }, [scale]);
  const tap = () => {
    ripple.setValue(0);
    Animated.timing(ripple, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
      easing: Easing.out(Easing.cubic),
    }).start();
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.96, duration: 90, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1.06, duration: 250, useNativeDriver: true }),
    ]).start();
    onPress && onPress();
  };
  const rippleScale = ripple.interpolate({ inputRange: [0, 1], outputRange: [0.2, 3.0] });
  const rippleOpacity = ripple.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.25, 0.12, 0] });
  return (
    <View style={{ alignItems: 'center' }}>
      <Animated.View style={[styles.fab, { transform: [{ scale }] }]}>
        <Pressable onPress={tap} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 28, color: COLORS.white }}>+</Text>
        </Pressable>
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: 62,
          height: 62,
          borderRadius: 31,
          backgroundColor: COLORS.coral,
          transform: [{ scale: rippleScale }],
          opacity: rippleOpacity,
        }}
      />
    </View>
  );
}

// -----------------------------
// Add Period Modal (refined look)
// -----------------------------
function AddPeriodModal({ visible, onClose, onSave }) {
  const [state, setState] = useState({ startDate: '', endDate: '', flow: 'moderate', symptoms: [], notes: '' });
  const [showCalendarFor, setShowCalendarFor] = useState(null);
  const translateY = useRef(new Animated.Value(600)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(translateY, { toValue: 0, useNativeDriver: true, friction: 9, tension: 80 }),
        Animated.timing(overlayOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(translateY, { toValue: 600, duration: 220, useNativeDriver: true }),
        Animated.timing(overlayOpacity, { toValue: 0, duration: 180, useNativeDriver: true }),
      ]).start(() => {
        setState({ startDate: '', endDate: '', flow: 'moderate', symptoms: [], notes: '' });
        setShowCalendarFor(null);
      });
    }
  }, [overlayOpacity, translateY, visible]);

  const save = () => {
    if (!state.startDate) {
      Alert.alert('Please pick a start date');
      return;
    }
    onSave(state);
  };

  const onDayPress = (day) => {
    if (showCalendarFor === 'start') setState((s) => ({ ...s, startDate: day.dateString }));
    else if (showCalendarFor === 'end') setState((s) => ({ ...s, endDate: day.dateString }));
    setShowCalendarFor(null);
  };

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Animated.View style={[styles.modalOverlay, { opacity: overlayOpacity }]}>
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={{ flex: 1 }} />
        </TouchableWithoutFeedback>
        <Animated.View style={[styles.sheet, { transform: [{ translateY }] }]}>
          <LinearGradient colors={['#FFFFFF', '#F8F4FF']} style={styles.sheetGradient}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <View>
                <Text style={{ fontWeight: '800', fontSize: 20 }}>Log period</Text>
                <Text style={{ color: COLORS.muted, marginTop: 4 }}>Capture the details to keep predictions sharp</Text>
              </View>
              <TouchableOpacity onPress={onClose}>
                <View style={styles.closeBtn}>
                  <Text style={{ color: COLORS.deep, fontWeight: '700' }}>×</Text>
                </View>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
              <Animatable.View animation="fadeInUp" delay={60}>
                <Text style={styles.label}>Start date *</Text>
                <Pressable style={styles.dateBtn} onPress={() => setShowCalendarFor('start')}>
                  <View>
                    <Text style={styles.dateLabel}>Start</Text>
                    <Text style={styles.dateValue}>
                      {state.startDate ? formatDate(state.startDate) : 'Select start date'}
                    </Text>
                  </View>
                  <Text style={styles.arrowIcon}>›</Text>
                </Pressable>
              </Animatable.View>

              <Animatable.View animation="fadeInUp" delay={120}>
                <Text style={[styles.label, { marginTop: 14 }]}>End date (optional)</Text>
                <Pressable style={styles.dateBtn} onPress={() => setShowCalendarFor('end')}>
                  <View>
                    <Text style={styles.dateLabel}>End</Text>
                    <Text style={styles.dateValue}>
                      {state.endDate ? formatDate(state.endDate) : 'Select end date'}
                    </Text>
                  </View>
                  <Text style={styles.arrowIcon}>›</Text>
                </Pressable>
              </Animatable.View>

              <Animatable.View animation="fadeInUp" delay={180}>
                <Text style={[styles.label, { marginTop: 18 }]}>Flow intensity</Text>
                <View style={styles.segmentGroup}>
                  {['light', 'moderate', 'heavy'].map((f) => {
                    const sel = state.flow === f;
                    return (
                      <Pressable
                        key={f}
                        onPress={() => setState((s) => ({ ...s, flow: f }))}
                        style={[styles.segmentBtn, sel && styles.segmentBtnActive]}
                      >
                        <Text style={[styles.segmentText, sel && styles.segmentTextActive]}>
                          {f.charAt(0).toUpperCase() + f.slice(1)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </Animatable.View>

              <Animatable.View animation="fadeInUp" delay={240}>
                <Text style={[styles.label, { marginTop: 18 }]}>Symptoms</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>
                  {symptomsList.map((s) => {
                    const sel = state.symptoms.includes(s);
                    return (
                      <TouchableOpacity
                        key={s}
                        onPress={() =>
                          setState((prev) => ({
                            ...prev,
                            symptoms: sel ? prev.symptoms.filter((x) => x !== s) : [...prev.symptoms, s],
                          }))
                        }
                        style={[styles.chipSmall, sel ? styles.chipSmallSel : styles.chipSmallOut]}
                      >
                        <Text style={{ color: sel ? COLORS.pinkDrop : COLORS.muted }}>{s}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </Animatable.View>

              <Animatable.View animation="fadeInUp" delay={300}>
                <Text style={[styles.label, { marginTop: 18 }]}>Notes</Text>
                <TextInput
                  placeholder="Energy levels, cravings, mood..."
                  placeholderTextColor={COLORS.muted}
                  value={state.notes}
                  onChangeText={(t) => setState((s) => ({ ...s, notes: t }))}
                  multiline
                  style={styles.textArea}
                />
              </Animatable.View>

              <TouchableOpacity style={[styles.primaryBtn, { marginTop: 22 }]} onPress={save}>
                <LinearGradient
                  colors={[COLORS.deep, COLORS.deep2]}
                  style={{
                    width: '100%',
                    paddingVertical: 16,
                    borderRadius: 14,
                    alignItems: 'center',
                  }}
                >
                  <Text style={styles.primaryText}>Save period</Text>
                </LinearGradient>
              </TouchableOpacity>
            </ScrollView>
          </LinearGradient>
        </Animated.View>

        <Modal visible={showCalendarFor !== null} transparent animationType="fade" onRequestClose={() => setShowCalendarFor(null)}>
          <View style={styles.inlineCalendarOverlay}>
            <Animatable.View animation="fadeInUp" style={styles.inlineCalendarCard}>
              <View style={styles.inlineCalendarHeader}>
                <Text style={{ fontWeight: '800', fontSize: 16 }}>
                  {showCalendarFor === 'start' ? 'Select start date' : 'Select end date'}
                </Text>
                <TouchableOpacity onPress={() => setShowCalendarFor(null)}>
                  <Text style={{ color: COLORS.coral, fontWeight: '700' }}>Close</Text>
                </TouchableOpacity>
              </View>
              <Calendar
                onDayPress={onDayPress}
                markedDates={{
                  ...(state.startDate ? { [state.startDate]: { selected: true, selectedColor: COLORS.pinkDrop } } : {}),
                  ...(state.endDate ? { [state.endDate]: { selected: true, selectedColor: COLORS.pinkSoft } } : {}),
                }}
                theme={{
                  backgroundColor: COLORS.card,
                  calendarBackground: COLORS.card,
                  selectedDayBackgroundColor: COLORS.pinkDrop,
                  todayTextColor: COLORS.coral,
                  arrowColor: COLORS.deep,
                  monthTextColor: COLORS.deep,
                }}
              />
            </Animatable.View>
          </View>
        </Modal>
      </Animated.View>
    </Modal>
  );
}

// -----------------------------
// Mini UI atoms
// -----------------------------
const SectionHeading = ({ title, subtitle, actionLabel, onPressAction }) => (
  <View style={styles.sectionHeading}>
    <View>
      <Text style={styles.sectionTitle}>{title}</Text>
      {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
    </View>
    {actionLabel ? (
      <TouchableOpacity onPress={onPressAction}>
        <Text style={styles.sectionAction}>{actionLabel}</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

const InsightCard = ({ title, value, badge, accent }) => (
  <View style={[styles.insightCard, { shadowColor: accent || COLORS.deep }]}>
    <Text style={styles.insightTitle}>{title}</Text>
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 10 }}>
      <Text style={[styles.insightValue, { color: accent || COLORS.deep }]}>{value}</Text>
      {badge ? <Text style={styles.insightBadge}>{badge}</Text> : null}
    </View>
  </View>
);

const TimelineItem = ({ title, range, description, accent, active }) => (
  <Animatable.View animation="fadeInUp" style={[styles.timelineCard, active && { borderColor: accent || COLORS.deep }]}>
    <View style={[styles.timelineBadge, { backgroundColor: accent || COLORS.deep }]} />
    <View style={{ flex: 1 }}>
      <Text style={styles.timelineTitle}>{title}</Text>
      <Text style={styles.timelineRange}>{range}</Text>
      <Text style={styles.timelineCopy}>{description}</Text>
    </View>
  </Animatable.View>
);

const QuickAction = ({ label, icon, accent, onPress }) => (
  <TouchableOpacity style={[styles.actionPill, { borderColor: `${accent || COLORS.deep}22` }]} onPress={onPress}>
    <View style={[styles.actionIconWrap, { backgroundColor: `${accent || COLORS.deep}15` }]}>
      <Text style={[styles.actionIcon, { color: accent || COLORS.deep }]}>{icon}</Text>
    </View>
    <Text style={styles.actionLabel}>{label}</Text>
  </TouchableOpacity>
);

// -----------------------------
// Screens
// -----------------------------
function HomeScreen({ periods, settings }) {
  const msPerDay = 1000 * 60 * 60 * 24;
  const cycleLen = settings.avgCycleLength || 28;
  const periodLen = settings.avgPeriodDuration || 5;
  const today = createUTCDate(getTodayUTCString());
  const lastPeriod = periods[0] || null;
  const lastStart = lastPeriod ? createUTCDate(lastPeriod.startDate) : null;

  const progress = lastStart ? Math.min(1, Math.max(0, (today - lastStart) / (msPerDay * cycleLen))) : 0;
  const progressPct = Math.round(progress * 100);
  const predictedStart = getNextPeriodStartDate(lastPeriod, cycleLen, today);
  const predictedEnd = predictedStart
    ? (() => {
        const end = new Date(predictedStart);
        end.setUTCDate(end.getUTCDate() + periodLen - 1);
        return end;
      })()
    : null;
  const ovulation = lastStart
    ? (() => {
        const ov = new Date(lastStart);
        ov.setUTCDate(ov.getUTCDate() + (cycleLen - 14));
        return ov;
      })()
    : null;

  const fertileStart = ovulation
    ? (() => {
        const s = new Date(ovulation);
        s.setUTCDate(s.getUTCDate() - 5);
        return s;
      })()
    : null;
  const fertileEnd = ovulation
    ? (() => {
        const e = new Date(ovulation);
        e.setUTCDate(e.getUTCDate() + 1);
        return e;
      })()
    : null;

  const predictedStartStr = predictedStart ? predictedStart.toISOString().slice(0, 10) : null;
  const predictedEndStr = predictedEnd ? predictedEnd.toISOString().slice(0, 10) : null;
  const fertileStartStr = fertileStart ? fertileStart.toISOString().slice(0, 10) : null;
  const fertileEndStr = fertileEnd ? fertileEnd.toISOString().slice(0, 10) : null;
  const dayOfCycle = lastStart ? Math.max(1, Math.min(cycleLen, Math.floor((today - lastStart) / msPerDay) + 1)) : '--';
  const daysUntilNext = predictedStart ? Math.max(0, Math.ceil((predictedStart - today) / msPerDay)) : null;

  const timelineData = [
    {
      id: 'next',
      title: 'Next period window',
      range: predictedStartStr
        ? `${formatDate(predictedStartStr)} → ${predictedEndStr ? formatDate(predictedEndStr) : ''}`
        : 'Add a cycle to unlock predictions',
      description: 'Auto-updates from every period you log.',
      accent: COLORS.pinkDrop,
      active: !!predictedStartStr,
    },
    {
      id: 'fertile',
      title: 'Fertile window',
      range:
        fertileStartStr && fertileEndStr
          ? `${formatDate(fertileStartStr)} – ${formatDate(fertileEndStr)}`
          : 'Synced once we track ovulation',
      description: 'Calculated assuming a 14-day luteal phase.',
      accent: COLORS.fertile,
      active: !!fertileStartStr,
    },
    {
      id: 'restore',
      title: 'Restore & reflect',
      range: predictedEndStr ? `After ${formatDate(predictedEndStr)}` : 'Build calm rituals today',
      description: 'Prioritize slower flow, warm meals, journaling.',
      accent: COLORS.deep2,
      active: true,
    },
  ];

  const actions = [
    { id: 'log', label: 'Log flow', icon: '●', accent: COLORS.pinkDrop, hint: 'Use + for full log entry.' },
    { id: 'mood', label: 'Mood note', icon: '☺', accent: '#F4A259', hint: 'Capture emotions, triggers, wins.' },
    { id: 'hydrate', label: 'Hydrate', icon: '💧', accent: '#4ECDC4', hint: 'Add two glasses of water now.' },
    { id: 'pause', label: 'Guided breath', icon: '∞', accent: '#7F9CF5', hint: '3‑minute reset to calm hormones.' },
  ];
  const handleAction = (action) => Alert.alert(action.label, action.hint);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 200 }}>
        <LinearGradient colors={[COLORS.deep, COLORS.deep2]} style={styles.hero}>
          <ParticleField count={14} />
          <View style={styles.heroHeader}>
            <View>
              <Text style={styles.heroOverline}>Cycle companion</Text>
              <Text style={styles.heroTitle}>{settings.userName ? `Hi ${settings.userName}` : 'Hey there'}</Text>
              <Text style={styles.heroSubtitle}>Here’s what your body is preparing for today</Text>
            </View>
            <View style={styles.heroBadge}>
              <WaterDrop size={46} />
            </View>
          </View>

          <View style={styles.heroStatsRow}>
            <View style={styles.cycleBubble}>
              <Text style={styles.cycleBubbleLabel}>Day</Text>
              <Text style={styles.cycleBubbleValue}>{dayOfCycle}</Text>
              <Text style={styles.cycleBubbleHint}>of {cycleLen}</Text>
            </View>
            <View style={styles.heroProgressWrap}>
              <Text style={styles.heroProgressLabel}>Cycle progress</Text>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${Math.max(progressPct, 6)}%` }]} />
              </View>
              <Text style={styles.heroProgressPct}>{progressPct}% synced</Text>
            </View>
            <View style={styles.nextBlock}>
              <Text style={styles.nextLabel}>Next in</Text>
              <Text style={styles.nextValue}>{daysUntilNext !== null ? daysUntilNext : '--'}</Text>
              <Text style={styles.nextHint}>{predictedStartStr ? formatDate(predictedStartStr) : 'Log a period'}</Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.insightRow}>
          <InsightCard
            title="Next period"
            value={predictedStartStr ? formatDate(predictedStartStr) : 'Add data'}
            badge={predictedEndStr ? `~ ${formatDate(predictedEndStr)}` : null}
            accent={COLORS.pinkDrop}
          />
          <InsightCard
            title="Fertile window"
            value={fertileStartStr ? formatDate(fertileStartStr) : 'Pending'}
            badge={fertileEndStr ? `${formatDate(fertileEndStr)}` : 'Synced soon'}
            accent={COLORS.fertile}
          />
        </View>

        <SectionHeading title="Cycle timeline" subtitle="Strategize how you care each phase" />
        {timelineData.map((item) => (
          <TimelineItem key={item.id} {...item} />
        ))}

        <SectionHeading
          title="Your rituals"
          subtitle="Small habits, big balance"
          actionLabel="See more"
          onPressAction={() => Alert.alert('Rituals', 'Connect to your notes or guidance screen.')}
        />
        <View style={styles.actionsGrid}>
          {actions.map((action) => (
            <QuickAction key={action.id} {...action} onPress={() => handleAction(action)} />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function CalendarScreen({ markedDates }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <Text style={{ fontWeight: '900', fontSize: 20, marginTop: 18, marginLeft: 16 }}>Calendar</Text>
      <View style={{ margin: 16, backgroundColor: COLORS.card, borderRadius: 16, padding: 12, flex: 1 }}>
        <Calendar
          markedDates={markedDates}
          markingType="custom"
          theme={{
            calendarBackground: COLORS.card,
            arrowColor: COLORS.deep,
            todayTextColor: COLORS.coral,
            monthTextColor: COLORS.deep,
            textDayFontWeight: '500',
            textMonthFontWeight: '700',
            dayTextColor: '#1B1B24',
            textSectionTitleColor: COLORS.muted,
          }}
        />
      </View>
    </SafeAreaView>
  );
}

function LogScreen({ periods, setPeriods }) {
  const handleDelete = (id) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    Alert.alert('Delete entry', 'Delete this period entry?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => setPeriods((prev) => prev.filter((p) => p.id !== id)),
      },
    ]);
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <Text style={{ fontWeight: '900', fontSize: 20, marginTop: 18, marginLeft: 16 }}>Period Log</Text>
      <FlatList
        data={periods}
        keyExtractor={(i) => String(i.id)}
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        renderItem={({ item, index }) => (
          <Animatable.View animation="fadeInUp" delay={index * 40}>
            <View style={styles.card}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View>
                  <Text style={{ fontWeight: '800', fontSize: 16 }}>
                    {formatDate(item.startDate)}
                    {item.startDate !== item.endDate ? ` → ${formatDate(item.endDate)}` : ''}
                  </Text>
                  <Text style={{ color: COLORS.muted, marginTop: 6 }}>Flow · {item.flow}</Text>
                </View>
                <TouchableOpacity onPress={() => handleDelete(item.id)}>
                  <View style={styles.deletePill}>
                    <Text style={{ color: COLORS.danger, fontWeight: '700' }}>Delete</Text>
                  </View>
                </TouchableOpacity>
              </View>
              {item.symptoms.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
                  {item.symptoms.map((s) => (
                    <View key={s} style={styles.sym}>
                      <Text style={{ fontSize: 12 }}>{s}</Text>
                    </View>
                  ))}
                </View>
              )}
              {item.notes ? <Text style={{ color: COLORS.muted, marginTop: 10 }}>{item.notes}</Text> : null}
            </View>
          </Animatable.View>
        )}
        ListEmptyComponent={<Text style={{ textAlign: 'center', color: COLORS.muted, marginTop: 24 }}>No logs yet.</Text>}
      />
    </SafeAreaView>
  );
}

function SettingsScreen({ settings, setSettings, setPeriods }) {
  const [local, setLocal] = useState(settings);
  useEffect(() => setLocal(settings), [settings]);
  const save = () => {
    setSettings(local);
    Alert.alert('Saved', 'Settings updated');
  };
  const erase = () => {
    Alert.alert('Erase all?', 'This will delete all data', [
      { text: 'Cancel' },
      {
        text: 'Erase',
        style: 'destructive',
        onPress: () => {
          setPeriods([]);
          setSettings({ userName: '', avgCycleLength: 28, avgPeriodDuration: 5 });
        },
      },
    ]);
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <Text style={{ fontWeight: '900', fontSize: 20, marginTop: 18, marginLeft: 16 }}>Settings</Text>
        <View style={{ padding: 16 }}>
          <View style={styles.card}>
            <Text style={{ color: COLORS.muted, fontWeight: '700' }}>Display name</Text>
            <TextInput
              placeholder="Name"
              placeholderTextColor={COLORS.muted}
              value={local.userName}
              onChangeText={(t) => setLocal((p) => ({ ...p, userName: t }))}
              style={styles.input}
            />
          </View>
          <View style={[styles.card, { marginTop: 12 }]}>
            <Text style={{ color: COLORS.muted, fontWeight: '700' }}>Avg cycle length</Text>
            <TextInput
              keyboardType="numeric"
              value={String(local.avgCycleLength)}
              onChangeText={(t) =>
                setLocal((p) => ({
                  ...p,
                  avgCycleLength: t.replace(/[^0-9]/g, '') === '' ? '' : parseInt(t, 10),
                }))
              }
              style={styles.input}
            />
          </View>
          <View style={[styles.card, { marginTop: 12 }]}>
            <Text style={{ color: COLORS.muted, fontWeight: '700' }}>Avg period duration</Text>
            <TextInput
              keyboardType="numeric"
              value={String(local.avgPeriodDuration)}
              onChangeText={(t) =>
                setLocal((p) => ({
                  ...p,
                  avgPeriodDuration: t.replace(/[^0-9]/g, '') === '' ? '' : parseInt(t, 10),
                }))
              }
              style={styles.input}
            />
          </View>

          <TouchableOpacity style={[styles.primaryBtn, { marginTop: 16 }]} onPress={save}>
            <LinearGradient
              colors={[COLORS.deep, COLORS.deep2]}
              style={{
                width: '100%',
                paddingVertical: 16,
                borderRadius: 14,
                alignItems: 'center',
              }}
            >
              <Text style={styles.primaryText}>Save</Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity style={{ alignItems: 'center', padding: 12, marginTop: 8 }} onPress={erase}>
            <Text style={{ color: COLORS.coral, fontWeight: '800' }}>Clear all data</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// -----------------------------
// Navigation icons
// -----------------------------
const HomeIcon = ({ color }) => (
  <Svg width={26} height={26} viewBox="0 0 26 26">
    <Path
      d="M4 11.5 13 4l9 7.5v9.2c0 .93-.75 1.7-1.7 1.7H5.7c-.94 0-1.7-.75-1.7-1.7V11.5Z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </Svg>
);

const CalendarIcon = ({ color }) => (
  <Svg width={26} height={26} viewBox="0 0 26 26">
    <Path
      d="M6 5h14c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H6c-1.1 0-2-.9-2-2V7c0-1.1.9-2 2-2Z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    <Path d="M7 10h12" stroke={color} strokeWidth={2} strokeLinecap="round" />
    <Path d="M10 2v4M16 2v4" stroke={color} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

const LogIcon = ({ color }) => (
  <Svg width={26} height={26} viewBox="0 0 26 26">
    <Path
      d="M6.5 5h13l-1.2 13.4a2 2 0 0 1-2 1.8H8.7a2 2 0 0 1-2-1.8L5.5 5Z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    <Path d="M10 9h6M10 13h6M10 17h3" stroke={color} strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

const SettingsIcon = ({ color }) => (
  <Svg width={26} height={26} viewBox="0 0 26 26">
    <Path
      d="M13 16.4a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8Z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    <Path
      d="M20.9 16.1c.17-.55.26-1.13.26-1.7s-.09-1.15-.26-1.69l2.01-1.57-2-3.46-2.46.96a6.64 6.64 0 0 0-2.95-1.7L15.1 4h-4.2l-.4 2.94a6.64 6.64 0 0 0-2.95 1.7l-2.46-.96-2 3.46 2.02 1.57a6.6 6.6 0 0 0 0 3.39L3.08 17.5l2 3.46 2.46-.96a6.64 6.64 0 0 0 2.95 1.7l.4 2.94h4.2l.4-2.94a6.64 6.64 0 0 0 2.95-1.7l2.46.96 2-3.46-2.02-1.57Z"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </Svg>
);

// -----------------------------
// App root with safe-area aware nav
// -----------------------------
function MainApp() {
  const [periods, setPeriods] = useState([]);
  const [settings, setSettings] = useState({ userName: '', avgCycleLength: 28, avgPeriodDuration: 5 });
  const [isAddOpen, setAddOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('Home');
  const insets = useSafeAreaInsets();

  const addPeriod = (p) => {
    if (!p.startDate) {
      Alert.alert('Please pick a start date');
      return;
    }
    let end = p.endDate;
    if (!end) {
      const d = createUTCDate(p.startDate);
      d.setUTCDate(d.getUTCDate() + (settings.avgPeriodDuration || 5) - 1);
      end = d.toISOString().slice(0, 10);
    }
    const entry = { id: Date.now(), ...p, endDate: end };
    setPeriods((prev) => [entry, ...prev].sort((a, b) => createUTCDate(b.startDate) - createUTCDate(a.startDate)));
    setAddOpen(false);
    setActiveTab('Log');
  };

  const calculateNextPeriodDate = () => {
    if (periods.length === 0) return null;
    const cycleLen = settings.avgCycleLength || 28;
    const today = createUTCDate(getTodayUTCString());
    return getNextPeriodStartDate(periods[0], cycleLen, today);
  };

  const markedDates = useMemo(() => {
    const marked = {};
    const todayStr = getTodayUTCString();
    const duration = settings.avgPeriodDuration || 5;
    const cycleLen = settings.avgCycleLength || 28;
    periods.forEach((p) =>
      getDatesInRange(p.startDate, p.endDate).forEach((d) => {
        marked[d] = {
          customStyles: {
            container: { backgroundColor: COLORS.pinkDrop, borderRadius: 12 },
            text: { color: COLORS.white },
          },
        };
      }),
    );
    const firstPrediction = calculateNextPeriodDate();
    if (firstPrediction) {
      let cur = new Date(firstPrediction);
      for (let i = 0; i < 6; i += 1) {
        const end = new Date(cur);
        end.setUTCDate(cur.getUTCDate() + duration - 1);
        getDatesInRange(cur.toISOString().slice(0, 10), end.toISOString().slice(0, 10)).forEach((d) => {
          if (!marked[d]) {
            marked[d] = {
              customStyles: {
                container: { backgroundColor: COLORS.pinkSoft, borderRadius: 12 },
                text: { color: COLORS.pinkDrop },
              },
            };
          }
        });
        const ov = new Date(cur);
        ov.setUTCDate(cur.getUTCDate() - 14);
        const fertileStart = new Date(ov);
        fertileStart.setUTCDate(ov.getUTCDate() - 5);
        const fertileEnd = new Date(ov);
        fertileEnd.setUTCDate(ov.getUTCDate() + 1);
        getDatesInRange(fertileStart.toISOString().slice(0, 10), fertileEnd.toISOString().slice(0, 10)).forEach((d) => {
          if (!marked[d]) {
            marked[d] = {
              customStyles: {
                container: {
                  borderColor: COLORS.fertileDot,
                  borderWidth: 2,
                  borderRadius: 12,
                  backgroundColor: `${COLORS.fertile}33`,
                },
                text: { color: COLORS.fertileDot },
              },
            };
          }
        });
        cur.setUTCDate(cur.getUTCDate() + cycleLen);
      }
    }
    if (marked[todayStr]) {
      marked[todayStr].customStyles.container = {
        ...(marked[todayStr].customStyles.container || {}),
        borderWidth: 3,
        borderColor: COLORS.coral,
      };
    } else {
      marked[todayStr] = {
        customStyles: {
          container: { backgroundColor: COLORS.deep, borderRadius: 12 },
          text: { color: COLORS.white },
        },
      };
    }
    return marked;
  }, [periods, settings]);

  let ScreenComponent = null;
  if (activeTab === 'Home') ScreenComponent = <HomeScreen periods={periods} settings={settings} />;
  else if (activeTab === 'Calendar') ScreenComponent = <CalendarScreen markedDates={markedDates} />;
  else if (activeTab === 'Log') ScreenComponent = <LogScreen periods={periods} setPeriods={setPeriods} />;
  else if (activeTab === 'Settings')
    ScreenComponent = <SettingsScreen settings={settings} setSettings={setSettings} setPeriods={setPeriods} />;

  return (
    <>
      <View style={{ flex: 1 }}>{ScreenComponent}</View>

            <View style={[styles.navWrapper, { paddingBottom: Math.max(8, insets.bottom) }]}>
        <LinearGradient colors={['#FFFFFF', '#F6F0FF']} style={styles.navBar}>
          <TouchableOpacity style={styles.navItem} onPress={() => setActiveTab('Home')}>
            <HomeIcon color={activeTab === 'Home' ? COLORS.deep : COLORS.muted} />
            <Text style={[styles.navLabel, { color: activeTab === 'Home' ? COLORS.deep : COLORS.muted }]}>
              Home
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.navItem} onPress={() => setActiveTab('Calendar')}>
            <CalendarIcon color={activeTab === 'Calendar' ? COLORS.deep : COLORS.muted} />
            <Text style={[styles.navLabel, { color: activeTab === 'Calendar' ? COLORS.deep : COLORS.muted }]}>
              Calendar
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.navItem} onPress={() => setActiveTab('Log')}>
            <LogIcon color={activeTab === 'Log' ? COLORS.deep : COLORS.muted} />
            <Text style={[styles.navLabel, { color: activeTab === 'Log' ? COLORS.deep : COLORS.muted }]}>
              Log
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.navItem} onPress={() => setActiveTab('Settings')}>
            <SettingsIcon color={activeTab === 'Settings' ? COLORS.deep : COLORS.muted} />
            <Text
              style={[styles.navLabel, { color: activeTab === 'Settings' ? COLORS.deep : COLORS.muted }]}
            >
              Settings
            </Text>
          </TouchableOpacity>
        </LinearGradient>

        <View style={styles.navAdd}>
          <AddFAB onPress={() => setAddOpen(true)} />
        </View>
      </View>


      <AddPeriodModal visible={isAddOpen} onClose={() => setAddOpen(false)} onSave={addPeriod} />
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainApp />
    </SafeAreaProvider>
  );
}

// -----------------------------
// Styles
// -----------------------------
const styles = StyleSheet.create({
  fab: {
    width: 62,
    height: 62,
    borderRadius: 32,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 14,
    borderWidth: 4,
    borderColor: '#FDFDFE',
    shadowColor: COLORS.coral,
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 10 },
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: 'transparent',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  sheetGradient: { padding: 20, paddingBottom: 30 },
  sheetHandle: {
    width: 62,
    height: 6,
    backgroundColor: '#E0E1EC',
    borderRadius: 4,
    alignSelf: 'center',
    marginBottom: 18,
  },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#ECE9FF',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F7F5FF',
  },
  label: { fontWeight: '800', color: '#3C3F55', fontSize: 13 },
  dateBtn: {
    backgroundColor: COLORS.card,
    padding: 16,
    borderRadius: 18,
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#35225B',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
  },
  dateLabel: { color: COLORS.muted, fontSize: 12, letterSpacing: 1 },
  dateValue: { fontSize: 17, fontWeight: '800', marginTop: 4 },
  arrowIcon: { fontSize: 28, color: COLORS.muted },
  segmentGroup: { flexDirection: 'row', marginTop: 12, borderRadius: 16, backgroundColor: '#F3F1FB', padding: 4 },
  segmentBtn: { flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center' },
  segmentBtnActive: { backgroundColor: COLORS.white, shadowColor: '#1E0F4C', shadowOpacity: 0.18, shadowRadius: 10 },
  segmentText: { fontWeight: '600', color: COLORS.muted },
  segmentTextActive: { color: COLORS.deep },
  chipSmall: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, marginRight: 8, marginTop: 8 },
  chipSmallOut: { backgroundColor: '#F6F5FB' },
  chipSmallSel: { backgroundColor: '#FFE9F4' },
  textArea: {
    backgroundColor: COLORS.card,
    minHeight: 100,
    borderRadius: 16,
    marginTop: 10,
    padding: 14,
    textAlignVertical: 'top',
    shadowColor: '#35225B',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
  },
  primaryBtn: { borderRadius: 14 },
  primaryText: { color: COLORS.white, fontWeight: '900', fontSize: 16 },
  inlineCalendarOverlay: { flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'center', padding: 20 },
  inlineCalendarCard: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 20,
    shadowColor: '#120B29',
    shadowOpacity: 0.3,
    shadowRadius: 24,
  },
  inlineCalendarHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#1F1A3F',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
    elevation: 3,
    marginBottom: 14,
  },
  input: {
    backgroundColor: COLORS.input,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 8,
    fontWeight: '600',
  },
  deletePill: {
    borderRadius: 14,
    paddingVertical: 6,
    paddingHorizontal: 14,
    backgroundColor: '#FFE8EA',
  },
  sym: {
    backgroundColor: '#F5F5FB',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    marginRight: 8,
    marginTop: 8,
  },

  hero: {
    height: 320,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    padding: 22,
    overflow: 'hidden',
  },
  heroHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroBadge: {
    width: 70,
    height: 70,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  heroOverline: { color: 'rgba(255,255,255,0.7)', fontSize: 12, letterSpacing: 1, textTransform: 'uppercase' },
  heroTitle: { color: COLORS.white, fontSize: 26, fontWeight: '900', marginTop: 6 },
  heroSubtitle: { color: 'rgba(255,255,255,0.8)', marginTop: 6, fontSize: 14 },
  heroStatsRow: { flexDirection: 'row', alignItems: 'center', marginTop: 28 },
  cycleBubble: {
    width: 80,
    height: 110,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  cycleBubbleLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
  cycleBubbleValue: { color: COLORS.white, fontSize: 30, fontWeight: '900', marginTop: 4 },
  cycleBubbleHint: { color: 'rgba(255,255,255,0.7)', fontSize: 11, marginTop: -2 },
  heroProgressWrap: { flex: 1, marginHorizontal: 16 },
  heroProgressLabel: { color: 'rgba(255,255,255,0.8)', fontWeight: '700', fontSize: 12 },
  progressTrack: { height: 10, backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 10, marginTop: 12, overflow: 'hidden' },
  progressFill: {
    height: 10,
    borderRadius: 10,
    backgroundColor: '#FFC0CB',
    shadowColor: '#FFC0CB',
    shadowOpacity: 0.6,
    shadowRadius: 10,
  },
  heroProgressPct: { color: COLORS.white, marginTop: 8, fontWeight: '800' },
  nextBlock: {
    width: 96,
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  nextLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
  nextValue: { color: COLORS.white, fontSize: 26, fontWeight: '900', marginTop: 6 },
  nextHint: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 8 },

  insightRow: { flexDirection: 'row', paddingHorizontal: 16, marginTop: -40 },
  insightCard: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 18,
    marginHorizontal: 4,
    elevation: 4,
  },
  insightTitle: { color: COLORS.muted, fontSize: 13, fontWeight: '700', letterSpacing: 0.5 },
  insightValue: { fontSize: 22, fontWeight: '900' },
  insightBadge: { marginLeft: 10, color: COLORS.muted, fontWeight: '600', marginBottom: 2 },

  sectionHeading: {
    paddingHorizontal: 16,
    marginTop: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: { fontSize: 20, fontWeight: '9200', color: '#1B1B24' },
  sectionSubtitle: { color: COLORS.muted, marginTop: 4 },
  sectionAction: { color: COLORS.deep, fontWeight: '700' },
  timelineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: '#ECECF5',
    shadowColor: '#211F3A',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 18,
  },
  timelineBadge: { width: 12, height: 12, borderRadius: 6, marginRight: 16 },
  timelineTitle: { fontWeight: '800', fontSize: 15 },
  timelineRange: { color: COLORS.muted, marginTop: 4, fontSize: 13 },
  timelineCopy: { color: '#4E4F63', marginTop: 8, fontSize: 13 },

  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    marginTop: 14,
    justifyContent: 'space-between',
  },
  actionPill: {
    width: (SCREEN_W - 48) / 2,
    marginBottom: 14,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    backgroundColor: COLORS.card,
  },
  actionIconWrap: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  actionIcon: { fontSize: 20, fontWeight: '900' },
  actionLabel: { fontWeight: '800', color: '#1B1B24', fontSize: 15 },

    navWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingTop: 12,
    pointerEvents: 'box-none',
  },
  navBar: {
    width: SCREEN_W - 24,
    borderRadius: 36,
    paddingHorizontal: 16,
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 24,
    elevation: 20,
    borderWidth: 1,
    borderColor: '#EDE7FF',
    backgroundColor: COLORS.card,
  },
  navItem: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  navLabel: { marginTop: 4, fontSize: 11, fontWeight: '700' },
  navAdd: {
    position: 'absolute',
    top: -38,
    alignItems: 'center',
    justifyContent: 'center',
  },

});
