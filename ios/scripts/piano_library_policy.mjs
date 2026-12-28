/**
 * Single source of truth for piano library classification, public-domain filtering,
 * and canonical source repository metadata shared by SQLite export scripts and tests.
 */

export const SNAPSHOT_DATE = '2026-12';

/**
 * Exact 19 undisputed public-domain pieces from beginnerExtraCatalog.ts.
 * Excludes all 8 POP909 children's songs and all 42 20th-century / EOP copyrighted songs
 * (including beg-newspaper-boy, beg-little-boat, beg-edelweiss, and beg-do-re-mi).
 */
export const PUBLIC_DOMAIN_BEGINNER_EXTRA_IDS = new Set([
  // 8 ya-luotao/dacapo (MIT / public-domain MusicXML)
  'beg-amazing-grace',
  'beg-auld-lang-syne',
  'beg-oh-susanna',
  'beg-row-your-boat',
  'beg-minuet-gm',
  'beg-musette-d',
  'beg-schumann-melodie',
  'beg-soldiers-march',
  // 11 19th-century or earlier classical / traditional folk pieces
  'beg-london-bridge',
  'beg-farewell',
  'beg-jasmine',
  'beg-little-bee',
  'beg-schubert-lullaby',
  'beg-brahms-lullaby',
  'beg-silent-night',
  'beg-cuckoo',
  'beg-brave-knight',
  'beg-little-star',
  'beg-ten-indians',
]);

/**
 * All 24 canonical piano source repositories matching src/components/CreditsSection.tsx.
 */
