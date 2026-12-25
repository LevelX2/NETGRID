import type { ApiMatchInterruptionPolicy } from "@netgrid/shared";
import { DEFAULT_MATCH_INTERRUPTION_POLICY, validateMatchInterruptionPolicy } from "./match-interruption-policy";
export type BetaMatchKind = "ai" | "human" | "lobby";
export type BetaArea = "menu" | "collection" | "deck_editor";
export type BetaActivity = "input" | "confirm" | "game";
export type BetaMaintenance = "off" | "drain" | "closed";

export interface BetaAdmissionSettings extends ApiMatchInterruptionPolicy {
  limit: number;
  selfRegistrationOpen: boolean;
  /** Off demands a verified address; it needs a configured mail service. */
  registrationWithoutEmailOpen: boolean;
  registrationOpen: boolean;
  admissionOpen: boolean;
  newMatchesOpen: boolean;
  aiVsAiOpen: boolean;
  /** Running games with an AI opponent across all seats; null means unlimited. */
  aiMatchLimit: number | null;
  maintenance: BetaMaintenance;
  disconnectGraceMs: number;
  offerMs: number;
  menuWarningMs: number;
  menuIdleMs: number;
  aiWarningMs: number;
  aiIdleMs: number;
}

const minute = 60_000;
export const DEFAULT_BETA_ADMISSION_SETTINGS: Readonly<BetaAdmissionSettings> =
  Object.freeze({
    ...DEFAULT_MATCH_INTERRUPTION_POLICY,
    limit: 20,
    registrationOpen: true,
    selfRegistrationOpen: false,
    registrationWithoutEmailOpen: true,
    admissionOpen: true,
    newMatchesOpen: true,
    aiVsAiOpen: true,
    aiMatchLimit: null,
    maintenance: "off",
    disconnectGraceMs: 5 * minute,
    offerMs: 90_000,
    menuWarningMs: 13 * minute,
    menuIdleMs: 15 * minute,
    aiWarningMs: 20 * minute,
    aiIdleMs: 25 * minute,
  });

interface Row {
  accountId: string;
  priority: boolean;
  area: BetaArea;
  lastActivityAt: number | null;
  lastDisconnectedAt: number | null;
  queue?: { since: number; sequence: number };
  offer?: { id: string; expiresAt: number };
  seat?: {
    since: number;
    disconnectedSince: number | null;
    holdUntil: number | null;
  };
  match?: { id: string; kind: BetaMatchKind };
  additionalMatches?: Array<{ id: string; kind: BetaMatchKind }>;
  lobbyId?: string;
  // Observers have no player binding in match statistics. Keep the completed
  // game for the host's next series/recreate request, outside live capacity.
  completedObservation?: string;
}
interface LiveRow extends Row {
  connections: Set<string>;
}

export interface BetaAdmissionSnapshot {
  version: 1;
  settings: BetaAdmissionSettings;
  sequence: number;
  rows: Row[];
}

export interface BetaCapacity {
  limit: number;
  occupied: number;
  offered: number;
  waiting: number;
  registrationOpen: boolean;
  admissionOpen: boolean;
  newMatchesOpen: boolean;
  aiVsAiOpen: boolean;
  aiMatchLimit: number | null;
  aiMatchesInUse: number;
  maintenance: BetaMaintenance;
}

export interface BetaAdmissionStatus extends BetaCapacity {
  state: "outside" | "waiting" | "offered" | "seated";
  area: BetaArea | BetaMatchKind;
  position: number | null;
  queueSince: number | null;
  offerId: string | null;
  offerExpiresAt: number | null;
  seatSince: number | null;
  lastActivityAt: number | null;
  warningAt: number | null;
  expiresAt: number | null;
  warning: boolean;
  reservationExpiresAt: number | null;
  connectedCount: number;
  lastDisconnectedAt: number | null;
  matchId: string | null;
  serverTime: number;
}

export interface BetaAdmissionAdminStatus extends BetaAdmissionStatus {
  accountId: string;
  priority: boolean;
}

