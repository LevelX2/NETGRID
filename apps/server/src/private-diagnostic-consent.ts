import { createHash, randomUUID } from "node:crypto";
import type { PublicIssueFacts } from "./issue-reporter";

type Side = "corp" | "runner";
export type DiagnosticScope = "technical" | "full";
export type DiagnosticStatus =
  | "not_requested"
  | "awaiting_consent"
  | "queued"
  | "stored"
  | "transport_failed"
  | "unavailable";
export type DiagnosticPolicy = {
  recipientId: string;
  recipientLabel: string;
  retentionDays: number;
  policyVersion: string;
};
type Actor = { accountId: string; seatToken?: string };
type Technical = {
  occurredAt: string;
  area: string;
  language?: string;
  environment?: "desktop" | "mobile" | "unknown";
  online?: boolean;
  side?: Side;
  stateVersion?: number;
  matchVersion?: number;
  reason?:
    | "ai_decision_failed"
    | "ai_exception"
    | "action_exception"
    | "engine_rejected"
    | "ai_engine_action_rejected"
    | "ai_decision_action_not_legal";
};
export type DiagnosticEnvelope = {
  version: 1;
  reference: string;
  deliveryId: string;
  recipient: string;
  generatedAt: string;
  scopes: DiagnosticScope[];
  technical?: Technical;
  game?: unknown;
};
export type DiagnosticSeat = {
  /** Internal lineage key; never returned to the browser or exporter. */
  continuity: string;
  reference?: string;
  /** Current membership may differ at a reconnect or after an undo. */
  side: Side;
  slot: "player_a" | "player_b";
  required: Side[];
  stateVersion: number;
  matchVersion: number;
  game?: unknown;
  failure?: unknown;
  facts?: PublicIssueFacts;
};
type RequestBinding = {
  matchId: string;
  side: Side;
  stateVersion: number;
  matchVersion: number;
};
type CaptureInput = RequestBinding & {
  actorAccountId: string;
  sessionToken: string;
  incidentReference?: string;
};
type ApprovalBinding = { accountId: string; slot: "player_a" | "player_b" };
type Delivery = {
  status?: "queued" | "stored" | "transport_failed";
  envelope?: DiagnosticEnvelope;
  sending: boolean;
  retryAuthorized?: boolean;
};
type ScopeStatus =
  | NonNullable<Delivery["status"]>
  | "not_requested"
  | "sending"
  | "awaiting_consent";
type ConsentIntents = Record<
  DiagnosticScope,
  { epoch: number; pending: Set<symbol> }
>;

function newIntents(): ConsentIntents {
  return {
    technical: { epoch: 0, pending: new Set() },
    full: { epoch: 0, pending: new Set() },
  };
}

function handedOff(delivery: Delivery): boolean {
  return (
    delivery.sending ||
    delivery.status === "queued" ||
    delivery.status === "stored"
  );
}