export const CANONICAL_REPO_META = {
  'hsdllcw/everyonepiano-music-database': {
    repoName: 'hsdllcw/everyonepiano-music-database',
    url: 'https://github.com/hsdllcw/everyonepiano-music-database',
    stars: 44,
    license: 'MIT',
    snapshotDate: SNAPSHOT_DATE,
  },
  'piano-midi.de': {
    repoName: 'piano-midi.de',
    url: 'https://www.piano-midi.de/',
    stars: null,
    license: 'CC-BY-SA-3.0-DE',
    snapshotDate: SNAPSHOT_DATE,
  },
  'music-x-lab/POP909-Dataset': {
    repoName: 'music-x-lab/POP909-Dataset',
    url: 'https://github.com/music-x-lab/POP909-Dataset',
    stars: 431,
    license: 'Research Dataset',
    snapshotDate: SNAPSHOT_DATE,
  },
  'MutopiaProject/MutopiaProject': {
    repoName: 'MutopiaProject/MutopiaProject',
    url: 'https://github.com/MutopiaProject/MutopiaProject',
    stars: 323,
    license: 'Public Domain / CC0',
    snapshotDate: SNAPSHOT_DATE,
  },
  'inq-OS/pianor': {
    repoName: 'inq-OS/pianor',
    url: 'https://github.com/inq-OS/pianor',
    stars: 3,
    license: 'MIT / CC0',
    snapshotDate: SNAPSHOT_DATE,
  },
  'humdrum-tools/bach-wtc': {
    repoName: 'humdrum-tools/bach-wtc',
    url: 'https://github.com/humdrum-tools/bach-wtc',
    stars: 8,
    license: 'Public Domain',
    snapshotDate: SNAPSHOT_DATE,
  },
  'kimyir111/PPP': {
    repoName: 'kimyir111/PPP',
    url: 'https://github.com/kimyir111/PPP',
    stars: 0,
    license: 'CC0 / Public Domain',
    snapshotDate: SNAPSHOT_DATE,
  },
  'musetrainer/library': {
    repoName: 'musetrainer/library',
    url: 'https://github.com/musetrainer/library',
    stars: 125,
    license: 'Public Domain',
    snapshotDate: SNAPSHOT_DATE,
  },
  'craigsapp/scarlatti-keyboard-sonatas': {
    repoName: 'craigsapp/scarlatti-keyboard-sonatas',
    url: 'https://github.com/craigsapp/scarlatti-keyboard-sonatas',
    stars: 5,
    license: 'Public Domain',
    snapshotDate: SNAPSHOT_DATE,
  },
  'pl-wnifc/humdrum-chopin-first-editions': {
    repoName: 'pl-wnifc/humdrum-chopin-first-editions',
    url: 'https://github.com/pl-wnifc/humdrum-chopin-first-editions',
    stars: 11,
    license: 'Public Domain',
    snapshotDate: SNAPSHOT_DATE,
  },
  'ya-luotao/dacapo': {
    repoName: 'ya-luotao/dacapo',
    url: 'https://github.com/ya-luotao/dacapo',
    stars: 19,
    license: 'MIT',
    snapshotDate: SNAPSHOT_DATE,
  },
  'Lynri-Watts/midi-model-fork': {
    repoName: 'Lynri-Watts/midi-model-fork',
    url: 'https://github.com/Lynri-Watts/midi-model-fork',
    stars: 3,
    license: 'Apache-2.0',
    snapshotDate: SNAPSHOT_DATE,
  },
  'humdrum-tools/inventions': {
    repoName: 'humdrum-tools/inventions',
    url: 'https://github.com/humdrum-tools/inventions',
    stars: 3,
    license: 'Public Domain',
    snapshotDate: SNAPSHOT_DATE,
  },
  'lucasnfe/adl-piano-midi': {
    repoName: 'lucasnfe/adl-piano-midi',
    url: 'https://github.com/lucasnfe/adl-piano-midi',
    stars: 71,
    license: 'External MIDI Dataset',
    snapshotDate: SNAPSHOT_DATE,
  },
  'craigsapp/mozart-piano-sonatas': {
    repoName: 'craigsapp/mozart-piano-sonatas',
    url: 'https://github.com/craigsapp/mozart-piano-sonatas',
    stars: 25,
    license: 'Public Domain',
    snapshotDate: SNAPSHOT_DATE,
  },
  'quangvu16/Piano-Led': {
    repoName: 'quangvu16/Piano-Led',
    url: 'https://github.com/quangvu16/Piano-Led',
    stars: 1,
    license: 'External MIDI Corpus',
    snapshotDate: SNAPSHOT_DATE,
  },
  'ypwhs/PianoVis': {
    repoName: 'ypwhs/PianoVis',
    url: 'https://github.com/ypwhs/PianoVis',
    stars: 11,
    license: 'MIT',
    snapshotDate: SNAPSHOT_DATE,
  },
  'craigsapp/beethoven-piano-sonatas': {
    repoName: 'craigsapp/beethoven-piano-sonatas',
    url: 'https://github.com/craigsapp/beethoven-piano-sonatas',
    stars: 17,
    license: 'Public Domain',
    snapshotDate: SNAPSHOT_DATE,
  },
  'craigsapp/joplin': {
    repoName: 'craigsapp/joplin',
    url: 'https://github.com/craigsapp/joplin',
    stars: 8,
    license: 'Public Domain',
    snapshotDate: SNAPSHOT_DATE,
  },
  'thewildwestmidis/midis': {
    repoName: 'thewildwestmidis/midis',
    url: 'https://github.com/thewildwestmidis/midis',
    stars: 25,
    license: 'External MIDI Corpus',
    snapshotDate: SNAPSHOT_DATE,
  },
  'mjkaufer/jamnetic-algorhythms': {
    repoName: 'mjkaufer/jamnetic-algorhythms',
    url: 'https://github.com/mjkaufer/jamnetic-algorhythms',
    stars: 4,
    license: 'External MusicXML',
    snapshotDate: SNAPSHOT_DATE,
  },
  'ArturoBarrios/MusicClassification': {
    repoName: 'ArturoBarrios/MusicClassification',
    url: 'https://github.com/ArturoBarrios/MusicClassification',
    stars: 1,
    license: 'Public Domain MusicXML',
    snapshotDate: SNAPSHOT_DATE,
  },
  'wwelder/fur-elise': {
    repoName: 'wwelder/fur-elise',
    url: 'https://github.com/wwelder/fur-elise',
    stars: 1,
    license: 'Public Domain MusicXML',
    snapshotDate: SNAPSHOT_DATE,
  },
  'pianoml.org': {
    repoName: 'pianoml.org',
    url: 'https://pianoml.org/',
    stars: null,
    license: 'Public Domain MusicXML',
    snapshotDate: SNAPSHOT_DATE,
  },
};

