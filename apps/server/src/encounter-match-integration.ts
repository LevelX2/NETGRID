import {
  EncounterStorageError,
  type EncounterStorageRecord,
  type EncounterReservationInput,
} from "./encounter-storage";
import type { SealedSessionService } from "./sealed-sessions";
import type { AccountMatchStatisticsService } from "./account-statistics";
import type {
  MultiplayerService,
  StoredMatch,
  MatchRecord,
} from "./multiplayer";

export function syncSealedEncounterPolicy(
  service: MultiplayerService,
  sessions: SealedSessionService,
): void {
  const policy = service.interruptionPolicy();
  sessions.setEncounterPolicy({
    retentionDays: policy.consciousStorageDays,
    maxSavedSolo: policy.maxStoredAiMatchesPerAccount,
    maxTotal: policy.maxStoredHumanMatchesPerHost,
  });
}

/** Existing account DB quota and existing match persistence cooperate; there
 * is one encounter key per sealed pool or Constructed series/single game. */
export function configureEncounterStorage(
  service: MultiplayerService,
  sessions: SealedSessionService,
  statistics?: AccountMatchStatisticsService,
) {
  const storage = sessions.encounters;
  const now = () => Date.parse(service.serverTime());
  const identity = async (record: StoredMatch) => {
    const match = record.match;
    const encounterId =
      record.privateSealedSolo?.sessionId ??
      match.series?.seriesId ??
      match.matchId;
    let existing = storage.load(encounterId, now());
    if (
      existing?.state === "active" &&
      match.series?.previousMatchId === existing.matchId &&
      existing.matchId !== match.matchId
    ) {
      storage.bindNextMatch(
        encounterId,
        existing.matchId,
        match.matchId,
        now(),
      );
      existing = storage.load(encounterId, now());
    }
    const bindings = (await statistics?.bindingsForMatch(match.matchId)) ?? [];
    const accountIds =
      record.privateSealedSolo && existing
        ? existing.accountIds
        : [...new Set(bindings.map((b) => b.accountId))].sort();
    return {
      encounterId,
      mode: record.privateSealedSolo
        ? ("sealed" as const)
        : ("constructed" as const),
      kind:
        match.mode === "human_vs_human" ? ("pvp" as const) : ("solo" as const),
      accountIds,
      matchId: match.matchId,
      existing,
    };
  };
  const input = (
    key: Awaited<ReturnType<typeof identity>>,
    state: "saved" | "preparing" = "saved",
  ): EncounterReservationInput => {
    const policy = service.interruptionPolicy();
    return {
      encounterId: key.encounterId,
      mode: key.mode,
      kind: key.kind,
      accountIds: key.accountIds,
      matchId: key.matchId,
      state,
      nowMs: now(),
      retentionDays: policy.consciousStorageDays,
      maxTotal: policy.maxStoredHumanMatchesPerHost,
      maxSavedSolo: policy.maxStoredAiMatchesPerAccount,
    };
  };
  const available = (key: Awaited<ReturnType<typeof identity>>) => {
    if (key.existing?.state === "released" || key.existing?.state === "expired")
      return false;
    const counted =
      key.existing?.state === "saved" ||
      key.existing?.state === "preparing" ||
      (key.mode === "sealed" && key.existing?.state === "active");
    const policy = service.interruptionPolicy();
    return key.accountIds.every((account) => {
      const c = storage.count(
        account,
        now(),
        policy.maxStoredHumanMatchesPerHost,
      );
      // A reserved Sealed slot already counts globally; the separate saved
      // solo limit is checked by the actual transition to saved.
      if (!counted && c.used >= c.total) return false;
      if (
        key.kind === "solo" &&
        key.existing?.state !== "saved" &&
        c.savedSolo >= policy.maxStoredAiMatchesPerAccount
      )
        return false;
      return true;
    });
  };
  const previousSaves = new Map<
    string,
    { prior: EncounterStorageRecord | undefined; saved: EncounterStorageRecord }
  >();
  service.configureMatchStorageQuota(async (match: MatchRecord, opts) => {
    const record = await service.overviewMatchRecord(match.matchId);
    if (!record) return false;
    const key = await identity(record);
    // Existing guest technical behavior remains; no persistent long account
    // slot is invented for an unauthenticated participant.
    if (!key.accountIds.length) return true;
    // Already reserved Sealed encounters never need another common slot.
    if (!available(key)) return false;
    if (!opts?.reserve) return true;
    if (!opts.deadline) return false;
    try {
      storage.reserveTechnical({
        ...input(key),
        state: "saved",
        expiresAtMs: Date.parse(opts.deadline),
      });
      return true;
    } catch (error) {
      if (error instanceof EncounterStorageError) return false;
      throw error;
    }
  });
  service.configureConsciousStorage({
    durationMs: () =>
      service.interruptionPolicy().consciousStorageDays * 86_400_000,
    reserve: async (record, deadline) => {
      const key = await identity(record);
      if (
        key.accountIds.length !== (key.kind === "pvp" ? 2 : 1) ||
        !available(key)
      )
        return false;
      try {
        const saved = storage.save({
          ...input(key),
          expiresAtMs: Date.parse(deadline),
        });
        previousSaves.set(record.match.matchId, { prior: key.existing, saved });
        return true;
      } catch (error) {
        if (error instanceof EncounterStorageError) return false;
        throw error;
      }
    },
    rollback: async (record) => {
      const previous = previousSaves.get(record.match.matchId);
      previousSaves.delete(record.match.matchId);
      if (!previous) return;
      // A write might have committed before a later observer threw.
      const current = await service.overviewMatchRecord(record.match.matchId);
      if (
        current?.match.matchInterruption?.reason === "agreed_pause" &&
        Date.parse(current.match.matchInterruption.resumeDeadline) ===
          previous.saved.expiresAtMs
      )
        return;
      storage.rollbackSave(
        previous.prior,
        previous.saved.encounterId,
        now(),
        previous.saved,
      );
    },
    markActive: async (record) => {
      const key = await identity(record);
      if (key.existing?.state === "expired" || key.existing?.state === "saved")
        storage.reconcileActive(
          key.encounterId,
          record.match.matchId,
          Date.parse(
            record.match.lastStorageResumeAt ?? record.match.updatedAt,
          ),
          now(),
        );
      else if (
        key.existing &&
        ["preparing", "active"].includes(key.existing.state)
      )
        storage.markActive(key.encounterId, now(), record.match.matchId);
      previousSaves.delete(record.match.matchId);
    },
    release: async (record) => {
      const key = await identity(record);
      // Individual completed predecessor games remain linked to the reserved
      // series; only full encounter termination releases the slot.
      if (
        record.match.series &&
        ["active", "between_games"].includes(record.match.series.status)
      )
        return;
      if (key.existing) storage.release(key.encounterId, now());
      previousSaves.delete(record.match.matchId);
    },
  });
  // Serialized housekeeping is independent of completed-match deletion.
  let sweepTail = Promise.resolve();
  let finalizerTail = Promise.resolve();
  const finalizeDue = () => {
    const run = finalizerTail.then(async () => {
      for (const expired of storage.expire(now())) {
        if (expired.matchId) {
          // A committed successor and its predecessor link outrank an old
          // saved deadline. Repair only the native durable child, never create
          // a new game on expiry or maintenance.
          if(expired.mode==="sealed"&&await service.reconcileSealedSuccessor(expired.matchId))continue;
          const priorMatch = await service.overviewMatchRecord(expired.matchId);
          if (
            expired.retentionKind === "preparation" &&
            priorMatch?.match.status === "active" &&
            priorMatch.privateSealedSolo?.sessionId === expired.encounterId
          ) {
            const i = priorMatch.match.matchInterruption;
            storage.adoptBoundLegacyMatch(
              expired.encounterId,
              expired.matchId,
              i?.storage === "saved" ? "saved" : "active",
              Date.parse(
                i?.storage === "saved"
                  ? i.startedAt
                  : priorMatch.match.createdAt,
              ),
              i?.storage === "saved" ? Date.parse(i.resumeDeadline) : null,
              i?.reason === "agreed_pause" ? "conscious" : "technical",
              now(),
            );
            continue;
          }
          if (expired.retentionKind === "technical")
            await service.advanceHumanAiPresence(expired.matchId);
          else await service.expireStoredEncounter(expired.matchId);
          const current = await service.overviewMatchRecord(expired.matchId);
          if (
            current?.match.status === "active" &&
            !current.match.matchInterruption
          ) {
            // A persisted successful resume can race the ledger's expiry
            // marking. Reconcile only the actual prior-deadline commit.
            const resumed = Date.parse(current.match.lastStorageResumeAt ?? "");
            if (
              expired.expiresAtMs !== null &&
              Number.isFinite(resumed) &&
              resumed < expired.expiresAtMs
            )
              storage.reconcileActive(
                expired.encounterId,
                expired.matchId,
                resumed,
                now(),
              );
            else console.warn("encounter_resume_reconciliation_unproven");
            continue;
          }
          if (current?.match.status === "active") continue;
        }
        storage.finalizeExpired(expired.encounterId, now());
      }
    });
    finalizerTail = run.catch(() => {});
    return run;
  };
  const sweep = () => {
    const run = sweepTail.then(async () => {
      syncSealedEncounterPolicy(service, sessions);
      for (const matchId of await service.listHumanAiPresenceMatches()) {
        const record = await service.overviewMatchRecord(matchId);
        if (!record || record.match.status !== "active") continue;
        const key = await identity(record);
        if (!key.accountIds.length) continue;
        const i = record.match.matchInterruption;
        if (
          !key.existing &&
          (key.mode === "sealed" || i?.storage === "saved")
        ) {
          storage.adoptExisting({
            ...input(key),
            state: i?.storage === "saved" ? "saved" : "active",
            createdAtMs: Date.parse(record.match.createdAt),
            ...(i?.storage === "saved"
              ? {
                  savedAtMs: Date.parse(i.startedAt),
                  expiresAtMs: Date.parse(i.resumeDeadline),
                  retentionKind:
                    i.reason === "agreed_pause" &&
                    !(key.kind === "pvp" && key.accountIds.length === 1)
                      ? ("conscious" as const)
                      : ("technical" as const),
                }
              : {}),
          });
        } else if (
          key.mode === "sealed" &&
          key.existing?.retentionKind === "preparation" &&
          key.existing.matchId === matchId &&
          (key.existing.state === "preparing" ||
            (key.existing.state === "expired" &&
              key.existing.finalizedAtMs === null))
        ) {
          storage.adoptBoundLegacyMatch(
            key.encounterId,
            matchId,
            i?.storage === "saved" ? "saved" : "active",
            Date.parse(
              i?.storage === "saved" ? i.startedAt : record.match.createdAt,
            ),
            i?.storage === "saved" ? Date.parse(i.resumeDeadline) : null,
            i?.reason === "agreed_pause" ? "conscious" : "technical",
            now(),
          );
        }
      }
      for(const row of storage.listOpen(now())) {
        if(row.mode!=="sealed"||!row.matchId)continue;
        const record=await service.overviewMatchRecord(row.matchId);
        if(!record)continue;
        if(record.match.series?.nextMatchId)await service.reconcileSealedSuccessor(row.matchId);
        else if(record.match.series?.previousMatchId)await service.reconcileSealedSuccessor(record.match.series.previousMatchId);
      }
      await finalizeDue();
      for (const row of storage.listOpen(now())) {
        if (!row.matchId) continue;
        const record = await service.overviewMatchRecord(row.matchId);
        if (
          record &&
          row.encounterId ===
            (record.privateSealedSolo?.sessionId ??
              record.match.series?.seriesId ??
              record.match.matchId) &&
          ["cancelled", "abandoned", "forfeited", "finished"].includes(
            record.match.status,
          ) &&
          (!record.match.series ||
            !["active", "between_games"].includes(record.match.series.status))
        )
          storage.release(row.encounterId, now());
      }
    });
    sweepTail = run.catch(() => {});
    return run;
  };
  return { sweep, finalizeDue, forgetSave:(matchId:string)=>previousSaves.delete(matchId) };
}
