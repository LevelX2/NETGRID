"use client";

import {
  Award,
  ChevronRight,
  PanelTopClose,
  PanelTopOpen,
  Pause,
  Play,
  Route,
  Square,
  SquareCheck,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import {
  CARD_ACTION_MENU_MARGIN,
  cardActionTooltipPosition,
} from "../../app/card-action-menu-ui";
import { createPortal } from "react-dom";
import type { ButtonHTMLAttributes, CSSProperties } from "react";
import type { LegalAction } from "../../lib/presented-player-view";
import { useLocale, useTranslations } from "use-intl/react";
import { CreditAmount, CreditText } from "../credits/CreditAmount";
import type { ActionPanelMode } from "../settings/settings-model";
import { useWindowHoldControls } from "../settings/WindowHoldControls";
import {
  actionConsumesClick,
  actionCostChips,
  serverDisplayLabel,
  serverTargetIdForAction,
  type ActionButtonTone,
  type CostChipView,
} from "../../app/action-board-ui";
import {
  ZoneIdentityIcon,
  serverZoneIdentityIconKind,
} from "../game-board/ZoneFrame";

export function PlayerWindowControls({
  phoneBoard,
  mode,
  onMode,
}: {
  phoneBoard: boolean;
  mode: ActionPanelMode;
  onMode(mode: ActionPanelMode): void;
}) {
  if (phoneBoard) return null;
  return (
    <span className="playerWindowControls">
      <ActionPanelModeToggle
        floating={mode === "floating"}
        onToggle={() => onMode(mode === "floating" ? "docked" : "floating")}
      />
    </span>
  );
}

function ActionPanelModeToggle({
  floating,
  onToggle,
}: {
  floating: boolean;
  onToggle(): void;
}) {
  const t = useTranslations("Actions.controls");
  const label = t(floating ? "dock" : "float");
  const Icon = floating ? PanelTopClose : PanelTopOpen;
  const tooltipId = useId();
  const [tooltipStyle, setTooltipStyle] = useState<CSSProperties | null>(null);
  const showTooltip = (element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    const margin = 10;
    const width = Math.min(320, window.innerWidth - margin * 2);
    const left = Math.min(
      Math.max(margin, rect.right - width),
      window.innerWidth - width - margin,
    );
    const belowTop = rect.bottom + 8;
    const top =
      belowTop + 92 < window.innerHeight
        ? belowTop
        : Math.max(margin, rect.top - 100);
    setTooltipStyle({ left, top, width });
  };
  const tooltip =
    tooltipStyle && typeof document !== "undefined"
      ? createPortal(
          <span
            className="actionControlHelpTooltip"
            id={tooltipId}
            role="tooltip"
            style={tooltipStyle}
          >
            <strong>{label}</strong>
            <br />
            {t(floating ? "dockHelp" : "floatHelp")}
          </span>,
          document.body,
        )
      : null;
  return (
    <>
      <button
        className="actionPanelModeToggle"
        type="button"
        onClick={onToggle}
        aria-label={label}
        onKeyDown={(event) => {
          if (event.key === "Escape") setTooltipStyle(null);
        }}
        aria-describedby={tooltipStyle ? tooltipId : undefined}
        onPointerEnter={(event) => showTooltip(event.currentTarget)}
        onPointerLeave={() => setTooltipStyle(null)}
        onFocus={(event) => showTooltip(event.currentTarget)}
        onBlur={() => setTooltipStyle(null)}
      >
        <Icon size={16} aria-hidden="true" />
      </button>
      {tooltip}
    </>
  );
}

export function PriorityWindowHoldToggle() {
  const controls = useWindowHoldControls();
  return controls ? <WindowHoldButton {...controls} /> : null;
}

function WindowHoldButton({
  mode,
  pending,
  setMode,
}: NonNullable<ReturnType<typeof useWindowHoldControls>>) {
  const t = useTranslations("Actions.controls");
  const [tooltipStyle, setTooltipStyle] = useState<CSSProperties | null>(null);
  const tooltipId = useId();
  const tooltipRef = useRef<HTMLSpanElement | null>(null);
  const anchorRef = useRef<HTMLElement | null>(null);
  const tooltipText = t(`windowHoldHelp.${mode}`);
  const label = t("windowHoldCurrent", { mode: t(`windowHoldMode.${mode}`) });
  const tooltipOpen = tooltipStyle !== null;
  useLayoutEffect(() => {
    if (!tooltipOpen || !tooltipRef.current || !anchorRef.current) return;
    const point = cardActionTooltipPosition(
      anchorRef.current.getBoundingClientRect(),
      tooltipRef.current.getBoundingClientRect(),
      { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight },
    );
    setTooltipStyle((style) =>
      style ? { ...style, left: point.left, top: point.top } : null,
    );
  }, [tooltipOpen, tooltipText]);
  const showTooltip = (element: HTMLElement) => {
    anchorRef.current = element;
    const rect = element.getBoundingClientRect();
    const margin = 10;
    const width = Math.min(320, window.innerWidth - margin * 2);
    const left = Math.min(
      Math.max(margin, rect.right - width),
      window.innerWidth - width - margin,
    );
    const belowTop = rect.bottom + 8;
    const top =
      belowTop + 240 < window.innerHeight
        ? belowTop
        : Math.max(margin, rect.top - 248);
    setTooltipStyle({
      left,
      top,
      width,
      maxHeight: window.innerHeight - margin * 2,
      overflowY: "auto",
    });
  };
  const tooltip =
    tooltipStyle && typeof document !== "undefined"
      ? createPortal(
          <span
            className="priorityHoldTooltip"
            ref={tooltipRef}
            id={tooltipId}
            role="tooltip"
            style={tooltipStyle}
          >
            {tooltipText}
          </span>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        className={`priorityHoldToggle ${mode !== "off" ? "active" : ""}`}
        type="button"
        aria-label={label}
        aria-pressed={mode !== "off"}
        aria-disabled={pending === true}
        aria-describedby={tooltipStyle ? tooltipId : undefined}
        data-window-hold-mode={mode}
        onPointerDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === "Escape") setTooltipStyle(null);
        }}
        onClick={() => {
          if (pending) return;
          setMode(
            mode === "off"
              ? "normal"
              : mode === "normal"
                ? "reinforced"
                : "off",
          );
        }}
        onPointerEnter={(event) => showTooltip(event.currentTarget)}
        onPointerLeave={() => setTooltipStyle(null)}
        onFocus={(event) => showTooltip(event.currentTarget)}
        onBlur={() => setTooltipStyle(null)}
      >
        {mode === "off" ? (
          <Pause size={15} aria-hidden="true" />
        ) : (
          <span aria-hidden="true">{mode === "reinforced" ? "Ⅱ" : "Ⅰ"}</span>
        )}
      </button>
      {tooltip}
    </>
  );
}

