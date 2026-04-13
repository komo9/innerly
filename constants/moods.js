// ─────────────────────────────────────────────────────
// Mood Definitions
// Each mood maps to an expressive Lucide icon that
// clearly communicates the emotion at a glance.
// ─────────────────────────────────────────────────────

import { Smile, Frown, CloudLightning, Leaf, Meh } from 'lucide-react-native';
import { colors } from './tokens';

export const moods = {
  happy: {
    id: 'happy',
    label: 'happy',
    icon: Smile,
    color: colors.moodHappy,
    iconColor: colors.deepPlum,
  },
  calm: {
    id: 'calm',
    label: 'calm',
    icon: Leaf,
    color: colors.moodCalm,
    iconColor: colors.deepPlum,
  },
  neutral: {
    id: 'neutral',
    label: 'neutral',
    icon: Meh,
    color: colors.moodNeutral,
    iconColor: colors.deepPlum,
  },
  sad: {
    id: 'sad',
    label: 'sad',
    icon: Frown,
    color: colors.moodSad,
    iconColor: colors.deepPlum,
  },
  stressed: {
    id: 'stressed',
    label: 'stressed',
    icon: CloudLightning,
    color: colors.moodStressed,
    iconColor: colors.deepPlum,
  },
};
