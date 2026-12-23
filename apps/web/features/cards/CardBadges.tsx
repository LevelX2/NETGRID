import { Children, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LockKeyhole } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import type { VisibleCard } from "@netgrid/shared";
import { useLocale, useTranslations } from "use-intl/react";

import {
  cardCreditCounterVisual,
  counterDisplayTooltipText,
  counterDisplayUsesCreditBadge,
  counterDisplayUsesRefreshingCreditBadge,
  safeCounterDisplayAmount,
  type AdvancementCounterDisplay,
  type IceModifierBadgeView,
} from "../../app/action-board-ui";
import { CounterHelpTooltipTrigger } from "../game-board/CounterHelpTooltip";
import { actionPresentationText } from "../../i18n/action-presentation";
import { SubroutineIcon } from "./CardTextRendering";
import {
  signedStrengthModifier,
  type DisplayVisibleCard,
} from "./card-view-model";

export function CardBadgeLayout({
  children,
  overImage,
}: {
  children: ReactNode;
  overImage: boolean;
}) {
  const frameRef = useRef<HTMLSpanElement>(null);
  const flowRef = useRef<HTMLSpanElement>(null);
  const [scale, setScale] = useState(1);
  const hasBadges = Children.toArray(children).length > 0;

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const flow = flowRef.current;
    if (!overImage || !frame || !flow) return;
    const fitBadges = () => {
      if (flow.offsetHeight > 0) {
        setScale(Math.min(1, frame.clientHeight / flow.offsetHeight));
      }
    };
    const observer = new ResizeObserver(fitBadges);
    observer.observe(frame);
    observer.observe(flow);
    fitBadges();
    return () => observer.disconnect();
  }, [hasBadges, overImage]);

  if (!hasBadges) return null;
  return (
    <span
      className="cardBadgeLayout"
      data-testid="card-badge-layout"
      ref={frameRef}
    >
      <span
        className="cardBadgeFlow"
        ref={flowRef}
        style={{ "--card-badge-scale": overImage ? scale : 1 } as CSSProperties}
      >
        {children}
      </span>
    </span>
  );
}

export function IcePositionBadge({ position }: { position: string }) {
  const t = useTranslations("Cards");
  return (
    <span
      className="cardPositionBadge"
      aria-label={t("icePosition", { position })}
    >
      {position}
    </span>
  );
}

export function SelectedSubtypeBadge({
  label,
  onHelpTooltipVisibilityChange,
}: {
  label: string;
  onHelpTooltipVisibilityChange(visible: boolean): void;
}) {
  const t = useTranslations("Cards.detail");
  const tooltip = t("selectedSubtype", { subtype: label });
  return (
    <CounterHelpTooltipTrigger
      className="iceModifierBadge subtype"
      ariaLabel={tooltip}
      data-testid="selected-subtype-badge"
      tooltip={tooltip}
      onVisibilityChange={onHelpTooltipVisibilityChange}
    >
      {label}
    </CounterHelpTooltipTrigger>
  );
}

export function AdvancementGems({
  card,
  display,
  counted = false,
}: {
  card: DisplayVisibleCard;
  display: AdvancementCounterDisplay;
  counted?: boolean;
}) {
  if (counted || display.overflowLabel) {
    return (
      <span className="advancementGems counted" aria-hidden="true">
        <span className="advancementGemCount">
          <span className="advancementGem advancementGemCountIcon" />
          <span className="advancementGemCountAmount">
            {display.amount}
          </span>
        </span>
      </span>
    );
  }

  return (
    <span className="advancementGems iconsOnly" aria-hidden="true">
      {Array.from({ length: display.visibleGemCount }, (_, index) => (
        <span
          className="advancementGem"
          key={`${card.instanceId}-development-${index}`}
          style={advancementGemStyle(
            card.instanceId,
            index,
            display.visibleGemCount,
          )}
        />
      ))}
    </span>
  );
}

