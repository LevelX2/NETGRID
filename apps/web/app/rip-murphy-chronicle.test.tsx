import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { RandomPurposeCode } from "@netgrid/shared";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  murphy,
  murphyAccessTranscript,
  murphyRunFixture,
} from "../../../tests/cards/murphy/fixture";
import {
  apply,
  cardCounterAmount,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Wähle ein installiertes Programm"],
  ["en", en, "Choose an installed program"],
  ["fr", fr, "Choisissez un programme installé"],
] as const)(
  "shows the exact target and the two paid dice on both %s views",
  (locale, messages, prompt) => {
    const f = murphyAccessTranscript();
    const cardLanguage = locale === "de" ? "de" : "en";
    const catalog = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[cardLanguage]?.title ?? c.title },
      ]),
    );
    const t = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    expect(cardCounterAmount(f.after, f.target, "murphy")).toBe(1);
    expect(cardCounterAmount(f.after, f.breakers[0]!, "murphy")).toBe(0);
    const targetId = f.after.cardInstances[f.target]!.definitionId;
    const choice = getPlayerView(f.offered, "corp").pendingChoice!;
    expect(choicePromptPresentationLabel(choice, locale, catalog)).toContain(
      prompt,
    );
    const approach = murphyRunFixture(4, 2, true);
    const used = apply(
      approach.encounter,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === approach.breaker,
    );
    expect(used.runner.credits).toBe(approach.encounter.runner.credits - 1);
    expect(used.runner.grip).toContain(approach.breaker);
    expect(used.runner.heap).not.toContain(approach.breaker);
    expect(used.randomCounter).toBe(approach.encounter.randomCounter + 2);
    const draws = used.randomDrawRecords.slice(
      approach.encounter.randomCounter,
    );
    expect(draws).toHaveLength(2);
    expect(draws.map((draw) => draw.purpose)).toEqual(
      [0, 1].map((n) => [
        RandomPurposeCode.MurphyProgramDie,
        approach.breaker,
        approach.encounter.stateVersion,
        n,
      ]),
    );
    const dice = draws.map((draw) => Math.floor(draw.value * 6) + 1);
    const outcome = dice.some((d) => d >= 5) ? "source_left" : "safe";
    const breakerId = used.cardInstances[approach.breaker]!.definitionId;
    for (const side of ["corp", "runner"] as const) {
      for (const [actual, reason] of [
        [f.after, "murphy_program_counter_assigned"],
        [used, "murphy_program_paid_ability_roll"],
      ] as const) {
        const events = getPlayerView(actual, side).publicEvents.filter((e) =>
          e.publicPayload.resolvedEffects?.some(
            (effect) => effect.reason === reason,
          ),
        );
        expect(events).toHaveLength(1);
        const effect = events[0]!.publicPayload.resolvedEffects!.find(
          (e) => e.reason === reason,
        )!;
        const assignment = reason === "murphy_program_counter_assigned";
        if (assignment)
          expect(effect).toMatchObject({
            sourceDefinitionId: murphy,
            targetCardDefinitionId: targetId,
            remainingCounters: 1,
          });
        else
          expect(effect).toMatchObject({
            targetCardDefinitionId: breakerId,
            dieRolls: dice.join(","),
            amount: 2,
            randomEffectOutcome: outcome,
          });
        const html = accessibleCreditText(
          renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages} timeZone="UTC">
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={catalog}
                displayMode="text-card"
                detailMode="full"
                cardLanguage={cardLanguage}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          ),
        );
        const expected = assignment
          ? t("murphyAssigned", { target: catalog[targetId]!.title, total: 1 })
          : t(outcome === "source_left" ? "murphySourceLeft" : "murphySafe", {
              target: catalog[breakerId]!.title,
              dice: dice.join(", "),
            });
        expect(html).toContain(expected.replace(/\.$/u, ""));
        expect(html).not.toContain(f.target);
      }
    }
  },
);
