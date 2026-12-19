import type { DifficultyGrade, DifficultyTier } from '../types/piano';

export type DifficultyLang = 'zh' | 'en';
export type GradeLabelVariant = 'short' | 'full';

export interface DifficultyTierMeta {
  id: DifficultyTier;
  min: DifficultyGrade;
  max: DifficultyGrade;
  rangeLabelZh: string;
  rangeLabelEn: string;
  labelZh: string;
  labelEn: string;
  shortLabelZh: string;
  shortLabelEn: string;
  colorToken: 'emerald' | 'sky' | 'amber' | 'rose';
}

export const ALL_DIFFICULTY_GRADES: readonly DifficultyGrade[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
] as const;

export const DIFFICULTY_TIERS: readonly DifficultyTierMeta[] = [
  {
    id: 'beginner',
    min: 1,
    max: 2,
    rangeLabelZh: '1–2 级',
    rangeLabelEn: 'Grades 1–2',
    labelZh: '1–2 级 启蒙',
    labelEn: 'Grades 1–2 Beginner',
    shortLabelZh: '启蒙',
    shortLabelEn: 'Beginner',
    colorToken: 'emerald',
  },
  {
    id: 'intermediate',
    min: 3,
    max: 5,
    rangeLabelZh: '3–5 级',
    rangeLabelEn: 'Grades 3–5',
    labelZh: '3–5 级 初中级',
    labelEn: 'Grades 3–5 Intermediate',
    shortLabelZh: '初中级',
    shortLabelEn: 'Intermediate',
    colorToken: 'sky',
  },
  {
    id: 'advanced',
    min: 6,
    max: 8,
    rangeLabelZh: '6–8 级',
    rangeLabelEn: 'Grades 6–8',
    labelZh: '6–8 级 中高级',
    labelEn: 'Grades 6–8 Advanced',
    shortLabelZh: '中高级',
    shortLabelEn: 'Advanced',
    colorToken: 'amber',
  },
  {
    id: 'virtuoso',
    min: 9,
    max: 10,
    rangeLabelZh: '9–10 级',
    rangeLabelEn: 'Grades 9–10',
    labelZh: '9–10 级 演奏级',
    labelEn: 'Grades 9–10 Virtuoso',
    shortLabelZh: '演奏级',
    shortLabelEn: 'Virtuoso',
    colorToken: 'rose',
  },
] as const;

const GRADE_DESC_ZH: Readonly<Record<DifficultyGrade, string>> = {
  1: '五指手位、基础识谱与单音旋律',
  2: '简单双手配合、移位与基础伴奏型',
  3: '音阶跑动、双手独立性与分句呼吸',
  4: '三度六度双音、踏板衔接与织体层次',
  5: '清晰触键、速度推进与常见调性转换',
  6: '歌唱性旋律、和弦控制与中等技巧挑战',
  7: '丰富织体、宽幅琶音与快速乐句处理',
  8: '高度表现力、复调声部与复杂踏板层次',
  9: '高难炫技音型、爆发力与音乐厅级掌控',
  10: '音乐会演奏家级技术极限与深度诠释',
};

const GRADE_DESC_EN: Readonly<Record<DifficultyGrade, string>> = {
  1: 'Five-finger positions, basic reading, and single-line melodies',
  2: 'Simple two-hand coordination, hand shifts, and basic accompaniment',
  3: 'Scale passages, hand independence, and clear phrasing',
  4: 'Thirds/sixths, pedal transitions, and layered textures',
  5: 'Crisp articulation, faster tempi, and common key changes',
  6: 'Singing tone, chord voicing, and moderate technical demands',
  7: 'Rich textures, wide arpeggios, and agile passagework',
  8: 'Expressive depth, polyphonic voices, and nuanced pedaling',
  9: 'Demanding bravura figures, power, and concert-level control',
  10: 'Concert-virtuoso technique and mature artistic mastery',
};

export function clampDifficultyGrade(value: number): DifficultyGrade {
  const n = Math.round(Number.isFinite(value) ? value : 1);
  if (n <= 1) return 1;
  if (n >= 10) return 10;
  return n as DifficultyGrade;
}

export function getDifficultyTier(grade: DifficultyGrade | number): DifficultyTier {
  const g = clampDifficultyGrade(grade);
  if (g <= 2) return 'beginner';
  if (g <= 5) return 'intermediate';
  if (g <= 8) return 'advanced';
  return 'virtuoso';
}

export function matchesDifficultyTier(
  grade: DifficultyGrade | number,
  tier: DifficultyTier,
): boolean {
  return getDifficultyTier(grade) === tier;
}

export function formatGradeLabel(
  grade: DifficultyGrade | number,
  lang: DifficultyLang = 'zh',
  variant: GradeLabelVariant = 'short',
): string {
  const g = clampDifficultyGrade(grade);
  if (variant === 'full') {
    const tierId = getDifficultyTier(g);
    const tier = DIFFICULTY_TIERS.find((t) => t.id === tierId) ?? DIFFICULTY_TIERS[0];
    return lang === 'en'
      ? `Grade ${g} · ${tier.shortLabelEn}`
      : `${g} 级 · ${tier.shortLabelZh}`;
  }
  return lang === 'en' ? `Grade ${g}` : `${g} 级`;
}

export function getGradeDescription(
  grade: DifficultyGrade | number,
  lang: DifficultyLang = 'zh',
): string {
  const g = clampDifficultyGrade(grade);
  return lang === 'en' ? GRADE_DESC_EN[g] : GRADE_DESC_ZH[g];
}