function presentedCostChips(
  actionChips: CostChipView[],
  displayCostChips: CostChipView[] | undefined,
): CostChipView[] {
  return displayCostChips
    ? [
        ...displayCostChips,
        ...actionChips.filter(
          (chip) =>
            (chip.kind === "maintenance" || chip.kind === "agenda") &&
            !displayCostChips.some((display) => display.kind === chip.kind),
        ),
      ]
    : actionChips;
}

export function CostChips({
  action,
  displayCostChips,
}: {
  action: Parameters<typeof actionCostChips>[0];
  displayCostChips?: CostChipView[] | undefined;
}) {
  const t = useTranslations("Actions.controls");
  const locale = useLocale();
  const chips = presentedCostChips(
    actionCostChips(action, locale),
    displayCostChips,
  );
  if (chips.length === 0) return null;
  return (
    <span
      className="costChips"
      aria-label={t("cost", {
        cost: chips.map((chip) => chip.label).join(" + "),
      })}
      data-testid="cost-chips"
    >
      {chips.map((chip) => (
        <span
          className={`costChip ${chip.kind}`}
          key={`${chip.kind}-${chip.amount}`}
          aria-label={chip.kind === "maintenance" ? chip.label : undefined}
        >
          {chip.kind === "action" ? (
            Array.from({ length: chip.amount }, (_, index) => (
              <span
                className="costActionIcon"
                aria-hidden="true"
                key={`action-${index}`}
              />
            ))
          ) : chip.kind === "maintenance" ? (
            <>
              <Wrench size={14} aria-hidden="true" />
              {chip.amount > 1 ? chip.amount : null}
            </>
          ) : chip.kind === "agenda" ? (
            chip.label
          ) : (
            <CreditAmount
              className="costCreditIcon"
              amount={chip.amount}
              label={chip.label}
            />
          )}
        </span>
      ))}
    </span>
  );
}

