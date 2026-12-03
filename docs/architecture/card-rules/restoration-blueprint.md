# Wiederaufbauplan im Zusatzset Wartungsfenster

Die Implementierung setzt die Rare-Agenda **Wiederaufbauplan / Restoration
Blueprint**, Slot `mw-c04`, Definition `646`, um. Die ursprüngliche Designbindung ist Setfassung 7,
Revision `4f59afb1-372c-45c2-a693-235dbfacfd74`, Hash
`c722c78070cf047c8b6e78df125aa3889789017fc1589d4b276c3a6b94044d33`.
Das lokale Quellenpaket bindet den tatsächlichen Originalautoreninput gesondert;
dessen frühere Kartenfassung ist kein Ersatz für den aktuellen Canonical-Head.
DE/EN-Namen, fehlende Subtitel, 5 Advancement / 2 Punkte,
fehlende Uniqueness, Subtypen und Rarität bleiben erhalten.

## Kartentext und Satz

Die aktuelle CardSpec führt die redaktionell gekürzten, regelgleichen DE-/EN-Texte.
Wertung und Aktivierung stehen in zwei Absätzen. Die Aktionskosten kennzeichnen
bereits die reguläre Hauptzugfähigkeit; eine zusätzliche Zeitfensterzeile wird
nicht gedruckt. Die Engine bindet die Aktivierung weiterhin an `corp_main`.
Die Markerquelle ist die aktivierte Agenda; der Drucktext wiederholt sie bei
den Kosten nicht. Mehrere gewertete Kopien teilen keine Marker.
„Installiere“ setzt die normalen Installationskosten voraus. Das gewöhnliche
Rez-Fenster nach der Installation bleibt auch nach der letzten Aktion offen;
der Drucktext ergänzt dafür keine Rez-Erlaubnis. Das bestehende optionale
Rez-Angebot ist eine Bedienhilfe und verwendet denselben normalen Rez-Builder.
`installPayment: "normal"` und `optionalRez: "normal"` bleiben im Engine-Vertrag
erhalten. Eine Region mit Pflicht-Rez bei Installation ist nur bei bezahlbaren
Kosten ein Ziel, wird bei Installation gerezzt und erhält kein zweites Rez-Angebot.
Wiederaufbaumarker / rebuild counter sowie die zulässigen Zieltypen Node und
Upgrade stehen im gemeinsamen Satz fett;
Zahlen und Selbstbezüge auf die Agenda bleiben regulär.
Die vollständige deutsche Fassung passt mit 33,5 statt 24 Pixeln, die englische
mit 36 statt 27,5 Pixeln in das normale Textfenster. Illustration, gedruckte
Werte und Engine-Fähigkeiten bleiben gleich.

Die aktive normale CardSpec liegt unter
`packages/cards/src/specs/maintenance-window/`. Sie gehört zum zusätzlichen Set
`maintenance-window` / Wartungsfenster und soll regulär in Katalog, Deckbau und
Spiel verfügbar sein. Root bündelt die Setdefinition und generierten
Registrierungen mit den übrigen Setkarten. Dieser Kartenauftrag verändert diese
globalen Listen nicht parallel. Der Native-Testadapter ergänzt nötige lokale
Katalogeinträge, solange der zentrale Integrationsstand hier noch nicht vorliegt;
er verändert keine Ausführung oder KI. Es gibt keine zusätzliche Quarantäne-
oder Freigaberegel für diese Karte.

## Engine-Vertrag

Die vorhandene eigene Wertung `add_counters_on_score` fügt drei öffentliche
`rebuild`-Marker hinzu. Stehlen löst diese Wertung nicht aus. Jede gewertete
Kopie besitzt ihren eigenen endlichen Vorrat.

