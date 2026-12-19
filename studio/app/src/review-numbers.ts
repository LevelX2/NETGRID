import type { CardEditions, CatalogCard, Edition } from "./card-editions.ts";
import { hash } from "./sources.ts";
import { ensure } from "./validation.ts";

type Printed = {
  numeric?: { installCost?: number; rezCost?: number };
  playCost?: { kind: string; credits?: number };
  subtypes?: string[];
};

function price(card: CatalogCard, data: Printed | undefined) {
  if (card.origin === "draft") return "draft";
  if (card.cardType === "agenda") return "agenda";
  const play = card.cardType === "operation" || card.cardType === "event";
  if (play && data?.playCost?.kind === "variable_x") return "variable";
  const value = play
    ? data?.playCost?.kind === "fixed"
      ? data.playCost.credits
      : undefined
    : card.side === "corp"
      ? data?.numeric?.rezCost
      : data?.numeric?.installCost;
  ensure(
    typeof value === "number" && Number.isSafeInteger(value) && value >= 0,
    "CARD_CATALOG_INVALID",
    "Gedruckter Kartenpreis fehlt oder ist ungültig: " + card.id,
    422,
  );
  return value;
}

function distribution() {
  return {
    count: 0,
    fixed: 0,
    variable: 0,
    agenda: 0,
    draft: 0,
    credits: 0,
    byPrice: {} as Record<number, number>,
    bands: [0, 0, 0, 0, 0, 0, 0],
    rarity: {} as Record<string, number>,
  };
}
type Distribution = ReturnType<typeof distribution>;
function add(
  row: Distribution,
  value: ReturnType<typeof price>,
  rarity: unknown,
) {
  row.count++;
  if (typeof rarity === "string")
    row.rarity[rarity] = (row.rarity[rarity] ?? 0) + 1;
  if (typeof value !== "number") {
    row[value]++;
    return;
  }
  row.fixed++;
  row.credits += value;
  row.byPrice[value] = (row.byPrice[value] ?? 0) + 1;
  const band = value <= 3 ? value : value <= 5 ? 4 : value <= 7 ? 5 : 6;
  row.bands[band] = row.bands[band]! + 1;
}
function summarize(row: Distribution) {
  return {
    ...row,
    mean: row.fixed ? row.credits / row.fixed : null,
    percentages: row.bands.map((n) =>
      row.fixed ? Math.round((n * 1000) / row.fixed) / 10 : null,
    ),
  };
}
function group() {
  return {
    total: distribution(),
    corp: distribution(),
    runner: distribution(),
    open: distribution(),
    types: new Map<string, Distribution>(),
  };
}

// Text matches are navigation hints, never a classification of actual effects.
const terms = {
  wartung: /wartung|maintenance/i,
  ueberlastung: /überlast|overload/i,
  verschleiss: /verschleiß|wear counter|strain counter/i,
  ersatzteile: /ersatzteil|spare part/i,
  einkommen: /erhalte|einnahme|guthaben|aus der bank|\bgain\b|\btake\b/i,
  kartenzug: /zieh|\bdraw\b/i,
  zugriff: /zugriff|greif|access/i,
  schaden: /schaden|damage/i,
  tags: /\btags?\b/i,
  entwicklung: /entwick|advance/i,
  installation: /install/i,
  umgehung: /umgeh|bypass/i,
};

export function reviewNumbers(edition: Edition, setId: string) {
  const groups = new Map(edition.sets.map((s) => [s.id, group()]));
  const byNumber: Record<string, number> = Object.create(null);
  const hits = new Map<string, number[]>();
  const hit = (key: string, i: number) => {
    const entries = hits.get(key) ?? [];
    entries.push(i);
    hits.set(key, entries);
  };
  let target = 0,
    comparison = 0;
  for (const card of edition.cards) {
    const data = card.facts.characteristics as Printed | undefined;
    const value = price(card, data);
    const set = groups.get(card.setId);
    ensure(set, "CARD_CATALOG_INVALID", "Unbekanntes Set: " + card.setId, 422);
    const type = card.cardType ?? "open";
    const typeRow = set.types.get(type) ?? distribution();
    set.types.set(type, typeRow);
    for (const row of [set.total, set[card.side ?? "open"], typeRow]) {
      add(row, value, card.facts.rarity);
    }
    if (card.setId === setId) {
      const key = card.number ?? card.id;
      ensure(
        !Object.hasOwn(byNumber, key),
        "CARD_CATALOG_INVALID",
        "Doppelte Kartennummer: " + key,
        422,
      );
      byNumber[key] = target++;
    } else {
      hit("type:" + type, comparison);
      hit("set:" + card.setId, comparison);
      for (const sub of data?.subtypes ?? []) hit("subtype:" + sub, comparison);
      if (typeof card.facts.rules === "string") {
        for (const [term, re] of Object.entries(terms)) {
          if (re.test(card.facts.rules)) hit("text:" + term, comparison);
        }
      }
      comparison++;
    }
  }
  return {
    reviewStats: {
      edition: edition.digest,
      setId,
      prices: ["0", "1", "2", "3", "4–5", "6–7", "8+"],
      method:
        "Je Druck einmal Spiel-, Rez- oder Installationspreis. Prozentbasis sind feste Preise. Agenden, variable Kosten und offene Entwürfe separat. Keine MU, Zahlungen oder Rabatte einrechnen.",
      sets: Object.fromEntries(
        [...groups].map(([id, g]) => [
          id,
          {
            total: summarize(g.total),
            corp: summarize(g.corp),
            runner: summarize(g.runner),
            ...(g.open.count ? { open: summarize(g.open) } : {}),
            types: Object.fromEntries(
              [...g.types].map(([t, d]) => [t, summarize(d)]),
            ),
          },
        ]),
      ),
    },
    reviewIndex: { byNumber, comparisons: Object.fromEntries(hits) },
  };
}

export type ReviewNumbers = ReturnType<typeof reviewNumbers>;

export function reviewMaterials(
  edition: Edition,
  setId: string,
  sources: CardEditions,
) {
  const sourceContexts = sources.reviewSources(edition, setId);
  const setOverview = edition.cards
    .filter((c) => c.setId === setId)
    .map((c) => ({
      id: c.id,
      title: c.title,
      group: c.setId,
      side: c.side ?? "offen",
      body: JSON.stringify({
        number: c.number,
        cardType: c.cardType,
        origin: c.origin,
        ...c.facts,
      }),
    }));
  const comparisons = edition.cards
    .filter((c) => c.setId !== setId)
    .map((c) => [
      c.setId,
      c.id,
      c.title,
      c.side,
      c.cardType,
      c.facts.rules ?? c.facts.sketch,
      c.facts.characteristics,
    ]);
  const environment = {
    sourceManifest: sourceContexts.map((s) => ({
      path: s.sourcePath,
      commit: s.commit,
      hash: hash(s.body),
    })),
  };
  return {
    sourceContexts,
    environment,
    setOverview,
    comparisons,
    ...reviewNumbers(edition, setId),
  };
}
