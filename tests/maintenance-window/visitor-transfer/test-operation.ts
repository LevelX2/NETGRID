import type { CardSpec } from "../../../packages/cards/src";
// No live MW operation combines a previous run with a fixed transfer.
// Bind a test-only variant before building the registry, so quoting and
// execution see the same CardSpec. The actual MW-C36 is an asset.
export function transferOperation({
  cardSpec: operationSpec,
}: typeof import("../../../packages/cards/src/specs/maintenance-window/mw_c690_security-pays.card-spec")) {
  const variant: CardSpec = {
    ...operationSpec,
    engine: {
      ...operationSpec.engine,
      abilities: [
        {
          ...operationSpec.engine.abilities[0]!,
          condition: {
            kind: "all_of",
            conditions: [
              { kind: "runner_attempted_run_last_turn", minimumRuns: 1 },
              { kind: "credit_pool_at_least", side: "runner", amount: 2 },
            ],
          },
          effects: [
            {
              kind: "lose_credits",
              recipient: "runner",
              amount: 2,
              visibility: "public",
            },
            {
              kind: "gain_credits",
              recipient: "corp",
              amount: 2,
              visibility: "public",
            },
          ],
        },
      ],
    },
  };
  return { cardSpec: variant };
}
