import { createHash } from "node:crypto";
import type { ApiUserErrorCode } from "@netgrid/shared";
import type { ServerOverviewAnnouncement } from "./server-overview";
import { type BetaAdministrationStore } from "./beta-administration";
import {
  BetaPlayerAdmission,
  type BetaAdmissionSnapshot,
  type BetaAdmissionSettings,
  type BetaArea,
} from "./beta-player-admission";

const presenceLeaseMs = 18_000;
// Allow one missed 15-second check in the waiting room.
const waitingLeaseMs = 45_000;

export function waitingRoomResponse(
  status: ReturnType<BetaTransport["status"]>,
  announcement: ServerOverviewAnnouncement | null,
  knownRevision: unknown,
) {
  const {
    state,
    used,
    limit,
    offered,
    queuePosition,
    offerId,
    offerExpiresAt,
    admissionOpen,
    newMatchesOpen,
    maintenance,
    serverTime,
  } = status;
  const view = {
    state,
    used,
    limit,
    offered,
    queuePosition,
    offerId,
    offerExpiresAt,
    admissionOpen,
    newMatchesOpen,
    maintenance,
    announcement,
  };
  const revision = createHash("sha256")
    .update(JSON.stringify(view))
    .digest("base64url");
  return knownRevision === revision
    ? { unchanged: true, serverTime }
    : { ...view, revision, serverTime };
}
const connectionPattern = /^[a-zA-Z0-9_-]{12,96}$/;
const fixedAreas = new Set(["menu", "collection", "decks", "lobby"]);

export class BetaAccessError extends Error {
  constructor(
    readonly diagnosticCode: string,
    readonly code: ApiUserErrorCode = "bad_request",
  ) {
    super(diagnosticCode);
  }
}

export function betaConnectionId(value: unknown): string {
  if (typeof value !== "string" || !connectionPattern.test(value))
    throw new BetaAccessError("beta_connection_invalid");
  return value;
}

export class BetaTransport {
  readonly admission: BetaPlayerAdmission;
  private readonly httpPresence = new Map<
    string,
    { accountId: string; sessionId: string; expiresAt: number }
  >();
  private readonly operations = new Set<string>();
  private serialized = "";

  constructor(
    readonly store: BetaAdministrationStore<BetaAdmissionSnapshot>,
    private readonly now = Date.now,
  ) {
    const snapshot = store.loadAdmission();
    this.admission = new BetaPlayerAdmission({
      now,
      ...(snapshot ? { snapshot } : {}),
    });
    this.flush();
  }

  pulse() {
    const now = this.now();
    for (const [connectionId, lease] of this.httpPresence) {
      if (lease.expiresAt > now) continue;
      this.httpPresence.delete(connectionId);
      this.admission.disconnect(lease.accountId, connectionId);
    }
    this.flush();
  }

  flush() {
    const snapshot = this.admission.snapshot();
    const serialized = JSON.stringify(snapshot);
    if (serialized !== this.serialized) {
      this.store.saveAdmission(snapshot);
      this.serialized = serialized;
    }
  }

  logout(accountId: string, sessionId: string) {
    for (const [key, lease] of this.httpPresence) {
      if (lease.sessionId !== sessionId) continue;
      this.httpPresence.delete(key);
      this.admission.disconnect(lease.accountId, key);
    }
    if (this.admission.status(accountId).connectedCount === 0) {
      this.evict(accountId);
      return true;
    }
    this.flush();
    return false;
  }

  evict(accountId: string, forget = false) {
    for (const [key, lease] of this.httpPresence)
      if (lease.accountId === accountId) this.httpPresence.delete(key);
    if (forget) this.admission.forgetAccount(accountId);
    else this.admission.evict(accountId);
    this.flush();
  }

  status(accountId: string) {
    this.pulse();
    const status = this.admission.status(accountId);
    return { ...status, used: status.occupied, queuePosition: status.position };
  }

