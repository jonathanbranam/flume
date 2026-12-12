// The words a task's folder name is made of (fl-rpz9).

export const AREA_MAX = 10;
export const SLUG_MAX = 20;
/** An epic's slug is also in the names of its tasks, so it is shorter. */
export const EPIC_SLUG_MAX = 10;
/** Used when a title has no word that fits. */
export const EMPTY_SLUG = "task";

export const slugMax = (kind: unknown): number => (kind === "epic" ? EPIC_SLUG_MAX : SLUG_MAX);

/** The first words of the title that fit the limit of the task's kind, never part of a word. */
export function slugFromTitle(title: string, kind: unknown): string {
  const max = slugMax(kind);
  const words = title
    .normalize("NFKD")
    .replace(/[\p{M}'\u2019]/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w !== "" && w.length <= max);
  let slug = "";
  for (const w of words) {
    const next = slug === "" ? w : `${slug}-${w}`;
    if (next.length > max) break;
    slug = next;
  }
  return slug === "" ? EMPTY_SLUG : slug;
}

/** Why `area` cannot be an area; undefined when it can. */
export const areaError = (area: unknown): string | undefined =>
  typeof area === "string" && /^[a-z0-9]+$/.test(area) && area.length <= AREA_MAX
    ? undefined
    : `the area must be one word of 1 to ${AREA_MAX} lowercase letters and digits, not '${area ?? ""}'`;

/** Why `slug` cannot be the slug of a task of this kind; undefined when it can. */
export const slugError = (slug: unknown, kind: unknown): string | undefined =>
  typeof slug === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) && slug.length <= slugMax(kind)
    ? undefined
    : `the slug${kind === "epic" ? " of an epic" : ""} must be lowercase letters and digits, words joined by single hyphens, at most ${slugMax(kind)} characters, not '${slug ?? ""}'`;

/** A task's folder name; `epicSlug` is the slug of the epic it is in. */
export function folderName(
  t: { id: string; kind: unknown; area: string; slug: string },
  epicSlug?: string,
): string {
  const epic = epicSlug === undefined ? "" : `${epicSlug}-`;
  return t.kind === "epic"
    ? `${t.area}-${t.slug}-_epic-${t.id}`
    : `${t.area}-${epic}${t.slug}-${t.id}`;
}
