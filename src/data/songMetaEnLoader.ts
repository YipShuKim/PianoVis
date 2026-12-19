import { useEffect, useState } from 'react';
import type { AppLanguage } from '../i18n';
import type { SongEnglishMetaMap } from './songMetaEnTypes';

let cachedEnMeta: SongEnglishMetaMap | null = null;
let pendingPromise: Promise<SongEnglishMetaMap> | null = null;

/**
 * Lazily loads the consolidated English song metadata bundle once on demand
 * when `lang === 'en'`, keeping the default Chinese bundle free of extra bytes.
 */
export function loadEnglishSongMeta(): Promise<SongEnglishMetaMap> {
  if (cachedEnMeta) return Promise.resolve(cachedEnMeta);
  if (!pendingPromise) {
    pendingPromise = import('./songMetaEn')
      .then((mod) => {
        cachedEnMeta = mod.SONG_META_EN;
        return mod.SONG_META_EN;
      })
      .catch((err) => {
        pendingPromise = null;
        throw err;
      });
  }
  return pendingPromise;
}

/**
 * React hook returning the English song metadata map when `lang === 'en'`
 * (loaded lazily and cached globally), or `null` while in Chinese mode or loading.
 */
export function useEnglishSongMeta(lang: AppLanguage): SongEnglishMetaMap | null {
  const [metaMap, setMetaMap] = useState<SongEnglishMetaMap | null>(() =>
    lang === 'en' ? cachedEnMeta : null,
  );

  useEffect(() => {
    if (lang !== 'en') return;
    if (cachedEnMeta) {
      setMetaMap(cachedEnMeta);
      return;
    }
    let active = true;
    loadEnglishSongMeta()
      .then((loaded) => {
        if (active) setMetaMap(loaded);
      })
      .catch(() => {
        // Silently retain fallback strings if dynamic import fails offline
      });
    return () => {
      active = false;
    };
  }, [lang]);

  return lang === 'en' ? metaMap : null;
}

