import type { SongDefinition } from '../../types/piano';
import { canonInDSong } from './canon-in-d';
import { chopinNocturneSong } from './chopin-nocturne';
import { furEliseSong } from './fur-elise';
import { happyBirthdaySong } from './happy-birthday';
import { happyNewYearSong } from './happy-new-year';
import { jingleBellsSong } from './jingle-bells';
import { mariageDamourSong } from './mariage-damour';
import { minuetInGSong } from './minuet-in-g';
import { moonlightSonataSong } from './moonlight-sonata';
import { odeToJoySong } from './ode-to-joy';
import { turkishMarchSong } from './turkish-march';
import { twoTigersSong } from './two-tigers';

export const SONGS: SongDefinition[] = [
  jingleBellsSong,
  happyBirthdaySong,
  happyNewYearSong,
  odeToJoySong,
  twoTigersSong,
  minuetInGSong,
  canonInDSong,
  mariageDamourSong,
  furEliseSong,
  turkishMarchSong,
  moonlightSonataSong,
  chopinNocturneSong,
];

export function getSongById(id: string): SongDefinition | undefined {
  return SONGS.find((song) => song.id === id);
}
