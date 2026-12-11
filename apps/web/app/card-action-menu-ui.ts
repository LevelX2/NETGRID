const CARD_ACTION_SURFACE_SELECTOR = "[data-card-action-surface='true']";
export const CARD_ACTION_MENU_MARGIN = 8;
export const CARD_ACTION_MENU_MAX_VISIBLE_ACTIONS = 8;

export function cardActionMenuVerticalPosition(
  card: Pick<DOMRect, "top" | "bottom">,
  viewportTop: number,
  viewportHeight: number,
  contentHeight: number,
  firstActionHeight: number,
  contentHeightLimit = Number.POSITIVE_INFINITY,
  preferAbove = false,
) {
  const gap = 4;
  const topEdge = viewportTop + CARD_ACTION_MENU_MARGIN;
  const bottomEdge = viewportTop + viewportHeight - CARD_ACTION_MENU_MARGIN;
  const belowTop = card.bottom + gap;
  const aboveBottom = card.top - gap;
  const spaceBelow = bottomEdge - belowTop;
  const spaceAbove = aboveBottom - topEdge;
  const desiredHeight = Math.min(contentHeight, contentHeightLimit);
  const above =
    (preferAbove && spaceAbove >= firstActionHeight) ||
    (desiredHeight > spaceBelow && spaceAbove > spaceBelow);
  const space = above ? spaceAbove : spaceBelow;
  const maxHeight = Math.min(
    Math.max(0, bottomEdge - topEdge),
    Math.max(firstActionHeight, space),
    contentHeightLimit,
  );
  const height = Math.min(contentHeight, maxHeight);
  const preferredTop = above ? aboveBottom - height : belowTop;
  const top = Math.max(topEdge, Math.min(preferredTop, bottomEdge - height));
  return { above, top, maxHeight };
}

export function cardActionTooltipPosition(
  anchor: Pick<DOMRect, "left" | "right" | "top" | "bottom">,
  tooltip: Pick<DOMRect, "width" | "height">,
  viewport: { left: number; top: number; width: number; height: number },
) {
  const margin = CARD_ACTION_MENU_MARGIN;
  const leftEdge = viewport.left + margin;
  const topEdge = viewport.top + margin;
  const rightEdge = viewport.left + viewport.width - margin;
  const bottomEdge = viewport.top + viewport.height - margin;
  const centeredLeft = (anchor.left + anchor.right - tooltip.width) / 2;
  const aboveTop = anchor.top - margin - tooltip.height;
  const preferredTop = aboveTop >= topEdge ? aboveTop : anchor.bottom + margin;
  return {
    left: Math.max(leftEdge, Math.min(centeredLeft, rightEdge - tooltip.width)),
    top: Math.max(topEdge, Math.min(preferredTop, bottomEdge - tooltip.height)),
  };
}

export function isCardActionSurfaceTarget(target: EventTarget | null): boolean {
  if (
    !target ||
    typeof (target as { closest?: unknown }).closest !== "function"
  )
    return false;
  return Boolean((target as Element).closest(CARD_ACTION_SURFACE_SELECTOR));
}
