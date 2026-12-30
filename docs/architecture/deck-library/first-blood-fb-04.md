# First Blood · FB-04 · Nachweise zur KI-Unterstützung

> Historische Unterlage. Für den aktuellen Stand und alle weiteren Arbeiten gilt die [Projektseite First Blood](first-blood/first-blood.md).

Stand 27.12.2026 · Fakten `fb02-facts-v5` · Analyse `fb03-paths-v6` · Nachweise `fb04-evidence-v4`

**Geltungsbereich.** Der Befund zu Fixer bezieht sich auf den Stand
vor der [Korrektur des Sofortsiegs](first-blood-fb-08-fb-14.md). Die
[Abnahme des Deckwissens](first-blood-fb-14-deckwissen.md#was-offen-bleibt)
ordnet den aktuellen Nachweis nach Fähigkeiten ein.

**Ergebnis der damaligen Prüfung.** Für Fixer war eine konkrete Schwäche
beim sofortigen Sieg belegt. Für Express Shutdown ist die Ausführung einer vorbereiteten
Schadensfolge belegt. Bei beiden bleibt offen, ob die jeweilige KI den
gesamten Weg selbst aufbauen und gegen Störungen verfolgen kann.
[FB-04](first-blood/deckauswahl.md#wie-die-zuordnung-funktioniert)
schließt die Zuordnung der vorhandenen Belege ab. [FB-05](first-blood/deckauswahl.md)
nutzt diese Belege in der Deckauswahl. [FB-06](first-blood/nachweise.md#deckanalyse-und-gegenproben)
hat die Nachweise erneut geprüft und an die aktuellen Revisionen gebunden.

## Reichweite der Entscheidungen

Die Prüfstellungen stammen aus dem lokalen Nachweis
`docs/Berichte/Projekt-First-Blood/Planreview-1/Pruefnachweis.md`,
Abschnitte 2 und 3. Der Aufbau bis zur jeweiligen Stellung war vorgegeben.
Die Wiederholung auf dem Ausgangsstand von FB-04 bestätigte die Ergebnisse.
Es gab 30 freie Entscheidungen, sechs kontrollierte Alternativen und 24
Replays mit übereinstimmendem StateHash. Es wurden keine vollständigen
Partien gespielt. Die beiden menschlichen TRQ-14-Partien begründen
[Kartenrollen](first-blood/kartenrollen.md), keine KI-Fähigkeiten.

| Situation und Geltung | Freie Wahl und Wirkung | Aussage und Grenze |
| --- | --- | --- |
| Fixer, Runner 0.9, `normal` und `hard`. Sechs Punkte Schlechte Publicity, ein Klick, fünf Credits, keine Abwehr. Einmal nur Faked Hit, einmal zusätzlich Loan from Chiba und N.E.T.O. | Bei sieben bzw. neun Angeboten jeweils Run auf F&E. Die kontrollierte Alternative Faked Hit gewann in allen vier Fällen. Mit einer Handkarte gewann der Runner trotz Flatline. | Der konkrete Sofortsieg wurde übersehen. Der Verlauf des gewählten Runs ist offen. Bei fünf Punkten und nur dem Treffer auf der Hand verliert die kontrollierte Alternative. Für mögliche Abwehr gilt die [Reihenfolge der Prävention](../card-rules/runner-bad-publicity.md). |
| Express Shutdown, Oldboy 0.9 und Maestro 0.1, jeweils `hard`. Ein Tag, drei Runner-Handkarten, drei Credits, ein Klick. | Beide wählten Scorched Earth aus vier Angeboten und gewannen durch Flatline. Bei vier Handkarten blieb eine leere Hand. Ohne Tag fehlte das Angebot. | Die Ausführung ist belegt. Das Verhalten bei vier Handkarten zeigt noch keine Unterscheidung des tödlichen Falls. |
| Dieselben Korp-Profile. Diebstahl im letzten Runner-Zug vorgegeben, fünf Credits, drei Klicks, kein Tag, fünf Runner-Handkarten. | Beide wählten aus vier, fünf und vier Angeboten Trojan Horse, Scorched Earth und Punitive Counterstrike. Ein Tag und sechs Fleischschaden führten zum Sieg. | Mit vier Credits wurde Scorched Earth nach dem Tag unbezahlbar. Ohne Diebstahl fehlte Trojan Horse. Beide Gegenfälle lassen den freiwilligen Verzicht bei bezahlbarer Alternative offen. |

## Wie die Zuordnung funktioniert

Der separate Einstieg [`assessFirstBlood`](../../../packages/ai/src/first-blood.ts)
erhält die eigene gewählte Liste, die tatsächlichen Spielregeln und die
zu prüfenden KI-Profile. Bei einer gültigen Liste stehen die Analyse
und die Bewertungen je Profil nebeneinander. Ohne Profil gibt es keine
Bewertung. Bei der Korp beide möglichen Varianten einzeln übergeben,
wenn die Auswahl noch offen ist. Entwürfe und ungültige Listen liefern
ihren Status und die festgestellten Probleme. Eine importierte Bewertung
wird nie übernommen.

1. Die [Bindung](../../../packages/ai/src/first-blood-assessment.ts)
   vergleicht die normalisierte Liste mit Identität, Mengen, Karten- und
   Hint-Stand, Format, Pool, Ziel und Verfolgungsregel. Ein Hash der
   FB-02-Bindung hält diese Angaben zusammen. Für die beobachteten
   Stellungen galten Unlimited, `originalset_proteus`, sieben Agendapunkte
   und `modern_open`. Die Editorvorschau ohne Matchpool und Trace-Regel
   reicht dafür nicht.
2. Die [geprüften Taktiken](../../../packages/ai/src/deck-tactics.ts)
   und [Korp-Präferenzen](../../../packages/ai/src/corp-deck-playbook.ts)
   werden über die bestehenden Auswertungen ermittelt. Bei wirksamer
   Vorgabe gehen Quelle, Fassung und konkrete Vorgabe in eine eigene
   Bindung ein. Unter den 139 umbenannten Kopien entfallen wie erwartet
   vier Taktiken und zwei Korp-Präferenzen. Die Kartenanalyse bleibt
   bei allen Kopien gleich. Ohne Sondervorgabe kann eine inhaltlich
   identische Kopie denselben eng begrenzten Nachweis verwenden.
3. Der [Belegbestand](../../../packages/ai/src/first-blood-evidence.ts)
   bindet Variante, Profilkennung, Stufe, geprüften Softwarestand sowie
   Analyse- und Belegrevision. Geprüft sind `e3f043fc5a`, `e78fdd3f6a`
   und bei der Integration von FB-06 auch `18bf364bb5` und `40c863633e`.
   Die vollständigen Kennungen stehen im Belegbestand. Für eine andere
   Softwarefassung gilt der Nachweis erst nach einer erneuten Prüfung.
   Die Kennung darf nie aus einer Benutzereingabe stammen. Die Liste
   allein kann keine dieser Bedingungen ersetzen.
4. Zum Weg müssen auch Kartenrolle und tatsächliche Verwendung passen.
   Der [korrigierte Markertransfer](first-blood/nachweise.md#vapor-ops)
   trennt Ausspielen und Aktivieren. Die gemeinsame Auszahlung und der
   Transfer betreffen denselben Vorrat nur bei Vapor Ops als eigener Quelle.

## Was als Nachweis zählt

Die [Bewertung](../../../packages/ai/src/first-blood-capabilities.ts)
unterscheidet den einzelnen Schritt, die konkrete Folge, die Fähigkeit
und den gesamten Siegweg. Für jeden erkannten Weg gibt es vier Fragen.

| Fähigkeit | Erforderlicher Beleg |
| --- | --- |
| Aufbau (`setup`) | Freie Entscheidungen über mindestens eine Zuggrenze hinweg. |
| Übergang (`transition`) | Die KI erkennt und nutzt die Gelegenheit, von der Vorbereitung zum Abschluss zu wechseln. |
| Abschluss (`finish`) | Die KI wählt die erforderlichen Schritte und erreicht die vorgesehene Wirkung. |
| Ausweichen (`pivot`) | Bei einer entfallenen Voraussetzung wählt sie eine passende Alternative oder gibt unbrauchbare Reserven frei. |

Die vier [Unterstützungsstufen](first-blood/deckauswahl.md#vier-stufen-in-der-deckauswahl)
gelten jeweils nur für den bezeichneten Umfang. Ein notwendiger Schritt
kann bei echter Wahl nachweislich fehlen. Für den ganzen Weg muss das
alle tragenden Alternativen treffen. Ein vollständiger Ablauf neben
einer anderen belegten Grenze erlaubt eine Teilzusage. Eine volle Zusage
verlangt freie Entscheidungen, tatsächliche Wirkung und unterscheidende
Gegenfälle. Bei fehlender Abdeckung, anderer Bindung oder Widerspruch
bleibt die Aussage ungeprüft.

Für einen zusammenhängenden Weg müssen Aufbau, Übergang und Abschluss
derselben geprüften Ausführung zugeordnet sein. Einzelbeobachtungen aus
verschiedenen Situationen werden dafür nicht zusammengesetzt. Die
heutigen Belege decken ausdrücklich nur einzelne Abschlusssituationen ab.
Bei der Korp bleibt die erfolgreiche Ausführung als `completed` erhalten,
auch wenn der unterscheidende Gegenfall für eine Zusage fehlt. Beim
Runner ist die Lücke auf die beobachteten Entscheidungen beschränkt.

## Prüfungen und Übergabe an FB-05

Die [Gegenproben](../../../packages/ai/src/first-blood-assessment.test.ts)
prüfen alle Standardlisten und ihre Kopien, die vier Stufen anhand
kontrollierter Eingaben, unvereinbare Belege, veränderte Listen,
Regeln, Stufen und Softwarestände sowie den Verlust wirksamer
Präferenzen. Die kontrollierten Eingaben gelangen nicht in den
Belegbestand. Die [Markerprüfung](../../../packages/ai/src/first-blood-references.test.ts)
deckt alle 13 betroffenen Listen samt Kopien ab. Der Vergleich über alle
139 Standardlisten ergibt weiterhin 85 eindeutige Hauptziele, 18 Fälle
mit konkurrierenden Zielen und 36 bedingte Einordnungen.

Für den Abschluss bestanden die 47 gezielten Tests in den drei
First-Blood-Testdateien des KI-Pakets sowie fünf Prüfungen des
[Editorzugangs](../../../apps/web/app/api/decks/strategy-profile/first-blood-data.test.ts).
Der Typcheck mit vollständigen KI-Prüfstellungen und die Prüfungen
für Katalog, Hints, Quellstruktur, Karten-IDs und Paketgrenzen bestanden.
Die zurückgehaltenen Fälle für FB-06 blieben ungeöffnet.

FB-05 darf bei passender sichtbarer Auswahl auf den übersehenen
Sofortsieg hinweisen. Das gesamte Deck bleibt spielbar. Ein fehlender
Beleg erzeugt keine Warnung. Bei verdeckter Zufallswahl darf auch die
Anfrage keine konkrete Liste offenlegen. Bei Wechsel von Liste, Seite,
Steuerung, Regelkontext oder Fassung sind alte Ergebnisse zu verwerfen.
FB-04 verändert weder Anzeige noch Spielstart, KI-Eingaben, Planspeicher,
Zugwahl oder Engine. Die umfassende [Neutralitätsprüfung](first-blood/nachweise.md#neutralität-und-versionen)
ist in [FB-06](first-blood/nachweise.md#neutralität-und-versionen) dokumentiert.
