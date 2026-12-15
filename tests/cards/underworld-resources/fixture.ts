import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  restructuringFixture,
  restructuringCorpDeck,
} from "../fortress-restructuring/fixture";
type GameState = ReturnType<typeof restructuringFixture>["state"];
export const underworldResources = 1156;
export const underworldDeck = [
  ...restructuringCorpDeck,
  { cardId: underworldResources, quantity: 1 },
];
export function underworldFixture({
  credits = 6,
  prevention = false,
  targets = true,
} = {}) {
  const f = restructuringFixture({ credits, layers: 0, pressure: false });
  const s = f.state;
  const op = addCorpCardToHqForTest(s, underworldResources, "underworld-op");
  const add = (
    id: string,
    definitionId: number,
    zone: "rig" | "heap",
    faceup = true,
    kind: "resources" | "hardware" = "resources",
  ) => {
    const card: GameState["cardInstances"][string] = {
      instanceId: id,
      definitionId,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone },
      faceup,
      rezzed: faceup,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    s.cardInstances[id] = card;
    (zone === "rig" ? s.runner.rig[kind] : s.runner.heap).push(id);
    return id;
  };
  const unique = targets ? add("underworld-unique", 369, "rig") : undefined;
  const ordinary = add("underworld-ordinary", 373, "rig");
  const hidden = add("underworld-hidden", 54, "rig", false);
  const heap = targets ? add("underworld-heap-top", 155, "heap") : undefined;
  const otherHeap = targets
    ? add("underworld-heap-duplicate", 155, "heap")
    : undefined;
  if (prevention) add("underworld-protection", 211, "rig", false);
  return { ...f, op, unique, ordinary, hidden, heap, otherHeap };
}