export function ActionTooltip({
  anchor,
  id,
  text,
  cardMenu = false,
}: {
  anchor: HTMLButtonElement;
  id: string;
  text: string;
  cardMenu?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = ref.current!;
    const viewport = window.visualViewport;
    const position = () => {
      const bounds = {
        left: viewport?.offsetLeft ?? 0,
        top: viewport?.offsetTop ?? 0,
        width: viewport?.width ?? document.documentElement.clientWidth,
        height: viewport?.height ?? document.documentElement.clientHeight,
      };
      const margins = CARD_ACTION_MENU_MARGIN * 2;
      element.style.width = `${Math.min(cardMenu ? 360 : 430, bounds.width - margins)}px`;
      element.style.maxHeight = `${bounds.height - margins}px`;
      const point = cardActionTooltipPosition(
        anchor.getBoundingClientRect(),
        element.getBoundingClientRect(),
        bounds,
      );
      element.style.left = `${point.left}px`;
      element.style.top = `${point.top}px`;
    };
    element.showPopover();
    position();
    window.addEventListener("resize", position);
    viewport?.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    return () => {
      element.hidePopover();
      window.removeEventListener("resize", position);
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
    };
  }, [anchor, text, cardMenu]);
  return (
    <div
      ref={ref}
      id={id}
      popover="manual"
      role="tooltip"
      className="cardActionTooltip"
      data-card-action-surface={cardMenu || undefined}
    >
      {text}
    </div>
  );
}

type OverflowAwareActionButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "aria-label" | "children"
> & {
  action: LegalAction;
  label: string;
  displayLabel?: string;
  tooltipLabel?: string;
  displayCostChips?: CostChipView[] | undefined;
  iconSize?: number;
  agendaIcon?: boolean;
  tone?: ActionButtonTone;
  serverTargetId?: string | null;
};

const warningActionButtonStyle: CSSProperties = {
  background: "color-mix(in srgb, #f6b947 22%, var(--panel) 78%)",
  borderColor: "color-mix(in srgb, #f6b947 74%, var(--line) 26%)",
  color: "color-mix(in srgb, #f6b947 42%, var(--text) 58%)",
};

const dangerActionButtonStyle: CSSProperties = {
  background: "var(--danger-button-bg)",
  borderColor: "var(--danger-button-border)",
  color: "var(--danger)",
};

