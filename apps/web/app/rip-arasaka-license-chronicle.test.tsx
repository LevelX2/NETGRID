import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  arasakaFixture,
  arasakaRun,
  corpTrashArasakaFixture,
} from "../../../tests/cards/arasaka-license/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionButtonLabel } from "./action-board/action-label";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Arasaka-Lizenz",
    "Code Gates",
    "Walls",
    "Grundstärke 0",
    "Begegnetes ICE hat −1 Stärke",
    "darf 2 Icebreaker kostenlos trashen",
    "2 Icebreaker kostenlos getrasht",
    "verzichtet auf den Folgetrash",
  ],
  [
    "en",
    en,
    "Arasaka License",
    "Code gates",
    "Walls",
    "base strength 0",
    "Encountered ICE has −1 strength",
    "may trash 2 icebreakers at no cost",
    "2 icebreakers trashed at no cost",
    "declines to trash any icebreakers",
  ],
  [
    "fr",
    fr,
    "Arasaka License",
    "Les verrous",
    "Les murs",
    "force de base de 0",
    "les glaces rencontrées ont −1 en force",
    "peut détruire gratuitement 2 brise-glaces",
    "2 brise-glaces détruits gratuitement",
    "renonce à détruire des brise-glaces",
  ],
] as const)(
  "labels both activations and chronicles the real optional Korp trash for both viewers in %s",
  (
    locale,
    messages,
    title,
    gates,
    walls,
    base,
    deltaPhrase,
    offered,
    accepted,
    declined,
  ) => {
    const f = arasakaFixture();
    const catalog = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const own = getPlayerView(f.state, "runner");
    for (const actions of [
      own.legalActions,
      buildMatchPlayerOffer(own).legalActions,
    ]) {
      const binds = actions.filter(
        (a) => a.source === f.source && a.payload?.serverId === "rd",
      );
      const lower = binds.find(
        (a) => a.payload?.selectedSubtype === undefined,
      )!;
      const zeroGate = binds.find(
        (a) => a.payload?.selectedSubtype === "code_gate",
      )!;
      const zeroWall = binds.find(
        (a) => a.payload?.selectedSubtype === "wall",
      )!;
      expect(lower.costs).toEqual([{ clicks: 1, credits: 2 }]);
      expect(actionButtonLabel(lower, catalog, locale)).toContain("−1");
      for (const [a, subtype] of [
        [zeroGate, gates],
        [zeroWall, walls],
      ] as const) {
        expect(a.costs).toEqual([{ clicks: 2, credits: 2 }]);
        const label = actionButtonLabel(a, catalog, locale);
        expect(label).toContain(subtype);
        expect(label).toContain(base);
      }
    }
    const delta = arasakaRun(f.state, f.source)!;
    const zero = arasakaRun(f.state, f.source, "wall")!;
    const d = apply(f.state, "runner", (a) => a.actionId === delta.actionId);
    const z = apply(f.state, "runner", (a) => a.actionId === zero.actionId);
    const c = corpTrashArasakaFixture();
    const triggered = apply(
      c.corp,
      "corp",
      (a) => a.type === "trash_resource" && a.payload?.resourceId === c.source,
    );
    const option = triggered.pendingChoice!.options.find(
      (a) => a.id !== "decline",
    )!;
    const visible = getPlayerView(triggered, "corp").pendingChoice!;
    expect(visible.presentationKey).toBe("runner_license_breaker_trash");
    const word = { de: "kostenlos", en: "for free", fr: "gratuitement" }[
      locale
    ];
    expect(choicePromptPresentationLabel(visible, locale, catalog)).toContain(
      word,
    );
    const pair = visible.options.find((o) => o.value !== "decline")!;
    expect(
      choiceOptionPresentationLabel(visible, pair, locale, catalog),
    ).toContain(word);
    expect(
      choiceOptionPresentationLabel(visible, pair, locale, catalog),
    ).toContain(" + ");
    expect(
      getPlayerView(triggered, "runner").pendingChoice?.options ?? [],
    ).toHaveLength(0);
    const yes = applyChoice(triggered, "corp", option.id);
    const no = applyChoice(triggered, "corp", "decline");
    for (const side of ["runner", "corp"] as const) {
      const chronicle = (s: GameState) =>
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(s, side).publicEvents.slice(-7)}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={catalog}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale === "de" ? "de" : "en"}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        )
          .replace(/<[^>]+>/gu, " ")
          .replace(/\s+/gu, " ");
      expect(chronicle(d)).toContain(title);
      expect(chronicle(d)).toContain(deltaPhrase);
      expect(chronicle(z)).toContain(walls);
      expect(chronicle(z)).toContain(base);
      expect(chronicle(triggered)).toContain(offered);
      expect(chronicle(yes)).toContain(accepted);
      expect(chronicle(no)).toContain(declined);
      expect(chronicle(no)).not.toContain(accepted);
    }
  },
);