export const FORBIDDEN_PUBLIC_DOMAIN_REPOS = new Set([
  'music-x-lab/POP909-Dataset',
  'Lynri-Watts/midi-model-fork',
  'quangvu16/Piano-Led',
  'lucasnfe/adl-piano-midi',
  'thewildwestmidis/midis',
  'mjkaufer/jamnetic-algorhythms',
]);

const BEGINNER_CORE_IDS = new Set([
  'jingle-bells',
  'happy-birthday',
  'happy-new-year',
  'ode-to-joy',
  'two-tigers',
]);

const MUSETRAINER_BEGINNER_IDS = new Set([
  'greensleeves',
  'carol-of-the-bells',
  'bella-ciao',
  'twinkle-variations',
]);

const MUSETRAINER_NON_BEGINNER_IDS = new Set([
  'minuet-in-g',
  'canon-in-d',
  'mariage-damour',
  'fur-elise',
  'turkish-march',
  'moonlight-sonata',
  'chopin-nocturne',
  'moonlight-sonata-3rd',
  'pathetique-2nd',
  'beethoven-symphony-5',
  'danse-villageoise',
  'chopin-nocturne-op9-1',
  'chopin-nocturne-20',
  'chopin-prelude-4',
  'chopin-waltz-a-minor',
  'chopin-waltz-op64-2',
  'chopin-ballade-1',
  'bach-prelude-1',
  'bach-prelude-2',
  'air-on-the-g-string',
  'toccata-and-fugue',
  'bach-g-minor',
  'mozart-sonata-16',
  'lacrimosa',
  'clair-de-lune',
  'arabesque-no-1',
  'gymnopedie-no-1',
  'gnossienne-no-1',
  'liebestraum-no-3',
  'la-campanella',
  'schubert-serenade',
  'ave-maria',
  'swan-lake',
  'waltz-of-the-flowers',
  'sugar-plum-fairy',
  'hungarian-dance-5',
  'flight-of-the-bumblebee',
  'passacaglia',
  'hungarian-sonata',
  'the-entertainer',
  'maple-leaf-rag',
]);

const POP909_BEGINNER_IDS = new Set([
  'beg-rabbit',
  'beg-donkey',
  'beg-swallow',
  'beg-good-mom',
  'beg-white-dragon',
  'beg-motherland',
  'beg-calabash',
  'beg-smurfs',
]);

const DACAPO_BEGINNER_EXTRA_IDS = new Set([
  'beg-amazing-grace',
  'beg-auld-lang-syne',
  'beg-oh-susanna',
  'beg-row-your-boat',
  'beg-minuet-gm',
  'beg-musette-d',
  'beg-schumann-melodie',
  'beg-soldiers-march',
]);

const DACAPO_BEGINNER_WORLD_IDS = new Set([
  'beg-world-turk-aller-anfang',
  'beg-world-turk-carefree',
  'beg-world-turk-cheerful',
  'beg-world-turk-cradle',
  'beg-world-turk-tired',
  'beg-world-swing-low',
]);

const PIANOR_BEGINNER_WORLD_IDS = new Set([
  'beg-world-mary-lamb',
  'beg-world-yankee-doodle',
]);

const EOP_BEGINNER_WORLD_IDS = new Set([
  'beg-world-scarborough-fair',
  'beg-world-long-long-ago',
  'beg-world-old-macdonald',
]);

const DACAPO_ETUDE_IDS = new Set([
  'etude-beyer-kinderlied',
  'etude-beyer-abendlied',
  'etude-beyer-op101-66',
  'etude-czerny-599-11',
  'etude-burg-op100-1',
  'etude-burg-op100-2',
]);

