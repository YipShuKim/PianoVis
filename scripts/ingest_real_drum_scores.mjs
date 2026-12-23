#!/usr/bin/env node
/**
 * Builds the PianoVis real open-source drum repertoire from verified external
 * public scores and professional human drum recordings:
 *   - jitashe.org full-band AlphaTab GTP tabs (Chinese rock/pop & crossover)
 *   - thewildwestmidis/midis (multi-track GM Channel 10 rock/pop/OST/classical)
 *   - bitmidi.com (selected orchestral percussion MIDI)
 *   - magenta/groove-midi-dataset (CC BY 4.0 real drummer recordings)
 *   - jkobti/stickflow-drum-patterns (CC0-1.0 MusicXML grooves/rudiments/fills)
 *
 * Usage:
 *   DRUM_SOURCES_DIR=<cache-dir> node scripts/ingest_real_drum_scores.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DRUM_KEY_SIGNATURE,
  isDrumHitOffGrid,
  normalizeDrumScore,
  parseAlphaTabJsonToDrumScore,
  parseMidiToDrumScore,
  parseMusicXmlToDrumScore,
} from './drum_score_parser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = process.env.DRUM_SOURCES_DIR;
if (!SRC_ROOT || !fs.existsSync(SRC_ROOT)) {
  console.error('Set DRUM_SOURCES_DIR to the downloaded external source cache directory.');
  process.exit(1);
}

const DRUM_SCORES_DIR = path.join(ROOT, 'public', 'drum-scores');
const DRUM_CATALOG_DIR = path.join(ROOT, 'src', 'data', 'drums', 'catalog');
const DRUM_META_EN_FILE = path.join(ROOT, 'src', 'data', 'drums', 'drumMetaEn.ts');

const JITASHE_DIR = path.join(SRC_ROOT, 'jitashe');
const TWW_DIR = path.join(SRC_ROOT, 'thewildwestmidis-midis');
const BITMIDI_DIR = path.join(SRC_ROOT, 'bitmidi');
const GMD_DIR = path.join(SRC_ROOT, 'magenta-groove', 'groove');
const STICKFLOW_DIR = path.join(SRC_ROOT, 'stickflow-drum-patterns');

const PIECE_ZH = {
  kick: '底鼓',
  snare: '军鼓',
  rimshot: '鼓边',
  'hihat-closed': '闭镲',
  'hihat-open': '开镲',
  'hihat-pedal': '踩镲踏板',
  'tom-high': '高音通鼓',
  'tom-mid': '中音通鼓',
  'tom-floor': '落地通鼓',
  'crash-left': '左吊镲',
  'crash-right': '右吊镲',
  ride: '叮叮镲',
  'ride-bell': '叮叮镲帽',
};

const PIECE_EN = {
  kick: 'kick drum',
  snare: 'snare drum',
  rimshot: 'cross-stick',
  'hihat-closed': 'closed hi-hat',
  'hihat-open': 'open hi-hat',
  'hihat-pedal': 'pedal hi-hat',
  'tom-high': 'high tom',
  'tom-mid': 'mid tom',
  'tom-floor': 'floor tom',
  'crash-left': 'left crash',
  'crash-right': 'right crash',
  ride: 'ride bow',
  'ride-bell': 'ride bell',
};

const TEMPO_MARK = (bpm) => {
  if (bpm < 66) return 'Adagio 柔板';
  if (bpm < 80) return 'Andante 行板';
  if (bpm < 100) return 'Moderato 中板';
  if (bpm < 120) return 'Allegretto 小快板';
  if (bpm < 146) return 'Allegro 快板';
  if (bpm < 176) return 'Vivace 急快板';
  return 'Presto 急板';
};

const DIFF_LABEL = {
  1: '入门 1 级',
  2: '入门 2 级',
  3: '初级 3 级',
  4: '初级 4 级',
  5: '中级 5 级',
  6: '中级 6 级',
  7: '进阶 7 级',
  8: '进阶 8 级',
  9: '高阶 9 级',
  10: '演奏 10 级',
};

const CAT_ACCENT = {
  pop: '#f59e0b',
  ost: '#38bdf8',
  classical: '#c084fc',
  modern: '#34d399',
  etude: '#fb7185',
  beginner: '#facc15',
};

/**
 * Curated list of authentic open-source drum scores.
 * Every single entry references a real upstream repository and file path.
 */
