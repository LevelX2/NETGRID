import { describe, expect, it } from "vitest";
import {
  changeNotice, confirmMatchAction, decodeHistory, emptyNoticeHistory, encodeHistory,
  recordNotice, resolveNotices, sortNotices, mayRestoreNoticeHistory, applyScopedNoticeUpdate, filterNotices, readNotices, type NoticeInput,
} from "./notice-history";
const deck: NoticeInput = { source: "decks", kind: "error", cause: "personal_load", text: "Cannot load decks", area: "decks" };
const connection: NoticeInput = { source: "connection", kind: "critical", cause: "connection", text: "Offline", area: "game", matchId: "M", side: "runner" };
const action: NoticeInput = { source:"action", kind:"error", cause:"bad_request", text:"Rejected", area:"game", matchId:"M", side:"runner", actionFailure:true, failureVersion: 10 };
const put = (...entries: NoticeInput[]) => entries.reduce((state, value, index) => recordNotice(state, value, 1000 + index), emptyNoticeHistory());

describe("tab-local information history", () => {
  it("only resolves the matching problem and never equates closing with recovery", () => {
    let history = put(deck, connection, action);
    history = changeNotice(history, 1, { dismissed: true, read: true, collapsed: true });
    expect(history.entries[0]).toMatchObject({ dismissed:true, read:true, collapsed:true });
    expect(history.entries[0]?.resolvedAt).toBeUndefined();
    const read = readNotices(history, [2]);
    expect(read.entries[1]?.read).toBe(true);
    expect(read.entries[1]?.collapsed).toBe(false);
    expect(read.entries[1]?.resolvedAt).toBeUndefined();
    expect(filterNotices(history.entries,"current","M").map(e=>e.id)).toEqual([3,2]);
    expect(filterNotices(history.entries,"problems").map(e=>e.id)).toEqual([3,2,1]);
    history = resolveNotices(history, e => e.source === "decks" && e.cause === "personal_load", 1200);
    expect(history.entries[0]?.resolvedAt).toBe(1200);
    expect(history.entries.slice(1).every(e => e.resolvedAt === undefined)).toBe(true);
    expect(sortNotices(history.entries).map(e => e.id)).toEqual([3,2,1]);
  });
  it("groups repeated open incidents, preserves their first timestamp and starts a distinct incident after recovery", () => {
    let history = put(connection);
    history = changeNotice(history, 1, { collapsed:true, read:true });
    history = recordNotice(history, {...connection, text:"Retry"}, 2000);
    expect(history.entries).toHaveLength(1);
    expect(history.entries[0]).toMatchObject({ firstAt:1000, lastAt:2000, count:2, collapsed:true, read:false });
    expect(recordNotice(history, connection, 1500)).toBe(history);
    history = resolveNotices(history, e => e.source === "connection", 2500);
    history = recordNotice(history, connection, 3000);
    expect(history.entries).toHaveLength(2);
    const unknown = put({...deck,cause:""}, {...deck,cause:""});
    expect(unknown.entries).toHaveLength(2);
    expect(unknown.entries[0]?.cause).not.toBe(unknown.entries[1]?.cause);
    expect(history.entries[0]?.resolvedAt).toBe(2500);
    expect(history.entries[1]).toMatchObject({ id:2, count:1, firstAt:3000 });
    const afterOldTimer = changeNotice(history, 1, { dismissed: true });
    expect(afterOldTimer.entries[1]?.dismissed).toBe(false);
  });
  it("requires the same match, side and sufficient version, and does not resolve other problems", () => {
    const stale: NoticeInput = { ...action, cause:"stale_state", minVersion:12 };
    const original = put(action, stale, connection, deck);
    const event = {matchId:"M",side:"runner" as const,stateVersion:11,acceptedAction:true};
    expect(confirmMatchAction(original,{...event,matchId:"N"},2000)).toBe(original);
    expect(confirmMatchAction(original,{...event,side:"corp"},2000)).toBe(original);
    expect(confirmMatchAction(original,{...event,stateVersion:9},2000)).toBe(original);
    const after = confirmMatchAction(original,event,2000);
    expect(after.entries[0]?.resolvedAt).toBe(2000);
    expect(after.entries.slice(1).every(e=>e.resolvedAt===undefined)).toBe(true);
    const verified = confirmMatchAction(after,{...event,stateVersion:12,acceptedAction:false},2100);
    expect(verified.entries[1]?.resolvedAt).toBe(2100);
    expect(verified.entries.slice(2).every(e=>e.resolvedAt===undefined)).toBe(true);
  });
  it("keeps a single start event over same-session reload and discards old login/guest data", () => {
    const start: NoticeInput = { source:"match",kind:"information",cause:"start",text:"Started",area:"game",matchId:"M",once:true };
    const old = put(start, deck);
    const raw = encodeHistory("account:a:login1", old);
    expect(mayRestoreNoticeHistory(false,"reload")).toBe(true);
    expect(mayRestoreNoticeHistory(false,"navigate")).toBe(false);
    expect(mayRestoreNoticeHistory(false,undefined)).toBe(false);
    expect(mayRestoreNoticeHistory(true,"navigate")).toBe(true);
    expect(decodeHistory(raw, "account:a:login1")).toEqual(old);
    expect(recordNotice(decodeHistory(raw,"account:a:login1"),start,4000)).toEqual(old);
    expect(decodeHistory(raw, "account:a:login2")).toEqual(emptyNoticeHistory());
    expect(decodeHistory(raw, "guest")).toEqual(emptyNoticeHistory());
    expect(decodeHistory(raw,"account:b:login1")).toEqual(emptyNoticeHistory());
    const current = { scope:"account:a:login2", history:emptyNoticeHistory() };
    const delayed = (h: ReturnType<typeof emptyNoticeHistory>) => recordNotice(h,deck,5000);
    expect(applyScopedNoticeUpdate(current,current.scope,"account:a:login1",delayed)).toBe(current);
    expect(applyScopedNoticeUpdate(current,null,current.scope,delayed)).toBe(current);
    expect(applyScopedNoticeUpdate(current,current.scope,current.scope,delayed).history.entries).toHaveLength(1);

  });
  it("restores presentation fields only and rejects malformed persisted data", () => {
    const contaminated = { ...deck, privateToken: "must-not-persist", raw: { secret: true } };
    const accepted = recordNotice(emptyNoticeHistory(), contaminated, 1000);
    expect(encodeHistory("guest",accepted)).not.toContain("must-not-persist");
    expect(encodeHistory("guest",accepted)).not.toContain("secret");
    const raw = JSON.parse(encodeHistory("guest",put(deck)));
    raw.entries[0].token = "must-not-restore";
    raw.entries[0].raw = { private:"secret" };
    expect(decodeHistory(JSON.stringify(raw),"guest").entries[0]).not.toHaveProperty("token");
    expect(decodeHistory(JSON.stringify(raw),"guest").entries[0]).not.toHaveProperty("raw");
    raw.entries[0].kind = "unknown";
    expect(()=>decodeHistory(JSON.stringify(raw),"guest")).toThrow("notice_history_invalid");
  });
});
