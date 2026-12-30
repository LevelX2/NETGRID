# Lokales NETGRID-Designstudio

Stand: 2026-12-12

## Start und Isolation

Voraussetzung sind Node 24 und eine funktionierende Codex-Anmeldung. Die
eigenständige Werkzeugabhängigkeit ist auf SDK und CLI 0.164.0 gebunden.
Die dauerhafte Ablage liegt im primären NETGRID-Verzeichnis:

```text
NETGRID/studio/
  app/                 versionierte Studioquellen
  runtime/active/      installierte Programmfassung einschließlich SDK und Rollen
  runtime/process.json Prozessbindung des gestarteten Controllers
  data/studio.sqlite   Aufträge, Entwürfe, Freigaben, Ergebnisse und Verlauf
  data/jobs/<id>/      dauerhafte Produktionsdateien und benötigte Nachweise
  data/card-previews/  veröffentlichte Kartenproben
  data/card-previews/manual/ erhaltene manuelle Bildproben
  data/sdk-input-sources/ gebundene Worker-Eingaben
  logs/                Controllerlogs
  cache/               entbehrliche lokale Ausgaben
```

`app/` wird versioniert. Die vier Betriebsverzeichnisse `runtime/`, `data/`,
`logs/` und `cache/` sind ignoriert. Daten und installierter Server hängen
nicht von der Lebensdauer eines Entwicklungs-Worktrees ab. Ein Update ersetzt
nur die installierte Programmfassung. Vor der Bereitstellung den eigenen
Controller kontrolliert anhalten; das Bereitstellungsskript beendet keine
fremden Prozesse. Aus dem primären NETGRID-Verzeichnis:

```powershell
./scripts/deploy-set-design-studio.ps1
```

Der Studio-Starter startet den separaten Controller. Einmalig vom primären
Checkout einen gemeinsamen Worktree anlegen, dort Workspace-Abhängigkeiten
installieren und gebundene private Bildquellen bei Bedarf lokal bereitstellen.

```powershell
$production = 'C:/Users/Lui/.codex/worktrees/studio-production/NETGRID'
./scripts/new-netgrid-worktree.ps1 -Name studio-production -Profile Full
./scripts/start-set-design-studio.ps1 -SourceRepository $production -WorkspaceRoot (Join-Path $HOME '.codex/worktrees') -Background -OpenBrowser
```

Der lokale Starter und der Desktop-Einstieg verwenden denselben Produktionsworktree.
Als WorkspaceRoot gilt auf diesem Rechner der Codex-Stamm unter dem Benutzerprofil.
Beim Umzug den Controller im Leerlauf anhalten, die SQLite-Sicherung prüfen und
absolute pnpm-Verknüpfungen nach dem Git-Umzug neu binden. Der gemeinsame
Worktree bleibt auf seinem bisherigen Branch und Commit. Ein expliziter
anderer Pfad muss ebenfalls ein registrierter Worktree auf einem
`codex/`-Branch sein. Fachquellen und Produktionsdateien kommen aus diesem Arbeitsstand.
Der aktuelle Spielstand kommt aus dem lokalen Git-Branch `main`. Die installierte Programmfassung unter
`studio/runtime/active/` enthält Controller, SDK, Rollen und ausführbare Skills.

### Aktuelle Karten prüfen

Unter **Karten** das Set wählen. Die Suche erfasst Namen, Nummern, Typen und
Regeltexte. **Dieses Set prüfen** übernimmt die Auswahl für einen reinen
Prüfauftrag. Für eine Prüfung vor der Integration **Entwicklung** wählen.
Dieser Stand enthält die zusätzlichen Produktionscommits und offenen
Entwürfe. **Historie** verwendet einen gespeicherten Prüfstand. Erst der
Start beauftragt die drei Perspektiven und die Zusammenführung.

**Prüfungen** zählt die offenen Empfehlungen der Koordination über alle
abgeschlossenen Setprüfungen. Auch frühere Prüfungen bleiben mit Datum und
Prüfstand sichtbar. Die Einzelberichte stehen im jeweiligen Lauf. Zum
Entscheiden eine Empfehlung aufklappen und bei Bedarf die Belege lesen.
Eindeutige Kartennummern erscheinen zusammen mit dem Namen. Die aufgeklappte
Empfehlung zeigt die Werte und deutschen Regeltexte der betroffenen
Karten und Vergleichskarten direkt. Ein Klick auf den Namen öffnet die
deutsche Vollkarte des Prüfstands. Entwürfe ohne Druck zeigen den
Entwurfstext. Der englische Regeltext steht bei Bedarf im Dialog. Der aktuelle Stand für
eine Überarbeitung ist in der Kartenauswahl des Grunddesigns sichtbar.

- **Änderung ausarbeiten** öffnet einen editierbaren Überarbeitungsauftrag.
  Das Studio gleicht die Kartenverweise der geprüften Fassung mit dem
  aktuellen Set ab. Titel, bevorzugte Variante und zitierte Textersetzungen
  helfen bei der Vorauswahl. Auch Vergleichskarten können im Befund stehen.
  Die Auswahl prüfen, bei Bedarf korrigieren oder neue Karten ergänzen.
  Erst **Überarbeitung starten** legt den Auftrag an.
- Unter **Prüfungen → Grunddesign** führt **Änderung prüfen** zum fertigen
  Entwurf des verknüpften Auftrags. **Vorher** zeigt den Kartenstand bei
  Auftragsstart. Daneben stehen Arbeitswerte und vorgeschlagener Kartentext
  oder der als solcher gekennzeichnete Grundeffekt. Jede Fassung einzeln
  prüfen und **Zur Umsetzung freigeben** oder **Grunddesign überarbeiten**.
- Liegt bereits ein freigabefähiger Entwurf im selben Set vor, ist auch die
  direkte Freigabe aus der offenen Empfehlung möglich. Bei erkannten
  Zielkarten stehen nur deren Entwürfe zur Wahl.
- **Zurückstellen** und **Verwerfen** nehmen die Empfehlung aus der offenen
  Liste. Über den Statusfilter lässt sie sich wieder öffnen.

Der Titel nennt das Urteil. Aufgeklappt folgen Einschätzung, Begründung,
Vergleich und bei Balancefragen drei nummerierte Möglichkeiten mit ihren
Folgen. Die erste Variante ist vorausgewählt und steht mit Empfehlung,
Titel, Einschätzung und Karten in den Direktiven. Wer eine andere Variante
wählt, passt die Direktiven vor dem Start an. Bei redaktionell überarbeiteten Texten
zeigt **Ursprünglicher Befund** den Wortlaut der Prüfung. Die lokale Datei
`studio/data/review-edits.json` ordnet die Lesefassung der jeweiligen
Empfehlungskennung zu. Das Studio liest sie beim Start neben der Datenbank.
Sie ändert keine Entscheidungen, Prioritäten oder Berichte.

Eine bestätigte Übergabe bleibt mit dem Folgeauftrag verknüpft. Die Zähler
bei Grunddesign und Umsetzung zeigen weiterhin die jeweiligen Karten.

Für die Chatsteuerung verwendet `start_set_review` die kanonische `setId`
sowie optional `objective` und `mode` (`main` als Standard, `development`
oder die Kennung einer gespeicherten Fassung). Die Oberfläche übergibt die
angezeigte `edition` aus `GET /api/catalog?mode=main&set=maintenance-window`.
Bei `CARD_EDITION_CHANGED` die neue Auswahl prüfen. Bei
`CARD_EDITION_CONFLICT` die genannte Karte oder Fachquelle zwischen Produktion
und `main` abgleichen. Fehlt ein registriertes Dokument, muss es im gewählten
Git-Stand lesbar gemacht werden. Die Installation liefert keinen Ersatz.
Der Auftrag integriert keine Änderungen und startet keine Spiele.

Die gebundene Eingabe enthält unter `reviewStats.sets` die Verteilungen
je Set, Seite und Typ. Kostenanteile beziehen sich auf feste Preise,
einschließlich null. Unter `reviewIndex.byNumber` stehen die Positionen in
`setOverview`. `reviewIndex.comparisons` verweist auf Vergleichskarten.
Bei Widersprüchen zuerst `environment.sourceManifest` und die CardSpecs
des Prüfstands heranziehen. Die Koordination erhält alle drei Berichte.

Solange eine reine Setprüfung nur auf laufende Rollen wartet, erneuert
der Controller seine Besitzbindung ohne erneutes Einlesen der Auftragsliste.
Fortschrittsmeldungen bleiben sichtbar. Ein Ergebnis oder Steuerbefehl
weckt die Vergabe. Zeitgrenzen und geplante Wiederholungen bleiben aktiv.

Der Zugriff auf abgeschlossene Aufträge und ältere Kartenfassungen bleibt
unter **Details und Verlauf** sowie im jeweiligen Archiv erhalten.

### Produktion zentral steuern

Unter **Umsetzung** gelten die drei Aktionen für die Karten aller Sets.

- **Produktion pausieren** sperrt neue Ausarbeitungen, Codeaufträge,
  Illustrationen, Layouts und Wiederholungen dauerhaft bis zur Fortsetzung.
  Aktive Schritte dürfen ihre Ergebnisse speichern. Erst bei null aktiven
  Schritten ist die Produktion zum Stillstand gekommen. Neue Freigaben
  bleiben eingereiht. Grunddesign bleibt unabhängig verfügbar.
- **Produktionsstatus prüfen** lädt den aktuellen Stand. Die Anzeige trennt
  laufende Schritte, wartende und pausierte Karten,
  Wiederholungen und blockierte Karten. Während des Laufs
  ist das angeforderte Modell sichtbar. Das zuletzt bestätigte Modell je
  Code-Worker stammt aus dem Ausführungsnachweis eines abgeschlossenen
  Versuchs mit gespeicherter Workerzuordnung.
- **Produktion fortsetzen** hebt die Sperre auf und setzt alle regulär
  fortsetzbaren Karten fort, einschließlich einzeln pausierter Karten.
  Fehlgeschlagene oder veraltete Schritte bleiben zur Einzelprüfung stehen.
  Bei einem Modellwechsel vor dem Start die geladenen Rollen prüfen. Die
  nächste Vergabe wartender Schritte verwendet die aktuellen Rollenwerte.
  Angenommene Ergebnisse behalten ihren bisherigen Nachweis.

### Parallele Produktion

Vor dem ersten Start drei dauerhafte Arbeitskopien mit eigenen Abhängigkeiten
bereitstellen. Für den bestehenden Betrieb bezeichnet `$production` den
oben genannten bestehenden Produktionsworktree. Aus dem primären Checkout
nur fehlende Worker einrichten und vor der Wiederverwendung Zuordnung,
Git-Stand und Auftrag prüfen.

```powershell
foreach ($n in 1..3) {
  $dir = Join-Path $HOME ".codex/worktrees/studio-worker-$n/NETGRID"
  ./scripts/new-netgrid-worktree.ps1 -Name "studio-worker-$n" -Base codex/studio-production -Profile Full
  corepack pnpm --dir $dir install --frozen-lockfile
  if ($LASTEXITCODE) { throw "Abhängigkeiten für Worker $n fehlen." }
}
```

Der installierte Windows-Controller verwendet diese drei Pfade. Die
Entwicklungsumgebung verwendet ihre eigene Workspace-Wurzel. Eine neue Karte
reserviert beim ersten Codeauftrag einen freien `workerSlot` und ihre
Druck- und Definitionskennung. Die Annahme des geprüften Codes gibt den
Worker frei, auch wenn Bilder fehlen. Ein Ausführungsplatz und eine
Git-Arbeitskopie sind getrennt. Nach einem endgültigen Fehler der
Codeumsetzung gibt die nächste Vergabe den Platz frei und behält die
Arbeitskopie mit Index, unveröffentlichten Dateien und Konfliktstand beim
Auftrag (`production.worker_parked`). Ein neuer Auftrag nutzt eine freie
reguläre Arbeitskopie. Sind alle gebunden, richtet der Controller unter
demselben Worktree-Stamm `studio-worker-reserve-<n>/NETGRID` auf dem
gleichnamigen `codex/`-Branch ein. Diese Arbeitskopien sind wiederverwendbar.
Höchstens drei reguläre Schritte laufen gleichzeitig. Bei ausdrücklicher
Wiederaufnahme erhält die Karte ihren bisherigen Checkout, auch wenn
inzwischen ein anderer Platz frei ist. Fehlende gebundene Arbeitskopien,
fremde Branches und ungesicherte Vorarbeiten verhindern eine Neubelegung.
Der zusätzliche Illustrationsplatz kann weitere
freigegebene Karten im eigenen Ordner `jobs/<Auftrags-ID>/illustration`
vorbereiten, auch wenn alle drei Codeplätze belegt sind. Der Auftrag enthält die exakten Manifestfelder, auch bei leerer Assetliste.
`node check-art.mjs` prüft im Illustrationsordner über den Studio-Bildkatalog
die Einträge, Dateien und Kartenbindung vor der Einreichung. Eine abgewiesene
Bildstufe kann bei weiterlaufendem Code nach der Korrektur ausdrücklich
wiederholt und fortgesetzt werden. Die gemeinsame Bildsammlung erhält nur
Beiträge dieser Karte.
Persönliche Originalbilder und bereits begonnene gemeinsame Stufen behalten
ihren gebundenen Ablauf.

Sobald derselbe Vitest-Fall zwei verschiedene Code-Worker blockiert, meldet
das Studio den gemeinsamen Fehler in allen Ansichten. Die Warnung nennt
Worker, Karte, Paket, Testdatei und Testname. Sie bleibt auch bei laufender
Arbeit auf anderen Plätzen sichtbar. Der Verlauf vermerkt das Ereignis
`production.shared_test_failure`. Ein gleicher Exitcode allein genügt
nicht. Nach dem Wiederanlauf verschwindet die Warnung, sobald weniger als
zwei Worker am selben Test stehen. Die Einzelprüfung und die Sicherung
der Arbeitskopien bleiben unverändert.

Bei gleicher Auslastung bevorzugt der Controller bei neuen Codeaufträgen
andere Kartentypen und Spielseiten als die bereits laufenden Umsetzungen.
Das ist eine Heuristik. Sind ausschließlich ähnliche Karten verfügbar, darf
der nächste freie Platz arbeiten. Bei pnpm-Aufrufen sieht der Code-Worker
Überschneidungen eigener Änderungen an versionierten Quelldateien mit
inzwischen übernommenen Produktionscommits. Die Meldung ändert keine Datei.

Für gezielte `--filter … typecheck`-Aufrufe von Shared, Cards, Engine und KI
verwendet das Studio TypeScripts inkrementelle Prüfung. Pro Paket und Worktree
bleibt die ignorierte Datei `.netgrid-studio.tsbuildinfo` lokal. Die
Speicherbegrenzung über den Windows-Mutex und die Prüfungen vor der
Übernahme gelten weiterhin. Andere Befehle behalten ihre Argumente.

Vor der Codeübernahme führt der Controller die Arbeitskopie mit dem aktuellen
Produktionsstand zusammen, erzeugt betroffene Register neu und führt die
angegebenen Prüfungen im Worker aus. Nur der unveränderte geprüfte Git-Baum
darf den sauberen Produktionsbranch per Fast-Forward fortschreiben.
`worker-output.json` sichert Ergebnis und Commit für die Wiederaufnahme.
Der Controller verbindet zwei unabhängige Ergänzungen im Regelverzeichnis
`docs/architecture/card-rules/README.md`, wenn nur dieses Verzeichnis
konfligiert. Beide Seiten müssen an derselben Stelle der Mechanikenliste
je einen vollständigen Eintrag mit eigenem Titel und eigenem vorhandenem
Dokument ergänzen. Änderungen am Bestand und bereits gesicherte Konflikte
bleiben der fachlichen Auflösung vorbehalten.

Bei einem Quellenkonflikt sichert der Controller Basis, beide Eingänge,
Konfliktbaum und Dateiliste in `job.json`. Er gibt dem zuständigen Worker
einen gebundenen Versuch zur Auflösung. Der private Checkout erhält die
zusammengeführten Quellen erst nach dem Abgleich mit den gesicherten Bäumen.
Für ältere unterbrochene Aufträge löst **Umsetzung fortsetzen** diesen Weg aus.
Offene Markierungen und veränderte gesicherte Eingänge verlangen eine
gezielte Klärung. Register und KI-Hinweise entstehen nach der Auflösung neu.
Die regulären Prüfungen laufen vor der Übernahme. Keine Worker zurücksetzen.

Für parallele Codeaufträge gelten innerhalb der bestehenden Abgabegrenzen
höchstens zwei automatische Konfliktauflösungen für unterschiedliche
Kombinationen aus Ausgangsstand, Zielstand und betroffenen Dateien.
Eine identische Kollision wird zur Klärung angehalten. Bei einem im
Auftragsordner belegten TypeScript- oder Vitest-Fehler gibt der Controller
einmalig eine Korrektur mit konkreten Diagnosen an denselben Worker
(`production.check_repair`). Die fehlgeschlagene Prüfung wird bei der
erneuten Vorlage auch dann ausgeführt, wenn sie in der neuen Liste fehlt.
Ein Exitcode allein löst keine Korrektur aus. Pausen, Einreichungssperren
und explizite Leitungsversuche bleiben wirksam.

Nach Code- und Bildannahme arbeitet das Layout in einem eigenen Worktree
unter `~/.codex/worktrees/studio-layout-<Auftrags-ID>/NETGRID`. Jeweils ein
Layout nutzt einen der drei regulären Ausführungsplätze. Es belegt keinen
nummerierten Code-Worktree. Bereits begonnene gemeinsame Layouts behalten
ihre Bindung. Neue Layouts prüfen zunächst den privaten Stand einschließlich
beider Sprachfassungen und der Manifestaktivierung. Code-, Bild- und
Layoutübernahmen erfolgen einzeln. Der geprüfte Layoutcommit geht per
Fast-Forward auf den Produktionsbranch. Der Controller räumt den zugehörigen
Checkout erst nach der Annahme auf. Bei offenen Änderungen oder unbekannten
Dateien bleibt er für die Nachprüfung erhalten.

Bei `AGENT_STREAM_ERROR` mit der Meldung `Selected model is at capacity`
bleiben Originalversuch und Verbrauch gespeichert. Der laufende
Produktionsauftrag erhält bis zu drei neue Versuche nach 30, 120 und
300 Sekunden mit demselben Modell. Während der Wartezeit werden keine
weiteren normalen Kartenaufträge an das ausgelastete Modell vergeben.
Pause, ausdrückliche Einzelwiederholung, Abgabegrenzen und fachliche
Fehler bleiben wirksam. Die Ansicht zeigt die Wartezeit an der Karte.
Wenn bei offenen Produktionen eine Minute lang weder Arbeit läuft noch
eine Vergabe oder geplante Wiederholung möglich ist, meldet
`production.stalled` die betroffenen Karten und Fehler. Die Vergabe
prüft die Warteschlange weiter. Wenn bei aktiver Produktion seit einer
Minute reguläre Plätze frei bleiben und weitere Codeaufträge mit erfüllten
Abhängigkeiten warten, meldet der Controller `production.underutilized`.
Die Prüfung berücksichtigt Wartefristen je Aufgabe und angefordertem
Modell. Eine ausstehende Wiederholung verdeckt keine unabhängigen
Codeaufträge. Die Warnfrist beginnt nach einer Produktionspause, einem
Controllerneustart oder einem Wechsel der betroffenen Aufträge neu.
Bei einer Vergabe oder wenn die Ursache entfällt, entfernt der Controller
die Warnung und meldet `production.stall_cleared` an den Leitstand.
Ein stiller laufender Modellaufruf allein ist kein Nachweis für Stillstand.

