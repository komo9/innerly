// ─────────────────────────────────────────────────────
// Journaling Screen (Create Entry)
// The most complex screen in the app.
//
// Flow:
// 1. Modal opens immediately → user picks a mood
// 2. Modal closes → text input auto-focuses
// 3. User writes, optionally adds photo
// 4. Tap save → validates, persists, goes back
//
// Close button (X) triggers discard confirmation if
// the user has typed text or selected a photo.
// ─────────────────────────────────────────────────────

import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Modal,
  Pressable,
  Image,
  Alert,
  Platform,
  KeyboardAvoidingView,
  StyleSheet,
  Keyboard,
  PanResponder,
  Dimensions,
  ScrollView,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import {
  X, Type, Palette, Camera, Edit3,
  AlignLeft, AlignCenter, AlignRight, Check, Ban, Plus,
  Pen, Highlighter, Pencil, ChevronLeft, ChevronRight,
  Heart, Sparkles, Star, Smile,
  Coffee, Sun, Eye, Scale,
  Meh, Moon, Wind, Circle,
  UserMinus, HeartCrack, Frown, Waves,
  CloudRain, Zap, Clock, BatteryWarning,
  Flower, Leaf
} from 'lucide-react-native';
import Svg, { Polyline } from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';
import { moods } from '../constants/moods';
import { colors, spacing, typography, radius, shadows, layout } from '../constants/tokens';
import { saveEntry, getEntryById, getEntryByDate } from '../utils/storage';
import { RichEditor } from 'react-native-pell-rich-editor';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const CANVAS_SIZE = 2000; // large virtual canvas

// ─── Sticker tool constants + component ────────────────
const stickerPacks = {
  doodles: [
    { id: 'coffee', source: require('../assets/stickers/coffee.png') },
    { id: 'dancing', source: require('../assets/stickers/dancing.png') },
    { id: 'groovy', source: require('../assets/stickers/groovy.png') },
    { id: 'ice-cream', source: require('../assets/stickers/ice-cream.png') },
    { id: 'jumping', source: require('../assets/stickers/jumping.png') },
    { id: 'levitate', source: require('../assets/stickers/levitate.png') },
    { id: 'loving', source: require('../assets/stickers/loving.png') },
    { id: 'meditating', source: require('../assets/stickers/meditating.png') },
    { id: 'plant', source: require('../assets/stickers/plant.png') },
    { id: 'reading', source: require('../assets/stickers/reading.png') },
    { id: 'rolling', source: require('../assets/stickers/rolling.png') },
    { id: 'sitting-reading', source: require('../assets/stickers/sitting-reading.png') },
  ],
  flowers: [
    { id: 'f1', source: require('../assets/stickers/flowers/1.png') },
    { id: 'f2', source: require('../assets/stickers/flowers/2.png') },
    { id: 'f3', source: require('../assets/stickers/flowers/3.png') },
    { id: 'f4', source: require('../assets/stickers/flowers/4.png') },
    { id: 'f5', source: require('../assets/stickers/flowers/5.png') },
    { id: 'f6', source: require('../assets/stickers/flowers/6.png') },
    { id: 'f7', source: require('../assets/stickers/flowers/7.png') },
    { id: 'f8', source: require('../assets/stickers/flowers/8.png') },
  ],
  plants: [
    { id: 'p1', source: require('../assets/stickers/plants/1.png') },
    { id: 'p2', source: require('../assets/stickers/plants/2.png') },
    { id: 'p3', source: require('../assets/stickers/plants/3.png') },
    { id: 'p4', source: require('../assets/stickers/plants/4.png') },
    { id: 'p5', source: require('../assets/stickers/plants/5.png') },
    { id: 'p6', source: require('../assets/stickers/plants/6.png') },
    { id: 'p7', source: require('../assets/stickers/plants/7.png') },
    { id: 'p8', source: require('../assets/stickers/plants/8.png') },
  ],
  moods: [
    { id: 'm1', source: require('../assets/stickers/moods/1.png') },
    { id: 'm2', source: require('../assets/stickers/moods/2.png') },
    { id: 'm3', source: require('../assets/stickers/moods/3.png') },
    { id: 'm4', source: require('../assets/stickers/moods/4.png') },
    { id: 'm5', source: require('../assets/stickers/moods/5.png') },
    { id: 'm6', source: require('../assets/stickers/moods/6.png') },
    { id: 'm7', source: require('../assets/stickers/moods/7.png') },
    { id: 'm8', source: require('../assets/stickers/moods/8.png') },
  ],
  objects: [
    { id: 'o1', source: require('../assets/stickers/objects/1.png') },
    { id: 'o2', source: require('../assets/stickers/objects/2.png') },
    { id: 'o3', source: require('../assets/stickers/objects/3.png') },
    { id: 'o4', source: require('../assets/stickers/objects/4.png') },
    { id: 'o5', source: require('../assets/stickers/objects/5.png') },
    { id: 'o6', source: require('../assets/stickers/objects/6.png') },
    { id: 'o7', source: require('../assets/stickers/objects/7.png') },
    { id: 'o8', source: require('../assets/stickers/objects/8.png') },
  ],
};

const PACK_ICONS = [
  { id: 'doodles', icon: Pencil },
  { id: 'flowers', icon: Flower },
  { id: 'plants', icon: Leaf },
  { id: 'moods', icon: Smile },
  { id: 'objects', icon: Coffee }
];

