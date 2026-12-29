# Sealed – Serien und Bauzeiten (S5)

> **Überholter Zwischenstand.** Für Bauzeiten, Serien und Folgestart gilt
> [SEALD 1](sealed-mvp.md#partie-und-serie). Solo beginnt standardmäßig
> ohne Bauuhr. Zur Entfernung nach Freigabe vorgesehen.

## Zuständigkeiten und gespeicherter Spielablauf

Das gemeinsame Poolmodell aus S1–S4 bleibt unverändert. Die vor
Poolfreigabe vereinbarten `SealedBuildSettings` gehören zur exakten
Request-/Proposal-Bindung. Ältere S4-Sitzungen behalten asynchronen
Einzelspielbetrieb. Das neue UI wählt synchronen Deckbau mit 30 Minuten
und festen Decks als Standard. Die alternative Zeitwahl ist 15/45/60/90
Minuten; bei erlaubtem Deckwechsel 5/10/15 Minuten zwischen Partien.

`POST /api/account/sealed/:id/build` mit `action:begin` verwendet im
synchronen Wartezustand die frische Account-Ready-Socket-Zustimmung.
Der erste PvP-Klick ist ausstehend; nach der beiderseitigen Zustimmung
und Socket-Probe startet der Server die persistierte Frist einmalig.
Pool, Entwürfe und Registrierungen bleiben davor für beide verborgen.
Asynchrone Vorbereitung hat keine Baufrist. Ablauf, ausgewählte Entwürfe
und Registrierungen prüft der Server aus gespeicherter Version und
Eigentümerbindung; beide können dieselbe Verlängerung bestätigen oder
gemeinsam abbrechen. Die persistierte Spielzeit wird dadurch nicht verändert.

Die weitere Partie wird nur auf Grundlage des normalen abgeschlossenen
Serienspiels eröffnet. Der Server ermittelt die nächste Seite aus den
nativen Serienplätzen, nicht aus einer Client-ID. `GET` der eigenen
Vorbereitung aktualisiert den erlaubten Bauabschnitt. Feste Decks greifen
auf die unveränderlichen registrierten Snapshots zurück. Bei genehmigtem
Wechsel ist ausschließlich der eigene Pool für die nächste Seite editierbar;
die gewählte neue Registrierung gehört nur zu diesem Folgespiel. Bei
erlaubtem Fristfallback darf nur ein vorher gebundenes gültiges Deck
derselben Seite verwendet werden. Die Auswahl ist nicht austauschbar,
sobald der konkrete Folgespielstand eingefroren ist. Bot-Decks bleiben
seitenbezogene eigene Registrierungen. Ein technischer Wiederholungsfall
verwendet unverändert den zuvor gebundenen Deckstand und dieselben
Serienplätze.

Ein vereinbarter Aufschub ist eine bewusste Server-Speicherung, nicht
bloß eine abgelaufene Bauuhr. Zustimmungen werden im Bauabschnitt gesammelt;
erst der native Server verpflichtet sich zur Vertagung und speichert
die bestehende gemeinsame Aufbewahrungsfrist. Die vorbereitungsbezogene
Account-Ready-Verbindung ist an den berechtigten Serienplatz und
Vorgänger gebunden; echte gemeinsame Abwesenheit ohne vereinbarte
Vertagung behält die normale fünfminütige Offlinefrist. Eine Vertagung
überdauert Neustart und schon geplante Timeout-Prüfungen. Weder eine
erneute Anfrage noch das Öffnen des Editors verlängern die Zusage.

`POST /api/account/sealed/:id/next` verwendet den authentifizierten Kontoslot,
die vom Server ermittelte Vorgängerpartie, frische Zustimmung aller Menschen und
gültige eigene Registrierungen. Ein einzelner Startwunsch erzeugt keine
Partie. Kein Client darf Match-ID, Slots, Decksnapshot, Gegnerpool oder
Seed als Startautorität angeben. Nicht-Sealed-Serien verwenden weiterhin
ihren bisherigen Endpunkt. Der private Nachfolger verwendet eine stabile
serverseitige Match-ID und einen eigenen Spielseed. Die SQLite-Transaktion
reserviert den eindeutigen Vorgänger und speichert den Nachfolger
einschließlich Link; doppelte Starts können ausschließlich denselben exakt
gebundenen Nachfolger wieder öffnen. Die separaten Kontobindungen,
Registrierungsbestätigung und Ledger-CAS sind idempotent nachholbar, auch
nach Neustart. Die Wiederherstellung vor Ablaufprüfung verlangt den
tatsächlich persistierten, zum Vorgänger und zu den eingefrorenen Decks
passenden Nachfolger. Es wird kein neues Spiel als Reparatur erzeugt.
Alte Replays, registrierte Decks und bereits erfasste Ergebnisse werden
nicht überschrieben. Die bestehende Serienergebnis- und Wertungslogik
bleibt führend.

## Abbruch vor dem ersten Spiel

Solange die erste Deckregistrierung noch offen ist, kann der Mensch im
Solospiel die Vorbereitung abbrechen. Im PvP müssen beide zustimmen.
Mit der letzten Zustimmung setzt der Server den Zustand auf `cancelled`
und gibt die reservierten Plätze in derselben Transaktion frei. Die
Antwort enthält den Endzustand ohne Poolkarten. Sie verwendet die bereits
ermittelten Angaben der Bauphase, denn ein erneuter Zugriff über das
andere Konto würde nach der Freigabe mit `encounter_expired` scheitern.
Der andere Editor beendet beim nächsten Abruf die Aktualisierung und
zeigt an, dass die Vorbereitung beendet oder abgelaufen ist. Sobald alle
erforderlichen Decks fest registriert sind, ist dieser Abbruch gesperrt.

## Gezielte Prüfung

- `sealed-sessions.test.ts` prüft Poolfreigabe, Fristablauf, Verlängerung
  und die Freigabe beider Plätze beim gemeinsamen Abbruch.
- `sealed-s5-http.test.ts` prüft den vollständigen Serverablauf mit
  HTTP, WebSockets und SQLite. In der Viererserie muss nach einem
  Deckwechsel das zuletzt registrierte Deck derselben Seite gelten,
  wenn beide diese Regel vorab gewählt haben.
- `sealed-series-native.test.ts` und `sealed-series-storage.test.ts`
  prüfen Serienfortsetzung, technische Wiederholung, parallele Starts
  und Wiederanlauf. Nach sechs Minuten gemeinsamer Abwesenheit und einem
  Neustart muss die vereinbarte Vertagung erhalten sein. Für den
  Vergleichsfall ohne Zustimmung gilt die kurze Frist.
- Im Browser mit zwei getrennten Konten den gemeinsamen Baubeginn,
  private Kartenansichten, Vertagung, erneute Anmeldung, Fortsetzung
  und einen separaten Abbruch der Vorbereitung prüfen. Die allgemeine
  Ergebnisanzeige fasst wertungsfreie Serienabbrüche zusammen. Die
  gespeicherte Frist lässt sich im Begegnungsstatus prüfen.

Siehe [MVP](sealed-mvp.md), [S4 Persistenz](sealed-persistence-s4.md)
und [englischer Spielerablauf](../../wiki/Sealed.md).
