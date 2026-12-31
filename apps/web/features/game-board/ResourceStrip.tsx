"use client";

import {
  Award,
  LockKeyhole,
  PanelTopClose,
  PanelTopOpen,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CSSProperties, ReactNode } from "react";
import type { Side } from "@netgrid/shared";
import { useTranslations } from "use-intl/react";
import { actionSlotDisplay } from "../../app/action-board-ui";

const AgendaIcon = Award;

export function ActionSlotMeter({
  side,
  currentClicks,
  displayCapacity,
  active,
  compact = false,
  slotsOnly = false,
}: {
  side: Side;
  currentClicks: number;
  displayCapacity: number;
  active: boolean;
  compact?: boolean;
  slotsOnly?: boolean;
}) {
  const t = useTranslations("Board.resources");
  const display = actionSlotDisplay(
    side,
    currentClicks,
    displayCapacity,
    active,
  );
  const label = t("actionCount", { count: display.available });
  const ariaLabel = t(active ? "slotsAvailable" : "slotsCurrent", { label });
  if (slotsOnly) {
    return (
      <div
        className={`actionSlotsInline ${compact ? "compact" : ""}`}
        aria-label={ariaLabel}
        data-testid="action-slots"
      >
        <span className="srOnly">{label}</span>
        <div className="actionSlots" aria-hidden="true">
          {display.slots.map((slot) => (
            <span
              className={`actionSlot ${slot.state} ${slot.bonus ? "bonus" : ""}`}
              key={slot.index}
            />
          ))}
        </div>
      </div>
    );
  }
  return (
    <div
      className={`actionResource ${active ? "active" : "inactive"} ${compact ? "compact" : ""}`}
      aria-label={ariaLabel}
      data-testid="action-slots"
    >
      <div className="resourceStatTop">
        <strong>{display.available}</strong>
        <span className="statLabel">{t("actions")}</span>
      </div>
      <div className="actionSlots" aria-hidden="true">
        {display.slots.map((slot) => (
          <span
            className={`actionSlot ${slot.state} ${slot.bonus ? "bonus" : ""}`}
            key={slot.index}
          />
        ))}
      </div>
    </div>
  );
}

export function CreditBadge({ credits }: { credits: number }) {
  const t = useTranslations("Board.resources");
  return (
    <Stat
      resource="credits"
      value={credits}
      icon={
        <span
          className="cardCreditCounterIcon balanceCreditIcon"
          aria-hidden="true"
        />
      }
      helpText={t("creditsHelp")}
      testId="credit-badge"
    />
  );
}

export function Stat({
  resource,
  label,
  value,
  children,
  unit,
  icon,
  helpText,
  testId,
}: {
  resource?: "credits" | "agenda" | "tags";
  label?: string;
  value: number | string;
  children?: ReactNode;
  unit?: string;
  icon?: ReactNode;
  helpText?: string;
  testId?: string;
}) {
  const [helpPinned, setHelpPinned] = useState(false);
  const [helpVisible, setHelpVisible] = useState(false);
  const [tooltipStyle, setTooltipStyle] = useState<CSSProperties>({});
  const statRef = useRef<HTMLDivElement | null>(null);
  const showHelp = Boolean(helpText && (helpPinned || helpVisible));
  const updateTooltipPosition = () => {
    const rect = statRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(260, window.innerWidth - 28);
    const left = Math.min(
      Math.max(14, rect.right - width),
      window.innerWidth - width - 14,
    );
    const belowTop = rect.bottom + 8;
    const top =
      belowTop + 96 < window.innerHeight
        ? belowTop
        : Math.max(14, rect.top - 108);
    setTooltipStyle({ left, top, width });
  };
  useEffect(() => {
    if (!showHelp) return;
    updateTooltipPosition();
    window.addEventListener("resize", updateTooltipPosition);
    window.addEventListener("scroll", updateTooltipPosition, true);
    return () => {
      window.removeEventListener("resize", updateTooltipPosition);
      window.removeEventListener("scroll", updateTooltipPosition, true);
    };
  }, [showHelp]);
  return (
    <div
      ref={statRef}
      data-resource={resource}
      data-tagged={resource === "tags" ? value !== 0 : undefined}
      className={`stat ${helpText ? "hasStatHelp" : ""} ${helpPinned ? "helpPinned" : ""}`}
      tabIndex={helpText ? 0 : undefined}
      aria-label={
        helpText
          ? `${label ? `${label}: ` : ""}${value}${unit ? ` ${unit}` : ""}. ${helpText}`
          : undefined
      }
      data-testid={testId}
      onMouseEnter={() => {
        if (!helpText) return;
        updateTooltipPosition();
        setHelpVisible(true);
      }}
      onMouseLeave={() => {
        if (!helpPinned) setHelpVisible(false);
      }}
      onFocus={() => {
        if (!helpText) return;
        updateTooltipPosition();
        setHelpVisible(true);
      }}
      onDoubleClick={(event) => {
        if (!helpText) return;
        event.preventDefault();
        updateTooltipPosition();
        setHelpPinned((current) => !current);
      }}
      onBlur={() => {
        setHelpPinned(false);
        setHelpVisible(false);
      }}
    >
      <strong>
        {icon ? <span className="statIcon">{icon}</span> : null}
        <span className="statValue">{children ?? value}</span>
        {unit ? <span className="statUnit">{unit}</span> : null}
      </strong>
      {label ? <span className="statLabel">{label}</span> : null}
      {helpText && showHelp
        ? createPortal(
            <span
              className="statHelpTooltip statHelpTooltipFloating"
              style={tooltipStyle}
            >
              {helpText}
            </span>,
            document.body,
          )
        : null}
    </div>
  );
}

