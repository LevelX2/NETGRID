import { accessibleCreditText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  eurotheaterFixture,
  euroId,
  otherResource,
  cyberpunkResource,
} from "../../../tests/cards/eurotheater/fixture";
import {
  apply,
  applyChoices,
  toCorpTurnFromRunnerMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Suche eine Ressource",
    "Unterhalt zahlen",
    "Credits zahlen",
    "Stack gemischt",
  ],
  ["en", en, "Find a resource", "Pay upkeep", "credits", "shuffled the stack"],
  [
    "fr",
    fr,
    "Cherchez une ressource",
    "Payer l’entretien",
    "crédits",
    "pile mélangée",
  ],
] as const)(
  "localizes search and upkeep without exposing alternative resource names (%s)",
  (locale, messages, prompt, upkeep, pay, shuffle) => {
    const f = eurotheaterFixture({ seed: `euro-web-${locale}`, credits: 1 });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const opened = apply(
      f.state,
      "runner",
      (a) => a.source === f.source && a.type === "activated_card_ability",
    );
    const pending = getPlayerView(opened, "runner").pendingChoice!;
    expect(choicePromptPresentationLabel(pending, locale)).toContain(prompt);
    const option = pending.options.find((o) => o.value === f.targets.ordinary)!;
    const taken = applyChoices(opened, "runner", [option.id]);
    expect(taken.runner.grip).toContain(f.targets.ordinary);
    expect(taken.runner.stack).not.toContain(f.targets.ordinary);
    expect(taken.runner.stack).toContain(f.targets.cyberpunk);
    taken.runner.maxHandSize = 20;
    const corp = toCorpTurnFromRunnerMain(taken);
    const due = apply(corp, "corp", (a) => a.type === "end_turn");
    const upkeepChoice = getPlayerView(due, "runner").pendingChoice!;
    expect(choicePromptPresentationLabel(upkeepChoice, locale)).toContain(
      upkeep,
    );
    expect(
      choiceOptionPresentationLabel(
        upkeepChoice,
        upkeepChoice.options.find((o) => o.value === "pay")!,
        locale,
      ),
    ).toContain(pay);
    const finished = applyChoices(due, "runner", ["pay"]);
    expect(finished.runner.credits).toBe(due.runner.credits - 1);
    expect(finished.runner.rig.resources).toContain(f.source);
    function render(
      events: ReturnType<typeof getPlayerView>["publicEvents"],
      side: "runner" | "corp",
    ) {
      return accessibleCreditText(
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        ),
      );
    }
    for (const side of ["runner", "corp"] as const) {
      const lookup = getPlayerView(taken, side).publicEvents.slice(-2);
      const searchText = render(lookup, side);
      expect(searchText).toContain(cards[euroId]!.title);
      expect(searchText).toContain(cards[otherResource]!.title);
      expect(searchText).toContain(shuffle);
      expect(searchText).not.toContain(cards[cyberpunkResource]!.title);
      const upkeepText = render(
        getPlayerView(finished, side).publicEvents.slice(-1),
        side,
      );
      expect(upkeepText).toContain(cards[euroId]!.title);
      expect(
        getPlayerView(finished, side).publicEvents.at(-1)?.publicPayload
          .territoryUpkeepCreditsPaid,
      ).toBe(1);
      expect(upkeepText).toMatch(/\b1\s*(?:credit|crédit)s?\b/i);
    }
  },
);
