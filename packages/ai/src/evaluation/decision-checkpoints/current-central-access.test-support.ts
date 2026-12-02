import { createGameAfterSetup } from "@netgrid/engine";
import { quoteCorpCurrentCentralAccess } from "../../../../engine/src/game/view/corp-central-access-quotes";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";

/** Explicit component companion of old pre-breach inputs. The caller supplies
 * the committed access depth; ordinary forecasts cannot certify it on their
 * own. All surrounding board facts and the original capture stay unchanged. */
export function bindCurrentCentralAccessCompanion(
  input: AiDecisionInputWithDeckCapabilities,
  committedAccessCount: number,
): void {
  const view = input.playerView;
  const run = view.run;
  if (
    input.side !== "corp" ||
    !run ||
    run.runId === undefined ||
    run.breach ||
    !Number.isSafeInteger(committedAccessCount) ||
    committedAccessCount < 1
  )
    throw new Error("current_access_fixture_requires_prebreach_run");
  if (run.position === undefined)
    throw new Error("current_access_fixture_requires_position");
  const serverId = run.accessServerOverride ?? run.attackedServerId;
  const forecast = view.corpCentralAccessQuotes?.find(
    (quote) => quote.serverId === serverId,
  );
  if (!forecast || forecast.stateVersion !== view.stateVersion)
    throw new Error("current_access_fixture_requires_current_forecast");
  const state = createGameAfterSetup({
    seed: "current-central-access-component",
  });
  state.stateVersion = view.stateVersion;
  // Only the producer's run/depth/forecast inputs are modeled here. No hidden
  // card, R&D order, future action or whole historical state is reconstructed.
  state.run = {
    runId: run.runId,
    attackedServerId: run.attackedServerId,
    phase: run.phase,
    position: run.position,
    successful: false,
    brokenSubroutineIndexes: [],
    resolvedSubroutineIndexes: [],
    ignoredSubroutineIndexes: [],
    accessCount: committedAccessCount,
    ...(run.badPublicityCredits !== undefined
      ? { badPublicityCredits: run.badPublicityCredits }
      : {}),
    ...(run.accessServerOverride
      ? { accessServerOverride: run.accessServerOverride }
      : {}),
  };
  const quote = quoteCorpCurrentCentralAccess(
    state,
    view.corpCentralAccessQuotes,
  );
  if (!quote || quote.serverId !== serverId)
    throw new Error("current_access_fixture_quote_unavailable");
  view.corpCurrentCentralAccessQuote = quote;
}
