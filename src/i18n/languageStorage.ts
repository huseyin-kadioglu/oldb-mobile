import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const KEY = 'oldb.language';
const memory = new Map<string, string>();

function asLanguage(value: string | null | undefined): 'tr' | 'en' | null {
  return value === 'en' || value === 'tr' ? value : null;
}

function readWebLanguage(): 'tr' | 'en' | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return asLanguage(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

function writeWebLanguage(language: 'tr' | 'en'): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KEY, language);
    }
  } catch {
    // Private mode / blocked storage; memory still holds the choice.
  }
}

export async function loadStoredLanguage(): Promise<'tr' | 'en' | null> {
  if (Platform.OS === 'web') {
    return readWebLanguage() ?? asLanguage(memory.get(KEY));
  }
  try {
    const stored = asLanguage(await SecureStore.getItemAsync(KEY));
    if (stored) return stored;
  } catch {
    // fall through
  }
  return asLanguage(memory.get(KEY));
}

export async function saveStoredLanguage(language: 'tr' | 'en'): Promise<void> {
  memory.set(KEY, language);
  if (Platform.OS === 'web') {
    writeWebLanguage(language);
    return;
  }
  try {
    await SecureStore.setItemAsync(KEY, language);
  } catch {
    // Expo Go may reject; memory keeps the choice for this runtime.
  }
}
