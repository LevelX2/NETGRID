import {
  isCardDefinitionId,
  isRemoteServerId,
  isRunId,
  type RezzedIceRewindReceipt,
  type CardDefinitionId,
  type PublicGameEvent,
} from "@netgrid/shared";
import type { EventDetailContext } from "./event-detail-context";
import { chronicleServerLabel } from "./chronicle-public-location";

const record = (value: unknown): Record<string, unknown> | undefined =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
const position = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

/** Validate the native contract once for all presentation consumers. No legacy
 * boolean aliases can prove that a choice was completed. */
export function readRunRewind(
  event: PublicGameEvent,
): RezzedIceRewindReceipt | "invalid" | undefined {
  const payload = event.publicPayload;
  const action = payload.actionType ?? event.type;
  const hasLegacy =
    [
      "rezzedIceRewindDieRoll",
      "rezzedIceRewindChoiceOpened",
      "rezzedIceRewindChoice",
      "vacuumLinkDieRoll",
    ].some((key) => payload[key] !== undefined) ||
    (Array.isArray(payload.resolvedEffects) &&
      payload.resolvedEffects.some(
        (effect) =>
          effect?.kind === "resolve_subroutine" &&
          effect.subroutineType === "rewind_run_to_rezzed_ice_by_die",
      ));
  const r = record(payload.rezzedIceRewind);
  if (!r)
    return hasLegacy || payload.rezzedIceRewind !== undefined
      ? "invalid"
      : undefined;
  const source = record(r.sourcePosition);
  if (
    !isRunId(r.runId) ||
    !isCardDefinitionId(r.sourceDefinitionId) ||
    !(
      r.serverId === "hq" ||
      r.serverId === "rd" ||
      r.serverId === "archives" ||
      isRemoteServerId(r.serverId)
    ) ||
    !(
      source?.kind === "temporary" ||
      (source?.kind === "installed" && position(source.iceIndex))
    )
  )
    return "invalid";
  if (
    (payload.runId !== undefined && payload.runId !== r.runId) ||
    (r.stage === "resolved" && payload.sourceDefinitionId !== undefined && payload.sourceDefinitionId !== r.sourceDefinitionId) ||
    (payload.serverId !== undefined && payload.serverId !== r.serverId) ||
    (typeof payload.rezzedIceRewindDieRoll === "number" &&
      payload.rezzedIceRewindDieRoll !== r.die) ||
    (typeof payload.rezzedIceRewindRezzedIceBack === "number" &&
      payload.rezzedIceRewindRezzedIceBack !== r.die)
  )
    return "invalid";
  // A compound event can already belong to a different continuation source.
  // The actual rewind subroutine effect owns the opening/miss source and die.
  if (r.stage !== "resolved" && Array.isArray(payload.resolvedEffects) &&
      payload.resolvedEffects.some(effect =>
        effect?.kind === "resolve_subroutine" &&
        effect.subroutineType === "rewind_run_to_rezzed_ice_by_die" &&
        (effect.sourceDefinitionId !== r.sourceDefinitionId || effect.dieRoll !== r.die)))
    return "invalid";
  if (
    r.stage === "miss" &&
    ((action !== "continue_run" && action !== "resolve_subroutine") ||
      payload.rezzedIceRewindChoiceOpened === true ||
      payload.rezzedIceRewindApplied === true ||
      payload.rezzedIceRewindChoice !== undefined)
  )
    return "invalid";
  if (r.stage === "miss")
    return r.die === 4 || r.die === 5 || r.die === 6
      ? (r as RezzedIceRewindReceipt)
      : "invalid";
  const target = record(r.target);
  if (
    !(r.die === 1 || r.die === 2 || r.die === 3) ||
    typeof r.choiceId !== "string" ||
    !r.choiceId ||
    !position(r.choiceStateVersion) ||
    r.choiceId !==
      `card_implementation.vacuum_link_rewind:${r.runId}:${r.choiceStateVersion}` ||
    !(
      (target?.kind === "no_installed_ice" && source.kind === "temporary") ||
      (target?.kind === "installed" &&
        position(target.iceIndex) &&
        (target.definitionId === undefined ||
          isCardDefinitionId(target.definitionId)))
    )
  )
    return "invalid";
  if (
    target.kind === "no_installed_ice" &&
    payload.rezzedIceRewindTargetIceIndex !== undefined
  )
    return "invalid";
  if (
    target.kind === "installed" &&
    typeof payload.rezzedIceRewindTargetIceIndex === "number" &&
    payload.rezzedIceRewindTargetIceIndex !== target.iceIndex
  )
    return "invalid";
  if (r.stage === "choice_opened") {
    if (
      (action !== "continue_run" && action !== "resolve_subroutine") ||
      r.choiceStateVersion !== event.stateVersionAfter ||
      payload.rezzedIceRewindChoiceOpened === false ||
      payload.rezzedIceRewindApplied === true ||
      payload.rezzedIceRewindChoice !== undefined
    )
      return "invalid";
    return r as RezzedIceRewindReceipt;
  }
  if (
    r.stage !== "resolved" ||
    !(
      r.outcome === "jack_out" ||
      (r.outcome === "repositioned" && target.kind === "installed") ||
      (r.outcome === "continued_without_installed_ice" &&
        target.kind === "no_installed_ice")
    )
  )
    return "invalid";
  if (
    action !== "resolve_choice" ||
    r.choiceStateVersion !== event.stateVersionBefore ||
    (payload.choiceId !== undefined && payload.choiceId !== r.choiceId) ||
    (payload.rezzedIceRewindChoice !== undefined &&
      payload.rezzedIceRewindChoice !==
        (r.outcome === "jack_out"
          ? "jack_out"
          : "resume_from_rezzed_ice_back")) ||
    (typeof payload.rezzedIceRewindApplied === "boolean" &&
      payload.rezzedIceRewindApplied !== (r.outcome === "repositioned"))
  )
    return "invalid";
  return r as RezzedIceRewindReceipt;
}

