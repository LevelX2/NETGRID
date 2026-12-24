import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerView,
} from "@netgrid/shared";
import { isConcealedRunnerResource } from "../../mechanics/concealed-runner-resource-state";
import { hiddenRunnerResourceSlotId } from "./hidden-card-slot";

/** Names a concealed card by its public slot; other values pass unchanged. */
export type ConcealedReferenceProjection = <T>(value: T) => T;

/**
 * Offers, choices and quotes are produced from the complete state and may bind
 * their target by CardInstanceId. Here they enter one player's view: an
 * opposing installed card that this view does not identify is named by the slot
 * under which the same view shows it. The Engine keeps resolving the private
 * binding from its own state, so no answer depends on the projected text.
 */
export function concealedReferenceProjection(
  state: GameState,
  viewer: PlayerView["side"],
  servers: PlayerView["servers"],
): ConcealedReferenceProjection {
  const slots = new Map<CardInstanceId, string>();
  if (viewer === "runner") {
    for (const fort of state.corp.servers) {
      const visible = servers.find((server) => server.id === fort.id);
      if (!visible) throw new Error("concealed_reference_fort_view_missing");
      const root =
        fort.id === "archives"
          ? (visible.archivesInstalledRoot ?? [])
          : visible.root;
      for (const [ids, cards] of [
        [fort.ice, visible.ice],
        [fort.root, root],
      ] as const) {
        if (ids.length !== cards.length)
          throw new Error("concealed_reference_slot_view_mismatch");
        ids.forEach((id, index) => {
          const card = cards[index]!;
          if (!card.known) slots.set(id, card.instanceId);
        });
      }
    }
  } else {
    for (const id of state.runner.rig.resources)
      if (isConcealedRunnerResource(state, id))
        slots.set(id, hiddenRunnerResourceSlotId(state, id));
  }
  if (slots.size === 0) return (value) => value;
  const reference = new RegExp(
    `(?<![A-Za-z0-9_])(?:${[...slots.keys()].map(escapeRegExp).join("|")})(?![A-Za-z0-9_])`,
    "g",
  );

  function project(value: unknown): unknown {
    if (typeof value === "string")
      return value.replace(reference, (id) => slots.get(id)!);
    if (typeof value !== "object" || value === null) return value;
    if (Array.isArray(value)) {
      const next = value.map(project);
      return next.some((entry, index) => entry !== value[index]) ? next : value;
    }
    let changed = false;
    const next: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      next[key] = project(entry);
      if (next[key] !== entry) changed = true;
    }
    return changed ? next : value;
  }
  return <T>(value: T) => project(value) as T;
}

/** The action ID is the Engine's own key and is returned verbatim. Producers
 * build it from public references only. */
export function projectOfferReferences(
  actions: LegalAction[],
  project: ConcealedReferenceProjection,
): LegalAction[] {
  return actions.map((action) => {
    const payload = project(action.payload);
    return payload === action.payload || payload === undefined
      ? action
      : { ...action, payload };
  });
}

export function projectChoiceReferences(
  choice: NonNullable<PlayerView["pendingChoice"]>,
  project: ConcealedReferenceProjection,
): NonNullable<PlayerView["pendingChoice"]> {
  return {
    ...choice,
    source: project(choice.source),
    options: choice.options.map((option) => ({
      ...project(option),
      id: option.id,
    })),
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
