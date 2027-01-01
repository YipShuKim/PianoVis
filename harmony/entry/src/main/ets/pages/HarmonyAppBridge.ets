import { bundleManager } from '@kit.AbilityKit';
import { AppLanguage, AppLanguageStore } from '../app/AppLanguage';
import { AudioLeadEventPayload, AudioMetronomeEventPayload, AudioNoteEventPayload, AudioPedalEventPayload, AudioTimelinePayload } from '../audio/AudioNativeBridge';
import { AudioHandMode, AudioVocalMode, PianoAudioController } from '../audio/PianoAudioController';
import { AVSessionController } from '../audio/AVSessionController';
import { CatalogOrdering, ComposerFacet } from '../data/CatalogOrdering';
import { ChordSymbolDetector } from '../data/ChordSymbolLookup';
import { SongDatabase } from '../data/SongDatabase';
import { AppStateSnapshot, AppStore, AudioEngineDelegate } from '../engine/AppStore';
import { HandPlanner } from '../engine/HandPlanner';
import { LeadMelodyExtractor, LeadMelodyNote } from '../engine/LeadMelodyExtractor';
import { AudioClockBridge } from '../engine/PlaybackEngine';
import { MusicTheory } from '../model/MusicTheory';
import {
  ALL_SONG_CATEGORIES,
  CameraPreset,
  getSongDisplayAliases,
  getSongDisplayArtist,
  getSongDisplayCatalogOpus,
  getSongDisplayDetailedIntro,
  getSongDisplayEraOrStyle,
  getSongDisplayOriginalLang,
  getSongDisplayOriginalTitle,
  getSongDisplayPracticeTips,
  getSongDisplaySubtitle,
  getSongDisplayTechniqueFocus,
  getSongDisplayTitle,
  getSongDurationSec,
  Hand,
  HandPoseFrame,
  HandPracticeMode,
  HomeGroupBy,
  HomeKeyFilter,
  HomeSortBy,
  isImportedSongId,
  KeyLabelMode,
  LibraryImportMode,
  LibraryInfo,
  NoteBadgeMode,
  PedalType,
  PlannedSongHands,
  PlaybackSnapshot,
  PracticeLoopState,
  SettingsPreset,
  SolfegeSystem,
  SongCatalogEntry,
  SongCategory,
  SongDefinition,
  SongPreview,
  VisualizerSettings,
  VisualMode,
  VocalSolfegeMode
} from '../model/PianoModels';
import { formatPlaylistSourceLabel, PlayOrderMode, PlaylistState } from '../model/PlaylistQueue';
import {
  createEmptySheetScore,
  SheetChordSymbol,
  SheetDynamicEvent,
  SheetMarker,
  SheetNoteItem,
  SheetOverlayState,
  SheetPedalEvent,
  SheetScoreData,
  SheetTimeSignatureChange
} from '../sheet/SheetTypes';
import {
  createEmptyStage3DSnapshot,
  DEFAULT_STAGE3D_SETTINGS,
  Stage3DCameraPreset,
  Stage3DHandMode,
  Stage3DHandPoseInput,
  Stage3DKeyLabelMode,
  Stage3DNoteBadgeMode,
  Stage3DNoteInput,
  Stage3DSettings,
  Stage3DSnapshot,
  Stage3DSolfegeSystem,
  Stage3DVisualMode
} from '../stage3d/Stage3DTypes';
import {
  createEmptyPianoVisUiState,
  PianoVisUiState,
  UiCameraPreset,
  UiCategoryItem,
  UiComposerFacet,
  UiGroupMode,
  UiHandMode,
  UiKeyFilter,
  UiKeyLabelMode,
  UiLibraryImportMode,
  UiLibraryInfo,
  UiNoteBadgeMode,
  UiPackRecord,
  UiPlayOrderMode,
  UiPlaylistState,
  UiPracticeLoopState,
  UiPreviewChord,
  UiPreviewData,
  UiPreviewNote,
  UiRoute,
  UiSectionGroup,
  UiSettingsPreset,
  UiSolfegeNote,
  UiSolfegeSystem,
  UiSongCategory,
  UiSongItem,
  UiSortMode,
  UiSourceRecord,
  UiViewMode,
  UiVocalMode
} from '../views/UiContracts';

function toUiCategory(cat: SongCategory): UiSongCategory {
  return cat as UiSongCategory;
}

function fromUiCategory(cat: 'all' | UiSongCategory): SongCategory | undefined {
  return cat === 'all' ? undefined : (cat as SongCategory);
}

function toUiSortMode(sort: HomeSortBy): UiSortMode {
  switch (sort) {
    case HomeSortBy.Popular: return 'popular';
    case HomeSortBy.DifficultyAsc: return 'difficulty-asc';
    case HomeSortBy.DifficultyDesc: return 'difficulty-desc';
    case HomeSortBy.DurationAsc: return 'duration-asc';
    case HomeSortBy.DurationDesc: return 'duration-desc';
    case HomeSortBy.BpmDesc: return 'bpm-desc';
    case HomeSortBy.Title: return 'title';
  }
}

export function fromUiSortMode(sort: UiSortMode): HomeSortBy {
  switch (sort) {
    case 'popular': return HomeSortBy.Popular;
    case 'difficulty-asc': return HomeSortBy.DifficultyAsc;
    case 'difficulty-desc': return HomeSortBy.DifficultyDesc;
    case 'duration-asc': return HomeSortBy.DurationAsc;
    case 'duration-desc': return HomeSortBy.DurationDesc;
    case 'bpm-desc': return HomeSortBy.BpmDesc;
    case 'title': return HomeSortBy.Title;
  }
}

function toUiGroupMode(group: HomeGroupBy): UiGroupMode {
  return group as UiGroupMode;
}

export function fromUiGroupMode(group: UiGroupMode): HomeGroupBy {
  return group as HomeGroupBy;
}

function toUiKeyFilter(key: HomeKeyFilter): UiKeyFilter {
  return key as UiKeyFilter;
}

export function fromUiKeyFilter(key: UiKeyFilter): HomeKeyFilter {
  return key as HomeKeyFilter;
}

export function fromUiPlayOrderMode(mode: UiPlayOrderMode): PlayOrderMode {
  return mode as PlayOrderMode;
}