export function ScoreAreaStat({
  points,
  target,
  winBlocked = false,
  open,
  highlighted,
  interactive,
  onToggle,
}: {
  points: number | undefined;
  target: number;
  winBlocked?: boolean;
  open: boolean;
  highlighted: boolean;
  interactive: boolean;
  onToggle(): void;
}) {
  const t = useTranslations("Board.resources");
  const toggleLabel = open ? t("hideAgendas") : t("showAgendas");
  const agendaHelpText = winBlocked
    ? t("runnerAgendaWinBlocked")
    : t("agendaHelp");
  const value = points === undefined ? undefined : `${points} / ${target}`;
  const progress =
    points !== undefined ? (
      <span className="agendaProgress" aria-hidden="true">
        {winBlocked ? <LockKeyhole size={13} /> : null}
        {points}
        <span className="agendaBoxes">
          {Array.from({ length: target }, (_, index) => (
            <span key={index} data-filled={index < points} />
          ))}
        </span>
      </span>
    ) : null;
  const combined = interactive && progress !== null;
  return (
    <>
      {value !== undefined && !combined ? (
        <Stat
          resource="agenda"
          value={value}
          icon={
            winBlocked ? <LockKeyhole size={14} /> : <AgendaIcon size={14} />
          }
          helpText={agendaHelpText}
          testId="agenda-points-stat"
        >
          {progress}
        </Stat>
      ) : null}
      {interactive ? (
        <ScoreAreaToggleButton
          progress={progress}
          open={open}
          highlighted={highlighted}
          label={`${combined ? value + " · " : ""}${toggleLabel}. ${agendaHelpText}`}
          helpText={agendaHelpText}
          onToggle={onToggle}
        />
      ) : null}
    </>
  );
}

function ScoreAreaToggleButton({
  progress,
  open,
  highlighted,
  label,
  helpText,
  onToggle,
}: {
  progress: ReactNode;
  open: boolean;
  highlighted: boolean;
  label: string;
  helpText: string;
  onToggle(): void;
}) {
  const [helpPinned, setHelpPinned] = useState(false);
  const [helpVisible, setHelpVisible] = useState(false);
  const [tooltipStyle, setTooltipStyle] = useState<CSSProperties>({});
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const showHelp = helpPinned || helpVisible;
  const updateTooltipPosition = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(260, window.innerWidth - 28);
    const left = Math.min(
      Math.max(14, rect.right - width),
      window.innerWidth - width - 14,
    );
    const belowTop = rect.bottom + 8;
    const top =
      belowTop + 96 < window.innerHeight
        ? belowTop
        : Math.max(14, rect.top - 108);
    setTooltipStyle({ left, top, width });
  };
  useEffect(() => {
    if (!showHelp) return;
    updateTooltipPosition();
    window.addEventListener("resize", updateTooltipPosition);
    window.addEventListener("scroll", updateTooltipPosition, true);
    return () => {
      window.removeEventListener("resize", updateTooltipPosition);
      window.removeEventListener("scroll", updateTooltipPosition, true);
    };
  }, [showHelp]);
  return (
    <button
      ref={buttonRef}
      data-resource="agenda"
      className={`stat scoreAreaStatCell scoreAreaStatButton hasStatHelp ${open ? "is-open" : ""} ${highlighted ? "cueHighlightSoft" : ""}`}
      type="button"
      onClick={onToggle}
      onMouseEnter={() => {
        updateTooltipPosition();
        setHelpVisible(true);
      }}
      onMouseLeave={() => {
        if (!helpPinned) setHelpVisible(false);
      }}
      onFocus={() => {
        updateTooltipPosition();
        setHelpVisible(true);
      }}
      onBlur={() => {
        setHelpPinned(false);
        setHelpVisible(false);
      }}
      onDoubleClick={(event) => {
        event.preventDefault();
        updateTooltipPosition();
        setHelpPinned((current) => !current);
      }}
      aria-expanded={open}
      aria-label={label}
    >
      <strong className="scoreAreaToggleGlyphs">
        <span className="statIcon">
          <AgendaIcon size={14} />
        </span>
        {progress && <span data-testid="agenda-points-stat">{progress}</span>}
        <span className="scoreAreaOpenButtonIcon" aria-hidden="true">
          {open ? <PanelTopClose size={12} /> : <PanelTopOpen size={12} />}
        </span>
      </strong>
      {showHelp
        ? createPortal(
            <span
              className="statHelpTooltip statHelpTooltipFloating"
              style={tooltipStyle}
            >
              {helpText}
            </span>,
            document.body,
          )
        : null}
    </button>
  );
}