const DraggableSticker = ({ sticker, onRemove }) => {
  const [showRemove, setShowRemove] = useState(false);

  const x = useSharedValue(sticker.x);
  const y = useSharedValue(sticker.y);
  const savedX = useSharedValue(sticker.x);
  const savedY = useSharedValue(sticker.y);

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);

  const panGesture = Gesture.Pan()
    .onUpdate((e) => {
      x.value = savedX.value + e.translationX;
      y.value = savedY.value + e.translationY;
      if (showRemove) {
        runOnJS(setShowRemove)(false);
      }
    })
    .onEnd(() => {
      savedX.value = x.value;
      savedY.value = y.value;
    });

  const pinchGesture = Gesture.Pinch()
    .onUpdate((e) => {
      const dampened = 1 + (e.scale - 1) * 0.5;
      scale.value = savedScale.value * dampened;
      if (showRemove) {
        runOnJS(setShowRemove)(false);
      }
    })
    .onEnd(() => {
      let clamped = scale.value;
      if (clamped < 0.3) clamped = 0.3;
      if (clamped > 3) clamped = 3;
      scale.value = clamped;
      savedScale.value = clamped;
    });

  const tapGesture = Gesture.Tap()
    .maxDuration(250)
    .onEnd(() => {
      runOnJS(setShowRemove)(!showRemove);
    });

  const removeTapGesture = Gesture.Tap()
    .onEnd(() => {
      runOnJS(onRemove)(sticker.id);
    });

  const composedGesture = Gesture.Simultaneous(panGesture, pinchGesture, tapGesture);

  const positionStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { translateX: x.value },
        { translateY: y.value },
      ],
    };
  });

  const transformStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { scale: scale.value },
      ],
    };
  });

  return (
    <GestureDetector gesture={composedGesture}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            zIndex: 20,
          },
          positionStyle,
        ]}
      >
        {showRemove && (
          <GestureDetector gesture={removeTapGesture}>
            <Animated.View
              style={{
                position: 'absolute',
                top: -8,
                right: -8,
                backgroundColor: colors.warmPurple,
                width: 26,
                height: 26,
                borderRadius: 13,
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 30,
              }}
            >
              <X size={14} color="#fff" strokeWidth={2.5} />
            </Animated.View>
          </GestureDetector>
        )}
        <Animated.View style={transformStyle}>
          <Image source={sticker.uri} style={{ width: 120, height: 120 }} resizeMode="contain" />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
};

// ─── Text tool constants ──────────────────────────────

const TEXT_COLORS = [
  { id: 'none', value: null, label: 'Default' },
  { id: 'black', value: colors.black },
  { id: 'grey', value: '#6B6B6B' },
  { id: 'maroon', value: '#6B1D2A' },
  { id: 'mauve', value: '#9B4D6E' },
  { id: 'rose', value: '#D94F7A' },
  { id: 'hotPink', value: '#F25CA2' },
  { id: 'softPink', value: colors.softPink },
  { id: 'navy', value: '#2E2252' },
  { id: 'deepPlum', value: colors.deepPlum },
  { id: 'warmPurple', value: colors.warmPurple },
  { id: 'lavender', value: colors.lavender },
];

const FONT_OPTIONS = [
  { id: 'light', label: 'Light', family: 'Courier', weight: '300' },
  { id: 'avenir', label: 'Avenir', family: 'Avenir', weight: '400' },
  { id: 'bradley', label: 'Bradley Hand', family: 'Bradley Hand', weight: '400' },
  { id: 'helvetica', label: 'Helvetica', family: 'Helvetica', weight: '400' },
];

// ─── Draw tool constants ──────────────────────────────

const DRAW_COLORS = [
  { id: 'deepPlum', value: colors.deepPlum },
  { id: 'black', value: colors.black },
  { id: 'grey', value: '#6B6B6B' },
  { id: 'maroon', value: '#6B1D2A' },
  { id: 'mauve', value: '#9B4D6E' },
  { id: 'rose', value: '#D94F7A' },
  { id: 'hotPink', value: '#F25CA2' },
  { id: 'softPink', value: colors.softPink },
  { id: 'navy', value: '#2E2252' },
  { id: 'warmPurple', value: colors.warmPurple },
  { id: 'lavender', value: colors.lavender },
];

const STROKE_TYPES = [
  { id: 'finePen', label: 'Fine pen', Icon: Pen, opacity: 1, width: 1.5 },
  { id: 'pen', label: 'Pen', Icon: Pen, opacity: 1, width: 3 },
  { id: 'marker', label: 'Marker', Icon: Highlighter, opacity: 0.5, width: 10 },
  { id: 'highlighter', label: 'Highlight', Icon: Highlighter, opacity: 0.35, width: 16 },
  { id: 'pencil', label: 'Pencil', Icon: Pencil, opacity: 0.75, width: 2 },
  { id: 'crayon', label: 'Crayon', Icon: Edit3, opacity: 0.85, width: 5 },
];

// ─── Dynamic Secondary Emotions ───────────────────────
const SECONDARY_EMOTIONS = {
  happy: [
    { id: 'grateful', label: 'grateful', icon: Heart },
    { id: 'excited', label: 'excited', icon: Sparkles },
    { id: 'proud', label: 'proud', icon: Star },
    { id: 'content', label: 'content', icon: Smile },
  ],
  calm: [
    { id: 'relaxed', label: 'relaxed', icon: Coffee },
    { id: 'at_peace', label: 'at peace', icon: Sun },
    { id: 'present', label: 'present', icon: Eye },
    { id: 'balanced', label: 'balanced', icon: Scale },
  ],
  neutral: [
    { id: 'just_okay', label: 'just okay', icon: Meh },
    { id: 'tired', label: 'tired', icon: Moon },
    { id: 'distracted', label: 'distracted', icon: Wind },
    { id: 'numb', label: 'numb', icon: Circle },
  ],
  sad: [
    { id: 'lonely', label: 'lonely', icon: UserMinus },
    { id: 'hurt', label: 'hurt', icon: HeartCrack },
    { id: 'disappointed', label: 'disappointed', icon: Frown },
    { id: 'overwhelmed', label: 'overwhelmed', icon: Waves },
  ],
  stressed: [
    { id: 'anxious', label: 'anxious', icon: CloudRain },
    { id: 'pressured', label: 'pressured', icon: Zap },
    { id: 'overworked', label: 'overworked', icon: Clock },
    { id: 'tense', label: 'tense', icon: BatteryWarning },
  ],
};