export function IceModifierBadges({
  badges,
}: {
  badges: IceModifierBadgeView[];
}) {
  const [tooltipBadge, setTooltipBadge] = useState<IceModifierBadgeView | null>(
    null,
  );
  const [tooltipStyle, setTooltipStyle] = useState<CSSProperties>({});
  const [tooltipPlacement, setTooltipPlacement] = useState<"above" | "below">(
    "above",
  );

  const showBadgeTooltip = (
    element: HTMLElement,
    badge: IceModifierBadgeView,
  ) => {
    const rect = element.getBoundingClientRect();
    const width = Math.min(240, Math.max(160, window.innerWidth - 32));
    const margin = 16;
    const left = Math.max(
      margin,
      Math.min(
        rect.left + rect.width / 2 - width / 2,
        window.innerWidth - width - margin,
      ),
    );
    const estimatedHeight = 44;
    const above = rect.top > estimatedHeight + margin;
    setTooltipPlacement(above ? "above" : "below");
    setTooltipStyle(
      above
        ? { left: `${left}px`, top: `${rect.top - 8}px`, width: `${width}px` }
        : {
            left: `${left}px`,
            top: `${rect.bottom + 8}px`,
            width: `${width}px`,
          },
    );
    setTooltipBadge(badge);
  };

  return (
    <span className="iceModifierBadges" aria-hidden="true">
      {badges.map((badge) => (
        <span
          className={`iceModifierBadge${badge.tone ? ` ${badge.tone}` : ""}`}
          key={badge.key}
          data-testid={badge.testId}
          onPointerEnter={(event) =>
            showBadgeTooltip(event.currentTarget, badge)
          }
          onPointerLeave={() => setTooltipBadge(null)}
        >
          {badge.icon === "none" ? null : <SubroutineIcon />}
          <span>{badge.shortLabel}</span>
        </span>
      ))}
      {tooltipBadge && typeof document !== "undefined"
        ? createPortal(
            <span
              className={`cardTooltip iceModifierTooltip ${tooltipPlacement} visible`}
              role="tooltip"
              style={tooltipStyle}
            >
              <strong>{tooltipBadge.shortLabel}</strong>
              <span className="cardTooltipText">{tooltipBadge.tooltip}</span>
            </span>,
            document.body,
          )
        : null}
    </span>
  );
}

export function EncounterStrengthBadge({
  amount,
  onHelpTooltipVisibilityChange,
}: {
  amount: number;
  onHelpTooltipVisibilityChange(visible: boolean): void;
}) {
  const locale = useLocale();
  const values = { amount: signedStrengthModifier(amount) };
  const tooltip = actionPresentationText(
    locale,
    "tooltipEncounterStrength",
    values,
  );
  return (
    <CounterHelpTooltipTrigger
      className="strengthBoostBadge encounterStrengthBadge"
      ariaLabel={tooltip}
      data-testid="encounter-strength-badge"
      tooltip={tooltip}
      onVisibilityChange={onHelpTooltipVisibilityChange}
    >
      {actionPresentationText(locale, "badgeEncounterStrength", values)}
    </CounterHelpTooltipTrigger>
  );
}

export function StrengthModifierBadge({
  amount,
  tooltip,
  onHelpTooltipVisibilityChange,
}: {
  amount: number;
  tooltip: string;
  onHelpTooltipVisibilityChange(visible: boolean): void;
}) {
  const t = useTranslations("Cards");
  const label = t("strengthModifier", {
    value: signedStrengthModifier(amount),
  });
  return (
    <CounterHelpTooltipTrigger
      className="strengthBoostBadge"
      ariaLabel={tooltip}
      data-testid="strength-modifier-badge"
      tooltip={tooltip}
      onVisibilityChange={onHelpTooltipVisibilityChange}
    >
      {label}
    </CounterHelpTooltipTrigger>
  );
}

export function AgendaDifficultyBadge({
  value,
  tooltip,
  onHelpTooltipVisibilityChange,
}: {
  value: string;
  tooltip: string;
  onHelpTooltipVisibilityChange(visible: boolean): void;
}) {
  return (
    <CounterHelpTooltipTrigger
      className="agendaDifficultyBadge"
      ariaLabel={tooltip}
      data-testid="agenda-difficulty-badge"
      tooltip={tooltip}
      onVisibilityChange={onHelpTooltipVisibilityChange}
    >
      {value}
    </CounterHelpTooltipTrigger>
  );
}

export function IceStrengthBadge({ strength }: { strength: number }) {
  const t = useTranslations("Cards");
  return (
    <span
      className="iceStrengthBadge"
      aria-hidden="true"
      data-testid="ice-strength-badge"
    >
      {t("strength", { value: strength })}
    </span>
  );
}

export function RunStrengthBadge({ strength }: { strength: number }) {
  const t = useTranslations("Cards.badge");
  return (
    <span
      className="runStrengthBadge"
      aria-label={t("currentStrength", { value: strength })}
      data-testid="run-strength-badge"
    >
      {t("currentStrength", { value: strength })}
    </span>
  );
}

