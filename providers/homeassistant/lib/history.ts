/** Numbers out of a state history. Kept apart from the network so it can be tested. */

export interface Point {
  at: string;
  value: number;
}

export interface Change {
  state: string;
  last_changed: string;
}

export interface Summary {
  min: Point;
  max: Point;
  first: Point;
  last: Point;
  /** Mean weighted by how long each value held; gaps without a reading are left out. */
  time_weighted_mean: number;
  /** Share of the period that had a reading, 0 to 1. */
  coverage: number;
}

export function numericPoints(changes: Change[]): Point[] {
  return changes.filter((c) => isNumber(c.state)).map((c) => ({ at: c.last_changed, value: Number(c.state) }));
}

/** Null when no change in the period holds a number. */
export function summarize(changes: Change[], start: Date, end: Date): Summary | null {
  const points = numericPoints(changes);
  if (points.length === 0) return null;
  let held = 0;
  let area = 0;
  changes.forEach((c, i) => {
    if (!isNumber(c.state)) return;
    const from = Math.max(Date.parse(c.last_changed), start.getTime());
    const to = Math.min(i + 1 < changes.length ? Date.parse(changes[i + 1].last_changed) : end.getTime(), end.getTime());
    const ms = Math.max(0, to - from);
    held += ms;
    area += ms * Number(c.state);
  });
  const last = points[points.length - 1];
  return {
    min: points.reduce((a, b) => (b.value < a.value ? b : a)),
    max: points.reduce((a, b) => (b.value > a.value ? b : a)),
    first: points[0],
    last,
    time_weighted_mean: round(held > 0 ? area / held : last.value),
    coverage: round(held / (end.getTime() - start.getTime())),
  };
}

/** At most `max` points, keeping the lowest and highest of every bucket so spikes survive. */
export function thin(points: Point[], max: number): Point[] {
  if (points.length <= max) return points;
  const buckets = Math.max(1, Math.floor(max / 2));
  const out: Point[] = [];
  for (let b = 0; b < buckets; b++) {
    const part = points.slice(Math.floor((b * points.length) / buckets), Math.floor(((b + 1) * points.length) / buckets));
    if (part.length === 0) continue;
    const low = part.reduce((a, p) => (p.value < a.value ? p : a));
    const high = part.reduce((a, p) => (p.value > a.value ? p : a));
    out.push(...(low === high ? [low] : part.indexOf(low) < part.indexOf(high) ? [low, high] : [high, low]));
  }
  return out;
}

function isNumber(state: string): boolean {
  return state.trim() !== "" && Number.isFinite(Number(state));
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}
