import React, { useState } from 'react';
import { ChevronDown, ExternalLink } from 'lucide-react';
import { useAppPreferences } from '../i18n';

const REPO_URL = 'https://github.com/ypwhs/PianoVis';
const DOCS_BASE = `${REPO_URL}/blob/master/docs`;

interface CreditItem {
  name: string;
  descZh: string;
  descEn: string;
  badge: string;
  url?: string;
}

const AUDIO_CREDITS: Readonly<CreditItem[]> = [
  {
    name: 'Salamander Grand Piano',
    descZh: '钢琴采样 · Alexander Holm',
    descEn: 'Piano Samples · Alexander Holm',
    badge: 'CC-BY-3.0',
    url: 'https://creativecommons.org/licenses/by/3.0/',
  },
  {
    name: 'SolfeSinger',
    descZh: '真人感唱名 · Frieve-A',
    descEn: 'Vocal Solfège · Frieve-A',
    badge: 'MIT',
    url: 'https://github.com/Frieve-A/solfesinger',
  },
  {
    name: 'Solo Violin Samples',
    descZh: '小提琴采样 · nbrosowsky/tonejs-instruments',
    descEn: 'Violin Samples · nbrosowsky/tonejs-instruments',
    badge: 'CC-BY-3.0',
    url: 'https://creativecommons.org/licenses/by/3.0/',
  },
  {
    name: 'Classical Guitar Samples',
    descZh: '古典吉他采样 · Freesound quartertone / tonejs-instruments',
    descEn: 'Guitar Samples · Freesound quartertone / tonejs-instruments',
    badge: 'CC-BY-3.0',
    url: 'https://creativecommons.org/licenses/by/3.0/',
  },
  {
    name: 'Salamander Drumkit',
    descZh: '架子鼓采样 · Rytmenpinne / studiorack',
    descEn: 'Acoustic Drumkit · Rytmenpinne / studiorack',
    badge: 'CC-BY-SA-3.0',
    url: 'https://creativecommons.org/licenses/by-sa/3.0/',
  },
];

const MODEL_CREDITS: Readonly<CreditItem[]> = [
  {
    name: '3D Hand Models',
    descZh: '双手模型 · @webxr-input-profiles/assets',
    descEn: 'Hand Models · @webxr-input-profiles/assets',
    badge: 'MIT',
    url: 'https://github.com/immersive-web/webxr-input-profiles',
  },
  {
    name: '3D Drummer Character',
    descZh: '鼓手人物模型 (drummer.glb) · mrdoob/three.js',
    descEn: 'Drummer Character (drummer.glb) · mrdoob/three.js',
    badge: 'MIT',
    url: 'https://github.com/mrdoob/three.js',
  },
  {
    name: '3D Violin Model',
    descZh: '小提琴模型 (violin.glb) · Voldepreuss (Sketchfab)',
    descEn: 'Violin Model (violin.glb) · Voldepreuss (Sketchfab)',
    badge: 'CC-BY-4.0',
    url: 'https://creativecommons.org/licenses/by/4.0/',
  },
  {
    name: '3D Violin Bow',
    descZh: '小提琴琴弓 (bow.glb) · CharlotteMeehan (Sketchfab)',
    descEn: 'Violin Bow (bow.glb) · CharlotteMeehan (Sketchfab)',
    badge: 'CC-BY-4.0',
    url: 'https://creativecommons.org/licenses/by/4.0/',
  },
  {
    name: '3D Classical Guitar',
    descZh: '古典吉他模型 (guitar.glb) · Ya / Yarik16 (Sketchfab)',
    descEn: 'Guitar Model (guitar.glb) · Ya / Yarik16 (Sketchfab)',
    badge: 'CC-BY-4.0',
    url: 'https://creativecommons.org/licenses/by/4.0/',
  },
];

interface ScoreGroup {
  titleZh: string;
  titleEn: string;
  docPath: string;
  sources: string;
}

