import React from 'react';

interface KeyShape {
  midi: number;
  x: number;
  width: number;
  height: number;
  isBlack: boolean;
}

const WHITE_PITCH = 16;
const BLACK_WIDTH = 10;
const BLACK_HEIGHT = 44;
const KEY_HEIGHT = 72;

const KEY_SHAPES: KeyShape[] = (() => {
  const shapes: KeyShape[] = [];
  let whiteIndex = 0;
  for (let midi = 21; midi <= 108; midi++) {
    const pc = midi % 12;
    const isBlack = pc === 1 || pc === 3 || pc === 6 || pc === 8 || pc === 10;
    if (isBlack) {
      shapes.push({
        midi,
        x: whiteIndex * WHITE_PITCH - BLACK_WIDTH / 2,
        width: BLACK_WIDTH,
        height: BLACK_HEIGHT,
        isBlack: true,
      });
    } else {
      shapes.push({
        midi,
        x: whiteIndex * WHITE_PITCH,
        width: WHITE_PITCH,
        height: KEY_HEIGHT,
        isBlack: false,
      });
      whiteIndex++;
    }
  }
  return shapes.sort((a, b) => Number(a.isBlack) - Number(b.isBlack));
})();

export interface MiniKeyboardProps {
  targetMidis: readonly number[];
  remainingMidis: readonly number[];
  pressedMidis: readonly number[];
  ariaLabel: string;
}

export const MiniKeyboard = React.memo(function MiniKeyboard({
  targetMidis,
  remainingMidis,
  pressedMidis,
  ariaLabel,
}: MiniKeyboardProps) {
  const targetSet = new Set(targetMidis);
  const remainingSet = new Set(remainingMidis);
  const pressedSet = new Set(pressedMidis);

  return (
    <svg
      className="mp-mini-keyboard"
      viewBox="0 0 832 72"
      role="img"
      aria-label={ariaLabel}
      preserveAspectRatio="none"
    >
      {KEY_SHAPES.map((key) => {
        const className = pressedSet.has(key.midi)
          ? 'mp-mini-key mp-mini-key-pressed'
          : remainingSet.has(key.midi)
            ? 'mp-mini-key mp-mini-key-target'
            : targetSet.has(key.midi)
              ? 'mp-mini-key mp-mini-key-matched'
              : key.isBlack
                ? 'mp-mini-key mp-mini-key-black'
                : 'mp-mini-key mp-mini-key-white';
        return (
          <rect
            key={key.midi}
            x={key.x}
            y={0}
            width={key.width}
            height={key.height}
            rx={key.isBlack ? 1.5 : 2}
            className={className}
          />
        );
      })}
    </svg>
  );
});