Die kanonische `corp_main`-Aktivierung bezahlt eine Aktion und einen Marker
aus genau dieser Agenda über den vorhandenen Kostenowner. Der deklarative
Effekt `install_corp_root_from_faceup_archives` hat ausschließlich offene eigene
Assets/Nodes und Upgrades in den eigenen Archives als Ziele. Er berechnet keine
zweite Installationsaktion. Typ, Eigentümer, Controller, Zone, Sichtbarkeit,
Uniqueness, Fortbelegung, Installationsbeschränkungen und normale Kosten bleiben
Engine-Autorität. ICE, Agenden, Operationen, verdeckte Karten und Runfenster
werden nicht zugelassen.

Die normale Aktionsanzeige fasst alle aktuellen Karten-/Fortvarianten pro
Agenda-Kopie zu einem Einstieg zusammen. Dieser öffnet zunächst eine lokale
Kartenauswahl und anschließend die legalen Zielforts. Erst die konkrete
Zielwahl reicht die unveränderte native oder nummerierte LegalAction ein;
Öffnen, Zurück und Abbrechen bezahlen nichts. Eine neue StateVersion schließt
die lokale Auswahl. Es gibt keinen zusätzlichen Pass- oder Abschlussknopf.

`VisibleCard.corpArchivesRootInstallAbilities` beschreibt die vorhandene
Fähigkeit und ihre Aktions-/Creditkosten ausschließlich an eigenen gewerteten
Korp-Agenden. Diese reinen Anzeigedaten bleiben auch ohne aktuelle LegalAction
vorhanden, damit der Einstieg ausgegraut statt verschwunden erscheint. Nur
die aktuellen LegalActions liefern nutzbare Ziele und Aktivierungsrechte;
die UI rekonstruiert keine Legalität aus Kartentext oder Archives-Inhalten.

`installCorpRootCardFromEffect` verwendet denselben normalen Root-Installer wie
eine normale Installation. Regionkosten, verpflichtendes Rez beim Installieren,
Regionsersatz, Fortaktivität, normale Installations-Lifecycle und Doom-RNG bleiben
dort. Aktivierungsquelle und AbilityRef bleiben die Agenda; das Installationsziel
ist separat gebunden. Es werden keine Karten nach HQ umgeschrieben und keine
fiktiven PlayerActions eingereicht.

Die ausgeführte Installation bindet öffentliche Quelle, vormals offen bekanntes
Archives-Ziel, tatsächliches Zielfort und normale Installationskosten an das
Ereignis. Der Installer liefert den tatsächlichen Installationsort auch nach einem
anschließenden Installations-Lifecycle oder Doom-Trash zurück. Die Chronik
nennt diese Installation in DE/EN/FR aus beiden Spielersichten; nachfolgender
Trash oder ein separater Rez bleibt eine eigene Folge.

Bleibt das installierte Ziel ungerezzt im Root, entsteht eine eigene private
Rez-Choice. Ihr versiegeltes Continuation-Objekt bindet die ursprüngliche
Aktivierung, Agenda, Fähigkeit, installiertes Ziel, Definition, Fort und
StateVersion. Ein erschöpfter Markerbestand verhindert diese bereits bezahlte
Fortsetzung nicht. Ablehnen ist zulässig; Rez wird nur mit tatsächlich
bezahlbarer normaler Kostenquote angeboten. Vor Zahlung werden Quelle, Ziel,
Auswahl, Quote, Geld und Zeitpunkt erneut geprüft. Der normale Root-Rez-Builder,
Payment-Owner, Rez-Lifecycle, zusätzliche Kosten und Runner-Reaktionen führen
das Rez aus. Normaler Hauptzug und Effektfenster verwenden denselben Builder.

Der private Installationsbeleg enthält außerdem die normale Engine-Kostenquote
für die konkrete Root-Platzierung. Das ist eine Kostenprojektion, keine
zukünftige LegalAction und kein behauptetes Installationsergebnis. Verpflichtend
gerezzte Installationen, Installations-Lifecycle und aktive Doom-Zufallsfolgen
liefern dafür ausdrücklich keinen vollständigen optionalen Rez-Beleg. Ihre
tatsächliche regelgerechte Installation bleibt ausführbar. Der vorhandene
Root-Rez-Ertragsowner liefert die gebundenen liquiden Ertragsfakten; die KI
berechnet keinen Ersatz aus gedruckten Werten.

