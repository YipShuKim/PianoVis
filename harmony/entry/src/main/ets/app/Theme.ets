export interface PianoTheme {
  isDark: boolean;

  // Backgrounds
  background: string;
  backgroundElevated: string;
  surface: string;
  surfaceStrong: string;
  surfaceHover: string;
  cardBackground: string;

  // Borders
  borderHairline: string;
  borderSubtle: string;
  borderGold: string;

  // Text
  textPrimary: string;
  textSecondary: string;
  textMuted: string;

  // Accents
  gold: string;
  goldBright: string;
  goldSoft: string;
  rightHand: string;
  rightHandBright: string;
  rightHandSoft: string;
  leftHand: string;
  leftHandBright: string;
  leftHandSoft: string;
  emerald: string;
  rose: string;

  // Sheet music paper
  paperBackground: string;
  paperEdge: string;
  ink: string;
  inkMuted: string;

  // Gradient stops & card shadow
  pageGradientTop: string;
  pageGradientMiddle: string;
  pageGradientBottom: string;
  cardShadowColor: string;
}

export const DARK_THEME: PianoTheme = {
  isDark: true,
  background: '#080A0F',
  backgroundElevated: '#121621',
  surface: '#C70D1018',
  surfaceStrong: '#F00B0E15',
  surfaceHover: '#14FFFFFF',
  cardBackground: '#10141F',
  borderHairline: '#1AFFFFFF',
  borderSubtle: '#0FFFFFFF',
  borderGold: '#66D4AF5A',
  textPrimary: '#F6F2E9',
  textSecondary: '#D5CFC3',
  textMuted: '#8F98A8',
  gold: '#D4AF5A',
  goldBright: '#F5C85B',
  goldSoft: '#26D4AF5A',
  rightHand: '#F59E0B',
  rightHandBright: '#FCD34D',
  rightHandSoft: '#29F59E0B',
  leftHand: '#38BDF8',
  leftHandBright: '#7DD3FC',
  leftHandSoft: '#2938BDF8',
  emerald: '#34D399',
  rose: '#FB7185',
  paperBackground: '#F8F4EB',
  paperEdge: '#E9E1CF',
  ink: '#1C1D22',
  inkMuted: '#5A5D68',
  pageGradientTop: '#090C13',
  pageGradientMiddle: '#080A0F',
  pageGradientBottom: '#07090D',
  cardShadowColor: '#5C000000'
};

export const LIGHT_THEME: PianoTheme = {
  isDark: false,
  background: '#F6F1E7',
  backgroundElevated: '#FFFFFF',
  surface: '#DBFCF9F2',
  surfaceStrong: '#F5FFFCF6',
  surfaceHover: '#0F1C1A16',
  cardBackground: '#FFFDF8',
  borderHairline: '#1C2A2318',
  borderSubtle: '#0F2A2318',
  borderGold: '#70B88E2F',
  textPrimary: '#1B1813',
  textSecondary: '#4A4338',
  textMuted: '#665D50',
  gold: '#805813',
  goldBright: '#714905',
  goldSoft: '#21B08629',
  rightHand: '#D97706',
  rightHandBright: '#893D04',
  rightHandSoft: '#24D97706',
  leftHand: '#0284C7',
  leftHandBright: '#005682',
  leftHandSoft: '#240284C7',
  emerald: '#006447',
  rose: '#B9133B',
  paperBackground: '#FBF8F1',
  paperEdge: '#E4DBC8',
  ink: '#1C1D22',
  inkMuted: '#5A5D68',
  pageGradientTop: '#FBF8F1',
  pageGradientMiddle: '#F4EFE4',
  pageGradientBottom: '#ECE5D6',
  cardShadowColor: '#14000000'
};

// Keep bright gold fill with dark label text on solid selection buttons in both themes.
export const SELECTION_GRADIENT_START: string = DARK_THEME.goldBright;
export const SELECTION_GRADIENT_END: string = DARK_THEME.gold;

export function resolvePianoTheme(isDark: boolean): PianoTheme {
  return isDark ? DARK_THEME : LIGHT_THEME;
}
