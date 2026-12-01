import type { CardDefinitionId } from "@netgrid/shared";

export type ChronicleCardTextReference = {
  cardDefinitionId: CardDefinitionId;
  title: string;
};

/** Match only names bound to public identities, including repeated mentions. */
export function chronicleCardTextSegments<
  Reference extends ChronicleCardTextReference,
>(
  text: string,
  references: readonly Reference[],
): Array<{ text: string; reference?: Reference }> {
  const byTitle = new Map<string, Reference>();
  const ambiguous = new Set<string>();
  for (const reference of references) {
    if (!reference.title || ambiguous.has(reference.title)) continue;
    const existing = byTitle.get(reference.title);
    if (existing && existing.cardDefinitionId !== reference.cardDefinitionId) {
      byTitle.delete(reference.title);
      ambiguous.add(reference.title);
    } else if (!existing) {
      byTitle.set(reference.title, reference);
    }
  }
  if (byTitle.size === 0) return [{ text }];
  const names = [...byTitle.keys()]
    .sort((left, right) => right.length - left.length)
    .map((title) => title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}\\p{M}_])(?:${names.join("|")})(?![\\p{L}\\p{N}\\p{M}_])`,
    "gu",
  );
  const segments: Array<{ text: string; reference?: Reference }> = [];
  let offset = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > offset)
      segments.push({ text: text.slice(offset, match.index) });
    segments.push({ text: match[0], reference: byTitle.get(match[0])! });
    offset = match.index + match[0].length;
  }
  if (offset < text.length) segments.push({ text: text.slice(offset) });
  return segments;
}
