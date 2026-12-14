import type {
  MatchSessionBinding,
  MatchSessionState,
} from "./match-session-state";

export type MatchEntryOperation =
  | { kind: "create" | "join" }
  | { kind: "rejoin"; matchId: string };
export type MatchEntryKind = MatchEntryOperation["kind"];
export type MatchEntryAccountBinding = {
  accountId: string | null;
  csrfToken: string;
};
type EntryBinding = {
  session: MatchSessionBinding;
  account: MatchEntryAccountBinding;
};
export type MatchEntryRequest = {
  isCurrent(): boolean;
  finish(): void;
};

/** One entry may prepare or open a session in the current account context. */
export function createMatchEntryRequests({
  sessionState,
  account,
  setPending,
}: {
  sessionState: Pick<MatchSessionState, "captureSession" | "isCurrent">;
  account: () => MatchEntryAccountBinding;
  setPending: (operation: MatchEntryOperation | null) => void;
}) {
  let active: MatchEntryRequest | null = null;
  const capture = (): EntryBinding => ({
    session: sessionState.captureSession(),
    account: account(),
  });
  const isCurrentBinding = (binding: EntryBinding) =>
    sessionState.isCurrent(binding.session) && binding.account === account();

  return {
    capture,
    begin(
      operation: MatchEntryOperation,
      binding: EntryBinding,
    ): MatchEntryRequest | null {
      if (!isCurrentBinding(binding) || active?.isCurrent()) return null;
      const request: MatchEntryRequest = {
        isCurrent: () => active === request && isCurrentBinding(binding),
        finish: () => {
          if (active !== request) return;
          active = null;
          setPending(null);
        },
      };
      active = request;
      setPending(operation);
      return request;
    },
    discardStale() {
      if (active && !active.isCurrent()) active.finish();
    },
    invalidate() {
      active = null;
    },
  };
}

export type MatchEntryRequests = ReturnType<typeof createMatchEntryRequests>;