const MUTOPIA_ETUDE_IDS = new Set([
  'etude-kuhlau-20-1-1',
  'etude-kuhlau-20-1-2',
  'etude-kuhlau-20-1-3',
  'etude-handel-hwv585',
  'etude-clem-method-1',
  'etude-clem-method-2',
  'etude-amb-anh113',
  'etude-amb-anh116',
  'etude-amb-anh117a',
  'etude-amb-anh117b',
  'etude-amb-anh118',
  'etude-amb-anh119',
  'etude-amb-anh120',
  'etude-amb-anh121',
  'etude-amb-anh131',
  'etude-bach-inv-1',
  'etude-bach-inv-4',
  'etude-bach-inv-8',
  'etude-bach-inv-13',
  'etude-bach-bwv924',
  'etude-bach-bwv924a',
  'etude-bach-bwv926',
  'etude-bach-bwv928',
  'etude-bach-bwv933',
  'etude-bach-bwv934',
  'etude-bach-bwv935',
  'etude-bach-bwv936',
  'etude-bach-bwv937',
  'etude-bach-bwv938',
  'etude-bach-bwv939',
  'etude-bach-bwv940',
  'etude-bach-bwv941',
  'etude-bach-bwv942',
  'etude-bach-bwv943',
  'etude-bach-bwv994',
  'etude-bach-bwv999',
  'etude-bach-anh127',
  'etude-bach-anh128',
  'etude-pd-czerny-821-11',
  'etude-pd-czerny-821-13',
  'etude-pd-czerny-821-14',
  'etude-pd-czerny-821-15',
  'etude-pd-czerny-821-16',
  'etude-pd-czerny-821-18',
  'etude-pd-czerny-821-19',
  'etude-pd-czerny-840-9',
  'etude-pd-czerny-840-10',
  'etude-pd-vanhal-42-1',
  'etude-pd-streabbog-etoiles-1',
  'etude-pd-pleyel-menuett',
  'etude-pd-muller-siciliano',
  'etude-pd-cpe-bach-rondo',
]);

const PPP_ETUDE_IDS = new Set([
  'etude-burg-op100-19',
  'etude-burg-op100-21',
  'etude-burg-op100-23',
  'etude-pd-kuhlau-55-1-1',
  'etude-pd-kuhlau-55-1-2',
  'etude-pd-kuhlau-55-3-1',
  'etude-pd-kuhlau-55-3-2',
  'etude-pd-beethoven-anh5-1-1',
  'etude-pd-beethoven-anh5-1-2',
  'etude-pd-beethoven-anh5-2-1',
  'etude-pd-beethoven-anh5-2-2',
]);

const PIANOR_BEYER_NUMS = new Set([32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 46, 84, 97, 99, 103]);
const EOP_BEYER_PD_NUMS = new Set([1, 2, 3, 4, 5, 6, 7, 83, 87, 89, 93, 94, 105]);
const PIANOR_BURG_100_NUMS = new Set([11, 12, 13, 14, 16, 18]);
const MUTOPIA_BURG_100_NUMS = new Set([3, 4, 5, 6, 7, 8, 9, 10, 15, 17]);
const EOP_CZERNY_599_NUMS = new Set([
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 36, 100,
]);

const EOP_CLASSICAL_IDS = new Set([
  'canon-george-winston',
  'mariage-damour-george-davidson',
  'cls-bach-goldberg',
  'cls-bach-jesu-joy',
  'cls-chpn-minute-waltz',
  'cls-chpn-op10-e03',
  'cls-saint-saens-swan',
  'cls-strauss-radetzky',
  'cls-strauss-blue-danube',
  'cls-bizet-habanera',
  'cls-mendel-wedding-march',
  'cls-wagner-bridal-chorus',
  'cls-mendel-spring-song',
  'cls-schub-trout',
  'cls-offenbach-barcarolle',
  'cls-elgar-pomp',
  'cls-bizet-toreador',
  'cls-teike-old-comrades',
  'cls-jfwagner-double-eagle',
  'cls-british-grenadiers',
  'cls-marquina-espana-cani',
  'cls-offenbach-can-can',
  'cls-rossini-william-tell',
  'cls-jessel-tin-soldiers',
  'cls-sousa-stars-stripes',
  'cls-agapkin-slavianka',
  'cls-meacham-american-patrol',
  'cls-joplin-felicity-rag',
]);

