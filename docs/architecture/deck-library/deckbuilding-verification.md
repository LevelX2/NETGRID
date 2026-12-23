# Prüfnachweis Deckbau-Wissensbasis

Die Nachweise bis einschließlich N2 gelten für die damalige Lieferung.
Die [aktuelle Klassifikation](deck-purpose-classification.md) berücksichtigt
inzwischen Schlagzeilenjäger 1.1.0. Die erneute Ausgabe übernimmt den neuen
Basiscommit und die aktuelle Kartenverteilung im Vergleichsfeld. Die unten
aufgeführten Prüfsummen gelten nur für den ursprünglichen Stand.

Basis: `d825dbc6e1e888e3162a9d901cc6430244a5fb78`, Auftrag
`DOT-DECKBAU-WISSENSBASIS-20261223-A`, 23.12.2026.
Isolierter Sparse-Checkout mit identisch gebundenen CardSpecs, Catalog,
Runtime-Data und vorhandenen unveränderten Paket-Caches. Keine Produktänderung,
Partie, CI-Gesamtlauf, Push, PR, Merge oder Deployment.

## Verifizierte Einheiten

1a sechs Zweckklassen und ihre Erfolgskriterien; 1b zwölf Wissenseinträge
quellengebunden, eigene Herleitung der hypergeometrischen Treffer; 1c
139 aktive Standarddecks exakt zugeordnet (74 Korp/65 Runner, 62 TRQ,
75 eigene, 2 Modellcup). 115 vorläufige Zweckzuordnungen sind ausdrücklich
redaktionell abgeleitet, nicht mangels Messung automatisch Experimental.
24 Zwecke dokumentiert. Quell-/Guideversion, Kartenmengen, Format, konkrete
Belege und Herkunft gebunden. 2a Skill plus optionaler Detailbericht, 2b
zwölf begründete Listenanalysen (6+6; alle sechs Hauptklassen, drei Formate).

## Gezielt ausgeführte Tests

```sh
node --import tsx --test scripts/lib/deck-purpose-classification.test.mts scripts/lib/deckbuilding-analysis.test.mts
```

**9/9 bestanden, 0 fehlgeschlagen.** Katalogbindung, Ablehnung fehlender/
doppelter Zuordnung, veränderter Version und Menge; exakte Wahrscheinlichkeiten
der 3/4/5-Kopien-Probe und Randfälle; reale Rollenüberschneidung, seltene Karte
mit vollständigem Referenzfeld, unbekannte/variable Kosten und zusätzliche
Selbsttrash-Kosten; Formatunterschiede inkl. unzulässiger fünfter 1/15-Kopie
und Korp-Agendawechsel 45→46 Karten; Legacy und optionaler Import/Detailbericht;
strukturierte Reserveauszahlung, bezahlte Entwicklung und Zentralzugriff.

