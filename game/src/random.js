// A tiny seeded generator (mulberry32) so one seed always grows the same garden: the
// screenshot scenes and the play-tests replay exactly.
export function createRandom(seed) {
  let state = seed >>> 0;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    /** A whole number from 0 to `max` (exclusive). */
    int(max) {
      return Math.floor(next() * max);
    },
    /** One element of `items`, in the generator's order. */
    pick(items) {
      return items[Math.floor(next() * items.length)];
    },
    /** A shuffled copy of `items`, in the generator's order. */
    shuffled(items) {
      const copy = items.slice();
      for (let index = copy.length - 1; index > 0; index -= 1) {
        const other = Math.floor(next() * (index + 1));
        const held = copy[index];
        copy[index] = copy[other];
        copy[other] = held;
      }
      return copy;
    },
  };
}
