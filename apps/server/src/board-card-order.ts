import { CARD_DEFINITIONS_BY_ID } from "@netgrid/engine";
import type {
  BoardCardOrder,
  BoardCardOrders,
  BoardCardOrderSubmission,
  BoardCardZone,
  GameState,
  Side,
} from "@netgrid/shared";

const rigZones = ["program", "hardware", "resource"] as const;
type Row = Side | (typeof rigZones)[number];
type StoredOrder = { revision: number; instanceIds: string[] };
export type StoredCardOrders = Partial<Record<Row, StoredOrder>>;

function rowFor(side: Side, zone: BoardCardZone): Row {
  return zone === "hand" ? side : zone;
}

// Same physical zones and host rule as visibleRunnerRig / groupRunnerRigCards.
// Only the top level is movable. A host and its entire subtree occupy one slot.
function rowIds(state: GameState, row: Row): string[] {
  if (row === "corp") return state.corp.hq;
  if (row === "runner") return state.runner.grip;
  const { programs, hardware, resources } = state.runner.rig;
  const ids =
    row === "resource" ? resources : row === "program" ? programs : hardware;
  return ids.filter((id) => {
    const instance = state.cardInstances[id]!;
    // An agenda installed as a program still appears under its printed
    // type in the board's separate "other" group.
    if (CARD_DEFINITIONS_BY_ID[instance.definitionId]!.type !== row)
      return false;
    const host = instance.hostedOn;
    return (
      !host ||
      !(
        programs.includes(host) ||
        hardware.includes(host) ||
        resources.includes(host)
      )
    );
  });
}

function positionsFor(ids: string[], order: StoredOrder): BoardCardOrder {
  const index = new Map(ids.map((id, i) => [id, i]));
  if (
    index.size !== order.instanceIds.length ||
    new Set(order.instanceIds).size !== index.size
  )
    throw new Error("invalid_board_card_order");
  const positions = order.instanceIds.map((id) => {
    const position = index.get(id);
    if (position === undefined)
      throw new Error("invalid_board_card_membership");
    return position;
  });
  return { revision: order.revision, positions };
}

// Never project an instance ID or a shared revision for the two private hands.
export function visibleCardOrders(
  state: GameState,
  orders: StoredCardOrders,
  side: Side,
): BoardCardOrders {
  const result: BoardCardOrders = {};
  for (const zone of ["hand", ...rigZones] as const) {
    const row = rowFor(side, zone);
    const order = orders[row];
    if (order) result[zone] = positionsFor(rowIds(state, row), order);
  }
  return result;
}

export function changeCardOrder(
  state: GameState,
  orders: StoredCardOrders,
  side: Side,
  { zone, revision, instanceIds }: BoardCardOrderSubmission,
): BoardCardOrder | undefined {
  if (zone !== "hand" && (side !== "runner" || !rigZones.includes(zone)))
    return;
  const row = rowFor(side, zone);
  if (revision !== (orders[row]?.revision ?? 0)) return;
  const ids = rowIds(state, row);
  if (
    ids.length < 2 ||
    instanceIds.length !== ids.length ||
    new Set(instanceIds).size !== ids.length ||
    ids.some(
      (id) =>
        state.cardInstances[id]!.owner !== side || !instanceIds.includes(id),
    )
  )
    return;
  const order = { revision: revision + 1, instanceIds: [...instanceIds] };
  const visible = positionsFor(ids, order);
  orders[row] = order;
  return visible;
}

// Run on every transition, including individual steps inside an AI batch.
// An instance leaving a row loses its slot even if it reappears later.
export function advanceCardOrders(
  record: { gameState: GameState; cardOrders?: StoredCardOrders },
  next: GameState,
) {
  for (const row of ["corp", "runner", ...rigZones] as const) {
    const order = record.cardOrders?.[row];
    const previous = order?.instanceIds ?? rowIds(record.gameState, row);
    const ids = rowIds(next, row);
    const added = new Set(ids);
    const kept = previous.filter((id) => added.delete(id));
    const instanceIds = [...kept, ...added];
    if (
      order &&
      instanceIds.length === previous.length &&
      instanceIds.every((id, i) => id === previous[i])
    )
      continue;
    if (!order && instanceIds.every((id, i) => id === ids[i])) continue;
    record.cardOrders ??= {};
    record.cardOrders[row] = {
      instanceIds,
      revision: (order?.revision ?? 0) + 1,
    };
  }
}
