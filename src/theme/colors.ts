/**
 * OLDB brand palette — cream / forest literary identity.
 * Independent from the web app's dark-only theme.
 */

export const palette = {
  forest: '#294638',
  deepForest: '#21392E',
  cream: '#F4F0E6',
  warmIvory: '#FAF6EB',
  antiqueGold: '#A18B50',
  darkBrown: '#302A22',
  mutedTaupe: '#82745E',
  sage: '#71876A',
  warmBorder: '#D8D3C5',
  white: '#FFFFFF',
  danger: '#8B3A3A',
} as const;

export type ColorSchemeName = 'light' | 'dark';

export type ThemeColors = {
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryContrast: string;
  accent: string;
  progress: string;
  tabBar: string;
  tabInactive: string;
  danger: string;
  overlay: string;
  statRead: string;
  statLibrary: string;
  statLike: string;
};

export const lightColors: ThemeColors = {
  background: palette.cream,
  surface: palette.warmIvory,
  surfaceElevated: palette.white,
  border: palette.warmBorder,
  text: palette.darkBrown,
  textSecondary: palette.mutedTaupe,
  textMuted: '#9A8E7A',
  primary: palette.darkBrown,
  primaryContrast: palette.cream,
  accent: palette.antiqueGold,
  progress: palette.forest,
  tabBar: palette.warmIvory,
  tabInactive: palette.mutedTaupe,
  danger: palette.danger,
  overlay: 'rgba(48, 42, 34, 0.45)',
  statRead: '#5E7F66',
  statLibrary: '#5E8499',
  statLike: '#B87945',
};

export const darkColors: ThemeColors = {
  background: '#211E19',
  surface: '#302A22',
  surfaceElevated: '#3A332A',
  border: '#42392E',
  text: '#F3EBDD',
  textSecondary: '#B9AD98',
  textMuted: '#8E8372',
  primary: '#C3A66B',
  primaryContrast: '#211E19',
  accent: '#C3A66B',
  progress: '#819879',
  tabBar: '#211E19',
  tabInactive: '#8E8372',
  danger: '#D98989',
  overlay: 'rgba(18, 16, 13, 0.62)',
  statRead: '#83A58A',
  statLibrary: '#7FA6BD',
  statLike: '#D99A61',
};

export function getThemeColors(scheme: ColorSchemeName): ThemeColors {
  return scheme === 'dark' ? darkColors : lightColors;
}