export function validateBetaAdmissionSettings(
  settings: BetaAdmissionSettings,
): void {
  if (
    !Number.isSafeInteger(settings.limit) ||
    settings.limit < 0 ||
    (settings.aiMatchLimit !== null &&
      (!Number.isSafeInteger(settings.aiMatchLimit) ||
        settings.aiMatchLimit < 0)) ||
    typeof settings.registrationOpen !== "boolean" ||
    typeof settings.selfRegistrationOpen !== "boolean" ||
    typeof settings.registrationWithoutEmailOpen !== "boolean" ||
    typeof settings.admissionOpen !== "boolean" ||
    typeof settings.newMatchesOpen !== "boolean" ||
    typeof settings.aiVsAiOpen !== "boolean" ||
    !["off", "drain", "closed"].includes(settings.maintenance)
  )
    throw new RangeError("Invalid beta admission policy");
  for (const duration of [
    settings.disconnectGraceMs,
    settings.offerMs,
    settings.menuWarningMs,
    settings.menuIdleMs,
    settings.aiWarningMs,
    settings.aiIdleMs,
  ]) {
    if (!Number.isSafeInteger(duration) || duration <= 0)
      throw new RangeError("Invalid beta duration");
  }
  if (
    settings.menuWarningMs >= settings.menuIdleMs ||
    settings.aiWarningMs >= settings.aiIdleMs
  )
    throw new RangeError("Beta inactivity warning must precede expiry");
  validateMatchInterruptionPolicy(settings);
}

/**
 * One synchronous policy owner per server. Transport authentication and durable
 * storage belong to the caller. Offer IDs are account-bound generation
 * selectors, never credentials. Keep this isolated from Engine/GameState.
 */
export class BetaPlayerAdmission {
  private policy: BetaAdmissionSettings;
  private sequence = 0;
  private readonly rows = new Map<string, LiveRow>();
  private readonly startingAiMatches = new Set<string>();
  private readonly now: () => number;
  private lastNow = 0;

  constructor(
    options: { now?: () => number; snapshot?: BetaAdmissionSnapshot } = {},
  ) {
    this.now = options.now ?? Date.now;
    const saved = options.snapshot;
    // Older beta installations must remain invitation-only until explicitly opened.
    this.policy = Object.assign(
      {
        ...DEFAULT_MATCH_INTERRUPTION_POLICY,
        aiVsAiOpen: DEFAULT_BETA_ADMISSION_SETTINGS.aiVsAiOpen,
        aiMatchLimit: DEFAULT_BETA_ADMISSION_SETTINGS.aiMatchLimit,
        selfRegistrationOpen: false,
        registrationWithoutEmailOpen:
          DEFAULT_BETA_ADMISSION_SETTINGS.registrationWithoutEmailOpen,
      },
      saved ? saved.settings : DEFAULT_BETA_ADMISSION_SETTINGS,
    );
    validateBetaAdmissionSettings(this.policy);
    const now = this.clock();
    if (saved) {
      if (
        saved.version !== 1 ||
        !Number.isSafeInteger(saved.sequence) ||
        saved.sequence < 0
      )
        throw new RangeError("Invalid beta admission snapshot");
      this.sequence = saved.sequence;
      for (const source of saved.rows) {
        const row = structuredClone(source);
        if (
          !row.accountId ||
          this.rows.has(row.accountId) ||
          (row.seat && row.queue) ||
          (row.offer && !row.queue)
        ) {
          throw new RangeError("Inconsistent beta admission snapshot");
        }
        // Connections cannot survive a server restart. Previously disconnected
        // places retain their original grace deadline; do not renew it.
        if (row.seat?.disconnectedSince === null) {
          row.seat.disconnectedSince = now;
          row.lastDisconnectedAt = now;
        }
        if (row.queue && row.lastDisconnectedAt === null)
          row.lastDisconnectedAt = now;
        this.rows.set(row.accountId, {
          ...row,
          connections: new Set<string>(),
        });
      }
    }
    this.reconcile(now);
  }

  settings(): BetaAdmissionSettings {
    return { ...this.policy };
  }

  configure(update: Partial<BetaAdmissionSettings>): BetaAdmissionSettings {
    const next = { ...this.policy, ...update };
    validateBetaAdmissionSettings(next);
    // Expired seats/offers cannot be revived by lengthening a timeout.
    const now = this.clock();
    this.reconcile(now, false);
    this.policy = next;
    this.reconcile(now);
    return this.settings();
  }

