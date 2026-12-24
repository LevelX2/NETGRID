import { accessibleCreditText } from "../../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  choose,
  chooseSpiteSource,
  destinationAgenda,
  neuralBlade,
  sourceAgenda,
  spite,
  spiteFixture,
  spitePlay,
  spiteReach,
} from "../../../../tests/chrysalid-matrix/spite-or-malice/fixture";
import { choicePromptPresentationLabel } from "../../app/action-board/choice-prompt";
import { choiceOptionPresentationLabel } from "../../app/action-board/choice-option";
import { actionPresentationText } from "../../i18n/action-presentation";
import { ChroniclePanel } from "./ChroniclePanel";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders all real Spite or Malice? paths and conceals Corp-only targets in %s",
  (locale) => {
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const source = cards[spite]!.title;
    const ice = cards[neuralBlade]!.title;
    const server = `${t("server.remote")} 1`;
    const f = spiteFixture({ ice: true, advancement: 0, credits: 2 });
    const opening = spiteReach(spitePlay(f));
    const preview = getPlayerView(opening, "runner");
    expect(
      choicePromptPresentationLabel(preview.pendingChoice!, locale, cards),
    ).toBe(actionPresentationText(locale, "counterSabotagePromptSource"));
    const iceOffer = preview.pendingChoice!.options.find(
      (o) => o.metadata?.optionKind === "remove_ice",
    )!;
    expect(
      choiceOptionPresentationLabel(
        preview.pendingChoice!,
        iceOffer,
        locale,
        cards,
        preview,
      ),
    ).toContain(ice);
    let s = chooseSpiteSource(opening, "remove_ice");
    s = choose(s, "add:power");
    s = choose(s, "add:quality");
    expect(s.cardInstances[f.iceTarget!]!.counters).toMatchObject({
      power: 3,
      quality: 2,
      bug: 1,
    });
    expect(s.runner.credits).toBe(2);
    const paidIce = choose(s, "commit");
    expect(paidIce.runner.credits).toBe(0);
    expect(paidIce.cardInstances[f.iceTarget!]!.counters).toMatchObject({
      power: 2,
      quality: 1,
      bug: 1,
    });
    const a = spiteFixture({ alternate: true, credits: 0 });
    const transfer = chooseSpiteSource(
      spiteReach(spitePlay(a)),
      "move_advancement",
      1,
    );
    expect(getPlayerView(transfer, "runner").pendingChoice).toBeUndefined();
    const corpView = getPlayerView(transfer, "corp");
    const destinationOffer = corpView.pendingChoice!.options.find(
      (o) => o.value === a.dest,
    )!;
    expect(
      choiceOptionPresentationLabel(
        corpView.pendingChoice!,
        destinationOffer,
        locale,
        cards,
        corpView,
      ),
    ).toContain(cards[destinationAgenda]!.title);
    expect(corpView.pendingChoice!.options.map((o) => o.value).sort()).toEqual(
      [a.dest, a.fork].sort(),
    );
    const moved = choose(transfer, destinationOffer.id);
    expect(moved.cardInstances[a.root]!.advancementCounters).toBe(1);
    expect(moved.cardInstances[a.dest!]!.advancementCounters).toBe(4);
    expect(moved.cardInstances[a.fork!]!.advancementCounters).toBe(0);
    expect(moved.runner.credits).toBe(transfer.runner.credits);
    const b = spiteFixture({ credits: 4 });
    const fallback = chooseSpiteSource(
      spiteReach(spitePlay(b)),
      "move_advancement",
      2,
    );
    const paidAdvance = choose(fallback, "pay");
    const passed = choose(fallback, "pass");
    expect(paidAdvance.runner.credits).toBe(fallback.runner.credits - 4);
    expect(paidAdvance.cardInstances[b.root]!.advancementCounters).toBe(0);
    expect(passed.runner.credits).toBe(fallback.runner.credits);
    expect(passed.cardInstances[b.root]!.advancementCounters).toBe(2);
    const from = t("details.counterSabotageRootSlot", { server, slot: 1 });
    const to = t("details.counterSabotageRootSlot", {
      server: `${t("server.remote")} 2`,
      slot: 1,
    });
    const iceSlot = t("details.counterSabotageIceSlot", { server, slot: 1 });
    for (const [state, expected] of [
      [
        paidIce,
        t("details.counterSabotageIceRemoved", {
          source,
          amount: 2,
          cost: 2,
          target: `${ice} · ${iceSlot}`,
        }),
      ],
      [
        moved,
        t("details.counterSabotageMoved", { source, amount: 1, from, to }),
      ],
      [
        paidAdvance,
        t("details.counterSabotageAdvancementRemoved", {
          source,
          amount: 2,
          cost: 4,
          from,
        }),
      ],
      [passed, t("details.counterSabotagePassed", { source, server })],
    ] as const) {
      const hash = hashState(state);
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(state, side).publicEvents.filter(
          (e) => typeof e.publicPayload.counterSabotageStep === "string",
        );
        if (state === moved) {
          expect(
            JSON.stringify(events.map((e) => e.publicPayload)),
          ).not.toContain(a.dest!);
          expect(
            JSON.stringify(events.map((e) => e.publicPayload)),
          ).not.toContain(a.fork!);
        }
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="Europe/Berlin"
            onError={(e) => {
              throw e;
            }}
          >
            <ChroniclePanel
              events={events}
              side={side}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const visible = accessibleCreditText(html);
        expect(visible).toContain(
          t("details.counterSabotageOpened", { source, server }),
        );
        expect(visible).toContain(expected);
        if (state === moved)
          expect(visible).toContain(
            t("details.counterSabotageDestinationOpened", {
              source,
              amount: 1,
            }),
          );
        if (state === paidAdvance || state === passed)
          expect(visible).toContain(
            t("details.counterSabotageFallbackOpened", {
              source,
              amount: 2,
              cost: 4,
            }),
          );
        expect(visible).not.toContain(cards[sourceAgenda]!.title);
        expect(visible).not.toContain(cards[destinationAgenda]!.title);
        expect(html).not.toContain(a.dest!);
        expect(html).not.toContain(a.fork!);
      }
      expect(hashState(state)).toBe(hash);
    }
  },
);
