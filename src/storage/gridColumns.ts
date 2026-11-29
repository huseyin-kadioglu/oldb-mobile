import { useCallback, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';

const KEY = 'oldb.gridColumns';

export type GridColumns = 2 | 3 | 4;

export async function loadGridColumns(): Promise<GridColumns> {
  try {
    const value = await SecureStore.getItemAsync(KEY);
    if (value === '2' || value === '3' || value === '4') {
      return Number(value) as GridColumns;
    }
  } catch {
    // Preference is not secret; a missing store falls back to four columns.
  }
  return 4;
}

export async function saveGridColumns(value: GridColumns): Promise<void> {
  try {
    await SecureStore.setItemAsync(KEY, String(value));
  } catch {
    // Ignore store failures; the in-memory choice still applies this session.
  }
}

export function useGridColumns() {
  const [columns, setColumns] = useState<GridColumns>(4);

  useEffect(() => {
    loadGridColumns().then(setColumns);
  }, []);

  const choose = useCallback((value: GridColumns) => {
    setColumns(value);
    saveGridColumns(value);
  }, []);

  return { columns, choose };
}

export function coverWidthFor(
  screenWidth: number,
  columns: number,
  padding: number,
  gap: number
): number {
  return Math.max(
    48,
    Math.floor((screenWidth - padding * 2 - gap * (columns - 1)) / columns)
  );
}
