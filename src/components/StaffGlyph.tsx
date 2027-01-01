import type { TimeSignature } from '../types/piano';
import {
  BRAVURA_GLYPHS,
  TIME_SIG_DEN_OFFSET_Y,
  TIME_SIG_INITIAL_SCALE,
  TIME_SIG_NUM_OFFSET_Y,
  timeSigPositions,
  type SmuflGlyphName,
} from '../utils/bravuraSmufl';

interface GlyphProps {
  name: SmuflGlyphName;
  x: number;
  y: number;
  fill: string;
  scale?: number;
  scaleY?: number;
  title?: string;
}

export function StaffGlyph({ name, x, y, fill, scale = 1, scaleY = scale, title }: GlyphProps) {
  const g = BRAVURA_GLYPHS[name];
  return (
    <path
      data-glyph={name}
      d={g.d}
      transform={`translate(${x - g.cx * scale}, ${y}) scale(${scale}, ${scaleY})`}
      fill={fill}
    >
      {title && <title>{title}</title>}
    </path>
  );
}

interface MeterProps {
  meter: TimeSignature;
  x: number;
  top: number;
  fill?: string;
  scale?: number;
  maxWidth?: number;
}

export function StaffMeter({ meter, x, top, fill = '#1c1d22', scale = TIME_SIG_INITIAL_SCALE, maxWidth }: MeterProps) {
  return (
    <g fill={fill} aria-label={`${meter.numerator}/${meter.denominator}`}>
      {[meter.numerator, meter.denominator].map((value, row) =>
        timeSigPositions(value, x, scale, maxWidth).map(({ name, x: left, scaleX }, i) => (
          <path
            key={i}
            data-glyph={name}
            d={BRAVURA_GLYPHS[name].d}
            transform={`translate(${left}, ${top + (row === 0 ? TIME_SIG_NUM_OFFSET_Y : TIME_SIG_DEN_OFFSET_Y)}) scale(${scaleX}, ${scale})`}
          />
        )),
      )}
    </g>
  );
}
