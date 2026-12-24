import { expect, it } from "vitest";
import { quoteInstalledCardActivationCost } from "./activated-installed-card-cost";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import { definitionFor } from "../game/state/card-server-lookup";
import { spendCredits } from "../game/state/economy-mutation";
import { trashCorpInstalledCardToArchives } from "../game/engine-runtime-internal/runtime-port-bindings";
import { moveCorpCardCopyToHq } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  CARD,
  fixture,
  offered,
} from "../../../../tests/chrysalid-matrix/berlin-city-grid/fixture";

it("requires a complete distribution after a local sacrifice for every distribution mode", () => {
  const deps = {
    definitionFor,
    spendCredits,
    trashCorpInstalledCardToArchives: (state, action, id) => {
      trashCorpInstalledCardToArchives(state, id, action);
      return { publicPayload: {} };
    },
  } as CardImplementationRuntimeDependencies;
  for (const targetCount of [1, 2]) {
    const f = fixture();
    const expectedTargets = [f.target];
    if (targetCount === 2) {
      f.state.corp.credits = 30;
      for (const definition of [573, 535]) {
        const id = moveCorpCardCopyToHq(f.state, definition);
        if (definition === 535) expectedTargets.push(id);
        f.state = apply(
          f.state,
          offered(
            f.state,
            "corp",
            (a) =>
              a.type === "install_card" &&
              a.source === id &&
              a.payload?.serverId === "r1",
          ),
        );
      }
    }
    const original = cardImplementationForDefinitionId(CARD)!.abilities!.find(
      (a) => a.kind === "activated",
    )!;
    if (original.kind !== "activated") throw Error("missing activated fixture");
    const action = offered(
      f.state,
      "corp",
      (a) => a.source === f.source && a.payload?.sacrificeCardId === f.source,
    );
    for (const distribution of [
      "single_target",
      "exactly_two_targets",
      "any_combination",
      "up_to_distinct_targets_one_each",
    ] as const) {
      const ability = {
        ...original,
        effects: [
          {
            kind: "distribute_advancement_counters" as const,
            amount: 2,
            target: "installed_advanceable_cards" as const,
            distribution,
            sameServerAsSource: true as const,
            visibility: "public" as const,
          },
        ],
      };
      const before = structuredClone(f.state);
      const quote = quoteInstalledCardActivationCost(
        deps,
        f.state,
        f.source,
        ability,
        action,
      )!;
      expect(quote.targets.map((target) => target.cardId).sort()).toEqual(
        distribution === "exactly_two_targets" && targetCount === 1
          ? []
          : [...expectedTargets].sort(),
      );
      expect(quote).toMatchObject({
        sourceCardId: f.source,
        sacrificedCardId: f.source,
        sourceServerId: "r1",
        actionId: action.actionId,
      });
      expect(f.state).toEqual(before);
      expect(f.state.corp.servers.find((s) => s.id === "r1")!.root).toContain(
        f.source,
      );
    }
  }
});
