import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { toCorpTurnFromRunnerMain } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  bufferCore,
  chooseRecallTarget,
  makeStackRecallFixture,
  playSelectiveRecall,
  prepareLylewood,
} from "../../../tests/cards/negotiated-exchange/stack-recall-fixture";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "bekannt installiert: 2",
    "2 installierte Kopien getrasht",
    "2 Kopien aus dem Stack in den Heap",
  ],
  [
    "en",
    en,
    "known installed: 2",
    "2 installed copies trashed",
    "2 stack copies moved to the heap",
  ],
  [
    "fr",
    fr,
    "installées connues : 2",
    "2 copies installées détruites",
    "2 copies de la pile placées dans le tas",
  ],
] as const)(
  "shows private options and the two public trash counts in %s",
  (locale, messages, privateLabel, installed, stack) => {
    const f = makeStackRecallFixture();
    const offered = playSelectiveRecall(f.state, f.source);
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
    );
    const view = getPlayerView(offered, "corp");
    const choice = view.pendingChoice!;
    const option = choice.options.find((item) => item.value === bufferCore)!;
    expect(
      choiceOptionPresentationLabel(choice, option, locale, cards, view),
    ).toContain(privateLabel);
    expect(option.metadata).toMatchObject({ amount: 2, secondaryAmount: 2 });
    expect(getPlayerView(offered, "runner").pendingChoice).toBeUndefined();
    const opening = getPlayerView(offered, "runner").publicEvents.at(-1)!;
    for (const id of f.stackCopies)
      expect(JSON.stringify(opening)).not.toContain(id);
    const after = chooseRecallTarget(offered, bufferCore);
    for (const id of [...f.installed, ...f.stackCopies])
      expect(after.runner.heap).toContain(id);
    expect(after.runner.stack.slice().sort()).toEqual(
      offered.runner.stack.filter((id) => !f.stackCopies.includes(id)).sort(),
    );
    expect(after.runner.grip).toContain(f.grip);
    expect(after.runner.rig.hardware).not.toContain(f.installed[0]);
    expect(after.runner.rig.hardware).not.toContain(f.installed[1]);
    for (const side of ["corp", "runner"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={getPlayerView(after, side).publicEvents.slice(-1)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      )
        .replace(/<[^>]+>/gu, " ")
        .replace(/\s+/gu, " ");
      expect(html).toContain(installed);
      expect(html).toContain(stack);
    }
  },
);

it.each([
  ["de", de, "vor Korp-Trash"],
  ["en", en, "prevents the Corp from trashing"],
  ["fr", fr, "empêche la Corpo de détruire"],
] as const)(
  "shows Lylewood's actual retained hardware in the %s chronicle of both players",
  (locale, messages, protection) => {
    const f = prepareLylewood(1);
    const corp = toCorpTurnFromRunnerMain(f.runner);
    const after = chooseRecallTarget(
      playSelectiveRecall(corp, f.source),
      bufferCore,
    );
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
    );
    for (const side of ["corp", "runner"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={getPlayerView(after, side).publicEvents.slice(-1)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      )
        .replace(/<[^>]+>/gu, " ")
        .replace(/\s+/gu, " ");
      expect(html).toContain("Lylewood");
      expect(html).toContain(protection);
      expect(html).not.toContain(f.installed[0]);
    }
  },
);