const MUTOPIA_CLASSICAL_IDS = new Set([
  'cls-vivaldi-spring',
  'cls-vivaldi-summer',
  'cls-vivaldi-autumn',
  'cls-vivaldi-winter',
  'cls-satie-gymnopedie-2',
  'cls-satie-gymnopedie-3',
  'cls-satie-gnossienne-2',
  'cls-satie-gnossienne-3',
  'cls-ty-op39-1',
  'cls-ty-op39-5',
  'cls-ty-op39-16',
  'cls-pd-mz-k397',
  'cls-pd-mz-k457-1',
  'cls-pd-beet-op49-1-1',
  'cls-pd-beet-op49-1-2',
  'cls-pd-beet-op49-2-1',
  'cls-pd-beet-op49-2-2',
  'cls-pd-liszt-consolation-3',
  'cls-pd-brahms-op39-15',
  'cls-pd-mendel-op30-6',
  'cls-pd-grieg-mountain-king',
  'cls-pd-grieg-ases-death',
  'cls-pd-grieg-op12-7',
  'cls-pd-handel-rejouissance',
  'cls-pd-rameau-tambourin',
]);

const PIANO_MIDI_ROMANTIC_IDS = new Set([
  'cls-chpn-p2',
  'cls-chpn-p5',
  'cls-chpn-p8',
  'cls-chpn-p9',
  'cls-chpn-p10',
  'cls-chpn-p11',
  'cls-chpn-p12',
  'cls-chpn-p13',
  'cls-chpn-p14',
  'cls-chpn-p17',
  'cls-chpn-p18',
  'cls-chpn-p19',
  'cls-chpn-p21',
  'cls-chpn-p23',
  'cls-scn15-2',
  'cls-scn15-3',
  'cls-scn15-5',
  'cls-scn15-6',
  'cls-scn15-8',
  'cls-scn15-9',
  'cls-scn15-10',
  'cls-scn15-11',
  'cls-scn15-13',
]);

const CHOPIN_FIRST_EDITIONS_IDS = new Set([
  'cls-chpn-op10-e02',
  'cls-chpn-op10-e04',
  'cls-chpn-op10-e06',
  'cls-chpn-op10-e07',
  'cls-chpn-op10-e08',
  'cls-chpn-op10-e09',
  'cls-chpn-op10-e10',
  'cls-chpn-op10-e11',
  'cls-chpn-op25-e05',
  'cls-chpn-op25-e06',
  'cls-chpn-op25-e07',
  'cls-chpn-op25-e08',
  'cls-chpn-op25-e09',
  'cls-chpn-op25-e10',
  'cls-chpn-op9-3',
  'cls-chpn-op15-1',
  'cls-chpn-op15-2',
  'cls-chpn-op15-3',
  'cls-chpn-op32-1',
  'cls-chpn-op32-2',
  'cls-chpn-op37-1',
  'cls-chpn-op37-2',
  'cls-chpn-op48-1',
  'cls-chpn-op48-2',
  'cls-chpn-op55-1',
  'cls-chpn-op55-2',
  'cls-chpn-op62-1',
  'cls-chpn-op62-2',
  'cls-chpn-op72-1',
  'cls-chpn-op34-1',
  'cls-chpn-op34-2',
  'cls-chpn-op34-3',
  'cls-chpn-op42',
  'cls-chpn-op64-3',
  'cls-chpn-op69-1',
  'cls-chpn-op69-2',
  'cls-chpn-op70-1',
  'cls-chpn-op70-2',
  'cls-chpn-op70-3',
]);

const CRAIGSAPP_MOZART_IDS = new Set([
  'cls-pd-mz-k310-1',
  'cls-pd-mz-k310-2',
  'cls-pd-mz-k310-3',
  'cls-pd-mz-k330-2',
  'cls-pd-mz-k331-2',
  'cls-pd-mz-k332-2',
  'cls-pd-mz-k332-3',
  'cls-pd-mz-k333-2',
  'cls-pd-mz-k333-3',
]);

const CRAIGSAPP_BEETHOVEN_IDS = new Set([
  'cls-pd-beet-op28-1',
  'cls-pd-beet-op31-2-1',
  'cls-pd-beet-op31-2-2',
  'cls-pd-beet-op31-2-3',
  'cls-pd-beet-op79-1',
]);

const CRAIGSAPP_JOPLIN_IDS = new Set([
  'cls-pd-joplin-easy-winners',
  'cls-pd-joplin-pineapple-rag',
  'cls-pd-joplin-bethena',
  'cls-pd-joplin-solace',
]);