export function CounterDisplayBadge({
  display,
  effectiveSubroutineCount,
  scoreState,
  onHelpTooltipVisibilityChange,
}: {
  display: NonNullable<VisibleCard["counterDisplays"]>[number];
  effectiveSubroutineCount?: number | undefined;
  scoreState: boolean;
  onHelpTooltipVisibilityChange?(visible: boolean): void;
}) {
  const t = useTranslations("Cards.badge");
  const locale = useLocale();
  const amount = safeCounterDisplayAmount(display.amount);
  const tooltip = counterDisplayTooltipText(
    display,
    locale,
    effectiveSubroutineCount,
  );
  const ariaLabel = locale === "de" && !display.creditPool?.reserved ? display.ariaLabel : tooltip;
  if (amount <= 0) return null;
  if (display.counterType === "strain") {
    const showCount = amount > 5;
    return (
      <CounterHelpTooltipTrigger
        className="strainCounterBadge"
        ariaLabel={tooltip}
        data-testid="strain-counter-badge"
        tooltip={tooltip}
        {...(onHelpTooltipVisibilityChange
          ? { onVisibilityChange: onHelpTooltipVisibilityChange }
          : {})}
      >
        {showCount ? (
          <span className="strainCounterAmount" aria-hidden="true">{amount}</span>
        ) : null}
        <span className="strainCounterMarkers" aria-hidden="true">
          {Array.from({ length: showCount ? 1 : amount }, (_, index) => (
            <span className="strainCounterMarker" key={index} />
          ))}
        </span>
      </CounterHelpTooltipTrigger>
    );
  }
  if (display.displayKind === "stored_credits") {
    return (
      <CardCreditCounter
        amount={amount}
        ariaLabel={ariaLabel}
        className={
          scoreState
            ? "scoredAgendaCreditsBadge"
            : "storedCreditsBadge brokerStoredCreditsBadge"
        }
        testId={
          scoreState ? "scored-agenda-credits-badge" : "stored-credits-badge"
        }
      />
    );
  }
  if (display.displayKind === "recurring_credit") {
    return (
      <CardCreditCounter
        amount={amount}
        ariaLabel={ariaLabel}
        className="recurringCreditBadge"
        testId="recurring-credit-badge"
      />
    );
  }
  if (counterDisplayUsesCreditBadge(display)) {
    const hasRefreshMarker = counterDisplayUsesRefreshingCreditBadge(display);
    const credits = (
      <CardCreditCounter
        amount={amount}
        ariaLabel={ariaLabel}
        className={
          hasRefreshMarker
            ? "recurringCreditBadge restrictedCreditBadge"
            : "brokerStoredCreditsBadge restrictedCreditBadge"
        }
        testId="restricted-credit-badge"
        reserved={display.creditPool?.reserved}
      />
    );
    if (display.id !== "trace_bit_counter_pool_asset") return credits;
    return (
      <CounterHelpTooltipTrigger
        className="traceCreditHelp"
        ariaLabel={tooltip}
        tooltip={tooltip}
        {...(onHelpTooltipVisibilityChange
          ? { onVisibilityChange: onHelpTooltipVisibilityChange }
          : {})}
      >
        {credits}
      </CounterHelpTooltipTrigger>
    );
  }
  const repeatsSubroutines = display.id === "ice_mark_modifier";
  if (repeatsSubroutines || display.id === "variable_paid_etr_subroutines") {
    return (
      <CounterHelpTooltipTrigger
        className={
          repeatsSubroutines
            ? "variableSubroutineBadge iceTransmutationBadge"
            : "variableSubroutineBadge"
        }
        ariaLabel={repeatsSubroutines ? tooltip : ariaLabel}
        data-testid={
          repeatsSubroutines
            ? "ice-transmutation-badge"
            : "variable-subroutine-badge"
        }
        tooltip={tooltip}
        {...(onHelpTooltipVisibilityChange
          ? { onVisibilityChange: onHelpTooltipVisibilityChange }
          : {})}
      >
        <SubroutineIcon />
        <span>{repeatsSubroutines ? `×${amount + 1}` : amount}</span>
      </CounterHelpTooltipTrigger>
    );
  }
  const className =
    display.id === "corporate_retreat_active"
      ? "agendaActiveCounterBadge"
      : display.id === "project_venice_actions_per_turn"
        ? "projectVeniceActionCounterBadge"
        : display.id === "project_zurich_credits_per_turn"
          ? "projectZurichCreditCounterBadge"
          : display.displayKind === "shell"
            ? "shellCounterBadge"
            : display.id === "trace_tag_counter"
              ? "dataRavenCounterBadge"
              : "ablativeCounterBadge";
  const testId =
    display.id === "corporate_retreat_active"
      ? "corporate-retreat-active-badge"
      : display.id === "project_venice_actions_per_turn"
        ? "project-venice-action-badge"
        : display.id === "project_zurich_credits_per_turn"
          ? "project-zurich-credit-badge"
          : display.displayKind === "shell"
            ? "shell-counter-badge"
            : display.id === "trace_tag_counter"
              ? "data-raven-counter-badge"
              : display.id === "ablative"
                ? "ablative-counter-badge"
                : "counter-display-badge";
  return (
    <CounterHelpTooltipTrigger
      className={className}
      ariaLabel={ariaLabel}
      data-testid={testId}
      tooltip={tooltip}
      {...(onHelpTooltipVisibilityChange
        ? { onVisibilityChange: onHelpTooltipVisibilityChange }
        : {})}
    >
      {counterDisplayBadgeText(
        display,
        amount,
        t as unknown as (
          key: string,
          values?: Record<string, number>,
        ) => string,
      )}
    </CounterHelpTooltipTrigger>
  );
}

