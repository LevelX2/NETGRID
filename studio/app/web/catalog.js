"use strict";
window.NetgridCatalog = {
  create({
    studioState,
    basicDesignUI,
    reviewSections,
    dialog,
    formDialog,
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
    function cardDetails(card) {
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
            playCost:
              values.playCost?.kind === "fixed"
                ? values.playCost.credits
                : values.playCost?.kind === "variable_x"
                  ? values.playCost.creditsPerX +
                    " × X (X ≥ " +
                    values.playCost.minimumX +
                    ")"
                  : values.playCost,
            strength:
              values.strength?.kind === "fixed"
                ? values.strength.value
                : values.strength?.kind === "not_applicable"
                  ? null
                  : values.strength?.kind === "paid_x"
                    ? "X (" +
                      values.strength.minimumStrength +
                      "–" +
                      values.strength.maximumStrength +
                      ")"
                    : values.strength?.kind === "random_die"
                      ? "W" + values.strength.dieSides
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
      return {
        numbers,
        rules:
          facts.rules ??
          elaboration?.texts?.de?.rulesText ??
          sketch?.proposedRulesText ??
          sketch?.effect,
      };
    }
    function cardContent(card) {
      const { numbers, rules } = cardDetails(card);
      const facts = card.facts;
      return el(
        "div",
        "catalog-copy",
        el("strong", "", facts.titleEn ?? facts.sketch?.workingTitleEn),
        el("p", "text-muted", numbers),
        el("p", "", rules),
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
      );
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
        details.append(cardContent(card));
      };
      details.addEventListener("toggle", expand);
      if (opened.has(key)) {
        details.open = true;
        expand();
      }
      return details;
    }
    // Match complete collector codes and explicit card IDs, never amounts or counts.
    const reference =
      /(?<![\p{L}\p{N}_-])(?:(?<=\()\d{3}(?=\))|card:[a-z0-9-]+|[A-Z]+(?:-[A-Z]+)?\d+)(?=s?(?![\p{L}\p{N}_-]))/gu;
    // Only use references resolved against the reviewed edition. A finding
    // can also list cards that only serve as comparisons.
    function changeTargets(finding, setId, byKey) {
      const references = (value) =>
        new Set(
          (value?.match(reference) ?? [])
            .map((key) => byKey.get(key))
            .filter((card) => card?.setId === setId),
        );
      const preferred = finding.options?.[0] ?? finding.recommendation;
      const candidates = references(finding.affectedCards);
      const mentioned = (value) => {
        const cards = references(value);
        for (const card of candidates) {
          if (
            value.includes("„" + card.title + "“") ||
            value.includes('"' + card.title + '"')
          )
            cards.add(card);
        }
        return [...cards].filter(
          (card) => !finding.affectedCards || candidates.has(card),
        );
      };
      const subject = mentioned(finding.category);
      const proposal = mentioned(preferred);
      if (subject.length && proposal.length) {
        const shared = subject.filter((card) => proposal.includes(card));
        if (shared.length) return shared;
      }
      if (subject.length) return subject;
      if (finding.options?.length && proposal.length) return proposal;
      if (candidates.size === 1) return [...candidates];
      const replacement = finding.observation.match(
        /„([^“]+)“ durch „[^“]+“ ersetzen/u,
      );
      if (replacement) {
        return [...candidates].filter(({ facts }) =>
          [facts.rules, facts.rulesEn, facts.rulesFr].some((value) =>
            value?.includes(replacement[1]),
          ),
        );
      }
      return !finding.affectedCards && proposal.length === 1 ? proposal : [];
    }
    const lookups = new Map();
    function lookup(edition, keys) {
      const url =
        "/api/catalog?" +
        new URLSearchParams({ mode: edition, references: keys.join(",") });
      if (!lookups.has(url)) {
        const pending = request(url)
          .then((data) => {
            if (data.digest !== edition)
              throw new Error(
                "Der Kartenstand stimmt nicht mit der Prüfung überein.",
              );
            return data.cards;
          })
          .catch((error) => {
            lookups.delete(url);
            throw error;
          });
        lookups.set(url, pending);
      }
      return lookups.get(url);
    }
    function hasPrint(card) {
      return card.origin !== "draft" && Number.isInteger(card.definitionId);
    }
    function germanImage(card, assessment) {
      if (!hasPrint(card)) return null;
      const image = el("img", "review-face");
      image.alt = card.title + " · Deutsche Karte im Prüfstand";
      image.onerror = () =>
        image.replaceWith(
          el(
            "p",
            "form-error",
            "Das deutsche Kartenbild konnte für diesen Prüfstand nicht geladen werden.",
          ),
        );
      image.src =
        "/api/review-card/" +
        assessment.edition +
        "/" +
        card.definitionId +
        ".webp";
      return image;
    }
    function cardLink(card, assessment, genitive) {
      const title = card.title + (card.number ? " (" + card.number + ")" : "");
      const link = button(
        genitive ? card.number + "s (" + card.title + ")" : title,
        () => {
          const node = dialog(title);
          node.append(
            el(
              "div",
              "dialog-body",
              el(
                "p",
                "text-muted",
                (card.side === "corp" ? "Konzern" : "Runner") +
                  " · " +
                  (types[card.cardType] ?? card.cardType) +
                  " · Prüfstand " +
                  assessment.title +
                  " · " +
                  assessment.main.slice(0, 8),
              ),
              germanImage(card, assessment),
              cardContent(card),
              card.facts.rulesEn
                ? el(
                    "details",
                    "catalog-provenance",
                    el("summary", "", "Englischer Regeltext"),
                    el("p", "catalog-copy", card.facts.rulesEn),
                  )
                : null,
            ),
          );
          node.showModal();
        },
        "review-card-link",
      );
      link.setAttribute("aria-haspopup", "dialog");
      link.title = hasPrint(card)
        ? "Deutsches Kartenbild und Regeltext öffnen"
        : "Kartentext im Prüfstand anzeigen";
      return link;
    }
    function reviewText(runId, result) {
      const state = studioState.snapshot;
      const assessment = [state.run, ...state.previousRuns].find(
        (run) => run?.id === runId,
      )?.assessment;
      if (!assessment) return (value) => value;
      let index;
      const fields = (f) => [
        f.affectedCards,
        f.observation,
        f.evidence,
        f.comparison,
        ...(f.options ?? []),
        f.recommendation,
      ];
      function loadReferences() {
        const texts = [
          result.summary,
          result.nextStep,
          ...(state.recommendations ?? [])
            .filter((row) => row.runId === runId && row.edited)
            .flatMap((row) => [row.edited.category, ...fields(row.edited)]),
          ...result.findings.flatMap(fields),
          ...result.findings.map((f) => f.category),
        ];
        const keys = [...new Set(texts.join(" ").match(reference))];
        const batches = [];
        // Bound URL size even for many long Studio IDs.
        let batch = [],
          size = 0;
        for (const key of keys) {
          if (batch.length && size + key.length > 6000) {
            batches.push(lookup(assessment.edition, batch));
            batch = [];
            size = 0;
          }
          batch.push(key);
          size += key.length + 5;
        }
        if (batch.length) batches.push(lookup(assessment.edition, batch));
        return Promise.all(batches).then((groups) => {
          const byKey = new Map();
          for (const card of groups.flat()) {
            for (const key of [card.id, card.number].filter(Boolean)) {
              const previous = byKey.get(key);
              if (
                previous &&
                (previous.id !== card.id || previous.setId !== card.setId)
              )
                byKey.set(key, null);
              else if (!byKey.has(key)) byKey.set(key, card);
            }
          }
          return byKey;
        });
      }
      const text = (value) => {
        if (!value?.match(reference)) return value;
        const span = el("span", "", value);
        index ??= loadReferences();
        index
          .then((byKey) => {
            const parts = [];
            let cursor = 0;
            for (const match of value.matchAll(reference)) {
              if (match.index < cursor) continue;
              const card = byKey.get(match[0]);
              if (!card) continue;
              const end = match.index + match[0].length;
              const genitive = match[0] === card.number && value[end] === "s";
              const prefix = card.title + " (";
              const named =
                value[end] === ")" &&
                value.slice(cursor, match.index).endsWith(prefix);
              if (!named && /^\d+$/.test(match[0])) continue;
              parts.push(
                value.slice(
                  cursor,
                  named ? match.index - prefix.length : match.index,
                ),
                cardLink(card, assessment, genitive),
              );
              cursor = end + Number(genitive || named);
              const duplicate = " (" + card.id + ")";
              if (value.startsWith(duplicate, cursor))
                cursor += duplicate.length;
            }
            span.replaceChildren(...parts, value.slice(cursor));
          })
          .catch((error) => {
            span.append(
              el(
                "small",
                "form-error",
                " Kartenbezüge konnten nicht geladen werden. " + error.message,
              ),
            );
          });
        return span;
      };
      text.changeTargets = async (finding) => {
        index ??= loadReferences();
        return changeTargets(finding, assessment.setId, await index);
      };
      text.cards = (finding) => {
        const list = el("div", "review-rules");
        const values = fields(finding).filter(Boolean);
        if (!values.some((value) => value.match(reference)))
          return el("p", "", finding.affectedCards);
        const area = el("div", "", list);
        index ??= loadReferences();
        index
          .then((byKey) => {
            const seen = new Set();
            const names = [];
            for (const value of values) {
              for (const match of value.matchAll(reference)) {
                const card = byKey.get(match[0]);
                if (!card || seen.has(card)) continue;
                if (
                  /^\d+$/.test(match[0]) &&
                  !value.slice(0, match.index).endsWith(card.title + " (")
                )
                  continue;
                seen.add(card);
                names.push(card.title + " (" + card.number + ")");
                const { numbers, rules } = cardDetails(card);
                const link = cardLink(card, assessment, false);
                const heading = el("div", "review-rule-heading", link);
                if (hasPrint(card)) {
                  const hint = el("span", "review-image-hint", "Bild öffnen");
                  hint.setAttribute("aria-hidden", "true");
                  link.append(hint);
                }
                list.append(
                  el(
                    "article",
                    "review-rule",
                    heading,
                    numbers ? el("p", "text-muted", numbers) : null,
                    el("p", "review-rule-text", rules),
                  ),
                );
              }
            }
            if (
              finding.affectedCards &&
              finding.affectedCards !== names.join(" · ")
            )
              area.prepend(el("p", "", text(finding.affectedCards)));
          })
          .catch((error) =>
            area.replaceChildren(
              el("p", "", finding.affectedCards),
              el(
                "p",
                "form-error",
                "Kartentexte konnten nicht geladen werden. " + error.message,
              ),
            ),
          );
        return area;
      };
      return text;
    }
    let filter = "open";
    const reports = new Map();
    const statusNames = {
      open: "Offen",
      deferred: "Zurückgestellt",
      dismissed: "Verworfen",
      design: "Grunddesign",
      production: "Umsetzung",
    };
    function approve(row, drafts) {
      const picker = select(
        [
          ["", "Entwurf wählen"],
          ...drafts.map((card, i) => [
            String(i),
            card.current.sketch.workingTitle +
              " · Fassung " +
              card.current.number,
          ]),
        ],
        "",
        "review-draft",
      );
      const preview = el("div");
      picker.onchange = () => {
        preview.replaceChildren();
        if (!picker.value) return;
        const node = basicDesignUI.previewSketch(drafts[Number(picker.value)]);
        node.open = true;
        preview.append(node);
      };
      const note = input(
        "text",
        "Optionaler Hinweis zur Umsetzung",
        "",
        "review-note",
      );
      note.maxLength = 500;
      formDialog(
        "Zur Umsetzung freigeben",
        row.edited?.category ?? row.category,
        el(
          "div",
          "form-stack",
          field("Welche Kartenfassung setzt diese Empfehlung um?", picker),
          preview,
          field("Hinweis zur Umsetzung", note),
        ),
        "Gewählte Fassung freigeben",
        async () => {
          if (!picker.value)
            throw new Error(
              "Bitte zuerst eine Kartenfassung auswählen und prüfen.",
            );
          const card = drafts[Number(picker.value)];
          await command("approve_basic_design_card", {
            setId: card.setId,
            targetId: card.targetId,
            versionHash: card.current.hash,
            note: note.value.trim(),
            recommendationId: row.id,
          });
          navigate("production");
        },
        true,
      );
    }
    function recommendation(row, state) {
      const details = el(
        "details",
        "catalog-provenance",
        el("summary", "", row.edited?.category ?? row.category),
      );
      const body = el("div", "stack");
      details.append(body);
      const decide = (label, status) =>
        button(
          label,
          async () => {
            try {
              opened.delete(row.id);
              await command("decide_recommendation", {
                recommendationId: row.id,
                status,
              });
            } catch (e) {
              setError(e.message);
            }
          },
          "button button-subtle",
          !canWrite(),
        );
      async function expand() {
        if (!details.open) {
          opened.delete(row.id);
          return;
        }
        opened.add(row.id);
        let task = state.tasks.find((t) => t.id === row.taskId);
        if (!task) {
          body.textContent = "Bericht wird geladen …";
          try {
            if (!reports.has(row.taskId))
              reports.set(
                row.taskId,
                request("/api/runs/" + row.runId).then(
                  (r) => r.tasks.find((t) => t.id === row.taskId)?.result,
                ),
              );
            task = { result: await reports.get(row.taskId) };
          } catch (e) {
            reports.delete(row.taskId);
            body.replaceChildren(
              el("p", "form-error", e.message),
              button("Erneut laden", expand),
            );
            return;
          }
        }
        const original = task.result?.findings[row.index];
        if (!original || original.category !== row.category) {
          body.textContent =
            "Der gespeicherte Befund fehlt. Bitte den Arbeitsstand aktualisieren.";
          return;
        }
        const text = reviewText(row.runId, task.result);
        const finding = row.edited ?? original;
        body.replaceChildren(
          ...(finding.affectedCards
            ? reviewSections(finding, text)
            : [
                el("p", "catalog-copy", text(finding.observation)),
                el("h4", "", "Empfehlung"),
                el("p", "catalog-copy", text(finding.recommendation)),
                text.cards(finding),
              ]),
        );
        if (row.edited || !finding.affectedCards) {
          const source = el(
            "details",
            "",
            el("summary", "", row.edited ? "Ursprünglicher Befund" : "Belege"),
          );
          if (row.edited) source.append(el("h4", "", original.category));
          if (original.affectedCards)
            source.append(...reviewSections(original, text));
          else {
            if (row.edited)
              source.append(
                el("p", "catalog-copy", text(original.observation)),
              );
            source.append(el("p", "catalog-copy", text(original.evidence)));
            if (row.edited)
              source.append(
                el("p", "catalog-copy", text(original.recommendation)),
              );
          }
          body.append(source);
        }
        const ready = state.basicDesignCards.filter(
          (c) =>
            c.current &&
            c.status === "awaiting_approval" &&
            state.basicDesignOrders.some(
              (o) =>
                o.id === c.currentOrderId && o.status === "awaiting_approval",
            ),
        );
        if (row.status !== "open") {
          body.append(
            row.orderId
              ? el(
                  "p",
                  "text-muted",
                  statusNames[row.status] + " · Auftrag " + row.orderId,
                )
              : decide("Wieder öffnen", "open"),
          );
          if (row.status === "design" && row.orderId) {
            for (const card of ready.filter(
              (c) => c.currentOrderId === row.orderId,
            )) {
              body.append(
                button(
                  "Änderung prüfen · " + card.current.sketch.workingTitle,
                  () => basicDesignUI.openCard(card),
                ),
              );
            }
          }
          return;
        }
        const projects = Object.keys(state.reviewProjects).filter(
          (id) =>
            state.reviewProjects[id] === row.setId &&
            !state.designSets.some((s) => s.id === id && s.originalImport),
        );
        const actions = el("div", "button-row");
        body.append(actions);
        let targets;
        try {
          targets = await text.changeTargets(finding);
        } catch (error) {
          actions.append(
            el(
              "p",
              "form-error",
              "Kartenauswahl konnte nicht geladen werden. " + error.message,
            ),
            button("Erneut laden", expand),
            decide("Zurückstellen", "deferred"),
            decide("Verwerfen", "dismissed"),
          );
          return;
        }
        const targetIds = targets.map((card) => card.id);
        const drafts = ready.filter(
          (c) =>
            projects.includes(c.setId) &&
            (!targetIds.length || targetIds.includes(c.targetId)),
        );
        actions.append(
          button(
            "Änderung ausarbeiten",
            () =>
              basicDesignUI.openStart({
                review: row,
                targetIds,
                directives: [
                  finding.category,
                  finding.options?.length &&
                    "Bevorzugte Variante\n" + finding.options[0],
                  finding.recommendation,
                  finding.observation,
                  finding.affectedCards &&
                    "In der Prüfung genannte Karten\n" + finding.affectedCards,
                ]
                  .filter(Boolean)
                  .join("\n\n"),
              }),
            "button button-primary",
            !canWrite() || !projects.length,
          ),
          button(
            "Zur Umsetzung freigeben",
            () => approve(row, drafts),
            "button button-subtle",
            !canWrite() || !drafts.length,
          ),
          decide("Zurückstellen", "deferred"),
          decide("Verwerfen", "dismissed"),
        );
        if (!drafts.length)
          body.append(
            el(
              "p",
              "text-muted",
              projects.length
                ? "Über „Änderung ausarbeiten“ einen Entwurf starten. Sobald er vorliegt, kannst du ihn mit der Ausgangskarte vergleichen und zur Umsetzung freigeben."
                : "Für dieses Set fehlt ein Designprojekt.",
            ),
          );
      }
      details.ontoggle = expand;
      if (opened.has(row.id)) details.open = true;
      return details;
    }
    function reviewSummary(task) {
      const details = el(
        "details",
        "catalog-provenance",
        el("summary", "", "Zusammenfassung der Prüfung"),
      );
      details.ontoggle = () => {
        if (details.open && details.childElementCount === 1) {
          const text = reviewText(task.runId, task.result);
          details.append(el("p", "catalog-copy", text(task.result.summary)));
        }
      };
      return details;
    }
    function recommendations(state, runs) {
      const rows = state.recommendations;
      const count = (status) => rows.filter((r) => r.status === status).length;
      const choice = select(
        Object.entries(statusNames).map(([id, label]) => [
          id,
          label + " (" + count(id) + ")",
        ]),
        filter,
        "review-status",
      );
      choice.onchange = () => {
        filter = choice.value;
        render();
      };
      const body = el(
        "div",
        "panel-body stack",
        field("Status der Empfehlungen", choice),
      );
      for (const run of runs) {
        const group = rows.filter(
          (r) => r.runId === run.id && r.status === filter,
        );
        if (!group.length) continue;
        body.append(
          el(
            "h3",
            "",
            run.assessment.title +
              " · " +
              date(run.createdAt) +
              " · " +
              run.assessment.mode +
              " " +
              run.assessment.main.slice(0, 8),
          ),
          ...group.map((r) => recommendation(r, state)),
        );
      }
      if (!count(filter))
        body.append(
          el("p", "text-muted", "Keine Empfehlungen mit diesem Status."),
        );
      return panel(
        "Empfehlungen aus allen Setprüfungen",
        body,
        "Erst eine bestätigte Übergabe erzeugt einen Auftrag.",
      );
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
      const root = el(
        "div",
        "stack",
        review && state.recommendations?.length
          ? recommendations(state, runs)
          : null,
        selection,
      );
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
                tasks[0]?.result ? reviewSummary(tasks[0]) : null,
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
    return { view, invalidate, reviewText, cardDetails };
  },
};