export function fromUiSettingsPreset(preset: UiSettingsPreset): SettingsPreset {
  return preset as SettingsPreset;
}

export function fromUiImportMode(mode: UiLibraryImportMode): LibraryImportMode {
  return mode as LibraryImportMode;
}

export function mapSongEntryToUi(
  entry: SongCatalogEntry,
  language: AppLanguage,
  langStore: AppLanguageStore,
  playCount: number,
  isFavorite: boolean,
  preview?: SongPreview
): UiSongItem {
  const artist = getSongDisplayArtist(entry, language, langStore);
  const bpm = Math.max(1, entry.bpm);
  const beatsPerMeasure = Math.max(1, (entry.timeSignature.numerator * 4) / Math.max(1, entry.timeSignature.denominator));
  const pickup = entry.pickupBeats ?? 0;
  const measureCount = Math.max(1, Math.ceil((entry.totalBeats - pickup) / beatsPerMeasure));

  let uiPreview: UiPreviewData | undefined = undefined;
  if (preview !== undefined) {
    const pNotes: UiPreviewNote[] = [];
    for (let i = 0; i < preview.notes.length; i++) {
      const pn = preview.notes[i];
      pNotes.push({
        xNorm: pn.xNorm,
        widthNorm: pn.widthNorm,
        midi: pn.midi,
        isRightHand: pn.isRightHand,
        isLead: pn.isLead,
        velocityLevel: pn.velocityTier
      });
    }
    const pChords: UiPreviewChord[] = [];
    for (let i = 0; i < preview.chords.length; i++) {
      pChords.push({
        xNorm: preview.chords[i].xNorm,
        label: preview.chords[i].symbol
      });
    }
    uiPreview = {
      minMidi: preview.minMidi,
      maxMidi: preview.maxMidi,
      startBeat: preview.startBeat,
      endBeat: preview.endBeat,
      startSec: preview.startSec,
      endSec: preview.endSec,
      totalSec: preview.totalSec,
      beatsPerMeasure: preview.beatsPerMeasure,
      pickupBeats: preview.pickupBeats,
      notes: pNotes,
      chords: pChords
    };
  }

  return {
    id: entry.id,
    title: getSongDisplayTitle(entry, language),
    subtitle: getSongDisplaySubtitle(entry, language),
    composer: artist,
    composerKey: artist.trim().toLowerCase(),
    category: toUiCategory(entry.category),
    difficulty: Math.max(1, Math.min(10, entry.difficulty)),
    bpm: bpm,
    durationSec: getSongDurationSec(entry),
    totalBeats: entry.totalBeats,
    timeSignatureLabel: `${entry.timeSignature.numerator}/${entry.timeSignature.denominator}`,
    beatsPerMeasure: beatsPerMeasure,
    pickupBeats: pickup,
    keySignatureLabel: MusicTheory.keySignatureLabel(entry.keySignature, language),
    keySharps: entry.keySignature.sharps,
    accentColor: entry.accentColor,
    year: entry.year ?? '',
    eraOrStyle: getSongDisplayEraOrStyle(entry, language, langStore) ?? '',
    catalogOpus: getSongDisplayCatalogOpus(entry, language),
    tempoMarking: entry.tempoMarking,
    officialZh: entry.names?.officialZh ?? '',
    officialEn: entry.names?.officialEn ?? '',
    originalTitle: getSongDisplayOriginalTitle(entry, language),
    originalLang: getSongDisplayOriginalLang(entry, language),
    aliases: getSongDisplayAliases(entry, language),
    techniqueFocus: getSongDisplayTechniqueFocus(entry, language, langStore),
    detailedIntro: getSongDisplayDetailedIntro(entry, language, langStore),
    practiceTips: getSongDisplayPracticeTips(entry, language),
    noteCount: entry.noteCount,
    measureCount: measureCount,
    pitchRangeLabel: (preview !== undefined && preview.maxMidi >= preview.minMidi && preview.notes.length > 0)
      ? `${MusicTheory.noteName(preview.minMidi)} – ${MusicTheory.noteName(preview.maxMidi)}`
      : '—',
    playCount: playCount,
    isFavorite: isFavorite,
    isImported: isImportedSongId(entry.id),
    preview: uiPreview
  };
}

function mapLibraryInfoToUi(info: LibraryInfo | undefined, language: AppLanguage, langStore: AppLanguageStore): UiLibraryInfo | undefined {
  if (info === undefined) {
    return undefined;
  }
  const sources: UiSourceRecord[] = [];
  for (let i = 0; i < info.sources.length; i++) {
    const s = info.sources[i];
    sources.push({
      repo: s.repoName,
      label: s.repoName,
      license: s.license,
      songCount: s.songCount,
      snapshotDate: s.snapshotDate
    });
  }
  const packs: UiPackRecord[] = [];
  for (let i = 0; i < info.packs.length; i++) {
    const p = info.packs[i];
    packs.push({
      packId: p.packId,
      name: language === AppLanguage.SimplifiedChinese ? (p.nameZh || p.nameEn) : (p.nameEn || p.nameZh),
      songCount: p.songCount
    });
  }
  return {
    name: info.isExternalLibrary
      ? (language === AppLanguage.SimplifiedChinese ? (info.nameZh || info.nameEn) : (info.nameEn || info.nameZh))
      : langStore.text(language, 'native.builtInLibrary'),
    version: info.version,
    builtAt: info.builtAt,
    schemaVersion: info.schemaVersion,
    songCount: info.songCount,
    fileSizeBytes: info.fileSizeBytes,
    isExternalLibrary: info.isExternalLibrary,
    sources: sources,
    packs: packs
  };
}