const PIANO_LED_IDS = new Set([
  'ost-melody-of-the-night',
  'ost-shi-jin-smile',
  'whitney-i-will-always-love-you',
  'onerepublic-apologize',
  'adele-hello',
  'adele-all-i-ask',
  'sia-unstoppable',
  'lady-gaga-always-remember-us-this-way',
  'mod-beethoven-virus',
  'mod-bond-victory',
]);

const LYNRI_IDS = new Set([
  'ost-call-of-silence',
  'ost-flower-dance',
  'ost-merry-christmas-mr-lawrence',
  'ost-always-with-me',
  'ost-summer',
  'ost-one-summers-day',
  'ost-merry-go-round',
  'ost-ocean-view',
  'ost-totoro',
  'ost-ashitaka',
  'ost-name-of-life',
  'ost-river-flows',
  'ost-kiss-the-rain',
  'ost-maybe',
  'ost-adeline',
  'ost-a-comme-amour',
  'ost-souvenir-denfance',
  'ost-love-is-blue',
  'ost-butterfly-lovers',
  'ost-cornfield-chase',
  'ost-nuvole-bianche',
  'ost-experience',
  'ost-amelie',
  'ost-comptine',
  'ost-suzume',
  'ost-sparkle',
  'ost-unravel',
  'ost-orange',
  'ost-sadness-sorrow',
  'mod-ext-yiruma-reason',
  'ost-piano-katawaredoki',
  'mod-yiruma-reminiscent',
  'ost-oscar-oppenheimer-music',
  'mod-rach-paganini-var18',
  'mod-yiruma-love-me',
  'ost-star-wars-imperial-march',
  'ost-oscar-titanic-portrait',
  'ost-zimmer-interstellar-first-step',
  'mod-liszt-rhap06-arr',
  'mod-saint-saens-danse-macabre',
  'mod-turkish-march-jazz',
  'mod-volodos-turkish-march',
  'ost-film-james-bond-theme',
  'ost-oscar-mission-impossible',
  'ost-oscar-reflection-mulan',
  'ost-oscar-skyfall',
  'ost-oscar-surface-pressure',
  'ost-game-hopes-dreams',
  'ost-game-true-hero',
  'ost-game-his-theme',
]);

const ADL_PIANO_MIDI_IDS = new Set([
  'mod-ext-einaudi-in-unaltra-vita',
  'mod-ext-einaudi-bella-notte',
  'mod-ext-kitaro-delight',
  'pop-ext-let-it-be',
  'pop-ext-yesterday',
  'pop-ext-blackbird',
  'pop-ext-can-you-feel-love',
  'pop-ext-circle-of-life',
  'pop-ext-honesty',
]);

const EOP_POP_SPECIAL_IDS = new Set([
  'chuan-qi',
  'oasis-dont-look-back-in-anger',
  'rihanna-stay',
]);

const MUTOPIA_SCHUMANN_68_NUMS = new Set([
  3, 4, 5, 6, 7, 9, 11, 13, 14, 16, 18, 25, 26, 32, 36,
]);

