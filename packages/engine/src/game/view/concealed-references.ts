import {
  ACCESSED_AGENDA_PROGRAM_INSTALL_ACTION_ID,
  bindChoiceSource,
  formatAccessProgramInstallRoute,
  parseAccessProgramInstallRoute,
  readChoiceBindings,
  readCompleteChoiceBindings,
} from "@netgrid/shared";
import type { GameState, PlayerView } from "@netgrid/shared";
import { publicCardReferences } from "./public-card-references";
import { visibleCorpCard } from "./card-view";

/** Names opposing copies by their position or the current interaction. */
export type ConcealedReferenceProjection = <T>(value: T) => T;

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
  publicTable = false,
): ConcealedReferenceProjection {
  const slots = publicCardReferences(state, publicTable ? undefined : viewer);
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
        });
      }
    }
  }
  const accessed = state.run?.accessedCardId;
  if (
    (viewer === "runner" || publicTable) &&
    accessed &&
    !slots.has(accessed)
  ) {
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

  // This route is an encoded choice field, not arbitrary text. Rebuild only
  // its nested target from the same existing public slot map as the outer
  // binding. Native state and replay bytes remain unchanged.
  let projectedAccessMemorySource: string | undefined;
  if (
    choice &&
    readChoiceBindings(choice.source, "runner.program_install_memory")?.kind ===
      "access"
  ) {
    const binding = readCompleteChoiceBindings(
      choice.source,
      "runner.program_install_memory",
    );
    const route =
      binding && parseAccessProgramInstallRoute(binding.originalChoiceSource);
    const target = binding && slots.get(binding.targetCardId);
    if (
      viewer !== "runner" ||
      !binding ||
      binding.kind !== "access" ||
      !route ||
      route.cardId !== binding.targetCardId ||
      binding.targetCardId !== state.run?.accessedCardId ||
      binding.originalChoiceId !== ACCESSED_AGENDA_PROGRAM_INSTALL_ACTION_ID ||
      !target
    )
      throw Error("access_program_install_memory_projection_invalid");
    projectedAccessMemorySource = bindChoiceSource(
      "runner.program_install_memory",
      {
        ...binding,
        originalChoiceSource: formatAccessProgramInstallRoute(
          target,
          route.memoryCost,
        ),
      },
    );
  }

  if (slots.size === 0) return (value) => value;
  // Readable instance IDs can contain a copy suffix (for example c135_4),
  // while wrappers such as card_c135 use the same underscore delimiter.
  // Match complete known physical identities longest-first, including own
  // cards, so a shorter opposing reference cannot rewrite a different card.
  const physicalIds = new Set([
    ...Object.keys(state.cardInstances),
    ...slots.keys(),
  ]);
  const reference = new RegExp(
    `(?<![A-Za-z0-9])(?:${[...physicalIds]
      .sort((a, b) => b.length - a.length)
      .map(escapeRegExp)
      .join("|")})(?![A-Za-z0-9])`,
    "g",
  );

  let shortestSlotId = Infinity;
  for (const id of slots.keys())
    shortestSlotId = Math.min(shortestSlotId, id.length);
  const replaceId = (id: string) => slots.get(id) ?? id;

  function project(value: unknown): unknown {
    if (typeof value === "string") {
      const source =
        value === choice?.source && projectedAccessMemorySource
          ? projectedAccessMemorySource
          : value;
      if (source.length < shortestSlotId) return source;
      const direct = slots.get(source);
      if (direct !== undefined) return direct;
      // Most fields contain no card reference. Use the same longest-first
      // expression for the check and the replacement, from the start of
      // each field even when the previous field had a match.
      reference.lastIndex = 0;
      if (!reference.test(source)) return source;
      return source.replace(reference, replaceId);
    }
    if (typeof value !== "object" || value === null) return value;
    if (Array.isArray(value)) {
      const next = value.map(project);
      return next.some((entry, index) => entry !== value[index]) ? next : value;
    }
    const record = value as Record<string, unknown>;
    let next: Record<string, unknown> | undefined;
    for (const key of Object.keys(record)) {
      if (key === "deckMetadata" || key === "title" || key === "sourceTitle")
        continue;
      const entry = project(record[key]);
      const name = slots.get(key) ?? key;
      if (name !== key || entry !== record[key]) {
        next ??= { ...record };
        if (name !== key) delete next[key];
        next[name] = entry;
      }
    }
    return next ?? value;
  }
  return <T>(value: T) => project(value) as T;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
