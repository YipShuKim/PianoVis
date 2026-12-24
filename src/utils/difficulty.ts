import type { DifficultyGrade, DifficultyTier } from '../types/piano';
import {
  resolveAppLanguage,
  type AppLanguage,
  type LanguageLike,
} from '../i18n/config';

export type DifficultyLang = LanguageLike;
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

const TIER_SHORT_LABELS: Readonly<Record<AppLanguage, Readonly<Record<DifficultyTier, string>>>> = {
  'zh-Hans': { beginner: '启蒙', intermediate: '初中级', advanced: '中高级', virtuoso: '演奏级' },
  'zh-Hant': { beginner: '啟蒙', intermediate: '初中級', advanced: '中高級', virtuoso: '演奏級' },
  en: { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced', virtuoso: 'Virtuoso' },
  ja: { beginner: '入門', intermediate: '初中級', advanced: '中上級', virtuoso: '演奏会級' },
  ko: { beginner: '입문', intermediate: '초중급', advanced: '중고급', virtuoso: '연주회급' },
  fr: { beginner: 'Débutant', intermediate: 'Intermédiaire', advanced: 'Avancé', virtuoso: 'Virtuose' },
  de: { beginner: 'Anfänger', intermediate: 'Mittelstufe', advanced: 'Fortgeschritten', virtuoso: 'Virtuos' },
  es: { beginner: 'Inicial', intermediate: 'Intermedio', advanced: 'Avanzado', virtuoso: 'Virtuoso' },
};

const TIER_FULL_LABELS: Readonly<Record<AppLanguage, Readonly<Record<DifficultyTier, string>>>> = {
  'zh-Hans': { beginner: '1–2 级 启蒙', intermediate: '3–5 级 初中级', advanced: '6–8 级 中高级', virtuoso: '9–10 级 演奏级' },
  'zh-Hant': { beginner: '1–2 級 啟蒙', intermediate: '3–5 級 初中級', advanced: '6–8 級 中高級', virtuoso: '9–10 級 演奏級' },
  en: { beginner: 'Grades 1–2 Beginner', intermediate: 'Grades 3–5 Intermediate', advanced: 'Grades 6–8 Advanced', virtuoso: 'Grades 9–10 Virtuoso' },
  ja: { beginner: 'グレード 1–2 入門', intermediate: 'グレード 3–5 初中級', advanced: 'グレード 6–8 中上級', virtuoso: 'グレード 9–10 演奏会級' },
  ko: { beginner: '1–2급 입문', intermediate: '3–5급 초중급', advanced: '6–8급 중고급', virtuoso: '9–10급 연주회급' },
  fr: { beginner: 'Niveaux 1–2 Débutant', intermediate: 'Niveaux 3–5 Intermédiaire', advanced: 'Niveaux 6–8 Avancé', virtuoso: 'Niveaux 9–10 Virtuose' },
  de: { beginner: 'Stufen 1–2 Anfänger', intermediate: 'Stufen 3–5 Mittelstufe', advanced: 'Stufen 6–8 Fortgeschritten', virtuoso: 'Stufen 9–10 Virtuos' },
  es: { beginner: 'Niveles 1–2 Inicial', intermediate: 'Niveles 3–5 Intermedio', advanced: 'Niveles 6–8 Avanzado', virtuoso: 'Niveles 9–10 Virtuoso' },
};

const GRADE_SHORT_FORMATTERS: Readonly<Record<AppLanguage, (g: DifficultyGrade) => string>> = {
  'zh-Hans': (g) => `${g} 级`,
  'zh-Hant': (g) => `${g} 級`,
  en: (g) => `Grade ${g}`,
  ja: (g) => `グレード ${g}`,
  ko: (g) => `${g}급`,
  fr: (g) => `Niveau ${g}`,
  de: (g) => `Stufe ${g}`,
  es: (g) => `Nivel ${g}`,
};

const GRADE_DESC_BY_LANG: Readonly<Record<AppLanguage, Readonly<Record<DifficultyGrade, string>>>> = {
  'zh-Hans': {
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
  },
  'zh-Hant': {
    1: '五指手位、基礎識譜與單音旋律',
    2: '簡單雙手配合、移位與基礎伴奏型',
    3: '音階跑動、雙手獨立性與分句呼吸',
    4: '三度六度雙音、踏板銜接與織體層次',
    5: '清晰觸鍵、速度推進與常見調性轉換',
    6: '歌唱性旋律、和弦控制與中等技巧挑戰',
    7: '豐富織體、寬幅琶音與快速樂句處理',
    8: '高度表現力、複調聲部與複雜踏板層次',
    9: '高難炫技音型、爆發力與音樂廳級掌控',
    10: '音樂會演奏家級技術極限與深度詮釋',
  },
  en: {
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
  },
  ja: {
    1: '5指ポジション、基礎譜読み、単旋律の演奏',
    2: '基礎的な両手協応、ポジション移動、簡単な伴奏',
    3: '音階パッセージ、両手の独立、明確なフレージング',
    4: '3度・6度の重音、ペダルの踏み替え、重層的な書法',
    5: '明瞭なアーティキュレーション、速いテンポ、転調',
    6: '歌うような音色、和音バランス、中級テクニック',
    7: '豊かな響き、広いアルペジオ、軽快なパッセージ',
    8: '深い表現力、ポリフォニー声部、繊細なペダリング',
    9: '高度な技巧、力強い表現、演奏会レベルの制御',
    10: 'コンサート・ヴィルトゥオーゾ級の技巧と成熟した解釈',
  },
  ko: {
    1: '다섯 손가락 포지션, 기초 독보, 단선율 연주',
    2: '간단한 양손 협응, 포지션 이동, 기초 반주',
    3: '음계 패시지, 양손 독립성, 분명한 프레이징',
    4: '3도·6도 겹음, 페달 연결, 층위 있는 텍스처',
    5: '명료한 아티큘레이션, 빠른 템포, 잦은 전조',
    6: '노래하는 음색, 화음 보이싱, 중급 기교',
    7: '풍성한 음향, 넓은 아르페지오, 민첩한 패시지',
    8: '깊은 표현력, 다성부 처리, 섬세한 페달링',
    9: '고난도 기교, 힘과 통제력, 연주회 수준 완성도',
    10: '콘서트 비르투오소급 기교와 성숙한 예술적 해석',
  },
  fr: {
    1: 'Positions à cinq doigts, lecture de base et mélodies simples',
    2: 'Coordination simple des deux mains, déplacements et accompagnement de base',
    3: 'Gammes, indépendance des mains et phrasé clair',
    4: 'Tierces et sixtes, transitions de pédale et textures superposées',
    5: 'Articulation précise, tempi plus rapides et modulations courantes',
    6: 'Sonorité chantante, équilibre des accords et exigences techniques moyennes',
    7: 'Textures riches, arpèges larges et traits agiles',
    8: 'Profondeur expressive, polyphonie et pédalisation nuancée',
    9: 'Traits de bravoure exigeants, puissance et maîtrise de concert',
    10: 'Technique de virtuose de concert et maîtrise artistique accomplie',
  },
  de: {
    1: 'Fünffingerlagen, Grundkenntnisse im Notenlesen und einstimmige Melodien',
    2: 'Einfache Koordination beider Hände, Lagenwechsel und Grundbegleitung',
    3: 'Tonleitern, Unabhängigkeit der Hände und klare Phrasierung',
    4: 'Terzen und Sexten, Pedalwechsel und mehrschichtige Satztechnik',
    5: 'Präzise Artikulation, schnelleres Tempo und häufige Tonartwechsel',
    6: 'Gesanglicher Ton, Akkordbalance und mittlere technische Anforderungen',
    7: 'Reiche Strukturen, weite Arpeggien und agile Passagen',
    8: 'Ausdruckstiefe, polyphone Stimmen und nuanciertes Pedalspiel',
    9: 'Anspruchsvolle Bravourfiguren, Kraft und Konzertreife',
    10: 'Konzertvirtuose Technik und reife künstlerische Meisterschaft',
  },
  es: {
    1: 'Posiciones de cinco dedos, lectura básica y melodías sencillas',
    2: 'Coordinación básica de ambas manos, cambios de posición y acompañamiento',
    3: 'Escalas, independencia de manos y fraseo claro',
    4: 'Terceras y sextas, transiciones de pedal y texturas en capas',
    5: 'Articulación nítida, tempi más rápidos y cambios de tonalidad',
    6: 'Sonido cantabile, equilibrio de acordes y técnica intermedia',
    7: 'Texturas ricas, arpegios amplios y pasajes ágiles',
    8: 'Profundidad expresiva, voces polifónicas y pedalización matizada',
    9: 'Figuras de bravura exigentes, potencia y control de concierto',
    10: 'Técnica de virtuoso de concierto y dominio artístico pleno',
  },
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

export function getDifficultyTierLabel(
  tier: DifficultyTier,
  lang: DifficultyLang = 'zh-Hans',
  variant: GradeLabelVariant = 'full',
): string {
  const resolved = resolveAppLanguage(lang);
  return variant === 'short'
    ? TIER_SHORT_LABELS[resolved][tier]
    : TIER_FULL_LABELS[resolved][tier];
}

export function formatGradeLabel(
  grade: DifficultyGrade | number,
  lang: DifficultyLang = 'zh-Hans',
  variant: GradeLabelVariant = 'short',
): string {
  const g = clampDifficultyGrade(grade);
  const resolved = resolveAppLanguage(lang);
  const shortText = GRADE_SHORT_FORMATTERS[resolved](g);
  if (variant === 'full') {
    const tierId = getDifficultyTier(g);
    return `${shortText} · ${TIER_SHORT_LABELS[resolved][tierId]}`;
  }
  return shortText;
}

export function getGradeDescription(
  grade: DifficultyGrade | number,
  lang: DifficultyLang = 'zh-Hans',
): string {
  const g = clampDifficultyGrade(grade);
  const resolved = resolveAppLanguage(lang);
  return GRADE_DESC_BY_LANG[resolved][g];
}
