"use client";

import type { CSSProperties, ReactNode } from "react";
import type { CardDisplayMode } from "../settings/settings-model";
import { CardView } from "../cards/CardView";

const PILE_CARD_LIMIT = 5;

// The cards stored in HQ or R&D, shown as backs only. The header carries the
// exact count, so the drawing stays out of the accessibility tree.
export function FortPile({
  kind,
  count,
  displayMode,
}: {
  kind: "hq" | "rd";
  count: number;
  displayMode: CardDisplayMode;
}) {
  const shown = Math.max(0, Math.min(PILE_CARD_LIMIT, Math.floor(count)));
  return (
    <div inert className={`fortPile ${kind}`} aria-hidden="true">
      {Array.from({ length: shown }, (_, index) => (
        <FortPileCard key={index} offset={index - (shown - 1) / 2}>
          <CardView
            card={{
              instanceId: `fort-${kind}-${index}`,
              known: false,
              rezzed: false,
              owner: "corp",
            }}
            compact
            displayMode={displayMode}
            hiddenSide="corp"
          />
        </FortPileCard>
      ))}
    </div>
  );
}

function FortPileCard({
  offset,
  children,
}: {
  offset: number;
  children: ReactNode;
}) {
  return (
    <span
      className="fortPileCard"
      style={{ "--pile-offset": offset } as CSSProperties}
    >
      {children}
    </span>
  );
}