export function OverflowAwareActionButton({
  action,
  label,
  displayLabel = label,
  tooltipLabel,
  displayCostChips,
  iconSize,
  agendaIcon,
  tone = "default",
  serverTargetId,
  className,
  style,
  type = "button",
  ...buttonProps
}: OverflowAwareActionButtonProps) {
  const t = useTranslations("Actions.controls");
  const locale = useLocale();
  const chips = presentedCostChips(
    actionCostChips(action, locale),
    displayCostChips,
  );
  const overloadCost = chips.find((chip) => chip.kind === "maintenance");
  const costDescription = chips.length
    ? t("cost", { cost: chips.map((chip) => chip.label).join(" + ") })
    : undefined;
  const overloadDescription = overloadCost
    ? t("cost", { cost: overloadCost.label })
    : undefined;
  const actionTooltip = overloadDescription
    ? `${tooltipLabel ?? label}. ${overloadDescription}`
    : tooltipLabel;
  const labelRef = useRef<HTMLSpanElement | null>(null);
  const [tooltipEnabled, setTooltipEnabled] = useState(false);
  const tooltipText = actionTooltip ?? (tooltipEnabled ? label : undefined);
  const tooltipId = useId();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!anchor) return;
    const close = () => setAnchor(null);
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("scroll", close, true);
    window.addEventListener("keydown", dismiss);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("keydown", dismiss);
    };
  }, [anchor]);
  const targetServerId = serverTargetId ?? serverTargetIdForAction(action);
  const tonedClassName =
    [
      className,
      tone === "danger" ? "dangerButton" : null,
      targetServerId ? "hasServerTarget" : null,
    ]
      .filter(Boolean)
      .join(" ") || undefined;
  const tonedStyle =
    tone === "danger"
      ? { ...dangerActionButtonStyle, ...style }
      : tone === "warning"
        ? { ...warningActionButtonStyle, ...style }
        : style;

  useEffect(() => {
    const labelElement = labelRef.current;
    if (!labelElement) {
      setTooltipEnabled(false);
      return;
    }

    const updateTooltipAvailability = () => {
      const clipped =
        labelElement.scrollWidth > labelElement.clientWidth + 1 ||
        labelElement.scrollHeight > labelElement.clientHeight + 1;
      setTooltipEnabled((current) => (current === clipped ? current : clipped));
    };

    updateTooltipAvailability();
    const frame = window.requestAnimationFrame(updateTooltipAvailability);
    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateTooltipAvailability)
        : null;
    resizeObserver?.observe(labelElement);
    window.addEventListener("resize", updateTooltipAvailability);
    return () => {
      window.cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      window.removeEventListener("resize", updateTooltipAvailability);
    };
  }, [displayLabel, label]);

  return (
    <>
      <button
        onPointerEnter={(event) => {
          if (tooltipText && event.pointerType !== "touch")
            setAnchor(event.currentTarget);
        }}
        onPointerLeave={() => setAnchor(null)}
        onFocus={(event) => {
          if (tooltipText && event.currentTarget.matches(":focus-visible"))
            setAnchor(event.currentTarget);
        }}
        onBlur={() => setAnchor(null)}
        aria-describedby={anchor && tooltipText ? tooltipId : undefined}
        {...buttonProps}
        type={type}
        className={tonedClassName}
        style={tonedStyle}
        aria-label={label}
        aria-description={costDescription}
        data-tooltip={tooltipText}
        data-action-tone={tone === "default" ? undefined : tone}
      >
        {buttonProps["aria-haspopup"] === "menu" ? (
          <ChevronRight size={iconSize ?? 15} aria-hidden="true" />
        ) : agendaIcon ? (
          <Award size={iconSize ?? 15} aria-hidden="true" />
        ) : (
          <ActionLeadIcon
            action={action}
            {...(iconSize !== undefined ? { size: iconSize } : {})}
          />
        )}
        {targetServerId ? (
          <ZoneIdentityIcon
            side="corp"
            kind={serverZoneIdentityIconKind(targetServerId)}
            label={
              targetServerId === "new_remote"
                ? t("newRemote")
                : serverDisplayLabel(targetServerId)
            }
            className="actionTargetServerIcon"
          />
        ) : null}
        <span className="actionButtonLabel" ref={labelRef}>
          <CreditText text={displayLabel} />
        </span>
        <CostChips action={action} displayCostChips={displayCostChips} />
      </button>
      {anchor &&
        tooltipText &&
        createPortal(
          <ActionTooltip id={tooltipId} anchor={anchor} text={tooltipText} />,
          document.body,
        )}
    </>
  );
}

export function ActionLeadIcon({
  action,
  size = 15,
}: {
  action: LegalAction;
  size?: number;
}) {
  if (action.type === "set_hosted_credit_reservation") {
    const Icon =
      action.payload?.reserveHostedCredits === false ? SquareCheck : Square;
    return <Icon size={size} aria-hidden="true" />;
  }
  if (action.type === "jack_out") return <X size={size} aria-hidden="true" />;
  if (action.type === "continue_run")
    return <Route size={size} aria-hidden="true" />;
  return actionConsumesClick(action) ? (
    <Play size={size} aria-hidden="true" />
  ) : (
    <Zap size={size} aria-hidden="true" />
  );
}