function deliveryStatus(
  delivery: Delivery,
  fallback: ScopeStatus,
): ScopeStatus {
  return delivery.sending ? "sending" : (delivery.status ?? fallback);
}
type Options = {
  recipientId: string;
  recipientLabel: string;
  retentionDays: number;
  verifyApprovals: (
    matchId: string,
    approvals: readonly ApprovalBinding[],
  ) => Promise<boolean>;
  capture: (parameters: CaptureInput) => Promise<DiagnosticSeat | undefined>;
  /** Real provider checks the live timeline and all account bindings together. */
  authorizeFull?: (
    parameters: CaptureInput & { approvals: readonly ApprovalBinding[] },
    start: (current: DiagnosticSeat) => void,
  ) => Promise<void>;
  sink: (
    envelope: DiagnosticEnvelope,
    technicalSlot?: ApprovalBinding["slot"],
  ) => Promise<"stored" | "queued">;
  now?: () => number;
  onClose?: () => void;
};
type Open = {
  actor: Actor;
  technical: Technical;
  technicalDelivery: Delivery;
  intents: ConsentIntents;
  facts?: PublicIssueFacts;
  binding?: RequestBinding;
  slot?: "player_a" | "player_b";
};
type Incident = {
  reference: string;
  created: number;
  continuity: string;
  required: Side[];
  seat?: DiagnosticSeat;
  opens: Map<string, Open>;
  approvals: Map<Side, string>;
  fullDelivery: Delivery;
};
const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const windows = 15 * 60_000;
const maxInFlight = 48;
const areas = new Set([
  "home",
  "game",
  "play",
  "games",
  "recent",
  "options",
  "account",
  "match",
  "lobby",
  "decks",
  "cards",
  "settings",
  "catalog",
  "profile",
  "statistics",
  "deckbuilder",
  "about",
  "other",
]);
const reasons = new Set<Technical["reason"]>([
  "ai_decision_failed",
  "ai_exception",
  "action_exception",
  "engine_rejected",
  "ai_engine_action_rejected",
  "ai_decision_action_not_legal",
]);
const version = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const isSide = (v: unknown): v is Side => v === "corp" || v === "runner";
function limited(
  value: unknown,
  expression: RegExp,
  max: number,
): value is string {
  return (
    typeof value === "string" && value.length <= max && expression.test(value)
  );
}
function reject(): never {
  throw Error("diagnostic_request_rejected");
}
function record(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v)) reject();
  return v as Record<string, unknown>;
}
function binding(input: Record<string, unknown>): RequestBinding | undefined {
  if (input.matchId === undefined) return;
  if (
    !limited(input.matchId, /^[a-zA-Z0-9_-]+$/, 100) ||
    !isSide(input.side) ||
    !version(input.stateVersion) ||
    !version(input.matchVersion)
  )
    reject();
  return {
    matchId: input.matchId,
    side: input.side,
    stateVersion: input.stateVersion,
    matchVersion: input.matchVersion,
  };
}
function technical(
  input: Record<string, unknown>,
  now: number,
  seat?: DiagnosticSeat,
): Technical {
  const c = input.client === undefined ? {} : record(input.client);
  const reason =
    typeof seat?.failure === "string" &&
    reasons.has(seat.failure as Technical["reason"])
      ? (seat.failure as NonNullable<Technical["reason"]>)
      : undefined;
  return {
    occurredAt: seat?.facts?.occurredAt ?? new Date(now).toISOString(),
    area:
      typeof input.area === "string" && areas.has(input.area)
        ? input.area
        : "other",
    ...(limited(c.language, /^(?:de|en|fr)(?:-[A-Z]{2})?$/, 5)
      ? { language: c.language }
      : {}),
    ...(c.environment === "desktop" ||
    c.environment === "mobile" ||
    c.environment === "unknown"
      ? { environment: c.environment }
      : {}),
    ...(typeof c.online === "boolean" ? { online: c.online } : {}),
    ...(seat
      ? {
          side: seat.side,
          stateVersion: seat.stateVersion,
          matchVersion: seat.matchVersion,
        }
      : {}),
    ...(reason ? { reason } : {}),
  };
}
function signedPolicy(
  input: Omit<DiagnosticPolicy, "policyVersion">,
): DiagnosticPolicy {
  if (
    !limited(input.recipientId, /^[a-z0-9][a-z0-9_.-]*$/, 64) ||
    !limited(input.recipientLabel, /^[\p{L}\p{M}\p{N} ()_.-]+$/u, 100) ||
    !Number.isInteger(input.retentionDays) ||
    input.retentionDays < 1 ||
    input.retentionDays > 30
  )
    reject();
  return {
    ...input,
    policyVersion: createHash("sha256")
      .update(JSON.stringify(input))
      .digest("hex")
      .slice(0, 32),
  };
}
function available(game: unknown) {
  if (!game) return false;
  try {
    const serialized = JSON.stringify(game, (key, value: unknown) => {
      if (
        /^(?:account(?:Id|Email|Name)|sessionToken|reconnectToken|authToken|authorization|password|secret|apiKey|credential|credentials|rawLog|ipAddress)$/i.test(
          key,
        )
      )
        reject();
      return value;
    });
    return Buffer.byteLength(serialized, "utf8") < 4 * 1024 * 1024;
  } catch {
    return false;
  }
}
const priorities: DiagnosticStatus[] = [
  "transport_failed",
  "awaiting_consent",
  "stored",
  "queued",
  "unavailable",
  "not_requested",
];
function aggregate(i: Incident, opened: Open): DiagnosticStatus {
  const full =
    i.fullDelivery.status ??
    (i.approvals.size ? "awaiting_consent" : "not_requested");
  return (
    priorities.find(
      (s) => full === s || opened.technicalDelivery.status === s,
    ) ?? "not_requested"
  );
}

