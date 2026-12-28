import { isCardDefinitionId } from "@netgrid/shared";
import type { EventDetailContext } from "../event-detail-context";
import { type ChronicleDetail } from "../detail-types";
import { cardDefinitionIdsFromCsv } from "../../../cards/card-definition-id";

export function preventionDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const {
    t,
    p,
    action,
    ability,
    n,
    s,
    d,
    b,
    sourceId,
    name,
    source,
    known,
    titles,
    say,
    detail,
  } = facts;
  if (s("flatlineReplacementAbility") === "installed_flatline_prevention") {
    const prevented = n("preventedAmount");
    const grip = n("gripCardsLost");
    const core = n("coreDamageRemoved");
    const handSize = n("runnerMaxHandSizeAfter");
    const actions = n("runnerActionsPerTurnOverride");
    const damageType = s("damageType");
    if (
      !sourceId ||
      !name(sourceId) ||
      prevented === undefined ||
      grip === undefined ||
      core === undefined ||
      handSize === undefined ||
      actions === undefined ||
      b("permanentMeatDamagePrevention") !== true ||
      !["net", "meat", "core", "brain"].includes(damageType ?? "")
    )
      throw Error("chronicle_installed_flatline_replacement_binding_missing");
    return {
      ...say(
        "installedFlatlinePrevention",
        {
          prevented,
          grip,
          core,
          handSize,
          actions,
          damage: t(`damageType.${damageType}`),
        },
        undefined,
        "danger",
      ),
      importance: "critical",
    };
  }
  if (ability === "arasaka_owns_you_flatline_replacement")
    return {
      ...say(
        "flatlineReplaced",
        {
          prevented: known(n("preventedAmount", "originalAmount")),
          drawn: known(n("drawnCards")),
          tags: known(n("removedTags")),
          core: known(n("coreDamageRemoved")),
          debt: known(n("futureAgendaPointForfeitPending")),
        },
        undefined,
        "danger",
      ),
      importance: "critical",
    };
  if (s("imminentEventType") === "runner_installed_trash") {
    const causeId = d("trashPreventionCauseDefinitionId");
    const targetIds = cardDefinitionIdsFromCsv(
      p.trashPreventionTargetDefinitionIds,
    );
    const targetId = targetIds[0];
    if (
      causeId &&
      targetId &&
      targetIds.length === 1 &&
      n("trashPreventionTargetCount") === 1
    ) {
      const cause = name(causeId);
      const target = name(targetId);
      if (!cause || !target)
        throw Error("chronicle_trash_prevention_target_missing");
      const decision = s("eventModificationDecision");
      if (
        decision === "pass" &&
        n("trashedCount") === 1 &&
        d("trashedCardDefinitionId") === targetId
      )
        return say(
          "declineTrashProtection",
          { cause, target },
          undefined,
          "danger",
        );
      if (decision === "select_targets" && sourceId && !name(sourceId))
        throw Error("chronicle_trash_prevention_source_missing");
      if (decision === "select_targets" && sourceId)
        return say(
          "chooseTrashProtection",
          { cause, target },
          undefined,
          "danger",
        );
      if (
        decision === "apply" &&
        !b("enteredMaintenance") &&
        s("eventModificationOutcome") === "prevented" &&
        cardDefinitionIdsFromCsv(p.preventedPublicCardDefinitionIds).includes(
          targetId,
        )
      ) {
        if (!sourceId || !name(sourceId))
          throw Error("chronicle_trash_prevention_source_missing");
        return say(
          "protectedFromTrash",
          { cause, target },
          undefined,
          "danger",
        );
      }
    }
    const cause = name(causeId) ?? detail("trashPreventionEffect");
    const targetNames = titles("trashPreventionTargetDefinitionIds");
    const targets =
      targetNames.join(", ") ||
      detail("trashPreventionCards", {
        count: known(n("trashPreventionTargetCount")),
      });
    if (b("eventModificationWindowOpened"))
      return say(
        "trashPreventionOpened",
        { cause, targets },
        undefined,
        "danger",
      );
    if (s("eventModificationDecision") === "payment_pending")
      return say(
        "trashPreventionPayment",
        { cause, targets, credits: known(n("trashPreventionPaymentCredits")) },
        undefined,
        "danger",
      );
    if (s("eventModificationDecision") === "select_targets")
      return say(
        "trashPreventionTargetChoice",
        { targets },
        undefined,
        "danger",
      );
    if (s("eventModificationDecision") === "pass")
      return s("eventModificationOutcome") === "next_window_opened"
        ? say(
            "trashPreventionStageDeclined",
            { cause, targets },
            detail("trashPreventionPending"),
            "danger",
          )
        : say(
            "trashPreventionDeclined",
            { cause, targets, count: known(n("trashedCount")) },
            undefined,
            "danger",
          );
    if (s("eventModificationDecision") === "apply" && b("enteredMaintenance")) {
      const protectedTitles = titles("preventedPublicCardDefinitionIds");
      const protectedTargets =
        protectedTitles.join(", ") ||
        detail("trashPreventionCards", {
          count: known(n("preventedTrashCount")),
        });
      return say(
        "trashPreventionOverloaded",
        {
          cause,
          targets: protectedTargets,
          credits: known(n("paidCredits")),
        },
        s("eventModificationOutcome") === "next_window_opened"
          ? detail("trashPreventionPending")
          : detail("trashPreventionRemaining", {
              count: known(n("trashedCount")),
            }),
        "danger",
      );
    }
  }
  if (
    s("imminentEventType") === "runner_installed_trash" &&
    s("eventModificationDecision") === "apply" &&
    n("preventedTrashCount") !== undefined &&
    n("preventedTrashCount")! > 0
  ) {
    if (!sourceId || !name(sourceId))
      throw new Error("chronicle_trash_prevention_source_missing");
    const targetTitles = cardDefinitionIdsFromCsv(
      p.preventedPublicCardDefinitionIds,
    ).map(name);
    if (targetTitles.some((title) => title === undefined))
      throw new Error("chronicle_trash_prevention_target_missing");
    const targets = targetTitles.join(", ");
    return say(targets ? "trashPreventionWithTargets" : "trashPrevention", {
      count: n("preventedTrashCount")!,
      targets,
    });
  }
  if (
    s("imminentEventType") === "damage" &&
    b("eventModificationWindowOpened")
  ) {
    const amount = n("imminentDamageAmount");
    const damageType = s("imminentDamageType");
    const affectedSide = s("affectedSide");
    if (
      amount === undefined ||
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      !["net", "meat", "core"].includes(damageType ?? "") ||
      (affectedSide !== "runner" && affectedSide !== "corp")
    )
      throw Error("chronicle_damage_window_binding_missing");
    const damageSource =
      name(d("damagePreventionCauseDefinitionId", "eventModificationCauseDefinitionId")) ?? source;
    const sources = titles("damagePreventionSourceDefinitionIds").join(", ");
    const opening =
      s("eventModificationKind") === "prevent" && sources
        ? say(
            "damagePreventionOpened",
            {
              source: damageSource,
              amount,
              damage: t(`damageType.${damageType}`),
              sources,
            },
            undefined,
            "danger",
          )
        : say(
            "damageModificationOpened",
            {
              source: damageSource,
              amount,
              damage: t(`damageType.${damageType}`),
              target: t(`side.${affectedSide}`),
            },
            undefined,
            "danger",
          );
    if (
      action !== "resolve_choice" ||
      s("actor") !== "corp" ||
      !Object.hasOwn(p, "ambushPaidCost")
    )
      return opening;
    const accessSource = name(
      d("accessEffectSourceDefinitionId", "ambushDefinitionId"),
    );
    const paid = n("ambushPaidCost");
    if (
      !accessSource ||
      paid === undefined ||
      !Number.isSafeInteger(paid) ||
      paid < 0
    )
      throw Error("chronicle_access_damage_payment_binding_missing");
    const payment = say("ambushPaid", { source: accessSource, amount: paid });
    return { ...opening, title: payment.title + " · " + opening.title };
  }
  const preventionResult = (entry: ReturnType<typeof say>, title: string) => {
    const consequences: string[] = [];
    const paid = n("paidCredits");
    if (paid !== undefined)
      consequences.push(detail("preventionCreditsPaid", { amount: paid }));
    if (b("enteredMaintenance"))
      consequences.push(detail("preventionMaintenance", { source: title }));
    if (b("sourceTrashed"))
      consequences.push(detail("sourceTrashed", { source: title }));
    return {
      ...entry, title: [entry.title, ...consequences].join(" "),
      ...(b("sourceTrashed") && { reportedSourceTrash: true as const }),
    };
  };
  if (
    s("imminentEventType") === "damage" &&
    s("eventModificationDecision") === "pass" &&
    b("damageResolved")
  ) {
    const sources = titles("damagePreventionSourceDefinitionIds").join(", ");
    return say(
      sources
        ? "damagePreventionDeclinedWithSources"
        : "damagePreventionDeclined",
      {
        sources,
        source:
          name(d("eventModificationCauseDefinitionId")) ?? t("card.unknown"),
        amount: known(n("damageAmount")),
        damage: t(`damageType.${s("damageType") ?? "unknown"}`),
      },
      undefined,
      "danger",
    );
  }
  if (s("imminentEventType") === "add_tag" && s("eventModificationDecision")) {
    const causeId = d("eventModificationCauseDefinitionId");
    const cause = name(causeId);
    if (s("eventModificationDecision") === "pass") {
      const final = n("finalAmount", "tagsAdded");
      // The public end-turn receipt carries the actual gain and its impact.
      if (causeId && final && p.resolvedEffects?.some(e =>
        e.kind === "add_tags" && e.reason === "end_of_turn" && e.visibility === "public" &&
        e.side === "runner" && e.sourceDefinitionId === causeId && e.amount === final))
        return say("tagPreventionPassed", {}, undefined, "danger");
      return say("tagPreventionDeclined", {
        source: cause ?? t("card.unknown"), final: known(final),
      }, undefined, "danger");
    }
    const preventionId =
      (b("sourceTrashed") ? d("trashedCardDefinitionId") : undefined) ??
      sourceId;
    const preventionTitle =
      name(preventionId) ??
      (b("sourceTrashed") ? s("trashedCardTitle") : undefined) ??
      (preventionId === sourceId ? source : t("card.unknown"));
    const result = preventionResult(
      say("tagPrevention", {
        source: preventionTitle,
        prevented: known(n("preventedTags")),
        final: known(n("finalAmount", "tagsAdded")),
        decision: detail(s("eventModificationDecision") === "apply" ? "used" : "declined"),
      }, undefined, "danger"),
      preventionTitle,
    );
    return {
      ...result,
      title: cause ? `${cause} · ${result.title}` : result.title,
      importance: "important",
      chips: [preventionTitle],
      ...(preventionId === undefined ? {} : { cardDefinitionId: preventionId }),
      cardTitle: preventionTitle,
    };
  }
  if (s("imminentEventType") === "damage" && s("damageType")) {
    const damage = t(`damageType.${s("damageType")}`);
    const sources = titles("damagePreventionSourceDefinitionIds").join(", ");
    if (s("eventModificationDecision") === "pass" && sources)
      return say(
        "damagePreventionDeclinedPending",
        {
          amount: known(n("damageAmount", "originalAmount")),
          damage,
          sources,
        },
        s("eventModificationOutcome") === "next_window_opened"
          ? detail("damagePreventionPending")
          : undefined,
        "danger",
      );
    if (s("eventModificationDecision") === "apply" && b("enteredMaintenance")) {
      if (
        !sourceId ||
        !name(sourceId) ||
        n("preventedAmount") === undefined ||
        n("finalAmount") === undefined
      )
        throw Error("chronicle_maintenance_prevention_binding_missing");
      return preventionResult(
        say(
          "damagePreventionOverloaded",
          {
            prevented: n("preventedAmount")!,
            final: n("finalAmount")!,
            damage,
          },
          s("eventModificationOutcome") === "next_window_opened"
            ? detail("damagePreventionPending")
            : undefined,
          "danger",
        ),
        name(sourceId)!,
      );
    }
  }
  if (
    s("eventModificationDecision") === "apply" &&
    n("preventedAmount") !== undefined
  )
    return preventionResult(
      say(
        "damagePrevention",
        {
          prevented: n("preventedAmount")!,
          final: known(n("finalAmount", "damageAmount")),
        },
        undefined,
        "danger",
      ),
      d("damageProtectionDefinitionId") !== undefined
        ? name(d("damageProtectionDefinitionId"))!
        : source,
    );
}

export function automaticDamagePreventionDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const receipt = facts.s("automaticDamagePrevention");
  if (!receipt) return undefined;
  const lines = receipt.split(",").map((entry) => {
    const [rawId, type, rawPrevented, rawAllowance, rawResidual, extra] =
      entry.split(":");
    const sourceId = Number(rawId),
      prevented = Number(rawPrevented),
      allowance = Number(rawAllowance),
      residual = Number(rawResidual);
    if (
      extra !== undefined ||
      !isCardDefinitionId(sourceId) ||
      !["net", "meat", "core"].includes(type ?? "") ||
      ![prevented, allowance, residual].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      ) ||
      prevented <= 0
    )
      throw Error("chronicle_automatic_damage_prevention_binding_invalid");
    return facts.say(
      "automaticDamagePrevention",
      {
        source: facts.name(sourceId) ?? facts.t("card.unknown"),
        damage: facts.t(`damageType.${type}`),
        prevented,
        allowance,
        residual,
      },
      undefined,
      "danger",
    );
  });
  return { ...lines[0]!, title: lines.map((line) => line.title).join(" · ") };
}
