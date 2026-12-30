import { useEffect, useState } from 'react';
import { usesEnglishSongMeta, type LanguageLike } from '../i18n/config';
import type { SongEnglishMetaMap } from './songMetaEnTypes';

let cachedEnMeta: SongEnglishMetaMap | null = null;
let pendingPromise: Promise<SongEnglishMetaMap> | null = null;

/**
 * Lazily loads the consolidated English song metadata bundle once on demand
 * when using English metadata (`en`, `ja`, `ko`, `fr`, `de`, `es`), keeping Chinese bundles free of extra bytes.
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
 * React hook returning the English song metadata map for non-Chinese locales
 * (loaded lazily and cached globally), or `null` while in Chinese mode or loading.
 */
export function useEnglishSongMeta(lang: LanguageLike): SongEnglishMetaMap | null {
  const needsEn = usesEnglishSongMeta(lang);
  const [metaMap, setMetaMap] = useState<SongEnglishMetaMap | null>(() =>
    needsEn ? cachedEnMeta : null,
  );

  useEffect(() => {
    if (!needsEn) return;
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
  }, [needsEn]);

  return needsEn ? metaMap : null;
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
  '格伦达·奥斯汀': 'Glenda Austin',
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
  '传统英国歌谣': 'Traditional English Air',
  '法裔加拿大传统民谣': 'Traditional French-Canadian Folk Song',
  '传统美国民谣': 'Traditional American Folk Song',
  '路德维希·范·贝多芬': 'Ludwig van Beethoven',
  '费迪南德·拜厄': 'Ferdinand Beyer',
  '尤菲米娅·艾伦': 'Euphemia Allen',
  '阿尔坎杰洛·科雷利': 'Arcangelo Corelli',
  '传统英格兰圣诞颂歌': 'Traditional English Carol',
  '传统圣诞颂歌': 'Traditional Christmas Carol',
  '格奥尔格·弗里德里希·亨德尔': 'George Frideric Handel',
  '约瑟夫·海顿': 'Joseph Haydn',
  '传统英格兰民谣': 'Traditional English Ballad',
  '传统德国民谣': 'Traditional German Folk Song',
  '托马斯·海恩斯·贝利': 'Thomas Haynes Bayly',
  '传统美国童谣': 'Traditional American Folk Song',
  '沃尔夫冈·阿马德乌斯·莫扎特': 'Wolfgang Amadeus Mozart',
  '传统日本民谣': 'Traditional Japanese Folk Song',
  '斯蒂芬·福斯特': 'Stephen Foster',
  '伊格纳茨·普莱耶尔': 'Ignaz Pleyel',
  '传统美国灵歌': 'Traditional American Spiritual',
  '传统英格兰童谣': 'Traditional English Nursery Rhyme',
  '传统法国古典歌谣': 'Traditional French Air',
  '传统瑞典民谣': 'Traditional Swedish Folk Song',
  '丹尼尔·戈特洛布·蒂尔克': 'Daniel Gottlob Türk',
  '传统英格兰诺森布里亚民谣': 'Traditional Northumbrian Folk Song',
  '传统美国福音进行曲': 'Traditional American Gospel Hymn',
  '林海': 'Lin Hai',
  '神秘园': 'Secret Garden',
  '喜多郎': 'Kitaro',
  '斯科特·乔普林': 'Scott Joplin',
  '柏大辅': 'KASHIWA Daisuke',
  '披头士乐队': 'The Beatles',
  '埃尔顿·约翰': 'Elton John',
  '比利·乔尔': 'Billy Joel',
  '酷玩乐队': 'Coldplay',
  '艾丽西亚·凯斯': 'Alicia Keys',
  '西蒙与加芬克尔': 'Simon & Garfunkel',
  '阿黛尔': 'Adele',
  '艾德·希兰': 'Ed Sheeran',
  '布鲁诺·马尔斯': 'Bruno Mars',
  '泰勒·斯威夫特': 'Taylor Swift',
  '比莉·艾利什': 'Billie Eilish',
  '柳爽': 'Liu Shuang',
  '劳尔·迪·布拉西奥': 'Raúl di Blasio',
  '多梅尼科·斯卡拉蒂': 'Domenico Scarlatti',
  '斯卡拉蒂': 'Domenico Scarlatti',
  '拉莫': 'Jean-Philippe Rameau',
  '让-菲利普·拉莫': 'Jean-Philippe Rameau',
  '亨德尔': 'George Frideric Handel',
  '万哈尔': 'Johann Baptist Vanhal',
  '斯特里鲍格': 'Louis Streabbog',
  '普莱耶尔': 'Ignaz Pleyel',
  '米勒': 'August Eberhard Müller',
  'C.P.E. 巴赫': 'Carl Philipp Emanuel Bach',
  '莫什科夫斯基': 'Moritz Moszkowski',
  '邦德乐团': 'Bond',
  '班得瑞': 'Bandari',
  '雅尼': 'Yanni',
  '凯文·科恩': 'Kevin Kern',
  '布莱恩·克莱恩': 'Brian Crain',
  '乔治·温斯顿': 'George Winston',
  '高至豪': 'Pianoboy',
  '阿南亮子': 'Anan Ryoko',
  '奥拉维尔·阿纳尔兹': 'Ólafur Arnalds',
  '马克斯·里希特': 'Max Richter',
  '乔恩·施密特': 'Jon Schmidt',
  '乔治·格什温': 'George Gershwin',
  '阿斯托尔·皮亚佐拉': 'Astor Piazzolla',
  '戴安娜·邦切娃': 'Diana Boncheva',
  '吴金黛': 'Wu Chin-tai',
  '范宗沛': 'Fan Tsung-pei',
  '约翰·鲍威尔': 'John Powell',
  '艾伦·曼肯': 'Alan Menken',
  '詹姆斯·霍纳': 'James Horner',
  '尼古拉·皮奥瓦尼': 'Nicola Piovani',
  '斯蒂芬·沃贝克': 'Stephen Warbeck',
  '霍华德·肖': 'Howard Shore',
  '安妮·伦诺克斯': 'Annie Lennox',
  '布鲁诺·库莱斯': 'Bruno Coulais',
  '格伦·汉萨德': 'Glen Hansard',
  'A·R·拉赫曼': 'A. R. Rahman',
  '山姆·史密斯': 'Sam Smith',
  '路德维希·戈兰松': 'Ludwig Göransson',
  '肯德里克·拉马尔': 'Kendrick Lamar',
  '克雷格·阿姆斯特朗': 'Craig Armstrong',
  '克里斯汀·安德森-洛佩兹': 'Kristen Anderson-Lopez',
  '罗伯特·洛佩兹': 'Robert Lopez',
  '特伦特·雷兹诺': 'Trent Reznor',
  '乔恩·巴蒂斯特': 'Jon Batiste',
  '约翰·威廉姆斯': 'John Williams',
  '詹姆斯·汉尼根': 'James Hannigan',
  '爱德华·埃尔加': 'Edward Elgar',
  '乔治·比才': 'Georges Bizet',
  '卡尔·泰克': 'Carl Teike',
  '约瑟夫·弗朗茨·瓦格纳': 'J. F. Wagner',
  '传统进行曲': 'Traditional March',
  '帕斯夸尔·马奎纳': 'Pascual Marquina',
  '雅克·奥芬巴赫': 'Jacques Offenbach',
  '焦阿基诺·罗西尼': 'Gioachino Rossini',
  '格拉纳多斯': 'Enrique Granados',
  '莱昂·耶塞尔': 'Léon Jessel',
  '理查德·瓦格纳': 'Richard Wagner',
  '古斯塔夫·霍尔斯特': 'Gustav Holst',
  '沃洛多斯': 'Arcadi Volodos',
  '埃尼奥·莫里康内': 'Ennio Morricone',
  '圣桑': 'Camille Saint-Saëns',
  '白日梦': 'The Daydream',
  '萨姆·史密斯': 'Sam Smith',
  '蒙蒂·诺曼': 'Monty Norman',
  '拉罗·施夫林': 'Lalo Schifrin',
  '马修·怀尔德': 'Matthew Wilder',
  '林-曼努尔·米兰达': 'Lin-Manuel Miranda',
  '阿梅代奥·托马西': 'Amedeo Tommasi',
  '路德维科·伊诺第': 'Ludovico Einaudi',
  '弗朗茨·格鲁伯': 'Franz Xaver Gruber',
  '莫文蔚': 'Karen Mok',
  '李旭昊': 'Li Xuhao',
  '联合军乐团创作室': 'Joint Military Band Studio',
  '黄龄': 'Huang Ling',
  '触手猴': 'marasy',
};

const CJK_RE = /[\u4e00-\u9fff]/;

/**
 * Formats a composer string cleanly for the active UI language.
 * In `en` mode, removes leading Chinese names/annotations so zero CJK remains.
 */
export function formatComposerForLang(composer: string, lang: LanguageLike): string {
  const trimmed = composer.trim();
  if (!trimmed || !usesEnglishSongMeta(lang)) return trimmed;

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
  汉语: 'Chinese (Mandarin)',
  中文: 'Chinese (Mandarin)',
  国语: 'Chinese (Mandarin)',
  普通话: 'Chinese (Mandarin)',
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
  瑞典语: 'Swedish',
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
