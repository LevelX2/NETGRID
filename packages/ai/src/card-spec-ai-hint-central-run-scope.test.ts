import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { expect, it } from "vitest";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";
import { AI_HINTS_BY_CARD } from "./ai-hints";
const entry = listPlanningCardsWithFacts().find((e) => e.facts.id === 701)!;
it.each([
  [["hq"], 3, ["hq"], ["multiaccess_hq"]],
  [["rd"], 3, ["rnd"], ["multiaccess_rnd"]],
  [["hq", "rd"], 3, ["hq", "rnd"], ["multiaccess_hq", "multiaccess_rnd"]],
  [["hq", "rd"], 1, [], []],
] as const)(
  "keeps chosen central servers independent of access count: %j / %i",
  (servers, count, scopes, roles) => {
    const { planningAnnotations, ...basePlanning } = entry.planning;
    const planning = {
      ...basePlanning,
      engine: {
        ...basePlanning.engine,
        abilities: basePlanning.engine.abilities!.map((a) => ({
          ...a,
          effects: a.effects.map((e) =>
            e.kind === "make_run"
              ? {
                  ...e,
                  target: {
                    kind: "chosen_server" as const,
                    allowedServers: [...servers],
                  },
                  accessCount: count,
                }
              : e,
          ),
        })),
      },
    };
    const h = deriveCardSpecAiHint({ ...entry, planning });
    expect(
      h.effects
        ?.filter((e) => e.kind === "multiaccess")
        .map((e) => e.scope)
        .sort(),
    ).toEqual([...scopes].sort());
    expect(h.roles?.filter((r) => r.startsWith("multiaccess_")).sort()).toEqual(
      [...roles].sort(),
    );
    for (const e of h.effects?.filter((e) => e.kind === "multiaccess") ?? [])
      expect(e.amount).toBe(count - 1);
  },
);
it("carries declared central multiaccess into generated and deck-visible program roles", () => {
  const generated = AI_HINTS_BY_CARD.get(701)!;
  expect(generated.roles).toEqual(
    expect.arrayContaining(["multiaccess_hq", "multiaccess_rnd"]),
  );
  expect(
    generated.effects
      ?.filter((e) => e.kind === "multiaccess")
      .map((e) => e.scope)
      .sort(),
  ).toEqual(["hq", "rnd"]);
});