  snapshot(): BetaAdmissionSnapshot {
    this.tick();
    const rows = Array.from(this.rows.values(), ({ connections: _, ...row }) =>
      structuredClone(row),
    );
    return {
      version: 1,
      settings: this.settings(),
      sequence: this.sequence,
      rows,
    };
  }

  tick(): void {
    this.reconcile(this.clock());
  }

  status(accountId: string): BetaAdmissionStatus {
    const now = this.clock();
    this.reconcile(now);
    return this.project(this.rows.get(accountId), now);
  }

  capacity(): BetaCapacity {
    this.tick();
    return this.capacityWithoutTick();
  }

  list(): BetaAdmissionAdminStatus[] {
    const now = this.clock();
    this.reconcile(now);
    const ordered = this.queue();
    const positions = new Map(ordered.map((row, i) => [row.accountId, i + 1]));
    const capacity = this.capacityWithoutTick();
    return Array.from(this.rows.values(), (row) => ({
      ...this.project(row, now, capacity, positions),
      accountId: row.accountId,
      priority: row.priority,
    }));
  }

  join(accountId: string, priority?: boolean): BetaAdmissionStatus {
    const now = this.clock();
    this.reconcile(now, false);
    const row = this.account(accountId);
    if (priority !== undefined) row.priority = priority;
    if (!row.seat && !row.queue) {
      const room = this.free();
      if (this.canAdmit() && room > 0 && this.queue().length === 0) {
        this.seat(row, now);
      } else {
        row.queue = { since: now, sequence: this.nextSequence() };
      }
    }
    this.reconcile(now);
    return this.project(row, now);
  }

  accept(accountId: string, offerId: string): BetaAdmissionStatus {
    const now = this.clock();
    this.reconcile(now);
    const row = this.rows.get(accountId);
    if (row?.offer?.id === offerId && this.canAdmit()) this.seat(row, now);
    return this.project(row, now);
  }

  leave(accountId: string): BetaAdmissionStatus {
    return this.transition(accountId, (row) => {
      delete row.queue;
      delete row.offer;
    });
  }

  release(accountId: string): BetaAdmissionStatus {
    return this.transition(accountId, (row) => {
      delete row.seat;
    });
  }

  /** For server-side suspension/revocation, not a single-device logout. */
  evict(accountId: string): BetaAdmissionStatus {
    return this.transition(accountId, (row, now) => {
      delete row.seat;
      delete row.queue;
      delete row.offer;
      row.connections.clear();
      row.lastDisconnectedAt = now;
    });
  }

  forgetAccount(accountId: string): void {
    this.rows.delete(accountId);
    this.tick();
  }

  setPriority(accountId: string, priority: boolean): BetaAdmissionStatus {
    return this.transition(
      accountId,
      (row) => {
        row.priority = priority;
      },
      true,
    );
  }

  connect(accountId: string, connectionId: string): BetaAdmissionStatus {
    return this.transition(
      accountId,
      (row) => {
        if (!connectionId) throw new RangeError("Missing connection ID");
        row.connections.add(connectionId);
        row.lastDisconnectedAt = null;
        if (row.seat) row.seat.disconnectedSince = null;
      },
      true,
    );
  }

  disconnect(
    accountId: string,
    connectionId: string,
    holdUntil?: number,
  ): BetaAdmissionStatus {
    return this.transition(accountId, (row, now) => {
      if (
        holdUntil !== undefined &&
        (!Number.isSafeInteger(holdUntil) || holdUntil < 0)
      )
        throw new RangeError("Invalid existing reservation deadline");
      if (!row.connections.delete(connectionId) || row.connections.size > 0)
        return;
      row.lastDisconnectedAt = now;
      if (row.seat) {
        row.seat.disconnectedSince = now;
        if (holdUntil !== undefined)
          row.seat.holdUntil = Math.max(row.seat.holdUntil ?? 0, holdUntil);
      }
    });
  }

