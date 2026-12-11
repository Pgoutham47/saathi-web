/**
 * Does the name on a document match the applicant's? Names in India are written many ways:
 * initials ("R. Lakshmi"), the father's or husband's name added or left out, titles, and spelling
 * ("Laxmi" / "Lakshmi", "Sunitha" / "Sunita", "Manjunatha" / "Manjunath").
 *
 * The check is strict about different people:
 * - Words are compared by how they sound in Indian English spelling, never by "one letter off":
 *   "Ramesh" and "Rajesh", or "Kavita" and "Savita", are different names.
 * - Each word of one name is matched to its own word of the other, once: one initial can't stand for a word already matched.
 * - Every word of the shorter name must be found (an initial stands for one word), and at least one full word must match.
 * - A name of one full word must be the other name's given name (its first full word), not a surname like "Kumar".
 */

const TITLES = new Set(['mr', 'mrs', 'ms', 'miss', 'smt', 'shri', 'sri', 'shrimati', 'kumari', 'dr']);
const VOWELS = /[aeiou]/g;

interface Word {
  /** Letters as written (lower case), for initials. */
  raw: string;
  /** The sound key, for full words. */
  key: string;
}

/** How a word sounds: the spellings of one name come out the same. */
export function soundKey(word: string): string {
  let w = word.replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/x/g, 'ks');
  w = w.replace(/([bcdgjkpst])h/g, '$1').replace(/w/g, 'v').replace(/z/g, 'j').replace(/q/g, 'k');
  w = w.replace(/(.)\1+/g, '$1').replace(/y$/, 'i');
  // Kannada and Telugu names often end in a written "a": Manjunatha / Manjunath.
  if (w.length > 4 && /[^aeiou]a$/.test(w)) w = w.slice(0, -1);
  return w;
}

export function nameWords(name: string): Word[] {
  return (
    name
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      // "Lakshmi W/O Ramesh": what follows S/O, D/O, W/O or C/O is someone else's name.
      .replace(/\b[sdwc]\s*\/\s*o\b.*$/, '')
      .replace(/[^a-z\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w && !TITLES.has(w))
      .map((raw) => ({ raw, key: raw.length > 1 ? soundKey(raw) : raw }))
  );
}

/** Spelled differently only in one vowel (added, dropped or changed): "Suman" / "Soman". Never a consonant. */
function vowelVariant(a: string, b: string) {
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  if (a.replace(VOWELS, '') !== b.replace(VOWELS, '')) return false;
  if (a.length === b.length) return a.split('').filter((c, i) => c !== b[i]).length <= 1;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return long.split('').some((_, i) => long.slice(0, i) + long.slice(i + 1) === short);
}

export function namesMatch(a: string, b: string): boolean {
  const wa = nameWords(a);
  const wb = nameWords(b);
  if (!wa.length || !wb.length) return false;
  const [shorter, longer] = wa.length <= wb.length ? [wa, wb] : [wb, wa];
  const full = (w: Word) => w.raw.length > 1;
  const used = new Set<number>();
  const matched = new Set<number>();
  let fullMatches = 0;

  const take = (i: number, test: (o: Word) => boolean) => {
    const j = longer.findIndex((o, k) => !used.has(k) && test(o));
    if (j < 0) return false;
    used.add(j);
    matched.add(i);
    return true;
  };

  // Full words first, same sound before one-vowel variants; then initials, each for a word not yet matched.
  for (const test of [(w: Word, o: Word) => w.key === o.key, (w: Word, o: Word) => vowelVariant(w.key, o.key)]) {
    shorter.forEach((w, i) => {
      if (!matched.has(i) && full(w) && take(i, (o) => full(o) && test(w, o))) fullMatches++;
    });
  }
  shorter.forEach((w, i) => {
    if (!matched.has(i)) take(i, (o) => (full(w) ? !full(o) && w.raw.startsWith(o.raw) : o.raw.startsWith(w.raw)));
  });
  if (matched.size !== shorter.length) return false;

  if (fullMatches === 0) return false;
  // One full word only: it must be the other name's given name.
  if (shorter.filter(full).length === 1) {
    const given = longer.findIndex(full);
    const word = shorter.find(full)!;
    if (longer[given].key !== word.key && !vowelVariant(longer[given].key, word.key)) return false;
  }
  return true;
}
