"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Maximize2 } from "lucide-react";
import type { Side, VisibleCard } from "@netgrid/shared";
import { useTranslations } from "use-intl/react";
import type { LegalAction } from "../../lib/presented-player-view";
import { CardView } from "../cards/CardView";
import type { DisplayVisibleCard } from "../cards/card-view-model";
import type { CardDisplayMode } from "../settings/settings-model";
import { useWideBoard } from "./BoardLayout";
import { useScaleBounds } from "./card-row-fit";
import { ZoneIdentityIcon } from "./ZoneFrame";

// The hull around the Runner's zones on the playmat. Its raised part with the
// Rig heading points towards the ICE.
export function CyberDeck({
  viewer,
  children,
}: {
  viewer: Side;
  children: ReactNode;
}) {
  const { max } = useScaleBounds("boardPercent");
  const wide = useWideBoard();
  return (
    <div
      className="cyberdeck"
      data-viewer={viewer}
      data-wide={wide || undefined}
      style={{ "--pile-scale": max / 100 } as CSSProperties}
    >
      <span className="cyberdeckHull" aria-hidden="true" />
      {children}
    </div>
  );
}

// The preview lies over the control that carries name and exact count,
// never inside it, because a card contains a button of its own.
export function RunnerPileCards({
  zone,
  count,
  top,
  onOpenPile,
  displayMode,
}: {
  zone: "stack" | "grip" | "heap";
  count: number;
  top?: DisplayVisibleCard | undefined;
  onOpenPile?: (() => void) | undefined;
  displayMode: CardDisplayMode;
}) {
  return (
    <span
      inert={!onOpenPile}
      data-runner-pile={zone}
      className={`runnerPileCards${count > 1 ? " stacked" : ""}`}
      aria-hidden="true"
    >
      {count > 0 ? (
        <CardView
          card={
            top ?? {
              instanceId: "runner-pile",
              known: false,
              rezzed: false,
              owner: "runner",
            }
          }
          compact
          displayMode={displayMode}
          {...(onOpenPile && { onOpenPile })}
          {...(top ? {} : { hiddenSide: "runner" as const })}
        />
      ) : null}
    </span>
  );
}

export function RunnerHeapControl({
  cards,
  count,
  className,
  displayMode,
  selectedId,
  actionsFor,
  actionLabelForAction,
  actionDisabled,
  enrichCard,
  onAction,
  onFocus,
  onActionContextSelect,
}: {
  cards: VisibleCard[];
  count: number;
  className: string;
  displayMode: CardDisplayMode;
  selectedId: string | null;
  actionsFor(card: VisibleCard): LegalAction[];
  actionLabelForAction?: ((action: LegalAction) => string) | undefined;
  actionDisabled: boolean;
  enrichCard(card: VisibleCard): DisplayVisibleCard;
  onAction(action: LegalAction): void;
  onFocus(card: DisplayVisibleCard, hiddenSide?: Side): void;
  onActionContextSelect(card: DisplayVisibleCard, hiddenSide?: Side): void;
}) {
  const t = useTranslations("Board.runnerZones");
  const layoutT = useTranslations("Board.layout");
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const panel = dialog.current;
    const row = grid.current;
    if (!open || !panel || !row) return;
    const header = panel.querySelector("header")!;
    const fit = () => {
      const style = getComputedStyle(row);
      const gap = parseFloat(style.columnGap);
      const width = row.clientWidth - 2 * parseFloat(style.paddingInlineStart);
      const height = parseFloat(getComputedStyle(panel).maxHeight)
        - header.offsetHeight - 2 * parseFloat(style.paddingBlockStart) - 2;
      // Try each readable column count. Larger heaps scroll vertically.
      let best = 144;
      for (let columns = 1; columns <= cards.length; columns++) {
        const across = (width + gap) / columns - gap;
        if (across <= best) break;
        const rows = Math.ceil(cards.length / columns);
        const down = ((height + gap) / rows - gap) * 5 / 7;
        best = Math.max(best, Math.min(across, down));
      }
      row.style.setProperty("--heap-card-width", Math.floor(best) + "px");
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(header);
    window.addEventListener("resize", fit);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [open, cards.length]);
  const label = t("runnerHeapAria", { count: t("cardCount", { count }) });
  const top = cards.at(-1);
  const openHeap = () => {
    dialog.current!.showModal();
    setOpen(true);
  };
  // The cards are behind one more click here, so say that one can be used.
  const offered =
    !actionDisabled && cards.some((card) => actionsFor(card).length);
  return (
    <>
      <button
        type="button"
        className={className}
        title={t("heapHelp")}
        aria-label={offered ? `${label}. ${t("heapActions")}` : label}
        aria-haspopup="dialog"
        data-runner-zone="heap"
        data-offered={offered ? "" : undefined}
        onClick={openHeap}
      >
        <ZoneIdentityIcon side="runner" kind="heap" label={t("heap")} />
        <span>{t("heap")}</span>
        <strong>{count}</strong>
        <Maximize2 size={14} />
      </button>
      <RunnerPileCards
        zone="heap"
        count={count}
        top={top && enrichCard(top)}
        onOpenPile={top?.known && count > 0 ? openHeap : undefined}
        displayMode={displayMode}
      />
      <dialog
        ref={dialog}
        className="fortContents runnerHeapDialog"
        style={{ "--heap-count": cards.length } as CSSProperties}
        aria-label={label}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <section>
          <header>
            <strong>{label}</strong>
            <button
              type="button"
              className="button"
              onClick={() => dialog.current!.close()}
            >
              {layoutT("close")}
            </button>
          </header>
          {open &&
            (cards.length > 0 ? (
              <div className="runnerHeapDialogCards" ref={grid}>
                {cards.map((card) => (
                  <CardView
                    key={card.instanceId}
                    card={enrichCard(card)}
                    compact
                    displayMode={displayMode}
                    inactiveZone="heap"
                    selected={selectedId === card.instanceId}
                    actions={actionsFor(card)}
                    {...(actionLabelForAction ? { actionLabelForAction } : {})}
                    actionDisabled={actionDisabled}
                    onAction={(action) => {
                      dialog.current!.close();
                      onAction(action);
                    }}
                    onFocus={onFocus}
                    onActionContextSelect={onActionContextSelect}
                  />
                ))}
              </div>
            ) : (
              <p>{t("emptyHeap")}</p>
            ))}
        </section>
      </dialog>
    </>
  );
}
