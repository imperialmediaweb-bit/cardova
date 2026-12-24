import { CSSProperties } from 'react';

/** Small, stable tilt per letter so the board looks set by hand. */
function tilt(seed: number, place: number): CSSProperties {
  const r = Math.sin(seed * 12.9898) * 43758.5453;
  const f = r - Math.floor(r);
  const g = (Math.sin(seed * 78.233) * 12345.678) % 1;
  return {
    // Place in the text, for letters that arrive one after another.
    '--i': place,
    transform: `rotate(${(f * 3 - 1.5).toFixed(2)}deg) translateY(${(Math.abs(g) * 2 - 1).toFixed(1)}px)`,
  } as CSSProperties;
}

interface PressedProps {
  text: string;
  seed?: number;
  className?: string;
}

/**
 * Renders text as individual plastic letters. Words never break in the middle.
 * The letters are marked with `lb-l` so the page can animate them in.
 */
export default function Pressed({ text, seed = 0, className }: PressedProps) {
  let i = seed;
  const words = text.split(' ');
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      {words.map((word, w) => (
        <span key={w} aria-hidden="true">
          <span className="lb-w">
            {[...word].map((ch) => {
              i += 1;
              return (
                <span key={i} className="lb-l" style={tilt(i, i - seed)}>
                  {ch}
                </span>
              );
            })}
          </span>
          {w < words.length - 1 ? ' ' : null}
        </span>
      ))}
    </span>
  );
}