  isOnline(accountId: string, graceMs = 10_000): boolean {
    const status = this.status(accountId);
    return (
      status.state === "seated" &&
      status.maintenance !== "closed" &&
      (status.connectedCount > 0 ||
        (status.lastDisconnectedAt !== null &&
          status.serverTime - status.lastDisconnectedAt < graceMs))
    );
  }

  setArea(accountId: string, area: BetaArea): BetaAdmissionStatus {
    return this.transition(accountId, (row) => {
      if (row.seat) row.area = area;
    });
  }

  activity(
    accountId: string,
    kind: BetaActivity = "input",
    area?: BetaArea,
  ): BetaAdmissionStatus {
    return this.transition(accountId, (row, now) => {
      if (!row.seat) return;
      if (area !== undefined) row.area = area;
      if (
        (!row.match && (kind === "input" || kind === "confirm")) ||
        (row.match?.kind === "ai" && kind === "game")
      ) {
        row.lastActivityAt = now;
      }
    });
  }

  activeMatchIds(accountId: string): string[] {
    const row = this.rows.get(accountId);
    return row ? [...(row.match ? [row.match.id] : []), ...(row.additionalMatches ?? []).map(m=>m.id)] : [];
  }
  hasBinding(accountId: string, matchId: string): boolean {
    const row = this.rows.get(accountId);
    return row?.match?.id === matchId || row?.lobbyId === matchId || !!row?.additionalMatches?.some(m=>m.id===matchId);
  }

  // A waiting player can practise in a private AI game. The actual lobby
  // start takes the active slot and leaves that game available for rejoin.
  activateLobby(matchId: string): void {
    for (const row of this.rows.values()) {
      if (row.lobbyId !== matchId) continue;
      delete row.lobbyId;
      if (row.match && this.policy.maxActiveMatchesPerAccount > 1) (row.additionalMatches ??= []).push(row.match);
      row.match = { id: matchId, kind: "human" };
      row.lastActivityAt = this.clock();
    }
  }

  /**
   * Claims one place under the AI match limit while a new match is created.
   * Creation is asynchronous, so checking alone would let two accounts share
   * the last place. The caller holds the account operation lock and must
   * release the claim afterwards; beginMatch then keeps the place. Resumed
   * games and running series do not need a claim.
   */
  reserveAiMatch(accountId: string, additional = false): (() => void) | undefined {
    this.tick();
    const { aiMatchLimit } = this.policy;
    const row = this.rows.get(accountId);
    if (!additional && row?.seat && (row.match?.kind === "ai" || row.additionalMatches?.some(m=>m.kind === "ai"))) return () => {};
    const inUse = this.aiMatchesInUse();
    if (aiMatchLimit !== null && inUse >= aiMatchLimit) return undefined;
    this.startingAiMatches.add(accountId);
    return () => this.startingAiMatches.delete(accountId);
  }

  beginMatch(accountId: string, matchId: string, kind: BetaMatchKind): boolean {
    return this.beginMatches([accountId], matchId, kind);
  }

  beginMatches(
    accountIds: readonly string[],
    matchId: string,
    kind: BetaMatchKind,
  ): boolean {
    return this.assignMatches(accountIds, matchId, kind, "new");
  }

  resumeMatch(
    accountId: string,
    matchId: string,
    kind: BetaMatchKind,
  ): boolean {
    return this.resumeMatches([accountId], matchId, kind);
  }

  /** Caller has already verified the durable match and all authenticated memberships. */
  resumeMatches(
    accountIds: readonly string[],
    matchId: string,
    kind: BetaMatchKind,
  ): boolean {
    return this.assignMatches(accountIds, matchId, kind, "resume");
  }

