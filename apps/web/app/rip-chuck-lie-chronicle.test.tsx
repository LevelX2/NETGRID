import { createTranslator } from "use-intl/core";
import { spacedMarkupText } from "../test-utils/markup";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { chuckFixture, chuckLie } from "../../../tests/cards/chuck-lie/fixture";
import {
  apply,
  applyChoices,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { cardChoiceIsReadonlyPrivateLook } from "./action-board/card-choice";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
it.each([
  ["de", de, "privat", "gezeigten HQ-Karten"],
  ["en", en, "privately", "HQ cards shown"],
  ["fr", fr, "secrètement", "du QG montrées"],
] as const)(
  "renders a private illustrated menu and a count-only public Chronicle in %s",
  (locale, messages, hidden, prompt) => {
    const f = chuckFixture();
    f.state.corp.clicks = 0;
    const on = apply(f.state, "corp", (a) => a.type === "end_turn");
    expect(getPlayerView(on, "runner").pendingChoice).toBeUndefined();
    const chosen = [f.hiddenAgenda, f.one];
    const corpChoice = getPlayerView(on, "corp").pendingChoice!;
    const shown = applyChoices(
      on,
      "corp",
      chosen.map((id) => corpChoice.options.find((o) => o.value === id)!.id),
    );
    expect(getPlayerView(shown, "corp").pendingChoice).toBeUndefined();
    expect(shown.corp.hq).toEqual(f.state.corp.hq);
    const pending = getPlayerView(shown, "runner").pendingChoice!;
    expect(cardChoiceIsReadonlyPrivateLook(pending)).toBe(true);
    const nativeLook = shown.pendingChoice!.options.filter((o) => o.selectable === false);
    const nativeIds = nativeLook.map(({ value }) => {
      if (typeof value !== "string") throw Error("Missing native inspection card");
      return value;
    });
    expect([...nativeIds].sort()).toEqual([...chosen].sort());
    const visibleLook = pending.options.filter((o) => o.selectable === false);
    expect(visibleLook.map((o) => o.value)).toEqual(nativeLook.map((_, index) => "inspection-" + (index + 1)));
    expect(visibleLook.map((o) => o.card?.definitionId)).toEqual(
      nativeIds.map((id) => shown.cardInstances[id]!.definitionId),
    );
    for (const id of chosen) expect(JSON.stringify(pending)).not.toContain(id);
    expect(choicePromptPresentationLabel(pending, locale)).toContain(prompt);
    expect(visibleLook.find((o) => o.value === "inspection-" + (nativeIds.indexOf(f.hiddenAgenda) + 1))?.card?.definitionId).toBe(599);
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
      const events = getPlayerView(shown, side).publicEvents.slice(-2);
      expect(events.at(-1)?.publicPayload).toMatchObject({
        sourceDefinitionId: chuckLie,
        runnerInspectionCount: 2,
        runnerInspectionStatus: "shown",
      });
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
      expect(plain).toContain(cards[chuckLie]!.title);
      expect(plain).toContain(hidden);
      expect(plain).toContain(
        translate("runnerStartPrivateHqInspection", {
          source: "",
          count: 2,
        }).replace(/^\s*:\s*/u, ""),
      );
      for (const id of chosen) {
        expect(plain).not.toContain(
          cards[shown.cardInstances[id]!.definitionId]!.title,
        );
      }
    }
  },
);
