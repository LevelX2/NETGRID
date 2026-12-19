"use strict";
window.NetgridCatalog = {
  create({
    studioState,
    el,
    field,
    input,
    button,
    select,
    panel,
    badge,
    request,
    command,
    render,
    canWrite,
    navigate,
    roleLabel,
    showRunDetail,
    showTaskDetail,
    date,
    verdictNames,
    taskNames,
    setError,
  }) {
    let mode = "main",
      setId = "maintenance-window",
      query = "",
      limit = 24,
      objective = "",
      loaded = null,
      requestKey = "",
      error = "",
      pending = false,
      sequence = 0;
    const opened = new Set();
    const titles = {
      main: "main",
      production: "Umgesetzt · vor Integration",
      draft: "Studioentwurf",
    };
    const types = {
      agenda: "Agenda",
      ice: "ICE",
      asset: "Node",
      upgrade: "Upgrade",
      operation: "Operation",
      program: "Programm",
      hardware: "Hardware",
      resource: "Ressource",
      event: "Prep",
    };
    function invalidate() {
      sequence++;
      requestKey = "";
      loaded = null;
      error = "";
    }
    function change() {
      invalidate();
      query = "";
      limit = 24;
      render();
    }
    function load() {
      const key = JSON.stringify([
        mode,
        setId,
        mode === "development" ? studioState.snapshot.revision : null,
      ]);
      if (requestKey === key) return;
      requestKey = key;
      loaded = null;
      error = "";
      const id = ++sequence;
      request("/api/catalog?" + new URLSearchParams({ mode, set: setId }))
        .then((value) => {
          if (sequence !== id) return;
          if (!value.sets.some((s) => s.id === setId) && value.sets.length) {
            setId = value.sets[0].id;
            change();
            return;
          }
          loaded = value;
          render();
        })
        .catch((reason) => {
          if (sequence === id) {
            error = reason.message;
            render();
          }
        });
    }
    function cardView(card) {
      const key = card.setId + ":" + card.id;
      const details = el(
        "details",
        "catalog-row",
        el(
          "summary",
          "",
          el("span", "catalog-number", card.number ?? "Entwurf"),
          el("strong", "", card.title),
          el(
            "span",
            "text-muted",
            (card.side === "corp" ? "Konzern" : "Runner") +
              " · " +
              (types[card.cardType] ?? card.cardType),
          ),
          badge(
            titles[card.origin],
            card.origin === "main" ? "neutral" : "blue",
          ),
        ),
      );
      const expand = () => {
        if (!details.open) {
          opened.delete(key);
          return;
        }
        opened.add(key);
        if (details.childElementCount > 1) return;
        const facts = card.facts,
          sketch = facts.sketch,
          values = facts.characteristics,
          elaboration = facts.elaboration;
        const costs = {
          installCost: "Installation",
          rezCost: "Rez",
          playCost: "Spielkosten",
          trashCost: "Trash",
          memoryCost: "MU",
          advancementRequirement: "Entwicklung",
          agendaPoints: "Punkte",
          strength: "Stärke",
        };
        const raw = values
          ? {
              ...values.numeric,
              playCost: values.playCost,
              strength:
                values.strength?.kind === "fixed"
                  ? values.strength.value
                  : values.strength?.kind === "not_applicable"
                    ? null
                    : values.strength?.kind,
            }
          : null;
        const numbers = raw
          ? Object.entries(raw)
              .filter(([, v]) => v != null)
              .map(
                ([k, v]) =>
                  (costs[k] ?? k) +
                  " " +
                  (typeof v === "object" ? JSON.stringify(v) : v),
              )
              .join(" · ")
          : sketch?.workingValues;
        details.append(
          el(
            "div",
            "catalog-copy",
            el("strong", "", facts.titleEn ?? sketch?.workingTitleEn),
            el("p", "text-muted", numbers),
            el(
              "p",
              "",
              facts.rules ??
                elaboration?.texts?.de?.rulesText ??
                sketch?.proposedRulesText ??
                sketch?.effect,
            ),
            el(
              "details",
              "",
              el("summary", "", "Quelle und weitere Angaben"),
              el(
                "p",
                "text-muted",
                card.id + " · " + (card.file ?? "Studio") + " · " + card.digest,
              ),
              el("pre", "", JSON.stringify(facts, null, 2)),
            ),
          ),
        );
      };
      details.addEventListener("toggle", expand);
      if (opened.has(key)) {
        details.open = true;
        expand();
      }
      return details;
    }
    function view(review) {
      const state = studioState.snapshot;
      load();
      const runs = [state.run, ...state.previousRuns.slice().reverse()].filter(
        (r) => r?.assessment,
      );
      const versions = new Map(
        runs.map((r) => [
          r.assessment.edition,
          r.assessment.title + " · " + date(r.createdAt),
        ]),
      );
      for (const saved of state.designEditions ?? [])
        if (!versions.has(saved.edition))
          versions.set(
            saved.edition,
            saved.title + " · " + saved.edition.slice(0, 8),
          );
      const source = select(
        [
          ["main", "Spielstand · main"],
          ["development", "Entwicklung · inklusive Entwürfen"],
          ...[...versions].map(([value, label]) => [
            value,
            "Historie · " + label,
          ]),
        ],
        mode,
        "catalog-mode",
      );
      source.onchange = () => {
        mode = source.value;
        change();
      };
      const sets = select(
        (loaded?.sets ?? []).map((s) => [s.id, s.title + " (" + s.count + ")"]),
        setId,
        "catalog-set",
      );
      sets.onchange = () => {
        setId = sets.value;
        change();
      };
      const selection = el(
        "div",
        "catalog-controls",
        field("Kartenstand", source),
        field("Set", sets),
      );
      const root = el("div", "stack", selection);
      if (!loaded) {
        root.append(
          el("p", "info-line", error || "Kartenstand wird geladen …"),
        );
        if (error) root.append(button("Erneut laden", change));
        return root;
      }
      const cards = loaded.cards;
      const provenance = el(
        "details",
        "catalog-provenance",
        el(
          "summary",
          "",
          cards.length +
            " Karten · " +
            (mode === "main"
              ? "main"
              : mode === "development"
                ? "Entwicklung"
                : "Historischer Auftrag"),
        ),
        el(
          "p",
          "text-muted",
          "main " +
            loaded.main +
            (loaded.production ? " · Produktion " + loaded.production : "") +
            " · Stand " +
            loaded.digest,
        ),
      );
      if (review) {
        const text = el("textarea");
        text.id = "review-objective";
        text.rows = 3;
        text.placeholder =
          "Balance, überstarke Karten, funktionale Duplikate, Gegenspiel und Zusammenhalt";
        text.value = objective;
        text.maxLength = 3000;
        text.oninput = () => (objective = text.value);
        const start = button(
          "Setprüfung starten",
          async () => {
            if (pending) return;
            const payload = {
              setId,
              mode,
              edition: loaded.digest,
              objective: objective.trim(),
            };
            pending = true;
            start.disabled = true;
            try {
              await command("start_set_review", payload);
              objective = "";
            } catch (e) {
              setError(e.message);
            } finally {
              pending = false;
              invalidate();
              render();
            }
          },
          "button button-primary",
          pending || !canWrite() || !state.canReview || !cards.length,
        );
        root.append(
          panel(
            "Set prüfen",
            el(
              "div",
              "panel-body stack",
              el(
                "p",
                "",
                "Drei Designer prüfen alle Karten des Sets. Die Koordination führt die Befunde zusammen. Karten und Freigaben bleiben unverändert.",
              ),
              provenance,
              field("Prüffrage (optional)", text),
              el(
                "div",
                "button-row",
                start,
                button("Karten ansehen", () => navigate("cards")),
              ),
              !state.canReview
                ? el(
                    "p",
                    "info-line",
                    "Laufende Arbeiten zuerst abschließen oder pausieren.",
                  )
                : null,
            ),
          ),
        );
        if (state.run?.assessment) {
          const tasks = state.tasks
            .filter((t) => t.runId === state.run.id)
            .sort(
              (a, b) =>
                Number(b.roleId === "coordinator") -
                Number(a.roleId === "coordinator"),
            );
          root.append(
            panel(
              state.run.name,
              el(
                "div",
                "panel-body stack",
                el(
                  "p",
                  "text-muted",
                  state.run.assessment.count +
                    " Karten · " +
                    (state.run.assessment.mode === "main"
                      ? "main"
                      : "Entwicklung"),
                ),
                tasks.map((t) =>
                  el(
                    "div",
                    "button-row",
                    button(roleLabel(t.roleId), () => showTaskDetail(t.id)),
                    badge(
                      t.result
                        ? verdictNames[t.result.verdict]
                        : t.status === "running"
                          ? "In Arbeit"
                          : (t.error?.message ??
                            taskNames[t.status] ??
                            t.status),
                    ),
                  ),
                ),
                tasks[0]?.result
                  ? el("p", "catalog-copy", tasks[0].result.summary)
                  : null,
              ),
            ),
          );
        }
        if (runs.length)
          root.append(
            el(
              "details",
              "overview-administration",
              el("summary", "", "Gespeicherte Prüfungen · " + runs.length),
              runs.map((r) =>
                button(r.name + " · " + date(r.createdAt), () =>
                  showRunDetail(r.id),
                ),
              ),
            ),
          );
        return root;
      }
      const search = input(
        "search",
        "Name, Kartentyp, Nummer oder Regeltext",
        query,
        "catalog-query",
      );
      const results = el("div", "catalog-results");
      function list() {
        const matches = cards.filter((c) =>
          [
            c.title,
            c.number,
            c.facts.titleEn,
            c.cardType,
            types[c.cardType],
            c.facts.rules,
            c.facts.sketch?.effect,
          ]
            .join(" ")
            .toLocaleLowerCase("de")
            .includes(query.trim().toLocaleLowerCase("de")),
        );
        results.replaceChildren(
          el("p", "text-muted", matches.length + " Treffer"),
          ...matches.slice(0, limit).map(cardView),
        );
        if (matches.length > limit)
          results.append(
            button("Weitere anzeigen", () => {
              limit += 24;
              list();
            }),
          );
      }
      search.oninput = () => {
        query = search.value;
        limit = 24;
        list();
      };
      list();
      root.append(
        el(
          "div",
          "button-row",
          provenance,
          button(
            "Dieses Set prüfen",
            () => navigate("reviews"),
            "button button-primary",
          ),
        ),
        field("Karten suchen", search),
        results,
      );
      return root;
    }
    return { view, invalidate };
  },
};
