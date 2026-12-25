import { readChoiceBindings } from "@netgrid/shared";
import type { CardInstanceId, GameState, PlayerView } from "@netgrid/shared";
import { isConcealedRunnerResource } from "../../mechanics/concealed-runner-resource-state";
import { publicInstallationOf } from "../state/public-installation";
import { visibleCorpCard } from "./card-view";
import {
  hiddenRunnerResourceSlotId,
  hiddenVisibleCardId,
} from "./hidden-card-slot";

/** Names a concealed card by its public slot; other values pass unchanged. */
export type ConcealedReferenceProjection = <T>(value: T, scope?: "board") => T;

/**
 * Offers, choices and quotes are produced from the complete state and may bind
 * their target by CardInstanceId. Here they enter one player's view: an
 * opposing installed card that this view does not identify is named by the slot
 * under which the same view shows it. The Engine binds answers to its own
 * options in the same version of the state.
 */
export function concealedReferenceProjection(
  state: GameState,
  viewer: PlayerView["side"],
  servers?: PlayerView["servers"],
): ConcealedReferenceProjection {
  const slots = new Map<CardInstanceId, string>();
  let observedInstallation = false;
  if (viewer === "runner") {
    for (const fort of state.corp.servers) {
      const visible = servers?.find((server) => server.id === fort.id);
      if (servers && !visible)
        throw new Error("concealed_reference_fort_view_missing");
      for (const area of ["ice", "root"] as const) {
        const ids = fort[area];
        const cards =
          visible &&
          (area === "root" && fort.id === "archives"
            ? (visible.archivesInstalledRoot ?? [])
            : visible[area]);
        if (cards && ids.length !== cards.length)
          throw new Error("concealed_reference_slot_view_mismatch");
        ids.forEach((id, index) => {
          // When binding an AI answer only the board targets are needed.
          const card = cards
            ? cards[index]!
            : visibleCorpCard(state, id, viewer, area, true);
          if (!card.known) slots.set(id, card.instanceId);
          else if (!card.rezzed && !card.faceup) {
            observedInstallation = true;
            slots.set(id, publicInstallationOf(state, id));
          }
        });
      }
    }
  } else {
    for (const id of state.runner.rig.resources)
      if (isConcealedRunnerResource(state, id))
        slots.set(id, hiddenRunnerResourceSlotId(state, id));
  }
  // Private special-zone visibility can be granted to the other side.
  if (state.specialZones) {
    for (const zone of [
      state.specialZones.setAside,
      state.specialZones.removedFromGame,
    ]) {
      for (const id of zone) {
        const card = state.cardInstances[id]!;
        if (
          card.owner !== viewer &&
          card.zone.side === "special" &&
          card.zone.visibility !== "public"
        )
          slots.set(id, hiddenVisibleCardId(state, id));
      }
    }
  }
  const accessed = state.run?.accessedCardId;
  if (viewer === "runner" && accessed && !slots.has(accessed)) {
    const zone = state.cardInstances[accessed]?.zone.zone;
    if (zone === "hq" || zone === "rd" || zone === "archives")
      slots.set(accessed, "current-access");
  }
  // Inspection positions are local to the offered list, never the hidden pile.
  function inspection(id: unknown, role: string) {
    if (typeof id !== "string" || slots.has(id)) return;
    const card = state.cardInstances[id];
    if (
      card &&
      card.owner !== viewer &&
      ["hq", "rd", "grip", "stack"].includes(card.zone.zone)
    )
      slots.set(id, role);
  }
  const choice =
    state.pendingChoice?.side === viewer ? state.pendingChoice : undefined;
  inspection(choice?.sourceCardInstanceId, "inspection-source");
  choice?.options.forEach((option, index) => {
    const role = "inspection-" + (index + 1);
    inspection(option.value, role);
    inspection(option.metadata?.targetCardInstanceId, role);
    inspection(
      option.metadata?.sourceCardInstanceId,
      "inspection-source-" + (index + 1),
    );
  });
  // Some reviews carry a list in the source and only a "done" option.
  if (choice) {
    const revealed =
      viewer === "runner"
        ? readChoiceBindings(
            choice.source,
            "successful_run.gypsy_rd_reveal",
            "card_implementation.agenda_purge_runner_review",
          )?.revealedCardIds
        : readChoiceBindings(
            choice.source,
            "p3_38.revealed_stack_program_install_corp_review",
          )?.topCardIds;
    revealed?.forEach((id, i) => inspection(id, "revealed-" + (i + 1)));
  }
  if (slots.size === 0) return (value) => value;
  const reference = new RegExp(
    `(?<![A-Za-z0-9])(?:${[...slots.keys()]
      .sort((a, b) => b.length - a.length)
      .map(escapeRegExp)
      .join("|")})(?![A-Za-z0-9])`,
    "g",
  );

  function project(value: unknown): unknown {
    if (typeof value === "string")
      return (
        slots.get(value) ?? value.replace(reference, (id) => slots.get(id)!)
      );
    if (typeof value !== "object" || value === null) return value;
    if (Array.isArray(value)) {
      const next = value.map(project);
      return next.some((entry, index) => entry !== value[index]) ? next : value;
    }
    const record = value as Record<string, unknown>;
    let next: Record<string, unknown> | undefined;
    for (const key of Object.keys(record)) {
      const entry = project(record[key]);
      if (entry !== record[key]) (next ??= { ...record })[key] = entry;
    }
    return next ?? value;
  }
  // Ordinary face-down slots are already bound on the board. Only a known
  // installation can carry a physical ID in its card or post-rez quote.
  return <T>(value: T, scope?: "board") =>
    scope === "board" && !observedInstallation ? value : (project(value) as T);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
