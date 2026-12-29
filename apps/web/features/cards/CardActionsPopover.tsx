import {
  useId,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import {
  CARD_ACTION_MENU_MARGIN,
  CARD_ACTION_MENU_MAX_VISIBLE_ACTIONS,
  cardActionMenuVerticalPosition,
} from "../../app/card-action-menu-ui";
import {
  actionButtonLabel,
  cardActionModePresentation,
  hasInstallPayment,
  orderedCardContextActions,
  type CardMenuLabel,
} from "../../app/action-board-ui";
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

import {
  ActionTooltip,
  OverflowAwareActionButton,
} from "../actions/ActionControls";
import { IceCounterRepairSelectionContext } from "../actions/IceCounterRepairSelection";
import {
  iceCounterRepairGroupKey,
  iceCounterRepairMenuActions,
} from "../actions/ice-counter-repair-selection";

import { AmountActions } from "../actions/AmountActions";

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
  actionLabelForAction(action: LegalAction, part?: CardMenuLabel): string;
  onAction(action: LegalAction): void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [above, setAbove] = useState(preferAbove);
  const tooltipId = useId();
  const listId = useId();
  const [activeMenuKey, setActiveMenuKey] = useState<string | null>(null);
  const navigationFocus = useRef<string | null>(null);
  const [tooltip, setTooltip] = useState<{
    actionId: LegalAction["actionId"];
    anchor: HTMLButtonElement;
    text: string;
  } | null>(null);
  const locale = useLocale();
  const turnStartSettings = useCardTurnStartOrderSettings(card);
  const iceRepairSelection = useContext(IceCounterRepairSelectionContext);
  const availableActions = orderedCardContextActions(
    actions,
    above ? "above" : "below",
  );
  const canScore = availableActions.some(
    (action) => action.type === "score_agenda",
  );
  const menuActions = iceRepairSelection
    ? iceCounterRepairMenuActions(availableActions)
    : availableActions;
  const entries = cardActionMenuEntries(menuActions);
  const active = entries.find(
    (entry) => "key" in entry && entry.key === activeMenuKey,
  );
  const submenu = active && "key" in active ? active : undefined;
  const runMenu = submenu?.kind === "run";
  const installMenu = submenu?.kind === "install";
  const iceMenu = submenu?.kind === "icePosition";
  const heading = submenu
    ? actionLabelForAction(
        submenu.actions[0]!,
        iceMenu ? "iceHeading" : installMenu ? "heading" : "full",
      )
    : undefined;
  const displayedEntries = submenu
    ? submenu.actions.map((action) => ({ kind: "action" as const, action }))
    : entries;
  const presentations = useCardDisplayPresentations();
  const navigate = (key: string | null) => {
    setTooltip(null);
    navigationFocus.current = key ?? submenu!.key;
    setActiveMenuKey(key);
  };
  useLayoutEffect(() => {
    const key = navigationFocus.current;
    if (!key) return;
    navigationFocus.current = null;
    menuRef.current!.scrollTop = 0;
    const button = submenu
      ? listRef.current?.querySelector<HTMLButtonElement>(
          '[data-testid="card-action-button"]',
        )
      : [
          ...(listRef.current?.querySelectorAll<HTMLButtonElement>(
            "[data-menu-key]",
          ) ?? []),
        ].find((button) => button.dataset.menuKey === key);
    button?.focus();
  }, [submenu?.key]);
  const showTooltip = (action: LegalAction, anchor: HTMLButtonElement) => {
    const text = anchor.dataset.tooltip;
    if (text) setTooltip({ actionId: action.actionId, anchor, text });
  };
  useLayoutEffect(() => {
    const menu = menuRef.current;
    const list = listRef.current;
    const anchor = anchorRef.current;
    if (!menu || !list || !anchor) return;
    const viewport = window.visualViewport;
    let rect = anchor.getBoundingClientRect();
    const update = () => {
      setTooltip(null);
      setAbove(positionCardActionMenu(rect, menu, list, viewport, preferAbove));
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
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (canScore && menu) menu.scrollTop = above ? menu.scrollHeight : 0;
  }, [above, canScore]);

  return (
    <div
      ref={menuRef}
      popover="manual"
      className="cardActionsPopover"
      role="menu"
      aria-label={
        installMenu || iceMenu
          ? heading
          : actionPresentationText(
              locale,
              runMenu ? "cardRunTargets" : "cardActionsMenu",
            )
      }
      data-card-action-surface="true"
      onScroll={() => setTooltip(null)}
      onKeyDown={(event) => {
        if (submenu && (event.key === "Escape" || event.key === "ArrowLeft")) {
          event.preventDefault();
          event.stopPropagation();
          navigate(null);
        }
      }}
    >
      <div className="cardActionList" ref={listRef} id={listId}>
        {submenu ? (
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
              data-testid={
                installMenu || iceMenu
                  ? "card-action-install-heading"
                  : "card-action-run-effect"
              }
            >
              <CreditText text={heading!} />
            </p>
          </div>
        ) : null}
        {displayedEntries.map((entry) => {
          if (entry.kind === "amount")
            return (
              <AmountActions
                key={entry.options[0]!.action.actionId}
                group={entry}
                surface="menu"
                card={card}
                labelFor={actionLabelForAction}
                onAction={onAction}
                disabled={disabled}
              />
            );
          if (entry.kind !== "action") {
            const branchProps = {
              type: "button",
              role: "menuitem",
              disabled,
              "aria-haspopup": "menu",
              "aria-expanded": false,
              "aria-controls": listId,
              "data-menu-key": entry.key,
              onClick: () => navigate(entry.key),
              onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
                if (event.key === "ArrowRight") {
                  event.preventDefault();
                  navigate(entry.key);
                }
              },
            } as const;
            if (entry.kind === "icePosition")
              return (
                <OverflowAwareActionButton
                  key={entry.key}
                  {...branchProps}
                  action={entry.actions[0]!}
                  label={actionLabelForAction(entry.actions[0]!, "iceFort")}
                  className="button actionButton cardActionButton"
                  data-testid="card-action-ice-position-menu"
                  iconSize={14}
                />
              );
            return (
              <button
                {...branchProps}
                className="button actionButton cardActionButton cardActionMenuBranch"
                key={entry.key}
                data-testid={
                  entry.kind === "install"
                    ? "card-action-install-menu"
                    : "card-action-run-menu"
                }
                data-install-payment={entry.kind === "install" || undefined}
              >
                <span className="actionButtonLabel">
                  {entry.kind === "install"
                    ? actionLabelForAction(entry.actions[0]!, "mode")
                    : actionPresentationText(locale, "cardRunMenu")}
                </span>
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            );
          }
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
          const payment = hasInstallPayment(action);
          const sparePart =
            action.payload?.cardImplementationEffectKind ===
              "prepare_next_turn_reserve_trade" ||
            action.payload?.cardImplementationEffectKind ===
              "reserve_heap_card_for_memory";
          const actionLabel = iceMenu
            ? actionLabelForAction(action, "icePosition")
            : sparePart
              ? actionLabelForAction(action, "sparePart")
              : installMenu
                ? actionLabelForAction(action, "payment")
                : runMenu
                  ? cardRunTargetLabel(action, locale)
                  : repair
                    ? actionPresentationText(locale, "actionRepairIce")
                    : reservation
                      ? actionPresentationText(
                          locale,
                          "actionReserveHostedCredits",
                        )
                      : (mode?.label ?? actionLabelForAction(action));
          const help = reservation
            ? actionPresentationText(
                locale,
                "actionHostedCreditsReservationHelp",
              )
            : localizedCardCapabilityActionHelp(action, locale);
          const fullLabel =
            installMenu || iceMenu || sparePart
              ? actionLabelForAction(action)
              : runMenu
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
              key={action.actionId}
              onClick={() =>
                repair ? iceRepairSelection.begin(action) : onAction(action)
              }
              disabled={disabled}
              type="button"
              label={fullLabel}
              displayLabel={actionLabel}
              data-install-payment={payment || undefined}
              data-spare-part={sparePart || undefined}
              {...(mode ||
              help ||
              runEvent ||
              runMenu ||
              iceMenu ||
              payment ||
              sparePart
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
        {!submenu && card && turnStartSettings ? (
          <TurnStartOrderPreferenceControls sourceId={card.instanceId} menu />
        ) : null}
      </div>
      {tooltip ? (
        <ActionTooltip
          id={tooltipId}
          anchor={tooltip.anchor}
          text={tooltip.text}
          cardMenu
        />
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
): boolean {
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
  // WebKit can retain tall grid rows from an initial narrow opening layout.
  // Give the popover its final width before exposing or measuring its content.
  if (!menu.matches(":popover-open")) menu.showPopover();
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
  return above;
}
