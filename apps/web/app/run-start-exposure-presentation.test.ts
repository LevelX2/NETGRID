import { afterEach, expect, it, vi } from "vitest";
import * as engineCards from "@netgrid/cards/engine";
import { applyMatchActionOffer, buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import type { PlayerView } from "@netgrid/shared";
import { createTranslator } from "use-intl/core";
import {
  untilItSmokesFixture,
  playUntilItSmokes,
} from "../../../packages/engine/src/test-fixtures/until-it-smokes-fixture";
import { addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { choicePromptPresentationLabel } from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

afterEach(() => vi.restoreAllMocks());
it.each([1, 4])(
  "carries price %s and actual target range through native/numbered offers and both DE/EN/FR chronicles",
  (price) => {
    const original = engineCards.engineCardByDefinitionId;
    vi.spyOn(engineCards, "engineCardByDefinitionId").mockImplementation(
      (id) => {
        const card = original(id);
        return id !== 679 || !card
          ? card
          : {
              ...card,
              engine: {
                ...card.engine,
                fortRunWindows: card.engine.fortRunWindows!.map((rule) =>
                  rule.kind === "expose_unrezzed_ice_at_run_start"
                    ? {
                        ...rule,
                        costs: rule.costs.map((cost) =>
                          cost.kind === "credit"
                            ? { ...cost, amount: price }
                            : cost,
                        ),
                      }
                    : rule,
                ),
              },
            };
      },
    );
    for (const count of [1, 2]) {
      const f = untilItSmokesFixture();
      const targets = [f.ice];
      const foreign = addRezzedCorpIceForTest(f.state, 465, "rd", "foreign");
      Object.assign(f.state.cardInstances[foreign]!, { rezzed: false, faceup: false });
      if (count === 2) {
        const id = addRezzedCorpIceForTest(f.state, 465, "hq", "second");
        f.state.cardInstances[id]!.rezzed = false;
        f.state.cardInstances[id]!.faceup = false;
        targets.push(id);
      }
      const state = playUntilItSmokes(f.state),
        view = getPlayerView(state, "runner"),
        choice = view.pendingChoice!,
        offered = buildMatchPlayerOffer(view).pendingChoice!;
      expect(choice.runnerRunStartExposure).toMatchObject({
        creditCost: price,
        minTargets: 1,
        maxTargets: count,
      });
      for (const shown of [choice, offered]) {
        expect(shown.runnerRunStartExposure?.serverId).toBe("hq");
        expect(shown.runnerRunStartExposure?.creditCost).toBe(price);
        expect(shown.runnerRunStartExposure?.minTargets).toBe(1);
        expect(shown.runnerRunStartExposure?.maxTargets).toBe(count);
        expect(shown.options.map((o) => o.metadata?.targetIcePosition).sort()).toEqual(targets.map((_,i) => i));
        expect(shown.options.every((o) => o.metadata?.targetServerId === "hq")).toBe(true);
      }
      expect(state.pendingChoice!.options.map((o) => o.value).sort()).toEqual(targets.slice().sort());
      expect(state.run?.approachedIceId).toBeUndefined();
      expect(state.run?.encounteredIceId).toBeUndefined();
      const offer = buildMatchPlayerOffer(view);
      const selected = offered.options.find((o) => o.metadata?.targetIcePosition === count - 1)!;
      const result = applyMatchActionOffer(state, {
        matchId: state.matchId, side: "runner",
        actionId: offer.legalActions.find((a) => a.type === "resolve_choice")!.actionId,
        clientKnownStateVersion: state.stateVersion, clientKnownMatchVersion: 0,
        idempotencyKey: "exposure-position",
        selectedChoices: { choiceId: offered.choiceId, selectedOptionIds: [selected.id] },
      });
      if (!result.ok) throw Error(result.error.message);
      expect(result.state.runner.credits).toBe(state.runner.credits - price);
      expect(result.state.cardInstances[f.lamps[0]!]!.maintenance).toBe(true);
      expect(result.state.run?.runId).toBe(state.run?.runId);
      expect(result.state.run?.encounteredIceId).toBeUndefined();
      const reviewed = getPlayerView(result.state,"runner");
      expect(reviewed.servers.find((s) => s.id === "hq")!.ice[count - 1]!.known).toBe(true);
      if (count === 2) expect(reviewed.servers.find((s) => s.id === "hq")!.ice[0]!.known).toBe(false);
      expect(reviewed.servers.find((s) => s.id === "rd")!.ice[0]!.known).toBe(false);
      expect(typeof offered.choiceId).toBe("number");
      expect(choice.prompt).toContain(`${price} Credit`);
      for (const locale of ["de", "en", "fr"] as const) {
        const messages = { de, en, fr }[locale];
        const label = choicePromptPresentationLabel(choice, locale);
        expect(label).toContain(`${price}`);
        expect(label).toContain(count === 1 ? "1" : "1–2");
        expect(
          choicePromptPresentationLabel(
            offered as unknown as NonNullable<PlayerView["pendingChoice"]>,
            locale,
          ),
        ).toBe(label);
        const translate = createTranslator({
          locale,
          messages,
          namespace: "Chronicle",
          onError: (error) => {
            throw error;
          },
        }) as unknown as ChronicleTranslate;
        for (const side of ["runner", "corp"] as const) {
          const event = getPlayerView(state, side).publicEvents.at(-1)!;
          expect(event.publicPayload).toMatchObject({
            runStartExposeCreditCost: price,
            runStartExposeMinTargets: 1,
            runStartExposeMaxTargets: count,
          });
          expect(JSON.stringify(event.publicPayload)).not.toContain(f.ice);
          const title = formatChronicleEvent(event, side, {
            translate,
            cardPresentationsById: {
              679: { title: "Exposure source" },
              692: { title: "Run event" },
            },
          }).title;
          expect(title).toContain(
            translate("details.runStartExposeOffered", {
              source: "Exposure source",
              server: locale === "fr" ? "QG" : "HQ",
              amount: price,
              count: count === 1 ? 1 : "1–2",
            }),
          );
        }
      }
    }
  },
);
it("rejects a missing structured price rather than printing a default", () => {
  const choice = getPlayerView(
    playUntilItSmokes(untilItSmokesFixture().state),
    "runner",
  ).pendingChoice!;
  delete choice.runnerRunStartExposure;
  expect(() => choicePromptPresentationLabel(choice, "de")).toThrow(
    "choice_run_start_exposure_presentation_missing",
  );
});