function buildWaveformArrays(song: SongDefinition | undefined, buckets: number = 72): [number[], number[]] {
  if (song === undefined || song.score.notes.length === 0 || song.score.totalBeats <= 0) {
    return [[], []];
  }
  const bars: number[] = new Array<number>(buckets).fill(0);
  const pedal: number[] = new Array<number>(buckets).fill(0);
  const total = song.score.totalBeats;
  for (let i = 0; i < song.score.notes.length; i++) {
    const n = song.score.notes[i];
    const idx = Math.max(0, Math.min(buckets - 1, Math.floor((n.startBeat / total) * buckets)));
    if (n.velocity > bars[idx]) {
      bars[idx] = n.velocity;
    }
  }
  for (let i = 0; i < song.score.pedalEvents.length; i++) {
    const p = song.score.pedalEvents[i];
    const sIdx = Math.max(0, Math.min(buckets - 1, Math.floor((p.startBeat / total) * buckets)));
    const eIdx = Math.max(0, Math.min(buckets - 1, Math.floor((p.endBeat / total) * buckets)));
    for (let j = sIdx; j <= eIdx; j++) {
      pedal[j] = 1;
    }
  }
  let maxVal = 0.01;
  for (let i = 0; i < buckets; i++) {
    if (bars[i] > maxVal) {
      maxVal = bars[i];
    }
  }
  for (let i = 0; i < buckets; i++) {
    bars[i] = Math.max(0.08, Math.min(1, bars[i] / maxVal));
  }
  return [bars, pedal];
}

function syllableToIndex(syl: string): number {
  const s = syl.trim().toLowerCase();
  if (s.startsWith('do') || s.startsWith('di') || s === '1') return 0;
  if (s.startsWith('re') || s.startsWith('ra') || s === '2') return 1;
  if (s.startsWith('mi') || s.startsWith('me') || s === '3') return 2;
  if (s.startsWith('fa') || s.startsWith('fi') || s === '4') return 3;
  if (s.startsWith('so') || s.startsWith('se') || s === '5') return 4;
  if (s.startsWith('la') || s.startsWith('le') || s === '6') return 5;
  if (s.startsWith('si') || s.startsWith('ti') || s.startsWith('te') || s === '7') return 6;
  return 0;
}

class HarmonyClockBridgeImpl implements AudioClockBridge {
  private readonly audio: PianoAudioController;
  private readonly store: AppStore;
  private readonly getBpm: () => number;
  private readonly getTotalBeats: () => number;
  private readonly getTempoScale: () => number;

  constructor(
    audio: PianoAudioController,
    store: AppStore,
    getBpm: () => number,
    getTotalBeats: () => number,
    getTempoScale: () => number
  ) {
    this.audio = audio;
    this.store = store;
    this.getBpm = getBpm;
    this.getTotalBeats = getTotalBeats;
    this.getTempoScale = getTempoScale;
  }

  getCurrentBeat(): number {
    return this.audio.getCurrentBeat();
  }

  isPlaying(): boolean {
    return this.store.playbackEngine.isPlaying;
  }

  isScorePedalActive(): boolean {
    return this.store.playbackEngine.snapshot.pedalActive;
  }

  hasReachedEnd(): boolean {
    const total = this.getTotalBeats();
    return total > 0 && this.audio.getCurrentBeat() >= total - 1e-3;
  }

  getBeatsPerSecond(): number {
    return (this.getBpm() * this.getTempoScale()) / 60.0;
  }
}

interface MetronomeBarInfo {
  step: number;
  beatsPerBar: number;
  barStart: number;
}

class HarmonyAudioDelegateImpl implements AudioEngineDelegate {
  private readonly audio: PianoAudioController;
  private readonly avSession: AVSessionController;
  private readonly store: AppStore;
  private readonly clockBridge: AudioClockBridge;
  private activeTempoScale: number = 1.0;
  private activeHandMode: AudioHandMode = 'both';
  private activeVocalMode: AudioVocalMode = 'off';
  private activeShowPedal: boolean = true;
  private activeMetronome: boolean = false;
  private currentTotalBeats: number = 0;
  private currentBpm: number = 120;

  constructor(audio: PianoAudioController, avSession: AVSessionController, store: AppStore) {
    this.audio = audio;
    this.avSession = avSession;
    this.store = store;
    this.clockBridge = new HarmonyClockBridgeImpl(
      audio,
      store,
      (): number => this.currentBpm,
      (): number => this.currentTotalBeats,
      (): number => this.activeTempoScale
    );
  }

  private toAudioHand(mode: HandPracticeMode): AudioHandMode {
    if (mode === HandPracticeMode.Left) return 'left';
    if (mode === HandPracticeMode.Right) return 'right';
    return 'both';
  }

  private toAudioVocal(mode: VocalSolfegeMode): AudioVocalMode {
    if (mode === VocalSolfegeMode.Fixed) return 'fixed';
    if (mode === VocalSolfegeMode.Movable) return 'movable';
    return 'off';
  }

