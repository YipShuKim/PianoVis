import React, { useState } from 'react';
import { ChevronDown, ExternalLink, Star } from 'lucide-react';
import { useAppPreferences } from '../i18n';

const REPO_URL = 'https://github.com/ypwhs/PianoVis';
const DOCS_BASE = `${REPO_URL}/blob/master/docs`;
const STAR_SNAPSHOT_DATE = '2026-12';

interface CreditLink {
  label: string;
  url: string;
  stars?: number;
}

interface CreditItem {
  name: string;
  descZh: string;
  descEn: string;
  badge: string;
  licenseUrl?: string;
  links: Readonly<CreditLink[]>;
}

interface RepoSource {
  name: string;
  count: number;
  url?: string;
  stars?: number;
}

interface ScoreGroup {
  titleZh: string;
  titleEn: string;
  docPath: string;
  noteZh?: string;
  noteEn?: string;
  repos: Readonly<RepoSource[]>;
}

function formatStars(stars: number): string {
  if (stars >= 100_000) return `${Math.round(stars / 1000)}k`;
  if (stars >= 1000) return `${(stars / 1000).toFixed(1)}k`;
  return String(stars);
}

function sortRepos(repos: Readonly<RepoSource[]>): RepoSource[] {
  return [...repos].sort(
    (a, b) =>
      b.count - a.count ||
      (b.stars ?? -1) - (a.stars ?? -1) ||
      a.name.localeCompare(b.name),
  );
}

const AUDIO_CREDITS: Readonly<CreditItem[]> = [
  {
    name: 'Salamander Grand Piano',
    descZh: '钢琴采样 · Alexander Holm',
    descEn: 'Piano Samples · Alexander Holm',
    badge: 'CC-BY-3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
    links: [
      {
        label: 'sfzinstruments/SalamanderGrandPiano',
        url: 'https://github.com/sfzinstruments/SalamanderGrandPiano',
        stars: 294,
      },
      {
        label: 'Tonejs/audio',
        url: 'https://github.com/Tonejs/audio',
        stars: 41,
      },
    ],
  },
  {
    name: 'SolfeSinger',
    descZh: '真人感唱名 · Frieve-A',
    descEn: 'Vocal Solfège · Frieve-A',
    badge: 'MIT',
    licenseUrl: 'https://github.com/Frieve-A/solfesinger',
    links: [
      {
        label: 'Frieve-A/solfesinger',
        url: 'https://github.com/Frieve-A/solfesinger',
        stars: 8,
      },
    ],
  },
  {
    name: 'Solo Violin Samples',
    descZh: '小提琴实录采样',
    descEn: 'Violin Samples',
    badge: 'CC-BY-3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
    links: [
      {
        label: 'nbrosowsky/tonejs-instruments',
        url: 'https://github.com/nbrosowsky/tonejs-instruments',
        stars: 558,
      },
    ],
  },
  {
    name: 'Classical Guitar Samples',
    descZh: '古典吉他实录采样 · Freesound quartertone',
    descEn: 'Guitar Samples · Freesound quartertone',
    badge: 'CC-BY-3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
    links: [
      {
        label: 'nbrosowsky/tonejs-instruments',
        url: 'https://github.com/nbrosowsky/tonejs-instruments',
        stars: 558,
      },
    ],
  },
  {
    name: 'Salamander Drumkit',
    descZh: '架子鼓实录采样 · Alexander Holm (Rytmenpinne)',
    descEn: 'Acoustic Drumkit · Alexander Holm (Rytmenpinne)',
    badge: 'CC-BY-SA-3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    links: [
      {
        label: 'archive.org/details/SalamanderDrumkit',
        url: 'https://archive.org/details/SalamanderDrumkit',
      },
      {
        label: 'endolith/Salamander-Drumkit',
        url: 'https://github.com/endolith/Salamander-Drumkit',
        stars: 33,
      },
    ],
  },
];