function hasOwnFullApproval(i: Incident, opened: Open) {
  return (
    opened.binding !== undefined &&
    i.approvals.get(opened.binding.side) === opened.actor.accountId
  );
}

function withdrawScope(
  i: Incident,
  opened: Open,
  scope: DiagnosticScope,
): boolean {
  const intent = opened.intents[scope];
  const delivery = scope === "full" ? i.fullDelivery : opened.technicalDelivery;
  // Do not change authorizations already handed off. In particular, queued
  // is a protected operator export, not a local uncommitted consent.
  if (handedOff(delivery)) return false;
  const pending = intent.pending.size !== 0;
  intent.epoch++;
  intent.pending.clear();
  if (scope === "full") {
    const own = hasOwnFullApproval(i, opened);
    if (own) i.approvals.delete(opened.binding!.side);
    return pending || own;
  }
  const retry = delivery.retryAuthorized === true;
  delete delivery.retryAuthorized;
  // Failure may mean an uncertain receipt. Keep the delivery record and ID,
  // but no longer treat the old consent as permission to try again.
  return pending || retry;
}

function isSending(i: Incident): boolean {
  return (
    i.fullDelivery.sending ||
    [...i.opens.values()].some((opened) => opened.technicalDelivery.sending)
  );
}

export class PrivateDiagnosticConsent {
  readonly policy: DiagnosticPolicy;
  private readonly tracked = new Map<string, Incident>();
  private readonly accountCalls = new Map<
    string,
    { period: number; count: number }
  >();
  constructor(private readonly options: Options) {
    this.policy = signedPolicy({
      recipientId: options.recipientId,
      recipientLabel: options.recipientLabel,
      retentionDays: options.retentionDays,
    });
  }
  close() {
    this.options.onClose?.();
  }
  private now() {
    return this.options.now?.() ?? Date.now();
  }
  private expire() {
    const until = this.now() - windows;
    for (const [id, i] of this.tracked)
      if (i.created < until && !isSending(i)) this.tracked.delete(id);
    for (const [id, p] of this.accountCalls)
      if (p.period < until) this.accountCalls.delete(id);
  }
  private limit(actor: Actor) {
    this.expire();
    const before = this.accountCalls.get(actor.accountId);
    if (before) {
      if (before.count >= 20) throw Error("diagnostic_rate_limited");
      before.count++;
    } else {
      if (this.accountCalls.size >= 1024)
        throw Error("diagnostic_rate_limited");
      this.accountCalls.set(actor.accountId, { period: this.now(), count: 1 });
    }
  }
  private get(id: unknown, actor: Actor) {
    if (!limited(id, uuid, 36)) reject();
    const incident = this.tracked.get(id);
    const opened = incident?.opens.get(actor.accountId);
    if (!incident || !opened) reject();
    return { incident, opened };
  }
  private preview(i: Incident, opened: Open) {
    return {
      reference: i.reference,
      policy: this.policy,
      available: { technical: true, full: available(i.seat?.game) },
      fullRequiresBoth: i.required.length === 2,
      status: aggregate(i, opened),
      ownFullPending:
        !handedOff(i.fullDelivery) &&
        (hasOwnFullApproval(i, opened) ||
          opened.intents.full.pending.size !== 0),
      scopeStatuses: {
        technical: deliveryStatus(opened.technicalDelivery, "not_requested"),
        full: deliveryStatus(
          i.fullDelivery,
          i.approvals.size ? "awaiting_consent" : "not_requested",
        ),
      },
    };
  }
  async open(inputValue: unknown, actor: Actor) {
    this.limit(actor);
    const input = record(inputValue),
      exact = binding(input);
    let seat: DiagnosticSeat | undefined;
    if (exact && actor.seatToken) {
      seat = await this.options.capture({
        ...exact,
        actorAccountId: actor.accountId,
        sessionToken: actor.seatToken,
      });
      if (!seat) reject();
      if (
        seat.side !== exact.side ||
        seat.stateVersion !== exact.stateVersion ||
        seat.matchVersion !== exact.matchVersion ||
        !seat.required.includes(seat.side) ||
        ![1, 2].includes(seat.required.length) ||
        new Set(seat.required).size !== seat.required.length
      )
        reject();
    }
    const continuity = seat?.continuity ?? randomUUID();
    let incident = [...this.tracked.values()].find(
      (x) => x.continuity === continuity,
    );
    if (!incident) {
      if (this.tracked.size >= maxInFlight)
        throw Error("diagnostic_rate_limited");
      const reference = seat?.reference ?? randomUUID();
      if (!uuid.test(reference) || this.tracked.has(reference)) reject();
      incident = {
        reference,
        continuity,
        created: this.now(),
        required: seat?.required ?? [],
        ...(seat ? { seat } : {}),
        opens: new Map(),
        approvals: new Map(),
        fullDelivery: { sending: false },
      };
      this.tracked.set(reference, incident);
    }
    const previous = incident.opens.get(actor.accountId);
    if (incident.opens.size >= 2 && !previous) reject();
    if (
      previous?.binding &&
      (previous.binding.side !== exact?.side ||
        previous.binding.matchId !== exact?.matchId ||
        previous.binding.matchVersion !== exact?.matchVersion ||
        previous.binding.stateVersion !== exact?.stateVersion ||
        previous.slot !== seat?.slot)
    )
      reject();
    // Two genuinely distinct participants may join only their actual seat.
    if (
      seat &&
      [...incident.opens.entries()].some(
        ([accountId, opened]) =>
          accountId !== actor.accountId &&
          (opened.binding?.side === seat.side || opened.slot === seat.slot),
      )
    )
      reject();
    // Technical data (and its stable retry identity) always belongs to its
    // own account, not to whichever participant opened this reference first.
    const opened: Open = {
      actor: { accountId: actor.accountId },
      technical: previous?.technicalDelivery.envelope
        ? previous.technical
        : technical(input, this.now(), seat),
      technicalDelivery: previous?.technicalDelivery ?? { sending: false },
      intents: previous?.intents ?? newIntents(),
      ...(seat?.facts ? { facts: seat.facts } : {}),
      ...(exact && seat ? { binding: exact, slot: seat.slot } : {}),
    };
    incident.opens.set(actor.accountId, opened);
    return this.preview(incident, opened);
  }
  publicContext(reference: unknown, actor: Actor) {
    this.expire();
    if (!limited(reference, uuid, 36)) return;
    const i = this.tracked.get(reference);
    const opened = i?.opens.get(actor.accountId);
    if (!i || !opened) return;
    return {
      reference: i.reference,
      privateReportStatus: aggregate(i, opened),
      facts: opened.facts,
    };
  }
  async command(inputValue: unknown, actor: Actor) {
    const input = record(inputValue);
    if (input.action === "open") return this.open(input, actor);
    this.limit(actor);
    const { incident, opened } = this.get(input.reference, actor);
    if (
      input.recipientId !== this.policy.recipientId ||
      input.policyVersion !== this.policy.policyVersion
    )
      reject();
    if (input.action === "withdraw") {
      const withdrawnScopes = (["technical", "full"] as const).filter((scope) =>
        withdrawScope(incident, opened, scope),
      );
      return { ...this.preview(incident, opened), withdrawnScopes };
    }
    if (
      input.action !== "submit" ||
      !Array.isArray(input.scopes) ||
      input.scopes.length < 1 ||
      input.scopes.length > 2 ||
      input.scopes.some((x) => x !== "technical" && x !== "full") ||
      new Set(input.scopes).size !== input.scopes.length
    )
      reject();
    const scopes = input.scopes as DiagnosticScope[];
    const withdrawnScopes: DiagnosticScope[] = [];
    // A changed scope replaces this account's unsent, omitted authorizations.
    // In particular, technical-only revokes any old full consent synchronously,
    // before capture/sink or any other asynchronous work.
    for (const scope of ["technical", "full"] as const)
      if (!scopes.includes(scope) && withdrawScope(incident, opened, scope))
        withdrawnScopes.push(scope);
    if (
      scopes.includes("full") &&
      (!opened.binding || !actor.seatToken || !available(incident.seat?.game))
    )
      reject();

    const token = Symbol();
    const epochs = {
      technical: opened.intents.technical.epoch,
      full: opened.intents.full.epoch,
    };
    for (const scope of scopes) opened.intents[scope].pending.add(token);
    const stillCurrent = (scope: DiagnosticScope) =>
      this.tracked.get(incident.reference) === incident &&
      incident.created + windows >= this.now() &&
      opened.intents[scope].epoch === epochs[scope];

    try {
      if (scopes.includes("full") && !handedOff(incident.fullDelivery)) {
        const last = await this.options.capture({
          ...opened.binding!,
          actorAccountId: actor.accountId,
          sessionToken: actor.seatToken!,
          incidentReference: incident.reference,
        });
        if (
          !stillCurrent("full") ||
          !last ||
          last.continuity !== incident.continuity ||
          last.side !== opened.binding!.side ||
          last.slot !== opened.slot
        )
          reject();
        const other = [...incident.approvals.entries()].find(
          ([side, id]) => side !== last.side && id === actor.accountId,
        );
        if (other) reject();
        const existing = incident.approvals.get(last.side);
        if (existing && existing !== actor.accountId) reject();
        if (!handedOff(incident.fullDelivery))
          incident.approvals.set(last.side, actor.accountId);
      }
      if (scopes.includes("technical") && stillCurrent("technical")) {
        opened.intents.technical.pending.delete(token);
        await this.send(
          incident,
          "technical",
          opened.technicalDelivery,
          opened.technical,
          opened.slot,
        );
      }
      if (
        scopes.includes("full") &&
        stillCurrent("full") &&
        !handedOff(incident.fullDelivery)
      ) {
        const approvalPairs = incident.required.map((side) => {
          const accountId = incident.approvals.get(side);
          const member = accountId && incident.opens.get(accountId);
          return accountId && member && member.slot
            ? {
                side,
                accountId,
                slot: member.slot,
                epoch: member.intents.full.epoch,
              }
            : null;
        });
        if (approvalPairs.every((x) => x !== null)) {
          const requested = {
            ...opened.binding!,
            actorAccountId: actor.accountId,
            sessionToken: actor.seatToken!,
            incidentReference: incident.reference,
          };
          const approvals = approvalPairs.map(({ accountId, slot }) => ({
            accountId,
            slot,
          }));
          if (
            new Set(approvals.map(({ accountId }) => accountId)).size !==
              approvals.length ||
            new Set(approvals.map(({ slot }) => slot)).size !== approvals.length
          )
            reject();
          let sending: Promise<void> | undefined;
          const start = (current: DiagnosticSeat) => {
            if (
              !stillCurrent("full") ||
              current.continuity !== incident.continuity ||
              current.side !== opened.binding!.side ||
              current.slot !== opened.slot ||
              !approvalPairs.every(
                ({ side, accountId, epoch }) =>
                  incident.approvals.get(side) === accountId &&
                  incident.opens.get(accountId)?.intents.full.epoch === epoch,
              )
            )
              reject();
            opened.intents.full.pending.delete(token);
            sending = this.send(incident, "full", incident.fullDelivery);
          };
          if (this.options.authorizeFull)
            await this.options.authorizeFull(
              { ...requested, approvals },
              start,
            );
          else if (
            await this.options.verifyApprovals(requested.matchId, approvals)
          ) {
            const current = await this.options.capture(requested);
            if (current) start(current);
          }
          if (!sending) reject();
          await sending;
        }
      }
    } finally {
      for (const scope of scopes) opened.intents[scope].pending.delete(token);
    }
    return { ...this.preview(incident, opened), withdrawnScopes };
  }

  private async send(
    i: Incident,
    scope: DiagnosticScope,
    delivery: Delivery,
    technicalEvidence?: Technical,
    technicalSlot?: ApprovalBinding["slot"],
  ) {
    if (
      delivery.sending ||
      delivery.status === "stored" ||
      delivery.status === "queued"
    )
      return;
    if (scope === "full" && !available(i.seat?.game)) reject();
    const env = delivery.envelope ?? {
      version: 1 as const,
      reference: i.reference,
      deliveryId: randomUUID(),
      recipient: this.policy.recipientId,
      generatedAt: new Date(this.now()).toISOString(),
      scopes: [scope],
      ...(scope === "technical"
        ? { technical: technicalEvidence! }
        : { game: i.seat!.game }),
    };
    delivery.envelope = env;
    delivery.sending = true;
    try {
      delivery.status = await this.options.sink(env, technicalSlot);
      delete delivery.retryAuthorized;
    } catch {
      delivery.status = "transport_failed";
      if (scope === "technical") delivery.retryAuthorized = true;
    } finally {
      delivery.sending = false;
    }
  }
}