function resolveSourceRepo(entry) {
  const { id, category } = entry;

  // 1. Beginner
  if (BEGINNER_CORE_IDS.has(id)) return 'ypwhs/PianoVis';
  if (MUSETRAINER_BEGINNER_IDS.has(id)) return 'musetrainer/library';
  if (POP909_BEGINNER_IDS.has(id)) return 'music-x-lab/POP909-Dataset';
  if (DACAPO_BEGINNER_EXTRA_IDS.has(id)) return 'ya-luotao/dacapo';
  if (DACAPO_BEGINNER_WORLD_IDS.has(id)) return 'ya-luotao/dacapo';
  if (PIANOR_BEGINNER_WORLD_IDS.has(id)) return 'inq-OS/pianor';
  if (EOP_BEGINNER_WORLD_IDS.has(id)) return 'hsdllcw/everyonepiano-music-database';
  if (id.startsWith('beg-world-')) return 'MutopiaProject/MutopiaProject';
  if (id.startsWith('beg-')) return 'hsdllcw/everyonepiano-music-database';

  // 2. Shared musetrainer repertoire (classical + modern)
  if (MUSETRAINER_NON_BEGINNER_IDS.has(id)) return 'musetrainer/library';

  // 3. Explicit multi-category exceptions
  if (id === 'ost-screwbot-factory-world-scales') return 'ypwhs/PianoVis';
  if (id === 'mod-spider-at-midnight') return 'ypwhs/PianoVis';
  if (id === 'mod-juebie-shu') return 'ypwhs/PianoVis';
  if (id === 'ost-lalaland-someone-in-the-crowd') return 'ypwhs/PianoVis';
  if (id === 'ost-lalaland-mia-sebastian') return 'thewildwestmidis/midis';
  if (id === 'ost-lalaland-another-day-of-sun') return 'mjkaufer/jamnetic-algorhythms';
  if (PIANO_LED_IDS.has(id)) return 'quangvu16/Piano-Led';
  if (LYNRI_IDS.has(id)) return 'Lynri-Watts/midi-model-fork';
  if (ADL_PIANO_MIDI_IDS.has(id)) return 'lucasnfe/adl-piano-midi';

  // 4. Etudes
  if (category === 'etude') {
    if (DACAPO_ETUDE_IDS.has(id)) return 'ya-luotao/dacapo';
    if (id === 'etude-burg-op100-25') return 'ArturoBarrios/MusicClassification';
    if (id === 'etude-czerny-599-28') return 'pianoml.org';
    if (id === 'etude-czerny-599-47') return 'wwelder/fur-elise';
    if (id === 'etude-pd-moszkowski-36-6') return 'piano-midi.de';
    if (id.startsWith('etude-pd-scarlatti-')) return 'craigsapp/scarlatti-keyboard-sonatas';
    if (id.startsWith('etude-bach-inv-') || id.startsWith('etude-bach-sinf-')) {
      return MUTOPIA_ETUDE_IDS.has(id)
        ? 'MutopiaProject/MutopiaProject'
        : 'humdrum-tools/inventions';
    }
    if (MUTOPIA_ETUDE_IDS.has(id)) return 'MutopiaProject/MutopiaProject';
    if (PPP_ETUDE_IDS.has(id)) return 'kimyir111/PPP';
    if (id.startsWith('etude-czerny-849-') || id.startsWith('etude-czerny-299-')) {
      return 'kimyir111/PPP';
    }
    if (id.startsWith('etude-clem-36-')) return 'piano-midi.de';
    if (id.startsWith('etude-burg-op100-')) {
      const num = Number(id.slice('etude-burg-op100-'.length));
      if (PIANOR_BURG_100_NUMS.has(num)) return 'inq-OS/pianor';
      if (MUTOPIA_BURG_100_NUMS.has(num)) return 'MutopiaProject/MutopiaProject';
      return 'kimyir111/PPP';
    }
    if (id.startsWith('etude-burg-')) return 'piano-midi.de';
    if (id.startsWith('etude-beyer-101-')) {
      const num = Number(id.slice('etude-beyer-101-'.length));
      if (num >= 8 && num <= 31) return 'kimyir111/PPP';
      if (PIANOR_BEYER_NUMS.has(num)) return 'inq-OS/pianor';
      if (EOP_BEYER_PD_NUMS.has(num)) return 'hsdllcw/everyonepiano-music-database';
      return 'hsdllcw/everyonepiano-music-database';
    }
    if (id.startsWith('etude-hanon-')) {
      const num = Number(id.slice('etude-hanon-'.length));
      if (num >= 1 && num <= 10) return 'MutopiaProject/MutopiaProject';
      if (num >= 11 && num <= 31) return 'hsdllcw/everyonepiano-music-database';
      return 'ya-luotao/dacapo';
    }
    if (id.startsWith('etude-czerny-599-')) {
      const num = Number(id.slice('etude-czerny-599-'.length));
      if (EOP_CZERNY_599_NUMS.has(num)) return 'hsdllcw/everyonepiano-music-database';
      return 'inq-OS/pianor';
    }
    if (id === 'etude-czerny-821-12' || id === 'etude-czerny-821-17') {
      return 'inq-OS/pianor';
    }
    if (id.startsWith('etude-czerny-821-') || id.startsWith('etude-czerny-840-')) {
      return 'MutopiaProject/MutopiaProject';
    }
    throw new Error(`Unmapped etude song sourceRepo: ${id}`);
  }

  // 5. Classical
  if (category === 'classical') {
    if (EOP_CLASSICAL_IDS.has(id)) return 'hsdllcw/everyonepiano-music-database';
    if (id.startsWith('cls-bach-wtc1-') || id.startsWith('cls-bach-wtc2-')) {
      return 'humdrum-tools/bach-wtc';
    }
    if (CHOPIN_FIRST_EDITIONS_IDS.has(id)) return 'pl-wnifc/humdrum-chopin-first-editions';
    if (CRAIGSAPP_MOZART_IDS.has(id)) return 'craigsapp/mozart-piano-sonatas';
    if (CRAIGSAPP_BEETHOVEN_IDS.has(id)) return 'craigsapp/beethoven-piano-sonatas';
    if (CRAIGSAPP_JOPLIN_IDS.has(id)) return 'craigsapp/joplin';
    if (id.startsWith('cls-pd-scarlatti-')) return 'craigsapp/scarlatti-keyboard-sonatas';
    if (MUTOPIA_CLASSICAL_IDS.has(id)) return 'MutopiaProject/MutopiaProject';
    if (id.startsWith('cls-scn68-')) {
      const num = Number(id.slice('cls-scn68-'.length));
      if (MUTOPIA_SCHUMANN_68_NUMS.has(num)) return 'MutopiaProject/MutopiaProject';
    }
    if (PIANO_MIDI_ROMANTIC_IDS.has(id)) return 'piano-midi.de';
    if (id.startsWith('cls-')) return 'piano-midi.de';
    throw new Error(`Unmapped classical song sourceRepo: ${id}`);
  }

  // 6. Modern / OST / Pop
  if (category === 'modern' || category === 'ost') {
    return 'hsdllcw/everyonepiano-music-database';
  }
  if (category === 'pop') {
    if (
      id.startsWith('pop-eason-') ||
      id.startsWith('pop-famous-') ||
      id.startsWith('pop-fiona-') ||
      id.startsWith('pop-ext-') ||
      EOP_POP_SPECIAL_IDS.has(id)
    ) {
      return 'hsdllcw/everyonepiano-music-database';
    }
    return 'music-x-lab/POP909-Dataset';
  }

  throw new Error(`Unmapped song sourceRepo: ${id} (category=${category})`);
}

