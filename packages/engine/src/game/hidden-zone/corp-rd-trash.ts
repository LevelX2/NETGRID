import { moveCard } from "../state/move-card";
import { settleArchiveServiceForTrash } from "../state/archive-service";
import type { GameState, Side } from "@netgrid/shared";

export function trashCorpRdTopFacedown(state: GameState, amount: number, actor: Side | "system") {
  if (
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    state.corp.rd.length < amount
  )
    throw Error("corp_rd_trash_invalid_amount");
  const trashed = state.corp.rd.slice(0, amount);
  for (const id of trashed) {
    const card = moveCard(state, id, { side: "corp", zone: "archives" }, { faceup: false, rezzed: false });
    settleArchiveServiceForTrash(state, card, actor);
  }
  return trashed;
}