const KNOWN_COMPOSER_EN: Readonly<Record<string, string>> = {
  '詹姆斯·皮尔庞特': 'James Lord Pierpont',
  '希尔姐妹': 'Mildred & Patty Hill',
  '传统节庆民歌': 'Traditional Holiday Song',
  '传统法国民谣': 'Traditional French Folk Song',
  '英格兰传统民谣': 'Traditional English Folk Song',
  '意大利传统民歌': 'Traditional Italian Folk Song',
  '传统民歌': 'Traditional Folk Song',
  '民谣': 'Traditional Folk Song',
  '儿歌': 'Traditional Children\'s Song',
  '周杰伦': 'Jay Chou',
  '林俊杰': 'JJ Lin',
  '陈奕迅': 'Eason Chan',
  '邓丽君': 'Teresa Teng',
  '许嵩': 'Xu Song',
  '王菲': 'Faye Wong',
  '梁静茹': 'Fish Leong',
  '薛之谦': 'Joker Xue',
  '林宥嘉': 'Yoga Lin',
  '刘德华': 'Andy Lau',
  '张宇': 'Phil Chang',
  '蔡依林': 'Jolin Tsai',
  '张杰': 'Jason Zhang',
  '张学友': 'Jacky Cheung',
  '张惠妹': 'A-Mei',
  '李健': 'Li Jian',
  '刘若英': 'Rene Liu',
  '张靓颖': 'Jane Zhang',
  '田馥甄': 'Hebe Tien',
  '张信哲': 'Jeff Chang',
  '李荣浩': 'Li Ronghao',
  '五月天': 'Mayday',
  '王力宏': 'Wang Leehom',
  '毛不易': 'Mao Buyi',
  '孙燕姿': 'Stefanie Sun',
  '陶喆': 'David Tao',
  '张碧晨': 'Diamond Zhang',
  '石进': 'Shi Jin',
  '坂本龙一': 'Ryuichi Sakamoto',
  '久石让': 'Joe Hisaishi',
  '木村弓': 'Yumi Kimura',
  '李闰珉': 'Yiruma',
  '理查德·克莱德曼': 'Richard Clayderman',
  '保罗·德·塞内维尔': 'Paul de Senneville',
  '汉斯·季默': 'Hans Zimmer',
  '卢多维科·艾奥迪': 'Ludovico Einaudi',
  '扬·提尔森': 'Yann Tiersen',
  '野田洋次郎': 'Yojiro Noda',
  '高梨康治': 'Yasuharu Takanashi',
  '増田俊郎': 'Toshio Masuda',
  '増田俊郎 / 高梨康治': 'Toshio Masuda / Yasuharu Takanashi',
  '高梨康治 / 増田俊郎': 'Yasuharu Takanashi / Toshio Masuda',
  'TK from 凛として時雨': 'TK from Ling tosite sigure',
  '肖邦': 'Frédéric Chopin',
  '贝多芬': 'Ludwig van Beethoven',
  '莫扎特': 'Wolfgang Amadeus Mozart',
  '巴赫': 'Johann Sebastian Bach',
  '佩措尔德': 'Christian Petzold',
  '帕赫贝尔': 'Johann Pachelbel',
  '李斯特': 'Franz Liszt',
  '舒伯特': 'Franz Schubert',
  '舒曼': 'Robert Schumann',
  '柴可夫斯基': 'Pyotr Ilyich Tchaikovsky',
  '勃拉姆斯': 'Johannes Brahms',
  '拉赫玛尼诺夫': 'Sergei Rachmaninoff',
  '德彪西': 'Claude Debussy',
  '拉威尔': 'Maurice Ravel',
  '萨蒂': 'Erik Satie',
  '格里格': 'Edvard Grieg',
  '门德尔松': 'Felix Mendelssohn',
  '克莱门蒂': 'Muzio Clementi',
  '穆索尔斯基': 'Modest Mussorgsky',
  '辛丁': 'Christian Sinding',
  '阿尔贝尼兹': 'Isaac Albéniz',
  '乔普林': 'Scott Joplin',
  '拜厄': 'Ferdinand Beyer',
  '哈农': 'Charles-Louis Hanon',
  '车尔尼': 'Carl Czerny',
  '布格缪勒': 'Friedrich Burgmüller',
  '里姆斯基-科萨科夫': 'Nikolai Rimsky-Korsakov',
  '亨德尔 / 哈尔沃森': 'Handel / Halvorsen',
  '莱翁托维奇': 'Mykola Leontovych',
  '倪椤': 'Luo Ni',
  '何占豪 / 陈钢': 'He Zhanhao / Chen Gang',
  '冯曦妤': 'Fiona Fung',
  '邓紫棋': 'G.E.M.',
  '周深': 'Zhou Shen',
  '张国荣': 'Leslie Cheung',
  '马克西姆': 'Maksim Mrvica',
  '圣-桑': 'Camille Saint-Saëns',
  '库劳': 'Friedrich Kuhlau',
};

const CJK_RE = /[\u4e00-\u9fff]/;

/**
 * Formats a composer string cleanly for the active UI language.
 * In `en` mode, removes leading Chinese names/annotations so zero CJK remains.
 */
