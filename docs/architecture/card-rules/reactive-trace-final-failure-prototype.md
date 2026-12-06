# Reaktionen vor Tracezahlungen

Stand: 06.12.2026. Phantomsender / Phantom Transmitter, Definition 644, ist
eine normale aktive Karte des zusätzlichen Sets `maintenance-window`.
Die folgende mechanische und KI-Geltung ist vom normalen Setzugang unabhängig.

Die unveränderte Designquelle ist `card:mw-r16`, ArtifactRevision
`5fbe1dfa-9214-4acd-b813-a91a5312b6c2`, Hash
`392f1e43a6a7ebef5930f91267310f6365bf185424a35c86fe46e7646a553dfd`.
Die Spec erhält beide vollständigen Regeltexte, Installationskosten 3,
Einzigartigkeit und Rare-Printing. Alte R16-Texte sind keine Regelquelle für
diesen Prototyp.

Der bestehende Trace-Initializer erzeugt zuerst den wirklichen Trace. Besitzt
der Runner eine legal bezahlbare aktivierte Fähigkeit am Timing
`trace_start_window`, öffnet die Engine anschließend `start_reaction`, bevor
eine der beiden Seiten ein Gebot gewählt oder bezahlt hat. Eine echte
Runner-Choice bietet alle aktuellen Quellen und freiwilliges Passen an.
Ohne solche Quelle bleiben Tracebeginn und Zahlungsfolge unverändert.
Der gemeinsame Ablauf in `trace-orchestration-core.ts` und
`trace-start-reaction.ts` erfasst über `trace-start-boost.ts` zuerst einmalig
die Korpquellen für zusätzliche Basisstärke. Nach deren Nutzung oder Verzicht
öffnet `openRunnerTraceStartReaction` die Runnerreaktionen. Weitere bezahlte
Linkbeiträge öffnen ausschließlich diesen Runnerteil erneut; sie erfassen keine
Korpquellen ein zweites Mal. Das gilt für native ICE- und Operations-Traces.
Unterbrechende Überlastungseinnahmen behalten die gebundene Choice beim
bestehenden Wartungsowner; PlayerView zeigt erst nach ihrer Fortsetzung eine
aktuelle Reaktionsquote. Die kombinierten Szenarien unter
`tests/maintenance-window/ventriloquist/` prüfen Korp-Nutzung und -Verzicht
vor mehreren Runnerbeiträgen in beiden Aufrufpfaden samt Replay;
`direction-finding-hub/engine.test.ts` prüft die unterbrochene Fortsetzung.
`finish_trace_unsuccessfully` bleibt auf einen laufenden Run begrenzt;
`increase_trace_link` ist auch bei Traces außerhalb von Runs zulässig.

Die Aktivierung von `finish_trace_unsuccessfully` ist auf genau einen Selbsttrash
und einen öffentlichen Effekt begrenzt. Der Rules-Owner prüft aktuelle Seite, Choice, StateVersion, Run, Trace,
installierte Quelle und Kosten erneut. Nach dem tatsächlichen Trash wird derselbe
Trace mit `successful: false` durch den vorhandenen Resultat-/Folgenowner
abgeschlossen. Der Quelltrash ist Kosten; die abgeschlossene Wirkung verlangt
keine weiterhin installierte Quelle. Es werden keine Gebote oder Zahlungen
erfunden. Die Rückgabe tatsächlich vorhandener, ungenutzter Tracefenster-Credits
bleibt beim bisherigen Owner. Der öffentliche Vor-Zahlungs-Marker unterscheidet
diesen Abschluss von einer bezahlten Traceentscheidung; ungezahlte Gebote und
noch nicht gewählte Linkwerte werden dabei weder berechnet noch veröffentlicht.

Der Effekt besitzt die ausdrücklich gedruckte Priorität über
`trace_attempts_auto_success_add_tag`. Dadurch treten dessen automatische
Erfolgswirkung und Zusatz-Tag für genau diesen Trace nicht ein. Der normale
Crash-Space-Vertrag und andere Fähigkeiten behalten ihre Fenster und Kosten;
insbesondere wird die spätere erfolgreiche-Trace-Cancellation dadurch nicht
unter Crash Space erlaubt. Allgemeine neue Selbsttrashverbote oder Ausnahmen
werden nicht erfunden. Unbekannte zusätzliche Ability-, Kosten- oder Effektfelder
passen nicht zu diesem Prototypvertrag.

Unabhängige Routinen, Traceversuchsfolgen und vorhandene Misserfolgsfolgen bleiben
beim bisherigen Owner. Beispielsweise verhindert der Effekt Cerberus' Counter-
Trace, nicht den getrennten vorherigen Net-Schaden oder die spätere End-the-Run-
Routine. Eine spätere Trace erhält keinen Schutzmarker. Passen erhält die
Hardware und eröffnet das reguläre aktuelle Korp-Zahlungsangebot mit neuer
Choicebindung. Alle drei bestehenden Traceprofile bleiben führend.