const MANIFEST = [
  // ================= POP & ROCK (34: 16 Chinese jitashe band tabs + 18 Western classics) =================
  {
    id: 'drm-pop-haikuo-tiankong', slug: 'haikuo-tiankong-drums', category: 'pop', difficulty: 6, pop: 99,
    titleZh: '海阔天空', titleEn: 'Boundless Oceans, Vast Skies', composer: 'Beyond', year: '1993', era: '粤语摇滚抒情',
    style: 'ballad-rock', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/188469/',
    file: '188469.json', focus: ['抒情摇滚重拍', '开闭镲层次', '情绪递进过门'],
  },
  {
    id: 'drm-pop-guanghui-suiyue', slug: 'guanghui-suiyue-drums', category: 'pop', difficulty: 5, pop: 97,
    titleZh: '光辉岁月', titleEn: 'Glorious Years', composer: 'Beyond', year: '1990', era: '经典粤语摇滚',
    style: 'ballad-rock', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/1348395/',
    file: '1348395.json', focus: ['稳健八分律动', '副歌吊镲推进', '通鼓滚奏过门'],
  },
  {
    id: 'drm-pop-buzai-youyu', slug: 'buzai-youyu-drums', category: 'pop', difficulty: 6, pop: 92,
    titleZh: '不再犹豫', titleEn: 'No Longer Hesitating', composer: 'Beyond', year: '1991', era: '粤语硬摇滚',
    style: 'classic-rock', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/173426/',
    file: '173426.json', focus: ['高能驱动节奏', '军鼓反拍切分', '连续吊镲重音'],
  },
  {
    id: 'drm-pop-jay-daoxiang', slug: 'jay-daoxiang-drums', category: 'pop', difficulty: 4, pop: 96,
    titleZh: '稻香', titleEn: 'Rice Field', composer: '周杰伦', year: '2008', era: '华语流行民谣',
    style: 'mandopop', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/1301331/',
    file: '1301331.json', focus: ['轻盈摇摆踩镲', '底鼓切分律动', '松弛反拍控制'],
  },
  {
    id: 'drm-pop-mayday-juejiang', slug: 'mayday-juejiang-drums', category: 'pop', difficulty: 5, pop: 93,
    titleZh: '倔强', titleEn: 'Stubborn', composer: '五月天', year: '2004', era: '华语流行摇滚',
    style: 'pop-rock', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/1404296/',
    file: '1404296.json', focus: ['全乐队总谱配合', '副歌推力过渡', '动态起伏控制'],
  },
  {
    id: 'drm-pop-mayday-turan', slug: 'mayday-turan-drums', category: 'pop', difficulty: 4, pop: 91,
    titleZh: '突然好想你', titleEn: 'Suddenly Missing You', composer: '五月天', year: '2008', era: '抒情摇滚慢歌',
    style: 'ballad-rock', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/19235/',
    file: '19235.json', focus: ['慢板情绪铺垫', '尾奏爆发式推进', '踩镲细节变化'],
  },
  {
    id: 'drm-pop-mayday-ganbei', slug: 'mayday-ganbei-drums', category: 'pop', difficulty: 5, pop: 90,
    titleZh: '干杯', titleEn: 'Cheers', composer: '五月天', year: '2011', era: '励志流行摇滚',
    style: 'pop-rock', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/1406080/',
    file: '1406080.json', focus: ['前奏留白进入', '叮叮镲持续驱动', '段落转折过门'],
  },
  {
    id: 'drm-pop-yekongzhong', slug: 'yekongzhong-drums', category: 'pop', difficulty: 5, pop: 95,
    titleZh: '夜空中最亮的星', titleEn: 'Brightest Star in the Night Sky', composer: '逃跑计划', year: '2011', era: '独立摇滚',
    style: 'indie-rock', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/29108/',
    file: '29108.json', focus: ['四拍稳态底鼓', '简洁明亮军鼓', '层层递进动态'],
  },
  {
    id: 'drm-pop-xuwei-lanlianhua', slug: 'lanlianhua-drums', category: 'pop', difficulty: 5, pop: 94,
    titleZh: '蓝莲花', titleEn: 'Blue Lotus', composer: '许巍', year: '2002', era: '内地经典摇滚',
    style: 'folk-rock', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/1938/',
    file: '1938.json', focus: ['流畅八分踩镲', '副歌饱满通鼓', '宽广呼吸感'],
  },
  {
    id: 'drm-pop-xuwei-cengjing', slug: 'cengjing-de-ni-drums', category: 'pop', difficulty: 6, pop: 92,
    titleZh: '曾经的你', titleEn: 'Once You', composer: '许巍', year: '2004', era: '公路摇滚',
    style: 'folk-rock', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/1925/',
    file: '1925.json', focus: ['紧凑底鼓驱动', '高频吊镲重拍', '长乐句体力分配'],
  },
  {
    id: 'drm-pop-wubai-nuowei', slug: 'nuowei-senlin-drums', category: 'pop', difficulty: 5, pop: 90,
    titleZh: '挪威的森林', titleEn: 'Norwegian Forest', composer: '伍佰 & China Blue', year: '1996', era: '华语蓝调摇滚',
    style: 'blues-rock', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/1724/',
    file: '1724.json', focus: ['慢摇滚拖拽感', '厚重军鼓反拍', '通鼓情绪过渡'],
  },
  {
    id: 'drm-pop-pushu-pingfan', slug: 'pingfan-zhilu-drums', category: 'pop', difficulty: 4, pop: 93,
    titleZh: '平凡之路', titleEn: 'The Ordinary Road', composer: '朴树', year: '2014', era: '民谣流行摇滚',
    style: 'folk-rock', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/56535/',
    file: '56535.json', focus: ['克制脉冲推进', '通鼓低音铺陈', '尾段开阔释放'],
  },
  {
    id: 'drm-pop-heibao-wudi', slug: 'wudi-zirong-drums', category: 'pop', difficulty: 8, pop: 89,
    titleZh: '无地自容', titleEn: 'Nowhere to Hide', composer: '黑豹乐队', year: '1991', era: '重金属摇滚',
    style: 'hard-rock', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/18579/',
    file: '18579.json', focus: ['高速密集击打', '硬核底鼓推进', '爆发力过门'],
  },
  {
    id: 'drm-pop-gem-guangnian', slug: 'gem-guangnian-drums', category: 'pop', difficulty: 5, pop: 94,
    titleZh: '光年之外', titleEn: 'Light Years Away', composer: '邓紫棋', year: '2016', era: '流行电子抒情',
    style: 'pop-ballad', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/1332960/',
    file: '1332960.json', focus: ['空灵前奏进入', '电子感稳健底鼓', '副歌宽阔开镲'],
  },
  {
    id: 'drm-pop-zhaolei-chengdu', slug: 'chengdu-drums', category: 'pop', difficulty: 3, pop: 91,
    titleZh: '成都', titleEn: 'Chengdu', composer: '赵雷', year: '2016', era: '6/8 拍城市民谣',
    style: 'folk-6-8', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/1310026/',
    file: '1310026.json', focus: ['6/8 拍复拍子摇曳', '轻柔敲击铺垫', '克制动态层次'],
  },
  {
    id: 'drm-pop-eason-fukua', slug: 'fukua-drums', category: 'pop', difficulty: 6, pop: 90,
    titleZh: '浮夸', titleEn: 'Exaggerated', composer: '陈奕迅', year: '2005', era: '6/8 拍戏剧摇滚',
    style: 'dramatic-6-8', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/1294743/',
    file: '1294743.json', focus: ['6/8 拍三连音张力', '渐强戏剧爆发', '高潮吊镲齐奏'],
  },

  // Western rock/pop classics from thewildwestmidis/midis
  {
    id: 'drm-pop-queen-bohemian', slug: 'bohemian-rhapsody-drums', category: 'pop', difficulty: 8, pop: 98,
    titleZh: '波西米亚狂想曲', titleEn: 'Bohemian Rhapsody', composer: 'Queen', year: '1975', era: '艺术摇滚歌剧',
    style: 'art-rock', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'Bohemian-Rhapsody-2.mid',
    file: 'Bohemian-Rhapsody-2.mid', maxBeats: 520, focus: ['多段变速转折', '戏剧性通鼓滚奏', '重型摇滚收尾'],
  },
  {
    id: 'drm-pop-mj-billie-jean', slug: 'billie-jean-drums', category: 'pop', difficulty: 5, pop: 98,
    titleZh: 'Billie Jean', titleEn: 'Billie Jean', composer: 'Michael Jackson', year: '1982', era: '流行放克舞曲',
    style: 'pop-funk', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'Michael Jackson - Billie Jean.mid',
    file: 'Michael Jackson - Billie Jean.mid', maxBeats: 560, focus: ['教科书级四拍律动', '精准闭镲颗粒感', '军鼓反拍锁定'],
  },
  {
    id: 'drm-pop-mj-beat-it', slug: 'beat-it-drums', category: 'pop', difficulty: 6, pop: 95,
    titleZh: 'Beat It', titleEn: 'Beat It', composer: 'Michael Jackson', year: '1982', era: '放克硬摇滚',
    style: 'funk-rock', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'Michael Jackson - Beat It.mid',
    file: 'Michael Jackson - Beat It.mid', maxBeats: 600, focus: ['高密度踩镲切换', '底鼓军鼓咬合', '强力开镲重音'],
  },
  {
    id: 'drm-pop-eagles-hotel', slug: 'hotel-california-drums', category: 'pop', difficulty: 6, pop: 96,
    titleZh: '加州旅馆', titleEn: 'Hotel California', composer: 'Eagles', year: '1976', era: '经典西海岸摇滚',
    style: 'classic-rock', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'Hotel-California.mid',
    file: 'Hotel-California.mid', maxBeats: 420, focus: ['慵懒切分底鼓', '柔和叮叮镲线条', '双吉他尾奏配合'],
  },
  {
    id: 'drm-pop-gnr-sweet-child', slug: 'sweet-child-o-mine-drums', category: 'pop', difficulty: 7, pop: 94,
    titleZh: 'Sweet Child O\' Mine', titleEn: 'Sweet Child O\' Mine', composer: 'Guns N\' Roses', year: '1987', era: '硬摇滚经典',
    style: 'hard-rock', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'Guns n Roses - Sweet Child O Mine.mid',
    file: 'Guns n Roses - Sweet Child O Mine.mid', maxBeats: 720, focus: ['标志性开场通鼓', '饱满叮叮镲摇滚', '长solo推进控制'],
  },
  {
    id: 'drm-pop-metallica-sandman', slug: 'enter-sandman-drums', category: 'pop', difficulty: 8, pop: 94,
    titleZh: 'Enter Sandman', titleEn: 'Enter Sandman', composer: 'Metallica', year: '1991', era: '重金属经典',
    style: 'metal', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'Metallica - Enter Sandman.mid',
    file: 'Metallica - Enter Sandman.mid', maxBeats: 680, focus: ['沉重通鼓引子', '高力度吊镲齐击', '紧致底鼓riff同步'],
  },
  {
    id: 'drm-pop-metallica-nothing', slug: 'nothing-else-matters-drums', category: 'pop', difficulty: 5, pop: 91,
    titleZh: 'Nothing Else Matters', titleEn: 'Nothing Else Matters', composer: 'Metallica', year: '1991', era: '6/8 拍摇滚抒情',
    style: 'rock-6-8', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'Metallica - Nothing Else Matters.mid',
    file: 'Metallica - Nothing Else Matters.mid', maxBeats: 480, focus: ['6/8 拍宽广摇摆', '克制动态渐强', '沉稳反拍军鼓'],
  },
  {
    id: 'drm-pop-acdc-highway', slug: 'highway-to-hell-drums', category: 'pop', difficulty: 5, pop: 93,
    titleZh: 'Highway to Hell', titleEn: 'Highway to Hell', composer: 'AC/DC', year: '1979', era: '硬摇滚入门必练',
    style: 'classic-rock', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'ACDC.Highway to Hell K.mid',
    file: 'ACDC.Highway to Hell K.mid', maxBeats: 380, focus: ['极简重锤律动', '精准弱起切入', '坚如磐石的拍感'],
  },
  {
    id: 'drm-pop-nirvana-lithium', slug: 'lithium-drums', category: 'pop', difficulty: 7, pop: 92,
    titleZh: 'Lithium', titleEn: 'Lithium', composer: 'Nirvana', year: '1991', era: '垃圾摇滚 Grunge',
    style: 'grunge', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'Nirvana ~ Lithium - COMPLETE.mid',
    file: 'Nirvana ~ Lithium - COMPLETE.mid', maxBeats: 540, focus: ['主副歌剧烈动静反差', '重拍吊镲连砸', '强力军鼓打击感'],
  },
  {
    id: 'drm-pop-linkin-numb', slug: 'numb-drums', category: 'pop', difficulty: 5, pop: 95,
    titleZh: 'Numb', titleEn: 'Numb', composer: 'Linkin Park', year: '2003', era: '新金属流行摇滚',
    style: 'nu-metal', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'linkin_park-numb.mid',
    file: 'linkin_park-numb.mid', maxBeats: 360, focus: ['切分底鼓与副歌齐奏', '开闭镲反差切换', '简洁有力过门'],
  },
  {
    id: 'drm-pop-greenday-idiot', slug: 'american-idiot-drums', category: 'pop', difficulty: 8, pop: 92,
    titleZh: 'American Idiot', titleEn: 'American Idiot', composer: 'Green Day', year: '2004', era: '高速流行朋克',
    style: 'pop-punk', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'American Idiot - Green Day (Fixed Drums).mid',
    file: 'American Idiot - Green Day (Fixed Drums).mid', maxBeats: 560, focus: ['186 BPM 高速耐力', '紧凑开镲与底鼓', '干脆利落过门'],
  },
  {
    id: 'drm-pop-pinkfloyd-brick', slug: 'another-brick-in-the-wall-drums', category: 'pop', difficulty: 4, pop: 91,
    titleZh: 'Another Brick in the Wall', titleEn: 'Another Brick in the Wall', composer: 'Pink Floyd', year: '1979', era: '迷幻迪斯科摇滚',
    style: 'disco-rock', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'P.FLOYD.Another brick in the wall K.mid',
    file: 'P.FLOYD.Another brick in the wall K.mid', maxBeats: 420, focus: ['四拍踩地迪斯科底鼓', '切分踩镲开合', '极稳律动控制'],
  },
  {
    id: 'drm-pop-oasis-wonderwall', slug: 'wonderwall-drums', category: 'pop', difficulty: 6, pop: 93,
    titleZh: 'Wonderwall', titleEn: 'Wonderwall', composer: 'Oasis', year: '1995', era: '英伦摇滚',
    style: 'britpop', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'OASIS.Wonderwall K.mid',
    file: 'OASIS.Wonderwall K.mid', maxBeats: 400, focus: ['十六分碎拍切分军鼓', '轻快鬼音层次', '第二段骤入律动'],
  },
  {
    id: 'drm-pop-beatles-hey-jude', slug: 'beatles-hey-jude-drums', category: 'pop', difficulty: 4, pop: 96,
    titleZh: 'Hey Jude', titleEn: 'Hey Jude', composer: 'The Beatles', year: '1968', era: '经典流行摇滚',
    style: 'classic-pop', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'THE BEATLES.Hey Jude K.mid',
    file: 'THE BEATLES.Hey Jude K.mid', maxBeats: 360, focus: ['松弛经典摇滚拍感', '尾奏合唱持续驱动', '清晰通鼓加花'],
  },
  {
    id: 'drm-pop-rhcp-californication', slug: 'californication-drums', category: 'pop', difficulty: 7, pop: 93,
    titleZh: 'Californication', titleEn: 'Californication', composer: 'Red Hot Chili Peppers', year: '1999', era: '放克另类摇滚',
    style: 'alt-rock', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'Red Hot Chili Peppers - Californication.mid',
    file: 'Red Hot Chili Peppers - Californication.mid', maxBeats: 580, focus: ['丰富十六分鬼音', '弹性十足底鼓', '细腻军鼓动态'],
  },
  {
    id: 'drm-pop-europe-countdown', slug: 'final-countdown-drums', category: 'pop', difficulty: 6, pop: 90,
    titleZh: 'The Final Countdown', titleEn: 'The Final Countdown', composer: 'Europe', year: '1986', era: '80 年代竞技场摇滚',
    style: 'arena-rock', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'EUROPE.The final countdown K.mid',
    file: 'EUROPE.The final countdown K.mid', maxBeats: 650, focus: ['宏大重拍开场', '强劲八分推动', '清晰金属质感过门'],
  },
  {
    id: 'drm-pop-aha-take-on-me', slug: 'take-on-me-drums', category: 'pop', difficulty: 6, pop: 92,
    titleZh: 'Take On Me', titleEn: 'Take On Me', composer: 'a-ha', year: '1985', era: '合成器流行经典',
    style: 'synth-pop', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'A HA.Take on me  K.mid',
    file: 'A HA.Take on me  K.mid', maxBeats: 650, focus: ['轻快高速踩镲', '利落舞曲反拍', '连贯持久速度感'],
  },
  {
    id: 'drm-pop-whitestripes-seven', slug: 'seven-nation-army-drums', category: 'pop', difficulty: 3, pop: 95,
    titleZh: 'Seven Nation Army', titleEn: 'Seven Nation Army', composer: 'The White Stripes', year: '2003', era: '极简车库摇滚',
    style: 'garage-rock', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'White Stripes - Seven Nation Army .mid',
    file: 'White Stripes - Seven Nation Army .mid', maxBeats: 480, focus: ['入门四拍踩底鼓', '落地通鼓重锤推进', '清晰段落切换'],
  },

  // ================= OST / ANIME / GAME (11: 4 jitashe + 7 thewildwestmidis) =================
  {
    id: 'drm-ost-slam-dunk', slug: 'slam-dunk-drums', category: 'ost', difficulty: 7, pop: 96,
    titleZh: '直到世界的尽头', titleEn: 'Until the World Ends (Slam Dunk)', composer: 'WANDS', year: '1994', era: '灌篮高手经典燃曲',
    style: 'anime-rock', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/12900/',
    file: '12900.json', focus: ['经典日系硬摇滚', '情绪爆炸式过门', '副歌吊镲推进'],
  },
  {
    id: 'drm-ost-cruel-angel', slug: 'cruel-angel-thesis-drums', category: 'ost', difficulty: 7, pop: 97,
    titleZh: '残酷天使的行动纲领', titleEn: 'A Cruel Angel\'s Thesis (EVA)', composer: '佐藤英敏', year: '1995', era: '新世纪福音战士 OP',
    style: 'anime-rock', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/57464/',
    file: '57464.json', focus: ['高燃动漫金属编配', '急促底鼓军鼓咬合', '频繁过门衔接'],
  },
  {
    id: 'drm-ost-blue-bird', slug: 'blue-bird-drums', category: 'ost', difficulty: 8, pop: 95,
    titleZh: '青鸟（Blue Bird）', titleEn: 'Blue Bird (Naruto Shippuden)', composer: '生物股长', year: '2008', era: '火影忍者疾风传 OP',
    style: 'j-rock', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/23476/',
    file: '23476.json', focus: ['疾速十六分踩镲', '通鼓行进加花', '明亮开放副歌'],
  },
  {
    id: 'drm-ost-gurenge', slug: 'gurenge-drums', category: 'ost', difficulty: 8, pop: 96,
    titleZh: '红莲华', titleEn: 'Gurenge (Demon Slayer)', composer: 'LiSA', year: '2019', era: '鬼灭之刃 OP',
    style: 'j-rock', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/1349627/',
    file: '1349627.json', focus: ['高爆发摇滚编配', '双踩感密集底鼓', '丰富吊镲切音'],
  },
  {
    id: 'drm-ost-star-wars', slug: 'star-wars-drums', category: 'ost', difficulty: 7, pop: 95,
    titleZh: '星球大战主题曲', titleEn: 'Star Wars Main Theme', composer: 'John Williams', year: '1977', era: '好莱坞交响电影原声',
    style: 'film-march', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'DECO.Star wars.mid',
    file: 'DECO.Star wars.mid', maxBeats: 380, focus: ['军鼓进行曲滚奏', '宽广铜管齐奏重拍', '三连音英雄号角'],
  },
  {
    id: 'drm-ost-pirates', slug: 'hes-a-pirate-drums', category: 'ost', difficulty: 6, pop: 94,
    titleZh: '加勒比海盗：He\'s a Pirate', titleEn: 'He\'s a Pirate', composer: 'Klaus Badelt / Hans Zimmer', year: '2003', era: '电影冒险主题',
    style: 'adventure-ost', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'Pirates of the Caribbean - He\'s a Pirate (2).mid',
    file: 'Pirates of the Caribbean - He\'s a Pirate (2).mid', maxBeats: 300, focus: ['奔放疾驰进行感', '高速底鼓连击', '戏剧重击收束'],
  },
  {
    id: 'drm-ost-jojo-awaken', slug: 'jojo-awaken-drums', category: 'ost', difficulty: 9, pop: 92,
    titleZh: 'Awaken（柱之男主题）', titleEn: 'Awaken (JoJo\'s Bizarre Adventure)', composer: '岩崎琢', year: '2012', era: '高能电子异域打击',
    style: 'anime-electronic', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'Jojo\'s Bizarre Adventure- Awaken (Pillar Men theme).mid',
    file: 'Jojo\'s Bizarre Adventure- Awaken (Pillar Men theme).mid', maxBeats: 320, focus: ['全鼓件密集对话', '复杂电子切分', '极限速度耐力'],
  },
  {
    id: 'drm-ost-hk-hallownest', slug: 'enter-hallownest-drums', category: 'ost', difficulty: 6, pop: 88,
    titleZh: 'Enter Hallownest', titleEn: 'Enter Hallownest (Hollow Knight)', composer: 'Christopher Larkin', year: '2017', era: '独立游戏交响原声',
    style: 'game-orch', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'Enter Hallownest - Hollow Knight.mid',
    file: 'Enter Hallownest - Hollow Knight.mid', maxBeats: 260, focus: ['高速紧凑律动', '精准通鼓色彩', '管弦层次托底'],
  },
  {
    id: 'drm-ost-hk-nightmare', slug: 'nightmare-king-drums', category: 'ost', difficulty: 9, pop: 90,
    titleZh: 'Nightmare King', titleEn: 'Nightmare King (Hollow Knight)', composer: 'Christopher Larkin', year: '2017', era: '3/4 拍 Boss 战疾速',
    style: 'game-waltz', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'Nightmare King - Hollow Knight.mid',
    file: 'Nightmare King - Hollow Knight.mid', maxBeats: 560, focus: ['高速 3/4 拍律动', '密集重音军鼓', '极高张力推进'],
  },
  {
    id: 'drm-ost-ut-hopes', slug: 'hopes-and-dreams-drums', category: 'ost', difficulty: 7, pop: 93,
    titleZh: 'Hopes and Dreams', titleEn: 'Hopes and Dreams (Undertale)', composer: 'Toby Fox', year: '2015', era: '游戏终战摇滚',
    style: 'game-rock', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'Hopes and Dreams - Undertale (WIP).mid',
    file: 'Hopes and Dreams - Undertale (WIP).mid', maxBeats: 480, focus: ['明快高速摇滚拍', '高频闭镲切换', '燃点齐奏卡拍'],
  },
  {
    id: 'drm-ost-soviet-march', slug: 'soviet-march-drums', category: 'ost', difficulty: 6, pop: 87,
    titleZh: 'Soviet March', titleEn: 'Soviet March', composer: 'James Hannigan', year: '2008', era: '交响进行曲原声',
    style: 'march', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'Soviet March.mid',
    file: 'Soviet March.mid', maxBeats: 360, focus: ['铿锵进行曲军鼓', '重拍吊镲气势', '齐整行进律动'],
  },

  // ================= CLASSICAL & CROSSOVER (6: all with genuine percussion tracks) =================
  {
    id: 'drm-cls-canon-rock', slug: 'canon-rock-drums', category: 'classical', difficulty: 9, pop: 98,
    titleZh: '卡农（摇滚版）', titleEn: 'Canon Rock (Pachelbel)', composer: 'Johann Pachelbel / JerryC', year: '2005', era: '巴洛克摇滚跨界',
    style: 'classical-rock', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/23523/',
    file: '23523.json', focus: ['全鼓件炫技编配', '196 BPM 疾速切分', '华丽通鼓长过门'],
  },
  {
    id: 'drm-cls-croatian-rhapsody', slug: 'croatian-rhapsody-drums', category: 'classical', difficulty: 8, pop: 95,
    titleZh: '克罗地亚狂想曲（摇滚版）', titleEn: 'Croatian Rhapsody (Rock Band)', composer: 'Tonči Huljić / Maksim', year: '2003', era: '现代跨界狂想曲',
    style: 'crossover', sourceKind: 'jitashe', sourceRepo: 'jitashe.org', sourceFile: 'tab/7413/',
    file: '7413.json', focus: ['疾速脉冲踩镲', '钢琴与鼓组强咬合', '史诗级重音推进'],
  },
  {
    id: 'drm-cls-beethoven-virus', slug: 'beethoven-virus-drums', category: 'classical', difficulty: 8, pop: 94,
    titleZh: '贝多芬病毒（悲怆改编）', titleEn: 'Beethoven Virus', composer: 'Ludwig van Beethoven / BanYa', year: '2000', era: '古典电音摇滚',
    style: 'classical-electronic', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'Beethoven Virus (1).mid',
    file: 'Beethoven Virus (1).mid', maxBeats: 300, focus: ['高密度十六分驱动', '强烈反拍切分', '清晰吊镲节点'],
  },
  {
    id: 'drm-cls-radetzky', slug: 'radetzky-march-drums', category: 'classical', difficulty: 5, pop: 91,
    titleZh: '拉德茨基进行曲', titleEn: 'Radetzky March', composer: 'Johann Strauss I', year: '1848', era: '维也纳经典进行曲',
    style: 'march', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'Radetzky-Marsch.mid',
    file: 'Radetzky-Marsch.mid', maxBeats: 520, focus: ['经典小军鼓行进', '底鼓与掌声重拍', '弹性强弱控制'],
  },
  {
    id: 'drm-cls-overture-1812', slug: 'overture-1812-drums', category: 'classical', difficulty: 7, pop: 90,
    titleZh: '1812 序曲', titleEn: '1812 Overture', composer: 'Pyotr Ilyich Tchaikovsky', year: '1880', era: '浪漫主义交响打击',
    style: 'orchestral', sourceKind: 'tww', sourceRepo: 'thewildwestmidis/midis', sourceFile: 'Overture 1812 - Peter Tchaikovsky.mid.mid',
    file: 'Overture 1812 - Peter Tchaikovsky.mid.mid', maxBeats: 820, focus: ['宏大交响打击层次', '极强极弱动态跨度', '军鼓滚奏张力'],
  },
  {
    id: 'drm-cls-bolero', slug: 'bolero-drums', category: 'classical', difficulty: 8, pop: 93,
    titleZh: '波莱罗（Boléro）', titleEn: 'Boléro', composer: 'Maurice Ravel', year: '1928', era: '经典小军鼓渐强巨作',
    style: 'orchestral-ostinato', sourceKind: 'bitmidi', sourceRepo: 'bitmidi.com', sourceFile: 'bolero-3-mid',
    file: 'bolero-3-mid.mid', maxBeats: 1040, focus: ['3/4 拍三连音固定型', '全曲超长平滑渐强', '双臂对称滚奏耐力'],
  },

  // ================= MODERN GROOVES (14: Google Magenta Groove MIDI Dataset, CC BY 4.0) =================
  {
    id: 'drm-mod-gmd-jazz-swing', slug: 'jazz-swing-gmd-drums', category: 'modern', difficulty: 6, pop: 91,
    titleZh: '爵士摇摆实录（4/4 Swing）', titleEn: 'Jazz Swing Session (GMD)', composer: 'Magenta GMD · Drummer 1', year: '2019', era: '真人电鼓实录 · Jazz',
    style: 'jazz', sourceKind: 'gmd', sourceRepo: 'magenta/groove-midi-dataset', sourceFile: 'drummer1/session1/47_jazz_102_beat_4-4.mid',
    file: 'drummer1/session1/47_jazz_102_beat_4-4.mid', feel: 'swing', maxBeats: 128, focus: ['真实叮叮镲摇摆', '左脚踩镲二四拍', '军鼓对话即兴'],
  },
  {
    id: 'drm-mod-gmd-jazz-waltz', slug: 'jazz-waltz-gmd-drums', category: 'modern', difficulty: 6, pop: 85,
    titleZh: '爵士圆舞曲实录（3/4 Jazz）', titleEn: 'Jazz Waltz Session (GMD)', composer: 'Magenta GMD · Drummer 1', year: '2019', era: '真人电鼓实录 · 3/4 Jazz',
    style: 'jazz-waltz', sourceKind: 'gmd', sourceRepo: 'magenta/groove-midi-dataset', sourceFile: 'drummer1/session2/4_jazz_120_beat_3-4.mid',
    file: 'drummer1/session2/4_jazz_120_beat_3-4.mid', feel: 'swing', maxBeats: 96, focus: ['三拍子摇摆律动', '左手comping细腻鬼音', '柔和踏板踩镲'],
  },
  {
    id: 'drm-mod-gmd-jazz-linear', slug: 'jazz-linear-gmd-drums', category: 'modern', difficulty: 8, pop: 84,
    titleZh: '线性爵士实录（Linear Jazz）', titleEn: 'Linear Jazz Session (GMD)', composer: 'Magenta GMD · Drummer 1', year: '2019', era: '真人电鼓实录 · Linear',
    style: 'jazz-linear', sourceKind: 'gmd', sourceRepo: 'magenta/groove-midi-dataset', sourceFile: 'drummer1/session3/5_jazz-linear_128_beat_4-4.mid',
    file: 'drummer1/session3/5_jazz-linear_128_beat_4-4.mid', maxBeats: 128, focus: ['手脚线性交错分布', '真实强弱颗粒对比', '高阶独立性'],
  },
  {
    id: 'drm-mod-gmd-jazz-fusion', slug: 'jazz-fusion-gmd-drums', category: 'modern', difficulty: 8, pop: 86,
    titleZh: '融合爵士实录（Fusion）', titleEn: 'Jazz Fusion Session (GMD)', composer: 'Magenta GMD · Drummer 7', year: '2019', era: '真人电鼓实录 · Fusion',
    style: 'jazz-fusion', sourceKind: 'gmd', sourceRepo: 'magenta/groove-midi-dataset', sourceFile: 'drummer7/session2/115_jazz-fusion_96_beat_4-4.mid',
    file: 'drummer7/session2/115_jazz-fusion_96_beat_4-4.mid', maxBeats: 96, focus: ['切分底鼓与融合军鼓', '细腻镲帽色彩', '灵动律动微调'],
  },
  {
    id: 'drm-mod-gmd-funk', slug: 'funk-pocket-gmd-drums', category: 'modern', difficulty: 6, pop: 92,
    titleZh: '放克律动实录（Funk Pocket）', titleEn: 'Funk Pocket Session (GMD)', composer: 'Magenta GMD · Drummer 8', year: '2019', era: '真人电鼓实录 · Funk',
    style: 'funk', sourceKind: 'gmd', sourceRepo: 'magenta/groove-midi-dataset', sourceFile: 'drummer8/session2/2_funk_92_beat_4-4.mid',
    file: 'drummer8/session2/2_funk_92_beat_4-4.mid', maxBeats: 128, focus: ['紧凑放克口袋感', '密集军鼓鬼音', '精准开闭镲控制'],
  },
  {
    id: 'drm-mod-gmd-purdie', slug: 'purdie-shuffle-gmd-drums', category: 'modern', difficulty: 8, pop: 89,
    titleZh: '半拍曳步实录（Purdie Shuffle）', titleEn: 'Purdie Shuffle Session (GMD)', composer: 'Magenta GMD · Drummer 1', year: '2019', era: '真人电鼓实录 · Shuffle',
    style: 'shuffle', sourceKind: 'gmd', sourceRepo: 'magenta/groove-midi-dataset', sourceFile: 'drummer1/session1/239_funk-purdieshuffle_130_beat_4-4.mid',
    file: 'drummer1/session1/239_funk-purdieshuffle_130_beat_4-4.mid', feel: 'swing', maxBeats: 128, focus: ['三连音鬼音织体', '半速重拍律动', '弹性右手曳步'],
  },
  {
    id: 'drm-mod-gmd-blues', slug: 'blues-shuffle-gmd-drums', category: 'modern', difficulty: 5, pop: 88,
    titleZh: '蓝调曳步实录（Blues Shuffle）', titleEn: 'Blues Shuffle Session (GMD)', composer: 'Magenta GMD · Drummer 5', year: '2019', era: '真人电鼓实录 · Blues',
    style: 'blues', sourceKind: 'gmd', sourceRepo: 'magenta/groove-midi-dataset', sourceFile: 'drummer5/session1/17_blues-shuffle_72_beat_4-4.mid',
    file: 'drummer5/session1/17_blues-shuffle_72_beat_4-4.mid', feel: 'swing', maxBeats: 96, focus: ['慢板蓝调曳步摇摆', '沉稳反拍军鼓', '放松的腕部弹性'],
  },
  {
    id: 'drm-mod-gmd-afrobeat', slug: 'afrobeat-gmd-drums', category: 'modern', difficulty: 7, pop: 84,
    titleZh: '阿非利加律动实录（Afrobeat）', titleEn: 'Afrobeat Session (GMD)', composer: 'Magenta GMD · Drummer 1', year: '2019', era: '真人电鼓实录 · Afrobeat',
    style: 'afrobeat', sourceKind: 'gmd', sourceRepo: 'magenta/groove-midi-dataset', sourceFile: 'drummer1/session3/11_afrobeat_94_beat_4-4.mid',
    file: 'drummer1/session3/11_afrobeat_94_beat_4-4.mid', maxBeats: 128, focus: ['持续踩镲十六分', '错落通鼓与军鼓', '催眠式多声部循环'],
  },
  {
    id: 'drm-mod-gmd-afrocuban', slug: 'afrocuban-bembe-gmd-drums', category: 'modern', difficulty: 8, pop: 82,
    titleZh: '非古贝姆贝实录（Afro-Cuban Bembé）', titleEn: 'Afro-Cuban Bembé (GMD)', composer: 'Magenta GMD · Drummer 1', year: '2019', era: '真人电鼓实录 · Latin',
    style: 'afrocuban', sourceKind: 'gmd', sourceRepo: 'magenta/groove-midi-dataset', sourceFile: 'drummer1/session2/112_afrocuban-bembe_122_beat_4-4.mid',
    file: 'drummer1/session2/112_afrocuban-bembe_122_beat_4-4.mid', maxBeats: 128, focus: ['钟型节奏与通鼓对话', '跨拍切分重音', '拉丁摇曳感'],
  },
  {
    id: 'drm-mod-gmd-latin-merengue', slug: 'venezuelan-merengue-5-8-drums', category: 'modern', difficulty: 8, pop: 80,
    titleZh: '5/8 拍梅伦格实录（Latin 5/8）', titleEn: 'Venezuelan Merengue 5/8 (GMD)', composer: 'Magenta GMD · Drummer 5', year: '2019', era: '真人电鼓实录 · 5/8 奇拍',
    style: 'latin-5-8', sourceKind: 'gmd', sourceRepo: 'magenta/groove-midi-dataset', sourceFile: 'drummer5/session1/8_latin-venezuelan-merengue_162_beat_5-8.mid',
    file: 'drummer5/session1/8_latin-venezuelan-merengue_162_beat_5-8.mid', maxBeats: 80, focus: ['5/8 拍奇拍感', '拉丁重音移位', '右手持续推进'],
  },
  {
    id: 'drm-mod-gmd-secondline', slug: 'neworleans-secondline-gmd-drums', category: 'modern', difficulty: 7, pop: 83,
    titleZh: '新奥尔良第二线实录（Second Line）', titleEn: 'New Orleans Second Line (GMD)', composer: 'Magenta GMD · Drummer 5', year: '2019', era: '真人电鼓实录 · New Orleans',
    style: 'secondline', sourceKind: 'gmd', sourceRepo: 'magenta/groove-midi-dataset', sourceFile: 'drummer5/session2/6_neworleans-secondline_99_beat_4-4.mid',
    file: 'drummer5/session2/6_neworleans-secondline_99_beat_4-4.mid', maxBeats: 128, focus: ['游行式军鼓重音', '标志性底鼓切分', '热烈的摇摆弹性'],
  },
  {
    id: 'drm-mod-gmd-reggae', slug: 'reggae-groove-gmd-drums', category: 'modern', difficulty: 5, pop: 86,
    titleZh: '雷鬼律动实录（Reggae）', titleEn: 'Reggae Session (GMD)', composer: 'Magenta GMD · Drummer 5', year: '2019', era: '真人电鼓实录 · Reggae',
    style: 'reggae', sourceKind: 'gmd', sourceRepo: 'magenta/groove-midi-dataset', sourceFile: 'drummer5/session2/5_reggae_126_beat_4-4.mid',
    file: 'drummer5/session2/5_reggae_126_beat_4-4.mid', maxBeats: 128, focus: ['第三拍重音落点', '敲鼓边与闭镲交错', '宽松向后躺拍'],
  },
  {
    id: 'drm-mod-gmd-motown', slug: 'soul-motown-gmd-drums', category: 'modern', difficulty: 5, pop: 87,
    titleZh: '摩城灵魂乐实录（Motown Soul）', titleEn: 'Motown Soul Session (GMD)', composer: 'Magenta GMD · Drummer 7', year: '2019', era: '真人电鼓实录 · Soul',
    style: 'motown', sourceKind: 'gmd', sourceRepo: 'magenta/groove-midi-dataset', sourceFile: 'drummer7/session2/54_soul-motown_148_beat_4-4.mid',
    file: 'drummer7/session2/54_soul-motown_148_beat_4-4.mid', maxBeats: 128, focus: ['经典四拍军鼓齐击', '轻快推进踩镲', '复古灵魂律动'],
  },
  {
    id: 'drm-mod-gmd-prog-5-4', slug: 'prog-rock-5-4-gmd-drums', category: 'modern', difficulty: 9, pop: 84,
    titleZh: '5/4 拍前卫摇滚实录（Prog 5/4）', titleEn: 'Progressive Rock 5/4 (GMD)', composer: 'Magenta GMD · Drummer 1', year: '2019', era: '真人电鼓实录 · 5/4 奇拍',
    style: 'prog-5-4', sourceKind: 'gmd', sourceRepo: 'magenta/groove-midi-dataset', sourceFile: 'drummer1/session2/111_rock-prog_110_beat_5-4.mid',
    file: 'drummer1/session2/111_rock-prog_110_beat_5-4.mid', maxBeats: 100, focus: ['5/4 拍拍子分组', '高能奇拍过渡', '强力重拍锚定'],
  },

  // ================= ETUDES & RUDIMENTS (10: jkobti/stickflow-drum-patterns CC0-1.0 MusicXML) =================
  {
    id: 'drm-etu-sf-roll-1', slug: 'sf-roll-1-drums', category: 'etude', difficulty: 3, pop: 84,
    titleZh: '基础军鼓滚奏练习 1（Roll 1）', titleEn: 'Snare Roll Study 1', composer: 'StickFlow CC0 Collection', year: '2026', era: 'CC0 MusicXML · 滚奏基本功',
    style: 'rudiment-roll', sourceKind: 'stickflow', sourceRepo: 'jkobti/stickflow-drum-patterns', sourceFile: 'rudiments/xml-rudiment-easy-roll-1.musicxml',
    file: 'rudiments/xml-rudiment-easy-roll-1.musicxml', repeatCount: 8, focus: ['左右手均匀发力', '手腕自然回弹', '时值密度衔接'],
  },
  {
    id: 'drm-etu-sf-roll-3', slug: 'sf-roll-3-drums', category: 'etude', difficulty: 4, pop: 82,
    titleZh: '十六分连击滚奏练习 3（Roll 3）', titleEn: 'Sixteenth Roll Study 3', composer: 'StickFlow CC0 Collection', year: '2026', era: 'CC0 MusicXML · 滚奏基本功',
    style: 'rudiment-roll', sourceKind: 'stickflow', sourceRepo: 'jkobti/stickflow-drum-patterns', sourceFile: 'rudiments/xml-rudiment-easy-roll-3.musicxml',
    file: 'rudiments/xml-rudiment-easy-roll-3.musicxml', repeatCount: 8, focus: ['连续十六分耐力', '双手音色一致', '支点放松控制'],
  },
  {
    id: 'drm-etu-sf-flam', slug: 'sf-flam-drums', category: 'etude', difficulty: 3, pop: 83,
    titleZh: '倚音击打（Flam）', titleEn: 'Flam Rudiment', composer: 'StickFlow CC0 Collection', year: '2026', era: 'CC0 MusicXML · PAS 基本功',
    style: 'rudiment-flam', sourceKind: 'stickflow', sourceRepo: 'jkobti/stickflow-drum-patterns', sourceFile: 'rudiments/xml-rudiment-easy-flam-flam.musicxml',
    file: 'rudiments/xml-rudiment-easy-flam-flam.musicxml', repeatCount: 8, focus: ['高低棒预备落差', '轻重声层次', '交替双手控制'],
  },
  {
    id: 'drm-etu-sf-flam-accent', slug: 'sf-flam-accent-drums', category: 'etude', difficulty: 5, pop: 81,
    titleZh: '重音倚音三连音（Flam Accent）', titleEn: 'Flam Accent', composer: 'StickFlow CC0 Collection', year: '2026', era: 'CC0 MusicXML · PAS 基本功',
    style: 'rudiment-flam', sourceKind: 'stickflow', sourceRepo: 'jkobti/stickflow-drum-patterns', sourceFile: 'rudiments/xml-rudiment-easy-flam-flam-accent.musicxml',
    file: 'rudiments/xml-rudiment-easy-flam-flam-accent.musicxml', repeatCount: 6, focus: ['三连音重音周期', '高举低控交替', '流畅手腕挥动'],
  },
  {
    id: 'drm-etu-sf-flam-tap', slug: 'sf-flam-tap-drums', category: 'etude', difficulty: 5, pop: 80,
    titleZh: '倚音双击（Flam Tap）', titleEn: 'Flam Tap', composer: 'StickFlow CC0 Collection', year: '2026', era: 'CC0 MusicXML · PAS 基本功',
    style: 'rudiment-flam', sourceKind: 'stickflow', sourceRepo: 'jkobti/stickflow-drum-patterns', sourceFile: 'rudiments/xml-rudiment-easy-flam-flam-tap.musicxml',
    file: 'rudiments/xml-rudiment-easy-flam-flam-tap.musicxml', repeatCount: 6, focus: ['倚音衔接自然双击', '控制反弹性起音', '节奏均等稳定'],
  },
  {
    id: 'drm-etu-sf-flam-paradiddle', slug: 'sf-flam-paradiddle-drums', category: 'etude', difficulty: 6, pop: 85,
    titleZh: '倚音复合跳（Flam Paradiddle）', titleEn: 'Flam Paradiddle', composer: 'StickFlow CC0 Collection', year: '2026', era: 'CC0 MusicXML · PAS 基本功',
    style: 'rudiment-flam', sourceKind: 'stickflow', sourceRepo: 'jkobti/stickflow-drum-patterns', sourceFile: 'rudiments/xml-rudiment-easy-flam-flam-paradiddle.musicxml',
    file: 'rudiments/xml-rudiment-easy-flam-flam-paradiddle.musicxml', repeatCount: 6, focus: ['复合跳与倚音结合', '左右手对称换棒', '弱拍收棒预备'],
  },
  {
    id: 'drm-etu-sf-flam-pdd', slug: 'sf-flam-paradiddlediddle-drums', category: 'etude', difficulty: 7, pop: 80,
    titleZh: '倚音双复合跳（Flam Paradiddlediddle）', titleEn: 'Flam Paradiddlediddle', composer: 'StickFlow CC0 Collection', year: '2026', era: 'CC0 MusicXML · PAS 基本功',
    style: 'rudiment-flam', sourceKind: 'stickflow', sourceRepo: 'jkobti/stickflow-drum-patterns', sourceFile: 'rudiments/xml-rudiment-easy-flam-flam-paradiddlediddle.musicxml',
    file: 'rudiments/xml-rudiment-easy-flam-flam-paradiddlediddle.musicxml', repeatCount: 6, focus: ['六连音律动控制', '双击均匀度', '流畅换手'],
  },
  {
    id: 'drm-etu-sf-swiss-triplet', slug: 'sf-swiss-army-triplet-drums', category: 'etude', difficulty: 6, pop: 79,
    titleZh: '瑞士军鼓三连音（Swiss Army Triplet）', titleEn: 'Swiss Army Triplet', composer: 'StickFlow CC0 Collection', year: '2026', era: 'CC0 MusicXML · PAS 基本功',
    style: 'rudiment-flam', sourceKind: 'stickflow', sourceRepo: 'jkobti/stickflow-drum-patterns', sourceFile: 'rudiments/xml-rudiment-easy-flam-swiss-army-triplet.musicxml',
    file: 'rudiments/xml-rudiment-easy-flam-swiss-army-triplet.musicxml', repeatCount: 6, focus: ['单侧连击弹性', '三连音重拍稳定', '军鼓过门语汇'],
  },
  {
    id: 'drm-etu-sf-fill-1bar', slug: 'sf-fill-1bar-toms-drums', category: 'etude', difficulty: 4, pop: 82,
    titleZh: '整小节通鼓过门（1-Bar Fill #10）', titleEn: '1-Bar Tom Fill #10', composer: 'StickFlow CC0 Collection', year: '2026', era: 'CC0 MusicXML · 实用过门',
    style: 'fill-1bar', sourceKind: 'stickflow', sourceRepo: 'jkobti/stickflow-drum-patterns', sourceFile: 'fills/xml-fill-easy-standard-1-bar-10.musicxml',
    file: 'fills/xml-fill-easy-standard-1-bar-10.musicxml', repeatCount: 8, focus: ['军鼓到落地通鼓移动', '十六分过门流畅度', '强拍衔接精准'],
  },
  {
    id: 'drm-etu-sf-bossa-clave', slug: 'sf-bossa-son-clave-drums', category: 'etude', difficulty: 6, pop: 84,
    titleZh: '波萨诺瓦 Son Clave 律动', titleEn: 'Bossa Nova w/ Son Clave', composer: 'StickFlow CC0 Collection', year: '2026', era: 'CC0 MusicXML · 拉丁律动',
    style: 'bossa-etude', sourceKind: 'stickflow', sourceRepo: 'jkobti/stickflow-drum-patterns', sourceFile: 'grooves/xml-groove-medium-bossa-nova-w-son-clave-1.musicxml',
    file: 'grooves/xml-groove-medium-bossa-nova-w-son-clave-1.musicxml', repeatCount: 8, focus: ['巴西波萨底鼓型', '左手 Clave 独立', '轻盈平衡声部'],
  },

  // ================= BEGINNER FOUNDATIONS (8: jkobti/stickflow-drum-patterns CC0-1.0 MusicXML) =================
  {
    id: 'drm-beg-sf-rock-q', slug: 'sf-beginner-quarter-rock-drums', category: 'beginner', difficulty: 1, pop: 92,
    titleZh: '零基础四分音符摇滚律动', titleEn: 'Quarter-Note Rock Feel', composer: 'StickFlow CC0 Collection', year: '2026', era: 'CC0 MusicXML · 启蒙入门',
    style: 'beg-rock-4', sourceKind: 'stickflow', sourceRepo: 'jkobti/stickflow-drum-patterns', sourceFile: 'grooves/xml-groove-easy-rock-1-quarter-note-feels.musicxml',
    file: 'grooves/xml-groove-easy-rock-1-quarter-note-feels.musicxml', repeatCount: 6, focus: ['基础四拍稳定感', '踩镲与底鼓对齐', '二四拍军鼓落点'],
  },
  {
    id: 'drm-beg-sf-rock-8th', slug: 'sf-beginner-eighth-rock-drums', category: 'beginner', difficulty: 1, pop: 94,
    titleZh: '经典八分音符摇滚律动', titleEn: 'Eighth-Note Rock Feel', composer: 'StickFlow CC0 Collection', year: '2026', era: 'CC0 MusicXML · 启蒙入门',
    style: 'beg-rock-8', sourceKind: 'stickflow', sourceRepo: 'jkobti/stickflow-drum-patterns', sourceFile: 'grooves/xml-groove-easy-rock-2-8th-notes-feel.musicxml',
    file: 'grooves/xml-groove-easy-rock-2-8th-notes-feel.musicxml', repeatCount: 6, focus: ['均匀八分踩镲', '手脚同时对齐', '基础流行摇滚框架'],
  },
  {
    id: 'drm-beg-sf-rock-16th', slug: 'sf-beginner-sixteenth-rock-drums', category: 'beginner', difficulty: 2, pop: 88,
    titleZh: '初识十六分音符踩镲律动', titleEn: 'Sixteenth-Note Rock Feel', composer: 'StickFlow CC0 Collection', year: '2026', era: 'CC0 MusicXML · 启蒙入门',
    style: 'beg-rock-16', sourceKind: 'stickflow', sourceRepo: 'jkobti/stickflow-drum-patterns', sourceFile: 'grooves/xml-groove-easy-rock-3-16th-notes-feel.musicxml',
    file: 'grooves/xml-groove-easy-rock-3-16th-notes-feel.musicxml', repeatCount: 6, focus: ['细腻十六分踩镲', '右手轻重节奏感', '稳健底鼓反拍'],
  },
  {
    id: 'drm-beg-sf-rock-4', slug: 'sf-beginner-rock-variation-4-drums', category: 'beginner', difficulty: 2, pop: 85,
    titleZh: '基础摇滚节奏变化练习 4', titleEn: 'Easy Rock Groove #4', composer: 'StickFlow CC0 Collection', year: '2026', era: 'CC0 MusicXML · 启蒙入门',
    style: 'beg-rock-var', sourceKind: 'stickflow', sourceRepo: 'jkobti/stickflow-drum-patterns', sourceFile: 'grooves/xml-groove-easy-rock-4.musicxml',
    file: 'grooves/xml-groove-easy-rock-4.musicxml', repeatCount: 6, focus: ['底鼓位置变换', '双手稳态支撑', '呼吸感练习'],
  },
  {
    id: 'drm-beg-sf-offbeat', slug: 'sf-beginner-offbeat-feel-drums', category: 'beginner', difficulty: 2, pop: 83,
    titleZh: '反拍律动入门练习', titleEn: 'Off-Beat Feel Study', composer: 'StickFlow CC0 Collection', year: '2026', era: 'CC0 MusicXML · 启蒙入门',
    style: 'beg-offbeat', sourceKind: 'stickflow', sourceRepo: 'jkobti/stickflow-drum-patterns', sourceFile: 'grooves/xml-groove-easy-rock-9-off-beat-feel.musicxml',
    file: 'grooves/xml-groove-easy-rock-9-off-beat-feel.musicxml', repeatCount: 6, focus: ['感知弱拍切入', '反拍踩镲稳定性', '建立摇摆听觉'],
  },
  {
    id: 'drm-beg-sf-waltz', slug: 'sf-beginner-3-4-waltz-drums', category: 'beginner', difficulty: 1, pop: 87,
    titleZh: '三拍子圆舞曲基础律动', titleEn: 'Easy 3/4 Standard Groove', composer: 'StickFlow CC0 Collection', year: '2026', era: 'CC0 MusicXML · 启蒙入门',
    style: 'beg-3-4', sourceKind: 'stickflow', sourceRepo: 'jkobti/stickflow-drum-patterns', sourceFile: 'grooves/xml-groove-easy-standard-easy-3-4.musicxml',
    file: 'grooves/xml-groove-easy-standard-easy-3-4.musicxml', repeatCount: 6, focus: ['3/4 拍强弱弱规律', '圆润三拍律动', '左手轻击控制'],
  },
  {
    id: 'drm-beg-sf-waltz-triplet', slug: 'sf-beginner-3-4-triplet-drums', category: 'beginner', difficulty: 2, pop: 82,
    titleZh: '三拍子三连音基础律动', titleEn: 'Easy 3/4 Triplet Feel', composer: 'StickFlow CC0 Collection', year: '2026', era: 'CC0 MusicXML · 启蒙入门',
    style: 'beg-3-4-trip', sourceKind: 'stickflow', sourceRepo: 'jkobti/stickflow-drum-patterns', sourceFile: 'grooves/xml-groove-easy-standard-easy-3-4-triplet.musicxml',
    file: 'grooves/xml-groove-easy-standard-easy-3-4-triplet.musicxml', repeatCount: 6, focus: ['三连音细分数拍', '轻重律动起伏', '手脚同步协调'],
  },
  {
    id: 'drm-beg-sf-mozambique', slug: 'sf-beginner-mozambique-drums', category: 'beginner', difficulty: 2, pop: 80,
    titleZh: '入门莫桑比克通鼓律动', titleEn: 'Easy Mozambique Groove', composer: 'StickFlow CC0 Collection', year: '2026', era: 'CC0 MusicXML · 拉丁启蒙',
    style: 'beg-mozambique', sourceKind: 'stickflow', sourceRepo: 'jkobti/stickflow-drum-patterns', sourceFile: 'grooves/xml-groove-easy-mozambique-987.musicxml',
    file: 'grooves/xml-groove-easy-mozambique-987.musicxml', repeatCount: 6, focus: ['通鼓高低色彩搭配', '拉丁切分初体验', '双手移鼓顺滑度'],
  },
];