const MODEL_CREDITS: Readonly<CreditItem[]> = [
  {
    name: '3D Hand Models',
    descZh: '双手模型 · @webxr-input-profiles/assets',
    descEn: 'Hand Models · @webxr-input-profiles/assets',
    badge: 'MIT',
    licenseUrl: 'https://github.com/immersive-web/webxr-input-profiles',
    links: [
      {
        label: 'immersive-web/webxr-input-profiles',
        url: 'https://github.com/immersive-web/webxr-input-profiles',
        stars: 219,
      },
    ],
  },
  {
    name: '3D Drummer Character',
    descZh: '鼓手人物模型 (drummer.glb)',
    descEn: 'Drummer Character (drummer.glb)',
    badge: 'MIT',
    licenseUrl: 'https://github.com/mrdoob/three.js/blob/dev/LICENSE',
    links: [
      {
        label: 'mrdoob/three.js',
        url: 'https://github.com/mrdoob/three.js',
        stars: 122143,
      },
    ],
  },
  {
    name: '3D Violin Model',
    descZh: '小提琴模型 (violin.glb) · Voldepreuss',
    descEn: 'Violin Model (violin.glb) · Voldepreuss',
    badge: 'CC-BY-4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    links: [
      {
        label: 'Sketchfab · Voldepreuss/violin',
        url: 'https://sketchfab.com/3d-models/violin-0162dea1b1044cd281c57af5e5fc2046',
      },
    ],
  },
  {
    name: '3D Violin Bow',
    descZh: '小提琴琴弓 (bow.glb) · CharlotteMeehan',
    descEn: 'Violin Bow (bow.glb) · CharlotteMeehan',
    badge: 'CC-BY-4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    links: [
      {
        label: 'Sketchfab · CharlotteMeehan/violin-bow',
        url: 'https://sketchfab.com/3d-models/violin-bow-af332828a42f4f8cbbe81bea3de0b00d',
      },
    ],
  },
  {
    name: '3D Classical Guitar',
    descZh: '古典吉他模型 (guitar.glb) · Ya / Yarik16',
    descEn: 'Guitar Model (guitar.glb) · Ya / Yarik16',
    badge: 'CC-BY-4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    links: [
      {
        label: 'Sketchfab · Yarik16/guitar',
        url: 'https://sketchfab.com/3d-models/guitar-f8ccd75e8c2648ffbbc9e6208ed919c1',
      },
    ],
  },
];