export function formatComposerForLang(composer: string, lang: AppLanguage): string {
  const trimmed = composer.trim();
  if (!trimmed || lang !== 'en') return trimmed;

  if (!CJK_RE.test(trimmed)) return trimmed;

  const exact = KNOWN_COMPOSER_EN[trimmed];
  if (exact) return exact;

  // Handle "中文名 English Name" pattern (e.g. "周杰伦 Jay Chou" -> "Jay Chou",
  // "米尔德里德 & 帕蒂·希尔 Mildred & Patty Hill" -> "Mildred & Patty Hill").
  const bilingualMatch = trimmed.match(
    /^[\u4e00-\u9fff][\u4e00-\u9fff·/&()\s-]*?\s+([A-Za-zÀ-ÿ0-9].*)$/,
  );
  if (bilingualMatch) {
    const candidate = bilingualMatch[1]
      .replace(/[\u4e00-\u9fff（）【】、，。；：]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (candidate && !CJK_RE.test(candidate)) return candidate;
  }

  // Handle "中文名（English Name）" pattern.
  const parenMatch = trimmed.match(/\(([^)]+)\)|（([^）]+)）/);
  const inside = (parenMatch?.[1] ?? parenMatch?.[2] ?? '').trim();
  if (inside && !CJK_RE.test(inside) && /[A-Za-z]/.test(inside)) {
    return inside;
  }

  // Split slash-separated collaborators and translate each part.
  if (trimmed.includes('/')) {
    const parts = trimmed
      .split('/')
      .map((p) => formatComposerForLang(p.trim(), 'en'))
      .filter((p) => p && !CJK_RE.test(p));
    if (parts.length > 0) return parts.join(' / ');
  }

  // Fallback: translate any known Chinese token substrings or strip CJK cleanly.
  let out = trimmed;
  for (const [zh, en] of Object.entries(KNOWN_COMPOSER_EN)) {
    if (out.includes(zh)) {
      out = out.split(zh).join(en);
    }
  }
  const cleaned = out
    .replace(/[\u4e00-\u9fff·（）【】、，。；：]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^(?:[&/,-]\s*)+/, '')
    .replace(/(?:\s*[&/,-])+$/, '')
    .replace(/\s*&\s*&\s*/g, ' & ')
    .replace(/\s*\/\s*\/\s*/g, ' / ')
    .trim();
  return cleaned || 'Traditional / Arrangement';
}

const ORIGINAL_LANG_MAP: Readonly<Record<string, string>> = {
  汉语: 'Mandarin Chinese',
  中文: 'Chinese',
  国语: 'Mandarin Chinese',
  普通话: 'Mandarin Chinese',
  粤语: 'Cantonese',
  英语: 'English',
  法语: 'French',
  德语: 'German',
  意大利语: 'Italian',
  拉丁语: 'Latin',
  俄语: 'Russian',
  乌克兰语: 'Ukrainian',
  西班牙语: 'Spanish',
  日语: 'Japanese',
  韩语: 'Korean',
  波兰语: 'Polish',
  挪威语: 'Norwegian',
  纯音乐: 'Instrumental',
  器乐: 'Instrumental',
};

/** Translates `names.originalLang` descriptors into clean English with zero CJK. */
export function translateOriginalLangToEn(originalLang?: string): string | undefined {
  if (!originalLang) return undefined;
  const trimmed = originalLang.trim();
  if (!trimmed) return undefined;
  if (!CJK_RE.test(trimmed)) return trimmed;

  const exact = ORIGINAL_LANG_MAP[trimmed];
  if (exact) return exact;

  // Handle compound strings like "意大利语 / 德语" or "汉语（粤语原版《明年今日》）".
  if (trimmed.includes(' / ')) {
    const parts = trimmed
      .split(' / ')
      .map((part) => translateOriginalLangToEn(part) ?? '')
      .filter(Boolean);
    if (parts.length > 0 && parts.every((p) => !CJK_RE.test(p))) {
      return parts.join(' / ');
    }
  }

  const hits: string[] = [];
  if (trimmed.includes('粤语')) hits.push('Cantonese');
  if (trimmed.includes('汉语') || trimmed.includes('国语') || trimmed.includes('中文')) hits.push('Mandarin');
  if (trimmed.includes('英语')) hits.push('English');
  if (trimmed.includes('法语')) hits.push('French');
  if (trimmed.includes('德语')) hits.push('German');
  if (trimmed.includes('意大利语')) hits.push('Italian');
  if (trimmed.includes('拉丁语')) hits.push('Latin');
  if (trimmed.includes('俄语')) hits.push('Russian');
  if (trimmed.includes('日语')) hits.push('Japanese');
  if (trimmed.includes('韩语')) hits.push('Korean');
  if (hits.length > 0) return hits.join(' / ');

  return 'Original';
}
