import { markupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { applyAction, getLegalActions, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fortFixture,
  apply,
  offered,
  assertReplay,
} from "../../../tests/maintenance-window/fort-strength-relay/fixture";
import { putCorpRootInRemote } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr },
  cards = listPublicCardViews();
it.each([false, true])(
  "shows native rez state costs in both views and every locale (reserve payment: %s)",
  (reserve) => {
    const f = fortFixture([], 670),
      source = putCorpRootInRemote(f.state, 671);
    Object.assign(f.state.cardInstances[source]!, {
      rezzed: true,
      faceup: true,
    });
    const donor = addRezzedCorpIceForTest(
      f.state,
      491,
      "rd",
      "chronicle-donor",
    );
    const pool = reserve
      ? addRezzedCorpRootForTest(f.state, 657, "r2", "chronicle-pool")
      : undefined;
    if (pool) f.state.cardInstances[pool]!.counters = { bit: 5 };
    f.state.corp.credits = 3;
    const before = structuredClone(f.state);
    let state = apply(
      f.state,
      offered(
        f.state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      ),
    );
    const rez = getLegalActions(state, "corp").find(
      (a) => a.type === "rez_ice" && a.payload?.iceRezDerezDonorIceId === donor,
    )!;
    state = apply(state, rez);
    if (pool) {
      expect(state.cardInstances[source]!.maintenance).toBeUndefined();
      expect(
        getPlayerView(state, "runner").publicEvents.at(-1)?.publicPayload
          .iceRezDerezCostPaid,
      ).not.toBe(true);
      const choice = state.pendingChoice!,
        action = getLegalActions(state, "corp").find(
          (a) => a.type === "resolve_choice",
        )!;
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: {
          choiceId: choice.choiceId,
          selectedOptionIds: [`ice_rez_credit:${pool}`],
          selectedOptionAmounts: [2],
        },
      });
      if (!result.ok) throw Error(result.error.message);
      state = result.state;
    }
    assertReplay(before, state);
    for (const locale of ["de", "en", "fr"] as const)
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(state, side)
          .publicEvents.filter((e) => e.publicPayload.iceRezDerezCostPaid === true)
          .at(-1)!;
        expect(event).toBeDefined();
        const saved = structuredClone(event);
        expect(event.publicPayload).toMatchObject({
          iceRezDerezSourceDefinitionId: 671,
          iceRezDerezDonorDefinitionId: 491,
          iceRezDerezTargetDefinitionId: 670,
          iceRezDerezDonorServerId: "rd",
          iceRezDerezDonorPosition: 1,
          iceRezDerezDiscountApplied: 3,
          rezCostPaid: 3,
        });
        const titles = Object.fromEntries(
          cards.map((c) => [
            c.cardDefinitionId,
            { title: c.localizations?.[locale]?.title ?? c.title },
          ]),
        );
        const translate = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError: (error) => {
            throw error;
          },
        }) as unknown as ChronicleTranslate;
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: titles,
        });
        for (const id of [671, 491, 670])
          expect(item.title).toContain(titles[id]!.title);
        expect(item.title).toContain("3");
        expect(item.title).toMatch(/abgeschaltet|inactive/);
        for (const detailMode of ["simple", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={[event]}
                turnContextEvents={[event]}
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
          const text = markupText(html);
          for (const id of [671, 491, 670])
            expect(text).toContain(titles[id]!.title);
          expect(text).toMatch(/abgeschaltet|inactive/);
          expect(text).toContain("3");
          expect(text).not.toMatch(
            /undefined|Aktion ausgeführt|Auswahl aufgelöst/,
          );
        }
        expect(event).toEqual(saved);
      }
  },
);