  onSongLoaded(song: SongDefinition, settings: VisualizerSettings): void {
    this.currentBpm = Math.max(1, song.meta.bpm);
    this.currentTotalBeats = song.score.totalBeats;
    this.activeTempoScale = settings.tempoScale;
    this.activeHandMode = this.toAudioHand(settings.handMode);
    this.activeVocalMode = this.toAudioVocal(settings.vocalSolfegeMode);
    this.activeShowPedal = settings.showPedal;
    this.activeMetronome = settings.metronomeEnabled;

    const notes: AudioNoteEventPayload[] = [];
    for (let i = 0; i < song.score.notes.length; i++) {
      const n = song.score.notes[i];
      notes.push({
        startBeat: n.startBeat,
        durationBeats: n.durationBeats,
        midi: n.midi,
        hand: n.hand === Hand.Left ? 1 : 0,
        velocity: n.velocity,
        detuneCents: n.detuneCents
      });
    }
    const pedals: AudioPedalEventPayload[] = [];
    for (let i = 0; i < song.score.pedalEvents.length; i++) {
      const p = song.score.pedalEvents[i];
      if (p.type === PedalType.Sustain) {
        pedals.push({ beat: p.startBeat, active: true });
        pedals.push({ beat: p.endBeat, active: false });
      }
    }
    const leadNotes: LeadMelodyNote[] = LeadMelodyExtractor.extractFromSong(song);
    const leads: AudioLeadEventPayload[] = leadNotes.map((l: LeadMelodyNote): AudioLeadEventPayload => ({
      startBeat: l.startBeat,
      durationBeats: l.durationBeats,
      midi: l.midi,
      hand: l.hand === Hand.Left ? 1 : 0,
      fixedSyllable: syllableToIndex(l.syllableFixed),
      movableSyllable: syllableToIndex(l.syllableMovable),
      velocity: l.velocity
    }));
    const metronomes: AudioMetronomeEventPayload[] = [];
    const pickup = song.score.pickupBeats ?? song.meta.pickupBeats ?? 0;
    const baseTs = song.meta.timeSignature;
    const tsChanges = song.score.timeSignatureChanges ?? [];
    const totalBeats = this.currentTotalBeats;
    const getBeatStep = (beat: number): MetronomeBarInfo => {
      let num = baseTs.numerator;
      let den = Math.max(1, baseTs.denominator);
      let barStart = pickup;
      for (let k = 0; k < tsChanges.length; k++) {
        if (tsChanges[k].beat <= beat + 1e-4) {
          num = tsChanges[k].numerator;
          den = Math.max(1, tsChanges[k].denominator);
          barStart = tsChanges[k].beat;
        }
      }
      const beatsPerBar = Math.max(1, (num * 4) / den);
      const step = den === 8 && num >= 6 && num % 3 === 0 ? 1.5 : (den === 8 ? 0.5 : 1.0);
      const info: MetronomeBarInfo = { step: step, beatsPerBar: beatsPerBar, barStart: barStart };
      return info;
    };
    if (pickup > 1e-4) {
      const pInfo = getBeatStep(0);
      for (let b = 0; b < pickup - 1e-4; b += pInfo.step) {
        metronomes.push({ beat: b, isAccent: false });
      }
    }
    let mBeat = pickup;
    let safety = 0;
    while (mBeat < totalBeats - 1e-4 && safety < 20000) {
      safety++;
      const info = getBeatStep(mBeat);
      const offsetInBar = mBeat - info.barStart;
      const barRem = Math.abs(offsetInBar - Math.round(offsetInBar / info.beatsPerBar) * info.beatsPerBar);
      metronomes.push({ beat: mBeat, isAccent: barRem < 1e-3 });
      mBeat += info.step;
    }
    const timeline: AudioTimelinePayload = {
      baseBpm: this.currentBpm,
      totalBeats: this.currentTotalBeats,
      notes: notes,
      pedals: pedals,
      leads: leads,
      metronomes: metronomes
    };
    this.audio.scheduleScore(timeline, 0, false, this.activeTempoScale);
    this.audio.setVolume(settings.volume);
    this.audio.setVocalSolfege(this.activeVocalMode, settings.vocalSolfegeVolume);
    this.audio.setMetronome(this.activeMetronome, 0.78);
    this.audio.setPlaybackConfig(
      this.activeTempoScale,
      this.activeHandMode,
      this.activeShowPedal,
      this.activeMetronome,
      this.activeVocalMode
    );
  }

  onPlay(fromBeat: number): void {
    this.audio.seek(fromBeat, false);
    this.audio.resume();
    this.avSession.startBackgroundPlayback();
  }

  onPause(): void {
    this.audio.pause();
  }

  onStop(): void {
    this.audio.stop(true);
    this.avSession.stopBackgroundPlayback();
  }

  onSeek(toBeat: number): void {
    this.audio.seek(toBeat, false);
  }

  onSettingsChanged(settings: VisualizerSettings): void {
    this.activeTempoScale = settings.tempoScale;
    this.activeHandMode = this.toAudioHand(settings.handMode);
    this.activeVocalMode = this.toAudioVocal(settings.vocalSolfegeMode);
    this.activeShowPedal = settings.showPedal;
    this.activeMetronome = settings.metronomeEnabled;
    this.audio.setVolume(settings.volume);
    this.audio.setVocalSolfege(this.activeVocalMode, settings.vocalSolfegeVolume);
    this.audio.setMetronome(this.activeMetronome, 0.78);
    this.audio.setPlaybackConfig(
      this.activeTempoScale,
      this.activeHandMode,
      this.activeShowPedal,
      this.activeMetronome,
      this.activeVocalMode
    );
  }

  onPedalsChanged(sustain: boolean, sostenuto: boolean, unaCorda: boolean): void {
    this.audio.setPedals(sustain, sostenuto, unaCorda);
  }

  onNowPlayingChanged(song: SongDefinition | undefined, snapshot: PlaybackSnapshot, playlist: PlaylistState): void {
    if (this.avSession.isTestMuted() || song === undefined) {
      return;
    }
    const lang = this.store.getStateSnapshot().language;
    this.avSession.updateMetadata({
      assetId: song.meta.id,
      title: getSongDisplayTitle(song.meta, lang),
      composer: getSongDisplayArtist(song.meta, lang, this.store.i18n),
      durationSec: getSongDurationSec(song.meta)
    });
    this.avSession.updatePlaybackState({
      isPlaying: snapshot.isPlaying,
      positionSec: snapshot.currentTimeSec,
      speed: this.store.getStateSnapshot().settings.tempoScale,
      isFavorite: this.store.isFavorite(song.meta.id),
      loopMode: playlist.mode
    });
  }

  getClockBridge(): AudioClockBridge | undefined {
    return this.clockBridge;
  }
}

export function createHarmonyAudioDelegate(
  audio: PianoAudioController,
  avSession: AVSessionController,
  store: AppStore
): AudioEngineDelegate {
  return new HarmonyAudioDelegateImpl(audio, avSession, store);
}

