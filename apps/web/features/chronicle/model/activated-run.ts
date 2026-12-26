import {
  isCardDefinitionId,
  isRunId,
  isPublicResolvedGameEffectId,
  type PublicGameEvent,
} from "@netgrid/shared";
import type { PublicCardPresentationsById } from "../../cards/public-card-presentation";
import { cyberPsychosisChronicleText } from "./cyber-psychosis-receipt";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleTranslate } from "./types";

// One signed activation starts one run. Its printed cost and the ordinary
// run tax have separate receipts even when both debit the same pool.
export function activatedRun(event: PublicGameEvent) {
  const p = event.publicPayload;
  if ((p.actionType ?? event.type) !== "activated_card_ability") return;
  const prepaid = p.prepaidRunPaymentPending === false;
  const protection = p.protectedRunEncounterStrengthIncrease;
  const delta = p.licenseRunIceStrengthDelta;
  const subtype = p.licenseRunIceBaseStrengthZeroSubtype;
  if (
    !prepaid &&
    protection === undefined &&
    delta === undefined &&
    subtype === undefined &&
    p.licenseRunSourceDefinitionId === undefined &&
    !p.resolvedEffects?.some(
      (e) => e.kind === "start_run" && e.paidCredits !== undefined,
    )
  )
    return;
  const effects = p.resolvedEffects ?? [];
  const starts = effects.filter(
    (e) => e.kind === "start_run" && e.visibility === "public",
  );
  const start = starts[0];
  const source = p.sourceDefinitionId;
  if (
    !start ||
    starts.length !== 1 ||
    !isPublicResolvedGameEffectId(start.effectId) ||
    effects.filter((e) => e.effectId === start.effectId).length !== 1 ||
    p.runnerCostPenaltySupportWindowOpened === true ||
    p.actor !== "runner" ||
    start.side !== "runner" ||
    !isRunId(start.runId) ||
    !start.serverId ||
    start.serverId !== p.serverId ||
    !isCardDefinitionId(source) ||
    start.sourceDefinitionId !== source ||
    (p.cardDefinitionId !== undefined && p.cardDefinitionId !== source)
  )
    throw Error("chronicle_activated_run_unbound");
  const rolls = effects.filter(
    (e) => e.reason === "cyber_psychosis_run_die" && e.runId === start.runId,
  );
  const roll = rolls[0];
  if (
    roll &&
    (rolls.length !== 1 ||
      roll.kind !== "counter_change" ||
      roll.visibility !== "public" ||
      !isPublicResolvedGameEffectId(roll.effectId) ||
      effects.filter((e) => e.effectId === roll.effectId).length !== 1 ||
      !roll.serverId ||
      roll.attackedServerId !== start.serverId ||
      (roll.dieRoll === 3 && start.endedRun !== true))
  )
    throw Error("chronicle_activated_run_die_unbound");
  const receipt = {
    roll,
    ended: start.endedRun === true,
    successful: p.runBecameSuccessful === true,
    effectId: start.effectId,
    source,
    server: start.serverId,
    trashed: start.sourceTrashed === true,
  };
  if (prepaid) {
    if (
      typeof p.prepaidRunActivationPaid !== "boolean" ||
      start.paidCredits !== undefined || start.sourceTrashed ||
      protection !== undefined || delta !== undefined || subtype !== undefined ||
      p.licenseRunSourceDefinitionId !== undefined
    )
      throw Error("chronicle_prepaid_run_binding_missing");
    return { ...receipt, kind: "prepaid" as const };
  }
  if (
    typeof start.paidCredits !== "number" ||
    !Number.isSafeInteger(start.paidCredits) ||
    start.paidCredits < 0 ||
    start.sourceTrashed !== p.sourceTrashed ||
    (start.sourceTrashed && p.trashedCardDefinitionId !== source)
  )
    throw Error("chronicle_activated_run_unbound");
  const payment = { ...receipt, paid: start.paidCredits };
  if (protection !== undefined) {
    if (
      typeof protection !== "number" ||
      !Number.isSafeInteger(protection) ||
      protection <= 0 ||
      p.protectedRunSourceDefinitionId !== source ||
      p.licenseRunSourceDefinitionId !== undefined ||
      delta !== undefined ||
      subtype !== undefined
    )
      throw Error("chronicle_protected_run_unbound");
    return { ...payment, kind: "protection" as const, strength: protection };
  }
  if (
    p.licenseRunSourceDefinitionId !== source ||
    p.protectedRunSourceDefinitionId !== undefined
  )
    throw Error("chronicle_license_run_unbound");
  if ((subtype === "code_gate" || subtype === "wall") && delta === undefined)
    return { ...payment, kind: "base" as const, subtype };
  if (
    typeof delta === "number" &&
    Number.isSafeInteger(delta) &&
    delta < 0 &&
    subtype === undefined
  )
    return { ...payment, kind: "reduction" as const, strength: -delta };
  throw Error("chronicle_license_run_unbound");
}

export function activatedRunOutcomes(
  run: NonNullable<ReturnType<typeof activatedRun>>,
  t: ChronicleTranslate,
  catalog: PublicCardPresentationsById | undefined,
  groupServerId?: string | null,
) {
  const outcomes: string[] = [];
  // The prepaid activation and its start are already named by prepaidRunDetail.
  if (run.kind !== "prepaid") {
    if (run.paid > 0)
      outcomes.push(t("details.runActivationPaid", { amount: run.paid }));
    if (run.trashed) outcomes.push(t("details.runActivationTrashed"));
    const declared = run.roll?.serverId;
    outcomes.push(
      declared && declared !== run.server
        ? t("details.activatedRunDeclared", {
            server: chronicleServerLabel(declared, t),
          })
        : run.server === groupServerId
          ? t("details.groupedActivatedRunStarted")
          : t("details.activatedRunStarted", {
              server: chronicleServerLabel(run.server, t),
            }),
    );
  }
  if (run.roll) {
    const die = cyberPsychosisChronicleText(run.roll, catalog, t, groupServerId);
    if (!die) throw Error("chronicle_activated_run_die_unbound");
    outcomes.push(die);
    if (run.roll.dieRoll === 3) return outcomes;
  }
  if (run.kind === "prepaid") return outcomes;
  if (run.kind === "base")
    outcomes.push(
      t("details.licenseRunBaseZero", {
        ice: t(
          run.subtype === "code_gate"
            ? "details.licenseCodeGates"
            : "details.licenseWalls",
        ),
      }),
    );
  else
    outcomes.push(
      run.kind === "protection"
        ? t("details.protectedRun", { strength: run.strength })
        : t("details.licenseRunReduce", { strength: run.strength }),
    );
  return outcomes;
}

export function activatedRunEnd(
  run: NonNullable<ReturnType<typeof activatedRun>>,
  t: ChronicleTranslate,
) {
  // A roll of three already reports the immediate abort.
  if (!run.ended || run.roll?.dieRoll === 3) return;
  return t(
    run.successful ? "details.activatedRunCompleted" : "details.runEnded",
  );
}
