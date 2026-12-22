// The matching encoder charges misses. Catalog preparation runs outside requests.
export function guard(s, waiting = 0, cpu = 0) {
  if (Date.now() + (waiting ? 150 : 0) >= s.until || s.wall + waiting >= 4000 || s.cpu + cpu >= 5000 || s.preflight > 2000)
    throw Error('Selection budget');
}

export function allowance(s, distinct = []) {
  // Large title pools cost more per singleton. Decide before the first title call.
  const characters = distinct.reduce((sum, row) => sum + row.title.length, 0);
  const limit = characters > 160 * distinct.length ? 12 : 16;
  return Math.min(limit, Math.max(0, 48 - s.charged - 8));
}

export function charge(s, stage) {
  if (stage === 'title' && s.title >= s.available) return false;
  if (stage !== 'title' && s.charged - s.title >= 9) return false;
  return ++s.charged <= 48;
}