function sampleHandPose(poses: ReadonlyArray<HandPoseFrame>, beat: number): Stage3DHandPoseInput | undefined {
  if (poses.length === 0) {
    return undefined;
  }
  let idx = 0;
  for (let i = 0; i < poses.length; i++) {
    if (poses[i].beat <= beat) {
      idx = i;
    } else {
      break;
    }
  }
  const chosen = poses[idx];
  const next = (idx + 1 < poses.length) ? poses[idx + 1] : undefined;
  let x = chosen.x;
  let spread = chosen.spread;
  let blackShift = chosen.blackShift;
  if (next !== undefined) {
    const leadIn = Math.max(0.08, Math.min(0.55, chosen.travel > 0 ? chosen.travel : (next.beat - chosen.beat) * 0.45));
    const moveStart = Math.max(chosen.beat, next.beat - leadIn);
    if (beat > moveStart && next.beat > moveStart + 1e-4) {
      const u = Math.max(0, Math.min(1, (beat - moveStart) / (next.beat - moveStart)));
      const t = u * u * (3 - 2 * u);
      x = chosen.x + (next.x - chosen.x) * t;
      spread = chosen.spread + (next.spread - chosen.spread) * t;
      blackShift = chosen.blackShift + (next.blackShift - chosen.blackShift) * t;
    }
  }

  const fingerMidis: number[] = [-1, -1, -1, -1, -1];
  const fingerPress: number[] = [0, 0, 0, 0, 0];
  let hasActive = false;
  let anyBlack = false;
  let thumbBlack = false;
  let thumbWhite = false;
  let minActiveX = Number.POSITIVE_INFINITY;
  let maxActiveX = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < chosen.notes.length; i++) {
    const n = chosen.notes[i];
    const f = Math.max(1, Math.min(5, n.finger)) - 1;
    fingerMidis[f] = n.midi;
    const isPressed = (beat >= n.startBeat && beat < n.release);
    fingerPress[f] = isPressed ? 1 : 0;
    if (isPressed) {
      hasActive = true;
      const kx = MusicTheory.keyCenterX(n.midi);
      if (kx < minActiveX) minActiveX = kx;
      if (kx > maxActiveX) maxActiveX = kx;
      if (MusicTheory.isBlackKey(n.midi)) {
        anyBlack = true;
        if (f === 0) thumbBlack = true;
      } else if (f === 0) {
        thumbWhite = true;
      }
    }
  }

  const clampedSpread = Math.max(1.0, Math.min(1.28, spread));
  const wideT = Math.max(0.0, Math.min(1.0, (clampedSpread - 1.0) / 0.22));
  const blackShiftZ = Math.max(-0.50, Math.min(0.0, blackShift));
  const blackLiftY = Math.max(0.0, Math.min(1.0, (-blackShiftZ - 0.04) / 0.14)) * 0.20 * 0.72;
  const restLiftY = hasActive ? 0.0 : 0.10;
  const whiteTopY = 0.22;
  const keyFrontZ = 0.74;
  const wristY = Math.max(whiteTopY + 0.37, whiteTopY + 0.40 - wideT * 0.04 + blackLiftY + restLiftY) + (chosen.isPedalRelaxed && !hasActive ? 0.08 : 0.0);
  let wristZ = keyFrontZ + 1.20 - wideT * 0.10 + blackShiftZ;
  if (hasActive) {
    if (thumbBlack) {
      wristZ = Math.min(wristZ, keyFrontZ + 1.20 - 0.50);
    } else if (anyBlack) {
      const isWide = (maxActiveX - minActiveX) >= 0.242 * 4.2;
      wristZ = Math.min(wristZ, keyFrontZ + 1.20 - (isWide ? 0.24 : 0.18));
    } else if (thumbWhite) {
      wristZ = Math.min(wristZ, keyFrontZ + 1.20);
    }
  }

  return {
    present: true,
    wristX: x,
    wristY: wristY,
    wristZ: wristZ,
    spread: clampedSpread,
    blackShift: blackShiftZ,
    pedalRelaxed: chosen.isPedalRelaxed && !hasActive,
    fingerMidis: fingerMidis,
    fingerPress: fingerPress
  };
}

export function buildStage3DSnapshot(
  song: SongDefinition | undefined,
  plan: PlannedSongHands | undefined,
  playback: PlaybackSnapshot,
  manualActiveNotes: number[]
): Stage3DSnapshot {
  if (song === undefined) {
    return createEmptyStage3DSnapshot();
  }
  const notesSrc = (plan !== undefined && plan.displayNotes.length > 0) ? plan.displayNotes : song.score.notes;
  const activeIds = new Set<string>();
  for (let i = 0; i < playback.activeNotes.length; i++) {
    activeIds.add(playback.activeNotes[i].id);
  }
  const shiftedIds = plan !== undefined ? plan.shiftedNoteIds : new Set<string>();

  const minWinBeat = playback.currentBeat - 8.0;
  const maxWinBeat = playback.currentBeat + 24.0;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  const notes: Stage3DNoteInput[] = [];
  for (let i = 0; i < notesSrc.length; i++) {
    const n = notesSrc[i];
    const x = MusicTheory.keyCenterX(n.midi);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    const isActive = activeIds.has(n.id);
    const nEnd = n.startBeat + Math.max(0.05, n.durationBeats);
    if (!isActive && (nEnd < minWinBeat || n.startBeat > maxWinBeat)) {
      continue;
    }
    notes.push({
      midi: n.midi,
      startBeat: n.startBeat,
      durationBeats: n.durationBeats,
      velocity: n.velocity,
      hand: n.hand === Hand.Left ? 'left' : 'right',
      finger: Math.max(1, Math.min(5, n.finger)),
      isActive: isActive,
      isShifted: shiftedIds.has(n.id)
    });
  }

  const ts = song.meta.timeSignature;
  const beatsPerMeasure = Math.max(1, (ts.numerator * 4) / Math.max(1, ts.denominator));
  const beatStep = ts.denominator === 8 ? 0.5 : 1;
  const songCenterX = Number.isFinite(minX) && Number.isFinite(maxX) ? (minX + maxX) * 0.5 : -0.3;
  const songSpanWidth = Number.isFinite(minX) && Number.isFinite(maxX) ? Math.max(2.0, maxX - minX + 1.0) : 7.2;

  return {
    songId: song.meta.id,
    currentBeat: playback.currentBeat,
    isPlaying: playback.isPlaying,
    pedalActive: playback.pedalActive,
    songCenterX: songCenterX,
    songSpanWidth: songSpanWidth,
    beatsPerMeasure: beatsPerMeasure,
    beatStep: beatStep,
    pickupBeats: song.score.pickupBeats ?? song.meta.pickupBeats ?? 0,
    totalBeats: song.score.totalBeats,
    keySharps: song.meta.keySignature.sharps,
    movableRootPc: MusicTheory.movableDoRootPc(song.meta.keySignature),
    notes: notes,
    manualActiveNotes: manualActiveNotes,
    leftHand: plan !== undefined ? sampleHandPose(plan.leftPoses, playback.currentBeat) : undefined,
    rightHand: plan !== undefined ? sampleHandPose(plan.rightPoses, playback.currentBeat) : undefined
  };
}

