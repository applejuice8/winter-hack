import type { Score } from "../shared/types";

const MIN = 4;

export type Piece = { code: string; label: string; start: number; size: number };

/** Splits the 100 points into the score and one piece per deduction. Tiny pieces are widened enough to see. */
export function pieces({ score, deductions }: Score): Piece[] {
  const lost = deductions.reduce((sum, d) => sum + Math.abs(d.points), 0);
  const sizes = deductions.map((d) => Math.max(MIN, (Math.abs(d.points) / lost) * (100 - score)));
  const scale = (100 - score) / sizes.reduce((sum, s) => sum + s, 0);
  let at = score;
  return deductions.map(({ code, label }, i) => {
    const size = sizes[i]! * scale;
    at += size;
    return { code, label, start: at - size, size };
  });
}