function formatDurationText(totalBeats, bpm) {
  const sec = Math.round((totalBeats / Math.max(1, bpm)) * 60);
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const COMPOSER_EN_MAP = {
  'Beyond': 'Beyond',
  '周杰伦': 'Jay Chou',
  '五月天': 'Mayday',
  '逃跑计划': 'Escape Plan',
  '许巍': 'Xu Wei',
  '伍佰 & China Blue': 'Wu Bai & China Blue',
  '朴树': 'Pu Shu',
  '黑豹乐队': 'Black Panther',
  '邓紫棋': 'G.E.M.',
  '赵雷': 'Zhao Lei',
  '陈奕迅': 'Eason Chan',
  '佐藤英敏': 'Hidetoshi Sato',
  '生物股长': 'Ikimonogakari',
  '岩崎琢': 'Taku Iwasaki',
};

const STYLE_NOTE_ZH = {
  'ballad-rock': '抒情摇滚慢板强调主歌留白与副歌吊镲推进的张力对比',
  'classic-rock': '经典摇滚强调厚实的军鼓反拍与稳定驱动的踩镲线条',
  mandopop: '华语流行编配讲究轻巧的底鼓切分与紧致克制的踩镲触感',
  'pop-rock': '流行摇滚乐队总谱强调鼓组与贝斯吉他重拍齐奏的整体推进',
  'indie-rock': '独立摇滚注重四拍脉冲的宽广呼吸与情绪层次逐段打开',
  'folk-rock': '民谣摇滚以平稳八分律动托住主旋律，过门干脆利落',
  'blues-rock': '蓝调摇滚带有略微后躺的松弛律动感，反拍军鼓饱满扎实',
  'hard-rock': '硬摇滚追求密集的击打颗粒度、充沛的腕力与强拍吊镲爆发',
  'pop-ballad': '现代流行抒情重视电子感底鼓框架与副歌宽阔开镲的对比',
  'folk-6-8': '6/8 拍复拍子摇曳感贯穿全曲，适合训练轻柔均匀的三拍分组',
  'dramatic-6-8': '6/8 拍戏剧摇滚在慢拍渐强中积聚能量并集中于高潮爆发',
  'art-rock': '艺术摇滚跨越多种速度与情绪段落，考验过门衔接与力度控制',
  'pop-funk': '流行放克依赖精准的闭镲颗粒与如节拍器般稳定的底鼓军鼓咬合',
  'funk-rock': '放克摇滚兼具切分律动与硬派冲击力，开闭镲切换十分关键',
  metal: '重金属乐句注重紧致低频脉冲、高力度重音与齐整的通鼓滚奏',
  'rock-6-8': '6/8 拍重型抒情让每小节两大拍形成舒展且富有力量的摆动',
  grunge: '垃圾摇滚依托主副歌剧烈动静反差制造鲜明的现场张力',
  'nu-metal': '新金属节奏强调整拍切分咬合与开闭镲转换时的锐利音色',
  'pop-punk': '高速流行朋克对右手持续踩镲耐力与过门衔接精度要求极高',
  'disco-rock': '迪斯科摇滚将四拍踩地底鼓与切分开镲织成稳固舞动底座',
  britpop: '英伦摇滚常以灵巧的十六分碎拍军鼓和轻鬼音塑造独特质感',
  'classic-pop': '经典流行鼓轨追求松弛自然、服务歌曲旋律线条的伴奏思维',
  'alt-rock': '另类放克摇滚依赖轻重分明的十六分鬼音营造充满弹性的口袋感',
  'arena-rock': '竞技场摇滚偏重宏大重拍开场与宽阔的金属吊镲延音层次',
  'synth-pop': '合成器流行节奏利落明快，适合打磨高速下稳定的双手对称感',
  'garage-rock': '极简车库摇滚用最精炼的鼓件组合支撑极富辨识度的律动骨架',
  'anime-rock': '日系动漫摇滚讲究饱满通鼓行进加花与明亮高能的副歌推力',
  'j-rock': 'J-Rock 疾速编配融合十六分推进与紧凑的吊镲切音变化',
  'film-march': '电影交响进行曲强调小军鼓滚奏颗粒感与铜管重拍的恢宏齐奏',
  'adventure-ost': '冒险原声具备奔放的疾驰脉动，需要干净的强拍支撑与重音收束',
  'anime-electronic': '电子异域动漫打击乐全鼓件高频对话，极其考验反应与独立性',
  'game-orch': '独立游戏交响鼓轨在紧凑速度下为管弦乐织体提供清晰骨架',
  'game-waltz': '高速三拍子 Boss 战曲目在 3/4 拍中融入高密度重音推进',
  'game-rock': '游戏终战摇滚结合明快律动与戏剧性齐奏卡拍，层次感鲜明',
  march: '传统进行曲突出清晰挺拔的军鼓滚奏与弹性强弱变化',
  'classical-rock': '巴洛克摇滚跨界以现代全鼓组演绎经典和声进行与炫技长过门',
  crossover: '古典跨界摇滚要求高密度脉冲与钢琴主奏重拍毫秒级咬合',
  'classical-electronic': '古典电音改编以紧凑十六分电子感节奏驱动经典动机',
  orchestral: '浪漫主义交响打击乐拥有宽广动态范围与震撼的强弱对比',
  'orchestral-ostinato': '固定节奏型贯穿全曲，考验长时间平滑渐强与双臂对称耐力',
  jazz: '爵士摇摆乐依靠轻盈的叮叮镲三连音摇摆与二四拍左脚踩镲锚定',
  'jazz-waltz': '爵士圆舞曲将三拍子摆动感与细腻左手军鼓应答融为一体',
  'jazz-linear': '线性爵士避免手脚同时叠击，凸显每个声部独立的颗粒感',
  'jazz-fusion': '融合爵士融合切分底鼓、细腻镲帽与灵动的微时值变化',
  funk: '放克口袋律动靠密集鬼音、紧凑低频与利落开闭镲支撑弹跳感',
  shuffle: '半拍曳步融合三连音鬼音织体与厚重半速反拍，极具律动魅力',
  blues: '蓝调曳步以放松的手腕回弹和略微拖拍的反拍营造经典味道',
  afrobeat: '阿非利加律动借持续十六分与多声部错落对话构筑绵长循环',
  afrocuban: '非古贝姆贝突出钟型固定节奏与跨拍通鼓应答，色彩斑斓',
  'latin-5-8': '5/8 拍拉丁奇拍突破常规对称分组，显著拓宽节奏听觉边界',
  secondline: '新奥尔良第二线游行律动热情洋溢，充满摇摆弹性与切分重音',
  reggae: '雷鬼律动刻意强调第三拍落点并留白第一拍，讲究向后躺拍的松弛',
  motown: '摩城灵魂乐以饱满四拍军鼓齐击与明快踩镲撑起经典复古弹性',
  'prog-5-4': '5/4 拍前卫摇滚需要在奇拍分组中始终保持坚定清晰的重拍坐标',
  'rudiment-roll': '滚奏基本功训练重点在于双手音色均匀、支点放松与借力回弹',
  'rudiment-flam': '倚音基本功依靠高低棒落差呈现细腻干净的双音层次',
  'fill-1bar': '一整小节实用过门训练从军鼓平滑移向通鼓并在强拍稳健回归',
  'bossa-etude': '波萨诺瓦练习锻炼右手轻盈平衡与左手木质 Clave 音型独立',
  'beg-rock-4': '四分音符启蒙节奏帮助初学者最先建立稳定的四拍骨架与坐姿',
  'beg-rock-8': '八分音符基础律动是绝大多数流行摇滚歌曲的通用入门模板',
  'beg-rock-16': '十六分音符踩镲练习开启右手细腻切分与轻重动态控制的序幕',
  'beg-rock-var': '底鼓移位变化训练打破单一重拍习惯，逐步提升右脚独立度',
  'beg-offbeat': '反拍入门引导耳朵敏锐捕捉弱拍切入点，培养松弛律动感',
  'beg-3-4': '三拍子圆舞曲骨架清晰建立“强—弱—弱”的非四拍律动直觉',
  'beg-3-4-trip': '三连音启蒙把每一拍细分为均等三份，为曳步与摇摆打下根基',
  'beg-mozambique': '莫桑比克入门律动让你初尝通鼓色彩交替与拉丁切分趣味',
};

const STYLE_NOTE_EN = {
  'ballad-rock': 'balances restrained verse space against soaring chorus crash accents',
  'classic-rock': 'pairs a firm snare backbeat with an unshakeable eighth-note cymbal drive',
  mandopop: 'blends bouncy kick syncopations with crisp, understated hi-hat work',
  'pop-rock': 'locks drums directly onto full-band guitar and bass section hits',
  'indie-rock': 'builds gradually from a steady pulse into wide open-cymbal climaxes',
  'folk-rock': 'supports melodic phrasing with relaxed eighth notes and crisp transitions',
  'blues-rock': 'sits slightly behind the beat with chunky backbeat snare weight',
  'hard-rock': 'demands crisp stroke articulation, wrist power, and punchy crash accents',
  'pop-ballad': 'contrasts minimalist pulse verses with expansive open hi-hat choruses',
  'folk-6-8': 'sways smoothly in compound 6/8 feel with gentle dynamic shading',
  'dramatic-6-8': 'builds tension across slow 6/8 phrases before erupting into full-kit climaxes',
  'art-rock': 'navigates multiple tempo shifts, theatrical tom fills, and dynamic contrasts',
  'pop-funk': 'showcases metronomic hi-hat articulation locked tight to the kick-snare pocket',
  'funk-rock': 'fuses syncopated ghost grooves with bold open-hat rock accents',
  metal: 'features tight low-end kicks, authoritative crash hits, and commanding fills',
  'rock-6-8': 'anchors rolling two-big-beat compound phrasing with steady snare weight',
  grunge: 'thrives on stark loud-quiet shifts between tight verses and crashing choruses',
  'nu-metal': 'highlights punchy syncopated hits and sharp closed-to-open hat contrasts',
  'pop-punk': 'challenges right-hand endurance and clean fill entry at blistering tempo',
  'disco-rock': 'rides a four-on-the-floor kick beneath slick offbeat hi-hat openings',
  britpop: 'weaves snappy sixteenth-note snare syncopations and airy ghost strokes',
  'classic-pop': 'prioritizes musical, song-serving pocket playing over flashy chops',
  'alt-rock': 'rewards elastic sixteenth-note ghost notes and agile kick drum phrasing',
  'arena-rock': 'delivers wide-screen downbeat crashes and anthemic rock momentum',
  'synth-pop': 'maintains sparkling up-tempo hi-hats with crisp electronic snap',
  'garage-rock': 'drives unmistakable riffs with stripped-back, high-impact floor tom hits',
  'anime-rock': 'combines energetic tom runs with bright, driving J-rock choruses',
  'j-rock': 'sustains rapid sixteenth subdivisions punctuated by tight cymbal chokes',
  'film-march': 'leans on crisp orchestral snare rolls and heroic brass downbeats',
  'adventure-ost': 'gallops forward with commanding bass-drum momentum and dramatic endings',
  'anime-electronic': 'weaves rapid full-kit dialogue across intricate electronic syncopations',
  'game-orch': 'frames sweeping orchestral lines with agile, tightly voiced percussion',
  'game-waltz': 'turns a blistering 3/4 waltz into a high-stakes boss-battle drum workout',
  'game-rock': 'combines brisk rock momentum with sharp unison rhythmic hits',
  march: 'showcases taut marching snare phrasing and disciplined dynamic swells',
  'classical-rock': 'reimagines Baroque counterpoint with full modern kit fireworks',
  crossover: 'locks rapid pulse patterns directly to high-speed piano accents',
  'classical-electronic': 'drives classical motifs atop relentless sixteenth-note dance-rock hits',
  orchestral: 'spans hushed orchestral suspense through monumental full-kit climaxes',
  'orchestral-ostinato': 'demands unwavering endurance across a famous continuous crescendo',
  jazz: 'anchors classic swing ride patterns with feather-light snare comping and left-foot hats',
  'jazz-waltz': 'translates airy swing phrasing into graceful 3/4 comping dialogue',
  'jazz-linear': 'separates limbs sequentially to clarify phrasing and dynamic articulation',
  'jazz-fusion': 'mixes syncopated kick placements with nuanced ride bell color',
  funk: 'thrives on crisp pocket placement, subtle ghost notes, and tight hat barks',
  shuffle: 'layers triplet ghost notes beneath a buoyant half-time backbeat',
  blues: 'grooves with relaxed triplet lilt and deep, rounded snare weight',
  afrobeat: 'interlocks hypnotic sixteenth patterns across hats, snare, and toms',
  afrocuban: 'highlights bell-driven cross-rhythms and lively tom conversation',
  'latin-5-8': 'explores asymmetrical 5/8 accents that expand internal time feel',
  secondline: 'captures buoyant parade-style syncopation and joyful swing lift',
  reggae: 'drops weight onto beat three with airy, laid-back phrasing',
  motown: 'drives classic soul momentum with bold four-beat snare accents',
  'prog-5-4': 'organizes powerful rock grooves around an asymmetrical five-beat cycle',
  'rudiment-roll': 'sharpens hand-to-hand evenness, relaxed fulcrum grip, and natural rebound',
  'rudiment-flam': 'develops clean grace-note height separation and symmetrical stick control',
  'fill-1bar': 'practices smooth snare-to-tom travel resolving squarely onto beat one',
  'bossa-etude': 'builds independence between Brazilian bass rhythms and crisp clave comping',
  'beg-rock-4': 'establishes steady quarter-note timekeeping and relaxed seated posture',
  'beg-rock-8': 'teaches the foundational eighth-note beat shared across pop and rock',
  'beg-rock-16': 'introduces agile sixteenth hi-hat subdivision and wrist control',
  'beg-rock-var': 'breaks down-beat habit by shifting kick placements cleanly',
  'beg-offbeat': 'trains the ear to place steady strokes between main quarter beats',
  'beg-3-4': 'ingrains the graceful strong-weak-weak flow of 3/4 waltz time',
  'beg-3-4-trip': 'subdivides each beat into even triplets for future shuffle mastery',
  'beg-mozambique': 'introduces melodic tom movement and light Latin syncopation',
};

function buildDescriptions(item, payload) {
  const tsStr = `${payload.timeSignature.numerator}/${payload.timeSignature.denominator}`;
  const piecesZh = payload.kitPieces.map((p) => PIECE_ZH[p] || p).join('、');
  const piecesEn = payload.kitPieces.map((p) => PIECE_EN[p] || p).join(', ');
  const bars = Math.max(1, Math.round(payload.totalBeats / ((payload.timeSignature.numerator * 4) / payload.timeSignature.denominator)));
  const durStr = formatDurationText(payload.totalBeats, payload.bpm);
  const bgCount = payload.backingNotes?.length ?? 0;
  const composerEn = COMPOSER_EN_MAP[item.composer] ?? item.composer;
  const styleZh = STYLE_NOTE_ZH[item.style] || '兼顾准确拍感与丰富的强弱对比';
  const styleEn = STYLE_NOTE_EN[item.style] || 'blends disciplined timekeeping with expressive dynamics';

  const sourceDescZh =
    item.sourceKind === 'jitashe'
      ? `吉他社公开乐队总谱（${item.sourceFile}）`
      : item.sourceKind === 'tww'
        ? `thewildwestmidis 公开多轨 MIDI 档案（${item.sourceFile}）`
        : item.sourceKind === 'bitmidi'
          ? `bitmidi.com 公开交响多轨 MIDI（${item.sourceFile}）`
          : item.sourceKind === 'gmd'
            ? `Google Magenta Groove MIDI 职业鼓手实录库（${item.sourceFile}，CC BY 4.0）`
            : `StickFlow 开源 MusicXML 鼓谱集（${item.sourceFile}，CC0-1.0）`;

  const sourceDescEn =
    item.sourceKind === 'jitashe'
      ? `full-band AlphaTab score from jitashe.org (${item.sourceFile})`
      : item.sourceKind === 'tww'
        ? `multi-track GM MIDI archive thewildwestmidis/midis (${item.sourceFile})`
        : item.sourceKind === 'bitmidi'
          ? `orchestral MIDI archive bitmidi.com (${item.sourceFile})`
          : item.sourceKind === 'gmd'
            ? `Google Magenta Groove MIDI Dataset real drummer performance (${item.sourceFile}, CC BY 4.0)`
            : `StickFlow open-source MusicXML drum pattern (${item.sourceFile}, CC0-1.0)`;

  const bgZh = bgCount > 0 ? `并同步提取同一份原谱中的 ${bgCount} 个伴奏音符` : '适合作为纯鼓演奏与练习曲目';
  const bgEn = bgCount > 0 ? `with ${bgCount} synchronized backing notes extracted from the same source file` : 'formatted as a solo drum performance chart';

  const description = `${item.composer}《${item.titleZh}》真实开源鼓谱，${tsStr} 拍 · ${payload.bpm} BPM · ${payload.noteCount} 次击打。`;

  const tailZh =
    item.sourceKind === 'gmd'
      ? `《${item.titleZh}》由真人鼓手在电鼓上实录完成，${styleZh}。`
      : item.sourceKind === 'stickflow'
        ? `《${item.titleZh}》按原版 MusicXML 整段循环 ${item.repeatCount} 遍，${styleZh}。`
        : `《${item.titleZh}》在音乐表达上${styleZh}。`;

  const detailedIntro =
    `${item.composer}作品《${item.titleZh}》（${item.titleEn}，${item.year}）${item.era}鼓谱整理自${sourceDescZh}；该谱面（${item.id}）完整保留真实鼓轨的力度层次与加花过门，${bgZh}。` +
    `《${item.titleZh}》采用 ${tsStr} 拍、速度 ${payload.bpm} BPM，共 ${bars} 小节（约 ${durStr}），收录 ${payload.noteCount} 次击打并涵盖${piecesZh}等 ${payload.kitPieces.length} 种鼓件。` +
    tailZh;

  const focusStr = item.focus.join('、');
  const practiceTips = [
    `《${item.titleZh}》建议先以 70% 速度（约 ${Math.round(payload.bpm * 0.7)} BPM）放慢核对 ${tsStr} 拍下${payload.kitPieces.slice(0, 3).map((p) => PIECE_ZH[p] || p).join('、')}的起落，再逐步提速至 ${payload.bpm} BPM。`,
    `练习《${item.titleZh}》第 1 至第 ${Math.min(bars, 8)} 小节时可重点打磨${focusStr}，注意手腕自然回弹与肩部放松。`,
    bgCount > 0
      ? `在《${item.titleZh}》中调适“伴奏音量”并切至鼓手视角，可借 ${item.composer} 原谱 ${bgCount} 个伴奏音符提前预判${item.focus[2] || '段落过门'}。`
      : `打开《${item.titleZh}》鼓谱模式与棒法标注，连续循环 ${bars} 小节（${durStr}），逐遍核对${item.focus[1] || '左右手均衡'}。`,
  ];

  const tailEn =
    item.sourceKind === 'gmd'
      ? `Recorded live by a human drummer, ${item.titleEn} ${styleEn}.`
      : item.sourceKind === 'stickflow'
        ? `Looped ${item.repeatCount} times straight from unpitched MusicXML, ${item.titleEn} ${styleEn}.`
        : `Musically, ${item.titleEn} ${styleEn}.`;

  const detailedIntroEn =
    `${item.titleEn} by ${composerEn} (${item.year}) is sourced directly from the ${sourceDescEn}; entry ${item.id} preserves authentic phrasing, fills, and dynamic balance ${bgEn}. ` +
    `${item.titleEn} is scored in ${tsStr} at ${payload.bpm} BPM across ${bars} bars (${durStr}), packing ${payload.noteCount} strokes across ${payload.kitPieces.length} kit voices: ${piecesEn}. ` +
    tailEn;

  const practiceTipsEn = [
    `Start ${item.titleEn} at 70% tempo (around ${Math.round(payload.bpm * 0.7)} BPM) to lock the ${tsStr} pocket across ${payload.kitPieces.slice(0, 3).map((p) => PIECE_EN[p] || p).join(' and ')} before building up to ${payload.bpm} BPM.`,
    `Loop the opening ${Math.min(bars, 8)} bars of ${item.titleEn} (${bars} bars total) to refine relaxed fulcrum grip and ${payload.bpm} BPM wrist rebound.`,
    bgCount > 0
      ? `Switch ${item.titleEn} to Drummer POV with its ${bgCount}-note backing track enabled to cue fills alongside ${composerEn}'s harmony.`
      : `Cycle through all ${bars} bars (${durStr}) of ${item.titleEn} in Sheet mode with R/L sticking cues active to even out accent and ghost strokes.`,
  ];

  return { description, detailedIntro, practiceTips, detailedIntroEn, practiceTipsEn };
}

function writeCatalogTs(filePath, exportName, entries) {
  const content =
    `import type { DrumSongCatalogEntry } from '../../../types/drums';\n\n` +
    `export const ${exportName}: DrumSongCatalogEntry[] = ${JSON.stringify(entries, null, 2)};\n`;
  fs.writeFileSync(filePath, content, 'utf8');
}

function main() {
  fs.rmSync(DRUM_SCORES_DIR, { recursive: true, force: true });
  fs.mkdirSync(DRUM_SCORES_DIR, { recursive: true });
  fs.mkdirSync(DRUM_CATALOG_DIR, { recursive: true });

  const buckets = {
    pop: [],
    ost: [],
    classical: [],
    modern: [],
    etude: [],
    beginner: [],
  };
  const metaEn = {};
  const stats = [];

  for (const item of MANIFEST) {
    let parsed;
    if (item.sourceKind === 'jitashe') {
      const fp = path.join(JITASHE_DIR, item.file);
      parsed = parseAlphaTabJsonToDrumScore(fp, { extractBacking: true });
    } else if (item.sourceKind === 'tww') {
      const fp = path.join(TWW_DIR, item.file);
      parsed = parseMidiToDrumScore(fp, { extractBacking: true });
    } else if (item.sourceKind === 'bitmidi') {
      const fp = path.join(BITMIDI_DIR, item.file.endsWith('.mid') ? item.file : `${item.file}.mid`);
      parsed = parseMidiToDrumScore(fp, { extractBacking: true });
    } else if (item.sourceKind === 'gmd') {
      const fp = path.join(GMD_DIR, item.file);
      parsed = parseMidiToDrumScore(fp, { extractBacking: false });
    } else if (item.sourceKind === 'stickflow') {
      const fp = path.join(STICKFLOW_DIR, item.file);
      parsed = parseMusicXmlToDrumScore(fp, { repeatCount: item.repeatCount ?? 6 });
    } else {
      throw new Error(`Unknown sourceKind: ${item.sourceKind}`);
    }

    const payload = normalizeDrumScore(parsed, {
      id: item.id,
      gridMode: item.feel === 'swing' ? 'triplet' : 'auto',
      feel: item.feel,
      maxBeats: item.maxBeats ?? Infinity,
    });

    const offCount = payload.notes.filter((n) => isDrumHitOffGrid(n.startBeat)).length;
    const offPct = (offCount / payload.noteCount) * 100;
    if (offPct >= 2) {
      throw new Error(`${item.id} exceeded offGrid limit: ${offPct.toFixed(2)}%`);
    }

    // Write score JSON with PVSP v1 preview strictly on line 1 ending with trailing comma
    const { preview, ...rest } = payload;
    const fullRest = {
      id: item.id,
      slug: item.slug,
      sourceRepo: item.sourceRepo,
      sourceFile: item.sourceFile,
      grooveStyle: item.style,
      ...rest,
    };
    const jsonLines = `{"preview":${JSON.stringify(preview)},\n${JSON.stringify(fullRest).slice(1)}\n`;
    fs.writeFileSync(path.join(DRUM_SCORES_DIR, `${item.id}.json`), jsonLines, 'utf8');

    const copy = buildDescriptions(item, payload);

    const entry = {
      id: item.id,
      slug: item.slug,
      instrument: 'drums',
      titleZh: item.titleZh,
      titleEn: item.titleEn,
      composer: item.composer,
      category: item.category,
      difficulty: item.difficulty,
      difficultyLabel: DIFF_LABEL[item.difficulty] || `进阶 ${item.difficulty} 级`,
      bpm: payload.bpm,
      tempoMarking: TEMPO_MARK(payload.bpm),
      timeSignature: payload.timeSignature,
      ...(payload.timeSignatureChanges && payload.timeSignatureChanges.length > 0
        ? { timeSignatureChanges: payload.timeSignatureChanges }
        : {}),
      keySignature: DRUM_KEY_SIGNATURE,
      totalBeats: payload.totalBeats,
      noteCount: payload.noteCount,
      description: copy.description,
      techniqueFocus: item.focus,
      accentColor: CAT_ACCENT[item.category] || '#f59e0b',
      previewNotes: [],
      scoreUrl: `/drum-scores/${item.id}.json`,
      hasBackingTrack: payload.hasBackingTrack,
      grooveStyle: item.style,
      kitPieces: payload.kitPieces,
      sourceRepo: item.sourceRepo,
      sourceFile: item.sourceFile,
      popularityScore: item.pop,
      year: item.year,
      eraOrStyle: item.era,
      detailedIntro: copy.detailedIntro,
      practiceTips: copy.practiceTips,
    };

    buckets[item.category].push(entry);
    metaEn[item.id] = {
      detailedIntroEn: copy.detailedIntroEn,
      practiceTipsEn: copy.practiceTipsEn,
    };
    stats.push({
      id: item.id,
      cat: item.category,
      repo: item.sourceRepo,
      file: item.sourceFile,
      bpm: payload.bpm,
      ts: `${payload.timeSignature.numerator}/${payload.timeSignature.denominator}`,
      beats: payload.totalBeats,
      hits: payload.noteCount,
      pieces: payload.kitPieces.length,
      backing: payload.backingNotes?.length ?? 0,
    });
  }

  writeCatalogTs(path.join(DRUM_CATALOG_DIR, 'popRockCatalog.ts'), 'DRUM_POP_ROCK_CATALOG', buckets.pop);
  writeCatalogTs(path.join(DRUM_CATALOG_DIR, 'ostCatalog.ts'), 'DRUM_OST_CATALOG', buckets.ost);
  writeCatalogTs(path.join(DRUM_CATALOG_DIR, 'classicalCatalog.ts'), 'DRUM_CLASSICAL_CATALOG', buckets.classical);
  writeCatalogTs(path.join(DRUM_CATALOG_DIR, 'modernGrooveCatalog.ts'), 'DRUM_MODERN_CATALOG', buckets.modern);
  writeCatalogTs(path.join(DRUM_CATALOG_DIR, 'etudeCatalog.ts'), 'DRUM_ETUDE_CATALOG', buckets.etude);
  writeCatalogTs(path.join(DRUM_CATALOG_DIR, 'beginnerCatalog.ts'), 'DRUM_BEGINNER_CATALOG', buckets.beginner);

  const metaEnContent =
    `export interface DrumSongMetaEn {\n` +
    `  detailedIntroEn: string;\n` +
    `  practiceTipsEn: string[];\n` +
    `}\n\n` +
    `export const DRUM_META_EN: Record<string, DrumSongMetaEn> = ${JSON.stringify(metaEn, null, 2)};\n`;
  fs.writeFileSync(DRUM_META_EN_FILE, metaEnContent, 'utf8');

  const totalHits = stats.reduce((s, x) => s + x.hits, 0);
  const totalBacking = stats.filter((x) => x.backing > 0).length;
  const totalSolo = stats.length - totalBacking;
  const byRepo = {};
  for (const x of stats) byRepo[x.repo] = (byRepo[x.repo] || 0) + 1;

  console.log(JSON.stringify({
    totalSongs: stats.length,
    withSameSourceBacking: totalBacking,
    soloDrums: totalSolo,
    totalHits,
    byCategory: Object.fromEntries(Object.entries(buckets).map(([k, v]) => [k, v.length])),
    bySourceRepo: byRepo,
  }, null, 2));
}

main();
