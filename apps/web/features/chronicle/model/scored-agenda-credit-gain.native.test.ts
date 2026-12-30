import { createTranslator } from "use-intl/core";
import de from "../../../messages/de.json";
import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import { formatSemanticChronicleEvent } from "./localized-event";
import { chronicleSequencePresentation } from "./sequence-presentation";
import type { ChronicleTranslate } from "./types";
import { describe, expect, it } from "vitest";
import {
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, CardInstanceId } from "@netgrid/shared";
import {
  apply,
  applyChoices,
  MECHANIC_SMOKE_DECKS,
  moveCorpCardToHq,
  putCorpIceOnServer,
  putCorpIceCopyOnServer,
} from "../../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

const deck = {
  ...MECHANIC_SMOKE_DECKS.globalModifiers.corp,
  id: "agenda-gain-synthetic",
  cards: [
    ...MECHANIC_SMOKE_DECKS.globalModifiers.corp.cards.filter(
      (c) => ![407, 408, 412, 541, 442, 688].includes(c.id),
    ),
    ...[407, 408, 412, 541, 442, 688].map((id) => ({
      id,
      quantity: id === 442 ? 2 : 1,
    })),
  ],
};
function install(state: GameState, id: number) {
  const instance = moveCorpCardToHq(state, id);
  return {
    instance,
    state: apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === instance &&
        a.payload?.serverId === "new_remote",
    ),
  };
}
function replay(initial: GameState, final: GameState) {
  const re = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(re.ok).toBe(true);
  expect(hashState(re.state)).toBe(hashState(final));
  expect(re.state.randomCounter).toBe(final.randomCounter);
}
function prepare(id: 407 | 408 | 412 | 688, firm: boolean) {
  let state = apply(
    createGameAfterSetup({
      seed: "scored-agenda-gain-" + id,
      corpDeck: deck,
      runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
      agendaPointsToWin: 99,
    }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  state.corp.credits = 40;
  state.corp.clicks = 40;
  state.corp.maxHandSize = 100;
  let firmId: CardInstanceId | undefined;
  if (firm) {
    const installed = install(state, 541);
    state = installed.state;
    firmId = installed.instance;
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === firmId,
    );
  }
  const agenda = install(state, id);
  state = agenda.state;
  const advances = ({ 408: 3, 407: 4, 412: 5, 688: 3 } as const)[id];
  for (let i = 0; i < advances; i++)
    state = apply(
      state,
      "corp",
      (a) => a.type === "advance_card" && a.source === agenda.instance,
    );
  return { state, agenda: agenda.instance, firmId };
}

const cards = {
  688: { title: "The Next Big Contract" },
  407: { title: "Corporate Retreat" },
  408: { title: "Corporate War" },
  412: { title: "Encryption Breakthrough" },
  442: { title: "Code Gate" },
  541: { title: "Investment Firm" },
};
const catalogs = { de, en, fr };
function translator(locale: keyof typeof catalogs) {
  return createTranslator({
    locale,
    messages: catalogs[locale],
    namespace: "Chronicle",
    onError: (error) => {
      throw error;
    },
  }) as unknown as ChronicleTranslate;
}
describe("Scored agenda income through Investment Firm", () => {
  for (const id of [408, 407, 412, 688] as const) {
    const gain = id === 408 ? 12 : 2;
    it.each([undefined, 0, 1, gain])(
      `${cards[id].title} redirect %s`,
      (redirect) => {
        let { state, agenda, firmId } = prepare(id, redirect !== undefined);
        if (id === 412) {
          putCorpIceOnServer(state, "rd", 442);
          putCorpIceCopyOnServer(state, "rd", 442);
        }
        if (id === 408) state.corp.credits = 12;
        const initial = structuredClone(state);
        state = apply(
          state,
          "corp",
          (a) => a.type === "score_agenda" && a.source === agenda,
        );
        if (id === 407)
          state = apply(
            state,
            "corp",
            (a) => a.type === "gain_credit" && a.source === agenda,
          );
        if (id === 412) {
          const hidden = getPlayerView(state, "runner").servers.find(
            (s) => s.id === "rd",
          )!.ice;
          expect(hidden).toHaveLength(2);
          expect(
            hidden.every((c) => !c.known && c.definitionId === undefined),
          ).toBe(true);
          const selected = state.pendingChoice!.options.map((o) => o.id);
          expect(selected).toHaveLength(2);
          state = applyChoices(state, "corp", selected);
          expect(state.eventLog.at(-1)!.publicPayload.revealedCount).toBe(2);
        }
        const opening = state.eventLog.at(-1)!.publicPayload;
        if (redirect === undefined) {
          expect(state.corp.credits).toBe(initial.corp.credits + gain);
          expect(
            id === 408 || id === 688
              ? opening.onScoreGainCredits
              : opening.gainedCredits,
          ).toBe(gain);
          expect(opening.creditGainReplacement).toBeUndefined();
          for (const side of ["corp", "runner"] as const) {
            const event = getPlayerView(state, side).publicEvents.at(-1)!;
            for (const locale of ["de", "en", "fr"] as const) {
              const translate = translator(locale);
              const title = formatSemanticChronicleEvent(event, side, {
                translate,
                cardPresentationsById: cards,
              }).title;
              const earned = translate("details.mergedGain", {
                subject: "",
                source: cards[id].title,
                amount: gain,
              }).replace(/^\s*:\s*/u, "");
              expect(title).toContain(earned);
              if (id === 412)
                expect(title).toContain(
                  translate("details.revealedCount", { count: 2 }),
                );
            }
          }
          replay(initial, state);
          return;
        }
        expect(state.corp.credits).toBe(initial.corp.credits);
        expect(opening.onScoreGainCredits).toBeUndefined();
        expect(opening.gainedCredits).toBeUndefined();
        expect(
          opening.resolvedEffects?.filter((e) => e.kind === "gain_credits") ??
            [],
        ).toHaveLength(0);
        const option = state.pendingChoice!.options.find(
          (o) => o.metadata?.amount === redirect,
        )!;
        state = applyChoices(state, "corp", [option.id]);
        const pool = gain - redirect,
          hosted = redirect * 2;
        expect(state.corp.credits).toBe(initial.corp.credits + pool);
        expect(
          state.cardInstances[firmId!]!.counters?.recurring_credit ?? 0,
        ).toBe(hosted);
        expect(state.pendingCorpCreditGainReplacement).toBeUndefined();
        replay(initial, state);
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(state, side).publicEvents.slice(-2);
          const start = events[0]!,
            end = events[1]!;
          const window = start.publicPayload.creditGainReplacement!.opened!;
          expect(window).toMatchObject({
            requestedCredits: gain,
            sourceDefinitionId: id,
          });
          expect(
            end.publicPayload.creditGainReplacement!.resolved,
          ).toMatchObject({
            ...window,
            poolCredits: pool,
            redirectedCredits: redirect,
            hostedCredits: hosted,
          });
          expect(end.publicPayload.gainedCredits).toBe(pool);
          const projection = chronicleSequencePresentation(events, cards);
          expect(projection.diagnostics).toEqual([]);
          for (const locale of ["de", "en", "fr"] as const) {
            const translate = translator(locale);
            const title = (event: typeof start) =>
              formatSemanticChronicleEvent(event, side, {
                translate,
                cardPresentationsById: cards,
              }).title;
            const facts = {
              subject: "",
              sourceKnown: "yes",
              source: cards[id].title,
              target: cards[541].title,
            };
            const body = (key: string, values: Record<string, number>) =>
              translate("details." + key, { ...facts, ...values }).replace(
                /^\s*:\s*/u,
                "",
              );
            if (id === 412) {
              const shown = translate("details.revealedCount", { count: 2 });
              expect(title(start)).toContain(shown);
              expect(title(projection.present(start))).toContain(shown);
            }
            expect(title(start)).toContain(
              body("creditGainChoiceOpened", { amount: gain }),
            );
            expect(title(start)).not.toContain(
              body("mergedGain", { amount: gain }),
            );
            expect(title(projection.present(start))).not.toContain(
              body("mergedGain", { amount: gain }),
            );
            expect(title(projection.present(end))).toContain(
              redirect
                ? body("creditGainRedirected", {
                    pool,
                    redirected: redirect,
                    hosted,
                  })
                : body("creditGainKept", { pool }),
            );
          }
        }
      },
    );
  }
  it.each([0, 1])(
    "discloses only the %i selected ICE when crediting the reveal",
    (count) => {
      const { state, agenda } = prepare(412, false);
      putCorpIceOnServer(state, "rd", 442);
      putCorpIceCopyOnServer(state, "rd", 442);
      const scored = apply(
        state,
        "corp",
        (a) => a.type === "score_agenda" && a.source === agenda,
      );
      const done = applyChoices(
        scored,
        "corp",
        scored.pendingChoice!.options.slice(0, count).map((o) => o.id),
      );
      const runner = getPlayerView(done, "runner");
      const ice = runner.servers.find((s) => s.id === "rd")!.ice;
      expect(ice.filter((c) => c.known)).toHaveLength(count);
      expect(
        ice.filter((c) => !c.known).every((c) => c.definitionId === undefined),
      ).toBe(true);
      const payload = runner.publicEvents.at(-1)!.publicPayload;
      expect(payload).toMatchObject({
        sourceDefinitionId: 412,
        revealedCount: count,
        gainedCredits: count,
      });
      expect(payload.publicRevealDefinitionIds).toBe(count ? "442" : "");
      replay(state, done);
    },
  );
  it("loses the whole pool below the threshold without opening an allocation", () => {
    const { state, agenda } = prepare(408, true);
    state.corp.credits = 11;
    const done = apply(
      state,
      "corp",
      (a) => a.type === "score_agenda" && a.source === agenda,
    );
    expect(done.corp.credits).toBe(0);
    expect(done.pendingChoice).toBeUndefined();
    expect(done.eventLog.at(-1)!.publicPayload.resolvedEffects).toContainEqual(
      expect.objectContaining({ kind: "lose_credits", amount: 11 }),
    );
    replay(state, done);
  });
  it.each([1, 12])(
    "reports the settled pool after forfeiting %i credits",
    (debt) => {
      const { state, agenda } = prepare(408, false);
      state.corp.credits = 12;
      state.actionEconomy = {
        ...state.actionEconomy,
        corpCreditForfeitDebt: { remaining: debt },
      };
      const done = apply(
        state,
        "corp",
        (a) => a.type === "score_agenda" && a.source === agenda,
      );
      const payload = done.eventLog.at(-1)!.publicPayload;
      expect(payload.onScoreGainCredits).toBe(12 - debt);
      expect(payload.resolvedEffects).toContainEqual(
        expect.objectContaining({ kind: "gain_credits", amount: 12 - debt }),
      );
      expect(done.corp.credits).toBe(24 - debt);
      replay(state, done);
    },
  );
});
