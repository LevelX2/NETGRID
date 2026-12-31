import { matchesExecutedHead } from "./corp-ice-competition";
import type { CorpStrategyBatch } from "./corp-strategy-recorder";

type Frame = CorpStrategyBatch["windows"][number];
type Domain = NonNullable<Frame["domain"]>;

export function matchesIcePriority(
  o: NonNullable<Frame["observation"]>,
  band: Domain["band"]["decision"],
  binding: Domain["binding"] | null | undefined,
  clicks: number,
) {
  const ref = o.icePriority;
  return (
    !!ref &&
    clicks === 2 &&
    band?.reason === "priority" &&
    !band.iceDestination &&
    band.version === o.version &&
    band.actions.length === 1 &&
    band.actions[0] === ref.action &&
    band.scoreAction === ref.scoreAction &&
    band.project === ref.project &&
    band.need === ref.need &&
    binding?.previous === ref.previous &&
    !o.scoring &&
    !o.plannedFollowUps &&
    o.iceFollowUpAction === undefined
  );
}

// A standalone comparison owns the execution. In Maestro the same
// comparison is only a recommendation and has its own continuation.
export function explainIceDestination(batch: CorpStrategyBatch, k: number) {
  const w = batch.windows[k]!;
  const applied = batch.study.agendaWindows[k]!;
  const o = w.observation!;
  const recommendation = o.iceRecommendation;
  const band = recommendation ? recommendation.decision : w.domain?.band.decision;
  const followUp = recommendation ?? o;
  const price = band?.iceDestination;
  const rows = batch.iceDestinations?.filter((x) => x.index === w.index) ?? [];
  if (!recommendation && o.procedure !== "ice_destination") {
    if (price || rows.length) throw Error("corp_explanation:ice_procedure");
    const ref = o.icePriority;
    if (o.procedure === "ice_priority") {
      const winner = w.comparison?.winner;
      if (
        !winner ||
        !matchesExecutedHead(winner, applied) ||
        !matchesIcePriority(o, band, w.domain?.binding, w.features.clicks) ||
        w.domain?.search.strategicChoice ||
        batch.planExecutions?.some((p) => p.index === w.index)
      )
        throw Error("corp_explanation:ice_priority");
    } else if (ref) throw Error("corp_explanation:ice_procedure");
    return null;
  }
  if (o.icePriority) throw Error("corp_explanation:ice_procedure");
  const row = rows[0];
  const install = band?.scoreInstall;
  const winner = w.comparison?.winner;
  if (
    !row ||
    rows.length !== 1 ||
    row.version !== o.version ||
    row.lastClick ||
    w.features.clicks !== 2 ||
    !band ||
    !price ||
    !install ||
    !winner ||
    band.version !== o.version ||
    (recommendation
      ? o.procedure !== "plan_competition" ||
        !w.domain?.search.strategicChoice?.actionReviews
      : w.domain?.search.strategicChoice ||
        batch.planExecutions?.some((p) => p.index === w.index)) ||
    o.scoring ||
    JSON.stringify(row.result) !== JSON.stringify(price) ||
    !matchesExecutedHead(winner, applied)
  )
    throw Error("corp_explanation:ice_procedure");
  const pair = w.comparison?.pairs.find(
    (p) =>
      p.centralAction === band.actions[0] &&
      p.remoteAction === band.scoreAction &&
      p.need === band.need &&
      p.project === band.project &&
      p.ice === install.ice,
  );
  const central = o.legal.find((a) => a.action === band.actions[0]);
  const remote = o.legal.find((a) => a.action === band.scoreAction);
  if (
    !pair ||
    band.actions.length !== 1 ||
    central?.type !== "install_card" ||
    central.source !== install.ice ||
    central.site !== band.centralTarget ||
    central.site !== pair.central ||
    remote?.type !== "install_card" ||
    remote.source !== install.ice ||
    remote.site !== "new_remote" ||
    remote.site !== install.fort ||
    remote.action !== install.action ||
    remote.site !== pair.remote
  )
    throw Error("corp_explanation:ice_pair");

  const { execution } = row;
  const actual = o.legal.find((a) => a.action === applied.actionId)!;
  const appliedTarget =
    actual.type === "install_card" && actual.source === pair.ice
      ? actual.site
      : null;
  if (price.status === "open") {
    if (
      execution !== "abstained" ||
      followUp.plannedFollowUps ||
      followUp.iceFollowUpAction !== undefined ||
      band.reason === "ice_destination"
    )
      throw Error("corp_explanation:ice_open");
    return {
      result: price,
      execution,
      target: null,
      appliedTarget,
      next: null,
    };
  }

  const first = price.choice === "fort" ? remote : central;
  const planned = followUp.plannedFollowUps?.[0];
  const installed =
    applied.selection === "direct" && actual.action === first.action;
  if (
    price.target !== central.site ||
    !Number.isFinite(price.margin) ||
    price.margin !== price.fort.total - price.central.total ||
    (price.status === "tie") !== (price.margin === 0) ||
    price.choice !== (price.margin > 0 ? "fort" : "central") ||
    (price.status === "decided") !== (band.reason === "ice_destination") ||
    (price.choice === "fort") !== (band.kind === "score") ||
    !planned ||
    followUp.plannedFollowUps!.length !== 1 ||
    (execution === "other_plan") !== !installed ||
    execution === "abstained" ||
    (installed &&
      (winner.module !== "corp.defend_servers" ||
        pair.chosen !== (price.choice === "fort" ? "score" : "central")))
  )
    throw Error("corp_explanation:ice_selection");

  const atEnd = applied.stateHashAfter === batch.study.finalStateHash;
  if (installed && (execution === "first_only") !== atEnd)
    throw Error("corp_explanation:ice_execution");
  const step = batch.study.agendaWindows[k + 1];
  const legal = batch.windows[k + 1]?.observation?.legal;
  const command = legal?.find((a) => a.action === step?.actionId);
  const next =
    installed &&
    step &&
    command &&
    step.actionIndex === w.index + 1 &&
    step.stateVersion === row.version + 1 &&
    step.turnSerial === applied.turnSerial
      ? { index: step.actionIndex, command, selection: step.selection }
      : null;
  const fresh = followUp.iceFollowUpAction;
  if (
    (fresh !== undefined) !== (installed && !atEnd) ||
    (execution === "confirmed") !==
      (!!next && next.selection === "direct" && next.command.action === fresh)
  )
    throw Error("corp_explanation:ice_execution");
  if (fresh !== undefined && fresh !== null) {
    const expected = legal?.find((a) => a.action === fresh);
    if (
      !next ||
      !expected ||
      expected.source !== planned.source ||
      expected.site !== planned.server ||
      (price.choice === "fort"
        ? expected.type !== "install_card"
        : (expected.type === "install_card" ? expected.site : expected.type) !==
          price.centralFollowUp)
    )
      throw Error("corp_explanation:ice_execution");
  }
  return { result: price, execution, target: first.site, appliedTarget, next };
}
