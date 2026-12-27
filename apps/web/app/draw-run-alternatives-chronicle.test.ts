import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, toPublicEventForSide } from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import {
  fixture,
  activation,
  apply,
  choose,
  chooseCards,
} from "../../../tests/maintenance-window/shift-planner/fixture";
import {
  apply as execute,
  applyChoices,
  onrV1Game,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { cardSpec as planner } from "../../../packages/cards/src/specs/maintenance-window/mw_c31_shift-planner.card-spec";
import { cardSpec as cashout } from "../../../packages/cards/src/specs/maintenance-window/mw_r24_cashout.card-spec";

const reorder = planner.engine.abilities[0]!.effects[0]!;
const reward =
  cashout.engine.abilities[0]!.effects[0]!.successfulRunRunnerCreditGain;
const messages = { de, en, fr };
function context(locale: keyof typeof messages) {
  return {
    translate: createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate,
    cardPresentationsById: Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    ),
  };
}
function event(state: GameState, viewer: Side) {
  return toPublicEventForSide(state.eventLog.at(-1)!, viewer);
}
it.each(["de", "en", "fr"] as const)(
  "shows the actual private reorder and draw, including replacement continuation, in %s",
  (locale) => {
    const c = context(locale),
      source = c.cardPresentationsById[683]!.title;
    for (const replacement of [false, true])
      for (const viewer of ["corp", "runner"] as const) {
        const f = fixture(replacement),
          rd = f.state.corp.rd.slice(0, reorder.maxLookCount),
          subject = c.translate(viewer === "corp" ? "actor.you" : "actor.corp");
        let state = apply(f.state, activation(f.state, f.source));
        const order = [...rd].reverse();
        expect(getPlayerView(state, "corp").pendingChoice?.options.map(o => o.value)).toEqual(rd);
        expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
        if (viewer === "runner")
          for (const id of rd) expect(JSON.stringify(event(state, viewer))).not.toContain(id);
        expect(shouldSuppressChronicleEventItem(event(state, viewer))).toBe(
          false,
        );
        expect(
          formatChronicleEvent(event(state, viewer), viewer, c).title,
        ).toBe(c.translate("details.rdReorderStarted", { subject, source }));
        state = chooseCards(state, order);
        const afterOrder = event(state, viewer);
        expect(shouldSuppressChronicleEventItem(afterOrder)).toBe(false);
        expect(formatChronicleEvent(afterOrder, viewer, c).title).toBe(
          c.translate(
            replacement
              ? "details.rdReorderDrawPending"
              : "details.rdReorderDrawResolved",
            {
              subject,
              source,
              count: rd.length,
              drawn: replacement ? 0 : reorder.drawCount,
            },
          ),
        );
        if (viewer === "runner")
          for (const id of rd)
            expect(JSON.stringify(afterOrder)).not.toContain(id);
        if (replacement) {
          expect(state.corp.hq).toEqual(f.state.corp.hq);
          expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
          expect(state.pendingChoice?.options.map(o => o.value)).toEqual(order.slice(0, 2));
          const bottom = order[1]!;
          const selected = state.pendingChoice!.options.find(o => o.value === bottom)!;
          state = choose(state, selected.id);
          expect(state.corp.rd.at(-1)).toBe(bottom);
          expect(state.corp.hq.at(-1)).toBe(order[0]);
          expect(state.corp.hq).not.toContain(bottom);
          const completed = event(state, viewer);
          if (viewer === "runner")
            for (const id of rd) expect(JSON.stringify(completed)).not.toContain(id);
          expect(shouldSuppressChronicleEventItem(completed)).toBe(false);
          const extra = c.translate("details.drawFromSource", { amount: 1, source: c.cardPresentationsById[29]!.title });
          const arranged = c.translate("details.rdReorderCompleted", { source, count: rd.length });
          const draw = c.translate("details.strategicPlanning", {
            subject, count: 2, base: reorder.drawCount, extra, net: reorder.drawCount,
          });
          expect(formatChronicleEvent(completed, viewer, c).title).toBe(`${arranged} · ${draw}`);
        } else {
          expect(state.corp.hq.at(-1)).toBe(order[0]);
          expect(state.corp.rd.slice(0, order.length - 1)).toEqual(order.slice(1));
        }
        expect(state.corp.hq).toHaveLength(f.state.corp.hq.length + 1);
        expect(state.pendingChoice).toBeUndefined();
      }
  },
);

it.each(["de", "en", "fr"] as const)(
  "shows the real access-or-credit offer and both public results in %s",
  (locale) => {
    const c = context(locale),
      source = c.cardPresentationsById[681]!.title;
    for (const option of ["access", "gain_credits"])
      for (const viewer of ["runner", "corp"] as const) {
        let state = toRunnerTurn(
          onrV1Game(`chronicle-credit-${option}-${viewer}`),
        );
        const id = "credit-alternative-event";
        state.runner.grip.push(id);
        state.cardInstances[id] = {
          instanceId: id,
          definitionId: 681,
          owner: "runner",
          controller: "runner",
          zone: { side: "runner", zone: "grip" },
          faceup: false,
          rezzed: false,
          advancementCounters: 0,
          strengthModifier: 0,
        };
        state.runner.credits = 12;
        const afterPayment =
          state.runner.credits -
          cashout.engine.characteristics.playCost.credits;
        state = execute(
          state,
          "runner",
          (a) =>
            a.type === "play_event" &&
            a.source === id &&
            a.payload?.serverId === "hq",
        );
        for (let n = 0; !state.pendingChoice && n < 8; n++)
          state = execute(
            state,
            state.activeSide,
            (a) => a.type === "continue_run",
          );
        expect(state.pendingChoice?.source).toContain(
          "successful_run.credit_gain_replacement:",
        );
        const subject = c.translate(
          viewer === "runner" ? "actor.you" : "actor.runner",
        );
        const opened = event(state, viewer);
        expect(shouldSuppressChronicleEventItem(opened)).toBe(false);
        expect(formatChronicleEvent(opened, viewer, c).title).toBe(
          c.translate("details.successfulRunCreditChoice", {
            subject,
            source,
            server: locale === "fr" ? "QG" : "HQ",
            amount: reward,
          }),
        );
        expect(state.runner.credits).toBe(afterPayment);
        state = applyChoices(state, "runner", [option]);
        const resolved = event(state, viewer);
        expect(shouldSuppressChronicleEventItem(resolved)).toBe(false);
        expect(formatChronicleEvent(resolved, viewer, c).title).toBe(
          c.translate(
            option === "access"
              ? "details.successfulRunCreditAccess"
              : "details.successfulRunCreditTaken",
            { subject, source, server: locale === "fr" ? "QG" : "HQ", amount: reward },
          ),
        );
        expect(state.runner.credits).toBe(
          afterPayment + (option === "access" ? 0 : reward),
        );
      }
  },
);