Die letzte genannte Rollenregression lief vor der Korrektur **rot** (1/1
fehlgeschlagen: Workers' Fund nicht als Wirtschaft erkannt). Line Nine,
Panorama und Through the Sparks wurden ebenfalls im konkreten Profil als
fehlend bzw. falsch eingeordnet erkannt. Der korrigierte Test weist echte
Kopienmengen und Rollen, sowie gerade _keine_ Remote-Einordnung der zwei
ausschließlich zentralen Run-Effekte nach. Allgemeine strukturierte
CardSpec-Felder führen, nicht Karten-ID-Ausnahmen. Das statische Legacy-Scoring
bleibt bewusst unverändert.

Fokussierter TypeScript-Lauf (striktes Projektprofil einschließlich
`exactOptionalPropertyTypes` und `noUncheckedIndexedAccess`, nur neue/
geänderte Skripte und ihre transitiven Abhängigkeiten) war grün. Reproduktion,
vom Repo-Root aus als temporäre Konfiguration, anschließend Datei entfernen:

```json
{
  "extends": "../tsconfig.base.json",
  "compilerOptions": { "noEmit": true },
  "include": [
    "score-standard-decks.ts",
    "lib/standard-deck-scoring.ts",
    "lib/deck-purpose-classification.ts",
    "lib/deck-purpose-classification.test.mts",
    "lib/deckbuilding-analysis.test.mts"
  ]
}
```

Als temporäre Datei `scripts/tsconfig.deckbuilding-check.json` speichern
und `corepack pnpm exec tsc --noEmit -p scripts/tsconfig.deckbuilding-check.json`
ausführen. Im Cloud-Lauf wurde dieselbe Konfiguration mit absoluten Pfaden in
`/tmp` und dem bereits vorhandenen TypeScript-Binary aufgerufen. Exit 0.
Keine permanente zusätzliche tsconfig in diesem Patch.

## Prüfung des echten Skript-Einstiegspunkts

```sh
node --import tsx scripts/score-standard-decks.ts /tmp/deckbau-enhanced.html --details-json /tmp/deckbau-details.json --draw-counts=5,10,15
cmp /tmp/deckbau-legacy.html /tmp/deckbau-enhanced.html
```

139/139 Standardprofile; bevorzugte Formate vom gemeinsam genutzten
Validator als gültig gemeldet: 75 Unlimited, 63 Revised Constructed,
1 1/15. Die Bewertung nutzt den aktuell gebundenen Runtime-Kartenkatalog;
ein spezifischer MatchCardPool wird nicht zusätzlich auferlegt. Formatlegalität,
technische Spielbarkeit und KI-Kartenstatus werden getrennt ausgegeben,
kein KI-Plan-Erfolgsnachweis.

Der Altbericht wurde vor der CLI-Änderung ausgeführt. SHA-256 beider
HTML-Dateien identisch
`5839ce393645beb1f4b889108ae9f845114bee5d05e14462c9e718abd4e87313`.
Zusätzlicher Test mit synthetischer Trial-Importdatei: 140 Profile,
identische Legacy-Ausgabe mit/ohne Detailoption, Trial hat keinen erfundenen
Standardzweck/Guide. Die zwölf Profile aus dieser finalen Ausgabe wurden
unabhängig gegen die Auswertung geprüft: genau 12 IDs/Versionen, 6+6,
alle sechs Klassen, alle drei Formate; Typensummen, Rollen-Nenner und
beitragende Kopien stimmen, bevorzugte Formatbindung gültig.

## Anwendbarkeit

Der Gesamtpatch wurde zusätzlich gegen einen frisch erzeugten Git-Index des
exakten Basiscommits geprüft und angewandt (keine Änderung am Arbeitsindex).
Alle zwölf resultierenden Dateiblobs waren byteidentisch mit dem Arbeitsstand;
Whitespace-Prüfung mit Fehlerbehandlung grün.

## Grenzen und Weiterarbeit

Kein Nachweis einer universellen optimalen Deckzusammensetzung,
keine Fortschreibung von privaten Rohmessungen. Die vorhandenen Berichte
konnten nur bei dokumentierter Zuordnung von Liste/Version/Software/Steuerung
verwendet werden. Historische Wettkampferfolge und Modellcup-Feld gelten
nur für die dokumentierten Bedingungen, Lern-/Spaßziele noch ungemessen.
Zukünftige Gegenproben und Deckänderungen sowie KI-Planprüfung sind separat.
Keine neuen produktiven Deck-/Engine-/KI/UI-Dateien; neue Wissensdokumente,
Skill, Entwickler-Auswertung und fokussierte Tests ausschließlich.

## N1 · Nacharbeit nach lokaler Prüfung (23.12.2026)

Die oberen Werte dokumentieren die Erstlieferung A, nicht die revidierte
Zweckverteilung. Der alte vollständige Patch blieb als unabhängige Referenz
erhalten (SHA-256 43f03cf37b76064f5f73a5365e8503b18f76e81bab48eadd9d063669b2e21692).
Nacharbeit N1 auf exakt derselben Basis. Einzelprüfung aller 139 Decks,
14 direkte Belege, 83 begründete Vorschläge, 42 offene Zwecke (keine
Hauptklasse; Kandidat/Alternative separat). Keine Quoten. Korp T/A/E/F/Ex/KT/offen
9/16/0/10/9/10/20; Runner 11/5/0/5/9/13/22. 18 Experimentalzwecke mit
nachträglicher falsifizierbarer Vergleichsfrage, 23 Kartentestzwecke mit
konkreter Karte/Mechanik, Gelegenheit und Beobachtung; kein Spiel gestartet.
Die historische Turnierabsicht von Short Stack Mark 2 ist begründet, der
historische Einsatz einer vor dem Turnier veränderten Liste nicht mit der
gedruckten NETGRID-Liste gleichgesetzt. Keine belegte Einsteigerhauptklasse.

Vor Korrektur scheiterten drei getrennte mechanische Gegenproben und fünf
getrennte Belegmutationen (8/8 rot, jeweilige Assertion nachgewiesen).
Nach Korrektur 18/18 gezielte Tests grün. Native gemeinsame
Guide-Auflösung mit aktuellem Strategieprofil und Versions-/Eingabehash,
Schlüsselkarten-ID/Titel/Menge, exakte zugeordnete Strategie-Bezeichnungen;
redaktionelle Zusatzbeschreibungen getrennt. Quelle und Herkunft,
Katalogzuwachs, Seitentausch, fehlende/doppelte Zuordnung; kein fester
Katalog-Zahlentest, Standzahlen nur dokumentiert. Vollständiges Profilfeld
139/139, 74 Korp/65 Runner, 62 TRQ; alle bevorzugten Formate gültig und
exakt einmal gebunden. Die zwölf zuvor ausgewählten IDs bleiben erhalten
und sind neu generiert, decken fünf Klassen und alle drei Formate ab;
Stealth Interface Starter und Toughest-Walls 1/15 bleiben offene Zwecke.

Neun Glacier-Profile geprüft, direkte Restgruppe je betroffener Liste:
Remote Lab Deflection 2/45, Dr. Dreffs letzte Visite 7, Rio/Siren 7,
Basic Poison Pill 4/50 (35,30 % in fünf), Golden Loop Improved 0,
Slow Advance 8, Michael Nocks Wall Deck 4, Toughest-Walls Unlimited
und 1/15 je 0 (0 % statt 11,11 %). Fundchance ≠ tatsächliche Stoppwirkung.
Acht Fälle in sieben Runnerdecks: Scaldan/Viral Pipeline in Unlimited
nicht gleichzeitig ausgeschlossen, in Revised Constructed dagegen schon;
Front Money formatübergreifend. Keine Verwechslung mit Decklegalität.
One Hand Clapping 4/4/4 und Redirector 5/5/7 Tarncredits in der
vereinfachten S3/2-Subroutinen-Illustration. Falsche Quelle bei gleicher
Creditsumme sowie fehlender 1 Tarncredit als Gegenprobe; Zahlung nur über
tatsächlich zulässige Quellen und ausreichende vorhandene Laufreserve.

Wiederholbare Befehle (tsconfig wie oben, keine breite CI):

    node --import tsx --test --test-name-pattern='opening stopper|uniqueness depends|restricted icebreaker' scripts/lib/deckbuilding-analysis.test.mts
    node --import tsx --test --test-name-pattern='falsified' scripts/lib/deck-purpose-classification.test.mts
    node --import tsx --test scripts/lib/deck-purpose-classification.test.mts scripts/lib/deckbuilding-analysis.test.mts
    corepack pnpm exec tsc --noEmit -p scripts/tsconfig.deckbuilding-check.json
    node --import tsx scripts/score-standard-decks.ts /tmp/deckbau-n1-enhanced.html --details-json /tmp/deckbau-n1-details.json --draw-counts=5,10,15

Strikter TypeScript Exit 0; Legacy-HTML SHA
5839ce393645beb1f4b889108ae9f845114bee5d05e14462c9e718abd4e87313 identisch.
Vollständiger Ersatzpatch auf sauberer ursprünglicher Basis, kein
Nachtragsdiff zur Erstlieferung. Keine neue Partie, keine Produktdatei,
kein GitHub, kein Deployment.

## N2 · Technische Abnahme der N1-Nacharbeit (23.12.2026)

Ausschließlich lokaler N2-Auftrag: Ausgangs-Diff c2e1f5d6216699f828d379b78fd67e5fce1f89598c008cc26358f3e65635cd71
auf unveränderter Basis d825dbc6e1e888e3162a9d901cc6430244a5fb78 bytegleich
bestätigt. Codex-Gegenproben-Anhang SHA-256
206b673a6ed64e5e39e077e314a0fab018091e5c465bf8b989e7539716a721fb
vollständig geprüft. Keine neue Partie, keine Umklassifikation, keine
Produkt-/GitHub-Aktion; R1-Daten und Versionsbindung unberührt.

Vor der Korrektur acht separat mutierte Eingaben **8/8 rot**:

    node --import tsx --test --test-name-pattern='N2 rejects|N2 validates' scripts/lib/deck-purpose-classification.test.mts

Fehlender purposeStatus (einzeln und alle), gleichsummig verfälschte
Korp-Statusverteilung, Vorschlag mit high-Konfidenz, erfundene Karte/ID,
korrekte Karte eines fremden Decks, falscher Name bei korrekter ID,
zweite falsche Karte trotz erster gültiger. Statuspflicht ohne Fallback;
exakte Zuordnung direct/high, inferred/medium, open/low. Statusverteilung
je Seite aus tatsächlichen Einträgen abgeleitet und geprüft.

Alle 139 IDs, Versionen, Zwecke, Status, Sicherheit, Begründungen,
Alternativen, historische Nutzung und Experimentdaten gegen unveränderte
N1-Datei geprüft. 14 direkte/83 Vorschläge/42 offen unverändert. Alle
59 Kartenangaben der 23 primären Kartentestdecks sowie 3 weitere Angaben
des sekundären Kartentests mit echter ID, kanonischem Titel und
Anzeige-Bezeichnung gebunden. Sechs geprüfte Kurzformen/Übersetzungen
sind ausschließlich an die jeweilige ID gekoppelt. Mehrkartenprüfung
validiert jede Referenz, nicht nur den ersten Treffer; falscher Gesamtname
und falscher Alias schlagen unabhängig an. Reiner expliziter Mechaniktest
mit benannter Gelegenheit und beobachtbarem Ergebnis ohne Kartenbehauptung
bleibt möglich.

    node --import tsx --test scripts/lib/deck-purpose-classification.test.mts scripts/lib/deckbuilding-analysis.test.mts

**29/29 grün, 0 Fehler**. Die acht Rotproben nach Korrektur grün,
zusätzliche positive Mechanik- und Aliasprüfungen sowie negative
Anzeige-/Aliasbindung. Fokussierter strikter TypeScript mit oben
dokumentierter Konfiguration (Exit 0).

Exakt den in deckbuilding-twelve-analyses.md korrigierten Befehlsblock
ausgeführt (keine manuell anders sortierte Liste). 139 Profile, 12
identische IDs in ursprünglicher Reihenfolge und die vollständigen
Berichtsmetadaten. SHA-256 von /tmp/deckbau-twelve-profiles.json und
beigefügter Datei identisch:
150e48309c394e49d67bc79d38e8ac52dc6022cf7346fa92a0f6a6c03aac176d.
Legacy-HTML /tmp/deckbau-scoring.html und ursprünglicher Bericht
byteidentisch, SHA-256
5839ce393645beb1f4b889108ae9f845114bee5d05e14462c9e718abd4e87313.
Vollständiger N2-Ersatzpatch gegen saubere ursprüngliche Basis (nicht
zusätzlich auf N1 anwenden), frischer separater Git-Index, striktes
Apply und 12 exakte resultierende Dateiblobs. R1 bleibt auf seinem
gesicherten unveränderten Laufstand pausiert.
