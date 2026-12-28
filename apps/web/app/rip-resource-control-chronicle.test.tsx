import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { taggedResourceControlFixture } from "../../../tests/cards/resource-control/fixture";
import { testCardTitle } from "../../../tests/fixtures/card-title";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { presentation } from "../test-utils/chronicle-run-start";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import { formatChronicleEffectItems } from "./chronicle";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";

it.each(["de", "en", "fr"] as const)(
  "shows public dice, the actual discard and continued draw without disclosing Grip options in %s",
  locale => {
    const f = taggedResourceControlFixture(), cards = listPublicCardViews();
    const catalog = Object.fromEntries(cards.map(c => [c.cardDefinitionId, c]));
    const runnerChoice = getPlayerView(f.offered, "runner").pendingChoice!;
    expect(choicePromptPresentationLabel(runnerChoice, locale, catalog)).toContain({
      de: "Wähle eine Handkarte", en: "Choose one card from your grip", fr: "Choisissez une carte de votre main",
    }[locale]);
    const selected = runnerChoice.options.find(o => o.id === f.option)!.value as string;
    const target = f.next.cardInstances[selected]!.definitionId;
    const sources = [f.state.cardInstances[f.event]!.definitionId, ...f.sources.map(id => f.state.cardInstances[id]!.definitionId)];
    expect(sources).not.toContain(target);
    expect(f.offered.runnerDrawSequence!.drawnCardIds).toHaveLength(1);
    expect(f.next.runner.heap).toContain(selected);
    expect(f.next.runner.grip).not.toContain(selected);
    expect(f.next.runnerDrawSequence).toBeUndefined();
    expect(getPlayerView(f.offered, "corp").pendingChoice?.options ?? []).toHaveLength(0);
    const read = (actual: GameState, side: "corp" | "runner" | "observer") => side === "observer"
      ? actual.eventLog.filter(e => e.stateVersionAfter > f.state.stateVersion).map(e => spectatorEvent(projectEngineEventToPublicEvent(e)))
      : getPlayerView(actual, side).publicEvents.filter(e => e.stateVersionAfter > f.state.stateVersion);
    for (const actual of [f.offered, f.next]) {
      const replay = replayEvents(f.state, actual.eventLog.slice(f.state.eventLog.length));
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(actual));
      for (const side of ["corp", "runner", "observer"] as const) {
        const events = read(actual, side), view = presentation(cards, locale, side), t = view.translate;
        expect(read(replay.state, side)).toEqual(events);
        const effects = events.flatMap(e => e.publicPayload.resolvedEffects ?? []);
        expect(effects.filter(e => e.reason === "resource_control_runner_draw_die").map(e => e.dieRoll))
          .toEqual(actual === f.offered ? [2] : f.planned);
        expect(effects.filter(e => e.kind === "draw_cards" && e.side === "runner").map(e => e.amount))
          .toEqual(actual === f.offered ? [1] : [1, 2]);
        const discards = effects.filter(e => e.kind === "discard_cards");
        expect(discards).toMatchObject(actual === f.offered ? [] : [{
          amount: 1, sourceDefinitionId: 1304, cardDefinitionId: target, visibility: "public", side: "runner",
        }]);
        const known = new Set([...sources, ...(actual === f.next ? [target] : [])]);
        const ids = events.flatMap(publicChronicleCardDefinitionIds);
        if (actual === f.next) expect(ids).toContain(target);
        else expect(ids).not.toContain(target);
        const dieText = t("details.resourceControlPrivateDiscard", { source: testCardTitle(1304, locale), die: 2 });
        const text = t("effect.namedCardDiscardedBySource", {
          subject: t(side === "runner" ? "actor.you" : "actor.runner"),
          // The demo target is an untranslated test-set card with a canonical public title.
          source: testCardTitle(1304, locale), card: catalog[target]!.title,
        });
        for (const mode of ["simple", "medium", "full"] as const) {
          const visible = view.render(events, mode);
          expect(visible.split(dieText)).toHaveLength(2);
          expect(visible.split(text)).toHaveLength(actual === f.next ? 2 : 1);
          if (actual === f.next) {
            // Controlled display variant with a second independent public consequence.
            const extra = structuredClone(events.at(-1)!);
            const outcomes = extra.publicPayload.resolvedEffects!;
            const discard = outcomes.find(e => e.kind === "discard_cards")!;
            outcomes.push({ ...discard, effectId: Math.max(...outcomes.map(e => e.effectId)) + 1, reason: "independent_test_followup" });
            expect(view.render([...events.slice(0, -1), extra], mode).split(text)).toHaveLength(3);
          }
          for (const option of runnerChoice.options) {
            expect(visible).not.toContain(option.id);
            if (typeof option.value !== "string") continue;
            expect(visible).not.toContain(option.value);
            const definition = f.offered.cardInstances[option.value]!.definitionId;
            if (!known.has(definition)) {
              const labels = [catalog[definition]!.title, catalog[definition]!.localizations?.[locale]?.title];
              for (const label of labels) if (label) expect(visible).not.toContain(label);
            }
          }
        }
        if (actual === f.next) {
          for (const field of ["cardDefinitionId", "sourceDefinitionId", "amount", "side", "redactedKind"] as const) {
            const last = structuredClone(events.at(-1)!);
            const effect = last.publicPayload.resolvedEffects!.find(e => e.kind === "discard_cards")!;
            if (field === "amount") effect.amount = 2;
            else if (field === "redactedKind") effect.redactedKind = "installed_card";
            else delete effect[field];
            expect(() => withChroniclePresentationForTest(last, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, view.cardPresentationsById, t))
              .toThrow("chronicle_named_discard_result_missing");
          }
          const missingSource = { ...view.cardPresentationsById };
          delete missingSource[1304];
          expect(() => withChroniclePresentationForTest(events.at(-1)!, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, missingSource, t))
            .toThrow("chronicle_named_discard_result_missing");
        }
      }
    }
  },
);