Während einer Pause zeigt der Leitstand an, ob noch aktive Schritte
auslaufen oder die Produktion bereits angehalten ist. Bei inaktivem
Controller oder Verbindungsverlust bleiben die gespeicherten Aufträge
sichtbar. Grüne Aktivitätsmarkierungen erscheinen erst wieder mit einem
bestätigten Stand.

Unter Windows teilen sich die pnpm-Typprüfungen der Studio-Werkzeuge und
des Controllers einen benannten Mutex. Zwei gleichzeitige KI-Typprüfungen
belegten im ersten Lauf zusammen rund 22 GiB privaten Speicher. Kleinere
Tests und die Arbeit an den Karten laufen unabhängig davon weiter.

Für die Kartenproduktion im eigenen Full-Worktree vor den Änderungen
`corepack pnpm assets:prepare draft` ausführen. Studio bezieht die
Originale aus der [geprüften Produktionsauswahl](card-asset-workspaces.md).
Neue Bildbytes liegen unter `output/card-asset-draft`. Vor der Übergabe
die betroffenen Manifeste aktivieren und die neuen Inhalte in den
[Delta-Entwurf](card-asset-packages.md) aufnehmen. Die lokale Auswahl und
der gemeinsame Speicher dürfen nicht mit dem Arbeitsbranch übertragen werden.

Die gemeinsame Bildaktivierung arbeitet außerhalb der Ereignisschleife des
Controllers. Sie liest und hasht jede Datei neu. Nur bereits erfolgreich
dekodierte SHA-256-Inhalte werden innerhalb derselben laufenden Prüffassung
wiederverwendet. `STUDIO_IMAGES_VERIFIED` nennt Dauer in Millisekunden,
Dateizahl und erneute Dekodierungen. Änderungen am Prüfcode und Neustarts
beginnen mit leerem Speicher.

### Fertige Arbeiten nach main übernehmen

Die Übernahme beginnt auf ausdrücklichen Auftrag. Vorher den Arbeitsstand
und die Studio-Aufträge prüfen, laufende Schreibarbeit auslaufen lassen und
den Umfang der fertig geprüften Karten bestimmen. Dann den gemeinsamen Stand
einmal mit dem aktuellen `main` abgleichen, Konflikte fachlich im Worktree
lösen und die betroffenen Prüfungen für den zusammengeführten Stand ausführen.
Die anschließende Übernahme in den primären Checkout erfolgt über Git. Das
Studio hält seinen gemeinsamen Worktree für weitere Arbeit bereit.

Die Studio-Implementierungsanzeige zeigt den Arbeitsstand im Worktree.
Im laufenden Spiel erscheinen die Karten nach der ausdrücklichen Übernahme
und dem üblichen Aktualisieren der Spielanwendung.

Der Leitstand ist standardmäßig unter `http://localhost:4891` ausschließlich
lokal erreichbar. `-Port` erlaubt einen anderen nachweislich freien Port; 3100
und 8787 sind gesperrt. Ein belegter Port wird nicht übernommen.
Nach einem Update Start, LAN-Antwort und gespeicherte Auftragsbindungen prüfen.
Die aktive Installation und die letzte funktionierende Vorgängerversion behalten.
Weitere previous-Verzeichnisse erst nach Prüfung auf Nutzung, Zusatzdateien
und Links sowie konkreter Löschfreigabe entfernen.

Firefox ist der vorgesehene Browser. Der optionale Zugriff im privaten
Heimnetz wird ausdrücklich über den Studio-Starter eingerichtet; er gehört
zur privilegierten Studioverwaltung.

Dauerhafte Produktionsdaten liegen unter `studio/data/jobs/<Auftrags-ID>/`.
Frühere auftragsbezogene Worktrees bleiben bei der Umstellung bis zum Nachweis
ihrer übernommenen Autorenstände erhalten. `adopt-production-worktree` führt
die ausdrücklich angegebenen angehaltenen Aufträge im gemeinsamen Worktree
fort. Der Befehl läuft bei gestopptem Controller und erhält die Freigabe sowie
den gespeicherten Autorenbaum. Er spielt diesen einmalig je Karte ein und
stellt fachliche Konflikte im gemeinsamen Worktree zur Auflösung bereit.

Studioentwicklung erfolgt in einem eigenen Worktree. Dort die Abhängigkeiten
mit `npm --prefix studio/app ci --ignore-scripts --workspaces=false`
installieren und ausdrücklich isoliert starten:

```powershell
./scripts/start-set-design-studio.ps1 -Development -Port 4893 -SourceRepository <eigener-Testcheckout> -Background
```

Dieser Modus verwendet `studio/cache/development/` im eigenen Checkout für
Testdaten und Testarbeitskopien. Port 4891 bleibt dem normalen Studio
vorbehalten. `-StudioRoot` und `-WorkspaceRoot` erlauben ausdrückliche eigene
Pfade. Der Starter verwendet ein verborgenes Fenster für Hintergrundprozesse.

Ein ausdrücklich beauftragter Speicherumzug erfolgt offline nach geprüfter
SQLite-Sicherung. Registrierte Git-Worktrees werden über `git worktree move`
verschoben; ihre Änderungen und Bindungen bleiben erhalten. Dauerhafte
Auftragsdateien werden getrennt verschoben. Anschließend bindet das
CLI-Kommando `relocate-storage --bindings <Datei>` alle Produktionsaufträge
an die ausdrücklich gesetzten Daten-, Programm- und Worktreewurzeln. Gemeinsame Aufträge verwenden den konfigurierten Produktionsworktree.
Frühere Einzelaufträge behalten ihren eigenen Auftragsnamen unter der
neuen Wurzel. Jede Bindung prüft Auftrags-, Artefakt- und bisherige Pfadfassung. Entwürfe,
Freigaben, Quellenrepository und abgeschlossene Ergebnisse bleiben gleich;
offene Versuche benötigen nach dem Umzug einen ausdrücklichen neuen Start.
Der HTTP-Start lehnt veraltete Speicherbindungen sichtbar ab.

Der permanente Produktionsworktree entsteht einmal vor dem Studio-Start.
Vor jedem Schreiben prüfen Controller und Scheduler die Auftragsbindung und
den Git-Stand. Ein Neustart erhält die gespeicherte Vorarbeit und bereits
geprüfte Stufen.

SQLite kann eine fehlgeschlagene Transaktion selbst zurückrollen. Die
Fehlerbehandlung prüft deshalb `isTransaction`, bevor sie einen Rollback
ausführt; ursprünglicher Fehler und vollständig zurückgerollter Zustand
bleiben erhalten. Ein Controllerfehler stoppt die betroffenen Worker mit
`CONTROLLER_FAILED` und der konkreten Ursache. Das Controllerlog führt dazu
Fehlercode, SQLite-Code und Stack; ein allgemeines `AbortError` darf diesen
Befund nicht ersetzen. Eine fehlerhafte Datenbankoperation wird nicht fortgesetzt.

Der Heartbeat aktualisiert ausschließlich die kleine Ownerzeile. Laufzeit und
Aufgabenlease werden in Ansichten aus diesem gemessenen Heartbeat abgeleitet;
der große Aufgabenstand wird dafür weder gelesen noch neu geschrieben.
Fachliche Zustandsänderungen übernehmen zuvor die gemessene Laufzeit. Die
gemeinsame Uhr bleibt aktiv, solange irgendein Arbeitsblock läuft; die Pause
eines anderen Auftrags setzt sie nicht zurück. Ein Neustart übernimmt nur die
letzte gemessene Onlinezeit. Unter dem Schreiblock wird die unveränderte
Ownerbindung nach dem Datenschreiben mit weiterhin 15 Sekunden erneuert.
Ein übernehmender Controller entzieht dem alten unverändert die Schreibrechte.
Ein abgelaufenes Lease-Datum erlaubt einem Nachfolger die Übernahme. Solange
die Generation unverändert und nicht ausdrücklich freigegeben ist, erwirbt
auch eine verspätete Mutation die Bindung unter demselben Schreiblock erneut.
Ein langsamer SQLite-COMMIT entzieht dem alleinigen Owner dadurch nicht seine
nächste Mutation. Die Langsamkeitsdiagnose trennt Lock-, Arbeits- und Commitzeit
und nennt die nach dem Commit verbleibende Leasezeit.

Die Workerfristen begrenzen die Bearbeitungszeit: Codeproduktion erhält
90 Minuten, Illustration und Layout jeweils 20 Minuten. Das Warten hinter
einem anderen Auftrag am gemeinsamen Quellenplatz verbraucht diese Frist
nicht. Der native Warteschlangen-Lifecycle hält dafür die verbleibende Zeit
an und setzt genau diesen Rest bei der Übernahme des Platzes fort. Bereits
verbrauchte Arbeitszeit wird nicht zurückgesetzt. Die gemessene Onlinezeit,
Aufgabenleases und die übrigen Laufgrenzen bleiben davon unabhängig.

Auch Layout-Snapshots (`read-tree`, `add --all`, `write-tree`) und ihre
Git-Differenzen laufen asynchron. Ein großer Bildbestand darf weder bei der
Vorbereitung noch bei der späteren Layoutübernahme den Heartbeat anhalten.
Vor der Übernahme wird die aktuelle Produktionsbindung erneut geprüft;
Kartenbildmanifeste werden erst nach diesem asynchronen Schritt aus dem
aktuellen Bestand gelesen. Die Layoutregressionen prüfen laufende Heartbeats,
erhaltene fremde Vorlagenänderungen und den Abbruch bei entzogener Freigabe.

Nach einem unvollständigen temporären Checkout entfernt die Bereinigung nur
tatsächlich vorhandene Abhängigkeiten-Verknüpfungen und folgt ihren Zielen
nicht. Sie darf dafür keinen vollständigen Paketbestand voraussetzen oder den
ursprünglichen Checkoutfehler durch einen Folgefehler über fehlende Pakete
verdecken. Der reguläre Produktionscheckout behält seine eigene
Eigentümer- und Zielprüfung.

Eine erhaltene Integrationsreferenz benötigt keine weitere vollständige Kopie
aller unveränderten Projektdateien. Vor dem Ausdünnen ihren tatsächlichen
Arbeitsbaum vollständig in Git sichern und die Bindung an Quellbaum und Auftrag
protokollieren. Nur unveränderte, daraus exakt wiederherstellbare Basisdateien
entfernen; gebundene Auftragsdateien, zusätzliche Änderungen und ignorierte
Einzelstücke erhalten. Eine ausgedünnte Referenz ist als solche gekennzeichnet
und wird vor einer erneuten Verwendung als vollständiger Checkout ausdrücklich
materialisiert. Diese Referenzen dienen der offenen Arbeit und werden nach
deren belegter Übernahme aufgeräumt.