const SCORE_SOURCE_GROUPS: Readonly<ScoreGroup[]> = [
  {
    titleZh: '钢琴曲库（1,571 首 · 24 个源）',
    titleEn: 'Piano Repertoire (1,571 · 24 sources)',
    docPath: 'SCORE_SOURCES.md',
    repos: sortRepos([
      { name: 'hsdllcw/everyonepiano-music-database', count: 456, stars: 44, url: 'https://github.com/hsdllcw/everyonepiano-music-database' },
      { name: 'piano-midi.de', count: 226, url: 'https://www.piano-midi.de/' },
      { name: 'music-x-lab/POP909-Dataset', count: 213, stars: 431, url: 'https://github.com/music-x-lab/POP909-Dataset' },
      { name: 'MutopiaProject/MutopiaProject', count: 149, stars: 322, url: 'https://github.com/MutopiaProject/MutopiaProject' },
      { name: 'inq-OS/pianor', count: 99, stars: 3, url: 'https://github.com/inq-OS/pianor' },
      { name: 'humdrum-tools/bach-wtc', count: 92, stars: 8, url: 'https://github.com/humdrum-tools/bach-wtc' },
      { name: 'kimyir111/PPP', count: 73, stars: 0, url: 'https://github.com/kimyir111/PPP' },
      { name: 'musetrainer/library', count: 45, stars: 125, url: 'https://github.com/musetrainer/library' },
      { name: 'craigsapp/scarlatti-keyboard-sonatas', count: 44, stars: 5, url: 'https://github.com/craigsapp/scarlatti-keyboard-sonatas' },
      { name: 'pl-wnifc/humdrum-chopin-first-editions', count: 39, stars: 11, url: 'https://github.com/pl-wnifc/humdrum-chopin-first-editions' },
      { name: 'ya-luotao/dacapo', count: 32, stars: 18, url: 'https://github.com/ya-luotao/dacapo' },
      { name: 'Lynri-Watts/midi-model-fork', count: 30, stars: 3, url: 'https://github.com/Lynri-Watts/midi-model-fork' },
      { name: 'humdrum-tools/inventions', count: 26, stars: 3, url: 'https://github.com/humdrum-tools/inventions' },
      { name: 'lucasnfe/adl-piano-midi', count: 9, stars: 71, url: 'https://github.com/lucasnfe/adl-piano-midi' },
      { name: 'craigsapp/mozart-piano-sonatas', count: 9, stars: 25, url: 'https://github.com/craigsapp/mozart-piano-sonatas' },
      { name: 'quangvu16/Piano-Led', count: 8, stars: 1, url: 'https://github.com/quangvu16/Piano-Led' },
      { name: 'ypwhs/PianoVis', count: 7, stars: 1, url: REPO_URL },
      { name: 'craigsapp/beethoven-piano-sonatas', count: 5, stars: 16, url: 'https://github.com/craigsapp/beethoven-piano-sonatas' },
      { name: 'craigsapp/joplin', count: 4, stars: 8, url: 'https://github.com/craigsapp/joplin' },
      { name: 'thewildwestmidis/midis', count: 1, stars: 25, url: 'https://github.com/thewildwestmidis/midis' },
      { name: 'mjkaufer/jamnetic-algorhythms', count: 1, stars: 4, url: 'https://github.com/mjkaufer/jamnetic-algorhythms' },
      { name: 'ArturoBarrios/MusicClassification', count: 1, stars: 1, url: 'https://github.com/ArturoBarrios/MusicClassification' },
      { name: 'wwelder/fur-elise', count: 1, stars: 1, url: 'https://github.com/wwelder/fur-elise' },
      { name: 'pianoml.org', count: 1, url: 'https://pianoml.org/' },
    ]),
  },
  {
    titleZh: '小提琴曲库（340 首 · 27 个源）',
    titleEn: 'Violin Repertoire (340 · 27 sources)',
    docPath: 'VIOLIN_SCORE_SOURCES.md',
    repos: sortRepos([
      { name: 'Lynri-Watts/midi-model-fork', count: 70, stars: 3, url: 'https://github.com/Lynri-Watts/midi-model-fork' },
      { name: 'MutopiaProject/MutopiaProject', count: 55, stars: 322, url: 'https://github.com/MutopiaProject/MutopiaProject' },
      { name: 'salu133445/bach-violin-dataset', count: 27, stars: 40, url: 'https://github.com/salu133445/bach-violin-dataset' },
      { name: 'presto.fuzzylogic.co.za/etudes', count: 25, url: 'https://presto.fuzzylogic.co.za/etudes' },
      { name: 'crescendoacademyec/inicio', count: 23, stars: 0, url: 'https://github.com/crescendoacademyec/inicio' },
      { name: 'lemonzi/caprice-studio', count: 15, stars: 0, url: 'https://github.com/lemonzi/caprice-studio' },
      { name: 'OpenScore/StringQuartets', count: 14, stars: 37, url: 'https://github.com/OpenScore/StringQuartets' },
      { name: 'ptigas/markovjam', count: 13, stars: 6, url: 'https://github.com/ptigas/markovjam' },
      { name: 'nctamer/violin-etudes', count: 13, stars: 2, url: 'https://github.com/nctamer/violin-etudes' },
      { name: 'cuthbertLab/music21', count: 12, stars: 2665, url: 'https://github.com/cuthbertLab/music21' },
      { name: 'bel28kent/telemann', count: 12, stars: 3, url: 'https://github.com/bel28kent/telemann' },
      { name: 'bitmidi.com', count: 11, url: 'https://bitmidi.com/' },
      { name: 'thewildwestmidis/midis', count: 7, stars: 25, url: 'https://github.com/thewildwestmidis/midis' },
      { name: 'Tsung-Ping/Violin-Fingering-Generation', count: 7, stars: 13, url: 'https://github.com/Tsung-Ping/Violin-Fingering-Generation' },
      { name: 'GCraftsman/pd-score-corpus', count: 7, stars: 0, url: 'https://github.com/GCraftsman/pd-score-corpus' },
      { name: 'baobach/abc_search', count: 6, stars: 0, url: 'https://github.com/baobach/abc_search' },
      { name: 'hsdllcw/everyonepiano-music-database', count: 4, stars: 44, url: 'https://github.com/hsdllcw/everyonepiano-music-database' },
      { name: 'eat-sleep-code-repeat-it/mumupu', count: 4, stars: 0, url: 'https://github.com/eat-sleep-code-repeat-it/mumupu' },
      { name: 'syntithenai/abc2book', count: 3, stars: 12, url: 'https://github.com/syntithenai/abc2book' },
      { name: 'jukedeck/nottingham-dataset', count: 2, stars: 149, url: 'https://github.com/jukedeck/nottingham-dataset' },
      { name: 'Bill-Gray/abc', count: 2, stars: 3, url: 'https://github.com/Bill-Gray/abc' },
      { name: 'DIYgod/fiddlehead-library', count: 2, stars: 1, url: 'https://github.com/DIYgod/fiddlehead-library' },
      { name: 'rajeshprasanth/Violin-Etudes', count: 2, stars: 0, url: 'https://github.com/rajeshprasanth/Violin-Etudes' },
      { name: 'baojie/violin', count: 1, stars: 0, url: 'https://github.com/baojie/violin' },
      { name: 'craigsapp/vivaldi-op6', count: 1, stars: 0, url: 'https://github.com/craigsapp/vivaldi-op6' },
      { name: 'tedmuller.us/Piano/Meditation', count: 1, url: 'https://tedmuller.us/Piano/Meditation/' },
      { name: 'wikimedia-commons/Antoni-Stewart', count: 1, url: 'https://commons.wikimedia.org/' },
    ]),
  },
  {
    titleZh: '吉他曲库（361 首 · 6 个源）',
    titleEn: 'Guitar Repertoire (361 · 6 sources)',
    docPath: 'GUITAR_SCORE_SOURCES.md',
    repos: sortRepos([
      { name: 'maximoskp/classical_guitar_midi', count: 199, stars: 1, url: 'https://github.com/maximoskp/classical_guitar_midi' },
      { name: 'MutopiaProject/MutopiaProject', count: 89, stars: 322, url: 'https://github.com/MutopiaProject/MutopiaProject' },
      { name: 'jitashe.org', count: 51, url: 'https://www.jitashe.org/' },
      { name: 'amamiya-yuuko/AnimeTAB', count: 16, stars: 9, url: 'https://github.com/amamiya-yuuko/AnimeTAB' },
      { name: 'GCraftsman/pd-score-corpus', count: 5, stars: 0, url: 'https://github.com/GCraftsman/pd-score-corpus' },
      { name: 'Lynri-Watts/midi-model-fork', count: 1, stars: 3, url: 'https://github.com/Lynri-Watts/midi-model-fork' },
    ]),
  },
  {
    titleZh: '架子鼓曲库（83 首 · 5 个公开源）',
    titleEn: 'Drums Repertoire (83 · 5 sources)',
    docPath: 'DRUMS_SCORE_SOURCES.md',
    noteZh: '51 首含同源多轨伴奏，14 首真人实录，18 首 CC0 教学谱',
    noteEn: '51 with same-source backing, 14 human recordings, 18 CC0 studies',
    repos: sortRepos([
      { name: 'thewildwestmidis/midis', count: 28, stars: 25, url: 'https://github.com/thewildwestmidis/midis' },
      { name: 'jitashe.org', count: 22, url: 'https://www.jitashe.org/' },
      { name: 'jkobti/stickflow-drum-patterns', count: 18, stars: 3, url: 'https://github.com/jkobti/stickflow-drum-patterns' },
      { name: 'magenta/groove-midi-dataset', count: 14, url: 'https://magenta.tensorflow.org/datasets/groove' },
      { name: 'bitmidi.com', count: 1, url: 'https://bitmidi.com/' },
    ]),
  },
];

