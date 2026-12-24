import { hiddenTwin } from "@netgrid/engine/test-fixtures/hidden-information-twin";
import type { CardInstanceId, GameState, Side } from "@netgrid/shared";

export type HiddenStateVariant = {
  name: string;
  state: GameState;
  /** Only a changed seed may change the one-way variation key. */
  changesSeed: boolean;
};

/** Positions that the acting side cannot tell apart from the given one. Each
 * variant changes the authoritative state and nothing the side may know. */
export function hiddenStateVariants(
  state: GameState,
  actor: Side,
): HiddenStateVariant[] {
  const variant = (
    name: string,
    change: (next: GameState) => void,
    changesSeed = false,
  ): HiddenStateVariant => {
    const next = structuredClone(state);
    change(next);
    return { name, state: next, changesSeed };
  };
  return [
    variant("opponent hand", (next) => {
      const { hand, deck } = hiddenZones(next, actor);
      const held = next.cardInstances[hand[0]!]!;
      const other = deck
        .map((id) => next.cardInstances[id]!)
        .find((card) => card.definitionId !== held.definitionId);
      if (!other) throw new Error("hidden_hand_variant_missing");
      [held.definitionId, other.definitionId] = [
        other.definitionId,
        held.definitionId,
      ];
    }),
    ...concealedInstallationVariants(state, actor),
    variant("opponent deck order", (next) => {
      hiddenZones(next, actor).deck.reverse();
    }),
    variant("own deck order", (next) => {
      hiddenZones(next, actor === "corp" ? "runner" : "corp").deck.reverse();
    }),
    variant("recorded state hashes", (next) => {
      next.eventLog = next.eventLog.map((event, index) => ({
        ...event,
        stateHashAfter: `fnv1a:${(0xabc00000 + index).toString(16)}`,
      }));
    }),
    variant(
      "match seed",
      (next) => {
        next.seed = `${next.seed}-other`;
      },
      true,
    ),
  ];
}

/** Every concealed installation and one other card from the deck change places
 * completely, instance and history included. A value that an earlier transition
 * derived from the instance stays in the history, so the installation itself
 * is compared separately. */
function concealedInstallationVariants(
  state: GameState,
  actor: Side,
): HiddenStateVariant[] {
  if (actor === "corp") return [];
  const published = JSON.stringify(
    state.eventLog.map((event) => event.publicPayload),
  );
  const unnamed = (id: CardInstanceId) => !published.includes(`"${id}"`);
  return state.corp.servers
    .flatMap((server) => [...server.ice, ...server.root])
    .filter((id) => !state.cardInstances[id]!.rezzed && unnamed(id))
    .flatMap((installed) => {
      const other = state.corp.rd.find(
        (id) =>
          unnamed(id) &&
          state.cardInstances[id]!.definitionId !==
            state.cardInstances[installed]!.definitionId,
      );
      return other
        ? [
            {
              name: `concealed installation ${installed}`,
              state: hiddenTwin(state, installed, other),
              changesSeed: false,
            },
          ]
        : [];
    });
}

function hiddenZones(
  state: GameState,
  actor: Side,
): { hand: CardInstanceId[]; deck: CardInstanceId[] } {
  return actor === "corp"
    ? { hand: state.runner.grip, deck: state.runner.stack }
    : { hand: state.corp.hq, deck: state.corp.rd };
}
