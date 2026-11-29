# Frühes endgültiges Trace-Scheitern: isolierter Prototyp

Stand: 29.11.2026. Geltung ausschließlich für den experimentellen Native-Prototyp
Phantomsender / Phantom Transmitter, Definition 644. Die Karte liegt außerhalb
der normalen Discovery. Daraus entsteht keine normale Pool-, Support-, Set- oder
Balancefreigabe.

Die unveränderte Designquelle ist `card:mw-r16`, ArtifactRevision
`5fbe1dfa-9214-4acd-b813-a91a5312b6c2`, Hash
`392f1e43a6a7ebef5930f91267310f6365bf185424a35c86fe46e7646a553dfd`.
Die Spec erhält beide vollständigen Regeltexte, Installationskosten 3,
Einzigartigkeit und Rare-Printing. Alte R16-Texte sind keine Regelquelle für
diesen Prototyp.

Der bestehende Trace-Initializer erzeugt zuerst den wirklichen Trace. Besitzt
der Runner während seines Runs eine legal bezahlbare aktivierte Fähigkeit mit
dem geschlossenen Vertrag `trace_start_window` / `finish_trace_unsuccessfully`,
öffnet die Engine anschließend `start_reaction`, bevor eine der beiden Seiten
ein Gebot gewählt oder bezahlt hat. Eine echte Runner-Choice bietet die aktuelle
Selbsttrashquelle und freiwilliges Passen an. Ohne solche Quelle bleiben
Tracebeginn und Zahlungsfolge unverändert. Außerhalb eines Runs gibt es dieses
Fenster nicht.

Die Aktivierung ist auf genau einen Selbsttrash und einen öffentlichen Effekt
begrenzt. Der Rules-Owner prüft aktuelle Seite, Choice, StateVersion, Run, Trace,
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

Die Runner-private `startFailureQuote` bindet Run, Trace, dessen sichtbare Quelle
und Routine, Action, Choice, Version und sämtliche angebotenen Selbsttrashquellen.
Sie nennt ausschließlich feste aktuelle Erfolgsfolgen; andere Effekte tragen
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
wird dann erhalten. Ein Payloadresolver vervollständigt nur die gebundene
Option desselben Executors. Fehlender oder fremder Ursprung bleibt fail-closed.

Die vier Testhooks in `tests/prototypes/reactive-trace/adapter.ts` erlauben nur
dem isolierten Nativekatalog die Capability-Identität, aktive Testregistry,
lokale Supportmenge und vom echten Compiler erzeugte Hint-Artefaktfassung.
LegalActions, Enginequotes, Kosten, Plans und Outcomes werden nicht ersetzt.
Normale generierte Discovery-, Capability-, Hint- und Supportdateien enthalten
644 nicht. Native Nachweise und Replay ersetzen keine vollständigen Partien;
proaktive KI-Installation und allgemeine Trace-Strategie sind hier nicht
freigegeben.

Der vollständige enge Prototypgraph einschließlich Fixtures, Adapter und aller
Tests wird mit `corepack pnpm exec tsc -p tests/prototypes/reactive-trace/tsconfig.json --noEmit`
unter den unveränderten strikten Root-Compilerregeln geprüft. Der fokussierte
Native-Lauf ist `corepack pnpm exec vitest run tests/prototypes/reactive-trace --maxWorkers=1`.
Die Cerberus-Kontrolle vergleicht erfolgreiche Trace und frühes Scheitern am
tatsächlichen Zähler der Runner-Identitätskarte, einschließlich vorhandener
Zähler, getrenntem Schaden, ETR und Replay. Die native dringliche Remote
beginnt mit zwei echten, durch die normale Fixture-Autorität gewerteten
Agendakarten für zusammen fünf Punkte. Dieser kontrollierte Anfang ist kein
nachträglich behaupteter Scoring-Spielverlauf; Root, Executor und die folgende
Run-/Trace-Fortsetzung entstehen weiterhin durch den normalen Entscheider.
