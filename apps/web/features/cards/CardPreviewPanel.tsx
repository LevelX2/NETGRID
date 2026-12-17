import { RailToggle } from "../game-board/RailToggle";
import type { Side } from "@netgrid/shared";
import { useTranslations } from "use-intl/react";

import type { CardDisplayMode } from "../settings/settings-model";
import { CardView } from "./CardView";
import type { DisplayVisibleCard } from "./card-view-model";

export function CardPreviewPanel({
  card,
  displayMode,
  hiddenSide,
  collapsed,
  onCollapsed,
}: {
  card: DisplayVisibleCard | null;
  displayMode: CardDisplayMode;
  hiddenSide?: Side;
  collapsed: boolean;
  onCollapsed(value: boolean): void;
}) {
  const t = useTranslations("Cards.preview");
  return (
    <section
      className={`section cardPreviewPanel ${collapsed ? "collapsed" : ""}`}
      data-testid="card-preview"
    >
      <RailToggle
        panel="preview"
        collapsed={collapsed}
        label={t(collapsed ? "expand" : "collapse")}
        onToggle={() => onCollapsed(!collapsed)}
      />
      {!collapsed && card ? (
        <div className={`previewModeShell mode-${displayMode}`}>
          <CardView
            card={card}
            displayMode={displayMode}
            {...(hiddenSide ? { hiddenSide } : {})}
            preview
          />
        </div>
      ) : null}
      {!collapsed && !card ? <p className="meta">{t("empty")}</p> : null}
    </section>
  );
}
