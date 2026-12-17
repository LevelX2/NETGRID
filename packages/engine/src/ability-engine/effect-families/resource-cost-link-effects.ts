import { grantRunnerHardwareInstallAction } from "../../mechanics/runner-hardware-action-grant";
import type { CardEffectFamilyInput } from "./family-runtime";

export function executeResourceCostLinkEffect(
  input: CardEffectFamilyInput,
): boolean {
  const {
    state,
    context,
    effect,
    index,
    publicPayload,
    resolvedEffects,
    runtime,
  } = input;
  const {
    recipientSide,
    publicEffectId,
    effectReason,
    assertPositiveIntegerAmount,
    assertPublicVisibility,
    mergePublicPayload,
  } = runtime;

  switch (effect.kind) {
    case "remove_same_fort_advancement_counters_for_run_credits": {
      assertPublicVisibility(
        "remove_same_fort_advancement_counters_for_run_credits",
        effect.visibility,
      );
      assertPositiveIntegerAmount(
        "remove_same_fort_advancement_counters_for_run_credits",
        effect.creditsPerCounter,
      );
      if (!state.run)
        throw new Error("Run-Credits brauchen einen laufenden Run.");
      const source = state.cardInstances[context.sourceCardId];
      const serverId =
        context.sourceServerId ??
        (source?.zone.side === "corp" && source.zone.zone === "serverRoot"
          ? source.zone.serverId
          : undefined);
      if (!serverId)
        throw new Error("Die Quelle ist nicht in einem Fort installiert.");
      const server = state.corp.servers.find(
        (candidate) => candidate.id === serverId,
      );
      if (!server) throw new Error("Das Quellen-Fort existiert nicht mehr.");
      let removed = 0;
      for (const cardId of [...server.root, ...server.ice].sort()) {
        const instance = state.cardInstances[cardId];
        if (!instance) continue;
        const amount = Math.max(
          0,
          Math.floor(instance.advancementCounters ?? 0),
        );
        if (amount <= 0) continue;
        instance.advancementCounters = 0;
        removed += amount;
      }
      if (removed <= 0)
        throw new Error("In diesem Fort liegen keine Advancement-Counter.");
      const gained = removed * effect.creditsPerCounter;
      if (!context.sourceDefinitionId)
        throw new Error("Run-Credits brauchen eine Quellenkarte.");
      const gain = runtime.gainCredits(
        state,
        "corp",
        gained,
        "temporary_grant",
      );
      state.run.corpRunTemporaryCredits = {
        sourceCardInstanceId: context.sourceCardId,
        sourceDefinitionId: context.sourceDefinitionId,
        remaining:
          Math.max(
            0,
            Math.floor(state.run.corpRunTemporaryCredits?.remaining ?? 0),
          ) + gain.creditedAmount,
        usableFor: "corp_costs_during_this_run",
        returnUnusedAtRunEnd: true,
      };
      mergePublicPayload(publicPayload, {
        advancementCounterCount: removed,
        temporaryRunCredits: gain.creditedAmount,
        temporaryRunCreditsRemaining:
          state.run.corpRunTemporaryCredits.remaining,
        corpCreditsAfter: gain.creditsAfter,
        serverId,
      });
      return true;
    }
    case "trash_own_rezzed_ice_for_credits": {
      assertPublicVisibility(
        "trash_own_rezzed_ice_for_credits",
        effect.visibility,
      );
      assertPositiveIntegerAmount(
        "trash_own_rezzed_ice_for_credits",
        effect.gainCredits,
      );
      const targetCardId = context.targetCardId;
      const instance = targetCardId
        ? state.cardInstances[targetCardId]
        : undefined;
      if (
        !targetCardId ||
        !instance ||
        instance.controller !== "corp" ||
        instance.zone.side !== "corp" ||
        instance.zone.zone !== "serverIce" ||
        instance.rezzed !== true
      )
        throw new Error("Das Ziel ist kein eigenes gerezztes ICE.");
      const serverId = instance.zone.serverId;
      if (!context.trashCorpInstalledCardToArchives)
        throw new Error("Der zentrale Corp-Trash-Resolver fehlt.");
      const trash = context.trashCorpInstalledCardToArchives(targetCardId);
      const gain = runtime.gainCredits(state, "corp", effect.gainCredits);
      mergePublicPayload(publicPayload, {
        targetCardDefinitionId: instance.definitionId,
        trashedIceCount: 1,
        ...trash.publicPayload,
        ...gain.publicPayload,
        serverId,
      });
      return true;
    }
    case "grant_runner_hardware_install_action": {
      assertPublicVisibility(effect.kind, effect.visibility);
      if (
        context.controller !== "runner" ||
        context.sourceDefinitionId === undefined
      )
        throw Error("runner_hardware_install_action_source_unbound");
      grantRunnerHardwareInstallAction(
        state,
        context.sourceCardId,
        context.sourceDefinitionId,
      );
      publicPayload.runnerHardwareInstallGrantBought = true;
      publicPayload.runnerHardwareInstallGrantSourceDefinitionId =
        context.sourceDefinitionId;
      resolvedEffects.push({
        effectId: publicEffectId(
          context,
          index,
          "runner_hardware_install_grant",
        ),
        kind: "gain_actions",
        visibility: "public",
        side: "runner",
        amount: 1,
        reason: "runner_hardware_install_only",
        sourceDefinitionId: context.sourceDefinitionId,
        ...(context.sourceTitle ? { sourceTitle: context.sourceTitle } : {}),
      });
      return true;
    }
    case "forgo_runner_actions": {
      assertPositiveIntegerAmount(effect.kind, effect.amount);
      assertPublicVisibility(effect.kind, effect.visibility);
      if (context.controller !== "runner" || !context.forgoRunnerActions)
        throw Error("forgo_runner_actions_requires_runner_turn_start_host");
      resolvedEffects.push(...context.forgoRunnerActions(effect.amount));
      return true;
    }
    case "gain_actions": {
      assertPositiveIntegerAmount("gain_actions", effect.amount);
      assertPublicVisibility("gain_actions", effect.visibility);
      const side = recipientSide(context, effect.recipient);
      const gainedActions = effect.sourceBoundUntilUsed
        ? context.grantSourceBoundActions?.(side, effect.amount)
        : effect.amount;
      if (effect.sourceBoundUntilUsed && gainedActions === undefined)
        throw new Error(
          "Source-bound gain_actions braucht einen Action-Grant-Vertrag.",
        );
      if (!effect.sourceBoundUntilUsed) {
        if (side === "corp") state.corp.clicks += effect.amount;
        else state.runner.clicks += effect.amount;
      }
      publicPayload.gainedActions =
        Number(publicPayload.gainedActions ?? 0) + (gainedActions ?? 0);
      publicPayload[side === "corp" ? "corpClicksAfter" : "runnerClicksAfter"] =
        side === "corp" ? state.corp.clicks : state.runner.clicks;
      resolvedEffects.push({
        effectId: publicEffectId(context, index, "gain_actions"),
        kind: "gain_actions",
        visibility: effect.visibility,
        side,
        amount: gainedActions ?? effect.amount,
        reason: effectReason(context),
        ...(context.sourceDefinitionId
          ? { sourceDefinitionId: context.sourceDefinitionId }
          : {}),
        ...(context.sourceTitle ? { sourceTitle: context.sourceTitle } : {}),
      });
      return true;
    }
    case "trash_source": {
      assertPublicVisibility("trash_source", effect.visibility);
      if (!context.trashSource)
        throw new Error(
          "trash_source effect requires a trashSource execution context.",
        );
      const trashResult = context.trashSource(context.sourceCardId);
      mergePublicPayload(publicPayload, trashResult.publicPayload);
      if (!trashResult.sourceTrashed) return true;
      resolvedEffects.push({
        effectId: publicEffectId(context, index, "trash_source"),
        kind: "trash_source",
        visibility: effect.visibility,
        side: context.controller,
        amount: 1,
        reason: effectReason(context),
        ...(context.sourceDefinitionId
          ? { sourceDefinitionId: context.sourceDefinitionId }
          : {}),
        ...(context.sourceTitle ? { sourceTitle: context.sourceTitle } : {}),
      });
      return true;
    }
    case "use_base_link":
    case "increase_trace_link": {
      throw new Error(
        `${effect.kind} effects are resolved by the trace window host.`,
      );
    }
    default:
      return false;
  }
}