/**
 * Classifies a piano catalog entry into copyright status, license label, and canonical sourceRepo.
 */
export function classifyPianoSong(entry) {
  const sourceRepo = resolveSourceRepo(entry);
  const meta = CANONICAL_REPO_META[sourceRepo];
  if (!meta) {
    throw new Error(`Unknown canonical sourceRepo "${sourceRepo}" for song "${entry.id}"`);
  }

  let copyrightStatus = 'external';
  if (entry.category === 'etude' || entry.category === 'classical') {
    copyrightStatus = 'public_domain';
  } else if (entry.category === 'beginner') {
    const isBuiltInCore = BEGINNER_CORE_IDS.has(entry.id);
    const isMusetrainerBeginner = MUSETRAINER_BEGINNER_IDS.has(entry.id);
    const isPdWorld = entry.id.startsWith('beg-world-');
    const isPdBeginnerExtra = PUBLIC_DOMAIN_BEGINNER_EXTRA_IDS.has(entry.id);
    if (isBuiltInCore || isMusetrainerBeginner || isPdWorld || isPdBeginnerExtra) {
      copyrightStatus = 'public_domain';
    }
  }

  if (copyrightStatus === 'public_domain' && FORBIDDEN_PUBLIC_DOMAIN_REPOS.has(sourceRepo)) {
    throw new Error(
      `Public-domain classification rejected for song "${entry.id}" from external repo "${sourceRepo}"`,
    );
  }

  const license = copyrightStatus === 'public_domain' ? 'Public Domain' : meta.license;
  return {
    copyrightStatus,
    license,
    sourceRepo,
  };
}
