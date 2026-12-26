import {
  answer,
  kinds,
  markerFixture,
  offers,
  packets,
  start,
  type Setup,
} from "./marker-fixture";
import { hashState, replayEvents } from "../../packages/engine/src/index";

function trace(name: string, setup: Setup, options: string[]) {
  const initial = markerFixture(setup);
  let s = start(initial);
  const log = [];
  for (let i = 0; i < 16; i++) {
    const p = s.eventLog.at(-1)!.publicPayload;
    const c = s.pendingChoice;
    const next = offers(s);
    const marker = s.executionStack?.find((f) => f.kind === "run_start_damage");
    log.push([
      s.stateVersion,
      s.runner.grip.length,
      s.runner.coreDamage,
      s.runner.tags,
      s.runner.credits,
      s.runner.clicks,
      s.randomCounter - initial.randomCounter,
      s.winner,
      s.run?.runId,
      s.run?.phase,
      s.run?.approachedIceId,
      c?.source,
      c?.options.map((o) => o.id),
      s.activeSide,
      [...new Set(next)],
      p.damageAmount,
      p.cardsTrashed,
      p.damageType,
      packets(s).map((e) => [e.sourceDefinitionId, e.amount, e.cardsTrashed]),
      s.pendingFirstDamageRewards?.remaining.length,
      s.run?.endAfterPrevention,
      s.executionStack?.map((f) => f.kind),
      p.damageSourceOrdinal,
      marker?.ordinal,
      s.run?.startDamage?.order.find(
        (item) => item.counterType === marker?.counterType,
      )?.count,
      p.resolvedEffects?.map((e) => [
        e.reason,
        e.sourceDefinitionId,
        e.damageType,
        e.amount,
        e.cardsTrashed,
      ]),
    ]);
    if (!c) {
      if (name === "lamp" && next.includes("start_run") && i === 1) {
        s = start(s, "hq");
        continue;
      }
      break;
    }
    const option = c.source.startsWith("runner_run_start.order")
      ? "order"
      : c.source.startsWith("damage.first_suffered_draw")
        ? (options.shift() ?? "draw")
        : c.options.some((o) => o.id === "take_tag")
          ? "take_tag"
          : c.options.some((o) => o.id === "pass")
            ? options[0] === "use"
              ? options.shift()!
              : "pass"
            : "use";
    s = answer(JSON.parse(JSON.stringify(s)), option);
  }
  const replay = replayEvents(
    initial,
    s.eventLog.slice(initial.eventLog.length),
  );
  console.log(
    name,
    JSON.stringify(log),
    replay.ok && replay.actualFinalStateHash === hashState(s),
  );
}
for (const kind of kinds) trace(kind, { kind }, []);
for (const kind of ["cerberus", "mastiff"] as const) {
  for (const hold of [true, false])
    for (const option of ["draw", "decline"])
      trace(kind + hold + option, { kind, hold }, [option]);
  trace(
    kind + "-hardware",
    { kind, hardware: kind === "cerberus" ? 340 : 342 },
    [],
  );
}
trace("order", { install: [214, 396] }, []);
trace("lamp", { install: [679], count: 1, hand: 5 }, []);
trace("sum", { hardware: 340, hand: 5, copies: 0 }, []);

trace("full", { kind: "mastiff", hardware: 342 }, ["use"]);
for (const id of [373, 724, 1226]) {
  trace(
    String(id),
    {
      tax: true,
      hardware: 340,
      hand: id === 724 ? 4 : 2,
      copies: id === 1226 ? 1 : 2,
      agendas: id === 724 ? [724] : [],
      install: id === 724 ? [] : [id],
    },
    ["draw", ...(id === 724 ? [] : ["use"])],
  );
}
