import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import {
  currentRunEncounterPath,
  currentRunPathContext,
} from "../../run-analysis/current-run-path-context";
import { isRemoteServerTarget } from "../../runtime/server-target";
import { quoteCorpRemotePath } from "../../runtime/corp-remote-maturity-assessment";
import {
  assessKnownRezzedIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../../visible-run-analysis";
import type { CorpRunDefenseAbilityAssessment } from "./defense-runtime-types";

import { validatePostPassIceMoveQuote } from "../../actions/post-pass-ice-move-quote";

/** A bounded current-run assessment inside corp.defend_servers, never a chooser. */
export function assessPostPassIceMoveDefense(
  input: AiDecisionInput,
  action: LegalAction,
): CorpRunDefenseAbilityAssessment | undefined {
  if (
    action.payload?.fortRunWindowAbility !==
    "move_rezzed_ice_from_other_fort_to_innermost"
  )
    return undefined;
  const reject = (code: string): CorpRunDefenseAbilityAssessment => ({
    productive: false,
    serverId: String(action.payload?.targetServerId),
    value: 0,
    evidenceCode: code,
  });
  const q = validatePostPassIceMoveQuote(input, action);
  if (!q) return reject("corp_post_pass_ice_move_projection_unavailable");
  const view = input.playerView,
    run = view.run!;
  const target = view.servers.find((s) => s.id === q.targetServerId)!;
  const origin = view.servers.find((s) => s.id === q.sourceServerId)!;
  const effective = q.movedIce.effectiveRunQuote!;
  // Giving up a central or a currently occupied remote is not modelled as zero loss.
  // The narrow route admits only a visibly empty remote donor and a current lethal theft.
  if (!isRemoteServerTarget(origin.id) || origin.root.length !== 0)
    return reject("corp_post_pass_ice_move_origin_protection_unassessed");
  const cards = target.id === "hq" ? view.own.gripOrHq : target.root;
  if (
    !cards.some(
      (c) =>
        c.known &&
        c.type === "agenda" &&
        typeof c.agendaPoints === "number" &&
        c.agendaPoints + view.opponent.agendaPoints >= view.agendaPointsToWin,
    )
  )
    return reject("corp_post_pass_ice_move_no_current_terminal_agenda");
  const rig = view.opponent.rig ?? [];
  const budget = () =>
    runnerRunPathCreditBudgetWithVisiblePools(
      view.opponent.credits + (run.badPublicityCredits ?? 0),
      rig,
      { liquidCredits: view.opponent.credits },
    );
  const beforeAssessment = assessKnownRezzedIcePath(
    [],
    rig,
    budget(),
    target.root,
    view.own.credits,
    currentRunPathContext(input),
  );
  const before = quoteCorpRemotePath({
    assessment: beforeAssessment,
    expectedKnownIceCount: 0,
    runnerCreditBudgetBefore: budget(),
  });
  const afterIce = currentRunEncounterPath(
    input,
    target.id,
    [{ ...q.movedIce, effectiveRunQuote: effective }],
    0,
  );
  const after = assessKnownRezzedIcePath(
    afterIce,
    rig,
    budget(),
    target.root,
    q.corpCreditsAfterMove,
    currentRunPathContext(input),
  );
  const knownStop =
    after.noAccessReason === "known_path_unpayable" ||
    (after.noAccessReason === "missing_breaker_coverage" &&
      after.knownPathBlockedByMissingCoverage === true);
  if (
    before.accessStatus !== "reachable" ||
    after.blocked !== true ||
    after.canReachAccess !== false ||
    !knownStop ||
    after.hasBypassOrSpecialAccessPlan ||
    (after.conditionalAccessReasons?.length ?? 0) > 0
  )
    return reject("corp_post_pass_ice_move_no_proven_current_terminal_stop");
  return {
    productive: true,
    serverId: target.id,
    value: 1_000,
    evidenceCode: `corp_post_pass_ice_move_blocks_current_terminal_agenda:${origin.id}:${target.id}:${action.actionId}`,
  };
}
