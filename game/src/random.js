// A tiny seeded random source (mulberry32). One run, one seed: the map, the
// shuffles and every enemy intent come from this stream, so a seed always
// climbs the same mountain — which is what makes the screenshot scenes exact.

/** Make a random generator from an integer seed. */
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return {
    /** Next float in [0, 1). */
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Integer in [min, max], both ends included. */
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    /** True with probability p. */
    chance(p) {
      return this.next() < p;
    },
    /** One element of a non-empty list. */
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
    /** Shuffle a copy of the list (Fisher-Yates) and return it. */
    shuffled(list) {
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(this.next() * (i + 1));
        const tmp = out[i];
        out[i] = out[j];
        out[j] = tmp;
      }
      return out;
    },
  };
}