  playerCommand(
    accountId: string,
    sessionId: string,
    body: Record<string, unknown>,
  ) {
    this.pulse();
    const key = `http:${sessionId}:${betaConnectionId(body.connectionId)}`;
    const action = body.action;
    if (action === "disconnect") {
      this.httpPresence.delete(key);
      this.admission.disconnect(accountId, key);
    } else if (action === "leave") {
      // Queue withdrawal does not abandon an active match or release a seat.
      this.admission.leave(accountId);
    } else if (
      action === "presence" ||
      action === "join" ||
      action === "accept" ||
      action === "activity"
    ) {
      if (
        action === "accept" &&
        (typeof body.offerId !== "string" || body.offerId.length > 96)
      )
        throw new BetaAccessError("beta_offer_invalid");
      if (
        !this.httpPresence.has(key) &&
        [...this.httpPresence.values()].filter(
          (lease) => lease.sessionId === sessionId,
        ).length >= 64
      )
        throw new BetaAccessError("beta_connection_limit");
      this.httpPresence.set(key, {
        accountId,
        sessionId,
        expiresAt: this.now() + presenceLeaseMs,
      });
      this.admission.connect(accountId, key);
      if (action === "join")
        this.admission.join(
          accountId,
          this.store.readAccount(accountId).priority,
        );
      if (action === "accept")
        this.admission.accept(accountId, body.offerId as string);
      if (action === "activity" || action === "presence") {
        const area =
          typeof body.area === "string" && fixedAreas.has(body.area)
            ? body.area === "decks"
              ? "deck_editor"
              : body.area === "lobby"
                ? "menu"
                : (body.area as BetaArea)
            : undefined;
        if (action === "presence") {
          if (area) this.admission.setArea(accountId, area);
        } else
          this.admission.activity(
            accountId,
            body.confirmation === true ? "confirm" : "input",
            area,
          );
      }
    } else {
      throw new BetaAccessError("beta_action_invalid");
    }
    const status = this.status(accountId);
    const lease = this.httpPresence.get(key);
    if (lease && status.state !== "seated" && body.waitingRoom === true)
      lease.expiresAt = this.now() + waitingLeaseMs;
    return status;
  }

  assertSeat(
    accountId: string,
    matchId?: string,
    starts = false,
    practice = false,
  ) {
    this.pulse();
    const status = this.admission.status(accountId);
    if (status.state !== "seated" || status.maintenance === "closed")
      throw new BetaAccessError("beta_play_access_required");
    if (
      status.matchId &&
      !(matchId && this.admission.hasBinding(accountId, matchId)) &&
      !(practice && status.area === "lobby") &&
      !(starts && this.admission.activeMatchIds(accountId).length < this.admission.settings().maxActiveMatchesPerAccount)
    )
      throw new BetaAccessError("beta_other_match_active");
    if (starts && (!status.newMatchesOpen || status.maintenance !== "off"))
      throw new BetaAccessError("beta_new_matches_closed");
  }

  assertAiVsAiOpen() {
    if (!this.admission.settings().aiVsAiOpen)
      throw new BetaAccessError("beta_ai_vs_ai_closed");
  }

  /** Returns the release for the claim; call it once the match is created. */
  reserveAiMatch(accountId: string, additional = false): () => void {
    const release = this.admission.reserveAiMatch(accountId, additional);
    if (!release)
      throw new BetaAccessError(
        "beta_ai_match_limit_reached",
        "ai_match_limit_reached",
      );
    return release;
  }

  lock(accountId: string): () => void {
    if (this.operations.has(accountId))
      throw new BetaAccessError("beta_match_operation_pending");
    this.operations.add(accountId);
    return () => this.operations.delete(accountId);
  }

  configure(body: Record<string, unknown>) {
    const current = this.admission.settings();
    const next = Object.fromEntries(
      Object.keys(current).flatMap((key) =>
        key in body ? [[key, body[key]]] : [],
      ),
    ) as Partial<BetaAdmissionSettings>;
    this.admission.configure(next);
    this.flush();
  }
}