`increase_trace_link` verlangt genau einmal `enter_maintenance` als Kosten und
einen öffentlichen positiven ganzzahligen Linkbetrag. Die tatsächliche
Überlastung schaltet die Quelle ab. Der bereits bezahlte Linkbeitrag bleibt
am aktuellen Trace gespeichert: Er verlangt keine weiterhin aktive Quelle,
addiert sich zu Basis-Link, Run-Link und Beiträgen weiterer Kopien und wird
auch durch eine spätere Basis-Link-Wahl nicht überschrieben. Nach jeder
Aktivierung bietet eine neue Choice die noch aktiven Quellen an; ohne weitere
Quelle folgen sofort die regulären Gebote. Eine überlastete Quelle ist nicht
erneut nutzbar. Es entstehen keine zusätzlichen Aktions- oder Creditkosten.
Traceabschluss entfernt die Beiträge mit dem Trace; Wartung, Run- und
Zugwechsel übertragen sie nicht auf spätere Traces. Hohe Korpgebote und
automatischer Traceerfolg bleiben wirksam. Die normale Wartung führt der
[Wartungsvertrag](maintenance-state.md).

Die Runner-private `startReactionQuote` (`trace-start-reaction-v1`) bindet
Run beziehungsweise `null`, Trace, dessen sichtbare Quelle und Routine,
Action, Choice, Version und sämtliche angebotenen Quellen. Die geschlossene
Optionsunion unterscheidet Selbsttrash für `final_failure` und Überlastung
für `link_bonus`; `paidLinkBonus` nennt bereits bezahlte Beiträge. Die Quote
nennt ausschließlich feste aktuelle Erfolgsfolgen; andere Effekte tragen
`not_evaluated`. Die KI-DTO und der Consumer validieren denselben geschlossenen
Vertrag samt kompletter Options-/Kostenbindung. Die Quote gewährt keine eigene
Aktionsautorität und wird nicht an einen Korp-Actor projiziert.

Der vorhandene residente Run-Executor entscheidet. Die erste bewusst begrenzte
Policy nutzt die Quelle gegen mindestens zwei automatisch erfolgreiche feste
Tags auf einem ungetaggten Runner, sofern keine kostenlose installierte
Vermeidung ohne Quellverlust vorliegt. Das ist die Bewertung einer bekannten
aktuellen Bruttogefahr. Sie behauptet weder einen unvermeidbaren späteren
Schaden noch die vollständige Bewertung jeder alternativen Prävention.
Unsichere Gebote und andere Erfolgsfolgen bleiben strategisch offen; die Quelle
wird dann erhalten. Für Linkboni verwendet derselbe Trace-Owner die sichtbare
bezahlbare Linkkapazität und das maximale sichtbare Korpgebot des aktuellen
Traceprofils. Er überlastet gegen feste Tags oder Net-Schaden nur dann,
wenn die angebotenen Beiträge eine bislang unzureichende Verteidigung
sicher ausreichend machen. Automatischer Erfolg, unbekannte Folgen,
bereits ausreichender Link und kostenlose Tagvermeidung erhalten die Quelle.
Mehrere nötige Beiträge werden an den jeweils neuen Engine-Choices neu gebunden.
Außerhalb von Runs gehört die verpflichtende Choice dem bestehenden Ursprung
`rules` / `rules.window_resolution` und verwendet denselben Trace-Owner.
Ein Payloadresolver vervollständigt nur die gebundene Option desselben
Executors. Fehlender oder fremder Ursprung bleibt fail-closed.

Die Tests unter `tests/maintenance-window/reactive-trace/` und
`tests/maintenance-window/ventriloquist/` prüfen native Tracefenster,
bezahlte Beiträge, Grenzfälle, KI-Entscheidungen und Replay. Die Webregression
`apps/web/app/ventriloquist-presentation.test.tsx` prüft tatsächliche
öffentliche Ereignisse, sichtbare Chronikeinträge für beide Seiten sowie
native und nummerierte Auswahlmenüs in DE/EN/FR. Auswahlbeginn, Überlastung
mit Quelle, Traceziel und Linkbetrag, Passen, Traceergebnis und Wartung
bleiben ausdrücklich sichtbar. Die Tests verwenden die normale generierte Discovery, Capability-Identitäten, Supportdaten und
Compiler-Hints ohne Testadapter. Native Nachweise und Replay ersetzen keine
vollständigen Partien; proaktive KI-Installation und allgemeine Trace-Strategie
bleiben in diesem Schnitt offen.

Der vollständige strikte Testgraph wird mit
`corepack pnpm exec tsc -p tests/maintenance-window/tsconfig.json --noEmit`
geprüft. Der fokussierte Native-Lauf ist
`corepack pnpm exec vitest run tests/maintenance-window/reactive-trace --maxWorkers=1`.
Die Cerberus-Kontrolle vergleicht erfolgreiche Trace und frühes Scheitern am
tatsächlichen Zähler der Runner-Identitätskarte, einschließlich vorhandener
Zähler, getrenntem Schaden, ETR und Replay. Die native dringliche Remote
beginnt mit zwei echten, durch die normale Fixture-Autorität gewerteten
Agendakarten für zusammen fünf Punkte. Dieser kontrollierte Anfang ist kein
nachträglich behaupteter Scoring-Spielverlauf; Root, Executor und die folgende
Run-/Trace-Fortsetzung entstehen weiterhin durch den normalen Entscheider.