  private assignMatches(
    accountIds: readonly string[],
    matchId: string,
    kind: BetaMatchKind,
    operation: "new" | "resume",
  ): boolean {
    const now = this.clock();
    this.reconcile(now);
    const players = Array.from(new Set(accountIds), (id) => this.rows.get(id));
    if (
      !matchId ||
      !players.length ||
      this.policy.maintenance === "closed" ||
      !players.every(
        (row): row is LiveRow =>
          Boolean(row?.seat) &&
          (kind === "lobby"
            ? row?.lobbyId === matchId || (!row?.lobbyId && this.activeMatchIds(row!.accountId).length < this.policy.maxActiveMatchesPerAccount)
            : (this.hasBinding(row!.accountId, matchId) || this.activeMatchIds(row!.accountId).length < this.policy.maxActiveMatchesPerAccount) &&
              (!row?.lobbyId || kind === "ai")),
      )
    ) {
      return false;
    }
    if (
      operation === "new" &&
      players.some((row) => !this.hasBinding(row.accountId, matchId)) &&
      (!this.policy.newMatchesOpen || this.policy.maintenance !== "off")
    )
      return false;
    for (const row of players) {
      if (this.hasBinding(row.accountId, matchId)) continue;
      if (kind === "lobby") row.lobbyId = matchId;
      else if (row.match) (row.additionalMatches ??= []).push({id:matchId,kind});
      else row.match = { id: matchId, kind };
      row.lastActivityAt = now;
    }
    return true;
  }

  observedCompletedMatch(accountId: string, matchId: string): boolean {
    return this.rows.get(accountId)?.completedObservation === matchId;
  }

  endMatch(
    accountId: string,
    matchId: string,
    observed = false,
  ): BetaAdmissionStatus {
    return this.transition(accountId, (row, now) => {
      if (row.lobbyId === matchId) {
        delete row.lobbyId;
        return;
      }
      if (row.match?.id !== matchId) {
        if (row.additionalMatches) row.additionalMatches = row.additionalMatches.filter(m=>m.id!==matchId);
        return;
      }
      if (observed && row.match.kind === "ai") row.completedObservation = matchId;
      delete row.match;
      const remaining = row.additionalMatches?.shift();
      if (remaining) row.match = remaining;
      if (row.seat) row.lastActivityAt = now;
    });
  }

  private account(accountId: string): LiveRow {
    if (!accountId) throw new RangeError("Missing account ID");
    const previous = this.rows.get(accountId);
    if (previous) return previous;
    const row: LiveRow = {
      accountId,
      priority: false,
      area: "menu",
      lastActivityAt: null,
      lastDisconnectedAt: null,
      connections: new Set<string>(),
    };
    this.rows.set(accountId, row);
    return row;
  }

  private clock(): number {
    const current = this.now();
    if (!Number.isSafeInteger(current) || current < 0)
      throw new RangeError("Invalid beta clock");
    this.lastNow = Math.max(current, this.lastNow);
    return this.lastNow;
  }

  private transition(
    accountId: string,
    change: (row: LiveRow, now: number) => void,
    create = false,
  ): BetaAdmissionStatus {
    const now = this.clock();
    this.reconcile(now, false);
    const row = create ? this.account(accountId) : this.rows.get(accountId);
    if (row) change(row, now);
    this.reconcile(now);
    return this.project(row, now);
  }

  private canAdmit(): boolean {
    return this.policy.admissionOpen && this.policy.maintenance === "off";
  }

  private nextSequence(): number {
    if (this.sequence >= Number.MAX_SAFE_INTEGER)
      throw new RangeError("Beta queue sequence exhausted");
    return ++this.sequence;
  }

  private queue(): LiveRow[] {
    return Array.from(this.rows.values())
      .filter((row) => row.queue && !row.offer)
      .sort(
        (a, b) =>
          Number(b.priority) - Number(a.priority) ||
          a.queue!.sequence - b.queue!.sequence,
      );
  }

  private seat(row: LiveRow, now: number): void {
    row.seat = {
      since: now,
      disconnectedSince: row.connections.size ? null : now,
      holdUntil: null,
    };
    row.lastActivityAt = now;
    row.lastDisconnectedAt = null;
    delete row.queue;
    delete row.offer;
  }

  private deadlines(row: LiveRow) {
    if (!row.seat)
      return { warningAt: null, expiresAt: null, reconnectBy: null };
    const last = row.lastActivityAt ?? row.seat.since;
    const ai = row.match?.kind === "ai";
    const exempt = row.match?.kind === "human";
    return {
      warningAt: exempt
        ? null
        : last + (ai ? this.policy.aiWarningMs : this.policy.menuWarningMs),
      expiresAt: exempt
        ? null
        : last + (ai ? this.policy.aiIdleMs : this.policy.menuIdleMs),
      reconnectBy:
        row.seat.disconnectedSince === null
          ? null
          : Math.max(
              row.seat.disconnectedSince + this.policy.disconnectGraceMs,
              row.seat.holdUntil ?? 0,
            ),
    };
  }