export default function Journaling() {
  const router = useRouter();
  const { date: targetDateStr, entryId, initialMood, newEntry } = useLocalSearchParams();
  const richTextRef = useRef(null);

  // ─── State ──────────────────────────────────────
  const [modalVisible, setModalVisible] = useState(!entryId);
  const [checkInStep, setCheckInStep] = useState(1);
  const [selectedMood, setSelectedMood] = useState(null);
  const [activeDate, setActiveDate] = useState(targetDateStr || new Date().toISOString());
  const [text, setText] = useState('');
  const [photoUri, setPhotoUri] = useState(null);
  const [saving, setSaving] = useState(false);
  const dataLoaded = useRef(false);
  const [isNewEntryMode, setIsNewEntryMode] = useState(newEntry === 'true');
  const [currentEntryId, setCurrentEntryId] = useState(entryId || null);

  // Load existing entry data if opened from calendar or if activeDate changes
  useEffect(() => {
    const fetchEntry = async () => {
      let entry;
      // If we initially load with an entryId, fetch by that ID
      if (entryId && !dataLoaded.current) {
        entry = await getEntryById(entryId);
      } else if (!isNewEntryMode) {
        // Otherwise, fetch by the activeDate that the user has selected (unless forcing a fresh start)
        entry = await getEntryByDate(activeDate);
      }
      dataLoaded.current = true;

      if (entry) {
        setCurrentEntryId(entry.id);
        setSelectedMood(entry.mood);
        setText(entry.text || '');
        setPhotoUri(entry.photoUri || null);
        setModalVisible(false); // Hide mood modal if entry already exists
      } else {
        setCurrentEntryId(null);
        setSelectedMood(initialMood || null);
        setText('');
        setPhotoUri(null);
        if (typeof setPaths === 'function') setPaths([]);
        if (pathsRef) pathsRef.current = [];
        if (typeof setStickers === 'function') setStickers([]);
        setModalVisible(true); // Prompt them for mood on this new date
        setCheckInStep(initialMood ? 2 : 1);
      }
    };
    fetchEntry();
  }, [activeDate, entryId, initialMood, isNewEntryMode]);

  // ─── Photo drag state ───────────────────────────
  const [photoPos, setPhotoPos] = useState({ x: 0, y: 0 });
  const [photoFloating, setPhotoFloating] = useState(false);
  const [showPhotoRemove, setShowPhotoRemove] = useState(false);

  // ─── Photo animation state ──────────────────────
  const photoX = useSharedValue(0);
  const photoY = useSharedValue(0);
  const savedPhotoX = useSharedValue(0);
  const savedPhotoY = useSharedValue(0);
  const photoRotation = useSharedValue(0);
  const savedPhotoRotation = useSharedValue(0);
  const photoScale = useSharedValue(1);
  const savedPhotoScale = useSharedValue(1);

  // ─── Text tool state ────────────────────────────
  const [fontPanelOpen, setFontPanelOpen] = useState(false);
  const [textAlign, setTextAlign] = useState('left');
  const [textStyle, setTextStyle] = useState('default');
  const [textColor, setTextColor] = useState(null);
  const [fontSize, setFontSize] = useState(null);
  const [fontFamily, setFontFamily] = useState(null);
  const [fontWeight, setFontWeight] = useState(null);

  // ─── Draw tool state ────────────────────────────
  const [drawPanelOpen, setDrawPanelOpen] = useState(false);
  const [drawingActive, setDrawingActive] = useState(false);
  const [paths, setPaths] = useState([]);
  const pathsRef = useRef([]);
  const currentPathRef = useRef([]);
  const [currentPathPoints, setCurrentPathPoints] = useState([]);
  const [strokeType, setStrokeType] = useState('pen');
  const [strokeColor, setStrokeColor] = useState(colors.deepPlum);

  // ─── Sticker state ──────────────────────────────
  const [stickerPanelOpen, setStickerPanelOpen] = useState(false);
  const [stickers, setStickers] = useState([]);
  const [activePack, setActivePack] = useState('doodles');

  // Refs so PanResponder always reads current values (no stale closures)
  const strokeTypeRef = useRef(strokeType);
  const strokeColorRef = useRef(strokeColor);
  useEffect(() => { strokeTypeRef.current = strokeType; }, [strokeType]);
  useEffect(() => { strokeColorRef.current = strokeColor; }, [strokeColor]);

  // ─── Mood selection ─────────────────────────────

  const handleMoodSelect = (moodId) => {
    setSelectedMood(moodId);
    setCheckInStep(2);
  };

  const handlePrevDay = () => {
    setIsNewEntryMode(false);
    setActiveDate((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() - 1);
      return d.toISOString();
    });
  };

  const handleNextDay = () => {
    setIsNewEntryMode(false);
    setActiveDate((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() + 1);
      return d.toISOString();
    });
  };

  // Auto-focus text input after modal closes
  useEffect(() => {
    if (!modalVisible && selectedMood) {
      const timer = setTimeout(() => {
        richTextRef.current?.focusContentEditor();
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [modalVisible, selectedMood]);

  // ─── Close / Discard ────────────────────────────

  const handleClose = () => {
    if (text.trim() || photoUri || paths.length > 0) {
      Alert.alert(
        'Discard?',
        'Your entry will not be saved',
        [
          { text: 'Keep writing', style: 'cancel' },
          {
            text: 'Discard',
            style: 'destructive',
            onPress: () => router.back(),
          },
        ]
      );
    } else {
      router.back();
    }
  };

  // ─── Photo picker ──────────────────────────────

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (status !== 'granted') {
      Alert.alert(
        'Permission needed',
        'Please allow access to your photos to add images to your journal.'
      );
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setPhotoUri(result.assets[0].uri);
        // New photo starts floating so user can drag it
        setPhotoFloating(true);
      }
    } catch (error) {
      console.error('[journaling] Image picker error:', error);
      Alert.alert(
        'Oops',
        'Could not open your photos. Please try again.'
      );
    }
  };

  // ─── Save ───────────────────────────────────────

  const handleSave = async () => {
    if (saving) return;

    if (!selectedMood) {
      Alert.alert('Oops', 'Please select how you\'re feeling first');
      return;
    }

    if (!text.trim() && !photoUri && paths.length === 0) {
      Alert.alert('Oops', 'Please add some text, a photo, or a drawing to save your memory');
      return;
    }

    setSaving(true);

    try {
      await saveEntry({
        id: currentEntryId, // Preserve the ID if editing
        mood: selectedMood,
        text: text.trim(),
        photoUri: photoUri,
      }, activeDate);

      setSaving(false);
      router.replace('/overview');
    } catch (error) {
      console.error('[journaling] Save error:', error);
      setSaving(false);
      Alert.alert('Oops', 'Could not save your memory. Please try again.');
    }
  };

  // ─── Placeholder toolbar action ─────────────────

  const handleComingSoon = () => {
    Alert.alert('Coming soon', 'This feature is being crafted ✨');
  };

  // ─── Text tool handlers ─────────────────────────

  const handleOpenFontPanel = () => {
    Keyboard.dismiss();
    setDrawPanelOpen(false);
    setStickerPanelOpen(false);
    setDrawingActive(false);
    setFontPanelOpen(true);
  };

  const handleCloseFontPanel = () => {
    setFontPanelOpen(false);
    // Bring keyboard back by refocusing text input
    setTimeout(() => {
      richTextRef.current?.focusContentEditor();
    }, 100);
  };

  const handleTextStyleSelect = (style) => {
    const newStyle = textStyle === style ? 'default' : style;
    setTextStyle(newStyle);
    
    const shouldBeBold = newStyle === 'bold';
    richTextRef.current?.commandDOM(`
      if (document.queryCommandState('bold') !== ${shouldBeBold}) {
        document.execCommand('bold', false, null);
      }
    `);
  };

  const handleColorSelect = (colorItem) => {
    setTextColor(colorItem.value);
    if (colorItem.value) {
      richTextRef.current?.commandDOM(`document.execCommand('foreColor', false, '${colorItem.value}');`);
    } else {
      richTextRef.current?.commandDOM(`document.execCommand('foreColor', false, '${colors.deepPlum}');`);
    }
  };

  const handleFontSizeSelect = (sizeItem) => {
    setFontSize((prev) => (prev === sizeItem.size ? null : sizeItem.size));
  };

  const handleFontSelect = (fontItem) => {
    if (fontFamily === fontItem.family && fontWeight === fontItem.weight) {
      setFontFamily(null);
      setFontWeight(null);
      richTextRef.current?.commandDOM(`document.execCommand('fontName', false, 'Courier');`);
    } else {
      setFontFamily(fontItem.family);
      setFontWeight(fontItem.weight);
      richTextRef.current?.commandDOM(`document.execCommand('fontName', false, '${fontItem.family}');`);
    }
  };

  // ─── Draw tool handlers ─────────────────────────

  const getStrokeConfig = () => {
    const typeConfig = STROKE_TYPES.find((t) => t.id === strokeType);
    return {
      width: typeConfig.width,
      opacity: typeConfig.opacity,
    };
  };

  const handleOpenDrawPanel = () => {
    Keyboard.dismiss();
    setFontPanelOpen(false);
    setStickerPanelOpen(false);
    setDrawPanelOpen(true);
    setDrawingActive(true);
  };

  const handleCloseDrawPanel = () => {
    setDrawPanelOpen(false);
    setDrawingActive(false);
    // Bring keyboard back by refocusing text input
    setTimeout(() => {
      richTextRef.current?.focusContentEditor();
    }, 100);
  };

  const handleUndo = () => {
    pathsRef.current = pathsRef.current.slice(0, -1);
    setPaths([...pathsRef.current]);
  };

  // ─── Sticker handlers ───────────────────────────
  const handleOpenStickerPanel = () => {
    Keyboard.dismiss();
    setFontPanelOpen(false);
    setDrawPanelOpen(false);
    setDrawingActive(false);
    setStickerPanelOpen(true);
  };

  const handleCloseStickerPanel = () => {
    setStickerPanelOpen(false);
    setTimeout(() => {
      richTextRef.current?.focusContentEditor();
    }, 100);
  };

  const handleStickerSelect = (stickerDef) => {
    const newSticker = {
      id: Date.now().toString() + Math.random().toString(),
      uri: stickerDef.source,
      x: 100 + (Math.random() * 50), // slightly offset randomly
      y: 200 + (Math.random() * 50),
    };
    setStickers((prev) => [...prev, newSticker]);
  };

  const handleUpdateStickerPosition = (id, newX, newY) => {
    setStickers((prev) => 
      prev.map((s) => (s.id === id ? { ...s, x: newX, y: newY } : s))
    );
  };

  const handleRemoveSticker = (id) => {
    setStickers((prev) => prev.filter((s) => s.id !== id));
  };

  const handleClearAll = () => {
    if (pathsRef.current.length === 0) return;
    Alert.alert(
      'Clear all?',
      'This will remove all your drawings',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            pathsRef.current = [];
            setPaths([]);
          },
        },
      ]
    );
  };

  // ─── PanResponder for drawing ───────────────────
  // Uses refs so the closure always has current values.

  const drawPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        currentPathRef.current = [{ x: locationX, y: locationY }];
        setCurrentPathPoints([{ x: locationX, y: locationY }]);
      },
      onPanResponderMove: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        currentPathRef.current.push({ x: locationX, y: locationY });
        if (currentPathRef.current.length % 2 === 0) {
          setCurrentPathPoints([...currentPathRef.current]);
        }
      },
      onPanResponderRelease: () => {
        if (currentPathRef.current.length > 0) {
          const typeConfig = STROKE_TYPES.find((t) => t.id === strokeTypeRef.current);
          const newPath = {
            points: [...currentPathRef.current],
            color: strokeColorRef.current,
            strokeWidth: typeConfig ? typeConfig.width : 3,
            opacity: typeConfig ? typeConfig.opacity : 1,
          };
          // Write to ref first (source of truth), then sync to state
          pathsRef.current = [...pathsRef.current, newPath];
          setPaths([...pathsRef.current]);
        }
        currentPathRef.current = [];
        setCurrentPathPoints([]);
      },
    })
  ).current;

  // ─── Gesture-based photo dragging + rotating ────

  const finalizePhotoPos = useCallback((x, y) => {
    setPhotoPos({ x, y });
    setPhotoFloating(false);
  }, []);

  // Pan gesture for dragging the photo
  const photoPanGesture = useMemo(
    () =>
      Gesture.Pan()
        .onStart(() => {
          runOnJS(setPhotoFloating)(true);
        })
        .onUpdate((e) => {
          photoX.value = savedPhotoX.value + e.translationX;
          photoY.value = savedPhotoY.value + e.translationY;
        })
        .onEnd((e) => {
          savedPhotoX.value = photoX.value;
          savedPhotoY.value = photoY.value;
          runOnJS(finalizePhotoPos)(photoX.value, photoY.value);
        }),
    []
  );

  // Rotation gesture for two-finger rotate
  const photoRotateGesture = useMemo(
    () =>
      Gesture.Rotation()
        .onUpdate((e) => {
          photoRotation.value = savedPhotoRotation.value + e.rotation;
        })
        .onEnd(() => {
          savedPhotoRotation.value = photoRotation.value;
        }),
    []
  );

  // Pinch gesture for two-finger scale on photo
  const photoPinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        .onUpdate((e) => {
          const dampened = 1 + (e.scale - 1) * 0.5;
          photoScale.value = savedPhotoScale.value * dampened;
        })
        .onEnd(() => {
          let clamped = photoScale.value;
          if (clamped < 0.3) clamped = 0.3;
          if (clamped > 3) clamped = 3;
          photoScale.value = withSpring(clamped, { damping: 20, stiffness: 150 });
          savedPhotoScale.value = clamped;
        }),
    []
  );

  const togglePhotoRemove = useCallback(() => {
    setShowPhotoRemove((prev) => !prev);
  }, []);

  const photoTapGesture = useMemo(
    () =>
      Gesture.Tap()
        .maxDuration(250)
        .onEnd(() => {
          runOnJS(togglePhotoRemove)();
        }),
    [togglePhotoRemove]
  );

  const handleRemovePhoto = useCallback(() => {
    setPhotoUri(null);
    setPhotoFloating(false);
    setShowPhotoRemove(false);
    setPhotoPos({ x: 0, y: 0 });
    photoX.value = 0;
    photoY.value = 0;
    savedPhotoX.value = 0;
    savedPhotoY.value = 0;
    photoRotation.value = 0;
    savedPhotoRotation.value = 0;
    photoScale.value = 1;
    savedPhotoScale.value = 1;
  }, []);

  const photoRemoveTapGesture = useMemo(
    () =>
      Gesture.Tap().onEnd(() => {
        runOnJS(handleRemovePhoto)();
      }),
    [handleRemovePhoto]
  );

  // Compose all photo gestures: pan + rotate + pinch + tap simultaneously
  const photoGesture = useMemo(
    () => Gesture.Simultaneous(photoPanGesture, photoRotateGesture, photoPinchGesture, photoTapGesture),
    [photoPanGesture, photoRotateGesture, photoPinchGesture, photoTapGesture]
  );

  // Animated style for the photo container (position)
  const animatedPhotoContainerStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: photoX.value },
      { translateY: photoY.value },
    ],
  }));

  // Animated style for the photo (rotation + scale)
  const animatedPhotoStyle = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${photoRotation.value}rad` },
      { scale: photoScale.value },
    ],
  }));

  // Inverse scale for the remove button so it stays the same visual size
  const inverseScaleStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: 1 / photoScale.value },
    ],
  }));

  // ─── Canvas transform (pan + zoom) ──────────────

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);

  // Pinch-to-zoom gesture — dampened for slower, more controlled zoom
  const pinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        .onUpdate((e) => {
          // Dampen: lerp between 1.0 and raw scale by 0.4 for gentler zoom
          const dampened = 1 + (e.scale - 1) * 0.4;
          scale.value = savedScale.value * dampened;
        })
        .onEnd(() => {
          let clamped = scale.value;
          if (clamped < 0.5) clamped = 0.5;
          if (clamped > 4) clamped = 4;
          scale.value = withSpring(clamped, { damping: 20, stiffness: 150 });
          savedScale.value = clamped;
        }),
    []
  );

  // Pan gesture — 1 finger when typing, 2 fingers when drawing
  const panCanvasGesture = useMemo(
    () =>
      Gesture.Pan()
        .minPointers(drawingActive ? 2 : 1)
        .onUpdate((e) => {
          translateX.value = savedTranslateX.value + e.translationX;
          translateY.value = savedTranslateY.value + e.translationY;
        })
        .onEnd((e) => {
          // Apply momentum with deceleration
          translateX.value = withSpring(
            translateX.value + e.velocityX * 0.1,
            { damping: 20, stiffness: 100 }
          );
          translateY.value = withSpring(
            translateY.value + e.velocityY * 0.1,
            { damping: 20, stiffness: 100 }
          );
          savedTranslateX.value = translateX.value + e.velocityX * 0.1;
          savedTranslateY.value = translateY.value + e.velocityY * 0.1;
        }),
    [drawingActive]
  );

  // Compose gestures: pinch + pan run simultaneously
  const canvasGesture = useMemo(
    () => Gesture.Simultaneous(pinchGesture, panCanvasGesture),
    [pinchGesture, panCanvasGesture]
  );

  // Animated style for canvas content
  const animatedCanvasStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  // ─── Date helper ────────────────────────────────

  const formatDateShort = (isoString) => {
    const date = new Date(isoString);
    const day = date.getDate();
    const month = date.toLocaleString('en', { month: 'short' });
    return `${day} ${month}`;
  };

  // ─── Resolve mood icon for top bar ──────────────

  const MoodIconComponent = selectedMood ? moods[selectedMood].icon : null;

  // ─── Helper: build polyline points string ───────

  const pointsToString = (points) =>
    points.map((p) => `${p.x},${p.y}`).join(' ');

  // ─── Current stroke config for live preview ─────

  const liveStrokeConfig = getStrokeConfig();
  
  const isToday = new Date().toDateString() === new Date(activeDate).toDateString();

  // ─── Render ─────────────────────────────────────

  return (
    <SafeAreaView style={styles.container}>
      {/* ════════════════════════════════════════════
          MOOD SELECTOR MODAL
          ════════════════════════════════════════════ */}
      <Modal
        visible={modalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {
          if (!selectedMood) {
            router.back();
          }
        }}
      >
        <Pressable
          style={styles.overlay}
          onPress={() => {}}
        >
          <Pressable onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                {checkInStep === 1 ? 'How are you feeling right now?' : 'What’s behind this feeling?'}
              </Text>

              {checkInStep === 1 ? (
                <View style={styles.moodGrid}>
                  {Object.entries(moods).map(([moodId, mood]) => {
                    const IconComponent = mood.icon;
                    return (
                      <TouchableOpacity
                        key={moodId}
                        style={styles.moodOption}
                        onPress={() => handleMoodSelect(moodId)}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityLabel={`mood: ${mood.label}`}
                      >
                        <IconComponent
                          size={56}
                          color={colors.warmPurple}
                          strokeWidth={1.5}
                        />
                        <Text style={styles.moodLabel} numberOfLines={1} adjustsFontSizeToFit>{mood.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <View style={{ alignItems: 'center', width: '100%' }}>
                  <View style={[styles.moodGrid, { maxWidth: 240 }]}>
                    {(SECONDARY_EMOTIONS[selectedMood] || []).map((opt) => {
                      const IconComponent = opt.icon;
                      return (
                        <TouchableOpacity key={opt.id} style={styles.moodOption} onPress={() => setModalVisible(false)} activeOpacity={0.7}>
                          <IconComponent size={56} color={colors.warmPurple} strokeWidth={1.5} />
                          <Text style={styles.moodLabel} numberOfLines={1} adjustsFontSizeToFit>{opt.label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <TouchableOpacity style={styles.moodOption} onPress={() => setModalVisible(false)} activeOpacity={0.7}>
                    <Text style={styles.moodLabel} numberOfLines={1} adjustsFontSizeToFit>Skip</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* ════════════════════════════════════════════
          HEADER
          Row 1: [X]                          [save]
          Row 2: [date]                  [mood icon]
          ════════════════════════════════════════════ */}

      {/* Row 1: Close + Save */}
      <View style={styles.topRow}>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={handleClose}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="close"
        >
          <X size={24} color={colors.deepPlum} strokeWidth={2} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          activeOpacity={0.7}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel="save entry"
        >
          <Text style={styles.saveButtonText}>
            {saving ? 'Saving...' : 'Save'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Row 2: Date + Mood icon */}
      <View style={styles.dateRow}>
        <View style={styles.dateSelector}>
          <TouchableOpacity onPress={handlePrevDay} style={styles.dateArrow} activeOpacity={0.7}>
            <ChevronLeft size={24} color={colors.deepPlum} />
          </TouchableOpacity>
          <Text style={styles.dateText}>
            {formatDateShort(activeDate)}
          </Text>
          <TouchableOpacity onPress={handleNextDay} style={[styles.dateArrow, isToday && { opacity: 0.3 }]} disabled={isToday} activeOpacity={0.7}>
            <ChevronRight size={24} color={colors.deepPlum} />
          </TouchableOpacity>
        </View>

        {MoodIconComponent && (
          <TouchableOpacity
            style={styles.moodIconButton}
            onPress={() => {
              setCheckInStep(1);
              setModalVisible(true);
            }}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="change mood"
          >
            <MoodIconComponent
              size={28}
              color={colors.deepPlum}
              strokeWidth={1.5}
            />
          </TouchableOpacity>
        )}
      </View>

      {/* ════════════════════════════════════════════
          MAIN WRITING + DRAWING AREA
          Infinite canvas with pinch-to-zoom and
          two-finger pan. Content transforms together.
          ════════════════════════════════════════════ */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoid}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <View style={styles.canvasClip}>
            {/* Journal Canvas Card */}
            <View style={styles.journalCard}>
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ flexGrow: 1, padding: 16 }}
                scrollEnabled={!drawingActive}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <Pressable style={{ flexGrow: 1, minHeight: Math.max(300, photoUri ? photoPos.y + 350 : 300) }} onPress={() => richTextRef.current?.focusContentEditor()}>
                  {/* Draggable + rotatable photo */}
                  {photoUri && (
                    <GestureDetector gesture={photoGesture}>
                      <Animated.View
                        style={[
                          styles.photoDraggable,
                          animatedPhotoContainerStyle,
                          photoFloating && styles.photoFloating,
                        ]}
                      >
                        <Animated.View style={animatedPhotoStyle}>
                          <View style={styles.polaroid}>
                            <Image
                              source={{ uri: photoUri }}
                              style={styles.photo}
                              resizeMode="cover"
                            />
                          </View>
                      {showPhotoRemove && (
                        <GestureDetector gesture={photoRemoveTapGesture}>
                          <Animated.View
                            style={[
                              {
                                position: 'absolute',
                                top: -14,
                                right: -14,
                                backgroundColor: colors.warmPurple,
                                width: 28,
                                height: 28,
                                borderRadius: 14,
                                justifyContent: 'center',
                                alignItems: 'center',
                                zIndex: 30,
                              },
                              inverseScaleStyle
                            ]}
                          >
                            <X size={16} color="#fff" strokeWidth={2.5} />
                          </Animated.View>
                        </GestureDetector>
                      )}
                        </Animated.View>
                      </Animated.View>
                    </GestureDetector>
                  )}

                  <RichEditor
                    ref={richTextRef}
                    initialContentHTML={text}
                    onChange={setText}
                    placeholder="What happened today?"
                    disabled={drawingActive}
                    scrollEnabled={false}
                    style={{ flex: 1, minHeight: 300, backgroundColor: 'transparent' }}
                    editorStyle={{
                      backgroundColor: 'transparent',
                      color: colors.deepPlum,
                      placeholderColor: colors.warmPurple,
                      cssText: `body { font-family: 'Courier', monospace; font-size: 16px; line-height: 1.6; }`
                    }}
                  />

                  {/* Stickers rendering */}
                  {stickers.map((s) => (
                    <DraggableSticker 
                      key={s.id} 
                      sticker={s} 
                      onRemove={handleRemoveSticker} 
                    />
                  ))}

                  {/* ── SVG Drawing overlay ── */}
                  {(paths.length > 0 || drawingActive) && (
                    <View
                      style={[styles.drawingOverlay, StyleSheet.absoluteFill]}
                      pointerEvents={drawingActive ? 'auto' : 'none'}
                      {...(drawingActive ? drawPanResponder.panHandlers : {})}
                    >
                      <Svg width="100%" height="100%">
                        {paths.map((path, index) => (
                          <Polyline
                            key={index}
                            points={pointsToString(path.points)}
                            stroke={path.color}
                            strokeWidth={path.strokeWidth}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            opacity={path.opacity}
                            fill="none"
                          />
                        ))}
                        {currentPathPoints.length > 0 && (
                          <Polyline
                            points={pointsToString(currentPathPoints)}
                            stroke={strokeColor}
                            strokeWidth={liveStrokeConfig.width}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            opacity={liveStrokeConfig.opacity}
                            fill="none"
                          />
                        )}
                      </Svg>
                    </View>
                  )}
                </Pressable>
              </ScrollView>
            </View>
          </View>
        </TouchableWithoutFeedback>

      {/* ════════════════════════════════════════════
          FONT / TEXT TOOL PANEL
          ════════════════════════════════════════════ */}
      {fontPanelOpen && (
        <View style={styles.fontPanel}>
          {/* Header: "Font" + ✓ close */}
          <View style={styles.fpHeader}>
            <Text style={styles.fpTitle}>Font</Text>
            <TouchableOpacity
              onPress={handleCloseFontPanel}
              activeOpacity={0.7}
              style={styles.fpCheckButton}
              accessibilityLabel="close font panel"
            >
              <Check size={22} color={colors.deepPlum} strokeWidth={2} />
            </TouchableOpacity>
          </View>

          {/* Row 2: Color picker */}
          <View style={styles.fpScrollContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fpScrollRow}>
              <TouchableOpacity
                onPress={handleComingSoon}
                activeOpacity={0.7}
                style={[styles.fpColorDot, styles.fpColorNone, { marginRight: spacing.xs }]}
              >
                <Plus size={18} color={colors.deepPlum} strokeWidth={1.5} />
              </TouchableOpacity>
              {TEXT_COLORS.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => handleColorSelect(item)}
                  activeOpacity={0.7}
                  style={[
                    styles.fpColorDot,
                    item.value
                      ? { backgroundColor: item.value }
                      : styles.fpColorNone,
                    textColor === item.value && styles.fpColorDotSelected,
                  ]}
                >
                  {!item.value && (
                    <Ban size={18} color={colors.warmPurple} strokeWidth={1.5} />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Row 3: Style buttons */}
          <View style={styles.fpScrollContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fpScrollRow}>
              {[
                { id: 'default', label: 'Default', style: {} },
                { id: 'bold', label: 'Bold', style: { fontWeight: '700' } },
              ].map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.fpStyleButton,
                    textStyle === item.id && styles.fpStyleButtonActive,
                  ]}
                  onPress={() => handleTextStyleSelect(item.id)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.fpStyleLabel,
                      item.style,
                      textStyle === item.id && styles.fpStyleLabelActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Row 4: Font options */}
          <View style={styles.fpScrollContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fpScrollRow}>
              {FONT_OPTIONS.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.fpFontButton,
                    fontFamily === item.family && fontWeight === item.weight && styles.fpFontButtonActive,
                  ]}
                  onPress={() => handleFontSelect(item)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.fpFontLabel,
                      { fontFamily: item.family, fontWeight: item.weight },
                      fontFamily === item.family && fontWeight === item.weight && styles.fpFontLabelActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      )}

      {/* ════════════════════════════════════════════
          DRAW TOOL PANEL
          Same structure as font panel.
          ════════════════════════════════════════════ */}
      {drawPanelOpen && (
        <View style={styles.fontPanel}>
          {/* Header: "Draw" + ✓ close */}
          <View style={styles.fpHeader}>
            <Text style={styles.fpTitle}>Draw</Text>
            <TouchableOpacity
              onPress={handleCloseDrawPanel}
              activeOpacity={0.7}
              style={styles.fpCheckButton}
              accessibilityLabel="close draw panel"
            >
              <Check size={22} color={colors.deepPlum} strokeWidth={2} />
            </TouchableOpacity>
          </View>

          {/* Row 1: Brush type grid */}
          <View style={styles.fpScrollContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fpScrollRow}>
              {STROKE_TYPES.map(({ id, label, Icon }) => (
                <TouchableOpacity
                  key={id}
                  style={[
                    styles.fpFontButton,
                    strokeType === id && styles.fpFontButtonActive,
                  ]}
                  onPress={() => setStrokeType(id)}
                  activeOpacity={0.7}
                >
                  <Icon
                    size={16}
                    color={strokeType === id ? colors.deepPlum : colors.warmPurple}
                    strokeWidth={2}
                    style={{ marginBottom: 4 }}
                  />
                  <Text
                    style={[
                      styles.fpFontLabel,
                      strokeType === id && styles.fpFontLabelActive,
                    ]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Row 2: Color picker */}
          <View style={styles.fpScrollContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fpScrollRow}>
              <TouchableOpacity
                onPress={handleComingSoon}
                activeOpacity={0.7}
                style={[styles.fpColorDot, styles.fpColorNone, { marginRight: spacing.xs }]}
              >
                <Plus size={18} color={colors.deepPlum} strokeWidth={1.5} />
              </TouchableOpacity>
              {DRAW_COLORS.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => setStrokeColor(item.value)}
                  activeOpacity={0.7}
                  style={[
                    styles.fpColorDot,
                    { backgroundColor: item.value },
                    strokeColor === item.value && styles.fpColorDotSelected,
                  ]}
                />
              ))}
            </ScrollView>
          </View>

          {/* Row 3: Actions — Clear / Undo */}
          <View style={styles.fpScrollContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fpScrollRow}>
              <TouchableOpacity
                style={[
                  styles.fpStyleButton,
                  pathsRef.current.length === 0 && { opacity: 0.4 },
                ]}
                onPress={handleClearAll}
                activeOpacity={0.7}
                disabled={pathsRef.current.length === 0}
              >
                <Text style={styles.fpStyleLabel}>Clear</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.fpStyleButton,
                  paths.length === 0 && { opacity: 0.4 },
                ]}
                onPress={handleUndo}
                activeOpacity={0.7}
                disabled={paths.length === 0}
              >
                <Text style={styles.fpStyleLabel}>Undo</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      )}

      {/* ════════════════════════════════════════════
          BOTTOM TOOLBAR
          ════════════════════════════════════════════ */}
      <View style={styles.toolbar}>
        <TouchableOpacity
          style={[styles.toolButton, fontPanelOpen && styles.toolButtonActive]}
          onPress={fontPanelOpen ? handleCloseFontPanel : handleOpenFontPanel}
          activeOpacity={0.7}
        >
          <Type size={24} color={fontPanelOpen ? colors.warmPurple : colors.deepPlum} strokeWidth={2} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.toolButton, drawPanelOpen && styles.toolButtonActive]}
          onPress={drawPanelOpen ? handleCloseDrawPanel : handleOpenDrawPanel}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="draw"
        >
          <Edit3 size={24} color={drawPanelOpen ? colors.warmPurple : colors.deepPlum} strokeWidth={2} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.toolButton}
          onPress={pickImage}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="add photo"
        >
          <Camera size={24} color={colors.deepPlum} strokeWidth={2} />
        </TouchableOpacity>
      </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Styles ─────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.cream,
  },

  // ── Modal ──
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: 16,
    width: 320,
    maxWidth: '85%',
    ...shadows.medium,
  },
  modalTitle: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.lg,
    color: colors.deepPlum,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  moodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  moodOption: {
    alignItems: 'center',
    width: 100,
    marginBottom: spacing.md,
  },
  moodLabel: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.sm,
    color: colors.deepPlum,
    marginTop: spacing.sm,
    textTransform: 'capitalize',
  },

  // ── Header rows ──
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: spacing.md,
  },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  closeButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    justifyContent: 'center',
    alignItems: 'center',
  },
  moodIconButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    borderRadius: layout.minTouchTarget / 2,
    backgroundColor: colors.moodHappy,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dateSelector: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateArrow: {
    padding: spacing.xs,
  },
  dateText: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.xl,
    color: colors.deepPlum,
    marginHorizontal: spacing.sm,
  },
  saveButton: {
    backgroundColor: colors.lavender,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    minHeight: layout.minTouchTarget,
    minWidth: 80,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.lg,
    color: colors.deepPlum,
  },

  // ── Main canvas area ──
  keyboardAvoid: {
    flex: 1,
  },
  canvasClip: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: colors.cream,
  },
  journalCard: {
    backgroundColor: colors.lavender,
    borderRadius: radius.xl,
    marginHorizontal: 16,
    marginTop: spacing.md,
    marginBottom: spacing.md,
    overflow: 'hidden',
    flex: 1,
    ...shadows.soft,
  },
  textInput: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.base,
    color: colors.deepPlum,
    lineHeight: typography.size.base * typography.lineHeight.relaxed,
    textAlignVertical: 'top',
  },
  customColorInput: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.base,
    color: colors.deepPlum,
    borderWidth: 1,
    borderColor: colors.lavender,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
    textAlign: 'center',
  },

  // ── Drawing overlay ──
  drawingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: 'transparent',
  },

  // ── Draggable photo ──
  photoDraggable: {
    position: 'absolute',
    zIndex: 100,
  },
  photoFloating: {
    shadowColor: colors.warmPurple,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 24,
    elevation: 16,
  },
  polaroid: {
    backgroundColor: colors.white,
    padding: 16,
    borderRadius: radius.lg,
    ...shadows.medium,
  },
  photo: {
    width: 240,
    height: 240,
    borderRadius: radius.sm,
  },
  removePhotoButton: {
    marginTop: spacing.sm,
    padding: spacing.xs,
    alignItems: 'center',
  },
  removePhotoText: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.sm,
    color: colors.warmPurple,
    textDecorationLine: 'underline',
  },

  // ── Font / Draw panel (shared) ──
  fontPanel: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
    borderTopColor: colors.softPink,
    paddingHorizontal: 16,
    paddingTop: spacing.sm,
    paddingBottom: 0,
    ...shadows.soft,
  },

  // Panel header
  fpHeader: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
    position: 'relative',
  },
  fpTitle: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.base,
    color: colors.deepPlum,
    textAlign: 'center',
    textTransform: 'capitalize',
  },
  fpCheckButton: {
    position: 'absolute',
    right: 0,
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Scrollable rows
  fpScrollContainer: {
    marginBottom: spacing.sm,
  },
  fpScrollRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: 2,
    paddingBottom: spacing.xs,
  },

  // Color picker row
  fpColorDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fpColorNone: {
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.lavender,
  },
  fpColorDotSelected: {
    borderWidth: 3,
    borderColor: colors.deepPlum,
    width: 38,
    height: 38,
    borderRadius: 19,
  },

  // Style / action buttons row
  fpStyleButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lavender,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fpStyleButtonActive: {
    borderColor: colors.deepPlum,
    backgroundColor: colors.softPink,
  },
  fpStyleLabel: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.sm,
    color: colors.warmPurple,
    textTransform: 'capitalize',
  },
  fpStyleLabelActive: {
    color: colors.deepPlum,
  },

  // Font options grid
  fpFontButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lavender,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fpFontButtonActive: {
    borderColor: colors.deepPlum,
    backgroundColor: colors.softPink,
  },
  fpFontLabel: {
    fontSize: typography.size.sm,
    color: colors.warmPurple,
    textTransform: 'capitalize',
  },
  fpFontLabelActive: {
    color: colors.deepPlum,
  },

  // ── Bottom toolbar ──
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: colors.white,
    paddingVertical: spacing.md,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: colors.softPink,
    ...shadows.soft,
  },
  toolButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    justifyContent: 'center',
    alignItems: 'center',
  },
  toolButtonActive: {
    backgroundColor: colors.softPink,
    borderRadius: radius.sm,
  },
  // ── Stickers ──
  stickerSectionTitle: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.sm,
    color: colors.warmPurple,
    marginBottom: spacing.sm,
    paddingHorizontal: 2,
  },
  stickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  stickerIconWrapper: {
    width: 46,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.cream,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.softPink,
  },
});