export const CreditsSection: React.FC = () => {
  const { lang } = useAppPreferences();
  const isEn = lang === 'en';
  const [open, setOpen] = useState(false);

  return (
    <section className="drawer-section">
      <div className="drawer-section-head">
        <h3 className="drawer-section-title">
          {isEn ? 'Open Source & Credits' : '开源与致谢'}
        </h3>
      </div>

      <div className="drawer-card">
        {/* Default visible: project's own open-source declaration */}
        <div className="drawer-credits-primary">
          <div className="drawer-credit-block">
            <div className="drawer-credit-row">
              <div className="drawer-credit-main">
                <span className="drawer-credit-name">PianoVis</span>
                <span className="drawer-credit-desc">
                  {isEn
                    ? 'App Source & 3D Engine'
                    : '应用源码与 3D 引擎'}
                </span>
              </div>
              <a
                className="drawer-credit-badge"
                href={`${REPO_URL}/blob/master/LICENSE`}
                target="_blank"
                rel="noopener noreferrer"
              >
                MIT
              </a>
            </div>
            <div className="drawer-repo-grid">
              <a
                className="drawer-repo-chip"
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="drawer-repo-name">ypwhs/PianoVis</span>
                <span className="drawer-repo-meta">
                  <span className="drawer-repo-stars">
                    <Star size={9} aria-hidden="true" />
                    {formatStars(1)}
                  </span>
                  <ExternalLink size={9} className="drawer-repo-ext" aria-hidden="true" />
                </span>
              </a>
            </div>
          </div>
        </div>

        <div className="drawer-divider" aria-hidden="true" />

        {/* Collapsed by default: all third-party audio, 3D models, and complete score sources */}
        <button
          type="button"
          className="drawer-accordion-trigger"
          aria-expanded={open}
          data-testid="credits-accordion-trigger"
          onClick={() => setOpen((prev) => !prev)}
        >
          <span className="drawer-accordion-left">
            <span className="drawer-accordion-title">
              {isEn
                ? 'Third-Party Scores, Audio & 3D Models'
                : '第三方曲谱、音源与三维模型致谢'}
            </span>
          </span>
          <span className="drawer-accordion-right">
            {!open && (
              <span className="drawer-accordion-summary">
                {isEn ? 'Scores · Audio · 3D' : '曲谱 · 音源 · 模型'}
              </span>
            )}
            <ChevronDown
              size={15}
              className={`drawer-accordion-chevron ${open ? 'is-open' : ''}`}
              aria-hidden="true"
            />
          </span>
        </button>

        {open && (
          <>
            <div className="drawer-divider" aria-hidden="true" />
            <div className="drawer-credits-collapse">
              <div className="drawer-credits-group">
                <div className="drawer-credits-group-head">
                  <div className="drawer-credits-group-label">
                    {isEn ? 'Score Sources (Sorted by Count)' : '四乐器曲谱来源（按收录数排序）'}
                  </div>
                  <div className="drawer-credits-snapshot">
                    {isEn
                      ? `Stars: ${STAR_SNAPSHOT_DATE} snapshot`
                      : `Star 静态快照 · ${STAR_SNAPSHOT_DATE}`}
                  </div>
                </div>
                {SCORE_SOURCE_GROUPS.map((group) => (
                  <div key={group.docPath} className="drawer-credits-source-item">
                    <div className="drawer-credits-source-head">
                      <span className="drawer-credit-name">
                        {isEn ? group.titleEn : group.titleZh}
                      </span>
                      <a
                        className="drawer-credits-doc-link"
                        href={`${DOCS_BASE}/${group.docPath}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <span>{isEn ? 'Details' : '明细'}</span>
                        <ExternalLink size={10} aria-hidden="true" />
                      </a>
                    </div>
                    {(group.noteZh || group.noteEn) && (
                      <div className="drawer-credits-note">
                        {isEn ? group.noteEn : group.noteZh}
                      </div>
                    )}
                    <div className="drawer-repo-grid">
                      {group.repos.map((repo) => {
                        const content = (
                          <>
                            <span className="drawer-repo-name">{repo.name}</span>
                            <span className="drawer-repo-meta">
                              <span className="drawer-repo-count">
                                {isEn ? repo.count : `${repo.count} 首`}
                              </span>
                              {repo.stars !== undefined && (
                                <span className="drawer-repo-stars">
                                  <Star size={9} aria-hidden="true" />
                                  {formatStars(repo.stars)}
                                </span>
                              )}
                            </span>
                          </>
                        );
                        return repo.url ? (
                          <a
                            key={repo.name}
                            className="drawer-repo-chip"
                            href={repo.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {content}
                          </a>
                        ) : (
                          <span key={repo.name} className="drawer-repo-chip is-static">
                            {content}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="drawer-credits-group">
                <div className="drawer-credits-group-label">
                  {isEn ? 'Audio Samples' : '音源采样'}
                </div>
                {AUDIO_CREDITS.map((item) => (
                  <div key={item.name} className="drawer-credit-block">
                    <div className="drawer-credit-row">
                      <div className="drawer-credit-main">
                        <span className="drawer-credit-name">{item.name}</span>
                        <span className="drawer-credit-desc">
                          {isEn ? item.descEn : item.descZh}
                        </span>
                      </div>
                      {item.licenseUrl ? (
                        <a
                          className="drawer-credit-badge"
                          href={item.licenseUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {item.badge}
                        </a>
                      ) : (
                        <span className="drawer-credit-badge is-static">{item.badge}</span>
                      )}
                    </div>
                    <div className="drawer-repo-grid">
                      {item.links.map((link) => (
                        <a
                          key={`${item.name}-${link.url}`}
                          className="drawer-repo-chip"
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <span className="drawer-repo-name">{link.label}</span>
                          <span className="drawer-repo-meta">
                            {link.stars !== undefined && (
                              <span className="drawer-repo-stars">
                                <Star size={9} aria-hidden="true" />
                                {formatStars(link.stars)}
                              </span>
                            )}
                            <ExternalLink size={9} className="drawer-repo-ext" aria-hidden="true" />
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="drawer-credits-group">
                <div className="drawer-credits-group-label">
                  {isEn ? '3D Models' : '三维模型'}
                </div>
                {MODEL_CREDITS.map((item) => (
                  <div key={item.name} className="drawer-credit-block">
                    <div className="drawer-credit-row">
                      <div className="drawer-credit-main">
                        <span className="drawer-credit-name">{item.name}</span>
                        <span className="drawer-credit-desc">
                          {isEn ? item.descEn : item.descZh}
                        </span>
                      </div>
                      {item.licenseUrl ? (
                        <a
                          className="drawer-credit-badge"
                          href={item.licenseUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {item.badge}
                        </a>
                      ) : (
                        <span className="drawer-credit-badge is-static">{item.badge}</span>
                      )}
                    </div>
                    <div className="drawer-repo-grid">
                      {item.links.map((link) => (
                        <a
                          key={`${item.name}-${link.url}`}
                          className="drawer-repo-chip"
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <span className="drawer-repo-name">{link.label}</span>
                          <span className="drawer-repo-meta">
                            {link.stars !== undefined && (
                              <span className="drawer-repo-stars">
                                <Star size={9} aria-hidden="true" />
                                {formatStars(link.stars)}
                              </span>
                            )}
                            <ExternalLink size={9} className="drawer-repo-ext" aria-hidden="true" />
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
};

export default CreditsSection;