/** Required public identities must have presentation data; hidden targets have no name obligation. */
export function runRewindPresentationMissing(
  receipt: RezzedIceRewindReceipt,
  titleFor: (id: CardDefinitionId) => string | undefined,
): boolean {
  return !titleFor(receipt.sourceDefinitionId) ||
    (receipt.stage !== "miss" && receipt.target.kind === "installed" &&
      receipt.target.definitionId !== undefined && !titleFor(receipt.target.definitionId));
}

export function runRewindDetail(facts: EventDetailContext) {
  const r = readRunRewind(facts.event);
  if (!r) return undefined;
  if (r === "invalid")
    return facts.say("rewindReceiptInvalid", {}, undefined, "run");
  if (runRewindPresentationMissing(r, facts.name))
    return facts.say("rewindReceiptInvalid", {}, undefined, "run");
  const source = facts.name(r.sourceDefinitionId)!;
  const server = chronicleServerLabel(r.serverId, facts.t);
  const sourcePosition =
    r.sourcePosition.kind === "temporary"
      ? facts.detail("rewindTemporarySource")
      : facts.detail("rewindIcePosition", {
          position: r.sourcePosition.iceIndex + 1,
        });
  const values = { source, server, sourcePosition, roll: r.die };
  const target =
    r.stage === "miss"
      ? ""
      : r.target.kind === "no_installed_ice"
        ? facts.detail("rewindNoInstalledIce")
        : facts.detail("rewindIcePosition", {
            position: r.target.iceIndex + 1,
          }) +
          (r.target.definitionId
            ? " – " +
              facts.name(r.target.definitionId)!
            : "");
  const key =
    r.stage === "miss"
      ? "rewindReceiptMiss"
      : r.stage === "choice_opened"
        ? "rewindReceiptOpened"
        : r.outcome === "jack_out"
          ? "rewindReceiptJackOut"
          : r.outcome === "repositioned"
            ? "rewindReceiptRepositioned"
            : "rewindReceiptContinued";
  return {
    ...facts.say(key, { ...values, target }, undefined, "run"),
    replaceCardContext: true as const,
    cardDefinitionId: r.sourceDefinitionId,
    cardTitle: source,
    chips: [source],
    groupLabel: facts.t("group.run", { server }),
  };
}
