import type {
  SealedRecipe,
  SealedFeasibility,
  SealedSessionView,
  SealedSessionSummary,
  SealedDraftInput,
  SealedBuildSettings,
  SealedBuildSettingsRequest,
} from "@netgrid/decks";
import { accountRequest, type AccountFetch } from "../account/account-client";

const path = "/api/account/sealed";
function sessionPath(sessionId: string) {
  return `${path}/${encodeURIComponent(sessionId)}`;
}
function write(method: string, csrfToken: string, body?: unknown): RequestInit {
  return {
    method,
    headers: { "x-netgrid-csrf": csrfToken },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  };
}
export function previewSealed(
  recipe: SealedRecipe,
  csrf: string,
  fetcher: AccountFetch = fetch,
) {
  return accountRequest<{ feasibility: SealedFeasibility }>(
    fetcher,
    `${path}/preview`,
    write("POST", csrf, { recipe }),
  );
}
/** Avoid sending meaningless hidden clock/fallback values; legacy requests keep their old fingerprint. */
export function sealedBuildRequest(
  settings: SealedBuildSettings,
): SealedBuildSettingsRequest {
  if (!settings.play) return settings;
  const { initialMinutes, betweenMinutes, allowFallback, ...base } = settings;
  return {
    ...base,
    ...(settings.timing === "sync" ? { initialMinutes } : {}),
    ...(settings.timing === "sync" && settings.deckChange
      ? { betweenMinutes, allowFallback }
      : {}),
  };
}
export function createSealed(
  input: {
    requestId: string;
    recipe: SealedRecipe;
    initialSide: "corp" | "runner" | "random";
    buildSettings?: SealedBuildSettings;
  },
  csrf: string,
  fetcher: AccountFetch = fetch,
) {
  return accountRequest<{ session: SealedSessionView }>(
    fetcher,
    path,
    write("POST", csrf, {
      ...input,
      ...(input.buildSettings
        ? { buildSettings: sealedBuildRequest(input.buildSettings) }
        : {}),
    }),
  );
}
export function listSealed(
  fetcher: AccountFetch = fetch,
  signal?: AbortSignal,
) {
  return accountRequest<{ sessions: SealedSessionSummary[] }>(fetcher, path, {
    method: "GET",
    ...(signal ? { signal } : {}),
  });
}
export function loadSealed(id: string, fetcher: AccountFetch = fetch) {
  return accountRequest<{ session: SealedSessionView }>(
    fetcher,
    sessionPath(id),
    { method: "GET" },
  );
}
export function createSealedDraft(
  id: string,
  draft: SealedDraftInput,
  csrf: string,
  fetcher: AccountFetch = fetch,
) {
  return accountRequest<{ session: SealedSessionView }>(
    fetcher,
    `${sessionPath(id)}/drafts`,
    write("POST", csrf, { draft }),
  );
}
export function saveSealedDraft(
  id: string,
  draftId: string,
  draft: SealedDraftInput,
  expectedVersion: number,
  csrf: string,
  fetcher: AccountFetch = fetch,
) {
  return accountRequest<{ session: SealedSessionView }>(
    fetcher,
    `${sessionPath(id)}/drafts/${encodeURIComponent(draftId)}`,
    write("PUT", csrf, { draft, expectedVersion }),
  );
}
export function deleteSealedDraft(
  id: string,
  draftId: string,
  csrf: string,
  fetcher: AccountFetch = fetch,
) {
  return accountRequest<{ session: SealedSessionView }>(
    fetcher,
    `${sessionPath(id)}/drafts/${encodeURIComponent(draftId)}`,
    write("DELETE", csrf),
  );
}
export function registerSealedDraft(
  id: string,
  draftId: string,
  expectedVersion: number,
  csrf: string,
  fetcher: AccountFetch = fetch,
) {
  return accountRequest<{ session: SealedSessionView }>(
    fetcher,
    `${sessionPath(id)}/register`,
    write("POST", csrf, { draftId, expectedVersion }),
  );
}

export type { SealedPvpProposalView as SealedProposalView } from "@netgrid/decks";
import type { SealedPvpProposalView as SealedProposalView } from "@netgrid/decks";
const proposalsPath = `${path}/proposals`;
export function proposeSealed(
  input: {
    requestId: string;
    recipe: SealedRecipe;
    initialSide: "corp" | "runner" | "random";
    buildSettings?: SealedBuildSettings;
  },
  csrf: string,
  fetcher: AccountFetch = fetch,
) {
  return accountRequest<{ proposal: SealedProposalView }>(
    fetcher,
    proposalsPath,
    write("POST", csrf, {
      ...input,
      ...(input.buildSettings
        ? { buildSettings: sealedBuildRequest(input.buildSettings) }
        : {}),
    }),
  );
}
export function listSealedProposals(
  fetcher: AccountFetch = fetch,
  signal?: AbortSignal,
) {
  return accountRequest<{ proposals: SealedProposalView[] }>(
    fetcher,
    proposalsPath,
    { method: "GET", ...(signal ? { signal } : {}) },
  );
}
export function getSealedProposal(code: string, fetcher: AccountFetch = fetch) {
  return accountRequest<{ proposal: SealedProposalView }>(
    fetcher,
    `${proposalsPath}/${encodeURIComponent(code)}`,
    { method: "GET" },
  );
}
export function withdrawSealedProposal(
  id: string,
  csrf: string,
  fetcher: AccountFetch = fetch,
) {
  return accountRequest<{ withdrawn: true }>(
    fetcher,
    `${proposalsPath}/${encodeURIComponent(id)}/withdraw`,
    write("POST", csrf, {}),
  );
}
export function acceptSealedProposal(
  proposal: SealedProposalView,
  csrf: string,
  fetcher: AccountFetch = fetch,
) {
  return accountRequest<{ session: SealedSessionView }>(
    fetcher,
    `${proposalsPath}/${encodeURIComponent(proposal.proposalId)}/accept`,
    write("POST", csrf, {
      recipe: proposal.recipe,
      initialSide: proposal.initialSide,
      ...(proposal.buildSettings
        ? { buildSettings: sealedBuildRequest(proposal.buildSettings) }
        : {}),
    }),
  );
}

export type { SealedBuildAction } from "@netgrid/decks";
import type { SealedBuildAction } from "@netgrid/decks";
export function updateSealedBuild(
  id: string,
  input: SealedBuildAction & { readyId?: string },
  csrf: string,
  fetcher: AccountFetch = fetch,
) {
  return accountRequest<{ session: SealedSessionView; awaitingPeer?: true }>(
    fetcher,
    `${sessionPath(id)}/build`,
    write("POST", csrf, input),
  );
}
