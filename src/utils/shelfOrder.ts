import { ContentMeta } from '@/types/content';

export const SHELF_ALBUM_SLUGS = new Set([
  'alopecia', 'ambient-1', 'animalcollective', 'getz-gilberto',
  'glowpt2', 'illinois', 'kid-a', 'neutral-milk-hotel', 'yankee-hotel-foxtrot', 'you-forgot-it-in-people',
]);

export const SHELF_FILM_SLUGS = new Set([
  'big-lebowski', 'breaking-bad', 'centuryoftheself', 'inglourious-basterds', 'koyaanisqatsi', 'monkey-man',
  'mother-of-all-demos', 'one-flew-over-the-cuckoos-nest', 'scavengers', 'synecdoche-new-york', 'triangle-of-sadness',
]);

// Lighter entertainment that should sit toward the bottom of the shelf, after the rest of its kind.
export const SHELF_LATER_SLUGS = new Set(['big-lebowski', 'breaking-bad', 'inglourious-basterds', 'monkey-man']);

export const SHELF_COLUMN_GAP = 24;
export const SHELF_ITEM_GAP = 32; // gap-6 plus the cover's mb-2

type ShelfKind = 'album' | 'film' | 'other';

export const shelfKind = (item: Pick<ContentMeta, 'slug'>): ShelfKind =>
  SHELF_ALBUM_SLUGS.has(item.slug) ? 'album' : SHELF_FILM_SLUGS.has(item.slug) ? 'film' : 'other';

// Offsets within each kind's even spacing, so an album and a film don't land on the same beat.
const KIND_PHASE: Record<ShelfKind, number> = { album: 1 / 3, other: 1 / 2, film: 2 / 3 };

/** Spread albums and films evenly through the shelf, and never let two of the same kind touch. */
export function orderShelfItems(items: readonly ContentMeta[], columnCount: number, columnWidth: number): ContentMeta[] {
  const all = [...items];
  const first = all.findIndex(item => item.slug === 'patternlanguage');
  const lead = first >= 0 ? all.splice(first, 1) : [];
  const rest = [...all.filter(item => !SHELF_LATER_SLUGS.has(item.slug)), ...all.filter(item => SHELF_LATER_SLUGS.has(item.slug))];
  const totals: Record<ShelfKind, number> = { album: 0, film: 0, other: 0 };
  rest.forEach(item => totals[shelfKind(item)]++);
  const heightOf = (item: ContentMeta) => item.heroImage
    ? columnWidth * (item.imageDimensions?.height ?? 800) / (item.imageDimensions?.width ?? 1200)
    : 0;

  // `reserve` keeps that many closing slots for books, so a deferred album or film still has room to land.
  const arrange = (reserve: number) => {
    // Place each item at its fraction of the way through its own kind, then interleave by that fraction.
    const seen: Record<ShelfKind, number> = { album: 0, film: 0, other: 0 };
    const pool = [...lead, ...rest
      .map(item => {
        const kind = shelfKind(item);
        const span = kind === 'other' ? 1 : 1 - reserve / rest.length;
        return { item, at: span * (seen[kind]++ + KIND_PHASE[kind]) / totals[kind] };
      })
      .sort((a, b) => a.at - b.at)
      .map(entry => entry.item)];

    const ordered: ContentMeta[] = [];
    const heights = Array<number>(columnCount).fill(0);
    const lastKind = Array<ShelfKind>(columnCount).fill('other');
    const placed: { kind: ShelfKind; column: number; top: number; bottom: number }[] = [];
    let touching = false;

    while (pool.length) {
      const column = ordered.length % columnCount;
      const top = heights[column];
      const pick = pool.findIndex(item => {
        const kind = shelfKind(item);
        if (kind === 'other') return true;
        if (lastKind[column] === kind) return false;
        const bottom = top + heightOf(item);
        return !placed.some(other => other.kind === kind && Math.abs(other.column - column) === 1
          && top < other.bottom + SHELF_COLUMN_GAP
          && bottom + SHELF_COLUMN_GAP > other.top);
      });

      // Preserve all content if future additions leave no separating item available.
      if (pick < 0) touching = true;
      const [item] = pool.splice(pick < 0 ? 0 : pick, 1);
      const bottom = top + heightOf(item);
      const kind = shelfKind(item);
      if (kind !== 'other') placed.push({ kind, column, top, bottom });
      heights[column] = bottom + SHELF_ITEM_GAP;
      lastKind[column] = kind;
      ordered.push(item);
    }
    return { ordered, touching };
  };

  let result = arrange(0);
  for (let reserve = 1; result.touching && reserve < rest.length; reserve++) result = arrange(reserve);
  return result.ordered;
}
