import type { AccountMatchStatisticsService } from "./account-statistics";
import { isIssueReference } from "./issue-reporter";
import type { MultiplayerService } from "./multiplayer";
import {
  PrivateDiagnosticConsent,
  type DiagnosticSeat,
} from "./private-diagnostic-consent";
import {
  createPrivateDiagnosticSink,
  expireDiagnosticOutbox,
} from "./private-diagnostic-sink";

export function configuredPrivateDiagnostics(
  service: MultiplayerService,
  statistics: AccountMatchStatisticsService | undefined,
  env: NodeJS.ProcessEnv = process.env,
) {
  if (env.NETGRID_PRIVATE_DIAGNOSTICS !== "enabled") return undefined;
  const recipientId = env.NETGRID_DIAGNOSTIC_RECIPIENT_ID;
  const recipientLabel = env.NETGRID_DIAGNOSTIC_RECIPIENT_LABEL;
  const directory = env.NETGRID_DIAGNOSTIC_OUTBOX;
  const retentionDays = Number(env.NETGRID_DIAGNOSTIC_RETENTION_DAYS ?? "7");
  if (!recipientId || !recipientLabel || !directory)
    throw Error("diagnostic_configuration_invalid");
  const url = env.NETGRID_DIAGNOSTIC_ENDPOINT;
  const writerFile = env.NETGRID_DIAGNOSTIC_WRITER_FILE;
  const sink = createPrivateDiagnosticSink({
    directory,
    recipient: recipientId,
    retentionDays,
    ...(url ? { url } : {}),
    ...(writerFile ? { writerFile } : {}),
  });
  const expire = () => {
    void expireDiagnosticOutbox(directory, retentionDays).catch(
      () => undefined,
    );
  };
  const reap = setInterval(expire, 60 * 60_000);
  reap.unref();
  expire();
  type Bindings = Awaited<
    ReturnType<AccountMatchStatisticsService["bindingsForMatch"]>
  >;
  type Approval = { accountId: string; slot: "player_a" | "player_b" };
  type Input = {
    matchId: string;
    side: import("@netgrid/shared").Side;
    actorAccountId: string;
    sessionToken: string;
    matchVersion: number;
    stateVersion: number;
    incidentReference?: string;
  };
  const authorizes = (bindings: Bindings, approvals: readonly Approval[]) =>
    approvals.every((a) =>
      bindings.some(
        (b) => b.accountId === a.accountId && b.participantSlot === a.slot,
      ),
    );
  const seat = (input: Input, approvals: readonly Approval[] = []) => ({
    matchId: input.matchId,
    side: input.side,
    sessionToken: input.sessionToken,
    resolveAccountSlot: async () => {
      const bindings = await statistics?.bindingsForMatch(input.matchId);
      if (!bindings || !authorizes(bindings, approvals)) return undefined;
      // Refuse ambiguous bindings instead of picking an arbitrary slot.
      const assignments = bindings.filter(
        (x) => x.accountId === input.actorAccountId,
      );
      return assignments.length === 1
        ? assignments[0]?.participantSlot
        : undefined;
    },
  });
  const forConsent = (
    input: Input,
    result: Awaited<
      ReturnType<MultiplayerService["revalidatePrivateDiagnosticCapture"]>
    >,
  ): DiagnosticSeat | undefined => {
    if (!result || result.mode === "ai_vs_ai") return undefined;
    const {
      reference,
      capturedAt,
      mode,
      phase,
      turn,
      stateVersion,
      matchVersion,
      lastPublicAction,
      errorClass,
      game,
      slot,
    } = result;
    const facts = {
      occurredAt: capturedAt,
      mode,
      side: input.side,
      phase,
      stateVersion,
      matchVersion,
      ...(turn !== undefined ? { turn } : {}),
      ...(lastPublicAction ? { lastPublicAction } : {}),
      ...(errorClass ? { errorClass } : {}),
      ...(game.compatibility.buildNumber
        ? { engineBuild: game.compatibility.buildNumber }
        : {}),
    };
    return {
      continuity: `${reference}:${matchVersion}:${stateVersion}:${game.expectedStateHash}`,
      reference,
      side: input.side,
      slot,
      required: mode === "human_vs_human" ? ["corp", "runner"] : [input.side],
      stateVersion,
      matchVersion: input.matchVersion,
      game,
      failure: errorClass,
      facts,
    };
  };
  return new PrivateDiagnosticConsent({
    recipientId,
    recipientLabel,
    retentionDays,
    sink,
    onClose: () => clearInterval(reap),
    verifyApprovals: async (matchId, approvals) => {
      const bindings = await statistics?.bindingsForMatch(matchId);
      return Boolean(bindings && authorizes(bindings, approvals));
    },
    capture: async (input) => {
      if (!statistics) return undefined;
      if (
        input.incidentReference !== undefined &&
        !isIssueReference(input.incidentReference)
      )
        return undefined;
      const result =
        input.incidentReference !== undefined
          ? await service.revalidatePrivateDiagnosticCapture({
              ...seat(input),
              reference: input.incidentReference,
            })
          : await service.preparePrivateDiagnosticCapture({
              ...seat(input),
              stateVersion: input.stateVersion,
              matchVersion: input.matchVersion,
            });
      return forConsent(input, result);
    },
    authorizeFull: async (input, start) => {
      if (!statistics || !isIssueReference(input.incidentReference)) return;
      await service.revalidatePrivateDiagnosticCapture(
        {
          ...seat(input, input.approvals),
          reference: input.incidentReference,
        },
        (result) => {
          const captured = forConsent(input, result);
          if (captured) start(captured);
        },
      );
    },
  });
}
