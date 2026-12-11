import {
  useId,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  CARD_ACTION_MENU_MARGIN,
  CARD_ACTION_MENU_MAX_VISIBLE_ACTIONS,
  cardActionMenuVerticalPosition,
  cardActionTooltipPosition,
} from "../../app/card-action-menu-ui";
import {
  actionButtonLabel,
  cardActionModePresentation,
} from "../../app/action-board-ui";
import { normalAdvancePresentationActions } from "../../app/normal-advance-actions";
import type { LegalAction } from "../../lib/presented-player-view";
import type { VisibleCard } from "@netgrid/shared";
import {
  TurnStartOrderPreferenceControls,
  useCardTurnStartOrderSettings,
} from "../actions/TurnStartOrderPreferences";
import { useLocale } from "use-intl/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CreditText } from "../credits/CreditAmount";
import {
  cardActionMenuEntries,
  cardRunTargetLabel,
} from "./card-action-run-menu";
import { localizedCardCapabilityActionHelp } from "../../i18n/card-capability-action-translations";
import { actionPresentationText } from "../../i18n/action-presentation";
import { useCardDisplayPresentations } from "./card-display-settings";

import { OverflowAwareActionButton } from "../actions/ActionControls";
import { IceCounterRepairSelectionContext } from "../actions/IceCounterRepairSelection";
import {
  iceCounterRepairGroupKey,
  iceCounterRepairMenuActions,
} from "../actions/ice-counter-repair-selection";

