import type { TFunction } from 'i18next';

import type { RankedShelf } from '@/src/domain/types';

function formatDate(iso?: string | null): string {
  if (!iso) return '';
  const d = iso.slice(0, 10);
  const [y, m, day] = d.split('-');
  if (!y || !m || !day) return d;
  return `${day}.${m}.${y}`;
}

export function isManualBestseller(shelf?: RankedShelf | null): boolean {
  if (!shelf) return false;
  if (shelf.rankingMethod === 'MANUAL_CURATED') return true;
  return shelf.kind === 'BESTSELLER';
}

export function rankingMeta(shelf: RankedShelf, t: TFunction): { line?: string; note?: string } {
  const start = formatDate(shelf.periodStart);
  const end = formatDate(shelf.periodEnd);
  const dates = start && end ? `${start} – ${end}` : start || end || '';

  if (shelf.kind === 'RADAR') {
    return {
      line: dates ? `OLDB · ${dates}` : 'OLDB',
      note: t('ranking.radarNote'),
    };
  }
  if (shelf.kind === 'TOP_RATED') {
    return {
      line: t('ranking.topRatedNote'),
    };
  }
  if (shelf.kind === 'FAVOURITES') {
    return {
      line: t('ranking.favouriteNote'),
    };
  }

  if (isManualBestseller(shelf)) {
    const parts = [
      shelf.sourceName?.trim() || undefined,
      t('home.manualSelection'),
      dates || undefined,
    ].filter(Boolean);
    const multi =
      shelf.sourceKind === 'MULTI' ||
      /[/&,]| ve /i.test(shelf.sourceName || '');
    return {
      line: parts.length ? parts.join(' · ') : undefined,
      note: multi ? t('home.manualMultiNote') : t('home.manualSingleNote'),
    };
  }

  const parts = [
    shelf.sourceName?.trim() || t('home.communityReads'),
    dates || undefined,
  ].filter(Boolean);
  return {
    line: parts.length ? parts.join(' · ') : undefined,
  };
}
