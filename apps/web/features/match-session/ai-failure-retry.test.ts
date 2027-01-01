import { expect, it } from "vitest";
import type { PublicGameEvent } from "@netgrid/shared";
import { confirmedAiRetry } from "./ai-failure";

it("requires a real matching public AI action after retry, not a send or human action", () => {
  const retry = {matchId:"M", side:"runner" as const, aiSide:"corp" as const, stateVersion:42};
  const action: PublicGameEvent = {
    eventId: 1, type:"gain_credit", stateVersionBefore:42, stateVersionAfter:43,
    publicPayload:{actor:"corp", actionType:"gain_credit"},
  };
  const make = (events: PublicGameEvent[], version=43) => ({
    matchId:"M",side:"runner" as const,playerView:{stateVersion:version,publicEvents:events},
  });
  expect(confirmedAiRetry(retry,make([action]))).toBe(true);
  expect(confirmedAiRetry(retry,make([],42))).toBe(false);
  expect(confirmedAiRetry(retry,make([{...action,publicPayload:{actor:"runner",actionType:"gain_credit"}}]))).toBe(false);
  expect(confirmedAiRetry(retry,make([{...action,publicPayload:{actor:"corp"}}]))).toBe(false);
  expect(confirmedAiRetry(retry,{...make([action]),matchId:"foreign"})).toBe(false);
  expect(confirmedAiRetry(retry,make([{...action,stateVersionBefore:41}]))).toBe(false);
});
