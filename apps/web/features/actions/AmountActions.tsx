import type { VisibleCard } from "@netgrid/shared";
import { useLocale } from "use-intl/react";
import {
  actionCostChips,
  boardCardActionLabel,
  type CardMenuLabel,
} from "../../app/action-board-ui";
import type { AmountGroup } from "../../app/action-board/amount-actions";
import { visibleActionCards } from "../../app/action-board/references";
import { publicCardTitle } from "../../app/public-card-presentation";
import {
  actionPresentationNoun,
  actionPresentationText,
} from "../../i18n/action-presentation";
import type { AppLocale } from "../../i18n/locale";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import { useCardDisplayPresentations } from "../cards/card-display-settings";
import { CreditText } from "../credits/CreditAmount";
import { CostChips, OverflowAwareActionButton } from "./ActionControls";

function promptText({ prompt, options }: AmountGroup, locale: AppLocale) {
  const payload = options[0]!.action.payload!;
  const text = actionPresentationText(locale, prompt);
  if (prompt === "amountPromptTags") {
    const draw = payload.drawCardsAmount;
    return [
      payload.cardImplementationTrashSourceCost === true &&
        actionPresentationText(locale, "actionTrashSource"),
      text,
      typeof draw === "number" &&
        actionPresentationText(locale, "actionVirusHandDraw", {
          count: draw,
          cards: actionPresentationNoun(locale, "card", draw),
        }),
    ]
      .filter(Boolean)
      .join(" · ");
  }
  if (prompt !== "amountPromptTrashRd" && prompt !== "amountPromptDamage")
    return text;
  const positive = options.find((o) => o.value > 0);
  if (!positive) return text;
  const amount =
    Number(positive.action.payload?.gainCreditsAmount) / positive.value;
  if (
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    options.some(
      ({ value, action }) =>
        action.payload?.gainCreditsAmount !== value * amount,
    )
  )
    throw Error("amount_income_rate_invalid");
  return (
    text +
    " " +
    actionPresentationText(
      locale,
      prompt === "amountPromptTrashRd"
        ? "amountPromptIncome"
        : "amountPromptDamageIncome",
      { amount, credits: actionPresentationNoun(locale, "credit", amount) },
    )
  );
}

type AmountProps = {
  group: AmountGroup;
  disabled: boolean;
  onAction(action: LegalAction): void;
} & (
  | {
      surface: "menu";
      card: VisibleCard | undefined;
      labelFor(action: LegalAction, part?: CardMenuLabel): string;
    }
  | { surface: "list" | "run"; view: PlayerView; sourceInHeading?: boolean }
);

export function AmountActions(props: AmountProps) {
  const locale = useLocale();
  const presentations = useCardDisplayPresentations();
  const { group, disabled, onAction, surface } = props;
  const { options } = group;
  const first = options[0]!.action;
  const menu = surface === "menu";
  const card = menu
    ? props.card
    : visibleActionCards(props.view).find((c) => c.instanceId === first.source);
  const title =
    card?.known && card.instanceId === first.source
      ? (publicCardTitle(card.definitionId, presentations, locale) ??
        card.title)
      : undefined;
  const labelFor = menu
    ? props.labelFor
    : (a: LegalAction, part?: CardMenuLabel) =>
        boardCardActionLabel(props.view, a, presentations, locale, part);
  const hasTarget =
    first.type === "pump_breaker" ||
    first.payload?.targetCardId !== undefined ||
    first.payload?.partitionTargetCardId !== undefined ||
    first.type === "rez_ice" ||
    first.type === "rez_card";
  const target = hasTarget ? labelFor(first, "amountTarget") : undefined;
  const prompt = promptText(group, locale);
  const priced = options[0]!.price !== undefined;
  const common = actionCostChips(first, locale).filter(
    (c) => !priced || c.kind !== "credit",
  );
  const heading = [title, target, prompt].filter(Boolean).join(" · ");
  return (
    <div
      className="amountActions"
      role="group"
      aria-label={heading}
      data-testid="amount-actions"
    >
      <div className="amountHeading">
        {title && (menu || !props.sourceInHeading) ? (
          <strong>{title}</strong>
        ) : null}
        <CostChips action={first} displayCostChips={common} />
      </div>
      {target && <strong>{target}</strong>}
      <div>
        <CreditText text={prompt} />
      </div>
      <div className="amountButtons" data-priced={priced || undefined}>
        {options.map(({ action, value, price }) => {
          const cost =
            price === undefined
              ? []
              : [
                  {
                    kind: "credit" as const,
                    amount: price,
                    label:
                      price +
                      " " +
                      actionPresentationNoun(locale, "credit", price),
                  },
                ];
          const full =
            group.prompt === "amountPromptTrashRd" ||
            (group.prompt === "amountPromptTags" &&
              action.type === "activated_card_ability") ||
            action.payload?.variableRezKind !== undefined ||
            group.prompt === "amountPromptRepair"
              ? labelFor(action)
              : prompt + " · " + value;
          const label = [
            title,
            target && !full.includes(target) ? target : null,
            full,
          ]
            .filter(Boolean)
            .join(" · ");
          return (
            <OverflowAwareActionButton
              key={action.actionId}
              action={action}
              role={menu ? "menuitem" : undefined}
              className="button primary amountButton"
              label={label}
              title={label}
              displayLabel={String(value)}
              displayCostChips={cost}
              onClick={() => onAction(action)}
              disabled={disabled}
              data-action-type={action.type}
              data-amount={value}
              data-testid={
                menu
                  ? "card-action-button"
                  : surface === "run"
                    ? "run-action-button"
                    : "action-button"
              }
            />
          );
        })}
      </div>
    </div>
  );
}
