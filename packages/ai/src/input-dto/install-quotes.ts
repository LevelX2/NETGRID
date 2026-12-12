import {
  isRemoteServerId,
  type LegalAction,
  type PlayerView,
  type VisibleEffectiveIceRunQuote,
} from "@netgrid/shared";
import { validateRootRunStartMovementProjection } from "../actions/root-run-start-movement-projection";
import { sanitizeVisibleEffectiveIceRunQuote } from "../actions/visible-effective-ice-run-quote";

export function sanitizeCorpRemoteRezPlanningFields(
  server: PlayerView["servers"][number],
  stateVersion: number,
): Pick<PlayerView["servers"][number], "corpRemoteRezPlanning"> {
  const source = server.corpRemoteRezPlanning;
  if (
    !isRemoteServerId(server.id) ||
    source?.stateVersion !== stateVersion ||
    source.serverId !== server.id ||
    !Array.isArray(source.iceOrder) ||
    source.iceOrder.length !== server.ice.length ||
    !source.iceOrder.every((id, index) => id === server.ice[index]?.instanceId)
  )
    return {};
  const binding = {
    stateVersion,
    serverId: server.id,
    iceOrder: [...source.iceOrder],
  };
  if (source.kind === "independent")
    return { corpRemoteRezPlanning: { ...binding, kind: source.kind } };
  if (
    source.kind !== "projected" ||
    typeof source.complete !== "boolean" ||
    !Array.isArray(source.paths)
  )
    return {};
  const paths: (typeof source.paths)[number][] = [];
  for (const path of source.paths) {
    if (
      !path ||
      !Number.isSafeInteger(path.minimumStartingCredits) ||
      path.minimumStartingCredits < 0 ||
      !Number.isSafeInteger(path.corpBidCreditsAfterRez) ||
      path.corpBidCreditsAfterRez < 0 ||
      !Array.isArray(path.rezzedIce)
    )
      continue;
    const quotes: VisibleEffectiveIceRunQuote[] = path.rezzedIce.flatMap(
      (entry: VisibleEffectiveIceRunQuote) => {
        const quote = sanitizeVisibleEffectiveIceRunQuote(entry);
        return quote ? [quote] : [];
      },
    );
    const ids = new Set(quotes.map((quote) => quote.iceInstanceId));
    if (
      ids.size !== path.rezzedIce.length ||
      quotes.some(
        (quote) =>
          !server.ice.some(
            (ice) =>
              ice.known &&
              ice.instanceId === quote.iceInstanceId &&
              ice.definitionId === quote.iceDefinitionId,
          ),
      ) ||
      server.ice.some((ice) => ice.rezzed && !ids.has(ice.instanceId))
    )
      continue;
    paths.push({
      minimumStartingCredits: path.minimumStartingCredits,
      corpBidCreditsAfterRez: path.corpBidCreditsAfterRez,
      rezzedIce: quotes,
    });
  }
  return {
    corpRemoteRezPlanning: {
      ...binding,
      kind: "projected",
      complete: source.complete && paths.length === source.paths.length,
      paths,
    },
  };
}

export function sanitizeCorpRootInstallOptionQuotes(action: LegalAction) {
  const keys = [
    "schemaVersion",
    "condition",
    "stage",
    "actionId",
    "stateVersion",
    "choiceId",
    "optionId",
    "sourceCardInstanceId",
    "sourceDefinitionId",
    "sourceServerId",
    "sourceInstallCost",
    "sourceRezCredits",
    "rootOrder",
    "iceOrder",
    "kind",
  ];
  const closed = (v: object, allowed: string[]) =>
    Object.keys(v).every((k) => allowed.includes(k));
  return action.corpRootInstallOptionQuotes!.map((q) => {
    const receiver = (r: object) =>
      closed(r, [
        "cardInstanceId",
        "definitionId",
        "beforeCredits",
        "afterCredits",
      ]);
    if (
      !closed(q, [
        ...keys,
        ...(q.kind === "unavailable"
          ? ["reason"]
          : q.kind === "local_ice_rez_discount"
            ? ["subtypeOptions"]
            : q.kind === "local_root_trash_tax"
              ? ["receivers"]
              : q.kind === "successful_run_tag_toll"
                ? ["capabilityKey", "creditCost", "tags"]
                : [
                    "activationCredits",
                    "capabilityKey",
                    "movementKind",
                    "projection",
                  ]),
      ]) ||
      q.actionId !== action.actionId ||
      q.stateVersion !== action.expiresAtStateVersion ||
      action.type !== "resolve_choice" ||
      !q.choiceId ||
      !q.optionId ||
      q.stage !== "prepare_source_install" ||
      !q.sourceInstallCost ||
      !closed(q.sourceInstallCost, ["clicks", "credits"]) ||
      (q.kind === "local_ice_rez_discount" &&
        q.subtypeOptions.some(
          (o) =>
            !closed(o, ["subtype", "receivers"]) ||
            o.receivers.some((r) => !receiver(r)),
        )) ||
      (q.kind === "local_root_trash_tax" &&
        q.receivers.some((r) => !receiver(r)))
    )
      throw Error("corp_root_install_option_quote_invalid");
    if (q.kind === "run_start_ice_move")
      validateRootRunStartMovementProjection(q);
    return structuredClone(q);
  });
}
