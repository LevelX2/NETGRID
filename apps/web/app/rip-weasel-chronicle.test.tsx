import { createTranslator } from "use-intl/core";
import { spacedMarkupText } from "../test-utils/markup";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { weaselFixture, weasel } from "../../../tests/cards/weasel/fixture";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { cardChoiceIsReadonlyPrivateLook } from "./action-board/card-choice";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de, "Reihenfolge bleibt unverändert", "Stackkarten"],
  ["en", en, "without changing their order", "top of your stack"],
  ["fr", fr, "sans changer leur ordre", "de la pile"],
] as const)(
  "shows the private ordered inspection and only a count to both sides in %s",
  (locale, messages, hidden, prompt) => {
    const f = weaselFixture();
    f.state.corp.clicks = 0;
    const on = apply(f.state, "corp", (a) => a.type === "end_turn");
    const pending = getPlayerView(on, "runner").pendingChoice!;
    expect(cardChoiceIsReadonlyPrivateLook(pending)).toBe(true);
    expect(choicePromptPresentationLabel(pending, locale)).toContain(prompt);
    const inspected = [f.top, f.second];
    const readonly = pending.options.filter((o) => o.selectable === false);
    expect(readonly.map((o) => o.value)).toEqual(inspected);
    expect(readonly.map((o) => o.card?.definitionId)).toEqual(
      inspected.map((id) => on.cardInstances[id]!.definitionId),
    );
    expect(on.runner.stack).toEqual(f.state.runner.stack);
    expect(getPlayerView(on, "corp").pendingChoice).toBeUndefined();
    const done = applyChoice(on, "runner", "done");
    expect(done.runner.stack).toEqual(f.state.runner.stack);
    expect(done.randomCounter).toBe(f.state.randomCounter);
    expect(
      getPlayerView(done, "runner").own.runnerStackPreview?.map(
        (c) => c.instanceId,
      ),
    ).toEqual(inspected);
    expect(getPlayerView(done, "corp").own.runnerStackPreview).toBeUndefined();
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(done, side).publicEvents.slice(-2);
      expect(events.at(-1)?.publicPayload).toMatchObject({
        sourceDefinitionId: weasel,
        runnerInspectionZone: "stack",
        runnerInspectionCount: 2,
      });
      for (const id of inspected)
        expect(JSON.stringify(events)).not.toContain(id);
      const html = renderToStaticMarkup(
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
      );
      const plain = spacedMarkupText(html);
      expect(plain).toContain(cards[weasel]!.title);
      expect(plain).toContain(hidden);
      expect(plain).toContain(
        translate("runnerStartPrivateStackInspection", {
          source: "",
          count: 2,
        }).replace(/^\s*:\s*/u, ""),
      );
      for (const id of inspected)
        expect(plain).not.toContain(
          cards[on.cardInstances[id]!.definitionId]!.title,
        );
    }
  },
);
