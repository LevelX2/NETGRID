import { settleArchiveServiceForTrash } from "../state/archive-service";
import type { GameState, Side } from "@netgrid/shared";
import { mustInstance } from "../state/card-server-lookup";
import { removeFromAllZones } from "../state/zone-mutation";

export function trashCorpRdTopFacedown(state: GameState, amount: number, actor: Side | "system") {
  if (
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    state.corp.rd.length < amount
  )
    throw Error("corp_rd_trash_invalid_amount");
  const trashed = state.corp.rd.slice(0, amount);
  for (const id of trashed) {
    removeFromAllZones(state, id);
    state.corp.archives.push(id);
    state.cardInstances[id] = {
      ...mustInstance(state.cardInstances, id),
      faceup: false,
      rezzed: false,
      zone: { side: "corp", zone: "archives" },
    };
    settleArchiveServiceForTrash(state,state.cardInstances[id],actor);
  }
  return trashed;
}
