import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { execFileSync } from "node:child_process"

const head = () => execFileSync("git", ["rev-parse","HEAD"], { encoding:"utf8" }).trim()
const commit = head()
const load = path => import(pathToFileURL(resolve(path)).href)
const { classicFormatProfile, createDeckSnapshot, validateDeckSnapshot } = await load("packages/decks/src/index.ts")
const { RUNTIME_CARDS } = await load("packages/ai/src/ai-hints.ts")
const { simulateAiGame } = await load("packages/ai/src/product-simulation.ts")
const requireAi = createRequire(resolve("packages/ai/package.json"))
const { standardDeckCatalogData: catalog } = requireAi("@netgrid/runtime-data/standard-decks")
const profile = classicFormatProfile("revised_constructed")
const context = { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true }
function snapshot(id, hash) {
  const d = catalog.decks.find(d => d.standardDeckId === "standard_" + id)
  assert(d && d.version === "1.2.0")
  const time = catalog.curatedAt + "T00:00:00.000Z"
  const snap = createDeckSnapshot({
    deckId: d.standardDeckId, deckVersion: d.version, name: d.name, side: d.side,
    identityCardId: d.identityCardId, cardPoolSnapshotId: d.cardPoolSnapshotId,
    cardPoolVersion: d.cardPoolVersion, formatProfileId: profile.profileId,
    formatProfileVersion: profile.version, createdAt: time, updatedAt: time,
    cards: d.cards.map(({cardId,quantity}) => ({cardId,quantity}))
  }, context, { snapshotId: "mw-study-" + id, rulesBaselineId: profile.rulesBaselineIds[0] })
  assert(validateDeckSnapshot(snap, context).ok)
  assert.equal(snap.deckHash, hash)
  return snap
}
const runner = snapshot("runner_umweg_uebers_archiv", "fnv1a:031d2cec")
const pairs = [
  ["fluss-1812-0-10", snapshot("corp_noch_eine_tuer", "fnv1a:4afbfd66")],
  ["fluss-1812-1-6", snapshot("corp_zoll_oder_zunder", "fnv1a:a1b19722")]
]
for (const [seed,corp] of pairs) {
  const s = simulateAiGame({
    seed, matchId: "selfplay:" + seed, deckSnapshots: {runner,corp},
    runnerDifficulty: "hard", corpDifficulty: "hard",
    runnerControllerMode: "current_candidate", corpControllerMode: "current_candidate",
    rulesFormatId: "revised_constructed", agendaPointsToWin: 7, maxActions: 2000
  })
  assert.equal(head(),commit)
  const failures = (s.runtimeFailures ?? []).map(({code,owner,side,stateVersion,timingPoint}) =>
    ({code,owner,side,stateVersion,timingPoint}))
  const ok = s.terminationKind === "game_result" && ["runner","corp"].includes(s.winner)
    && s.replayOk && !s.replayErrors.length && !s.errors.length && !failures.length
    && !s.metrics.runtimeFailures && !s.metrics.illegalActions
    && !s.metrics.fallbackRate && !s.metrics.timeoutRate
    && !s.actionSequence.some(a => a.fallbackUsed || a.timeoutUsed)
  console.log(JSON.stringify({commit,seed,ok,termination:s.terminationKind,actions:s.actions,
    replayOk:s.replayOk,finalHash:s.finalStateHash,failures}))
  if (!ok) process.exitCode = 1
}
