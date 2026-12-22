import * as SecureStore from 'expo-secure-store';

import type { LibraryShelfId } from '@/src/domain/statuses';

const KEY = 'oldb.library.openShelves';

/**
 * Shelves shown on the library screen. "To buy" stays on top.
 * Reading, want-to-read and favorites live on home / profile / book detail instead.
 */
export const LIBRARY_SHELF_ORDER: LibraryShelfId[] = ['shopping', 'completed', 'library'];

export const LIBRARY_SHELF_ICONS: Partial<Record<LibraryShelfId, string>> = {
  shopping: 'shopping-cart',
  completed: 'check',
  library: 'book',
};

export const DEFAULT_OPEN_SHELVES: LibraryShelfId[] = ['shopping'];

export async function loadOpenShelves(): Promise<LibraryShelfId[]> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.filter((id): id is LibraryShelfId =>
          LIBRARY_SHELF_ORDER.includes(id as LibraryShelfId)
        );
      }
    }
  } catch {
    // Preference only; fall back to defaults.
  }
  return DEFAULT_OPEN_SHELVES;
}

export async function saveOpenShelves(value: LibraryShelfId[]): Promise<void> {
  try {
    await SecureStore.setItemAsync(KEY, JSON.stringify(value));
  } catch {
    // Ignore; the in-memory choice still applies this session.
  }
}