export function CardActionsPopover({
  card,
  actions,
  anchorRef,
  preferAbove = false,
  disabled,
  actionLabelForAction,
  onAction,
}: {
  card?: VisibleCard;
  actions: LegalAction[];
  anchorRef: RefObject<HTMLButtonElement | null>;
  preferAbove?: boolean;
  disabled: boolean;
  actionLabelForAction(action: LegalAction): string;
  onAction(action: LegalAction): void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const tooltipId = useId();
  const listId = useId();
  const [activeRunMenuKey, setActiveRunMenuKey] = useState<string | null>(null);
  const navigationFocus = useRef<string | null>(null);
  const [tooltip, setTooltip] = useState<{
    actionId: LegalAction["actionId"];
    anchor: HTMLButtonElement;
    text: string;
  } | null>(null);
  const locale = useLocale();
  const turnStartSettings = useCardTurnStartOrderSettings(card);
  const iceRepairSelection = useContext(IceCounterRepairSelectionContext);
  const availableActions = normalAdvancePresentationActions(actions);
  const menuActions = iceRepairSelection
    ? iceCounterRepairMenuActions(availableActions)
    : availableActions;
  const entries = cardActionMenuEntries(menuActions);
  const activeRunMenu = entries.find(
    (entry) => entry.kind === "run" && entry.key === activeRunMenuKey,
  );
  const runMenu = activeRunMenu?.kind === "run" ? activeRunMenu : undefined;
  const displayedEntries = runMenu
    ? runMenu.actions.map((action) => ({ kind: "action" as const, action }))
    : entries;
  const presentations = useCardDisplayPresentations();
  const navigate = (key: string | null) => {
    setTooltip(null);
    navigationFocus.current = key ?? runMenu!.key;
    setActiveRunMenuKey(key);
  };
  useLayoutEffect(() => {
    const key = navigationFocus.current;
    if (!key) return;
    navigationFocus.current = null;
    menuRef.current!.scrollTop = 0;
    const button = runMenu
      ? listRef.current?.querySelector<HTMLButtonElement>(
          '[data-testid="card-action-button"]',
        )
      : [
          ...(listRef.current?.querySelectorAll<HTMLButtonElement>(
            "[data-run-menu-key]",
          ) ?? []),
        ].find((button) => button.dataset.runMenuKey === key);
    button?.focus();
  }, [runMenu?.key]);
  const showTooltip = (action: LegalAction, anchor: HTMLButtonElement) => {
    const text = anchor.dataset.tooltip;
    if (text) setTooltip({ actionId: action.actionId, anchor, text });
  };
  useLayoutEffect(() => {
    const element = tooltipRef.current;
    if (!element || !tooltip) return;
    const viewport = window.visualViewport;
    const bounds = {
      left: viewport?.offsetLeft ?? 0,
      top: viewport?.offsetTop ?? 0,
      width: viewport?.width ?? document.documentElement.clientWidth,
      height: viewport?.height ?? document.documentElement.clientHeight,
    };
    element.style.width = `${Math.max(0, Math.min(360, bounds.width - 16))}px`;
    element.style.maxHeight = `${Math.max(0, bounds.height - 16)}px`;
    element.showPopover();
    const position = cardActionTooltipPosition(
      tooltip.anchor.getBoundingClientRect(),
      element.getBoundingClientRect(),
      bounds,
    );
    element.style.left = `${position.left}px`;
    element.style.top = `${position.top}px`;
    return () => element.hidePopover();
  }, [tooltip]);
  useLayoutEffect(() => {
    const menu = menuRef.current;
    const list = listRef.current;
    const anchor = anchorRef.current;
    if (!menu || !list || !anchor) return;
    menu.showPopover();
    const viewport = window.visualViewport;
    let rect = anchor.getBoundingClientRect();
    const update = () => {
      setTooltip(null);
      positionCardActionMenu(rect, menu, list, viewport, preferAbove);
    };
    update();

    // Board reflow and card transforms can move the anchor without resizing it.
    let frame: number;
    const followAnchor = () => {
      const next = anchor.getBoundingClientRect();
      if (
        next.left !== rect.left ||
        next.top !== rect.top ||
        next.width !== rect.width ||
        next.height !== rect.height
      ) {
        rect = next;
        update();
      }
      frame = requestAnimationFrame(followAnchor);
    };
    frame = requestAnimationFrame(followAnchor);
    const observer = new ResizeObserver(update);
    observer.observe(list);
    const visibility = new IntersectionObserver(([entry]) => {
      menu.style.visibility = entry?.isIntersecting ? "visible" : "hidden";
    });
    visibility.observe(anchor);
    window.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    viewport?.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      visibility.disconnect();
      window.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      viewport?.removeEventListener("resize", update);
      menu.hidePopover();
    };
  }, [anchorRef, preferAbove]);

  return (
    <div
      ref={menuRef}
      popover="manual"
      className="cardActionsPopover"
      role="menu"
      aria-label={actionPresentationText(
        locale,
        runMenu ? "cardRunTargets" : "cardActionsMenu",
      )}
      data-card-action-surface="true"
      onScroll={() => setTooltip(null)}
      onKeyDown={(event) => {
        if (runMenu && (event.key === "Escape" || event.key === "ArrowLeft")) {
          event.preventDefault();
          event.stopPropagation();
          navigate(null);
        }
      }}
    >
      <div className="cardActionList" ref={listRef} id={listId}>
        {runMenu ? (
          <div className="cardActionRunHeader">
            <button
              type="button"
              role="menuitem"
              className="button actionButton cardActionButton"
              onClick={() => navigate(null)}
              data-testid="card-action-menu-back"
            >
              <ChevronLeft size={14} aria-hidden="true" />
              <span className="actionButtonLabel">
                {actionPresentationText(locale, "cardActionMenuBack")}
              </span>
            </button>
            <p
              className="cardActionRunEffect"
              data-testid="card-action-run-effect"
            >
              <CreditText text={actionLabelForAction(runMenu.actions[0]!)} />
            </p>
          </div>
        ) : null}
        {displayedEntries.map((entry, index) => {
          if (entry.kind === "run")
            return (
              <button
                type="button"
                role="menuitem"
                className="button actionButton cardActionButton cardActionMenuBranch"
                key={entry.key}
                disabled={disabled}
                aria-haspopup="menu"
                aria-expanded={false}
                aria-controls={listId}
                data-testid="card-action-run-menu"
                data-run-menu-key={entry.key}
                onClick={() => navigate(entry.key)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowRight") {
                    event.preventDefault();
                    navigate(entry.key);
                  }
                }}
              >
                <span className="actionButtonLabel">
                  {actionPresentationText(locale, "cardRunMenu")}
                </span>
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            );
          const { action } = entry;
          const repair =
            iceRepairSelection && iceCounterRepairGroupKey(action) !== null;
          const reservation = action.type === "set_hosted_credit_reservation";
          const runEvent =
            action.type === "play_event" &&
            action.payload?.runnerEventRun === true;
          const mode = cardActionModePresentation(
            action,
            presentations,
            locale,
          );
          const actionLabel = runMenu
            ? cardRunTargetLabel(action, locale)
            : repair
              ? actionPresentationText(locale, "actionRepairIce")
              : reservation
                ? actionPresentationText(locale, "actionReserveHostedCredits")
                : (mode?.label ?? actionLabelForAction(action));
          const help = reservation
            ? actionPresentationText(
                locale,
                "actionHostedCreditsReservationHelp",
              )
            : localizedCardCapabilityActionHelp(action, locale);
          const fullLabel = runMenu
            ? `${actionLabelForAction(action)} · ${actionLabel}`
            : (mode?.tooltip ??
              (runEvent
                ? actionButtonLabel(action, presentations, locale)
                : help
                  ? `${actionLabel}. ${help}`
                  : actionLabel));
          return (
            <OverflowAwareActionButton
              action={action}
              className="button actionButton cardActionButton"
              key={`${action.actionId}:${index}`}
              onClick={() =>
                repair ? iceRepairSelection.begin(action) : onAction(action)
              }
              disabled={disabled}
              type="button"
              label={fullLabel}
              displayLabel={actionLabel}
              {...(mode || help || runEvent || runMenu
                ? { tooltipLabel: fullLabel }
                : {})}
              aria-describedby={
                tooltip?.actionId === action.actionId ? tooltipId : undefined
              }
              onPointerEnter={(event) => {
                if (event.pointerType !== "touch")
                  showTooltip(action, event.currentTarget);
              }}
              onPointerLeave={() => setTooltip(null)}
              onFocus={(event) => showTooltip(action, event.currentTarget)}
              onBlur={() => setTooltip(null)}
              role={reservation ? "menuitemcheckbox" : "menuitem"}
              aria-checked={
                reservation
                  ? action.payload?.reserveHostedCredits === false
                  : undefined
              }
              data-testid="card-action-button"
              data-action-type={action.type}
              iconSize={14}
            />
          );
        })}
        {!runMenu && card && turnStartSettings ? (
          <TurnStartOrderPreferenceControls sourceId={card.instanceId} menu />
        ) : null}
      </div>
      {tooltip ? (
        <div
          ref={tooltipRef}
          id={tooltipId}
          popover="manual"
          role="tooltip"
          className="cardActionTooltip"
          data-card-action-surface="true"
        >
          {tooltip.text}
        </div>
      ) : null}
    </div>
  );
}