  private reconcile(now: number, issueOffers = true): void {
    for (const row of this.rows.values()) {
      if (row.offer && now >= row.offer.expiresAt) {
        delete row.offer;
        delete row.queue;
      }
      if (
        row.queue &&
        !row.offer &&
        !row.connections.size &&
        row.lastDisconnectedAt !== null &&
        now - row.lastDisconnectedAt >= this.policy.disconnectGraceMs
      )
        delete row.queue;
      const { expiresAt, reconnectBy } = this.deadlines(row);
      if (
        (expiresAt !== null && now >= expiresAt) ||
        (reconnectBy !== null && now >= reconnectBy)
      )
        delete row.seat;
    }
    if (!issueOffers || !this.canAdmit()) return;
    let free = this.free();
    if (free <= 0) return;
    for (const row of this.queue()) {
      if (free === 0) break;
      free--;
      row.offer = {
        id: String(this.nextSequence()),
        expiresAt: now + this.policy.offerMs,
      };
    }
  }

  private free(): number {
    const { limit, occupied, offered } = this.capacityWithoutTick();
    return limit - occupied - offered;
  }

  // An abandoned game stays active in storage. It only counts while its player
  // still holds a seat, otherwise such games would block the limit for good.
  private aiMatchesInUse(): number {
    const matches = new Set<string>();
    for (const row of this.rows.values()) if (row.seat) for (const match of [...(row.match ? [row.match] : []), ...(row.additionalMatches ?? [])]) if (match.kind === "ai") matches.add(match.id);
    return matches.size + this.startingAiMatches.size;
  }

  private capacityWithoutTick(): BetaCapacity {
    let occupied = 0,
      offered = 0,
      waiting = 0;
    for (const row of this.rows.values()) {
      if (row.seat) occupied++;
      else if (row.offer) offered++;
      else if (row.queue) waiting++;
    }
    const { limit, maintenance } = this.policy;
    return {
      limit,
      occupied,
      offered,
      waiting,
      maintenance,
      registrationOpen: this.policy.registrationOpen,
      admissionOpen: this.canAdmit(),
      newMatchesOpen: this.policy.newMatchesOpen && maintenance === "off",
      aiVsAiOpen: this.policy.aiVsAiOpen,
      aiMatchLimit: this.policy.aiMatchLimit,
      aiMatchesInUse: this.aiMatchesInUse(),
    };
  }

  // This is a per-account DTO. Do not mix it with the private admin join or
  // with the separately filtered public presence output.
  private project(
    row: LiveRow | undefined,
    now: number,
    capacity = this.capacityWithoutTick(),
    positions?: ReadonlyMap<string, number>,
  ): BetaAdmissionStatus {
    const state = row?.seat
      ? "seated"
      : row?.offer
        ? "offered"
        : row?.queue
          ? "waiting"
          : "outside";
    const { warningAt, expiresAt, reconnectBy } = row
      ? this.deadlines(row)
      : { warningAt: null, expiresAt: null, reconnectBy: null };
    return {
      ...capacity,
      state,
      serverTime: now,
      area:
        row?.match?.kind ?? (row?.lobbyId ? "lobby" : (row?.area ?? "menu")),
      position:
        state === "waiting"
          ? (positions?.get(row!.accountId) ?? this.queue().indexOf(row!) + 1)
          : null,
      queueSince: row?.queue?.since ?? null,
      offerId: row?.offer?.id ?? null,
      offerExpiresAt: row?.offer?.expiresAt ?? null,
      seatSince: row?.seat?.since ?? null,
      lastActivityAt: row?.lastActivityAt ?? null,
      warningAt,
      expiresAt,
      warning: warningAt !== null && now >= warningAt,
      reservationExpiresAt: reconnectBy,
      connectedCount: row?.connections.size ?? 0,
      lastDisconnectedAt: row?.lastDisconnectedAt ?? null,
      matchId: row?.match?.id ?? row?.lobbyId ?? null,
    };
  }
}
