import { afterEach, expect, it, vi } from "vitest";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import type { SearchStackToGripEffectImplementation } from "../../../packages/cards/src/engine/definition-effect-contracts";
import { getPlayerView } from "../../../packages/engine/src/index";
import {
  fixture,
  play,
  choose,
  installOption,
  apply,
  offer,
  assertReplay,
} from "./fixture";

const override = vi.hoisted(() => ({
  sourceId: 0,
  effect: undefined as SearchStackToGripEffectImplementation | undefined,
}));
vi.mock("../../../packages/cards/src/engine/index", async (original) => {
  const actual =
    await original<typeof import("../../../packages/cards/src/engine/index")>();
  return {
    ...actual,
    engineCardByDefinitionId: (id: number) => {
      const card = actual.engineCardByDefinitionId(id);
      if (!card || id !== override.sourceId || !override.effect) return card;
      return {
        ...card,
        engine: {
          ...card.engine,
          abilities: card.engine.abilities?.map((a) => ({
            ...a,
            effects: a.effects?.map((e) =>
              e.kind === "search_stack_to_grip" ? override.effect! : e,
            ),
          })),
        },
      };
    },
    cardSpecImplementationById: (id: number) => {
      const card = actual.cardSpecImplementationById(id);
      if (!card || id !== override.sourceId || !override.effect) return card;
      return {
        ...card,
        abilities: card.abilities?.map((a) => ({
          ...a,
          effects: a.effects?.map((e) =>
            e.kind === "search_stack_to_grip" ? override.effect! : e,
          ),
        })),
      };
    },
  };
});
afterEach(() => {
  vi.restoreAllMocks();
  override.sourceId = 0;
  override.effect = undefined;
});
const filters = [
  "hardware",
  "program",
  "non_icebreaker_program",
  "any_card",
] as const;

it.each(
  filters.flatMap((filter) =>
    ["on_play", "activated"].map((path) => ({ filter, path })),
  ),
)(
  "preserves independent search parameters for $filter through $path",
  ({ filter, path }) => {
    const sourceId = path === "on_play" ? 1247 : 661;
    const original = registry.cardImplementationForDefinitionId;
    let effect: SearchStackToGripEffectImplementation;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const card = original(id);
        return id !== sourceId || !card || !card.abilities
          ? card
          : {
              ...card,
              abilities: card.abilities.map((ability) => ({
                ...ability,
                ...(ability.effects
                  ? {
                      effects: ability.effects.map((e) =>
                        e.kind === "search_stack_to_grip" ? effect : e,
                      ),
                    }
                  : {}),
              })),
            };
      },
    );
    for (const optional of [false, true])
      for (const revealToCorp of [false, true])
        for (const installFoundCard of [false, true]) {
          effect = {
            kind: "search_stack_to_grip",
            filter,
            revealToCorp,
            shuffleAfterwards: true,
            visibility: "hidden_info_barrier",
            ...(optional ? { optional: true } : {}),
            ...(installFoundCard ? { installFoundCard: true } : {}),
          };
          override.sourceId = sourceId;
          override.effect = effect;
          let initial = fixture(20);
          initial.cardInstances.prep!.definitionId = sourceId;
          if (filter === "program" || filter === "non_icebreaker_program")
            initial.cardInstances.found!.definitionId = 224;
          if (path === "activated") {
            initial.runner.clicks = 2;
            initial = apply(
              initial,
              offer(
                initial,
                "runner",
                (a) => a.type === "install_card" && a.source === "prep",
              ),
            );
          }
          const searched =
            path === "on_play"
              ? play(initial)
              : apply(
                  initial,
                  offer(
                    initial,
                    "runner",
                    (a) =>
                      a.type === "activated_card_ability" &&
                      a.source === "prep",
                  ),
                );
          // Playing the preparation spends an action; Ariadne's Thread is
          // activated by trashing its installed source without another action.
          expect(searched.runner.clicks).toBe(
            initial.runner.clicks - (path === "on_play" ? 1 : 0),
          );
          if (path === "activated") {
            expect(searched.runner.heap).toContain("prep");
            if (revealToCorp && installFoundCard) {
              const opened = getPlayerView(searched, "corp").publicEvents.at(
                -1,
              )!.publicPayload;
              expect(opened.revealedSearchActivationPaidCredits).toBe(0);
              expect(opened.publicRevealDefinitionId).toBeUndefined();
              expect(opened.chronicleParts).toMatchObject([
                {
                  sourceDefinitionId: sourceId,
                  status: "open",
                  receipt: { phase: "opened" },
                },
              ]);
            }
          }
          expect(searched.pendingChoice?.minSelections).toBe(optional ? 0 : 1);
          let state = choose(searched, ["card_found"]);
          expect(state.runner.grip).toContain("found");
          expect(state.randomCounter).toBeGreaterThan(searched.randomCounter);
          const reveal = getPlayerView(state, "corp").publicEvents.at(-1)!
            .publicPayload.publicRevealDefinitionId;
          expect(reveal).toBe(
            revealToCorp
              ? initial.cardInstances.found!.definitionId
              : undefined,
          );
          if (installFoundCard) {
            expect(
              state.pendingChoice?.options.every((o) => o.value === "found"),
            ).toBe(true);
            state = choose(state, [installOption(state, "found")]);
            expect([
              ...state.runner.rig.programs,
              ...state.runner.rig.hardware,
            ]).toContain("found");
          } else {
            expect(state.pendingChoice).toBeUndefined();
            expect(state.pendingRunnerDrawInstall).toBeUndefined();
          }
          expect(state.runner.clicks).toBe(searched.runner.clicks);
          assertReplay(initial, state);
        }
  },
);
