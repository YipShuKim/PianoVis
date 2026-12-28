import { buildSync } from 'esbuild';
import { fileURLToPath } from 'node:url';

// Load the same score and pose planners as the scene without creating a renderer.
const { outputFiles } = buildSync({
  stdin: {
    resolveDir: fileURLToPath(new URL('../src/', import.meta.url)),
    contents: `export * from './utils/handReach';
               export { reservesThumbForHeldChord } from './scene/hands/FingeringEngine';
               export { TranslucentHands3D, idleFingerCurve, whiteKeyOffsetLimit } from './scene/TranslucentHands3D';`,
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
});
export const hands = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);

export function createHandPlanner() {
  const rig = (hand, sign) => ({ hand, sign, poses: [], overlaysCleared: true });
  return Object.assign(Object.create(hands.TranslucentHands3D.prototype), {
    leftRig: rig('left', -1), rightRig: rig('right', 1),
    resolvedLeftNotes: [], resolvedRightNotes: [], contacts: [],
  });
}
