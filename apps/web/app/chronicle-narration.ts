import type { Side } from "@netgrid/shared";

import type {
  ChronicleContext,
  ChronicleItem,
  ChronicleTranslate,
} from "./chronicle";

export function chronicleTurnNarration(
  item: ChronicleItem,
  viewerSide: Side,
  context: Omit<ChronicleContext, "side">,
  translate: ChronicleTranslate,
): ChronicleItem {
  if (
    !context.omitTurnActorPrefix ||
    !item.actor ||
    item.actor !== context.turnSide ||
    item.visibility === "system"
  )
    return item;

  const subjects = [
    ...(item.actor === viewerSide ? [translate("actor.you")] : []),
    translate(`actor.${item.actor}`),
    translate(`actor.${item.actor}Ai`),
    translate(`side.${item.actor}`),
  ];
  for (const subject of subjects) {
    if (!item.title.startsWith(subject)) continue;
    const afterSubject = item.title.slice(subject.length);
    const separator = /^[ \u00a0\u202f]*:[ \u00a0\u202f]+/u.exec(afterSubject);
    if (!separator) continue;
    const title = afterSubject.slice(separator[0].length);
    const beginsWithCard =
      (item.cardTitle && title.startsWith(item.cardTitle)) ||
      Object.values(context.cardPresentationsById ?? {}).some(
        (card) => card.title && title.startsWith(card.title),
      );
    return {
      ...item,
      title: beginsWithCard
        ? title
        : `${title.charAt(0).toLocaleUpperCase()}${title.slice(1)}`,
    };
  }
  return item;
}
