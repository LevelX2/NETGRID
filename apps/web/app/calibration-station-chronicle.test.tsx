import { markupText } from "../test-utils/markup";
import { choiceOptionPresentationLabel } from "./action-board-ui";
import { listPublicCardViews } from "@netgrid/cards/server";
import { cardSpec as station } from "../../../packages/cards/src/specs/maintenance-window/mw_c24_integrity-anchor.card-spec";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import type { PublicGameEvent, Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  act,
  fixture,
  install,
  rez,
  select,
} from "../../../tests/maintenance-window/calibration-station/fixture";
import {
  removeEverywhere,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  ChroniclePanel,
  chronicleContextByEventId,
} from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import {
  chronicleEventProjectionPlan,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";

const messages = { de, en, fr };
const cards = listPublicCardViews();
const cases = (["de", "en", "fr"] as const).flatMap((locale) =>
  [false, true].flatMap((inRun) =>
    ["wall", "sentry", "code_gate"].map((subtype) => ({
      locale,
      inRun,
      subtype,
    })),
  ),
);

function nativeRez(inRun: boolean) {
  const f = fixture();
  const installed = install(f.s);
  let state = installed.s;
  if (inRun) {
    for (const id of [...state.corp.servers.find((s) => s.id === "hq")!.ice]) {
      if (id === f.target) continue;
      removeEverywhere(state, id);
      state.corp.archives.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    }
    while (state.corp.hq.length > 5) {
      const id = state.corp.hq.pop()!;
      state.corp.rd.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    state = toRunnerTurnFromCorpMain(state);
    state = act(
      state,
      getLegalActions(state, "runner").find(
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      )!,
    );
  }
  return {
    sourceInstanceId: installed.source,
    beforeRez: state.corp.credits,
    pending: rez(state, installed.source),
  };
}

function text(html: string) {
  return markupText(html);
}

it.each(cases)(
  "combines native rez and $subtype in $locale (in run: $inRun)",
  ({ locale, inRun, subtype }) => {
    const { sourceInstanceId, beforeRez, pending } = nativeRez(inRun);
    expect(pending.corp.credits).toBe(
      beforeRez - station.engine.characteristics.numeric.rezCost,
    );
    const completed = select(pending, subtype);
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const titles = Object.fromEntries(
      cards.map((card) => [
        card.cardDefinitionId,
        {
          title: card.localizations?.[locale]?.title ?? card.title,
          ...(card.cardDefinitionId === 672 && { setId: "maintenance-window" }),
        },
      ]),
    );
    const source = titles[672]!.title;
    const german: Record<string, string> = {
      wall: "Mauer",
      sentry: "Wächter",
      code_gate: "Code-Tor",
    };
    const expectedSubtype =
      locale === "de"
        ? german[subtype]
        : translate(`details.subtype_${subtype}`);
    if (locale === "de") {
      const view = getPlayerView(pending, "corp");
      const choice = view.pendingChoice!;
      expect(
        choiceOptionPresentationLabel(
          choice,
          choice.options.find((item) => item.value === subtype)!,
          "de",
          titles,
        ),
      ).toBe(expectedSubtype);
    }
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(completed, side).publicEvents.slice(
        inRun ? -3 : -2,
      );
      const binding = (event: PublicGameEvent) => ({
        eventId: event.eventId,
        stateVersionBefore: event.stateVersionBefore,
        stateVersionAfter: event.stateVersionAfter,
        opened: event.publicPayload.rezSubtypeChoiceOpened,
        selectedSubtype: event.publicPayload.selectedSubtype,
        target: event.publicPayload.selectedSubtypeCardInstanceId,
      });
      const original = events.map(binding);
      const progress = events.at(-2)!;
      const outcome = events.at(-1)!;
      const plan = chronicleEventProjectionPlan(events, translate);
      const merged = plan.eventOverridesById[outcome.eventId]!;
      expect(plan.suppressedEventIds.has(progress.eventId)).toBe(true);
      expect(merged.publicPayload).toMatchObject({
        actionType: "rez_card",
        actor: "corp",
        rezSubtypeChosen: true,
        selectedSubtype: subtype,
        selectedSubtypeCardDefinitionId: 672,
        selectedSubtypeCardInstanceId: sourceInstanceId,
      });
      expect(merged.publicPayload.rezSubtypeChoiceOpened).toBeUndefined();
      expect(merged.publicPayload.creditChanges).toContainEqual({
        side: "corp",
        before: beforeRez,
        after: pending.corp.credits,
      });
      expect(merged.stateVersionAfter).toBe(outcome.stateVersionAfter);
      const contexts = chronicleContextByEventId(
        events.map((event) => plan.eventOverridesById[event.eventId] ?? event),
        {},
        { cardLanguage: locale, cardPresentationsById: titles, translate },
      );
      const mergedItem = formatChronicleEvent(merged, side, {
        ...contexts[outcome.eventId],
        translate,
        omitTurnActorPrefix: true,
        cardPresentationsById: titles,
      });
      expect(mergedItem.title).toContain(source);
      expect(mergedItem.title).toContain(expectedSubtype);
      expect(mergedItem.title).toMatch(/gerezzt|rezzed|activée/iu);

      function render(
        visible: PublicGameEvent[],
        detailMode: "simple" | "full",
        turnContextEvents = visible,
      ) {
        return renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={visible}
              turnContextEvents={turnContextEvents}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={titles}
              displayMode="text-card"
              detailMode={detailMode}
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
      }

      for (const detailMode of ["simple", "full"] as const) {
        const html = render(events, detailMode);
        const visibleText = text(html);
        expect(visibleText).toContain(source);
        expect(visibleText).toContain(expectedSubtype);
        expect(visibleText).toMatch(/gerezzt|rezzed|activée/iu);
        expect(html).not.toMatch(
          /undefined|Aktion ausgeführt|Auswahl aufgelöst/u,
        );
        // A visible tail containing only the result must still show the
        // completed action when its predecessor is in the turn context.
        const tail = render([outcome], detailMode, events);
        expect(text(tail)).toContain(source);
        expect(text(tail)).toContain(expectedSubtype);
        expect(text(tail)).toMatch(/gerezzt|rezzed|activée/iu);
      }
      // A separate outcome belongs to the rez, never to the subsequent choice.
      if (subtype === "wall") {
        const copy = structuredClone(events);
        Object.assign(copy.at(-2)!.publicPayload, {
          badPublicityTradeResolved: true, badPublicityTradeMode: "corp_agenda_points",
          badPublicityTradeSourceDefinitionId: 1034, badPublicityTradeRemoved: 1,
          badPublicityTradeAgendaPaid: 1, badPublicityTradeCreditsGained: 0,
        });
        const trade = translate("details.corpBadPublicityPointSwap", {
          source: titles[1034]!.title, amount: 1, paid: 1,
        });
        const all = text(render(copy, "simple"));
        expect(all.split(trade), all).toHaveLength(2);
        expect(text(render([copy.at(-1)!], "simple", copy))).not.toContain(trade);
      }
      const pendingEvents = getPlayerView(pending, side).publicEvents.slice(
        inRun ? -2 : -1,
      );
      expect(
        chronicleEventProjectionPlan(pendingEvents).suppressedEventIds.size,
      ).toBe(0);
      const pendingHtml = render(pendingEvents, "simple");
      expect(text(pendingHtml)).toMatch(/wählt jetzt|choosing|choisit/u);
      expect(events.map(binding)).toEqual(original);
    }
  },
);

it("keeps distinct instances, discontinuous events and additional outcomes separate", () => {
  const state = select(nativeRez(false).pending, "wall");
  const [progress, result] = getPlayerView(state, "corp").publicEvents.slice(
    -2,
  ) as [PublicGameEvent, PublicGameEvent];
  for (const changed of [
    { ...result, eventId: result.eventId + 1 },
    { ...result, stateVersionBefore: result.stateVersionBefore + 1 },
    { ...result, turnSerial: result.turnSerial! + 1 },
    ...[
      { actor: "runner" as Side },
      { selectedSubtypeCardInstanceId: "another-copy" },
      { selectedSubtypeCardDefinitionId: 699 },
      { selectedSubtype: "invalid" },
      { drawTaxDecision: "pay" },
      { rezSubtypeChoiceOpened: true },
    ].map((extra) => ({
      ...result,
      publicPayload: { ...result.publicPayload, ...extra },
    })),
  ])
    expect(
      chronicleEventProjectionPlan([progress, changed]).suppressedEventIds.size,
    ).toBe(0);
});
