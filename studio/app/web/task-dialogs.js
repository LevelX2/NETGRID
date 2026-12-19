"use strict";
window.NetgridTaskDialogs = {
  create({
    studioState,
    projectOwnsWorkspace,
    notice,
    input,
    select,
    el,
    field,
    formDialog,
    command,
    canEnqueue,
    role,
    isQualityRole,
    cardLabel,
    setError,
    dialog,
    roleLabel,
    statusBadge,
    badge,
    taskScopeLabel,
    taskTargetIds,
    taskCardLabel,
    taskSummary,
    definitions,
    date,
    recentEvents,
    num,
    verdictNames,
    findingNode,
    reviewText,
    button,
    refresh,
    canWrite,
  }) {
    function showRunDialog() {
      if (projectOwnsWorkspace()) {
        notice("Der offene Setauftrag plant seine Arbeitsrunden selbst.");
        return;
      }
      const name = input(
        "text",
        "Zum Beispiel: Maintenance Window · Pilotprüfung",
        "Maintenance Window · Pilotprüfung",
      );
      name.required = true;
      name.maxLength = 160;
      const concurrency = input("number", "", 2);
      concurrency.min = "1";
      concurrency.max = "3";
      concurrency.required = true;
      const maxTasks = input("number", "", 24);
      maxTasks.min = "1";
      maxTasks.max = "100";
      maxTasks.required = true;
      const maxMinutes = input("number", "", 30);
      maxMinutes.min = "1";
      maxMinutes.max = "2880";
      maxMinutes.required = true;
      const tokenBudget = input("number", "Optional", "");
      tokenBudget.min = "1";
      tokenBudget.step = "1";
      const seed = input("checkbox");
      seed.checked = studioState.snapshot.cards.length > 0;
      seed.disabled = studioState.snapshot.cards.length === 0;
      const seedCard = select(
        studioState.snapshot.cards.map((item) => [
          item.id,
          `${item.id} · ${item.title}`,
        ]),
      );
      const seedOptions = el(
        "div",
        "",
        field("Karte für die Prüfrunde", seedCard),
        el(
          "p",
          "text-small text-muted",
          "Acht Fachaufträge bereiten Designperspektiven, Regeln, Name, Koordination, globale Setprüfung und Studioqualität vor. Automatische unabhängige Abnahmen und erforderliche Überarbeitungen kommen innerhalb der Laufgrenzen hinzu.",
        ),
      );
      function updateSeed() {
        seedOptions.hidden = !seed.checked;
        seedCard.disabled = !seed.checked;
        maxTasks.min = seed.checked ? "16" : "1";
      }
      seed.addEventListener("change", updateSeed);
      updateSeed();
      const seedChoice = el(
        "label",
        "check-field",
        seed,
        el("span", "", "Kleine Prüfrunde vorbereiten"),
      );
      formDialog(
        "Studiolauf anlegen",
        "Binde einen überschaubaren Arbeitsumfang. Weitere Fachaufträge kannst du anschließend für diesen Lauf anlegen.",
        el(
          "div",
          "",
          field("Name des Laufs", name),
          el(
            "div",
            "form-grid",
            field(
              "Parallele Aufträge",
              concurrency,
              "Zwischen 1 und 3 gleichzeitig.",
            ),
            field("Höchstens so viele Aufträge", maxTasks),
            field("Aktive Laufzeit in Minuten", maxMinutes),
            field(
              "Tokengrenze",
              tokenBudget,
              "Optional; laufende Modellaufrufe können bereits Verbrauch erzeugen.",
            ),
          ),
          seedChoice,
          seedOptions,
        ),
        "Lauf anlegen",
        async () => {
          const payload = {
            name: name.value.trim(),
            limits: {
              concurrency: Number(concurrency.value),
              maxTasks: Number(maxTasks.value),
              maxMinutes: Number(maxMinutes.value),
              tokenBudget:
                tokenBudget.value === "" ? null : Number(tokenBudget.value),
            },
          };
          if (seed.checked) payload.seedCardId = seedCard.value;
          await command("create_run", payload);
          notice(
            seed.checked
              ? "Studiolauf mit kleiner Prüfrunde angelegt. Der Lauf kann jetzt gestartet werden."
              : "Studiolauf angelegt. Nun können konkrete Aufträge eingeplant werden.",
          );
        },
      );
    }

    function showTaskDialog(cardId, roleId, template) {
      if (!canEnqueue()) {
        notice(
          "Aufträge dieses Setauftrags entstehen aus dem unabhängig geprüften Folgeplan.",
        );
        return;
      }
      if (roleId === "review-acceptance") {
        notice(
          "Die unabhängige Ergebnisabnahme wird automatisch für eingereichte Ergebnisse beauftragt.",
        );
        return;
      }
      const roles = studioState.snapshot.roles.map((item) => [
        item.id,
        item.name,
      ]);
      const roleSelect = select(roles, roleId);
      for (const option of roleSelect.options)
        if (option.value === "review-acceptance") {
          option.disabled = true;
          option.textContent = `${role(option.value).name} · automatisch`;
        } else option.disabled = !role(option.value).executable;
      const cardSelect = select(
        [
          ["", "Gesamtes Studio / kein Kartenbezug"],
          ...studioState.snapshot.cards.map((item) => [
            item.id,
            `${item.id} · ${item.title}`,
          ]),
        ],
        cardId === null ? "" : cardId,
      );
      const objective = el("textarea");
      objective.required = true;
      objective.maxLength = 12000;
      objective.placeholder =
        "Welche konkrete Frage soll die Rolle untersuchen? Welche Gegenprobe oder welches Ergebnis wird erwartet?";
      objective.rows = 5;
      if (roleId && isQualityRole(roleId))
        objective.value =
          "Prüfe den gebundenen Zustand der Arbeitsumgebung auf Zuverlässigkeit, klare Übergaben, sinnvolle Reviews und wahrheitsgemäßes Monitoring. Benenne beobachtete Probleme mit Belegen und priorisierte Verbesserungen.";
      if (roleId === "set-reviewer")
        objective.value =
          "Prüfe den gebundenen Setbrief und den gesamten Kandidatenpool auf eine tragende gemeinsame Spielidee, Überschneidungen, wirksame Gegenmittel, eigenständige Seiten und vertretbare Gesamtkomplexität. Benenne konkrete Widersprüche, zu streichende oder zu vereinfachende Karten und die nötigen Gegenproben. Einzelreviews sind Eingaben, keine automatische Setabnahme.";
      if (template === "localization")
        objective.value =
          "Prüfe und formuliere die Kartentexte dieses neuen Setkandidaten von Anfang an auf Deutsch und Englisch. Liefere localizations mit vollständigem de und en: title, subtitle (oder null) und rulesText. Beide Fassungen müssen dieselben präzisen Kosten, Ziele, Timingpunkte und Wirkungen ausdrücken. Berücksichtige Setbrief, Kartentyp und Namensregeln; eine bloße wörtliche Übersetzung genügt nicht. Kennzeichne offene Regelfragen. Keine Übernahme in Engine oder Quellkarte und keine Übersetzung bestehender alter Sets.";
      const dependencies = input(
        "text",
        "Optional: Auftrags-IDs mit Komma trennen",
        "",
      );
      const roleDescription = el("p", "text-small text-muted");
      function updateRole() {
        const item = role(roleSelect.value);
        roleDescription.textContent = item
          ? `${item.description}${item.executable ? "" : " Diese Rolle ist derzeit nicht ausführbar."}`
          : "Diese Rolle ist im aktuellen Stand nicht vorhanden.";
      }
      roleSelect.addEventListener("change", updateRole);
      updateRole();
      formDialog(
        "Auftrag erstellen",
        "Jeder Auftrag bindet die aktuelle Karte, Rolle und Eingabefassung. Erforderliche Vorgänger müssen angenommen sein. Die unabhängige Abnahme wird automatisch eingeplant.",
        el(
          "div",
          "",
          el(
            "div",
            "form-grid",
            field("Fachrolle", roleSelect),
            field("Kartenbezug", cardSelect),
          ),
          roleDescription,
          field("Konkreter Auftrag", objective),
          field(
            "Abhängigkeiten",
            dependencies,
            "Nur IDs vorhandener Aufträge dieses Laufs. Ohne Abhängigkeiten urteilt die Rolle unabhängig.",
          ),
        ),
        "Auftrag einplanen",
        async () => {
          await command("enqueue", {
            roleId: roleSelect.value,
            cardId: cardSelect.value || null,
            objective: objective.value.trim(),
            dependsOn: dependencies.value
              .split(",")
              .map((value) => value.trim())
              .filter(Boolean),
          });
          notice("Auftrag mit der aktuellen Eingabefassung eingeplant.");
        },
      );
    }

    function showCommentDialog(
      cardId,
      title = "Kommentar zum Arbeitsstand",
      description = cardLabel(cardId),
    ) {
      const text = el("textarea");
      text.required = true;
      text.maxLength = 12000;
      text.rows = 5;
      formDialog(
        title,
        description,
        field(
          "Kommentar zum Entwurfsstand",
          text,
          "Der Kommentar wird mit dem aktuellen Bezug gespeichert. Laufende Aufträge ändern sich dadurch nicht; verbindliche Vorgaben bitte im Chat einbringen.",
        ),
        "Kommentar speichern",
        async () => {
          await command("comment", { cardId, text: text.value.trim() });
          notice("Kommentar gespeichert.");
        },
      );
    }

    function showCancelDialog() {
      formDialog(
        "Studiolauf abbrechen",
        "Aktive Aufträge werden abgebrochen. Unvollständige Arbeit bleibt als solche sichtbar; bereits gespeicherte Ergebnisse werden erhalten.",
        el(
          "p",
          "text-small text-muted",
          "Zum geordneten Auslaufen neuer Aufgaben kannst du stattdessen den Lauf pausieren.",
        ),
        "Lauf abbrechen",
        async () => {
          await command("cancel", {});
          notice("Abbruch des Studiolaufs angefordert.");
        },
      );
    }

    function showTaskDetail(taskId) {
      const task = studioState.snapshot.tasks.find(
        (item) => item.id === taskId,
      );
      if (!task) {
        setError(
          `Der Auftrag ${taskId} ist im aktuellen Arbeitsstand nicht vorhanden.`,
        );
        return;
      }
      const node = dialog(roleLabel(task.roleId), true);
      const body = el(
        "div",
        "dialog-body",
        el(
          "div",
          "badges",
          statusBadge(task.status),
          task.attempt > 1 ? badge(`Versuch ${task.attempt}`) : null,
        ),
        el("h3", "section-gap", taskScopeLabel(task)),
        taskTargetIds(task).length > 3
          ? el(
              "details",
              "result-section",
              el("summary", "", "Karten im Auftrag"),
              el(
                "ul",
                "",
                taskTargetIds(task).map((id) =>
                  el("li", "", taskCardLabel(id)),
                ),
              ),
            )
          : null,
        el("p", "result-summary", taskSummary(task)),
        definitions([["Letzte Aktivität", date(task.lastActivityAt)]]),
        el(
          "details",
          "result-section",
          el("summary", "", "Zeitpunkte"),
          definitions([
            ["Eingeplant", date(task.createdAt)],
            ["Gestartet", date(task.startedAt)],
            ["Letzte Änderung", date(task.updatedAt)],
          ]),
        ),
      );
      if (task.execution) {
        const observed = task.execution.observed;
        body.append(
          el(
            "section",
            "result-section",
            el("h3", "", "Modell"),
            definitions([
              [
                "Für diesen Auftrag gebunden",
                `${task.execution.requested.model} · ${task.execution.requested.reasoningEffort}`,
              ],
              [
                "Tatsächlich beobachtet",
                observed
                  ? `${observed.model} · ${observed.reasoningEffort}`
                  : "Noch kein Ausführungsnachweis vorhanden",
              ],
            ]),
          ),
        );
      }
      if (task.dependsOn.length)
        body.append(
          el(
            "details",
            "result-section",
            el("summary", "", `Vorarbeiten · ${task.dependsOn.length}`),
            el(
              "div",
              "button-row section-gap",
              task.dependsOn.map((id) => taskReferenceButton(id, node)),
            ),
          ),
        );
      if (Array.isArray(task.reviewOf) && task.reviewOf.length) {
        body.append(
          el(
            "div",
            "result-section",
            el("h3", "", "Unabhängige Abnahme dieser Ergebnisse"),
            el(
              "p",
              "",
              "Dieser Auftrag beurteilt bereits vorgelegte Arbeit anderer Rollen anhand der gebundenen Eingaben.",
            ),
            el(
              "div",
              "button-row section-gap",
              task.reviewOf.map((reviewedId) =>
                taskReferenceButton(reviewedId, node),
              ),
            ),
          ),
        );
      }
      if (task.acceptance) {
        const acceptance = task.acceptance;
        body.append(
          el(
            "section",
            "acceptance-card result-section",
            el(
              "div",
              "badges",
              badge("Unabhängige Abnahme", "blue"),
              badge(
                acceptance.decision === "accept"
                  ? "Angenommen"
                  : acceptance.decision === "blocked"
                    ? "Prüfgrundlage unzureichend"
                    : "Zur Überarbeitung zurückgegeben",
                acceptance.decision === "accept" ? "green" : "amber",
              ),
            ),
            el("h3", "", "Herkunft der Abnahmeentscheidung"),
            definitions([
              ["Abnehmende Rolle", roleLabel(acceptance.reviewerRoleId)],
            ]),
            el(
              "span",
              "finding-label",
              acceptance.decision === "accept"
                ? "Begründung der Annahme"
                : acceptance.decision === "blocked"
                  ? "Bereitstellung der Prüfgrundlage korrigieren; kein Autorenversuch"
                  : "Konkrete Rückgabe an den ursprünglichen Autor",
            ),
            el("p", "acceptance-reason", acceptance.reason),
            el(
              "div",
              "section-gap",
              taskReferenceButton(acceptance.reviewerTaskId, node),
            ),
          ),
        );
      } else if (["accepted", "changes_requested"].includes(task.status)) {
        const manualEvent = recentEvents(
          studioState.snapshot.events.filter(
            (event) => event.type === "task.review" && event.taskId === task.id,
          ),
          1,
        )[0];
        if (manualEvent) {
          body.append(
            el(
              "section",
              "acceptance-card result-section",
              el(
                "div",
                "badges",
                badge("Manueller Nutzereingriff", "amber"),
                statusBadge(task.status),
              ),
              el("h3", "", "Manuelle Entscheidung"),
              el("p", "acceptance-reason", manualEvent.message),
              el("p", "task-subtitle", date(manualEvent.at)),
            ),
          );
        } else if (task.status === "accepted") {
          body.append(
            el(
              "p",
              "info-line",
              "Annahme ohne unabhängigen Abnahmenachweis: Für diesen Ergebnisstand ist kein Abnahmeauftrag eines anderen Agenten hinterlegt.",
            ),
          );
        }
      }
      if (task.error)
        body.append(
          el("p", "form-error", `${task.error.code}: ${task.error.message}`),
        );
      if (task.reviewFeedback)
        body.append(
          el(
            "div",
            "result-section",
            el("h3", "", "Rückmeldung an die Autorrolle"),
            el("p", "", task.reviewFeedback),
          ),
        );
      if (
        (!task.reviewOf || task.reviewOf.length === 0) &&
        task.status === "changes_requested" &&
        task.attempt >= 3
      ) {
        body.append(
          el(
            "p",
            "form-error",
            "Die Grenze von drei automatischen Autorenversuchen ist erreicht. Die konkrete Rückgabe bleibt offen und benötigt eine bewusste Entscheidung.",
          ),
        );
      }
      if (task.usage)
        body.append(
          el(
            "div",
            "result-section",
            el("h3", "", "Erfasster Verbrauch"),
            el(
              "p",
              "",
              `${num(task.usage.input)} Eingabetokens · ${num(task.usage.cached)} davon im Cache · ${num(task.usage.output)} Ausgabetokens`,
            ),
            el(
              "p",
              "info-line",
              task.usageEvidence?.source === "session_counters"
                ? "Vorläufig aus Sitzungszählern belegt; eine abschließende SDK-Verbrauchsmeldung fehlt."
                : "Abschließende Verbrauchsmeldung des SDK-Aufrufs.",
            ),
          ),
        );
      if (task.usageDiagnostic)
        body.append(
          el(
            "p",
            "form-error",
            `Verbrauchsdiagnose ${task.usageDiagnostic.code}: ${task.usageDiagnostic.message}`,
          ),
        );
      if (task.status === "failed" && !task.usage && task.startedAt)
        body.append(
          el(
            "p",
            "form-error",
            "Für diesen fehlgeschlagenen Versuch liegt kein vollständiger Verbrauchsnachweis vor.",
          ),
        );
      if (task.result) {
        const result = task.result;
        const text = reviewText(task);
        body.append(
          el(
            "div",
            "result-section",
            el(
              "div",
              "badges",
              statusBadge(result.verdict, verdictNames),
              badge("Theoretische Agentenbeurteilung"),
            ),
            el("p", "result-summary", text(result.summary)),
          ),
        );
        if (result.findings.length)
          body.append(
            el(
              "div",
              "result-section",
              el("h3", "", "Befunde und Belege"),
              el(
                "div",
                "findings",
                result.findings.map((finding) =>
                  findingNode(finding, undefined, text),
                ),
              ),
            ),
          );
        if (result.proposal)
          body.append(
            el(
              "details",
              "result-section",
              el("summary", "", "Vollständiger Vorschlag"),
              el(
                "div",
                "result-proposal",
                el("h4", "", result.proposal.title),
                el("pre", "source-text", result.proposal.body),
                el("p", "", result.proposal.rationale),
              ),
            ),
          );
        if (result.localizations) {
          body.append(
            el(
              "section",
              "result-section",
              el("h3", "", "Zweisprachiger Textvorschlag"),
              el(
                "div",
                "badges",
                badge(
                  task.status === "accepted"
                    ? "Review angenommen · Textvorschlag"
                    : "Vorgeschlagen",
                  task.status === "accepted" ? "green" : "amber",
                ),
                badge("Entwurf · keine Spielabnahme"),
              ),
              el(
                "div",
                "locale-grid section-gap",
                [
                  ["de", "Deutsch (DE)"],
                  ["en", "English (EN)"],
                ].map(([locale, label]) =>
                  el(
                    "section",
                    "locale-proposal",
                    el("h4", "locale-label", label),
                    result.localizations[locale]
                      ? localeTextNode(result.localizations[locale])
                      : el(
                          "p",
                          "locale-missing",
                          "Diese Sprachfassung fehlt im Ergebnis.",
                        ),
                  ),
                ),
              ),
            ),
          );
        }
        if (
          Array.isArray(result.reviewDecisions) &&
          result.reviewDecisions.length
        ) {
          body.append(
            el(
              "section",
              "result-section",
              el("h3", "", "Entscheidungen zu vorgelegten Ergebnissen"),
              el(
                "p",
                "text-small text-muted",
                "Jede Entscheidung gilt für den benannten Auftrag und seine konkrete Eingabebindung.",
              ),
              el(
                "div",
                "findings section-gap",
                result.reviewDecisions.map((decision) => {
                  const reviewed = studioState.snapshot.tasks.find(
                    (item) => item.id === decision.taskId,
                  );
                  return el(
                    "article",
                    "finding",
                    badge(
                      decision.decision === "accept"
                        ? "Annahme"
                        : decision.decision === "blocked"
                          ? "Prüfgrundlage unzureichend"
                          : "Rückgabe zur Überarbeitung",
                      decision.decision === "accept" ? "green" : "amber",
                    ),
                    el(
                      "h3",
                      "",
                      reviewed
                        ? `${roleLabel(reviewed.roleId)} · ${taskScopeLabel(reviewed)}`
                        : "Zugehöriger Auftrag nicht im aktuellen Stand",
                    ),
                    el("p", "", decision.reason),
                    el(
                      "div",
                      "section-gap",
                      taskReferenceButton(decision.taskId, node),
                    ),
                  );
                }),
              ),
            ),
          );
        }
        body.append(
          el(
            "div",
            "result-section",
            el("h3", "", "Nächster konkreter Schritt"),
            el("p", "", text(result.nextStep)),
          ),
        );
        if (task.status === "submitted")
          body.append(
            el(
              "p",
              "info-line",
              "Das Ergebnis liegt zur unabhängigen Abnahme vor. Konkrete Rückgaben gehen an den ursprünglichen Autor; Kartenregeln und Spielabnahme benötigen weiterhin ihre eigenen Nachweise.",
            ),
          );
      } else
        body.append(
          el(
            "p",
            "info-line",
            task.status === "running"
              ? "Der Agent bearbeitet den Auftrag. Ein vollständiges Ergebnis liegt noch nicht vor."
              : "Für diesen Auftrag ist noch kein vollständiges Agentenergebnis gespeichert.",
          ),
        );
      body.append(
        el(
          "p",
          "info-line",
          `Detailstand beim Öffnen: ${date(studioState.snapshot.serverTime)}. Mit „Aktualisieren“ kannst du neue Aktivitäten und Ergebnisse laden.`,
        ),
      );
      const actions = el(
        "div",
        "dialog-actions",
        button("Schließen", () => node.close(), "button button-subtle"),
        button(
          "Aktualisieren",
          async () => {
            await refresh();
            node.close();
            showTaskDetail(taskId);
          },
          "button button-subtle",
        ),
      );
      if (
        task.status === "failed" &&
        task.attempt === 1 &&
        task.sessionId &&
        task.startedAt &&
        !task.usage
      )
        actions.append(
          button(
            "Verbrauch abgleichen",
            async () => {
              try {
                await command("reconcile_usage", { taskId });
                node.close();
                showTaskDetail(taskId);
              } catch (error) {
                showDialogError(body, error.message);
              }
            },
            "button button-subtle",
            !canWrite(),
          ),
        );
      if (["failed", "stale", "changes_requested"].includes(task.status))
        actions.append(
          button(
            task.status === "changes_requested"
              ? "Überarbeitung einplanen"
              : "Erneut einplanen",
            async () => {
              try {
                await command("retry", {
                  taskId,
                  expectedInputHash: task.inputHash,
                  expectedAttempt: task.attempt,
                });
                node.close();
                notice(
                  "Auftrag erneut eingeplant. Die aktuelle Eingabefassung und die Reviewrückmeldung werden neu gebunden.",
                );
              } catch (error) {
                showDialogError(body, error.message);
              }
            },
            "button button-primary",
            !canWrite(),
          ),
        );
      if (
        task.result &&
        !task.workflow &&
        ["submitted", "accepted", "changes_requested"].includes(task.status)
      ) {
        actions.append(
          button(
            "Manuell zurückgeben",
            () => {
              node.close();
              showReviewDialog(taskId, "changes_requested");
            },
            "button button-subtle",
            !canWrite(),
          ),
          button(
            task.status === "accepted"
              ? "Manuell erneut annehmen"
              : "Manuell annehmen",
            () => {
              node.close();
              showReviewDialog(taskId, "accept");
            },
            "button button-primary",
            !canWrite(),
          ),
        );
      }
      node.append(body, actions);
      node.showModal();
    }

    function taskReferenceButton(taskId, currentDialog) {
      const referenced = studioState.snapshot.tasks.find(
        (item) => item.id === taskId,
      );
      return button(
        referenced
          ? `${roleLabel(referenced.roleId)} · ${taskScopeLabel(referenced)}`
          : "Zugehöriger Auftrag nicht im aktuellen Stand",
        () => {
          currentDialog.close();
          showTaskDetail(taskId);
        },
        "button button-small button-subtle",
        !referenced,
      );
    }

    function localeTextNode(text) {
      return el(
        "div",
        "locale-text",
        el("h3", "locale-title", text.title),
        text.subtitle === null
          ? null
          : el("p", "locale-subtitle", text.subtitle),
        el("pre", "source-text locale-rules", text.rulesText),
      );
    }

    function showDialogError(body, message) {
      let error = body.querySelector("[data-command-error]");
      if (!error) {
        error = el("p", "form-error");
        error.dataset.commandError = "true";
        error.setAttribute("role", "alert");
        body.append(error);
      }
      error.textContent = message;
      error.scrollIntoView({ block: "nearest" });
    }

    function showReviewDialog(taskId, decision) {
      const task = studioState.snapshot.tasks.find(
        (item) => item.id === taskId,
      );
      if (!task) {
        setError("Der Auftrag ist im aktuellen Stand nicht vorhanden.");
        return;
      }
      if (task.workflow) {
        notice(
          "Projektfassungen und Prüfleistungen benötigen eine unabhängige Agentenentscheidung.",
        );
        return;
      }
      const comment = el("textarea");
      comment.required = true;
      comment.maxLength = 12000;
      comment.rows = 4;
      const accepting = decision === "accept";
      formDialog(
        accepting
          ? "Ergebnis manuell annehmen"
          : "Ergebnis manuell zurückgeben",
        `${roleLabel(task.roleId)} · ${taskScopeLabel(task)}`,
        el(
          "div",
          "",
          field(
            accepting
              ? "Begründung der manuellen Annahme"
              : "Konkrete Kritik für die Autorüberarbeitung",
            comment,
          ),
          el(
            "p",
            "info-line",
            "Dies ist ein ausdrücklicher Nutzereingriff. Die Entscheidung wird mit deinem Kommentar am gebundenen Auftrag protokolliert. Technische Spielbarkeit und Kartenpoolfreigabe bleiben eigene Schritte.",
          ),
        ),
        accepting ? "Manuell annehmen" : "Manuell zurückgeben",
        async () => {
          await command("review", {
            taskId,
            decision,
            comment: comment.value.trim(),
          });
          notice(
            accepting
              ? "Ergebnis manuell als Arbeitsgrundlage angenommen."
              : "Ergebnis manuell mit konkreter Kritik zurückgegeben.",
          );
        },
      );
    }
    return {
      showCancelDialog,
      showTaskDetail,
      showRunDialog,
      showCommentDialog,
      showTaskDialog,
    };
  },
};