function counterDisplayBadgeText(
  display: NonNullable<VisibleCard["counterDisplays"]>[number],
  amount: number,
  translate: (key: string, values?: Record<string, number>) => string,
): string {
  if (display.id === "corporate_retreat_active") return translate("active");
  if (display.id === "project_venice_actions_per_turn")
    return translate("actionsPerTurn", { count: amount });
  if (display.id === "project_zurich_credits_per_turn")
    return translate("creditsPerTurn", { count: amount });
  if (display.displayKind === "shell") return `${amount} Shell`;
  if (display.id === "trace_tag_counter") return `${amount} Raven`;
  return `${amount} ${display.label.replace(/-Counter$/u, "").replace(/\s+Counter$/u, "")}`;
}

function CardCreditCounter({
  amount,
  ariaLabel,
  className,
  testId,
  reserved,
}: {
  amount: number;
  ariaLabel: string;
  className: string;
  testId: string;
  reserved?: true | undefined;
}) {
  const { safeAmount, showCount, iconCount, iconColumns } =
    cardCreditCounterVisual(amount);
  return (
    <span
      className={`${className} cardCreditCounterBadge ${showCount ? "counted" : "iconsOnly"}`}
      aria-label={ariaLabel}
      data-testid={testId}
      data-credit-reserved={reserved ? "true" : undefined}
    >
      {reserved ? <LockKeyhole size={10} aria-hidden="true" /> : null}
      {showCount ? (
        <span className="cardCreditCounterAmount">{safeAmount}</span>
      ) : null}
      <span
        className="cardCreditCounterIcons"
        style={{ "--card-credit-columns": iconColumns } as CSSProperties}
        aria-hidden="true"
      >
        {Array.from({ length: iconCount }, (_, index) => (
          <span
            className="cardCreditCounterIcon"
            key={`card-credit-counter-icon-${index}`}
          />
        ))}
      </span>
    </span>
  );
}

const ADVANCEMENT_GEM_ANCHORS = [
  { x: 24, y: 19 },
  { x: 63, y: 16 },
  { x: 78, y: 34 },
  { x: 38, y: 36 },
  { x: 18, y: 52 },
  { x: 59, y: 50 },
  { x: 32, y: 69 },
  { x: 74, y: 65 },
  { x: 49, y: 79 },
];

function advancementGemStyle(
  instanceId: string,
  index: number,
  count: number,
): CSSProperties {
  const orderSeed = hashString(`${instanceId}:advancement-order`);
  const anchor = advancementGemAnchor(orderSeed, index, count);
  const seed = hashString(`${instanceId}:advancement:${index}`);
  const xJitter = (seed % 9) - 4;
  const yJitter = (Math.floor(seed / 11) % 9) - 4;
  const x = Math.max(12, Math.min(82, anchor.x + xJitter));
  const y = Math.max(12, Math.min(82, anchor.y + yJitter));
  const rotation = (Math.floor(seed / 17) % 42) - 21;
  const scale = 0.9 + (Math.floor(seed / 31) % 16) / 100;
  return {
    left: `${x}%`,
    top: `${y}%`,
    transform: `rotate(${rotation}deg) scale(${scale})`,
  };
}

function advancementGemAnchor(
  orderSeed: number,
  index: number,
  count: number,
): { x: number; y: number } {
  const anchors = [...ADVANCEMENT_GEM_ANCHORS];
  const fallback = ADVANCEMENT_GEM_ANCHORS[0] ?? { x: 49, y: 50 };
  anchors.sort(
    (a, b) =>
      hashString(`${orderSeed}:${a.x}:${a.y}`) -
      hashString(`${orderSeed}:${b.x}:${b.y}`),
  );
  if (count <= 3) return anchors[(index * 3) % anchors.length] ?? fallback;
  if (count <= 6) return anchors[(index * 2) % anchors.length] ?? fallback;
  return anchors[index % anchors.length] ?? fallback;
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
