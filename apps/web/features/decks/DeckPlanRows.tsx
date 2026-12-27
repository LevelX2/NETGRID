import { BAD_PUBLICITY_LOSS_THRESHOLD } from "@netgrid/shared";
import type { StandardDeckGuideEntry } from "@netgrid/decks";
import { useTranslations } from "use-intl/react";
import { useCardDisplayTextResolver } from "../cards/card-display-settings";
import type { StandardDeckPlan } from "./standard-deck-guide-ui";

export type DeckPlan = Omit<StandardDeckPlan, "version">;
export function DeckPlanRows({
  plan,
  keyCards = [],
}: {
  plan: DeckPlan;
  keyCards?: StandardDeckGuideEntry["contentByLocale"]["en"]["keyCards"];
}) {
  const displayText = useCardDisplayTextResolver();
  const purposeT = useTranslations("Decks.purpose");
  const planLabel = () => {
    if (plan.identification === "competing")
      return purposeT(
        plan.conditional ? "plan.conditionalChoices" : "plan.competing",
      );
    return purposeT(plan.conditional ? "plan.conditional" : "plan.distinct");
  };
  const direct = plan.directSource;
  const keyCard = keyCards.find((card) => card.cardId === direct?.cardId);
  return (
    <>
      <dt>{planLabel()}</dt>
      <dd>
        {plan.identification === "open" && purposeT("plan.open")}
        {plan.goals.map(({ goal, methods }) => (
          <div key={goal}>
            <strong>
              {goal === "bad_publicity"
                ? purposeT("plan.goals.bad_publicity", {
                    points: BAD_PUBLICITY_LOSS_THRESHOLD,
                  })
                : purposeT(`plan.goals.${goal}`)}
            </strong>
            {" · "}
            {methods
              .map((method) => purposeT(`plan.methods.${method}`))
              .join(" · ")}
            {goal === "bad_publicity" &&
              direct &&
              keyCard &&
              ` (${direct.copies} × ${displayText(keyCard.cardId, keyCard.title).title})`}
          </div>
        ))}
      </dd>
    </>
  );
}
