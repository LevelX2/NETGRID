import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  malicious,
  maliciousAccess,
} from "../../../tests/cards/malicious-ai/fixture";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "4 Credits"],
  ["en", en, "4 credits"],
  ["fr", fr, "4 crédits"],
] as const)(
  "shows the price of the actual prevention and paid result for both players in %s",
  (locale, messages, total) => {
    const f = maliciousAccess({ credits: 4, defense: "paid", rd: true });
    const choice = getPlayerView(f.access, "runner").pendingChoice!;
    const option = choice.options.find(
      (o) => o.metadata?.optionKind === "prevent_damage",
    )!;
    expect(option.metadata).toMatchObject({
      creditCost: 4,
      damagePreventionSurcharge: 3,
      amount: 1,
    });
    expect(choiceOptionPresentationLabel(choice, option, locale)).toContain(
      total,
    );
    const paid = applyChoice(f.access, "runner", option.id);
    const pass = applyChoice(f.access, "runner", "pass");
    expect(paid.runner.credits).toBe(f.access.runner.credits - 4);
    expect(paid.runner.coreDamage).toBe(f.access.runner.coreDamage);
    expect(paid.run?.accessedCardId).toBe(f.id);
    expect(pass.runner.credits).toBe(f.access.runner.credits);
    expect(pass.runner.coreDamage).toBe(f.access.runner.coreDamage + 1);
    const t = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const render = (state: typeof f.access) =>
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(state, side).publicEvents.slice(-1)}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
      const actual = getPlayerView(paid, side)
        .publicEvents.at(-1)
        ?.publicPayload.resolvedEffects?.find(
          (e) => e.reason === "damage_prevention_surcharge_paid",
        );
      expect(actual).toMatchObject({
        kind: "lose_credits",
        side: "runner",
        sourceDefinitionId: malicious,
        amount: 3,
        paidCredits: 4,
      });
      const refused = getPlayerView(pass, side).publicEvents.at(-1)
        ?.publicPayload.resolvedEffects;
      expect(
        refused?.some((e) => e.reason === "damage_prevention_surcharge_paid") ??
          false,
      ).toBe(false);
      const source = cards[malicious]!.title;
      expect(accessibleCreditText(render(f.access))).toContain(source);
      const surchargeLine = t("paidPreventionSurcharge", {
        source,
        amount: 3,
        total: 4,
      }).replace(/\.$/u, "");
      expect(accessibleCreditText(render(paid))).toContain(surchargeLine);
      expect(accessibleCreditText(render(pass))).not.toContain(surchargeLine);
    }
  },
);