export function buildStage3DSettings(settings: VisualizerSettings): Stage3DSettings {
  return {
    mode: settings.mode === VisualMode.Sheet ? 'sheet' : 'waterfall',
    cameraPreset: settings.cameraPreset as Stage3DCameraPreset,
    handMode: settings.handMode as Stage3DHandMode,
    showHands: settings.showHands,
    showPedal: settings.showPedal,
    showDynamics: settings.showDynamics,
    keyLabelMode: settings.keyLabelMode as Stage3DKeyLabelMode,
    noteBadgeMode: settings.noteBadgeMode as Stage3DNoteBadgeMode,
    solfegeSystem: settings.solfegeSystem as Stage3DSolfegeSystem,
    waterfallSpeed: settings.waterfallSpeed
  };
}

export function buildSheetScoreData(
  song: SongDefinition | undefined,
  plan: PlannedSongHands | undefined,
  language: AppLanguage
): SheetScoreData {
  if (song === undefined) {
    return createEmptySheetScore();
  }
  const srcNotes = (plan !== undefined && plan.displayNotes.length > 0) ? plan.displayNotes : song.score.notes;
  const shiftedIds = plan !== undefined ? plan.shiftedNoteIds : new Set<string>();
  const chordsLookup = ChordSymbolDetector.buildLookup(srcNotes, song.meta.keySignature, song.score.pedalEvents);

  const notes: SheetNoteItem[] = [];
  const markers: SheetMarker[] = [];
  for (let i = 0; i < srcNotes.length; i++) {
    const n = srcNotes[i];
    const isShift = shiftedIds.has(n.id);
    const chordGroup = chordsLookup.byNoteId.get(n.id);
    notes.push({
      id: n.id,
      midi: n.midi,
      hand: n.hand === Hand.Left ? 'left' : 'right',
      startBeat: n.startBeat,
      endBeat: n.startBeat + n.durationBeats,
      velocity: n.velocity,
      finger: (n.finger >= 1 && n.finger <= 5) ? n.finger : undefined,
      accidental: n.accidental,
      isCrossover: n.isCrossover,
      isHandShift: isShift,
      chordSymbol: chordGroup?.symbol
    });
    if (isShift) {
      markers.push({
        type: 'handShift',
        beat: n.startBeat,
        hand: n.hand === Hand.Left ? 'left' : 'right',
        noteId: n.id
      });
    }
    if (n.isCrossover === true) {
      markers.push({
        type: 'crossHand',
        beat: n.startBeat,
        hand: n.hand === Hand.Left ? 'left' : 'right',
        noteId: n.id
      });
    }
  }

  const tsChanges: SheetTimeSignatureChange[] = [];
  const rawChanges = song.score.timeSignatureChanges ?? song.meta.timeSignatureChanges ?? [];
  for (let i = 0; i < rawChanges.length; i++) {
    tsChanges.push({
      beat: rawChanges[i].beat,
      timeSignature: {
        numerator: rawChanges[i].numerator,
        denominator: rawChanges[i].denominator
      }
    });
  }

  const pedals: SheetPedalEvent[] = [];
  for (let i = 0; i < song.score.pedalEvents.length; i++) {
    const p = song.score.pedalEvents[i];
    if (p.type === PedalType.Sustain && p.endBeat > p.startBeat) {
      pedals.push({ startBeat: p.startBeat, endBeat: p.endBeat });
    }
  }

  const dynamics: SheetDynamicEvent[] = [];
  for (let i = 0; i < song.score.dynamics.length; i++) {
    dynamics.push({ beat: song.score.dynamics[i].beat, marking: song.score.dynamics[i].marking });
  }

  const chordSymbols: SheetChordSymbol[] = [];
  for (let i = 0; i < chordsLookup.combined.length; i++) {
    chordSymbols.push({ beat: chordsLookup.combined[i].startBeat, symbol: chordsLookup.combined[i].symbol });
  }

  return {
    id: song.meta.id,
    title: getSongDisplayTitle(song.meta, language),
    bpm: Math.max(1, song.meta.bpm),
    totalBeats: song.score.totalBeats,
    pickupBeats: song.score.pickupBeats ?? song.meta.pickupBeats ?? 0,
    keySignature: {
      sharps: song.meta.keySignature.sharps,
      tonic: song.meta.keySignature.tonic,
      mode: song.meta.keySignature.mode,
      label: MusicTheory.keySignatureLabel(song.meta.keySignature, language)
    },
    timeSignature: {
      numerator: song.meta.timeSignature.numerator,
      denominator: song.meta.timeSignature.denominator
    },
    timeSignatureChanges: tsChanges,
    notes: notes,
    pedalEvents: pedals,
    dynamics: dynamics,
    chordSymbols: chordSymbols,
    markers: markers
  };
}

export function buildSheetOverlayState(
  snapshot: PlaybackSnapshot,
  settings: VisualizerSettings,
  isActive: boolean,
  langStore: AppLanguageStore,
  language: AppLanguage
): SheetOverlayState {
  const badgeMode = settings.noteBadgeMode === NoteBadgeMode.Note
    ? 'pitch'
    : (settings.noteBadgeMode as 'none' | 'finger' | 'solfege' | 'jianpu');
  const activeIds: string[] = [];
  for (let i = 0; i < snapshot.activeNotes.length; i++) {
    activeIds.push(snapshot.activeNotes[i].id);
  }
  return {
    currentTimeSec: snapshot.currentTimeSec,
    currentBeat: snapshot.currentBeat,
    isPlaying: snapshot.isPlaying,
    isActive: isActive,
    handMode: settings.handMode as 'both' | 'left' | 'right',
    badgeMode: badgeMode,
    solfegeSystem: settings.solfegeSystem as 'fixed' | 'movable',
    showPedal: settings.showPedal,
    showDynamics: settings.showDynamics,
    showChordSymbols: true,
    showFingering: settings.noteBadgeMode === NoteBadgeMode.Finger,
    showHandMarkers: true,
    tempoScale: settings.tempoScale,
    handShiftLabel: langStore.text(language, 'ui.sheet.handShift'),
    crossHandLabel: langStore.text(language, 'ui.sheet.crossoverTag'),
    seekHintLabel: langStore.text(language, 'ui.sheet.seekHint'),
    activeNoteIds: activeIds
  };
}

