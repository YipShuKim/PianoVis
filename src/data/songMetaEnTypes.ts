export interface SongEnglishMeta {
  description: string;
  techniqueFocus: string[];
  eraOrStyle: string;
  year?: string;
  originalLang?: string;
  catalogOpus?: string;
  detailedIntro: string;
  practiceTips: string[];
}

export type SongEnglishMetaMap = Record<string, SongEnglishMeta>;

export type SongEnglishSourceMap = Record<string, Omit<SongEnglishMeta, 'description'>>;
