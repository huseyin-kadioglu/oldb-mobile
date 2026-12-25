import { StyleSheet, View } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';

import { AppText } from '@/src/components/ui';
import { formatCompactCount } from '@/src/domain/compactCount';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import i18n from '@/src/i18n';

type Props = {
  readCount?: number | null;
  libraryCount?: number | null;
  likeCount?: number | null;
  width: number;
  tiny?: boolean;
};

function positive(value?: number | null): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function BookStatsRow({ readCount, libraryCount, likeCount, width, tiny }: Props) {
  const colors = useThemeColors();
  const locale = i18n.language?.startsWith('en') ? 'en' : 'tr';
  const read = positive(readCount);
  const library = positive(libraryCount);
  const like = positive(likeCount);
  if (read === 0 && library === 0 && like === 0) {
    return null;
  }

  const items = [
    read > 0 ? { key: 'read', icon: 'eye' as const, color: colors.statRead, value: read } : null,
    library > 0 ? { key: 'library', icon: 'university' as const, color: colors.statLibrary, value: library } : null,
    like > 0 ? { key: 'like', icon: 'heart' as const, color: colors.statLike, value: like } : null,
  ].filter((item): item is NonNullable<typeof item> => item != null);

  // Dar kapakta üç metrik sığmazsa en düşük öncelikli beğeni gizlenir.
  const visible = !tiny && width < 96 && items.length === 3 ? items.slice(0, 2) : items;
  const iconSize = tiny ? 12 : 11;

  return (
    <View style={[styles.row, tiny ? styles.rowTiny : null, { maxWidth: width }]}>
      {visible.map((item) => (
        <View key={item.key} style={styles.item}>
          <FontAwesome name={item.icon} size={iconSize} color={item.color} />
          <AppText style={[styles.count, tiny ? styles.countTiny : null, { color: colors.textSecondary }]}>
            {formatCompactCount(item.value, locale)}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 1,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  rowTiny: {
    gap: 5,
    marginTop: 3,
    justifyContent: 'center',
  },
  count: {
    fontSize: 10,
    lineHeight: 12,
  },
  countTiny: {
    fontSize: 12,
    lineHeight: 15,
  },
});
