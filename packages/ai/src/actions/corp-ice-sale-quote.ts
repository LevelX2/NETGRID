import type {
  LegalAction,
  VisibleCard,
  CorpIceSaleQuote,
} from "@netgrid/shared";
import { sanitizeCorpBoardRunProjection } from "./corp-board-run-projection";

const uint = (n: number) => Number.isSafeInteger(n) && n >= 0;
const closed = (v: object, keys: string[]) =>
  Object.keys(v).length === keys.length &&
  keys.every((k) => Object.hasOwn(v, k));
const fail = (): never => {
  throw Error("corp_ice_sale:invalid_projection");
};

export function readIceSaleQuote(
  a: LegalAction,
  project: (c: VisibleCard) => VisibleCard,
): CorpIceSaleQuote | undefined {
  const q = a.corpIceSaleQuote;
  if (q === undefined) return;
  const fields = [
    "schemaVersion",
    "stateVersion",
    "actionId",
    "stage",
    "sourceId",
    "sourceDefinitionId",
    "targetServerId",
    "saleClicks",
    "proceeds",
    "complete",
  ];
  if (
    !q ||
    a.side !== "corp" ||
    a.timingPoint !== "corp_action.main" ||
    q.schemaVersion !== 1 ||
    q.stateVersion !== a.expiresAtStateVersion ||
    !uint(q.stateVersion) ||
    q.actionId !== a.actionId ||
    q.sourceId !== a.source ||
    !uint(q.sourceDefinitionId) ||
    !q.sourceDefinitionId ||
    typeof q.targetServerId !== "string" ||
    !q.targetServerId ||
    !uint(q.proceeds) ||
    !q.proceeds ||
    !uint(q.saleClicks) ||
    !q.saleClicks ||
    !(q.stage === "install"
      ? a.type === "install_card" &&
        a.payload?.placement === "root" &&
        a.payload.serverId === q.targetServerId
      : q.stage === "rez"
        ? a.type === "rez_card"
        : q.stage === "sell" &&
          a.payload?.gainedCredits === q.proceeds &&
          typeof a.payload?.targetCardId === "string")
  )
    return fail();
  if (q.complete === false) {
    if (
      !closed(q, [...fields, "reason"]) ||
      !["setup_unavailable", "response", "unproven_visibility"].includes(
        q.reason,
      )
    )
      return fail();
    return { ...q };
  }
  if (
    q.complete !== true ||
    !closed(q, [...fields, "setupClicks", "setupCredits", "choices"]) ||
    !uint(q.setupClicks) ||
    !uint(q.setupCredits) ||
    !Array.isArray(q.choices) ||
    !q.choices.length ||
    new Set(q.choices.map((t) => t.ice)).size !== q.choices.length ||
    (q.stage === "sell" &&
      (q.setupCredits !== 0 ||
        q.setupClicks !== 0 ||
        q.choices.length !== 1 ||
        q.choices[0]?.ice !== a.payload?.targetCardId))
  )
    return fail();
  return {
    ...q,
    choices: q.choices.map((t) => {
      if (
        !closed(t, ["ice", "server", "credits", "clicks", "board"]) ||
        !uint(t.credits) ||
        !uint(t.clicks) ||
        typeof t.ice !== "string" ||
        !t.ice ||
        typeof t.server !== "string" ||
        !t.server
      )
        return fail();
      const board = sanitizeCorpBoardRunProjection(t.board, project);
      if (
        board.servers.some((s) =>
          s.ice.some(
            (c) =>
              c.instanceId === t.ice ||
              (c.rezzed &&
                (!c.effectiveRunQuote ||
                  c.effectiveRunQuote.iceDefinitionId !== c.definitionId ||
                  c.effectiveRunQuote.iceInstanceId !== c.instanceId)),
          ),
        )
      )
        return fail();
      return { ...t, board };
    }),
  };
}
