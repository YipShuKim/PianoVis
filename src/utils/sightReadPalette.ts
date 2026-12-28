// 谱面和视奏条共用不透明底色。实心标记内的文字与普通谱字使用相反的明暗关系。
export const NOTATION_PALETTE = {
  dark: {
    titleInk: '#f4efe4',
    mutedInk: '#a5b2c7',
    staffLine: 'rgba(226, 216, 196, 0.46)',
    barLine: 'rgba(232, 223, 204, 0.62)',
    ink: '#f1ece1',
    background: '#0c121e',
    activeInk: '#fbbf24',
    activeHalo: '#f59e0b',
    activeMeasureFill: 'rgba(245, 158, 11, 0.065)',
    measureNum: '#a1aec4',
    measureNumActive: '#fbbf24',
    playheadColor: '#fbbf24',
  },
  light: {
    titleInk: '#231f18',
    mutedInk: '#5d5446',
    staffLine: 'rgba(59, 56, 50, 0.58)',
    barLine: 'rgba(43, 40, 35, 0.72)',
    ink: '#1c1d22',
    background: '#fbf8f1',
    activeInk: '#923b08',
    activeHalo: '#f59e0b',
    activeMeasureFill: 'rgba(217, 119, 6, 0.065)',
    measureNum: '#665c4c',
    measureNumActive: '#99420a',
    playheadColor: '#b45309',
  },
};

export type NotationPalette = typeof NOTATION_PALETTE.dark;
