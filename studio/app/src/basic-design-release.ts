import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import {
  basicApprovalHash,
  basicDraft,
  type BasicDesignSession,
  type BasicDesignState,
} from "./basic-design.ts";
import {
  designCards,
  linkDesignCards,
  syncDesignCardStatus,
} from "./basic-design-cards.ts";
import { ensure, textValue } from "./validation.ts";

/** Approval moves one shared card forward; its siblings keep their working order. */
export function approveDesignCard(
  data: BasicDesignState,
  payload: Record<string, unknown>,
  at: string,
): BasicDesignSession {
  const card = designCards(data).find(
    (item) =>
      item.setId === payload.setId && item.targetId === payload.targetId,
  );
  ensure(
    card?.current,
    "BASIC_DESIGN_CARD_NOT_FOUND",
    "Aktueller Kartenentwurf fehlt.",
    404,
  );
  const source = data.sessions.find(
    (order) => order.id === card.currentOrderId,
  );
  ensure(
    source?.status === "awaiting_approval" &&
      card.status === "awaiting_approval" &&
      !card.approval,
    "BASIC_DESIGN_APPROVAL_REQUIRED",
    "Nur ein zur Freigabe vorgelegter Kartenentwurf kann zur Umsetzung freigegeben werden.",
    409,
  );
  ensure(
    card.current.hash === payload.versionHash &&
      isDeepStrictEqual(
        source.latestDraft?.cards.find(
          (sketch) => sketch.targetId === card.targetId,
        ),
        card.current.sketch,
      ),
    "BASIC_DESIGN_STALE_APPROVAL",
    "Die Kartenfassung hat sich geändert. Aktuellen Entwurf vor der Freigabe erneut ansehen.",
    409,
  );
  const note =
    payload.note === undefined || payload.note === ""
      ? ""
      : textValue(payload.note, "Kurzer Hinweis zur Umsetzung", 500);
  ensure(
    !source.set.originalImport || !note,
    "ORIGINAL_CARD_NOTE_INVALID",
    "Originalfassungen werden mit den im Import gebundenen Regeln und Werten freigegeben.",
    422,
  );
  const draft = basicDraft(
    card.current.iteration,
    `Zur Umsetzung freigegeben: ${card.current.sketch.workingTitle}.`,
    [structuredClone(card.current.sketch)],
  );
  const approval = {
    draftHash: draft.hash,
    note,
    targetIds: [card.targetId],
    activeTargetIds: [card.targetId],
    approvedAt: at,
    decisionHash: "",
  };
  approval.decisionHash = basicApprovalHash(approval);
  const order: BasicDesignSession = {
    id: randomUUID(),
    purpose: "card_elaboration",
    sourceOrderId: source.id,
    ...(source.edition && source.editionSet
      ? { edition: source.edition, editionSet: source.editionSet }
      : {}),
    title: `Umsetzung: ${card.current.sketch.workingTitle}`,
    set: structuredClone(source.set),
    runId: "",
    scope: {
      selector: { kind: "cards", targetIds: [card.targetId] },
      targetIds: [card.targetId],
      targets: [structuredClone(card.target)],
    },
    status: "queued",
    directives: `Diese Karte ist zur Ausarbeitung und anschließenden Umsetzung freigegeben.${note ? ` Verbindlicher menschlicher Hinweis: ${note}` : ""}`,
    iteration: card.current.iteration,
    latestDraft: draft,
    // The source round remains on its original order, never copied as a new design round.
    iterations: source.set.originalImport
      ? []
      : [
          {
            number: card.current.iteration,
            directives: source.directives,
            taskIds: [],
            perspectives: [],
            draft: null,
            decision: null,
            inputDraft: structuredClone(draft),
          },
        ],
    approval,
    approvalHistory: [structuredClone(approval)],
    reason: "Freigegeben; wartet auf den nächsten freien Arbeitsblock.",
    needsElaboration: true,
    elaborations: [],
    specialistReports: [],
    returnToBasic: null,
  };
  data.sessions.push(order);
  linkDesignCards(data, order);
  syncDesignCardStatus(data, order);
  return order;
}