Der Controller-Tick und SSE-Änderungssignale lesen nur Lauf, Aufgaben und
Revision aus dem internen Ausführungsstand. Sie erzeugen keine vollständige
Karten-, Projekt- oder Verlaufsansicht. Diese Projektion gehört zu den
tatsächlich angeforderten Ansichten und gebundenen Worker-Eingaben;
Steuerungsbefehle prüfen ihre eigene Auftrags- beziehungsweise
Versuchsfassung; unabhängige Workeraktivität verhindert Start, Pause und Retry
nicht. Die Bindungsfelder und die weiterhin global geschützten Befehle führt
der [Studiovertrag](../set-design/studio-contract.md#karten-aufträge-und-steuerung).

Layoutkorrekturen dürfen die direkt zu den gebundenen `.mjs`-Renderquellen
gehörenden `.test.mjs`-Regressionen mitliefern. Andere Testmodule bleiben
außerhalb des Layoutauftrags. Dadurch wird etwa die Korrektur eines
Credit-Symbols zusammen mit ihrem echten Kartentexttest übernommen.

Vollständige deutsche und englische Kartenproben verwenden die vorhandenen
zehn Typrahmen. Erzeugung, Bildfenster, Motivzuschnitte und offene Satzbefunde:
[Typkartenproben](../ui-designsets/maintenance-window-studio/type-card-previews.md).
Die Proben erscheinen im Kartendialog; sie ersetzen weder den aktuellen
Kartentext noch technische Prüfungen oder Spielnachweise.

## Zugriff vom Handy im Heimnetz

Der Starter unterstützt den ausdrücklich beauftragten LAN-Zugriff:

```powershell
./scripts/start-set-design-studio.ps1 -SourceRepository C:/Projekte/NETGRID -Lan -Background
```

Er ermittelt genau eine aktive private IPv4-Schnittstelle. Bei mehreren
geeigneten Adaptern wählt `-LanAddress <tatsächliche Adresse>` den gewünschten
Adapter. Der Starter prüft dessen privates Windows-Netzwerkprofil; die CLI
prüft Adresse und Präfixlänge erneut gegen die lokalen Schnittstellen.
Ein belegter Port wird weiterhin nicht übernommen.

Die Ausgabe enthält die aktuelle LAN-Adresse. Das Handy öffnet diese im
selben Heimnetz unmittelbar, ohne Kopplung oder Zugangscode. Alle Geräte im
ausdrücklich freigegebenen Subnetz dürfen das Studio verwenden. Der Browser
erhält seine HttpOnly-/SameSite-Strict-Sitzung mit eigener CSRF-Kennung
automatisch über `GET /api/session`. Ein normaler Reload erhält die Sitzung;
nach einem Controllerneustart beginnt sie automatisch neu. Es gibt keinen
Kopplungsendpunkt, Zugriffsschlüssel oder gesonderten Anmeldemodus.

Der HTTP-Listener akzeptiert im LAN-Modus nur Loopback sowie private
Gegenstellen im ausdrücklich gebundenen Subnetz. Zulässige Hostnamen sind
Loopback und die konkrete LAN-Adresse mit Studioport. Fremde Origins und
websiteübergreifende Aufrufe werden weiterhin abgewiesen. Daten- und
Befehlsrouten bleiben an die automatisch erzeugte Browsersitzung gebunden.
Die Anwendung vertraut keinen Forwarded- oder Proxy-Headern. Der Start
ändert keine Firewallregel; eine vorhandene Freigabe für Node im privaten
Windows-Netzwerk ist die lokale Voraussetzung.

Die mobile Ansicht ist bei 390 Pixeln auf echtem LAN-HTTP geprüft. Für
Schreibbefehle und Dialog-IDs erzeugt der Client UUIDv4 aus
`crypto.getRandomValues`; er benötigt nicht das nur im sicheren
Browserkontext verfügbare `crypto.randomUUID`.

Für den Zugriff außerhalb des Heimnetzes bleibt der vorhandene
FRITZ!Box-VPN-Zugang ein gesonderter Netzwerkweg. Dieser LAN-Start richtet
keine neue Router-, VPN- oder Internetfreigabe ein.

## Bedienung

Die **Übersicht** stellt aktive Arbeit, **Deine Freigaben** und weitere offene
Kartenaufträge in den Vordergrund. Vorgemerkte Wiederaufnahmen erscheinen mit
ihrem tatsächlichen Wartegrund. Die Freigabeübersicht zählt nur Karten, die
heute noch zum jeweiligen Auftrag gehören; ein neuerer Auftrag übernimmt
überlappende Karten. **Entwürfe prüfen** öffnet die betreffende Karte.
Arbeitsdetails, letzte Ergebnisse und die Steuerung sind eingeklappt;
geöffnete Bereiche bleiben beim Live-Refresh offen. Die Navigation hält
Grunddesign und Umsetzung direkt erreichbar, weitere Ansichten stehen unter
**Details und Verlauf**. In der Umsetzung stehen offene Karten zuerst;
fertige Karten und abgeschlossene Aufträge sind getrennt eingeklappt.

Änderungen und Freigaben werden hauptsächlich im begleitenden Chat formuliert;
die Chatleitung setzt sie über die gebundenen Studio-Kommandos um. Die Ansicht
**Grunddesign** zeigt jede Karte genau einmal mit aktuellem Stand, Status,
Auftragsverknüpfungen und eingeklapptem Verlauf früherer Fassungen.
Nach einer Freigabe bleibt die Ansicht geöffnet und entfernt die Karte
unmittelbar aus der Grunddesignliste. Sie ist anschließend unter **Umsetzung**
erreichbar. Die gespeicherte Karte und ihre Aufträge kommen mit der
Befehlsbestätigung. Der Kartenkatalog und die historischen Bilder, Nachweise, Vorschläge und
Kartenproben laden erst in den zugehörigen Ansichten. Eine kurze Bestätigung erscheint ohne Ansichtswechsel
und verschwindet nach drei Sekunden. Weitere Karten können direkt
nacheinander freigegeben werden. Unter
**Aufträge und Vorgaben** stehen Arbeitsanlässe und ihre aktuell bearbeitete
Auswahl. Mehrere Anlässe dürfen dieselbe Karte betreffen. Der neuere Auftrag
übernimmt ihre aktuelle Bearbeitung; die anderen Verknüpfungen bleiben bestehen.

Für die optionale Bedienung ohne Chat: **Grunddesign starten**
öffnet die Auswahl eines bestehenden Sets mit einzelnen Karten, allen Karten
eines Typs oder dem ganzen Set. Unter **Einzelne Karten** filtert das Suchfeld
die Kartennamen im gewählten Set schon beim Tippen. Ausgewählte Karten
bleiben auch dann markiert, wenn der Filter sie ausblendet.
**Neues Set** benötigt Namen und Motiv;
erste Kartenideen können später im Chat ergänzt werden. **Neue Karten ergänzen**
bindet ein bestehendes Set, eine Kartenanzahl von 1 bis 80, die Seitenaufteilung
und einen verbindlichen **Auftragstext**. Zur Wahl stehen **Je zur Hälfte**
(gerade Kartenanzahl), **Nur Runner**, **Nur Corporation** und **Eigene
Aufteilung** mit zwei Anzahlen. Deren Summe muss der Kartenanzahl entsprechen.
Der Auftrag legt neue Grunddesignkarten an; ihre Kartentypen entwickeln die
Designperspektiven. Bestehende Karten und Freigaben bleiben erhalten.
Direktiven beschreiben bei Überarbeitungen die gewünschte Richtung, etwa mehr
Spielstärke oder weniger Nebenregeln. Der Start fixiert die gewählten Karten.

Systeme/Deckbau, Spielerlebnis und Welt/Setkohärenz arbeiten zunächst unabhängig;
die Studioleitung integriert ihre Vorschläge und kann mit konkreten Direktiven
eine weitere Runde anstoßen. Es entstehen Effektskizzen und Arbeitswerte.
Die Oberfläche zeigt die drei Phasen und hält bei **Deine Freigabe steht aus**.
**Mit Direktiven überarbeiten** beginnt eine weitere Grunddesignrunde.
**Diesen Entwurf freigeben und ausarbeiten** bindet die angezeigte Fassung und
ihre vollständige Auswahl. Erst dann werden präzise DE/EN-Karten und passende
Fachprüfungen beauftragt. Eine nötige mechanische Neugestaltung geht zur erneuten
menschlichen Freigabe ins Grunddesign zurück.

Direkt an jeder geöffneten Karte steht **Zur Umsetzung freigeben** mit einem
optionalen kurzen Hinweisfeld. Daneben öffnet **Grunddesign überarbeiten**
die Frage **Was soll sich ändern?**. **Neue Designrunde starten** speichert
die Antwort als Vorgabe für genau diese Karte. Die neue Fassung kommt wieder
zur Freigabe vor. Originalfassungen verwenden den direkten Freigabeweg.
**Zur Umsetzung freigeben** gibt die angezeigte Kartenfassung frei.
Ein Hinweis wie „Rezkosten 3 statt 2“ ist verbindlich und löst keine neue
Designrunde aus. Die Karte erhält einen verknüpften Umsetzungsauftrag;
die übrigen Karten bleiben unberührt. Weitere Einzelfreigaben werden während
laufender Arbeit vorgemerkt und danach nacheinander ausgearbeitet. Bei Pause
oder Fehler wird nicht automatisch zum nächsten Auftrag gewechselt.

Bei einer neuen Zusatzkarte bindet die Ausarbeitung auch ihren neuen Platz
im bestehenden Setgerüst: `newSlotTargets` nennt ausschließlich die
freigegebenen neuen IDs, `newSlots` liefert deren vollständige Angaben
einschließlich Rarität. Die Fachprüfung erhält den gebundenen Gerüstvorschlag.
Erst danach werden Gerüsterweiterung und Kartenfassung gemeinsam übernommen
und die Produktion gestartet. Ungewählte Vorschläge erhalten dadurch keinen
neuen Setplatz. Fehlende Angaben oder abweichende IDs, Seiten und Kartentypen
scheitern vor der Übernahme; bestehende und stillgelegte Plätze bleiben an
ihre bisherigen Verträge gebunden.

Zusatzkarten behalten ihre stabile Studio-ID auch in Codezuordnung und
Kartenproben. Die registrierte CardSpec bindet sie über ihre eindeutige
`studio:<artifactId>:<artifactHash>`-Quelle. Ihre Sammlernummer ist eine
Druckangabe und ersetzt diese Bindung nicht.

Die Kartenübersicht führt das vorhandene Nummernschema des Sets im Kartenkopf
fort: Korp und Runner zählen getrennt, etwa `mw-c33`, `mw-c34` und `mw-r34`.
Zusatzkarten erhalten ihre Anzeige in der vom Controller angehängten
Gerüstreihenfolge, nach der höchsten vorhandenen Nummer ihrer Seite.
Stillgelegte Plätze bleiben bei der Nummerierung berücksichtigt. Vorschläge
und übernommene Entwürfe verwenden dieselbe Anzeige aus dem vollständigen
Setgerüst; ohne vorhandenes Nummernschema bleiben die verfassten Kennungen.
Die kurzen Kennungen stehen auch im Kartendialog. Die interne Studio-ID bleibt
als Tooltip und gegebenenfalls unter **Interne Studio-ID** verfügbar.
Der gemeinsame Kartenkopf sitzt unabhängig von der Texthöhe direkt am oberen
Rand, auch in Firefox.

Die Karte zeigt Kartentext, Regel-/Namensprüfung, Bildauftrag und Vorbereitung
der Regelumsetzung getrennt mit ihrem tatsächlichen Fortschritt. Bei einem begründeten Einzelmotiv mit beiden Arbeitstiteln und ohne
Freigabehinweis entsteht der Bildbrief während der Illustration.
Nur die Illustration bewertet vorhandene Bilddateien. Bildgenerierung,
Kartenmontage und ausführende Codearbeit laufen nach der Freigabe automatisch.
Die Karte wechselt dabei nach **Umsetzung**; sie behält ID, Informationen und
Verlauf. Regelcode/Tests, Illustration und Kartenlayout stehen dort getrennt
mit ihrem tatsächlichen Fortschritt. Fertige Karten zeigen beide Kartenbilder
und einen Kartenpoollink. Beim erneuten Grunddesign wechselt dieselbe Karte
zurück. „Im Kartenpool“ bezeichnet den regulär registrierten Quellstand;
eine bereits laufende Spielinstanz lädt ihn beim normalen Anwendungsstart.
Die Anwendung wird durch den Designauftrag nicht neu gestartet.
Für die Chatsteuerung verwendet `approve_basic_design_card` die Parameter
`setId`, `targetId`, `versionHash` und optional `note` (bis 500 Zeichen).
Die Entscheidung bindet Skizze und Hinweis gemeinsam; alte Kartenfassungen
und doppelte Freigaben werden abgewiesen.

Für eine Teilüberarbeitung erneut **Grunddesign starten**, das Set und zum
Beispiel **Alle Karten eines Typs → Upgrade** wählen. Nur diese Karten kehren
ins Grunddesign zurück und verlieren eine frühere Freigabe. Andere Karten
behalten ihren Stand und ihre Freigabe. Frühere Entwürfe stehen im Verlauf der
jeweiligen Karte; abgeschlossene Arbeitsanlässe unter **Abgeschlossene Aufträge**.
Neue oder erneut ausgewählte
Entwürfe werden jeweils als eigene Fassung freigegeben.

Die Befehle `start_basic_design`, `iterate_basic_design` und
`approve_basic_design` verwenden die vorhandene Sitzungs-, CSRF-, Revisions-
und Idempotenzbindung. Die Freigabe enthält `sessionId`, `draftHash` und die
exakten `targetIds`. Veraltete Fassungen oder abweichende Auswahlen scheitern
sichtbar. Eine Agentenempfehlung kann diese menschliche Aktion nicht ersetzen.

Zusätzliche Ideen für ein bestehendes Set werden ebenfalls mit
`start_basic_design` angelegt: `setId` bleibt gleich,
`selection: { kind: "additions", count: 16, sideCounts: { runner: 8, corp: 8 } }`
bindet neue Karten mit festgelegter Seite und offenem Kartentyp. `directives`
enthält den erforderlichen Auftragstext. Kartenanzahl und Seitenaufteilung
werden vor der Anlage auch serverseitig geprüft und im Auftrag gespeichert.
Für bereits konkrete Einzelideen verwendet der Auftrag
`selection: { kind: "seeds", seeds: [{ title, side, cardType, seed }] }`
für eine bis 80 neue Ideen. Seite und technischer Kartentyp sind dabei Pflicht;
der Controller vergibt neue stabile Ziel-IDs. Bestehende Karten, Freigaben und
das spielbare Setgerüst bleiben erhalten. Die Ideen erscheinen im gemeinsamen
Grunddesign und können später gezielt wieder ausgewählt werden. Dieser
Vorschlagsauftrag erteilt keine Freigabe zur Ausarbeitung oder Produktion.

Alle Grunddesignbefehle mit `sessionId` können einen anderen offenen Auftrag
ansprechen; fertige Runden werden beim Wechsel nicht erneut ausgeführt.
`select_basic_design` wechselt nur den Arbeitskontext. `add_basic_design_cards`
ergänzt erste `seeds` an einem neuen Setauftrag ohne Karten. Namen, Motive und
Vergleichsbelege und der voraussichtliche Kartentext (`proposedRulesText`)
können mit `complete_basic_design_details` am bestehenden Entwurf ergänzt
werden. Der Kartentext ist ein eigener vorläufiger Regeltext; `effect` bleibt
die einfache Erklärung unter **Grundeffekt**. Eine fehlende Textfassung wird
sichtbar benannt. Für die Textergänzung ist keine neue Designrunde nötig.
Bei Umbenennungen werden Namensverweise auch in
anderen Skizzen und in der Entwurfszusammenfassung aktualisiert. Gebeugte
Verweise können mit `nameReferenceEdits: [{targetId, from, to}]` redaktionell
an den gebundenen alten und neuen Titel angepasst werden. Neue Titel werden
dabei nicht erneut durch einen darin enthaltenen alten Namen ersetzt.
Die genaue Daten- und Versionssemantik steht im
[Studiovertrag](../set-design/studio-contract.md#karten-aufträge-und-steuerung).
Die ausdrücklich beauftragte Bestandsbereinigung verwendet
`reconcile_basic_design`; sie übernimmt ältere lokale Aufträge in gemeinsame
Karteneinträge und bewahrt die ursprünglichen Worker-Eingaben und -Ausgaben.

Die folgenden Lauf- und Setauftragsfunktionen dienen bestehenden Fachaufträgen
und der vertieften Ausarbeitung; sie sind kein zusätzlicher Pflichtweg vor
der Grunddesignfreigabe.

Ein Lauf ist eine begrenzte Arbeitsrunde mit eigenem Ziel, gebundenen Quellen
und Ressourcenrahmen. Die Chatleitung oder der Nutzer legt ihn an und startet
ihn; der Controller vergibt danach selbstständig die abhängigen Aufgaben,
Abnahmen und nötigen Autorenüberarbeitungen. Ein Lauf entspricht weder einem
einzigen Agentenaufruf noch automatisch dem vollständigen Setauftrag.

1. **Setlinie** zeigt den gemeinsamen gebundenen Setbrief und die jüngste
   globale Setprüfung. Erkennbares Motiv und neutrale Funktionskarten
   gehören zur gemeinsamen Betrachtung, ohne starre Themenquoten.
2. **Lauf anlegen** bindet Name, Parallelität, maximale Auftragszahl,
   aktive Laufzeit und optional gemessene Tokens. Die vorbereitete kleine
   Prüfrunde erzeugt acht Fachaufträge für eine ausgewählte Karte: drei
   unabhängige Designperspektiven, Regelredaktion, Namensredaktion,
   Koordinator, globale Setprüfung und Studioqualität. Hinzu kommen
   automatische unabhängige Abnahmeaufträge. Der Standardrahmen umfasst
   24 Aufgaben; bei vorbereiteter Runde sind mindestens 16 einzuplanen.
3. **Starten** vergibt ausführbare Aufgaben innerhalb der Grenzen.
   **Pausieren** stoppt die Neuvergabe; aktive Aufträge dürfen ihre
   Ergebnisse noch einreichen. **Abbrechen** entwertet aktive
   Versuchstoken und bricht die eigenen SDK-Aufrufe ab.
4. **Team und Aufträge** zeigt Aufgaben, Sitzungskennungen, konkrete
   Eingabebindungen, Ergebnisse und Fehler. Ein vorgelegtes Ergebnis ist
   noch keine fachliche Annahme.
5. **Unabhängige Review-Abnahme** entscheidet über Autorenrevisionen und
   Arbeitspläne. Fach- und Gesamtprüfungen werden nach Validierung ihrer
   ursprünglichen Bindung direkt übernommen; ihre Metaabnahme entfällt.
   Negative oder begrenzte Fachurteile bleiben offene Arbeit. Eine Rückgabe
   bindet konkrete Schwächen und das Überarbeitungsziel, entwertet betroffene
   Folgearbeit und plant den ursprünglichen Autor erneut ein. Nach drei
   erfolglosen Autorenfassungen wird eine Entscheidung verlangt.
   Ein öffentlicher `retry` benötigt dann ausdrücklich `payload.leadReason`:
   eine belegte Leitungsentscheidung nach Ursachenklärung für genau den
   nächsten Versuch. Der Controller bindet sie an Task, bisherigen Inputhash,
   Versuch und Quellenstand und liefert sie im neuen Input als `leadRetry`.
   Frühere Ergebnisse und Fassungszahlen bleiben erhalten; unter drei
   gültigen Ergebnissen bleibt der gewöhnliche Retry unverändert.
   Manuelle Annahme und Rückgabe bleiben als ausdrücklich gekennzeichneter
   Nutzereingriff möglich. Rolle, Sitzung, Auftrag und Begründung einer
   Agentenannahme sind am Ergebnis sichtbar.
   Eine unzureichende Prüfgrundlage wird als `blocked` ausgewiesen. Der
   Controller hält die Arbeit zur Ursachenbehebung an; der Autor erhält
   deshalb weder eine Rückgabe noch einen weiteren Versuch.
6. **Studioqualität** zeigt die Befunde des unabhängigen Qualitätsagenten.
   Seine Verbesserungsvorschläge werden vor einer Änderung am laufenden
   Controller separat implementiert und geprüft.
7. **Läufe** zeigt den aktuellen Lauf und die beim Wechsel gespeicherten
   vorherigen Arbeitsrunden. Ihre lesenden Laufakten enthalten Aufgaben,
   Ergebnisse, Verbrauch, Abnahmeherkunft und den ersten gebundenen Setbrief.
   Ein früherer Nachweis gilt weiterhin nur für seine ursprüngliche Eingabe.

Unter **Setlinie** steht der dauerhafte Setauftrag mit aktuellem Arbeitsschritt,
übernommener Kartenanzahl, offenen Befunden sowie seinen Entwurfsfassungen
und offenen Kartenplätzen. **Karten** zeigt den regulären Kartenpool und
verlinkt zu Grunddesign und Umsetzung. Die importierten Kandidaten dienen
weiterhin als Anregungsquellen für Aufträge.

Die Kartenakte zeigt den Studioentwurf in DE und EN, Kartenbilder und
den Abgleich mit der regulären Umsetzung. Ein fehlendes EN wird nicht durch
deutschen Text ersetzt. Vollständige zweisprachige Vorschläge erscheinen
im Reviewergebnis; ihre Annahme wird getrennt von Spielbarkeit ausgewiesen.
Eine ausdrückliche unabhängige Inhaltsentscheidung kann eine neue kanonische
Entwurfsrevision übernehmen. Sie überschreibt keine importierte Quelle oder CardSpec.
Angenommene Reviews erzeugen keine Engine-, KI-, Balance- oder Poolfreigabe.
Für freigegebene Einzelkarten sind Bildproduktion und Regelumsetzung über den
Produktionspfad angebunden. Tatsächliche Partien bleiben getrennte Aufträge.

## Dauerhaften Setauftrag ausführen

**Setauftrag anlegen** übernimmt eine unabhängig geprüfte Makrogerüst-Runde
mit ihren Originaleingaben und offenen Fachbefunden als historische
Arbeitsquelle. Ein dortiges `revise` bleibt zu bearbeitende Arbeit. Der neue
Auftrag bindet aktuellen Setbrief, Designvorgaben und fachliche Rollenregeln.
Der Block `netgrid-set-assignment` des Setbriefs führt den Zielumfang:
für Wartungsfenster bevorzugt 60 Karten, zulässig 50 bis 70. Browserbefehle
und Worker können diesen Rahmen nicht überschreiben.

Nach **Setauftrag fortsetzen** entwickelt der Koordinator das stabile
Slotgerüst. Eine andere Rolle entscheidet ausdrücklich über die
Inhaltsübernahme. Gegen den danach geltenden Stand entsteht ein neuer
Arbeitsplan mit höchstens 32 Aufgaben und expliziten Kartenzielen.
Unabhängige Planannahme, verfügbare Fähigkeiten und gültige Bindungen sind
vor der atomaren Anlage von Checkpoint, Folgerunde und Aufgaben erforderlich.
Autoren bearbeiten höchstens drei Karten je Paket. Regel-/DEEN-, Namens-
und theoretische Balanceprüfungen folgen. Konkrete Rückgaben führen zum
ursprünglichen Autor zurück; offene Befunde brauchen eigene Lösungsbelege
gegen die betroffenen aktuellen Fassungen.

Ein gezieltes Paket enthält Karten derselben Seite und desselben technischen
Kartentyps. Dadurch bleibt der jeweils vollständige Altset-Vergleichsbestand
auch für die unabhängige Prüfung verfügbar. Die Slotbindung wird bereits am
Planvorschlag geprüft. Typübergreifende Kombinationen und die Setlinie sind
weiterhin gemeinsame globale Prüfaufträge. Diese technische Paketgrenze
ändert weder den Setumfang noch erlaubte Mechaniken oder Deckideen.

Globale Projektaufträge erhalten auch nach der Gerüstphase den unveränderten
historischen Makroblock mit Originalbrief, Ergebnissen und unabhängigen
Annahmen. So können Koordination und Gesamtprüfung verbliebene globale
Befunde gegen ihre tatsächlichen Quellen bearbeiten. Gezielte Kartenpakete
erhalten diesen zusätzlichen historischen Bestand nicht. Bereits gespeicherte
Originalinputs werden durch diese Auswahl nicht verändert.

Ausdrückliche Dokumentziele `set-rules` und `set-skeleton` erhalten ebenfalls
den Makroblock. Ihre gedruckten Vergleichsquellen berücksichtigen die Texte
und Designnotizen aller aktiven Karten sowie die Gerüstfunktionen und
Deckideen. Diese setweite Quellenbasis erweitert keine Befugnis zur
Befundauflösung; gezielte Kartenaufträge behalten ihre begrenzte Auswahl.

Leistungsabnahmen erhalten unter `project.proposals` ausschließlich eigene
Autorenrevisionen ihrer Abnahmeziele oder im unveränderten Original tatsächlich
geprüfte Alternativen. `setOverview` und `reviewCoverage` verwenden exakt
denselben Bestand. Parallel entstandene fremde Entwürfe bleiben in ihren
eigenen Paketen; alle damaligen Originalinputs bleiben vollständig und
hashgebunden in `reviewEvidence` erhalten.

Die gedruckte Kartenauswahl und ihr nativer Audit bleiben vollständig.
Ihre AgentInput-Ansicht `printed-card-reference-input-v2` referenziert
wiederholte Quellenlabels durch `sourceIndices` in der vollständigen Liste
`criteria.textSources`; `coverage.sources` bezeichnet
`referenceCardFacts[].source`. Die Projektion prüft ihre vollständige
Rückauflösung gegen den nativen Audit. Titelübersichten verweisen auf
`setOverview` sowie die vorhandenen Kartenrevisionen unter `project.artifacts`
und `project.proposals`. Verweise gelten im jeweiligen Input einschließlich
rekonstruierter Originalinputs. Kartentexte, Werte, Quellenhashes und
historische Eingaben werden dabei nicht gekürzt oder überschrieben.

Abnahmebelege können gleich aufgebaute ursprüngliche Objektlisten als
`kind=table` referenzieren. Ein gehashter Feldbaum enthält die unveränderte
Feldreihenfolge und gemeinsame Konstanten; jede Zeile enthält alle variierenden
Werte einschließlich vollständiger Texte und Quellenauszüge. Der Decoder
prüft vollständige eindeutige Spalten, jede Zeilenlänge, den ursprünglichen
Arrayhash und danach den gesamten Originalinputhash. Der Encoder verwendet
diese Darstellung nur bei tatsächlich kleinerer UTF-8-Darstellung. Gespeicherte
Originalinputs und die native Kartenauswahl bleiben unverändert.

Auswahlmetadaten der Originale teilen ebenfalls ihre unveränderten Teilbäume.
Kleine Quellenlabel- und Indexlisten sowie kompakte Metadatenobjekte bleiben
vollständig als Hashobjekte gebunden, wenn ihre gesamte neue Payload samt
Referenz bereits kleiner ist als der reine Referenzbaum. Auch skalare Werte
können exakte aktuelle Own-Property-Pfade nutzen. Nicht verwendete spekulative
Hashobjekte werden verworfen; große gemeinsam verwendete Fakten bleiben atomar
teilbar.

Normale Folgeaufträge erhalten die aktuelle unabhängig angenommene Leistung
ihrer Abhängigkeiten. Vollständige verworfene technische Einreichungen gehören
ausschließlich in deren unabhängige Leistungsabnahme; sie werden nicht als
Arbeitsinhalt an Fachprüfer oder Autoren weitergereicht. Alle Rohantworten,
Einreichungsdiagnosen und früheren Originalinputs bleiben unverändert in der
Datenbank und im jeweiligen Abnahmebeleg erhalten.

Erst vollständige aktive Slots, aktuelle Fachprüfungen und eine frische
unabhängige Gesamtprüfung erlauben `design_ready`. Das ist der theoretische
Entwurf. Bilder, Engineumsetzung, Partien und menschliches Feedback bleiben
weitere Stufen des Gesamtauftrags. Der Produktionspfad führt freigegebene Karten
automatisch durch Regelcode, Illustration und Layout; Partien bleiben separat.
Ein Theorieplan ersetzt keine tatsächliche Ausführung.

Gemeinsame Mechanikregeln besitzen das eigene versionierte Artefakt
`set-rules` mit deutschen und englischen Texten. Ein ausdrücklich darauf
gebundener Koordinatorauftrag entwirft oder überarbeitet den Vertrag; Regeln,
Namen und theoretische Balance prüfen ihn in abhängigen eigenen Aufträgen.
Die unabhängige Inhaltsentscheidung und der gemeinsame Checkpoint übernehmen
ihn, ohne dafür die Gerüstslots neu zu schreiben. Die Setlinie zeigt beide
Sprachfassungen. Eine Änderung der gemeinsamen Regeln entwertet die bisherigen
gezielten Fachpässe aller Karten; der nächste Plan muss sie gegen die neue
Fassung prüfen lassen. Umsetzungs- und Spielnachweise gelten weiterhin nur
für ihre tatsächlich gebundene Mechanikfassung.

**Setauftrag pausieren** stoppt neue Vergaben. **Setauftrag stoppen** beendet
eigene aktive Arbeit und bewahrt übernommene Entwürfe. Nach einem
Controllerneustart läuft eine zuvor aktive Kartenproduktion bei unveränderter
Bindung automatisch weiter. Eine unterbrochene Stufe erhält einen neuen Versuch
mit ihrer gespeicherten SDK-Sitzung, sofern bereits eine gebunden war.
Bestätigte Stufen bleiben erhalten. Ausdrücklich pausierte oder abgebrochene
Aufträge sowie Grunddesign und Ausarbeitung benötigen weiterhin eine bewusste
Fortsetzung. Technische Fehler und Quellenkonflikte behalten konkrete Diagnosen.
Für die beauftragte Arbeit
sind keine gesonderten Token- oder Tageskontingente gesetzt; die technische
Einzelantwortgrenze bleibt davon unabhängig.

Ein kompakter lesender Status einschließlich aktiver Rollen ist verfügbar mit:

```powershell
node studio/app/src/cli.ts status --compact
```

Der Chat kann diesen Status auch unterwegs zusammenfassen, ohne den
Netzwerkzugang umzustellen.

## Bindungen, Unterbrechungen und Diagnose

### Modell und Reasoning

Die Rollenprofile unter `.codex/agents/netgrid-set-*.toml` setzen `model`
und `model_reasoning_effort` ausdrücklich. Der aktuelle Zuschnitt ist:

| Rollen                                                  | Modell        | Reasoning |
| ------------------------------------------------------- | ------------- | --------- |
| Setabnahme                                              | `gpt-6-astra` | `high`    |
| Regelredaktion, Balanceprüfung, Review-Abnahme          | `gpt-6-astra` | `max`     |
| Implementierung                                         | `gpt-6-astra` | `max`     |
| Studioqualität                                          | `gpt-6.1-sol` | `xhigh`   |
| Koordination, drei Designer, Namen, Art, Playtest       | `gpt-6.1-sol` | `high`    |

Diese Kombinationen wurden am 19.12.2026 gegen die tatsächlich angebotene
Modellliste des gebundenen lokalen Codex-Clients geprüft. Vor jedem
Controllerstart wird der aktuelle Katalog erneut gelesen. Ein nicht
angebotenes Modell oder Reasoning verhindert den Start mit konkreter Diagnose.
Maßgeblich ist dieser Katalog des gebundenen Studio-Clients. Ein allgemeiner
Codex-Modellcache kann davon abweichen und belegt keine Verfügbarkeit im Studio.
Die Modellauswahl verleiht einer Rolle keine zusätzlichen Werkzeuge.
Die Implementierung verwendet `gpt-6-astra` mit `max` für die vollständige
Produktion einschließlich nativer KI-Anschlüsse. Das zuvor verwendete
Profil hat mehrfach normale Restarbeit ohne äußeren Blocker zurückgegeben.
Der Wechsel erfolgt ausdrücklich im Rollenprofil mit neuer Sitzung.
Bestehender Code, Prüfergebnisse und menschliche Kartenfreigaben bleiben
erhalten; ein Modellwechsel ersetzt keine noch fehlende Prüfung.

Der Koordinator verwendet nach einem mit `max_output_tokens` abgebrochenen
Planauftrag `high`. Die Setabnahme verwendet ebenfalls `high`, nachdem eine
vollständige 60-Karten-Prüfung mit `max` am bisherigen einheitlichen
15-Minuten-Fenster abbrach. Ihre fachlichen Prüfpflichten bleiben gleich.
Reguläre Studio-Einzelaufträge erhalten ein begrenztes Fenster von
45 Minuten. Das gilt auch für Ausarbeitung, Karten-, Vertrags-, Sprach- und
Setprüfungen sowie Autoren- und Abnahmeaufträge, unabhängig davon, ob sie
über einen Projektworkflow oder einen einzelnen Kartenauftrag gestartet werden.
Grunddesignperspektiven und ihre Zusammenführung verwenden einen gemeinsamen
Kapazitätsplan aus `basic-design-capacity.ts`: höchstens vier Karten je
Abgabeportion und 15 Minuten Laufzeitreserve je angefangener Portion,
mindestens 45 Minuten je Aufgabe. 16 Karten erhalten damit 60 Minuten,
32 Karten acht Portionen und 120 Minuten; größere Aufträge skalieren mit
ihrer tatsächlich gebundenen Kartenzahl statt an derselben festen Obergrenze
zu scheitern. Der Controller und der Quellenserver lesen denselben Plan.
Ausführende Codeproduktion erhält einschließlich ihrer Prüfungen weiterhin
90 Minuten; Illustration und Layout jeweils 20 Minuten. Der begrenzte Watchdog
bleibt bestehen. Eine Timeoutdiagnose nennt das tatsächlich angewendete
Zeitfenster und die Rolle. Die Rollenprofile und deren bereits angenommene
Fachleistungen bleiben dabei unverändert.
Das Fenster umfasst auch technische Wiedereinreichungen desselben
Claims. Ein Ablauf erzeugt weiterhin `TASK_TIMEOUT`, erhält Originale und
Teilnachweise und verlangt eine ausdrückliche Wiederholung. Eine reine
Timeoutkorrektur startet keine neue Designrunde: Nur die fehlgeschlagene
Aufgabe wird wiederholt, anschließend wird ihr Kartenauftrag fortgesetzt.
Bei unveränderten Quellen und Rollen verwendet die Wiederholung dieselbe
Agentensitzung. Ein tatsächlicher Quellen- oder Rollenwechsel benötigt eine
neue Sitzung; abgeschlossene Schritte und Kartenfreigaben bleiben erhalten.

Die drei Designer bearbeiten begrenzte Entwurfsfragen mit `high`. Eine erste
breite Setgerüst-Runde mit `xhigh` endete bei allen drei Aufrufen mit
`max_output_tokens`, bevor ein gültiges Ergebnis vorlag. Das ist eine
technische Grenze des Einzelaufrufs und keine Kontingentvorgabe des Nutzers.
Der Adapter ordnet die Ausgabe nach Aufgabe zu: Bei strukturierten
Autorenaufträgen enthält `proposal.body` den vollständigen Entwurf oder Plan
samt fachlicher Begründung; `summary` bietet nur knappe Orientierung und
offene Punkte. Kartentexte, DesignNotes und Kostenvergleiche werden nicht als
zweiter Vollbericht wiederholt. Bei Fachreviews enthält dagegen `summary`
den vollständigen Prüfbericht. Eine unabhängige Abnahme liefert einen knappen,
vollständigen Abnahmebericht mit konkreten Entscheidungsgründen, ohne die
gesamte Fachprüfung erneut zu schreiben. DesignNotes dienen als vollständiges
Designerbriefing für Funktion, Kosten, Kombinationen, Gegenspiel und offene
Fragen; sie nehmen keine späteren Fachprüfberichte vorweg. Die Anwendung
validiert `summary` mit höchstens 40.000 Zeichen. Das an das SDK übergebene
Generierungsschema enthält für dieses Berichtsfeld keine `maxLength`:
Eine syntaktisch passende Feldlänge darf keinen vollständig abgeschlossenen
Bericht ersetzen. Die Promptvorgabe bleibt begrenzt; eine zu lange Antwort
wird nach Empfang sichtbar abgewiesen und für die bestehende technische
Wiedereinreichung mit exakten Rohdaten und Verbrauch erhalten, niemals
abgeschnitten oder automatisch angenommen. Alle übrigen Schemabindungen,
insbesondere Claimpaare und `proposal.body`, bleiben unverändert.
Es gibt keine feste Wortzahl; alle Targets
und Prüfkriterien bleiben verbindlich. Höchstens vier Befunde und die
24.000 Zeichen in `proposal.body` gelten weiterhin für SDK-Schema,
Projekt-Envelopeparser, Kartenpakete, Arbeitspläne und Vorratsprogramme.
Gebundene Autorenaufträge betreffen freigegebene Slots; reine Reviews
erhalten dadurch keine Autoren- oder Übernahmebefugnis. Weder eine größere
Provider-Ausgabegrenze noch ihre genaue Höhe ist über die gebundene
SDK-Schnittstelle belegt. Ein abgebrochenes JSON bleibt Fehlerevidence und
wird nicht zum WorkerResult ergänzt.

Grunddesignperspektiven und ihre Zusammenführung geben ihre vollständigen
Kartenskizzen deshalb schrittweise über `save_design_cards` ab. Dessen
Werkzeugschema begrenzt bereits die Generierung auf höchstens vier Karten
je Aufruf. `design_output_status` liefert den gemeinsamen Kapazitätsplan
und mit `nextTargetIds` das nächste konkrete Paket; ausführliche Skizzen
können einzeln abgegeben werden. Der lokale
Quellenserver speichert diese Vorschläge unter `sdk-output-parts/` neben der
Studio-Datenbank. `design_output_status` zeigt vorhandene und fehlende Ziele
und liest auf Wunsch einzelne gespeicherte Skizzen. Eine Teilabgabe ist noch
kein angenommener Entwurf. Die kurze Schlussantwort bindet den Hash aller
Teilabgaben; der Adapter setzt daraus den vollständigen Vorschlag zusammen
und führt die vorhandenen Inhalts- und Umfangsprüfungen aus. Exakte
Abschlussquittung und Kartenteile bleiben im gespeicherten Worker-Output
als `basicDeliveryEvidence` erhalten. Es gibt keine Kürzung von Karten oder
Kriterien und keine zusätzliche Freigabe- oder Abnahmerunde. Der vollständig
zusammengesetzte Grundentwurf darf bis zu 512.000 Zeichen statt bisher
128.000 Zeichen umfassen. Diese Speicher- und Validierungsgrenze erhöht
keine Provider-Ausgabegrenze: Die native Schlussantwort bleibt eine kurze
Quittung, unabhängig von der Größe des Gesamtentwurfs.

Ein ausdrücklich beauftragtes `retry` eines fehlgeschlagenen Grunddesigners
oder seiner Zusammenführung setzt bei gleicher Rolle und festen Kartenzielen
die vorhandene SDK-Sitzung fort. Der neue Versuch erhält seinen eigenen
aktuellen Input. Geänderte Fachquellen werden ausdrücklich als aktuelle
Arbeitsgrundlage zugeführt; eigene ältere Ideen sind über
`design_output_status.previousDrafts` und `previousCards` lesbar und müssen
dagegen geprüft und neu gespeichert werden. Sie zählen niemals automatisch
als aktuelle Teilabgabe. Ein Rollenwechsel oder ausdrücklich neuer
Autorenversuch verwendet weiterhin eine neue Sitzung. Bei einem älteren
Projekt-Ausarbeitungsstand gilt ein Nachweis bytegleicher Quellen hierfür
ausschließlich im Grunddesign; andere Projektprüfungen werden dadurch nicht
neu gültig. Teilabgaben binden sämtliche tatsächlichen Eingabeinhalte und
überleben einen neuen Versuch oder Runtimewechsel. Geänderte Fachquellen,
Direktiven oder Rollen führen zu getrennten Teilabgaben. Frühere
Originalinputs und SDK-Sitzungen werden nicht überschrieben.

Auftragszeilen lösen neue Grunddesignziele bereits über ihren gebundenen
Ideentitel auf, auch bevor eine erste Skizze vorliegt. Mehr als drei Ziele
erscheinen kompakt als Kartenzahl; die vollständigen Namen stehen unter
„Karten im Auftrag“ im Auftragsdetail. Ein tatsächlich fehlender Bezug nennt
dort seine Kennung, statt dieselbe unspezifische Meldung für jedes Ziel in
die Übersicht zu schreiben.

`node src/cli.ts models` fragt den Katalog ausschließlich lesend ab.
`node src/cli.ts inspect-execution` zeigt die aufgelösten Rollenwerte.
Fehlende Profilwerte stammen nur aus ausdrücklich gesetzten Codex-Defaults;
fehlen auch diese, bleibt die Konfiguration unvollständig. Änderungen an
globalen Codex-Einstellungen sind für die Rollenprofile nicht erforderlich.

Jeder neue Auftrag bindet seine Modellwerte vor der Ausführung. Der Adapter
übergibt sie ausdrücklich an das SDK und prüft anschließend die Metadaten
genau dieser bekannten Sitzung. Im Leitstand sind angeforderte und tatsächlich
beobachtete Werte getrennt sichtbar. Eine fehlende oder abweichende Beobachtung
wird als Fehler ausgewiesen. Frühere Aufträge ohne erfassten Ausführungsnachweis
erhalten keine nachträglich geschätzten Modellangaben.

Bei einer fortgesetzten Sitzung wird vor dem SDK-Aufruf ihre Dateigrenze
gebunden. Der verwendete Sitzungskontext muss danach neu hinzugekommen sein.
Ein älterer Kontext mit denselben Modellwerten belegt den neuen Versuch nicht.

### Quellen und Wiederaufnahme

Die Quellen werden beim Controllerstart vollständig gelesen und per Hash
gebunden, einschließlich uncommitteter Entwürfe. Neue Quelldateien werden
einem laufenden Auftrag nicht unbemerkt untergeschoben. Revieweingaben,
Ergebnisse und verbrauchte Mengen bleiben pro Versuch nachvollziehbar.
Der [gemeinsame Quellenkatalog](../architecture/card-rules/card-authoring-sources.json)
bindet Designregeln, Setbrief, Mechanikverträge, Textformatierung und aktuelle
Rahmenvorgaben sowie das vollständige Renderbündel und Illustrationsmanifeste.
Dokumente stehen auch im Grunddesign vollständig unter `sourceContexts`.
Normale Kartenaufträge lesen dieselben Dateien über `inspect-authoring`;
[Quellenbindung und Phasen](../architecture/card-rules/card-authoring-context.md)
beschreiben den gemeinsamen Vertrag. Fehlende Quellen verhindern den Start
mit konkretem Pfad. Ein Link allein ersetzt keine Quelldatei.

Projektaufträge erhalten die vollständigen historischen Importkarten einmalig
als `inspirationCards`. Ihr `body`, Quellpfad und Hash bezeichnen Anregungen;
kanonisch angenommene Karten bleiben in `project.artifacts`.
Der CLI-Start liest außerdem die manifestgebundenen CardSpecs ohne ihre
Ausführung. `referenceCardIndex` enthält das vollständige kompakte
Titelverzeichnis. `referenceCardFacts` liefert die vollständigen gedruckten
Fakten der expliziten Zieltypen und wörtlich benannten Vergleichskarten.
`referenceCardSelection` weist Auswahl, Quellen, Umfang und unaufgelöste
Quellausdrücke aus. Diese Belege ersetzen weder Engineprüfungen noch Partien.
Fehlende oder widersprüchlich gebundene Quellen erzeugen eine konkrete
Diagnose vor dem SDK-Aufruf.

Die fachlichen Quellen besitzen führende Pfade und inhaltsgebundene Fassungen.
Für einen Agentenaufruf werden die benötigten Inhalte bereitgestellt; ein
Dateilink ersetzt den Modellkontext nicht. Abnahmen erhalten die vollständigen
ursprünglichen Eingaben aus dem gespeicherten Versuch, einschließlich damaliger
Codequellen und Ereignisse. Innerhalb dieses Pakets referenzieren gleiche
Quellen das vorhandene Eingabefeld oder einen einmalig enthaltenen Objektwert
mit Inhalts-Hash. Das vermeidet wiederholte Quelltexte im selben Prüfauftrag.
Gespeicherte Eingabestände pro Versuch bleiben bewusst erhalten, damit eine
Abnahme nach einem Quellenwechsel weiterhin genau zugeordnet werden kann.

Projektteilbäume und Faktenlisten werden zusätzlich verlustfrei referenziert:
`current_path` bezeichnet einen identischen eigenen Teilbaum des aktuellen
Inputs, `record` die ursprünglichen Feldreferenzen und `array` die
ursprüngliche Elementfolge. Einzelne Kartenfakten liegen einmalig unter ihrem
Inhalts-Hash. Die Rekonstruktion prüft weiterhin den vollständigen
Originalinput-Hash; fehlende oder veränderte Teilbäume werden nicht ersetzt.
Identische Vertragsränder langer Anweisungen werden zusätzlich als `text`
gebunden: Prefix und Suffix stammen über einen eigenen Current-Input-Pfad
aus exakt derselben Zeichenfolge, das unterschiedliche Mittelstück bleibt
ein Hashobjekt. Die UTF-16-Grenzen werden geprüft; die Rekonstruktion muss
weiterhin den vollständigen Originalinputhash ergeben. Eindeutige kleine
Metadatenlisten bleiben ganze Objekte, wenn Einzelreferenzen sie nur
vergrößern würden. Titelkandidaten werden auf den identischen bereits
gelieferten Kandidatenbestand referenziert. Quellen werden nicht gekürzt.
Projektabnahmen bündeln nur denselben expliziten `targetIds`-Zuschnitt.
Unterschiedliche Kartenpakete erhalten getrennte vollständige Abnahmen.

`dependencies[].resultEvidence` bindet das ausgelieferte WorkerResult an
seinen gespeicherten Versuch und Originalinput. Vor der Auslieferung werden
SQL-Ergebnis, aktuelles Ergebnis und eine vorhandene SDK-Rohantwort
verglichen. Diese Identität ist kein Urteil über die Qualität oder
Vollständigkeit des geschriebenen Berichts. Endet bereits das belegte
Original unvollständig, verlangt die unabhängige Abnahme die konkret
fehlende Fachleistung; eine vermutete längere Vollquelle wird nicht erfunden.
Eine vollständig `blocked` gebliebene Abnahme kann über den öffentlichen
`retry`-Befehl mit unveränderten, weiterhin blockierten Zielen neu geprüft
werden. Bereits angenommene Entscheidungen erhalten dadurch keine Wiederholung.

Fehlende, beschädigte oder veränderte Originalinputs bleiben am betroffenen
Abnahmeauftrag als konkrete Bereitstellungsdiagnose erhalten. Der Lauf hält
die Neuvergabe an; andere laufende Fachaufträge dürfen einreichen. Auch eine
bereits gestartete fehlgeschlagene Abnahme erzeugt bis zur bewussten
Wiederaufnahme keine weiteren automatischen Abnahmeversuche.

Aufträge erhalten atomare Claims, Versuchstoken und eine Controllergeneration.
Verspätete oder doppelte Ergebnisse ändern den aktuellen Stand nicht. Nach
einem Controllerabbruch bleiben bereits bestätigte Einreichungen erhalten;
unterbrochene Versuche werden sichtbar als veraltet geführt. Sie müssen vor
dem Fortsetzen ausdrücklich erneut eingeplant werden. Eine gespeicherte
Sitzung wird nur bei weiterhin passenden Eingaben wiederverwendet.

**Umsetzung fortsetzen** bindet Wiederholungen mit `taskId` und `sessionId`
an genau den ausgewählten Kartenauftrag, auch wenn gerade ein anderer
Arbeitsblock aktiv ist. Nach dem ausdrücklichen Wiederholen veralteter oder
fehlgeschlagener Aufgaben merkt `start` mit `sessionId` die Wiederaufnahme
bei laufender anderer Arbeit dauerhaft vor. Die aktuelle Arbeit läuft bis
zum Checkpoint weiter; danach werden die vorgemerkten Aufträge mit ihren
vorhandenen Produktionscheckouts, Kartenfreigaben und bereits angenommenen
Fachprüfungen nacheinander fortgesetzt. Eine Pause oder ein Fehler der
laufenden Arbeit wird weiterhin nicht übergangen. Ohne ausdrückliche
Wiederaufnahme bleiben nach einem Neustart angehaltene Aufträge pausiert.

Bei der ausdrücklichen oder vorgemerkten Wiederaufnahme bindet der Controller
noch ungeclaimte Aufträge samt vorhandener Leitungsentscheidung atomar an
seine aktuellen Quellen und Rollen. Auftrags-ID, nächster Versuch,
ursprüngliche Leitungsbegründung und vorheriger Originalinput bleiben erhalten.
Eine bereits widersprüchliche Ursprungs- oder Zielbindung wird dabei nicht
repariert, sondern konkret als `LEAD_RETRY_BINDING_CHANGED` abgewiesen.
So kann ein Werkzeugupdate zwischen Vormerkung und Übergabe keine gültige
Wiederaufnahme durch eine nur halb aktualisierte Bindung blockieren.

Bei einem kontrollierten Versionswechsel zuerst den Lauf pausieren und aktive
Aufträge abschließen lassen. Nur den eigenen, anhand `process.json` und
tatsächlicher Kommandozeile bestätigten Studioprozess beenden. Anschließend
den Starter erneut ausführen. Eine lebende fremde Controllergeneration
mit gültiger Lease sperrt die Datenbankübernahme. Hauptinstanz und fremde
Listener bleiben unangetastet.

Ein permanenter Prozesswächter mit automatischem Wiederanlauf nach
Rechnerneustart ist noch nicht eingerichtet. Der erste Ausbau bietet
persistente Wiederaufnahme über den Starter. Eine ausdrückliche Pause oder
ein erreichtes Budget wird durch einen Neustart nicht aufgehoben.

Die optionale Tokengrenze sperrt neue Aufträge anhand gemeldeten Verbrauchs.
Noch laufende Aufrufe können weiteren Verbrauch melden; sie ist keine harte
Abrechnungsgrenze. Für den beauftragten Setentwurf ist keine gesonderte
Tokengrenze gesetzt. Das verfügbare Nutzerkontingent ist für die Arbeit
freigegeben; es ist nicht mit der technischen Einzelantwortgrenze identisch.

Bestätigte SDK-Verbrauchsmeldungen bleiben auch erhalten, wenn erst danach
die Ergebnisvalidierung scheitert. Fehlt die Abschlussmeldung, können
ausschließlich an diesen Aufruf gebundene Sitzungszähler als vorläufiger
Nachweis erfasst werden. Wiederaufnahmen benötigen eine belegte kumulative
Baseline und eine unveränderte Dateibindung. Der nachträgliche Befehl
**Verbrauch abgleichen** liest nur einen gespeicherten fehlgeschlagenen
Erstversuch; die UI übermittelt keine Zahlen.

Laufende Aufrufe, vorläufige Zähler und gestartete Versuche ohne Nachweis
werden separat angezeigt, auch nach Wiederholung, Abbruch oder Neustart.
Bei unvollständigem Nachweis darf ein numerisch begrenzter Lauf keine neuen
Aufrufe starten. Ein Lauf ohne Tokengrenze kann weiterarbeiten; der Hinweis
bleibt bestehen. Der Leitstand zeigt belegte Mengen und schätzt weder
fehlende Tokens noch Eurobeträge oder Kontokosten.

Alle Verwaltungsbefehle erfordern eine gültige Sitzung, CSRF-Kennung und
passende Revision. Host, Origin und browserübergreifende Anfragen werden
geprüft. Rollen führen im ersten Ausbau keine Shell-, App-, MCP-, Websuch-
oder Dateimutationsaufträge aus. Der Controller lädt ihre Quellen ausdrücklich
in den lesenden SDK-Auftrag.

## Arbeitsplan bis zum getesteten Set

Der Gesamtauftrag endet bei einem spielbaren, überarbeiteten Setentwurf.
`design_ready` ist der theoretische Zwischenstand. Die Studioleitung trägt
die Verantwortung für den gesamten Weg und für tatsächlich bearbeitbare
Folgeaufträge. Ein Rollenprofil, ein gestarteter Prozess und ein eingereichter
Vorschlag sind unterschiedliche Sachstände.

### Gleichzeitig laufende Arbeit

Die folgenden Stränge bearbeiten unterschiedliche Kartenpakete gleichzeitig.
Ein Paket umfasst höchstens drei Karten desselben technischen Typs; Autor,
Revision, Setbrief, geltende Vorgaben und Quellen sind gebunden.

| Strang                   | Verantwortung und konkrete Übergabe                                                                                                                                                                                                                                         |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ideen und Entwurf        | Drei Designperspektiven liefern vollständige DE/EN-Karten, Setfunktion, Altvergleiche, Gegenmöglichkeiten und Deckhypothesen. Sie füllen offene Funktionen und entwickeln Alternativen zu zurückgegebenen Karten.                                                           |
| Unabhängige Prüfung      | Regeln/DEEN, theoretische Balance sowie Namen prüfen die konkrete Fassung. Änderungen werden mit Ursache und überprüfbarem Ziel verlangt. Die Fachprüfung stammt von einer anderen Rolle und Sitzung als der Entwurf und wird direkt übernommen; eine Metaabnahme entfällt. |
| Gesamtlinie und Auswahl  | Koordinator schlägt Aufnahme, Überarbeitung, Ersatz oder Streichung vor. Setreview prüft Motiv, neutrale Funktionen, Kurven, Antworten, Dopplungen, Raritäten, Komplexität und die drei bis vier prägenden Karten. Der Autor nimmt seine eigene Änderung nicht ab.          |
| Implementierung          | Eine regeltechnisch geschlossene und für Spieltests geeignete Fassung wird im isolierten Entwicklungscheckout als normale CardSpec ihres Sets umgesetzt. Neue Mechaniken erhalten generische Engineverträge. Ein unabhängiger Reviewer prüft Code und Regeln vor dem Nachweis. |
| Tests und Auswertung     | Gezielte Engineprüfungen, belegte KI-Nutzung und echte Partien liefern voneinander getrennte Ergebnisse. Auswerter liefern konkrete Rückgaben an Design, Engine oder KI und verlangen danach den passenden Nachtest.                                                        |
| Gestaltung und Redaktion | Art Brief und eigene Illustration beginnen bei erkennbarem Motiv und grober Kartenfunktion parallel zur Regelarbeit. Rahmen und DE/EN-Satz folgen dem stabileren Textstand. Relevante Textänderungen lösen eine erneute Sprachprüfung aus.                                  |
| Umgebung                 | Studioqualität prüft verlorene Arbeit, wartende Übergaben, fehlerhafte Quellen, Leerlauf und aussagekräftige Anzeige. Sie darf vorgeschlagene Prozessverbesserungen nicht selbst abschließend abnehmen.                                                                     |

Für die Umsetzung gilt [Set-Einführung und Erweiterung](set-introduction-and-expansion.md):
Neue Produktkarten benötigen weder ein zusätzliches Testset noch einen
Sonderkatalog oder eigene Registry- und Hint-Adapter.

Die SDK-Arbeitsplätze sind ein gemeinsam genutzter Pool, keine dauerhaft
belegten Rollen. Bis zu sechs passende Aufgaben dürfen gleichzeitig laufen.
Unabhängige Abnahmen verschiedener Pakete dürfen bereits während anderer
Entwurfs- oder Prüfaufträge starten. Der kanonische Inhalt wird weiter am
gemeinsamen Checkpoint übernommen. Neue Ideen müssen nicht auf alle
Spieltests warten; eine einzelne freigegebene Karte muss nicht auf das
theoretisch vollständige Set warten, bevor ihre Umsetzung beginnt.

### Reihenfolge der Übergaben

1. Das bestehende 60er-Gerüst und die offenen Gesamtbefunde führen die
   Auswahl. Die 24 importierten Ideen sind Anregungen; sie werden nicht als
   24 angenommene neue Karten gezählt.
2. Die erste echte Entwurfswelle mit neun Karten durchläuft die unabhängigen
   Fachprüfungen. Kleine geschlossene Karten öffnen zuerst den ausführenden
   Pfad; mindestens ein Träger der neuen Wartungsmechanik folgt im Pilot,
   damit Grundfunktion und Innovation beide geprüft werden.
3. Vor einer CardSpec-Umsetzung stehen die genaue Entwurfsrevision, offene
   Einwände und Testhypothesen fest. Kosten-, Timing- oder Zieländerungen
   erzeugen eine neue Fassung. Ein angenommener Prüfbericht ersetzt diese
   Inhaltsentscheidung nicht.
4. Engineprüfungen belegen die konkreten Aktionen, Kosten, Gegenfälle,
   Timinggrenzen, Informationsschutz und Replay/StateHash. KI-Prüfungen
   belegen Gelegenheit, Nutzung und Gegenreaktion. Fehlende Nutzung ist eine
   offene Fähigkeit, kein Beleg für eine schwache Karte.
5. Zuerst wird der ausführende Pfad mit vollständigen Pilotpartien geprüft.
   Danach folgen legale Träger- und Angriffsdecks sowie vergleichbare
   Kontrollläufe auf demselben KI-Stand. Alt/Alt, neu/Alt, Alt/neu und neu/neu
   bleiben getrennt; nicht jede Karte benötigt sofort alle Kombinationen.
6. Entwicklungsseeds helfen bei der Überarbeitung. Festgelegte Aussagen
   werden anschließend gegen zuvor unberührte Bestätigungsseeds geprüft.
   Gelegenheit, Angebot, Nutzung, Wirkung und Gegenmittel ergänzen das
   Spielergebnis. Abbrüche und Aktionsgrenzen zählen nicht als reguläre Siege.
7. Setreview prüft nach jeder übernommenen Welle den Gesamtstand. Lücken,
   überflüssige Funktionen oder zu wenig tragfähige Anker erzeugen neue
   konkrete Designaufträge. Nach ausreichender Stabilität folgen die übrigen
   Illustrationen, Satzprüfung und der vollständige Setreview.

### Automatische Kartenproduktion

Laufende Kartenproduktion sperrt andere Grunddesignkarten nicht. Chatbefehle
geben bei Änderungen weiterhin `sessionId` und den aktuellen `draftHash` an.
`complete_basic_design_details` ergänzt Namen, Motiv und Vergleiche unmittelbar;
`iterate_basic_design` und `start_basic_design` speichern unabhängige Runden
bei belegtem Arbeitsblock als `design_queued`. Die Karten bleiben im Grunddesign,
ihre Direktiven gehen nicht verloren und die nächste Runde startet automatisch
mit einem freien Workerplatz. Unabhängige Kartenaufträge teilen drei reguläre Worker und einen
zusätzlichen Platz für Illustrationen. Der Controller bevorzugt Aufträge
mit weniger laufenden Aufgaben. Pausen und
Fehler halten nur den betroffenen Auftrag an. Bereits laufende Worker belegen
ihren Platz bis zum Ende. `select_basic_design` wechselt nur den Sichtkontext. Eine
Bearbeitung tatsächlich laufender Kartenziele wird mit
`BASIC_DESIGN_CARD_BUSY` konkret abgewiesen; keine Git-Sperre ist beteiligt.

Auftragslisten und Auftragsdialoge zeigen die betroffenen Karten mit ihren
aktuellen Namen und eine kurze Beschreibung der konkreten Tätigkeit.
Automatisch erzeugte Workeranweisungen, interne Kennungen, Hashes,
Sitzungsbindungen und Konfigurationspfade bleiben in den gespeicherten
Auftragsdaten. Im Dialog stehen Status, letzte Aktivität und Modell;
weitere Zeitpunkte, benannte Vorarbeiten und vollständige Vorschläge sind
eingeklappt. Grunddesignaufträge verwenden dafür ihre eigene Kartenauswahl,
auch wenn ihr technisches `cardId` leer ist.

`revise_basic_design_card_text` übergibt eine rein redaktionelle DE/EN-Fassung
mit `sessionId`, `artifactHash`, `rulesText`, `reason` und beobachteter
`editorSessionId`. Die unabhängige Regelredaktion prüft sie vor der nächsten
Produktionsstufe gegen den freigegebenen Grundentwurf. Erst ihre Annahme
übernimmt eine neue Textrevision samt Quellenbindung; Grunddesignfreigabe,
Werte und Mechanik bleiben unverändert. Vorhandener geprüfter Regelcode und
passende Illustrationen werden erhalten. Auch vor der ersten Codevergabe ist
diese Textprüfung möglich.

Die Layoutstufe übernimmt neben den fertigen PNGs auch ihre Änderungen an
Rahmen und zugehöriger Dokumentation in den führenden Quellcheckout. Der
Layoutstart kopiert den dort tatsächlich aktuellen Stand einschließlich noch
nicht committeter Vorlagenarbeit und bindet ihn als lokalen Git-Baum. Nur die
anschließende Änderung wird übernommen; fremde Änderungen bleiben erhalten,
überlappende Änderungen scheitern sichtbar. Der Quellindex bleibt unberührt.

Die CLI bindet den ausführenden Produktionspfad beim Start an. Nach der
Kartenfreigabe laufen Textausarbeitung und Fachprüfung sowie anschließend
Regelumsetzung, Illustration und Kartenlayout ohne weiteren Chat-Auftrag.
Der Controller führt die tatsächlichen Prüfungen aus und prüft die genaue
CardSpec-/Entwurfsbindung vor der lokalen Übernahme. Reguläre pnpm-Testscripte,
`pnpm exec vitest run` und `pnpm exec node --test` sind zulässig; nötige Typechecks und Strukturgates
können zusätzlich angegeben werden. Ist der persönliche Windows-Teststarter
vorhanden, wird er verwendet. TEMP/TMP/TMPDIR bleiben auf den Testprozess
und seinen lokalen Arbeitsordner begrenzt.

`checks[].args` enthält nur die Argumente hinter `pnpm`: Testskripte,
`exec vitest run`, `exec node --test`, `typecheck`, `check:`-Skripte oder
`exec tsc` mit ausdrücklich angegebenem `--noEmit`. Die KI-Typprüfung nutzt
`["--filter", "@netgrid/ai", "typecheck"]`; das Paketskript enthält den nötigen
Node-Heap bereits. Direkte Compilerpfade und reine Prettier-/Gitbefehle sind
keine Produktionsprüfaufträge. Format- und Diffprüfungen werden direkt
ausgeführt und im Ergebnisgrund dokumentiert.

Den Kartenbestand führt der generierte CardSpec-Importindex. Produktionsworker
führen neue gemeinsame Mechanikkenntnisse in die zuständigen Fachverträge
zurück. Der [Entwicklungsstatus](../entwicklungsstatus.md) enthält keine
Absätze zu einzelnen Karten. Für Änderungen gelten die
[Pflegevorgaben](../decisions/documentation-structure.md#einstieg-und-zuständigkeit).

Titel, Untertitel, Regeltexte und vorhandene Sprachen der gebundenen
`artifact.content.texts` werden unverändert in die CardSpec übernommen.
Die UI- und Chronikprüfung in DE/EN/FR erweitert diesen Sprachumfang nicht
um zusätzliche gedruckte Kartenübersetzungen.

Neue oder geänderte Auswahlen für die KI benötigen zusätzlich eine echte
native `chooseAiAction`-Entscheidung am betreffenden Enginefenster und deren
erfolgreiche Anwendung. Hint- oder Metadatenprüfungen ersetzen diesen
Anschluss nicht. Die Behebung gehört in den vorhandenen Fachowner; ein
stiller Pass oder ein zusätzlicher Chooser sind kein Ersatz. Das verlangt
keine umfassende neue Strategie und keine zusätzliche menschliche Freigabe.

Ausführende Codearbeit erhält einschließlich der Prüfungen 90 Minuten.
Das frühere 45-Minuten-Fenster unterbrach die belegte Mechanik-/KI-Arbeit an
Maultier. Bild und Layout behalten jeweils 20 Minuten; Fachreviews ihre
eigenständigen Fenster.

Produktionsjobs liegen unter `data/local/set-design-studio/production/`.
Vor der ersten Codevergabe bindet der Controller eine eindeutige Definition-ID
aus dem kanonischen CardSpec-Register und den anderen Produktionsreservierungen.
Der Worker verwendet `basicDesign.production.definitionId`; noch nicht
integrierte Vorarbeit wird gegebenenfalls auf diese ID gebracht. Registrierte
Karten behalten ihre ID. `basicDesign.production.printing` bindet gleichzeitig
Printing-ID und Sammlernummer; zwei parallele neue Karten erhalten verschiedene
Nummern auf ihrer jeweiligen Seite. Registrierte Karten behalten ihre
Druckfassung. Normale Restarbeit und zunächst rote betroffene Tests
sind innerhalb des Umsetzungsauftrags zu erledigen und kein äußerer Blocker.
Sie erhalten einen eigenen `codex/studio-production-…`-Checkout und verwenden
`netgrid_production` für gebundene Datei-, Befehls- und Bildzugriffe. Der
lesende Quellenserver bleibt unverändert. Ein geerbter registrierter
Windows-App-Kontext verwendet `CODEX_APP_RUNTIME_CLI_PATH`; die direkte
App-Shell wird für Produktionsworker nicht freigeschaltet. Der Projektadapter
arbeitet unabhängig von deren interner Prozessbereitstellung. Nur sein
gebundener Server erhält die ausdrücklich beauftragten Ausführungsrechte;
globale Nutzerkonfigurationen bleiben unverändert.

### Originalkarten mit vorhandenem Kartenbild

**Originalkarten übernehmen** öffnet die Auswahl einer JSON-Importdatei.
Alle Pfade darin beziehen sich auf das gebundene `SourceRepository`. Bereite
pro Karte die Transkription der gedruckten Regeln, die Werte und ein
vollständiges PNG des vorhandenen persönlichen Originals vor. Die Importdatei
kann außerhalb des Quellcheckouts liegen. Die referenzierten Regelquellen und
PNGs müssen im Quellcheckout vorliegen. Schreibe SHA-256-Summen als 64
kleingeschriebene Hexzeichen.

**Quellen prüfen** sendet die Importdatei mit `import_original_cards` an den
Controller. Er prüft die SetSpec, freie Definitionen und Druckkennungen und
gleicht die Dateien mit ihren SHA-256-Summen ab. Danach zeigt **Originalkarten
zur Freigabe** die gebundene Transkription, Fundstelle und Kartenwerte. Vergleiche
die Transkription dort mit dem Original. Die Aktion legt direkt eine
freigabefähige Fassung an. **Zur Umsetzung freigeben** prüft die Dateien erneut
und startet die normale fachliche Ausarbeitung und Produktion. Ein
Regelkonflikt bleibt am Originalauftrag sichtbar.

Die JSON-Datei enthält `setId` für das registrierte Spielset, `title`
und `brief` für den Studioauftrag und `cards` für die Originalfassungen.
Jeder Karteneintrag enthält

- `targetId`, `title`, `side`, `cardType` und die freie `definitionId`
- `printing` mit `printingId` und `collectorNumber`
- `source` mit `sourcePath`, `sha256` und `location`, beispielsweise „Seite 3, Zeile 1, Spalte 3“
- `personalImage` mit `sourcePath` und `sha256`
- `rulesText` als Transkription, `rarity` als `common`, `uncommon` oder `rare` sowie `characteristics`

`characteristics` enthält `installCost`, `rezCost`, `playCost`,
`trashCost`, `memoryCost`, `advancementRequirement` und `agendaPoints`
jeweils als Zahl oder `null`. `strength` ist `null`,
`{"kind":"fixed","value":2}` oder `{"kind":"variable_design","note":"…"}`.
`subtypes` enthält die technischen Untertyp-IDs und `unique` ist ein Boolean.
Die importierten Titel, Kartenwerte und Raritäten sind für die Ausarbeitung
verbindlich.

Der bestehende Grunddesign-Einstieg über `start_basic_design` kann unter
`newSet.production` ebenfalls einen Originalkartenimport an ein bereits
registriertes Zusatzset binden. `setId` bezeichnet dabei die
kanonische SetSpec, nicht die UUID des Studio-Projekts. `cards` enthält in
derselben Reihenfolge wie `newSet.seeds` für jede Karte `targetId`, `title`,
`side`, `cardType`, `definitionId`, `printing: {printingId, collectorNumber}`
und `personalImage: {sourcePath, sha256}`. Ziele, Definitionen und Druckfassungen
müssen eindeutig sein; SetSpec und gehashte PNG-Quellen müssen existieren.
Der Controller prüft Definitionen und Druckfassungen zusätzlich gegen den
aktuellen registrierten Bestand und andere aktive Produktionsreservierungen.

Dieser Auftrag erzeugt ein eigenes echtes Setprojekt. Die erste ausgearbeitete
Karte schlägt dessen erstes Kartengerüst vor; Regeln und Gerüst werden weiterhin
von der tatsächlichen unabhängigen Fachprüfung übernommen. Bis zu dieser
Übernahme wird die erste Ausarbeitung des neuen Projekts seriell geführt;
anschließend können weitere Karten mit derselben geprüften Gerüstbasis parallel
folgen. Originaltext, Werte und Namen stehen verbindlich im gebundenen Setbrief
und den Seeds. Die normale Prüfung und Freigabe der konkreten Kartenfassung
bleibt erhalten.

`basicDesign.production.setId` bindet die normale Registrierung. Der bisherige
eingebaute Wartungsfenster-Projektpfad legt ausdrücklich `maintenance-window`
fest; Originalimporte übernehmen ausschließlich ihre eigene Setbindung.
Ein Zusatzset darf originale und Studio-gebundene CardSpecs gemeinsam führen.
Die normale Studio-Implementierungsanzeige berücksichtigt dabei ausschließlich
die Karten mit einer tatsächlichen `studio:`-Quellenreferenz.

Die Freigabereferenz lautet in `rules.references`
`{source: "project_ruling", reference: "studio:<artifactId>:<artifactHash>"}`.
Eine originale gedruckte Regelquelle kann daneben als `card_text` belegt sein.
Ein unter `card_text` eingetragener `studio:`-Hash wird vom aktuellen
Registrierungsleser nicht als Studiofreigabe ausgewertet. Die Produktion
beauftragt die Quellenart ausdrücklich und meldet dafür
`PRODUCTION_STUDIO_REFERENCE_INVALID` mit Quelldatei, Referenz und erwarteter
Klassifikation. Bei vollständig belegtem SDK-Turn geht dieser behebbar vom
Produzenten verursachte Fehler in den vorhandenen technischen Korrekturlauf:
höchstens zwei Wiedereinreichungen auf demselben Input, Versuch und derselben
Sitzung. Eine neue Kartenfreigabe entsteht dadurch nicht. Befugnisse bleiben
auf den ursprünglichen Produktionsauftrag beschränkt.

Fehlt die bereits registrierte SetSpec im frisch angelegten Produktionscheckout,
übernimmt der Controller deren tatsächliche Datei aus dem Quellcheckout vor
dem ersten Workerstart. Dadurch muss ein Originalkartenimport keine zweite,
widersprechende Definition desselben Zusatzsets erfinden.

Bei fortgeschrittenem `main` führt der Quellabgleich vollständige Autoren- und
Quellbäume über ihre echte gemeinsame Basis zusammen (`git merge-tree`). Das
erhält auch umbenannte Dateien. Generierte Register werden dabei nicht als
manuell zu mischende Autorenquellen behandelt; sie entstehen anschließend aus
dem zusammengeführten Bestand neu. Szenario-Kartenmengen behalten ihren eigenen
semantischen Merge. Bei einem echten Inhaltskonflikt bleiben Autorencheckout
und Hauptcheckout unverändert. `job.json.headMergeConflict` sichert Eingangs-
und Konfliktbäume sowie die betroffenen Pfade; der Auftrag meldet
`PRODUCTION_REBASE_CONFLICT`. Quellenbindung und Prüfung werden nicht umgangen.

Bei `personalImage` besteht die Produktion aus Regelcode samt betroffener KI
und dem geprüften Originalbildimport. Nach den Codeprüfungen und der Übernahme
bindet der Controller das Original über den vorhandenen Card-Image-Importer an
die Collection `personal` des gewählten Quellcheckouts. Die PNG-Summe wird vor
Arbeitsbeginn und vor Übernahme erneut geprüft. Gleiches Bild ist idempotent;
eine abweichende bestehende Bindung führt zu einer konkreten Diagnose. Es
entstehen keine Illustrations-/Layoutaufträge, NETGRID-Bildmanifeste oder
behauptete DE/EN-Neurenderings. Die Oberfläche zeigt das persönliche Originalbild
als eigenen Produktionsschritt. Die vorhandene sprachübergreifende Anzeige des
englischen Originals bleibt Verhalten des normalen Bildspeichers.
Der CSV-Erzeuger schreibt einen unveränderten Zuschnitt als `0,0,0,0`
in `randzuschnittPx` und maskiert CSV-Werte regulär. Der echte Importparser
prüft diese vier Seitenwerte; ein einzelnes `0` ist keine gültige Zuordnung.
Die Produktionsregression prüft den erzeugten CSV-Text mit diesem Parser,
einschließlich Titel mit CSV-Sonderzeichen.
Bei persönlichem Originalbild endet die Produktion mit der Code- und
Bildübernahme. Der Produktionsworktree bleibt für weitere Aufträge erhalten.

Nach einem Desktopupdate kann ein laufendes Studio noch einen inzwischen
entfernten App-Pfad geerbt haben. Bei `PRODUCTION_CODEX_RUNTIME_MISSING` den
aktuellen registrierten Pfad auf Existenz und ausführbare Version prüfen,
das Studio aus dem aktuellen App-Kontext neu starten und nur die betroffene
Produktionsstufe mit ihrer `sessionId` wiederholen. Angenommene Stufen,
Produktionscheckout und Kartenfreigabe bleiben erhalten.

Unbekannte MCP-Methoden wie `server/discover` beantwortet der Produktionsserver
mit JSON-RPC `-32601`. Ein `CallToolResult` ist nur die Antwort auf einen
tatsächlichen Werkzeugaufruf. Ein solches Ergebnis auf einer unbekannten
Protokollmethode verhindert beim aktuellen Codex-Client bereits den Handshake;
der echte stdio-Regressionstest prüft danach die reguläre Initialisierung und
den weiterhin gebundenen Dateizugriff.

Vorhandene Illustrationen und ursprüngliche Prompts werden beim Übernehmen
bytegenau gegen Quelle und Laufzeit geprüft. `*.txt` verwendet gemäß
`.gitattributes` LF. Bei einer reinen Zeilenendenabweichung den unveränderten
Prompttext zuerst gegen den kanonischen Git-Blob prüfen und die betroffene
Quelldatei sowie ihre Produktionskopie auf dessen LF-Bytes bringen. Die
Kollisionsprüfung bleibt bestehen; tatsächliche Text- oder Bildänderungen
brauchen eigene Dateinamen.

Die Vorbereitung ergänzt auch die paketlokalen externen Abhängigkeiten und
Werkzeuge der ausgecheckten Apps und Pakete aus dem installierten Quellprojekt.
Lokale Workspace-Pakete verweisen dabei auf den Produktionscheckout. Die
Bereinigung löst diese Verknüpfungen vor dem Entfernen der Arbeitskopie;
installierte Abhängigkeiten des Hauptprojekts bleiben erhalten.
Die Codeübernahme führt das Kartendelta zuerst mit dem aktuellen Gitstand
zusammen. Nur das daraus entstehende neue Delta wird in die Arbeitskopie
übertragen. Eigene Commits und fremde uncommittete Arbeit bleiben so erhalten;
überlappende Änderungen benötigen weiterhin eine konkrete Zusammenführung.
Bei inzwischen verändertem Quellstand werden die kanonischen Kartenquellen
bei der Wiederaufnahme bereits vor dem Workerstart und erneut vor den
Produktionsprüfungen zusammengeführt. So erreicht ein korrigierter Quellstand
auch eine noch nicht fertig geprüfte Arbeitskopie. Importindex, Capability-Register
und KI-Hints entstehen aus diesem gemeinsamen Stand neu; bestehende
Capability-Slots beginnen beim aktuellen Gitstand. Die Szenarioliste erhält
unabhängige Einträge und Kartenmengen durch eine strukturelle Dreiwegeprüfung;
widersprüchliche Aussagen scheitern sichtbar. Private Checkout-Vorbereitung
und Modellarbeit laufen außerhalb des gemeinsamen Übernahmeplatzes parallel.
Der Controller führt die angegebenen Prüfungen im tatsächlich zusammengeführten
Projektstand aus. Prüfung und Übernahme sind innerhalb eines Controllers je
Quellrepository seriell. Schreibt ein anderer Controller den Quellbranch oder
die ausführbare Arbeitskopie während der Prüfungen fort, führt derselbe
Produktionslauf erneut zusammen und prüft diesen aktuellen Stand.
`PRODUCTION_SOURCE_HEAD_CHANGED` verhindert, dass der Übernahmepfad vorher
einen Patch gegen eine inzwischen ungeprüfte Basis anwendet. Dafür entsteht
weder ein neuer Modellversuch noch eine zusätzliche Kartenfreigabe.
`PRODUCTION_SOURCE_TREE_CHANGED` unterscheidet den fortgeschriebenen
Arbeitsbaum von einem veränderten Index oder fremden Gitlock; solche anderen
Eingriffe werden weiterhin als konkrete Sperren ausgewiesen.
Die laufende Prüfung und ein belegter Übernahmeplatz erscheinen als Aktivität.
Auch die Git-Lese- und Zusammenführungsphase der Codeübernahme läuft
asynchron: Dateiaufzählung, Blobvergleich und temporäre Indexbäume dürfen
den Controller-Heartbeat nicht blockieren. Unmittelbar vor der Veröffentlichung
wird die gebundene Freigabe erneut geprüft. Die abschließenden geprüften
Dateiänderungen und der Commit bleiben ein zusammenhängender synchroner
Abschnitt. Das Kartendelta wird getrennt mit `HEAD`, Arbeitskopie und dem
vorhandenen Gitindex zusammengeführt. Unabhängige vorgemerkte Änderungen,
auch andere Abschnitte derselben Datei, bleiben vorgemerkt und gehören nicht
zum Kartencommit. Ein kurz gehaltener Indexlock und die erneute Prüfung von
`HEAD` und ursprünglichem Index schützen die Veröffentlichung. Tatsächliche
Überlappungen sowie Änderungen an geprüften Quellen oder sonstigen
Indexinhalten scheitern sichtbar;
ein lediglich belegter Index außerhalb des Kartendeltas ist keine Sperre.
Ein während der Prüfungen fortgeschriebener, vom Kartendelta unabhängiger
Activity-Commit wird in den Veröffentlichungskopf übernommen. Alle übrigen
Indexeinträge einschließlich Flags müssen identisch bleiben; die betroffenen
Activity-Pfade müssen vorher und nachher ihrem jeweiligen HEAD entsprechen.
Der Kartencommit erhält dadurch auch umbenannte Activities unverändert.
Änderungen an anderen Quellpfaden bleiben eine sichtbare Sperre.
`sourceIntegration.publication` benennt den tatsächlichen Veröffentlichungskopf,
seinen Commitbaum und die übernommenen Activity-Pfade; der ursprünglich
geprüfte Quellbaum bleibt als Prüfbeleg erhalten.
Die Sperrprüfung vergleicht vorgemerkte Dateiinhalte und Indexflags;
eine reine Git-Indexauffrischung ohne geänderte Absicht entwertet die
Zusammenführung nicht.

Bei einer manuellen Wiederaufnahme nach einem kanonischen Quellenkonflikt
werden ursprünglicher Autorenbaum, alter Basisstand, aktueller Gitstand und
Konfliktdateien vollständig gebunden erhalten. Eine aufgelöste Einzeldatei
allein aktualisiert die Auftragsbasis nicht: Erst die vollständige
Dreiwegezusammenführung und das gebundene Fortschreiben des privaten
Produktionscheckouts verhindern dieselbe Konfliktschleife beim nächsten Start.
Offene Konflikte dürfen dem Kartenworker in diesem privaten Checkout mit den
konkreten Eingängen übergeben werden. Nach ihrer Auflösung entstehen Register
und Hints neu; die regulären Produktionsprüfungen bleiben erforderlich.
Eine solche Vorbereitung ist noch keine angenommene Kartenumsetzung.

Enthält die Hauptarbeitskopie weitere uncommittete Quellen, wird zusätzlich
eine separate, gebundene Integrationsarbeitskopie innerhalb des
Produktionscheckouts aufgebaut. Sie enthält die aktuellen ausführbaren
Hauptquellen, betroffene Dokumente und das Kartendelta.
Die Prüfkopie besitzt eigene Git-Metadaten und einen eigenen Index mit dem
geprüften Quellbaum. Git-basierte Gates sehen dadurch auch neue Kartendateien
in genau dieser Kopie. Bestehende Git-Objekte sind lokal lesbar; Hauptindex
und Hauptrefs werden dadurch nicht verändert. Globale Git-Umgebungsvariablen
werden nicht gesetzt, damit Tests mit eigenen Git-Fixtures isoliert bleiben.
Bildmanifest-JSONs werden einschließlich unversionierter aktueller Familien
aus derselben Hauptarbeitskopie gebunden; Bilddateien bleiben beim vorhandenen
Assetstand. Lokale Produktionskopien unter `data/local/` sind von der
Vitest-Discovery ausgeschlossen, damit ein kanonischer Testlauf keine Tests
der getrennt geprüften Integrationskopie mit ausführt. Die eigenen Dateien
bleiben der alleinige Inhalt des Kartencommits; fremde Änderungen bleiben
in der Hauptarbeitskopie beziehungsweise ihrem Index erhalten. Kartenregister
und KI-Hints entstehen aus den zusammengeführten Autorenquellen neu, statt
generierte Zeilen gegeneinander zu mergen. Die Szenarioliste verwendet
dieselbe strukturelle Dreiwegeprüfung wie die kanonische Codevorbereitung.

Konflikte mit der tatsächlichen Hauptarbeitskopie werden in dieser privaten Kopie als
diff3-Konflikte vorgelegt. `PRODUCTION_SOURCE_CONFLICT` hält die Übernahme
an; eine neue ausdrücklich gebundene Wiederaufnahme erhält Pfad, Quellen-
und Baumhashes sowie Konfliktdateien unter
`basicDesign.production.sourceIntegration`. Das ist eine neue Arbeitsgrundlage,
keine technische Umdeutung einer alten Autorenantwort. Der Worker verbindet
beide Änderungsabsichten in den benannten Dateien; die ursprüngliche
Kartenumsetzung wird dabei nicht durch die Hauptarbeitskopie ersetzt.
`conflictFiles` benennt markierte Textkonflikte. Nachgewiesene Mergefehler wie
doppelte Imports dürfen ebenso in den übrigen bereits gebundenen `files`
ursächlich behoben werden. Das gehört zum bestehenden Umsetzungsauftrag und
benötigt keine zusätzliche Freigabe. Unabhängige Quellen außerhalb dieses
Umfangs bleiben unverändert; der Controller prüft die tatsächliche Dateimenge.
Nicht beauftragte Änderungen werden vor der Prüfung abgewiesen.
Fortschritt der Quellen wird mit der gespeicherten Auflösung über die echte
gemeinsame Basis zusammengeführt, auch innerhalb einer Kartendatei. Die
Auflösung bleibt dabei erhalten; echte neue Konflikte werden als solche
vorgelegt. Autorenfortschritt wird gegen den tatsächlichen Rebase geprüft;
zusätzliche Autorenkorrekturen müssen bereits in der gebundenen Auflösung
enthalten sein. Andernfalls bleibt `PRODUCTION_SOURCE_INTEGRATION_CHANGED`
eine sichtbare Sperre. Szenarien behalten ihren strukturellen Merge;
Register werden aus den aktuellen Quellen erzeugt. Reine Indexbäume verwenden
`reset --no-refresh`, um keine sachlich unbeteiligte Hauptarbeitskopie für
Statdaten einzulesen. Zusätzliche Quellen außerhalb des Auftrags werden nicht
übernommen.

Vor der Veröffentlichung laufen alle angegebenen fokussierten Prüfungen auf
der tatsächlichen Zusammenführung. Unmittelbar vor Testbeginn werden
Quellcommit und tatsächlicher Arbeitsquellbaum nochmals gebunden geprüft.
Quellenänderungen während der Vorbereitung lösen bereits an dieser Stelle
eine neue Zusammenführung aus. Die Prüfungen beginnen auf dem aktuellen Stand.
Eine zusätzliche Wiederholung auf einem
anderen Autorenstand ersetzt diese Prüfung nicht. Fehlgeschlagene Prüfungen
verhindern jede Übernahme; fortgeschriebene Quellen werden erneut zusammengeführt
und geprüft. Das Produktionsergebnis bindet den tatsächlichen Prüfstand
mit `sourceIntegration` an Quellcommit, Quellbaum, geprüften Baum
und aufgelöste Konfliktdateien. Nach erfolgreicher Übernahme werden die
separate Arbeitskopie und ihre Abhängigkeitsverknüpfungen entfernt.
Bereits übernommene Dateien werden anhand ihrer Git-Blobs erkannt, auch
neu hinzugefügte Dateien. Eine Wiederholung prüft die tatsächliche CardSpec
im Quellprojekt und führt die angegebenen Prüfungen auch für bereits
übernommenen Code im aktuellen Integrationsstand aus. Derselbe Codestand
benötigt keinen neuen Commit; ausgewiesene Prüfungen bleiben tatsächlich
ausgeführte Prüfungen.
Unveränderte Store-Transaktionen schreiben den gesamten Arbeitszustand nicht
erneut. Metadatenänderungen bleiben atomar; tatsächliche Zustandsänderungen
und reine Ereignisrevisionen werden weiterhin dauerhaft gespeichert. Die
vollständige Ansicht liest den Grunddesignbestand einmal je Projektion.
Transaktionen ab einer Sekunde melden `STUDIO_SYNC_TRANSACTION_SLOW` mit
Laufzeit, Prozess, technischem Aufrufpfad und Heapgröße im lokalen
Controllerprotokoll. Normale Datenänderungen benötigen weiterhin eine frische
Controllerbindung. Ein verspäteter Heartbeat darf unter derselben exklusiven
SQLite-Sperre die unverändert eigene Generation erneuern; so sperrt eine
kurze Unterbrechung denselben Controller nicht dauerhaft aus. Hat bereits ein
Nachfolger übernommen, scheitert auch dieser Heartbeat an der Generation.
Jede gültig begonnene eigene Transaktion erneuert die unveränderte Bindung
nach ihren Zustands- und Ereignisschreibvorgängen unmittelbar vor dem Commit.
Eine langsame Speicherung lässt dadurch keine bereits abgelaufene eigene
Lease zurück. Eine ausdrücklich geschriebene Freigabe, insbesondere beim
Schließen, bleibt erhalten. Regressionen simulieren lange SQLite-Schreibvorgänge
und prüfen anschließend eigene Fortsetzung, konkurrierende Übernahme und
sofortige Übernahme nach dem Schließen.
Die Ablaufgrenze für konkurrierende Übernahme und normale Mutationen bleibt
unverändert.
Der Prüfumfang folgt `AGENTS.md`. Nachweislich unveränderte Fehler außerhalb
der Kartenänderung in zusätzlich ausgeführten breiten Checks werden separat
berichtet und blockieren keine vollständig bestandene fokussierte Prüfung.

Eigene Illustrationen entstehen mit dem nativen Bildwerkzeug ohne zusätzlichen
API-Schlüssel. Passende vorhandene Motive und Zuschnitte werden weiterverwendet.
PNG, Prompt und Revisionsbindung werden geprüft und in Studio und Quellprojekt
gesichert. Der vorhandene Renderer liefert die vollständigen deutschen und
englischen Kartenbilder; SHA, Inhalt und Mindestschrift werden geprüft.
Veröffentlichung ergänzt genau diese Karte und erhält andere laufende Arbeit.
Der Controller gleicht dabei den deklarierten Umfang der Bildfamilie mit ihrem
bisherigen Manifest ab und erhöht ihn beim Hinzufügen einer Druckfassung.
Anschließend prüft die gemeinsame Aktivierung alle Familien und Bilddateien,
bevor die Layoutstufe als erfolgreich gilt. Fehler lassen die bisherigen
Laufzeitimporte unverändert. Codeübernahme und Layoutveröffentlichung teilen
denselben Quellprojekt-Lock; sie verändern keine gleichzeitig geprüfte Quelle.
Der Layoutauftrag führt seine Prüfung im Produktionsbericht beziehungsweise
in der gebundenen Layoutdokumentation. Illustrationsmanifeste und deren
`brief`-Felder beschreiben die Illustrationsstufe und bleiben beim Layout
unverändert; ein dort früher vermerkter ausstehender Layoutschritt ist kein
Auftrag, das Bildmanifest nachträglich zu redigieren.
Der gemeinsame Produktionsworktree bleibt nach jeder geprüften Karte für die
folgenden Karten erhalten.

Ein isolierter Durchlauf hat den gesamten Pfad mit tatsächlichen SDK-Aufrufen,
acht vom Controller ausgeführten Engine-/CardSpec-Tests, neuer Illustration,
beiden Kartenlayouts und der lokalen Veröffentlichung geprüft. Die getesteten
Karten sind technische Fixtures; reale Entwürfe wurden dabei nicht freigegeben.
Der reale Durchlauf von zehn freigegebenen Einzelkarten bestätigt geprüften
und lokal integrierten Regelcode, neu erzeugte oder weiterverwendete eigene
Illustrationen und je zwei vollständige Kartenbilder. Automatische Übergänge,
Bildlinks, Abschlussstatus und Kartenpoolzuordnung wurden in Firefox geprüft;
die eigenen Arbeitskopien sind entfernt. Der aktuelle Pool umfasst 65 Karten
und 130 vorhandene DE/EN-Bilddateien mit geprüften SHA-256-Werten.
Ein aktueller grüner Studio-Gesamtlauf ist damit nicht belegt. Der letzte
vollständige Lauf meldete 36 Fehler in separaten Concurrency-/Referenzinput-
Prüfungen; die fokussierten Produktions- und UI-Tests sowie der Typecheck
belegen den hier geprüften Produktionspfad.

Echte Spielserien bleiben eigene Aufträge mit Decks, Seeds, Regel-/KI-Stand und
Ergebnissen aus der Engine. Weder ein Fachbericht noch eine Codeübernahme
behauptet ausgeführte Partien oder eine belegte Balance.

### Diagnose angehaltener Kartenproduktionen

Die offene Umsetzungsliste zeigt den aktuellen Schritt, den Wartegrund und
**Umsetzung fortsetzen** bei angehaltenen oder unterbrochenen Aufträgen direkt
an der eingeklappten Karte. Bei einem belegten Produktionsplatz erscheint
die Karte, die ihn hält. Den aktuellen
Kartenstatus, den zugehörigen Auftrag und seine fehlgeschlagene Aufgabe
gemeinsam in `/api/state` prüfen. Ein aktiver Controller bestätigt keine
Fortsetzung angehaltener Aufträge. Nach dem Ursachenfix folgt die gezielte
Wiederaufnahme über **Umsetzung fortsetzen**; vorhandene Kartenarbeit und
angenommene Fachprüfungen bleiben gebunden erhalten.

`PRODUCTION_INTEGRATION_BUSY` bezeichnet einen gleichzeitig belegten
Indexlock oder einen während der Zusammenführung geänderten Gitstand.
Unabhängige vorgemerkte Arbeit ist zulässig; sie wird nicht mitcommittet.
Ein Registry- oder Hintgeneratorfehler kann aus einer bestehenden anderen
CardSpec stammen. Eine noch uncommittete Korrektur im Hauptcheckout erreicht
die Produktionsbasis nicht. Den korrigierten kanonischen Quellstand zuerst
integrieren; die Wiederaufnahme führt bestehende Kartencheckouts damit zusammen.

`characteristics.strength` verlangt null, `{ "kind": "fixed", "value": 3 }`
oder ein ausdrückliches variables Stärkemodell. Eine bloße Zahl wird mit
`SET_PROJECT_INVALID_CHARACTERISTICS` und dem Feldpfad zurückgewiesen und
kann im selben gebundenen Versuch technisch korrigiert werden. Es gibt keine
stille Umdeutung des Werts. Die ursprüngliche abgewiesene Antwort bleibt im
Einreichungsnachweis beziehungsweise bei gescheitertem Versuch unter
`outputs.value.rejectedSdkSubmission.response` erhalten.

### Steuerung des Durchsatzes

Die Leitung belegt freie Plätze mit voneinander unabhängigen, aktuell
bearbeitbaren Aufgaben. Blockierte Aufgaben halten andere Pakete nicht an.
Prüf- und Rückgabeaufträge dürfen nicht hinter immer neuen Entwürfen
verhungern; umgekehrt ersetzt eine lange Prüfung nicht die weitere
Ideenarbeit. Wiederholter Leerlauf trotz verfügbarer Arbeit ist ein Fehler
der Vergabe und erhält einen konkreten Ursachenfix.

Außerhalb der begrenzten Wiederholungen in der [parallelen Produktion](#parallele-produktion)
lassen die tasklokalen Codes `AGENT_STREAM_ERROR`, `AGENT_TURN_FAILED`,
`INCOMPLETE_AGENT_TURN` und `TASK_TIMEOUT` den betroffenen Auftrag
sichtbar fehlgeschlagen. Seine Originalantwort, Teilantwort und
Verbrauchsnachweise bleiben erhalten. Nur sein Abhängigkeitszweig wartet;
unabhängige Aufgaben, Abnahmen und freigegebener Nachschub laufen weiter.
Ein fehlgeschlagener Abnehmer wird nicht durch einen automatisch neu
erzeugten Prüfer ersetzt. Wiederholung erfolgt ausdrücklich; es gibt keine
stille Annahme, automatische Wiederholung oder neue Arbeitsrunde. Bleiben
ausschließlich lokal blockierte Zweige übrig, zeigt der Lauf den konkreten
Holdgrund und gibt den gemeinsamen Inhaltscheckpoint nicht frei. Unbekannte
Fehler und Integritäts-, Quellen-, Input-, Lease- oder Speicherfehler bleiben
globale Stopgründe. Ein SDK-Abort gilt nur bei exakt nachgewiesenem eigenen
Deadline-Signal mit derselben Ursache als `TASK_TIMEOUT`.

Der Leitstand trennt importierte Ideen, eingereichte Entwürfe, angenommene
Designfassungen, regelgeprüfte Fassungen, Implementierungen und belegte
Partien. Er zeigt laufende Rollen und Sitzungen, wartebereite Arbeit,
Abhängigkeiten, nächste Übergabe, offene Rückgaben und Ereignisse mit klarer
Sortierung. Diese Anzeige ist noch gegen die vollständige Kette zu prüfen;
eine reine Quellenzahl beschreibt keinen Fortschritt des Sets.

Für den beauftragten Setentwurf besteht keine zusätzliche Token- oder
Laufzeitgrenze. Technische Einzelantwortgrenzen bleiben technische Diagnosen.
Die Modellwahl wird an passenden Aufgaben und nachvollziehbaren Ergebnissen
bewertet; eine Modellumstellung ersetzt keine funktionierende Vergabe.

### Technische Einreichungskorrektur und Versionswechsel

Eine formal oder im Befundumfang ungültige Agentenantwort wird mit der
konkreten Diagnose an dieselbe Sitzung zurückgegeben. Auftrag, Inputhash,
Fachquellen und Befugnisse bleiben gleich. Der Controller erlaubt höchstens
zwei technische Korrekturen; sie verbrauchen keine fachlichen
Autorenversuche. Originalantwort, Diagnose und Verbrauch jeder Einreichung
bleiben erhalten. Ein fehlender Quellen-, Ausführungs- oder
Unabhängigkeitsnachweis ist keine Erlaubnis zur technischen Korrektur.

Der Entwurfsauftrag nennt die bestehenden Feldgrenzen einschließlich
12.000 Zeichen pro DesignNotes und 24.000 Zeichen für das gesamte
`proposal.body`-JSON. Der Artefaktvalidator benennt bei Textfehlern Feld,
tatsächliche Länge und Grenze. Ausschließlich die neue, noch nicht
angenommene Autorenhülle wird an ihrer Einreichungsgrenze als korrigierbar
klassifiziert. Dieselben Fehler beim Lesen von Quellen oder gespeicherten
Artefakten werden dadurch nicht zu Agentenfehlern umgedeutet.

Bei Abnahmen bindet das SDK-Ausgabeschema jede Entscheidung an die im
Originalclaim belegten Paare aus Auftrag und Inputhash. Der Server prüft
weiterhin alle Originalinputs, Ergebnisse, Rollen und Sitzungen selbst.
Nur ein falsch zurückgeschriebener Entscheidungshash bei ansonsten vollständig
unverändertem Nachweis erhält `REVIEW_DECISION_HASH_MISMATCH` und gelangt in
den bestehenden Korrekturpfad. Der Server ersetzt keinen Hash und nimmt kein
Ergebnis dadurch an. Ist das Ziel inzwischen neu gebunden, wird der alte
Prüfauftrag veraltet; die aktuelle Fassung benötigt einen neu gebundenen,
unabhängigen Prüfer. Beschädigte Claims, Quellen oder Ergebnisse bleiben
harte Fehler.

Die neue Projektpayload wird erst nach Prüfung ihres gespeicherten
Originalclaims klassifiziert. Dazu gehören Inputhash, aktuelle Quellen,
Rollen und Lease, alle betroffenen Ergebnisse samt vorhandenem Rohantwortnachweis,
Artefakt-/Elternrevisionen sowie unabhängige Autoren- und Prüfersitzungen.
Aktuelle neue Heads oder Hashes werden niemals in einen alten Claim eingesetzt.
Ein neuer Planfehler, ein falsch verfasster Slot-/Elternverweis oder eine
fehlende/falsch kopierte Inhaltsentscheidung erhält erst danach
`PROJECT_PAYLOAD_INVALID`. Dieser Herkunftscode nutzt dieselben höchstens
zwei technischen Korrekturen und dieselbe lokale Erschöpfung. Die bestehenden
Quellen-/Hash-/Zielcodes und `WORK_PLAN_*` werden nicht pauschal reparierbar.
Beschädigte Originale, veränderte Ziele und fehlende Unabhängigkeit bleiben
harte Fehler; eine fachliche Rückgabe wird nicht in eine Annahme umgedeutet.
Das Planerprotokoll nennt die durchgesetzten Grenzen und Muster aus demselben
Owner wie der Planparser, einschließlich Taskkeys, Text- und Kriteriengrenzen.

Nach ausgeschöpften Korrekturen blockiert der einzelne Auftrag mit seinen
Abhängigkeiten. Unabhängige bearbeitbare Aufgaben können weiterlaufen. Eine
Inhaltsannahme erfolgt weiterhin erst durch die unabhängige Rolle und die
unveränderten Gates. Insbesondere darf eine lokale Namensprüfung keinen
globalen Makrobefund schließen; der Input führt die tatsächlich auflösbaren
IssueIDs ausdrücklich auf.

Ein reiner Runtimewechsel kann abgeschlossene theoretische Einreichungen
erhalten, wenn das SourceBundle bytegleich ist und die fachliche
Projektbindung weiterhin passt. Der Quellenzeuge bindet diese Fachquellen;
jedes Ergebnis benötigt zusätzlich seine unveränderte konkrete Rolle aus den
beim Start geladenen Profilen. Ein Modell-/Reasoningwechsel einer anderen
Rolle entwertet deshalb keine unveränderten Fachprüfungen. Ein Wechsel der
eigenen Ergebnisrolle oder ihrer Fachinstruktionen bleibt gesperrt. Das beim
Quellenzeugen gespeicherte Rollenlistenhash bleibt als damaliger Nachweis
unverändert erhalten. Der Controller speichert diese Äquivalenz
separat; ursprüngliche Inputs, Sourcehashes, Antworten und Kartenrevisionen
werden nicht umgeschrieben. Unterbrochene aktive Versuche werden dadurch
nicht wiederbelebt. Ein Review der Studio-Runtime selbst bleibt bei einer
Runtimeänderung veraltet.

Eine unabhängige Inhalts- oder Prüfleistungsrückgabe bindet den nächsten
Auftrag gezielt an die aktuelle nachgewiesene Runtime-, Rollen- und
Kartenfassung und beginnt eine frische Sitzung. Frühere Inputs und Outputs
bleiben unverändert; die zurückgegebenen Revisionen bleiben Vorgänger.
Eine bereits vorliegende Runtimeäquivalenz berechtigt nicht pauschal zur
Wiederverwendung beliebiger gestarteter oder veralteter Versuche.

Oberfläche und Controller werden gemeinsam aus einem geprüften Stand
bereitgestellt. Neue UI-Aufrufe gegen noch fehlende alte Endpunkte ergeben
keinen brauchbaren Zwischenstand. Nach dem kontrollierten Neustart müssen
die tatsächlich verwendeten Karten-, Vorschlags-, Bild- und Nachweisrouten
erfolgreich antworten, bevor die Aktualisierung als übernommen gilt.

### Sichtbare Kartenstände und Bilder

Die Übersicht beginnt mit laufenden Aufträgen, ihren Karten, dem konkreten
Arbeitsziel und belegten Aktivitätszeiten. Danach folgen anstehende Arbeit
und neue fachliche Ergebnisse. Setlinie und globale Laufsteuerung bleiben
über kompakte Knöpfe beziehungsweise aufklappbare Details erreichbar;
große Verwaltungsblöcke stehen nicht vor der eigentlichen Arbeit.

Die Navigation zeigt bei **Übersicht** und **Team & Aufträge** die Gesamtzahl
laufender Aufgaben. **Grunddesign**, **Umsetzung**, **Setlinie** und
**Studioqualität** zeigen ihre jeweiligen laufenden Aufgaben als kleine Zahl;
auch `0` bleibt sichtbar. Ein kurzer Hinweis über dem Menü und die Tooltips
benennen die Bedeutung. Grunddesign-Perspektiven und Zusammenführung
zählen zum Grunddesign, Ausarbeitung, Fachprüfung und Produktion zur Umsetzung.
Setprojektaufgaben zählen zur Setlinie, Studioqualitätsaufgaben zur Studioqualität.
Eingeplante Aufgaben und Kartenanzahlen zählen nicht als Aktivität.
Die Zahlen folgen jedem Live-Refresh. Ohne bestätigte Verbindung und aktiven
Controller erscheint `–` mit entsprechendem Hinweis statt einer Aktivitätszahl.

**Oberfläche neu laden** lädt das gesamte Browserdokument einschließlich
JavaScript und CSS erneut. Die automatische Aktualisierung der Arbeitsdaten
ist davon getrennt. Ein bereits geöffnetes Dokument benötigt nach einer
neuen UI-Veröffentlichung einmal einen vollständigen Reload, bevor dessen
neuer Buttonhandler verfügbar ist.

Befehlsbestätigung und Ereignisstream melden die jeweilige Studiorevision.
Die Oberfläche bündelt beide Signale in einem laufenden Abruf von
`/api/state` und liest erneut, wenn danach noch eine neuere Revision fehlt.
Der Arbeitsstand führt abgeschlossene Aufträge in `basicDesignOrders`.
Bei einer langsamen Freigabe zwischen Befehlsbestätigung und Anzeige
unterscheiden. Lange synchrone Worker-Übernahmen (`StudioStore.claim`)
können gleichzeitig eintreffende HTTP-Anfragen verzögern. Dauer und Phasen
stehen als `STUDIO_SYNC_TRANSACTION_SLOW` im Controller-Fehlerlog.

Nach einer unterbrochenen Live-Verbindung stellt der Client Sitzung und
CSRF-Kennung erneut über den bestehenden Sitzungsendpunkt her und öffnet
anschließend einen neuen Ereignisstream. Ein einzelner Wiederverbindungsweg
staffelt fehlgeschlagene Versuche von einer bis höchstens 15 Sekunden zurück.
Antworten und Leseanfragen der vorherigen Verbindung dürfen den neuen Stand
nicht überschreiben. Bis zur bestätigten aktuellen Antwort bleibt die
Anzeige als veraltet gekennzeichnet und Schreiben gesperrt. Unterbrochene
Schreibbefehle werden dadurch nicht automatisch wiederholt.
Verspätete Fehlerantworten eines alten Schreibbefehls dürfen eine inzwischen
bestätigte neue Verbindung oder deren CSRF-Kennung nicht entwerten; der
Ausgang des alten Befehls bleibt davon getrennt sichtbar.

Beim Verlassen der Seite wird der Stream geschlossen; die Rückkehr aus dem
mobilen Seitenzwischenspeicher eröffnet die Verbindung erneut. Eine nach
einem Controllerneustart ungültige Sitzung erfordert damit keinen manuellen
Reload des schon aktuellen Clients.

**Karten** öffnet den regulären Kartenpool mit Suche sowie Seiten- und
Typfilter. Seine Anzahl stammt aus `/api/card-implementations`, nicht aus
der Belegung des Setgerüsts. Die Übersicht verlinkt **Entwürfe** ins
Grunddesign und **In Umsetzung** in die Umsetzung. Beide Zahlen verwenden
dieselbe Einteilung des gemeinsamen Kartenbestands wie die jeweiligen
Arbeitsansichten; abgeschlossene Umsetzungen zählen nicht als offene Arbeit.
Die einmalig importierten Vorentwürfe bleiben Anregungsquellen für Aufträge
und bilden keinen eigenen Bestand in der normalen Kartenübersicht.

Die Belegung des Setgerüsts und seine übernommenen Entwurfsfassungen stehen
unter **Setlinie**. Übernahme eines Entwurfs, reguläre Verfügbarkeit und
bestandene Prüfungen sind verschiedene Aussagen. Poolkacheln kennzeichnen
Abweichungen des angezeigten Studioentwurfs von der regulären Umsetzung.
Die Kartenakte enthält Bilder, Fassungsvergleich und Prüf-/Spielnachweise;
technische Zusatzfehler erscheinen außerdem unter **Technische Hinweise**.
Ein nicht lesbarer Kartenpool erscheint als Fehler, niemals als leere Liste.
Fehlende Nachweise bleiben offen. Wenige Pilotpartien heißen nicht Endtest
oder Balancefreigabe. Frühere Nachweise werden mit ihrem ursprünglichen
Fassungsbezug angezeigt und einer neuen Revision nicht pauschal angerechnet.

Wird eine frühere Testsetquelle entfernt, darf ihre alte Bindung den aktiven
Nachweisbestand nicht weiter beanspruchen. Der vollständige Originaleintrag
bleibt bei den zugehörigen lokalen Spielberichten unter `docs/Berichte/`;
aus dem aktiven Manifest wird nur dieser nicht mehr auflösbare Verweis
entfernt. Verbleibende Einträge müssen weiterhin die unveränderte strikte
Prüfung bestehen. Alte Spiele werden nicht an neue CardSpecs umgebunden.

Der lokale Vertrag `netgrid.set-design-external-evidence.v2` zeigt native
Engine- und KI-Prüfungen unabhängig von Partien. `games: null` bedeutet, dass
noch keine gespielten Partien belegt sind. Ein abgeschlossener Spielnachweis
benötigt positive Kandidatenspielzahlen sowie Quellenhash, Paarungen und
Replayzahlen. Die gespeicherte Entwurfsrevision wird zusätzlich gegen die
hashgebundene CardSpec geprüft: Definition-ID, Seite, Typ, gedruckter Header,
DE/EN-Texte und `studio:<artifactId>:<artifactHash>`-Provenienz müssen passen.
Die CardSpec muss ausdrücklich `publication.status: "active"` deklarieren;
fehlende, deaktivierte oder nur redaktionell experimentelle Quellen belegen
keine aktive Testsetumsetzung.
Diese Prüfung liest belegbare AST-Literale; sie führt keine CardSpec oder
Engine aus und ersetzt keinen ausgeführten Regeltest.

### Bekannte offene Anzeige- und Nachweispunkte

Die laufende Instanz wurde am 29.11.2026 gegen ihre lesenden API-Routen und
den tatsächlich gestarteten Studio-Checkout geprüft. Zwei Punkte bleiben
offen:

- Der Lauf `34ad5782-46b0-4567-ab6b-00d1456fdd63` steht nach dem
  Planerfehler `AGENT_STREAM_ERROR / max_output_tokens` noch auf `running`.
  Seit 14:04 Uhr gibt es dort keinen laufenden Auftrag. Der Controller
  bleibt erreichbar; das Ereignis `run.worker_blocked` hält die Ursache
  fest. Der aktuelle Claimpfad belässt bei ausschließlich lokalen
  Workerblockaden den Laufstatus unverändert. Die Anzeige `Lauf aktiv`
  braucht für diesen Fall eine sichtbare Unterscheidung zwischen
  ausführbarer Arbeit und Warten auf Klärung. Ein voller Setbestand
  erledigt den fehlgeschlagenen Planungsauftrag nicht automatisch.
- `/api/card-evidence` liefert `CARD_EVIDENCE_INVALID`, weil zwei ältere
  direkte Testset-Nachweise noch entfernte Quellpfade für Service Retainer
  und Pressure Valve lesen. Der gemeinsame Dateileser bezeichnet den
  fehlenden CardSpec-Pfad irreführend als nicht lesbare Bildquelle. Die
  separaten Routen `/api/card-implementations` und `/api/card-previews`
  liefern erfolgreich 60 reguläre Implementierungen und 120 DE/EN-Bilder.
  Die Ursache liegt im alten Nachweisbezug und seiner Fehlerdiagnose.
  Eine Korrektur muss die konkreten veralteten Bindungen behandeln und
  Dateiart sowie Pfad korrekt ausweisen; alte Prüfungen bleiben an ihren
  geprüften Stand gebunden. Die rote Meldung belegt keinen Ausfall der
  regulären Kartenbilder.

Der offene Befundzähler summiert gespeicherte `issue.open`-Werte und prüft
deren Aussage nicht selbst erneut gegen den heutigen Kartenstand.
Historische Hinweise wie ein damals fehlendes Titelpaar dürfen deshalb
nicht als bestätigte aktuelle Kartenfehler gelesen werden. Ihre fachliche
Klärung bleibt vom technischen Laufstatus und den Quellenfehlern getrennt.

Der ausführbare lokale Spieltestadapter ist
`scripts/run-set-design-playtest.ts`. Sein Auftrag
`netgrid.set-design-playtest-assignment.v2` hält jedes vollständige Deck
einmal unter `decks`; Varianten verweisen mit `runnerDeckId` und
`corpDeckId` darauf. Damit können Testkarten auf beiden Seiten geprüft und
unveränderte Gegnerdecks geteilt werden. Fehlende, seitenfalsche, doppelte
oder unbenutzte Deckbindungen werden abgelehnt. Jede Partie, jeder
Actorinput und jeder Registryeintrag ist an die exakten Decksnapshots und
den archivierten Quellstand gebunden. Der Bericht ordnet Paarung, Variante
und beide Deck-IDs mit Hashes ausdrücklich zu. Tatsächliche Kartennutzung
und bloße Deckanwesenheit bleiben getrennte Nachweise.

Der Quellabschluss umfasst auch zur Laufzeit importierte Werkzeuge außerhalb
der Paketwurzeln, insbesondere den nativen CardSpec-Hintbuilder
`scripts/lib/card-spec-ai-hint-artifact-builder.ts` in den Standardroots.
Ein Harness benennt seine zusätzlich ausgeführten Producer ausdrücklich als
`requiredRuntimeFiles` bei `verifySourceManifest`. Die Prüfung verlangt deren
exakte Pfade in den gehashten Manifestdateien und verwirft eine ausgelassene
Quelle vor dem Start. Ein an sich gültiges Teilsnapshot-Inventar ersetzt
diesen Nachweis nicht. Quelle, physisches Archiv, Assignment, Preflight und
Startentry müssen nach einer Änderung gemeinsam neu gebunden werden;
ursprüngliche fehlgeschlagene Belege bleiben getrennt erhalten.

Illustrationen beginnen parallel, sobald Motiv und grobe Funktion tragfähig
sind. Zahlen und kleinere Regeländerungen erfordern nicht automatisch ein
neues Bild; eine wesentliche Motivänderung benötigt eine erneute Prüfung.
Bildkandidaten erscheinen bei ihrer Karte mit Namen, DE/EN-Text,
Motivbeschreibung, Bezugsfassung und Entwurfsstatus. Mehrere Kandidaten sind
vergleichbar; eine endgültige Auswahl oder Assetfreigabe wird nicht erfunden.
Illustration, Rahmen und gesetzter Text bleiben getrennte Quellen.

Im Chat werden standardmäßig nur Bildstatus und Ergebnisse gemeldet.
Bilder werden dort ausschließlich auf ausdrücklichen Wunsch angezeigt.
Projektdateien und die Kartenansicht des Studios führen die Bilddarstellung.

## Prüfungen

Im eigenständigen Werkzeugverzeichnis:

```powershell
npm run typecheck
npm test
node --check web/app.js
npm audit --omit=dev
```

Die Tests prüfen Persistenz, konkurrierende Controller, Claim-Fencing,
Idempotenz, Eingaberevisionen, Abhängigkeiten, Wiederaufnahme,
Reviewrückgaben, globale Setprüfung, Budgetgrenzen und die HTTP-
Verwaltungsgrenze einschließlich unverändertem UTF-8.

Prüfstand des gemeinsamen Kartenbestands vom 30.11.2026: 22 fokussierte
Grunddesignprüfungen einschließlich Firefox-Ablauf sind grün, ebenso der
vollständige Tool-Typecheck. Sie decken überlappende Aufträge, Kartenverlauf,
gezielte Chatbefehle, unveränderte übrige Freigaben und die ausdrückliche
Bestandsbereinigung ab. Der breite Studiolauf enthält weiterhin 36 Fehler in
älteren Leistungsabnahme-, Quelldrift- und Referenzinputpfaden. Die beiden
betroffenen Testdateien wurden im unveränderten Ausgangsstand `b751cad08`
mit denselben 36 fehlschlagenden Testnamen gegengeprüft. Sie bleiben offen;
ein vollständig grünes Studiogate ist damit nicht belegt.

Ein echter SDK- und Firefox-Durchlauf ergänzt diese Prüfungen. Er ist
Review-Evidence für das Studio und keine Balance- oder Spielevidence für
die entworfenen Karten. Engine- und produktive KI-Gates sind erst bei
entsprechenden Änderungen erforderlich.

## Unabhängig freigegebener Arbeitsvorrat

Ein größerer angenommener Slotbestand erhält ein dauerhaft gespeichertes
Vorratsprogramm, sobald mindestens drei unabhängige freie Kartenpakete übrig
sind. Bereits kanonische Karten und Ziele der laufenden normalen Planarbeit
werden nicht erneut beansprucht. Der Koordinator prüft die ausdrücklich
aufgezählten Zielpakete und festen Design-/Fachreviewtemplates; eine andere
Rolle und Sitzung nimmt dieses konkrete Programm unabhängig an. Die
Programmannahme ersetzt keine Karten-, Spiel- oder Balanceprüfung.

Das Programm bindet Projekt, Setbrief, semantische Quellen, konkrete
Gerüstrevision, Slothashes und Templatehash. Jedes Autorenpaket führt ein bis
drei Karten derselben Seite und desselben technischen Typs. Mindestens drei
Pakete beteiligen alle drei Designerperspektiven. Ein Quellen-/Slotwechsel
invalidiert die alte Freigabe sichtbar; historische Inputs, Revisionen und
Sitzungsbindungen werden nicht umgeschrieben.

Der Controller füllt aus dem angenommenen Programm höchstens sechs offene
Kartenpakete einschließlich bestehender Autorenarbeit. Jedes Paket erhält
den Autorenauftrag und explizit abhängige Regel-/DEEN-, Namens- und
theoretische Balanceprüfungen. Vergabe und Paketcursor werden atomar im
bestehenden Store gespeichert. Neustart oder wiederholter Tick erzeugen
keinen zweiten Zielclaim. Die endliche interne Auftragsreserve folgt den
explizit freigegebenen Paketen einschließlich begrenzter Rückgaben; sie ist
keine zusätzliche Tokenfreigabe und erweitert den Kartenpool nicht.

Konkrete Autorenrückgaben haben Vorrang. Unabhängige Inhaltsabnahmen werden vor neu
bereiten Ideen erzeugt; direkt übernommene Fachreviews stehen ebenfalls vor weiteren neuen
Autorenjobs. Ein Paket gibt seinen Pufferplatz erst frei, wenn die
Autorenleistung unabhängig angenommen und alle drei Fachprüfungen mit gültiger Originalbindung übernommen wurden
und die Fachurteile jeweils `pass` lauten. Dies setzt noch keinen
kanonischen Inhaltscommit voraus.

Ein `revise` der Vorrats-Fachprüfung benötigt die ausdrückliche gebundene
Inhaltsrückgabe `design_revision_returns` mit Revisions-, Hash- und
Autoreninputbindung. Erst nach unabhängiger Annahme der Fachprüfungen wird
diese Rückgabe protokolliert, der frühere pending Commit entfernt und
dasselbe Autorenpaket priorisiert überarbeitet. Die Nachfolger prüfen die
neuen Revisionshashes; ursprüngliche Inputs und Ergebnisse bleiben erhalten.
`blocked` und `not_evaluated` sind sichtbare Nachweis-Holds, keine
Autorenfehler oder positiven Paketabschlüsse. Andere freigegebene Pakete
dürfen weiterarbeiten.

Nach Beschaffung einer fehlenden Prüfgrundlage kann die Studioleitung genau
die betroffene, unabhängig angenommene gezielte Fachprüfung über `retry`
mit ausdrücklichem `leadReason` neu beauftragen. Der nächste Input bindet
diese neue Quellenbegründung, den bisherigen Inputhash und den nächsten
Versuch; eine frische Sitzung prüft die unveränderten Kartenfassungen.
Originale, unabhängige Annahme, Eltern, Slots, Quellen und Rollen werden
vorher erneut geprüft. Angenommene `pass`- oder `revise`-Ergebnisse sind über
diesen Weg nicht wiederholbar. Es entstehen weder eine Autorenrückgabe noch
eine automatische Wiederholung. Der Hold endet erst nach neuer tatsächlich
angenommener Fachprüfung mit geeignetem Urteil.

Eine wartende globale Setprüfung sperrt die übrigen freigegebenen
Entwurfspakete nicht. Sie startet mit dem dann tatsächlich vollständig
gebundenen Prüfstand, nachdem die unabhängige Paketarbeit abgeschlossen
ist. Ein bereits gestarteter globaler Auftrag erhält keine nachträglich
untergeschobenen Vorschläge: Sein Checkpoint wird regulär abgeschlossen;
ein inzwischen angenommenes Vorratsprogramm startet danach im nächsten
Arbeitsblock ohne erneute allgemeine Planungsrunde. Kanonische Inhalte
werden weiterhin ausschließlich am kontrollierten gemeinsamen Checkpoint
übernommen.

Für Projektarbeitsblöcke besitzt der Projektplan den globalen Prüfauftrag;
fehlt er im angenommenen Plan, legt der Controller genau einen gebundenen
Projekt-Pflichtprüfer an. Der generische Makroreview manueller Runden wird
in Projektläufen nicht zusätzlich erzeugt. Die Bereitschaft verlangt alle
zugeteilten Fachprüfungen und Vorratspakete; der Claim bindet den aktuellen
vollständigen kanonischen Bestand samt Vorschlägen und gezielter
Fachreviewabdeckung, ohne sämtliche Vollberichte als neue Dependencies
zu duplizieren. Vorhandene gültige Readerinputs bleiben unverändert.

Ein bereits fehlgeschlagener ungeplanter Makro-Doppelauftrag wird nur beim
ausdrücklichen Projektstart und nach Beweis des unabhängig angenommenen
Plans, beider unveränderter Originalclaims und desselben vollständigen
aktuellen Setstands als `PROJECT_REVIEW_SUPERSEDED` markiert. Der geplante
Prüfer muss tatsächlich laufen oder sein Ergebnis vorgelegt haben.
Originalfehler, Inputs und Outputs bleiben erhalten; es gibt weder eine
Ergebnisannahme noch einen Retry dieses ersetzten Zweigs. Fehlende oder
geänderte Belege sowie Fehler des tatsächlich geplanten Pflichtprüfers
bleiben geschlossen gesperrt.

Ein unabhängig zurückgegebener Koordinatorplan wird bei der normalen
Überarbeitung als `returnedPlan` aus dem unveränderten SQL-Original erneut
bereitgestellt. Task, Versuch, Input- und Ergebnishash sowie die tatsächliche
unabhängige Leistungs- und Planrückgabe müssen übereinstimmen. Die frühere
Leitungsbegründung ist ausschließlich historischer Auftragskontext;
aktuelles `feedback` bleibt getrennt und es entsteht keine neue
Retryfreigabe. Fehlende oder veränderte Originale sperren vor der nächsten
Vergabe. Der gebundene Quellenleser stellt diese Originale vollständig
bereit; der Worker liest sie am jeweils benötigten Quellenpfad.

Eine ausdrückliche neue Studioleitungsentscheidung darf über `retry` mit
`leadReason` auch einen noch ungeclaimten, unabhängig zurückgegebenen
wartenden Koordinatorplan neu binden. Vorher werden dessen tatsächliche
Original- und Readerbindungen geprüft. Der Versuchszähler, die Rückgabe und
alle Originale bleiben erhalten; erst der nächste Claim erhöht den Versuch.
Eine bereits wartende Leitungsbindung wird nicht überschrieben. Andere
wartende oder laufende Aufgaben erhalten diese Ausnahme nicht.

Der SDK-Prompt enthält einen Aufgabenbrief und verweist auf den vollständigen
unveränderten AgentInput. Der Adapter materialisiert genau diesen Claim unter
`data/local/set-design-studio/sdk-input-sources/<inputHash>.json`, validiert
seinen Selbsthash und bindet die Dateibytes zusätzlich per SHA256. Bereits
vorhandene abweichende Bytes werden nicht überschrieben. SQL-Input,
Claimhash, Rohkorrekturen und innere Originalinputs bleiben unverändert.

Der erforderliche lokale stdio-MCP-Server `netgrid_bound_input` kann nur
diese eine beim Start gebundene Datei lesen. Er rekonstruiert und validiert
die inneren Originalinputs deterministisch mit dem bestehenden
Tabellen-/Referenzcodec. Die zwei Werkzeuge `describe_input` und `read_input`
liefern den aktuellen Claim oder ausdrücklich gebundene `reviewOf`-Originale
an exakten JSON-Pfaden. Jeder Abschnitt weist aktuelle und ursprüngliche
Auftrags-/Inputidentität sowie seinen Hash aus. Containerindizes sind mit
`nextStart` paginiert; Texte mit `nextOffset` in ausdrücklich benannten
UTF-16-Codeeinheiten. Kein Inhalt wird still abgeschnitten.
Für kompakte Arraytabellen liefert `read_input` mit `start` und `count`
(1 bis 100) echte Werte statt eines Containerindex. `nextStart` führt zur
nächsten Seite; die Seiten behalten die vollständige Quellenbindung.
Eine Werteseite über 16.000 JSON-Zeichen scheitert mit einer konkreten
Diagnose und muss kleiner oder an einem gezielteren Kindpfad gelesen werden.
Große Tabellen werden so seitenweise gelesen, ohne Hunderte gleichzeitige
Einzelaufrufe für ihre Zeilen zu starten.

Der Worker prüft fachliche Leistung und Quellen. Hashberechnung und
Originalrekonstruktion sind Aufgaben des deterministischen Quellenlesers.
Dieser besitzt keine allgemeinen Datei-, Shell-, Schreib-, Ausführungs-
oder Netzwerkwerkzeuge. Andere MCP-Server bleiben deaktiviert; der Adapter
weist fremde Werkzeugaufrufe in jeder Streamphase zurück. Der ausführbare
Quellenserver gehört zum Runtime-Fingerprint. Eine bereits automatisch
gekürzte oder mit dem alten Transport gescheiterte Sitzung wird nach einer
Reparatur nicht fortgesetzt: Ein ausdrücklicher Retry bindet einen neuen
Versuch mit neuer Sitzung und erhält die Originale.

Reine Autorenhinweise werden nur an strukturierte Autoren geroutet; deren
Originalaufträge bleiben in der Abnahme vollständig lesbar. Die beobachtete
SDK-Promptgrenze beträgt 1.048.576 Zeichen. Ein weiterhin zu großer
Aufgabenbrief scheitert vor dem SDK-Turn mit `AGENT_INPUT_TOO_LARGE`; diese
Zeichengrenze ist kein Nachweis, dass ein Input ins Modellkontextfenster passt.
Dieser konkret bekannte Kapazitätsfehler hält ausschließlich den betroffenen
Zweig und seine Nachfolger an. Unabhängige bereite Aufträge laufen weiter.
Fehler an Transport-, Quellen- oder Inputbindung bleiben harte Stopps.

Der SDK-Adapter gibt vor jedem weiteren Streamereignis eine tatsächliche
Eventloop-Runde frei und beachtet dabei das Abbruchsignal.
Bereits vom Iterator gelieferte Rohantworten und validierte SDK-Verbrauchsdaten
werden vor dieser abbrechbaren Grenze gesichert; die fachliche Annahme und
die Callbacks folgen weiterhin erst danach. Gepufferte
SDK-Ereignisse können sonst ausschließlich über Microtasks abgearbeitet
werden; synchrone Aktivitätsspeicherung verhindert dann rechtzeitige
Heartbeat- und HTTP-Timer. Die Controller-Lease bleibt bei 15 Sekunden,
sämtliche Aktivitätsereignisse werden gespeichert. Ein echter Leaseverlust
bleibt ein Fencingfehler und erlaubt keine nachträgliche Ergebnisübernahme.
