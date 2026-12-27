import React, { useState } from 'react';
import { ChevronDown, ExternalLink, Star } from 'lucide-react';
import { getUiText, useAppPreferences, type UiTextBundle } from '../i18n';

const REPO_URL = 'https://github.com/ypwhs/PianoVis';
const DOCS_BASE = `${REPO_URL}/blob/master/docs`;
const STAR_SNAPSHOT_DATE = '2026-12';

interface CreditLink {
  label: string;
  url: string;
  stars?: number;
}

interface CreditItem<K extends string = string> {
  name: string;
  descKey: K;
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

type ScoreGroupTitleKey =
  | 'pianoGroupTitle'
  | 'violinGroupTitle'
  | 'guitarGroupTitle'
  | 'drumsGroupTitle';

interface ScoreGroup {
  titleKey: ScoreGroupTitleKey;
  docPath: string;
  noteKey?: 'drumsGroupNote';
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

const AUDIO_CREDITS: Readonly<CreditItem<keyof UiTextBundle['credits']['audioDescs']>[]> = [
  {
    name: 'Salamander Grand Piano',
    descKey: 'salamander',
    badge: 'CC-BY-3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
    links: [
      {
        label: 'sfzinstruments/SalamanderGrandPiano',
        url: 'https://github.com/sfzinstruments/SalamanderGrandPiano',
        stars: 322,
      },
      {
        label: 'Tonejs/audio',
        url: 'https://github.com/Tonejs/audio',
        stars: 42,
      },
    ],
  },
  {
    name: 'SolfeSinger',
    descKey: 'solfesinger',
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
    descKey: 'violin',
    badge: 'CC-BY-3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
    links: [
      {
        label: 'nbrosowsky/tonejs-instruments',
        url: 'https://github.com/nbrosowsky/tonejs-instruments',
        stars: 561,
      },
    ],
  },
  {
    name: 'Classical Guitar Samples',
    descKey: 'guitar',
    badge: 'CC-BY-3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
    links: [
      {
        label: 'nbrosowsky/tonejs-instruments',
        url: 'https://github.com/nbrosowsky/tonejs-instruments',
        stars: 561,
      },
    ],
  },
  {
    name: 'Salamander Drumkit',
    descKey: 'drums',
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

const MODEL_CREDITS: Readonly<CreditItem<keyof UiTextBundle['credits']['modelDescs']>[]> = [
  {
    name: '3D Hand Models',
    descKey: 'hands',
    badge: 'MIT',
    licenseUrl: 'https://github.com/immersive-web/webxr-input-profiles',
    links: [
      {
        label: 'immersive-web/webxr-input-profiles',
        url: 'https://github.com/immersive-web/webxr-input-profiles',
        stars: 221,
      },
    ],
  },
  {
    name: '3D Drummer Character',
    descKey: 'drummer',
    badge: 'MIT',
    licenseUrl: 'https://github.com/mrdoob/three.js/blob/dev/LICENSE',
    links: [
      {
        label: 'mrdoob/three.js',
        url: 'https://github.com/mrdoob/three.js',
        stars: 122532,
      },
    ],
  },
  {
    name: '3D Violin Model',
    descKey: 'violin',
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
    descKey: 'bow',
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
    descKey: 'guitar',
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
    titleKey: 'pianoGroupTitle',
    docPath: 'SCORE_SOURCES.md',
    repos: sortRepos([
      { name: 'hsdllcw/everyonepiano-music-database', count: 837, stars: 44, url: 'https://github.com/hsdllcw/everyonepiano-music-database' },
      { name: 'piano-midi.de', count: 229, url: 'https://www.piano-midi.de/' },
      { name: 'music-x-lab/POP909-Dataset', count: 213, stars: 431, url: 'https://github.com/music-x-lab/POP909-Dataset' },
      { name: 'MutopiaProject/MutopiaProject', count: 149, stars: 323, url: 'https://github.com/MutopiaProject/MutopiaProject' },
      { name: 'inq-OS/pianor', count: 99, stars: 3, url: 'https://github.com/inq-OS/pianor' },
      { name: 'humdrum-tools/bach-wtc', count: 92, stars: 8, url: 'https://github.com/humdrum-tools/bach-wtc' },
      { name: 'kimyir111/PPP', count: 73, stars: 0, url: 'https://github.com/kimyir111/PPP' },
      { name: 'musetrainer/library', count: 45, stars: 125, url: 'https://github.com/musetrainer/library' },
      { name: 'craigsapp/scarlatti-keyboard-sonatas', count: 44, stars: 5, url: 'https://github.com/craigsapp/scarlatti-keyboard-sonatas' },
      { name: 'pl-wnifc/humdrum-chopin-first-editions', count: 39, stars: 11, url: 'https://github.com/pl-wnifc/humdrum-chopin-first-editions' },
      { name: 'ya-luotao/dacapo', count: 32, stars: 19, url: 'https://github.com/ya-luotao/dacapo' },
      { name: 'Lynri-Watts/midi-model-fork', count: 49, stars: 3, url: 'https://github.com/Lynri-Watts/midi-model-fork' },
      { name: 'humdrum-tools/inventions', count: 26, stars: 3, url: 'https://github.com/humdrum-tools/inventions' },
      { name: 'lucasnfe/adl-piano-midi', count: 9, stars: 71, url: 'https://github.com/lucasnfe/adl-piano-midi' },
      { name: 'craigsapp/mozart-piano-sonatas', count: 9, stars: 25, url: 'https://github.com/craigsapp/mozart-piano-sonatas' },
      { name: 'quangvu16/Piano-Led', count: 10, stars: 1, url: 'https://github.com/quangvu16/Piano-Led' },
      { name: 'ypwhs/PianoVis', count: 8, stars: 11, url: REPO_URL },
      { name: 'craigsapp/beethoven-piano-sonatas', count: 5, stars: 17, url: 'https://github.com/craigsapp/beethoven-piano-sonatas' },
      { name: 'craigsapp/joplin', count: 4, stars: 8, url: 'https://github.com/craigsapp/joplin' },
      { name: 'thewildwestmidis/midis', count: 1, stars: 25, url: 'https://github.com/thewildwestmidis/midis' },
      { name: 'mjkaufer/jamnetic-algorhythms', count: 1, stars: 4, url: 'https://github.com/mjkaufer/jamnetic-algorhythms' },
      { name: 'ArturoBarrios/MusicClassification', count: 1, stars: 1, url: 'https://github.com/ArturoBarrios/MusicClassification' },
      { name: 'wwelder/fur-elise', count: 1, stars: 1, url: 'https://github.com/wwelder/fur-elise' },
      { name: 'pianoml.org', count: 1, url: 'https://pianoml.org/' },
    ]),
  },
  {
    titleKey: 'violinGroupTitle',
    docPath: 'VIOLIN_SCORE_SOURCES.md',
    repos: sortRepos([
      { name: 'Lynri-Watts/midi-model-fork', count: 70, stars: 3, url: 'https://github.com/Lynri-Watts/midi-model-fork' },
      { name: 'MutopiaProject/MutopiaProject', count: 55, stars: 323, url: 'https://github.com/MutopiaProject/MutopiaProject' },
      { name: 'salu133445/bach-violin-dataset', count: 27, stars: 40, url: 'https://github.com/salu133445/bach-violin-dataset' },
      { name: 'presto.fuzzylogic.co.za/etudes', count: 25, url: 'https://presto.fuzzylogic.co.za/etudes' },
      { name: 'crescendoacademyec/inicio', count: 23, stars: 0, url: 'https://github.com/crescendoacademyec/inicio' },
      { name: 'lemonzi/caprice-studio', count: 15, stars: 0, url: 'https://github.com/lemonzi/caprice-studio' },
      { name: 'OpenScore/StringQuartets', count: 14, stars: 37, url: 'https://github.com/OpenScore/StringQuartets' },
      { name: 'ptigas/markovjam', count: 13, stars: 6, url: 'https://github.com/ptigas/markovjam' },
      { name: 'nctamer/violin-etudes', count: 13, stars: 2, url: 'https://github.com/nctamer/violin-etudes' },
      { name: 'cuthbertLab/music21', count: 12, stars: 2674, url: 'https://github.com/cuthbertLab/music21' },
      { name: 'bel28kent/telemann', count: 12, stars: 3, url: 'https://github.com/bel28kent/telemann' },
      { name: 'bitmidi.com', count: 11, url: 'https://bitmidi.com/' },
      { name: 'thewildwestmidis/midis', count: 7, stars: 25, url: 'https://github.com/thewildwestmidis/midis' },
      { name: 'Tsung-Ping/Violin-Fingering-Generation', count: 7, stars: 13, url: 'https://github.com/Tsung-Ping/Violin-Fingering-Generation' },
      { name: 'GCraftsman/pd-score-corpus', count: 7, stars: 0, url: 'https://github.com/GCraftsman/pd-score-corpus' },
      { name: 'baobach/abc_search', count: 6, stars: 0, url: 'https://github.com/baobach/abc_search' },
      { name: 'hsdllcw/everyonepiano-music-database', count: 4, stars: 44, url: 'https://github.com/hsdllcw/everyonepiano-music-database' },
      { name: 'eat-sleep-code-repeat-it/mumupu', count: 4, stars: 0, url: 'https://github.com/eat-sleep-code-repeat-it/mumupu' },
      { name: 'syntithenai/abc2book', count: 3, stars: 12, url: 'https://github.com/syntithenai/abc2book' },
      { name: 'jukedeck/nottingham-dataset', count: 2, stars: 150, url: 'https://github.com/jukedeck/nottingham-dataset' },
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
    titleKey: 'guitarGroupTitle',
    docPath: 'GUITAR_SCORE_SOURCES.md',
    repos: sortRepos([
      { name: 'maximoskp/classical_guitar_midi', count: 199, stars: 1, url: 'https://github.com/maximoskp/classical_guitar_midi' },
      { name: 'MutopiaProject/MutopiaProject', count: 89, stars: 323, url: 'https://github.com/MutopiaProject/MutopiaProject' },
      { name: 'jitashe.org', count: 51, url: 'https://www.jitashe.org/' },
      { name: 'amamiya-yuuko/AnimeTAB', count: 16, stars: 9, url: 'https://github.com/amamiya-yuuko/AnimeTAB' },
      { name: 'GCraftsman/pd-score-corpus', count: 5, stars: 0, url: 'https://github.com/GCraftsman/pd-score-corpus' },
      { name: 'Lynri-Watts/midi-model-fork', count: 1, stars: 3, url: 'https://github.com/Lynri-Watts/midi-model-fork' },
    ]),
  },
  {
    titleKey: 'drumsGroupTitle',
    docPath: 'DRUMS_SCORE_SOURCES.md',
    noteKey: 'drumsGroupNote',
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
  const c = getUiText(lang).credits;
  const [open, setOpen] = useState(false);

  return (
    <section className="drawer-section">
      <div className="drawer-section-head">
        <h3 className="drawer-section-title">
          {c.sectionTitle}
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
                  {c.appDesc}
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
                    {formatStars(11)}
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
              {c.thirdPartyTrigger}
            </span>
          </span>
          <span className="drawer-accordion-right">
            {!open && (
              <span className="drawer-accordion-summary">
                {c.thirdPartySummary}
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
                    {c.scoreSourcesHeading}
                  </div>
                  <div className="drawer-credits-snapshot">
                    {c.starsSnapshot(STAR_SNAPSHOT_DATE)}
                  </div>
                </div>
                {SCORE_SOURCE_GROUPS.map((group) => (
                  <div key={group.docPath} className="drawer-credits-source-item">
                    <div className="drawer-credits-source-head">
                      <span className="drawer-credit-name">
                        {c[group.titleKey]}
                      </span>
                      <a
                        className="drawer-credits-doc-link"
                        href={`${DOCS_BASE}/${group.docPath}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <span>{c.detailsLink}</span>
                        <ExternalLink size={10} aria-hidden="true" />
                      </a>
                    </div>
                    {group.noteKey && (
                      <div className="drawer-credits-note">
                        {c[group.noteKey]}
                      </div>
                    )}
                    <div className="drawer-repo-grid">
                      {group.repos.map((repo) => {
                        const content = (
                          <>
                            <span className="drawer-repo-name">{repo.name}</span>
                            <span className="drawer-repo-meta">
                              <span className="drawer-repo-count">
                                {c.songCountChip(repo.count)}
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
                  {c.audioSamplesHeading}
                </div>
                {AUDIO_CREDITS.map((item) => (
                  <div key={item.name} className="drawer-credit-block">
                    <div className="drawer-credit-row">
                      <div className="drawer-credit-main">
                        <span className="drawer-credit-name">{item.name}</span>
                        <span className="drawer-credit-desc">
                          {c.audioDescs[item.descKey]}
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
                  {c.modelsHeading}
                </div>
                {MODEL_CREDITS.map((item) => (
                  <div key={item.name} className="drawer-credit-block">
                    <div className="drawer-credit-row">
                      <div className="drawer-credit-main">
                        <span className="drawer-credit-name">{item.name}</span>
                        <span className="drawer-credit-desc">
                          {c.modelDescs[item.descKey]}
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
