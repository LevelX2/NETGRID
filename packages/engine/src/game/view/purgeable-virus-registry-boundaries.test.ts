import { expect, it, vi } from "vitest";
import type { CardImplementationDefinition } from "../../card-implementations/types";
vi.mock("../../card-implementations/registry", async (importOriginal) => {
  const original =
    await importOriginal<
      typeof import("../../card-implementations/registry")
    >();
  const registry = original.CARD_IMPLEMENTATIONS;
  const gremlin = registry.find(
    (i) => i.virusCounter?.counterKind === "gremlin",
  )!;
  const label = (
    counterKind: "cam" | "chaos",
    publicLabel: string,
  ): CardImplementationDefinition =>
    ({
      cardDefinitionId: gremlin.cardDefinitionId,
      virusCounter: { counterKind, publicLabel },
    }) as CardImplementationDefinition;
  const scope = (
    kind: NonNullable<
      NonNullable<
        CardImplementationDefinition["virusCounter"]
      >["addOnSuccessfulRun"]
    >["counterScope"]["kind"],
  ): CardImplementationDefinition => ({
    ...gremlin,
    virusCounter: {
      ...gremlin.virusCounter!,
      addOnSuccessfulRun: {
        ...gremlin.virusCounter!.addOnSuccessfulRun!,
        counterScope: { kind },
      },
    },
  });
  // Synthetic registry-only perturbations, no claims about real card IDs or scopes.
  return {
    ...original,
    CARD_IMPLEMENTATIONS: [
      ...registry,
      label("cam", "Cam-Counter"),
      label("chaos", "Conflicting chaos"),
      scope("shared_corp_pool"),
      scope("source_card"),
      scope("attacked_server"),
      scope("chosen_fully_broken_ice"),
      scope("attacked_central_server_pool"),
    ],
  };
});
import { createGame } from "../../index";
import { CARD_IMPLEMENTATIONS } from "../../card-implementations/registry";
import { visibleCorpIdentityCard } from "./card-view";
import { maxHandSize } from "../../ability-engine/effective-values";

it("retains fallback, duplicate-label deduplication and conflicting-label error only for a displayed marker", () => {
  const s = createGame({
    matchId: "labels",
    seed: "labels",
    setupMode: "completed",
  });
  s.purgeableRunnerVirusCounters = { corp: { cam: 2, gremlin: 1, chaos: 0 } };
  const display = visibleCorpIdentityCard(s).counterDisplays ?? [];
  expect(
    display.filter((d) => d.counterType === "cam").map((d) => d.label),
  ).toEqual(["Cam-Counter"]);
  expect(display.find((d) => d.counterType === "gremlin")?.label).toBe(
    "Gremlin-Counter",
  );
  s.purgeableRunnerVirusCounters.corp!.chaos = 1;
  expect(() => visibleCorpIdentityCard(s)).toThrow(
    "Virus-Counter-Pool hat widersprüchliche CardSpec-Labels.",
  );
  s.purgeableRunnerVirusCounters.corp!.chaos = 0;
  expect(() => visibleCorpIdentityCard(s)).not.toThrow();
});
it("preserves every matching hand rule, separate shared groups, source-card counts and ignored other scopes", () => {
  const s = createGame({
    matchId: "scopes",
    seed: "scopes",
    setupMode: "completed",
  });
  s.corp.maxHandSize = 30;
  const gremlin = CARD_IMPLEMENTATIONS.find(
    (i) => i.virusCounter?.counterKind === "gremlin",
  )!;
  const first = s.runner.grip[0]!,
    second = s.runner.grip[1]!;
  // Synthetic physical instances with one source each; distinct from native setup.
  s.cardInstances[first] = {
    ...s.cardInstances[first]!,
    definitionId: gremlin.cardDefinitionId,
    counters: { virus: 1 },
  };
  s.cardInstances[second] = {
    ...s.cardInstances[second]!,
    definitionId: gremlin.cardDefinitionId,
    counters: { virus: 1 },
  };
  for (const n of [0, 1, 2, 4, 0]) {
    s.purgeableRunnerVirusCounters = {
      corp: { gremlin: n },
      servers: { hq: { gremlin: 20 } },
    };
    expect(maxHandSize(s, "corp")).toBe(30 - 2 * Math.floor(n / 2) - 1);
  }
  s.cardInstances[first]!.counters = { virus: -3 };
  expect(maxHandSize(s, "corp")).toBe(30); // floor only after summing clamped live source counts.
  s.cardInstances[second]!.counters = { virus: 4.9 };
  expect(maxHandSize(s, "corp")).toBe(28);
});
