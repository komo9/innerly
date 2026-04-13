// ─────────────────────────────────────────────────────
// Storage Utilities
// Persists journal entries and first-launch flag via
// AsyncStorage. All operations are async with error
// handling and debug logging.
// ─────────────────────────────────────────────────────

import AsyncStorage from '@react-native-async-storage/async-storage';

const ENTRIES_KEY = 'journal_entries';
const FIRST_LAUNCH_KEY = 'has_launched';

// ─── Entries ────────────────────────────────────────

/**
 * Load all journal entries from storage.
 * Returns newest-first (entries are prepended on save).
 */
export const getEntries = async () => {
  try {
    const data = await AsyncStorage.getItem(ENTRIES_KEY);
    const entries = data ? JSON.parse(data) : [];
    return entries;
  } catch (error) {
    console.error('[storage] Error loading entries:', error);
    return [];
  }
};

/**
 * Save a new journal entry.
 * Auto-generates id (timestamp) and date (ISO string).
 * Prepends to existing entries so newest appears first.
 */
export const saveEntry = async (entry, targetDateStr = null) => {
  try {
    const entries = await getEntries();
    
    // Use target date, fallback to today
    const entryDate = targetDateStr ? new Date(targetDateStr) : new Date();
    
    // Check if entry already has an ID to update it (for future edit support)
    if (entry.id) {
      const existingIndex = entries.findIndex(e => e.id === entry.id);
      if (existingIndex !== -1) {
        const updatedEntry = {
          ...entries[existingIndex],
          ...entry,
        };
        entries[existingIndex] = updatedEntry;
        await AsyncStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
        return updatedEntry;
      }
    }

      const newEntry = {
        id: Date.now().toString(),
        date: entryDate.toISOString(),
        ...entry,
      };
      entries.unshift(newEntry);
      
      // Keep them sorted descending
      entries.sort((a, b) => new Date(b.date) - new Date(a.date));
      
      await AsyncStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
      return newEntry;
  } catch (error) {
    console.error('[storage] Error saving entry:', error);
    throw error;
  }
};

/**
 * Fetch a specific entry by id
 */
export const getEntryById = async (id) => {
  const entries = await getEntries();
  return entries.find(e => e.id === id) || null;
};

/**
 * Fetch a specific entry by date string (YYYY-MM-DD)
 */
export const getEntryByDate = async (dateStr) => {
  const entries = await getEntries();
  const targetDay = new Date(dateStr).toISOString().split('T')[0];
  return entries.find(e => e.date.split('T')[0] === targetDay) || null;
};

/**
 * Delete an entry by its id.
 */
export const deleteEntry = async (id) => {
  try {
    const entries = await getEntries();
    const filtered = entries.filter((entry) => entry.id !== id);
    await AsyncStorage.setItem(ENTRIES_KEY, JSON.stringify(filtered));
  } catch (error) {
    console.error('[storage] Error deleting entry:', error);
    throw error;
  }
};

// ─── First Launch ───────────────────────────────────

/**
 * Check whether the app has been opened before.
 * Used to decide between GetStarted vs Overview on launch.
 */
export const hasLaunchedBefore = async () => {
  try {
    const value = await AsyncStorage.getItem(FIRST_LAUNCH_KEY);
    const launched = value === 'true';
    return launched;
  } catch (error) {
    console.error('[storage] Error checking first launch:', error);
    return false;
  }
};

/**
 * Mark the app as launched (called after GetStarted).
 * Subsequent opens will skip the welcome screen.
 */
export const markAsLaunched = async () => {
  try {
    await AsyncStorage.setItem(FIRST_LAUNCH_KEY, 'true');
  } catch (error) {
    console.error('[storage] Error marking launch:', error);
  }
};