## KI-Vertrag

Die aktuelle kanonische Fähigkeit wird nur mit übereinstimmender Action-,
Payload-, AbilityRef-, Capability-, Quellen-, Ziel- und StateVersion-Bindung als
`corp.restore_root` projiziert. Normale Installationsgebühren gehen zusätzlich
zu den eigenen Aktivierungskosten in die Ressourcenprojektion ein.

`corp.defend_servers` bleibt alleiniger Installations-/Rez-Owner. Zwei generische
Fälle besitzen eine echte aktuelle Route: finanzierbare einsetzbare
Stärke-Unterstützung für tatsächlich vorhandenes gerezztes ICE, sowie ein von der
Engine bestätigter unmittelbarer liquider Rez-Ertrag über den Basisklick hinaus.
Die erste Route prüft echte Ziele unter dem Stärkecap, normalen Rezpreis,
spätere normale Fähigkeitspreise und Zentralreserven. Temporäre
Installations-/Rez-Credits ersetzen keine späteren allgemeinen Credits.
Eine aktuell fällige Zahlung zum Corp-Zugende bleibt ebenfalls reserviert.
Stärke-Unterstützung ist eine Vorbereitung und kein Beweis für Run-Denial.

Andere derzeit nicht bewertete Root-Funktionen bleiben beim bestehenden Owner
mit `assessment_unknown`; Legalität ist kein Nützlichkeitsbeleg. Es gibt keinen
Ersatzchooser, keine Titel-/ID-Liste und keine First-Legal-Auswahl. Bestehende
höhere Verteidigungs-/Scorebedarfe behalten ihren Vorrang. Die positiven
Kontrollstellungen isolieren deshalb die tatsächliche Gelegenheit mit einer
passenden vorhandenen Verteidigung und einer geordneten Hand.

Die Rez-Choice wird im Defense-Plan bewertet und an seine Planinstanz, Step,
Route, Action und den aktuellen Executor gebunden. Der Payloadresolver übernimmt
ausschließlich dessen genau ausgewählte Option. Fehlt ein belegter Nutzen,
wählt der Owner die angebotene Ablehnung; fehlen Bindungen, scheitert er sichtbar.

## Nachweise und Grenzen

Die vorhandenen Native-Tests unter `tests/maintenance-window/restoration-blueprint/`
enthalten normale Wertung und echten
Diebstahl, endliche/getrennte Quellen, Typ-/Timing-/Geldgrenzen, normale
Regionkosten, Fortbelegung und Uniqueness, optionale Rez-Zweige, Source-/Quote-/
Choice-/Side-/Versionsgegenfälle, Hidden Info und deterministisches Replay.
Zwei tatsächliche Sterdroid-Rückholungen benutzen denselben zuvor gewerteten
Vorrat. Der gebundene Canonical-Partner Reservestation ist Quellenkontext und
wird damit nicht als implementiert oder getestet ausgegeben.

Kontrollierte Vorzustände verwenden echte GameState-Felder und werden validiert.
Adversarielle Quellen-/Quote-/Actor-Manipulationen sind ausdrücklich Negativfälle;
sie sind keine behaupteten natürlichen Spielereignisse. Der enge dauerhafte
Typecheck erfasst alle mechanischen Testdateien und ihre produktive Importclosure.

Die Tests sind keine vollständigen Partien oder allgemeine Deckbalanceaussage.
Nicht modellierte strategische Root-Funktionen sind oben ausdrücklich benannt.
Die Karte gehört zum normalen Zusatzset `maintenance-window`; reguläre Decks
und Spieltests können ihre Qualität weiter prüfen. Dieser Auftrag verändert
keine Liveinstanz oder Spielregistry und erzeugt keine neue Illustration.