export function buildUiStateFromAppSnapshot(
  snap: AppStateSnapshot,
  store: AppStore,
  route: UiRoute,
  activeSheet: 'none' | 'songInfo' | 'playlist' | 'settings' | 'libraryManager',
  composerName: string,
  composerKey: string,
  cameraAdjusted: boolean,
  fps: number,
  manualPedal: boolean,
  samplesLoaded: number,
  previewCache: Map<string, SongPreview>,
  currentLeadNotes: ReadonlyArray<LeadMelodyNote>,
  waveformBars: number[],
  waveformPedal: number[],
  hasHandShifts: boolean
): PianoVisUiState {
  const lang = snap.language;
  const langStore = store.i18n;
  const favIds = snap.favoriteSongIds;

  const categories: UiCategoryItem[] = [
    {
      id: 'all',
      label: langStore.text(lang, 'ui.home.all'),
      badgeLabel: langStore.text(lang, 'ui.home.all'),
      count: snap.catalogEntries.length
    }
  ];
  for (let i = 0; i < ALL_SONG_CATEGORIES.length; i++) {
    const cat = ALL_SONG_CATEGORIES[i];
    const count = store.getCategoryCount(cat);
    if (count > 0) {
      categories.push({
        id: toUiCategory(cat),
        label: langStore.text(lang, `categories.piano.labels.${cat}`),
        badgeLabel: langStore.text(lang, `categories.piano.badges.${cat}`),
        count: count
      });
    }
  }

  const mapEntry = (e: SongCatalogEntry): UiSongItem => mapSongEntryToUi(
    e, lang, langStore, store.getPlayCount(e.id), favIds.has(e.id), previewCache.get(e.id)
  );

  const sections: UiSectionGroup[] = [];
  for (let i = 0; i < snap.groupedSections.length; i++) {
    const g = snap.groupedSections[i];
    sections.push({
      id: g.id,
      title: g.title,
      subtitle: g.subtitle ?? '',
      entries: g.entries.map(mapEntry)
    });
  }

  const composerFacets: UiComposerFacet[] = snap.homeArtistFacets.map((f: ComposerFacet): UiComposerFacet => {
    const item: UiComposerFacet = {
      key: f.key,
      displayName: f.displayName,
      count: f.songIds.size
    };
    return item;
  });

  const favoriteEntriesRaw = store.getFavoriteEntries();
  const favEntries = favoriteEntriesRaw.map(mapEntry);
  const favComposerFacets: UiComposerFacet[] = CatalogOrdering.composerFacets(favoriteEntriesRaw, lang).map((f: ComposerFacet): UiComposerFacet => {
    const item: UiComposerFacet = {
      key: f.key,
      displayName: f.displayName,
      count: f.songIds.size
    };
    return item;
  });

  const importedEntries = snap.importedEntries.map(mapEntry);

  const effectiveComposerKey = composerKey.length > 0
    ? composerKey
    : (snap.selectedSong !== undefined ? getSongDisplayArtist(snap.selectedSong.meta, lang, langStore).trim().toLowerCase() : '');
  const composerEntriesRaw: SongCatalogEntry[] = [];
  if (effectiveComposerKey.length > 0) {
    const all = snap.catalogEntries.concat(snap.importedEntries);
    for (let i = 0; i < all.length; i++) {
      const a = getSongDisplayArtist(all[i], lang, langStore).trim().toLowerCase();
      if (a === effectiveComposerKey) {
        composerEntriesRaw.push(all[i]);
      }
    }
  }

  const activePreset = snap.settings.activePreset();
  const pl = snap.playlistState;
  const plEntries = pl.orderedEntries.map(mapEntry);
  const nextIdx = (pl.orderedEntries.length > 1 && pl.currentIndex >= 0) ? (pl.currentIndex + 1) % pl.orderedEntries.length : -1;
  const prevIdx = (pl.orderedEntries.length > 1 && pl.currentIndex >= 0) ? (pl.currentIndex - 1 + pl.orderedEntries.length) % pl.orderedEntries.length : -1;
  const playlist: UiPlaylistState = {
    sourceLabel: formatPlaylistSourceLabel(pl.source, langStore, lang),
    mode: pl.mode as UiPlayOrderMode,
    currentIndex: pl.currentIndex,
    totalCount: pl.orderedEntries.length,
    nextTrackTitle: nextIdx >= 0 ? getSongDisplayTitle(pl.orderedEntries[nextIdx], lang) : '',
    prevTrackTitle: prevIdx >= 0 ? getSongDisplayTitle(pl.orderedEntries[prevIdx], lang) : '',
    canStep: pl.orderedEntries.length > 1,
    entries: plEntries
  };

  const leadUiNotes: UiSolfegeNote[] = [];
  for (let i = 0; i < currentLeadNotes.length; i++) {
    const l = currentLeadNotes[i];
    leadUiNotes.push({
      id: l.id,
      startBeat: l.startBeat,
      durationBeats: l.durationBeats,
      midi: l.midi,
      isLeftHand: l.hand === Hand.Left,
      fixedLabel: l.solfegeFixed,
      movableLabel: l.solfegeMovable
    });
  }

  const currentSongUi = snap.selectedSong !== undefined
    ? mapEntry(snap.selectedSong.meta)
    : undefined;
  if (currentSongUi !== undefined && snap.selectedSong !== undefined && snap.selectedSong.score.notes.length > 0) {
    let minM = 127;
    let maxM = 0;
    const scoreNotes = snap.selectedSong.score.notes;
    for (let i = 0; i < scoreNotes.length; i++) {
      const m = scoreNotes[i].midi;
      if (m < minM) minM = m;
      if (m > maxM) maxM = m;
    }
    if (maxM >= minM) {
      currentSongUi.pitchRangeLabel = `${MusicTheory.noteName(minM)} – ${MusicTheory.noteName(maxM)}`;
    }
  }
  const loop = store.playbackEngine.practiceLoop;
  const loopState: UiPracticeLoopState = loop.state === PracticeLoopState.Active
    ? 'active'
    : (loop.state === PracticeLoopState.Start ? 'start' : 'off');
  // [2] Use the engine's current meter, including changes after a pickup.
  const ts = snap.playbackSnapshot.currentTimeSignature ?? snap.selectedSong?.meta.timeSignature;

  const state = createEmptyPianoVisUiState();
  state.isDarkMode = snap.isDarkTheme;
  state.language = lang;
  state.route = route;
  state.activeSheet = activeSheet;
  try {
    state.appVersion = bundleManager.getBundleInfoForSelfSync(bundleManager.BundleFlag.GET_BUNDLE_INFO_DEFAULT).versionName || '1.0.0';
  } catch {
    state.appVersion = '1.0.0';
  }
  state.isCatalogLoaded = snap.isCatalogLoaded;
  state.isBusy = snap.isImportingLibrary || snap.isExportingLibrary || snap.loadingSongId !== undefined;
  state.errorBanner = snap.loadError ?? '';
  state.statusBanner = snap.bannerMessage ?? '';
  state.loadingSongId = snap.loadingSongId ?? '';
  state.categories = categories;
  state.composerFacets = composerFacets;
  state.favoriteComposerFacets = favComposerFacets;
  state.homeSections = sections;
  state.favoriteEntries = favEntries;
  state.importedEntries = importedEntries;
  state.composerName = composerName;
  state.composerEntries = composerEntriesRaw.map(mapEntry);
  state.totalCatalogCount = snap.catalogEntries.length;
  state.shownCatalogCount = snap.filteredEntries.length;
  state.filter = {
    searchQuery: snap.searchQuery,
    selectedCategory: snap.selectedCategory !== undefined ? toUiCategory(snap.selectedCategory) : 'all',
    selectedComposerKey: snap.selectedArtistKey ?? '',
    sortMode: toUiSortMode(snap.sortBy),
    groupMode: toUiGroupMode(snap.groupBy),
    keyFilter: toUiKeyFilter(snap.keyFilter),
    difficultyFilter: snap.selectedDifficulty !== undefined ? 'exact' : 'all',
    exactGrade: snap.selectedDifficulty ?? 0,
    isCrossCategoryFallback: snap.isCrossCategorySearchFallback,
    crossCategoryCount: snap.isCrossCategorySearchFallback ? snap.filteredEntries.length : 0
  };
  state.currentSong = currentSongUi;
  state.playback = {
    isPlaying: snap.playbackSnapshot.isPlaying,
    isLoading: snap.loadingSongId !== undefined,
    currentBeat: snap.playbackSnapshot.currentBeat,
    totalBeats: snap.selectedSong?.score.totalBeats ?? snap.playbackSnapshot.totalBeats,
    currentTimeSec: snap.playbackSnapshot.currentTimeSec,
    totalTimeSec: snap.playbackSnapshot.totalTimeSec,
    measureNumber: snap.playbackSnapshot.currentMeasure,
    beatInMeasure: Math.max(1, Math.floor(snap.playbackSnapshot.currentBeatInMeasure) + 1),
    beatsPerMeasure: ts === undefined ? 4 : MusicTheory.beatsPerMeasure(ts),
    meterLabel: ts === undefined ? undefined : `${ts.numerator}/${ts.denominator}`,
    isPickup: snap.playbackSnapshot.currentMeasure === 0,
    dynamicLabel: snap.playbackSnapshot.currentDynamic,
    activeVelocity: snap.playbackSnapshot.activeNotes.reduce((acc: number, n) => n.velocity > acc ? n.velocity : acc, 0),
    pedalActive: snap.playbackSnapshot.pedalActive,
    manualPedal: manualPedal,
    practiceLoopState: loopState,
    loopStartBeat: loop.startBeat,
    loopEndBeat: loop.endBeat,
    hasHandShifts: hasHandShifts,
    cameraAdjusted: cameraAdjusted,
    fps: fps,
    showFpsBadge: true,
    audioEngineReady: true,
    samplesLoaded: samplesLoaded,
    samplesTotal: 30,
    waveformBars: waveformBars,
    waveformPedal: waveformPedal,
    leadMelodyNotes: leadUiNotes
  };
  state.settings = {
    mode: snap.settings.mode as UiViewMode,
    handMode: snap.settings.handMode as UiHandMode,
    noteBadgeMode: snap.settings.noteBadgeMode as UiNoteBadgeMode,
    keyLabelMode: snap.settings.keyLabelMode as UiKeyLabelMode,
    cameraPreset: snap.settings.cameraPreset as UiCameraPreset,
    solfegeSystem: snap.settings.solfegeSystem as UiSolfegeSystem,
    vocalMode: snap.settings.vocalSolfegeMode as UiVocalMode,
    showHands: snap.settings.showHands,
    showPedal: snap.settings.showPedal,
    showDynamics: snap.settings.showDynamics,
    showLyricsBar: snap.settings.showLyricsBar,
    metronomeEnabled: snap.settings.metronomeEnabled,
    fallSpeed: snap.settings.waterfallSpeed,
    tempoScale: snap.settings.tempoScale,
    masterVolume: snap.settings.volume,
    vocalVolume: snap.settings.vocalSolfegeVolume,
    frameRateMode: 'native',
    activePreset: activePreset ?? '',
    canResetDefaults: snap.settings.canResetDrawer()
  };
  state.playlist = playlist;
  state.libraryInfo = mapLibraryInfoToUi(snap.libraryInfo, lang, langStore);
  return state;
}

export async function preloadVisiblePreviews(
  entries: ReadonlyArray<SongCatalogEntry>,
  cache: Map<string, SongPreview>,
  maxCount: number = 40
): Promise<boolean> {
  let loadedAny = false;
  const limit = Math.min(entries.length, maxCount);
  for (let i = 0; i < limit; i++) {
    const id = entries[i].id;
    if (cache.has(id)) {
      continue;
    }
    const prev = isImportedSongId(id)
      ? undefined
      : await SongDatabase.shared.loadPreview(id);
    if (prev !== undefined) {
      cache.set(id, prev);
      loadedAny = true;
    }
  }
  return loadedAny;
}