function positionCardActionMenu(
  rect: DOMRect,
  menu: HTMLElement,
  list: HTMLElement,
  viewport: VisualViewport | null,
  preferAbove: boolean,
): void {
  const viewportWidth = viewport?.width ?? document.documentElement.clientWidth;
  const leftEdge = (viewport?.offsetLeft ?? 0) + CARD_ACTION_MENU_MARGIN;
  const usableWidth = Math.max(0, viewportWidth - CARD_ACTION_MENU_MARGIN * 2);
  const width = Math.min(usableWidth, 260, Math.max(224, rect.width));
  const centeredLeft = rect.left + (rect.width - width) / 2;
  const left = Math.max(
    leftEdge,
    Math.min(centeredLeft, leftEdge + usableWidth - width),
  );
  menu.style.width = `${width}px`;
  menu.style.left = `${left}px`;
  const firstAction = list.firstElementChild as HTMLButtonElement;
  const lastVisibleAction = list.children[
    Math.min(list.children.length, CARD_ACTION_MENU_MAX_VISIBLE_ACTIONS) - 1
  ] as HTMLButtonElement;
  const visibleHeight =
    lastVisibleAction.offsetTop +
    lastVisibleAction.offsetHeight -
    firstAction.offsetTop;
  const { above, top, maxHeight } = cardActionMenuVerticalPosition(
    rect,
    viewport?.offsetTop ?? 0,
    viewport?.height ?? document.documentElement.clientHeight,
    list.scrollHeight,
    firstAction.offsetHeight,
    visibleHeight,
    preferAbove,
  );
  menu.style.maxHeight = `${maxHeight}px`;
  menu.style.top = `${top}px`;
  menu.classList.toggle("above", above);
}
