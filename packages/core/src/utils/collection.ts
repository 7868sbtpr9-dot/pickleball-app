/** Stable key for an unordered pair of ids (a|b with a<b lexically). */
export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function incrementMap(map: Map<string, number>, key: string, by = 1): void {
  map.set(key, (map.get(key) ?? 0) + by);
}

export function argMin<T>(items: readonly T[], score: (t: T) => number): number {
  let best = 0;
  let bestScore = Infinity;
  for (let i = 0; i < items.length; i++) {
    const s = score(items[i]);
    if (s < bestScore) {
      bestScore = s;
      best = i;
    }
  }
  return best;
}

export function sum(nums: readonly number[]): number {
  return nums.reduce((s, n) => s + n, 0);
}