const SCORE_SOURCE_GROUPS: Readonly<ScoreGroup[]> = [
  {
    titleZh: '钢琴曲库（1,571 首：5 首内置 + 15 个公开源）',
    titleEn: 'Piano Repertoire (1,571: 5 built-in + 15 sources)',
    docPath: 'SCORE_SOURCES.md',
    sources:
      'Mutopia Project (含 HOAI-droid/Pianooo) · kimyir111/PPP · inq-OS/pianor · ya-luotao/dacapo · piano-midi.de / cheriell/ClassicalPianoMIDI-dataset · humdrum-tools/bach-wtc · humdrum-tools/inventions · pl-wnifc/humdrum-chopin-first-editions · craigsapp Humdrum **kern · musetrainer/library · pianoml.org · wwelder/fur-elise · ArturoBarrios/MusicClassification · music-x-lab/POP909-Dataset · hsdllcw/everyonepiano-music-database (emizuki/eop2midi) · Lynri-Watts/midi-model-fork · lucasnfe/adl-piano-midi · quangvu16/Piano-Led',
  },
  {
    titleZh: '小提琴曲库（340 首：27 个公开源）',
    titleEn: 'Violin Repertoire (340: 27 sources)',
    docPath: 'VIOLIN_SCORE_SOURCES.md',
    sources:
      'Lynri-Watts/midi-model-fork · MutopiaProject · salu133445/bach-violin-dataset · presto.fuzzylogic.co.za/etudes · crescendoacademyec/inicio · lemonzi/caprice-studio · OpenScore/StringQuartets · nctamer/violin-etudes · ptigas/markovjam · cuthbertLab/music21 · bel28kent/telemann · bitmidi.com · GCraftsman/pd-score-corpus · Tsung-Ping/Violin-Fingering-Generation · thewildwestmidis/midis · baobach/abc_search · eat-sleep-code-repeat-it/mumupu · hsdllcw/everyonepiano-music-database · syntithenai/abc2book · DIYgod/fiddlehead-library · Bill-Gray/abc · jukedeck/nottingham-dataset · rajeshprasanth/Violin-Etudes · craigsapp/vivaldi-op6 · wikimedia-commons/Antoni-Stewart · tedmuller.us · baojie/violin',
  },
  {
    titleZh: '吉他曲库（290 首：5 个公开源）',
    titleEn: 'Guitar Repertoire (290: 5 sources)',
    docPath: 'GUITAR_SCORE_SOURCES.md',
    sources:
      'maximoskp/classical_guitar_midi · MutopiaProject · amamiya-yuuko/AnimeTAB · GCraftsman/pd-score-corpus · Lynri-Watts/midi-model-fork',
  },
  {
    titleZh: '架子鼓曲库（53 首）',
    titleEn: 'Drums Repertoire (53)',
    docPath: 'DRUMS_SCORE_SOURCES.md',
    sources:
      'ypwhs/PianoVis 原创编排 (MIT，20 首纯鼓与 33 首鼓轨) · 33 首同步钢琴伴奏源自上述钢琴曲库',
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
          <div className="drawer-credit-row">
            <div className="drawer-credit-main">
              <span className="drawer-credit-name">PianoVis</span>
              <span className="drawer-credit-desc">
                {isEn
                  ? 'App Source, 3D Engine & Drum Charts · ypwhs/PianoVis'
                  : '应用源码、3D 引擎与原创鼓谱 · ypwhs/PianoVis'}
              </span>
            </div>
            <a
              className="drawer-credit-badge"
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              MIT
            </a>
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
                ? 'Third-Party Audio, 3D Models & Scores'
                : '第三方音源、三维模型与曲谱致谢'}
            </span>
          </span>
          <span className="drawer-accordion-right">
            {!open && (
              <span className="drawer-accordion-summary">
                {isEn ? 'Audio · 3D · 4 Instruments' : '音源 · 模型 · 四乐器'}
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
                <div className="drawer-credits-group-label">
                  {isEn ? 'Audio Samples' : '音源采样'}
                </div>
                {AUDIO_CREDITS.map((item) => (
                  <div key={item.name} className="drawer-credit-row">
                    <div className="drawer-credit-main">
                      <span className="drawer-credit-name">{item.name}</span>
                      <span className="drawer-credit-desc">
                        {isEn ? item.descEn : item.descZh}
                      </span>
                    </div>
                    {item.url ? (
                      <a
                        className="drawer-credit-badge"
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {item.badge}
                      </a>
                    ) : (
                      <span className="drawer-credit-badge is-static">{item.badge}</span>
                    )}
                  </div>
                ))}
              </div>

              <div className="drawer-credits-group">
                <div className="drawer-credits-group-label">
                  {isEn ? '3D Models' : '三维模型'}
                </div>
                {MODEL_CREDITS.map((item) => (
                  <div key={item.name} className="drawer-credit-row">
                    <div className="drawer-credit-main">
                      <span className="drawer-credit-name">{item.name}</span>
                      <span className="drawer-credit-desc">
                        {isEn ? item.descEn : item.descZh}
                      </span>
                    </div>
                    {item.url ? (
                      <a
                        className="drawer-credit-badge"
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {item.badge}
                      </a>
                    ) : (
                      <span className="drawer-credit-badge is-static">{item.badge}</span>
                    )}
                  </div>
                ))}
              </div>

              <div className="drawer-credits-group">
                <div className="drawer-credits-group-label">
                  {isEn ? 'Score Sources (All 4 Instruments)' : '四乐器开源曲谱来源'}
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
                    <div className="drawer-credits-sources">{group.sources}</div>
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
