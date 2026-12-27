# First Blood · FB-05 · Unterstützung der Deckstrategie in der Deckauswahl

Stand 27.12.2026 · [Projektplan](projekt-first-blood.md) · [KI-Nachweise](first-blood-fb-04.md)

Vor dem Start zeigt die Deckauswahl für jede ausdrücklich gewählte
Bot-Liste den Bot, den Decknamen und die Unterstützung je führendem
Siegweg. Die Hinweise lassen die Partie und die Entscheidungen der
spielenden Bots unverändert. Sie bewerten keine Spielstärke.

## Vier Stufen in der Deckauswahl

Technische Spielbarkeit (`aiPlayable`), einzelne belegte Fähigkeiten und die
Unterstützung eines ganzen führenden Siegwegs sind getrennte Aussagen.
Die Spielbarkeit entscheidet weiterhin über die technische Verwendbarkeit.
Eine Strategieeinstufung darf den Spielstart nicht sperren.

| Anzeige | Was sie bedeutet |
| --- | --- |
| Grün · Unterstützt | Wesentliche selbstständige Schritte und relevante Gegenfälle sind für den gewählten Bot belegt. |
| Gelb · Eingeschränkt | Mindestens eine zusammenhängende Ausführung und eine konkrete Grenze sind belegt. Der Text nennt die Grenze. |
| Rot · Nicht unterstützt | Ein notwendiger Schritt scheitert nachweislich auf allen tragenden Alternativen. Andere Siegwege bleiben separat ausgewiesen. |
| Grau · Ungeprüft | Die Grundlage reicht für eine verlässliche Einschätzung nicht aus. Das gilt auch bei offenem Siegweg. |

Die [Web-API](../../../apps/web/app/api/decks/strategy-profile/first-blood-advice.ts)
übernimmt für gebundene Softwarestände das Urteil aus [FB-04](first-blood-fb-04.md)
je Weg, auch wenn es ungeprüft lautet. Ein einzelner Fehlzug kann eine
genaue Warnung begründen. Er färbt den gesamten Weg nicht rot.

Für das Runner-Profil 0.9 auf normal und hard ist aus
[FB-08](first-blood-fb-08-fb-14.md) die Fähigkeit zum sofort bezahlbaren
Sieg belegt. Ein alleiniger `scope: immediateHit` trägt weder das Urteil
„Eingeschränkt“ noch „Unterstützt“ über den gesamten führenden Siegweg.
Ohne vorrangiges gültiges gebundenes Urteil lautet er **Ungeprüft**.
Der eng begrenzte Profilbeleg bleibt unter „Was wurde bisher
nachgewiesen?“ sichtbar. Er gilt auch in einem Build ohne Git-Historie;
er ist kein neuer FB-04-Nachweis für die Liste. Bei Änderungen am
Abschlussplan oder Runner-Profil die Zuordnung mitprüfen.

**Verbindlicher Referenzfall:** TRQ 14 – Faked Hit – Alpha / 14 Mantis.
Anzeige: „Ob der Runner-Bot die erforderliche Folge von Faked Hits
vorbereiten und ausführen kann, ist ungeprüft.“ Detail: „In vorbereiteten
Stellungen konnte der Bot mit einem einzelnen Faked Hit unmittelbar
gewinnen. Der Aufbau der Strategie wurde dabei nicht geprüft.“ Die sechs
Erfolge sind vorbereitete Entscheidungen auf zwei Stufen; die Beobachtung
gilt dem Profil, nicht einer vollständigen Partie mit Alpha. Trefferfolge,
Beschaffung, Finanzierung und Übergang bleiben offen.

Für Publicity über Connections oder Runs bleibt die Unterstützung ohne
weitere gebundene Belege ungeprüft. Ein einzelnes Faked Hit als Nebenbeitrag
ändert daran nichts. Bei gemischten Decks bleibt die Einschätzung des
Agendawegs unabhängig. Keine pauschale Einstufung als „experimentell“ und
keine Aussage über Spielstärke, Herausforderung oder Gewinnchance. Alle
Stufen sind auch als Text sichtbar; Farbe ist nur ein zusätzliches Signal.

## Welche Anzeige wo erscheint

| Ort | Grundlage und Anzeige |
| --- | --- |
| [Standardanleitung](standard-deck-guide-validation.md#siegwege-im-standarddeck-dialog) | Vorberechnete Siegziele und Spielweisen neben den bisherigen redaktionellen Angaben. Die Spielweise erklärt bei Fixer, wie sich ohne Run Punkte erzielen lassen. |
| [Editor](../../../apps/web/features/decks/DeckStrategyProfilePanel.tsx) | Im aufgeklappten diagnostischen Deckprofil erscheint die Kurzfassung für die aktuelle Liste. Unvollständige Entwürfe sind gekennzeichnet. Ohne Spielkontext gibt es keine botbezogene Strategieeinstufung. Eigene Decks erhalten keine ausführliche Anleitung. |
| [Deckauswahl](../../../apps/web/features/match-start/DeckAdvice.tsx) | Vor dem Startknopf steht die konkrete Strategieaussage auch bei abgeschalteter Diagnose. Bei gleichrangigen Wegen bleiben die Alternativen sichtbar. Hinweise zu Nebenwegen stehen in den aufklappbaren Details. Einzelbeiträge erzeugen keinen Hinweis. |

Die drei Ansichten verwenden die [gemeinsame Ableitung](../../../apps/web/app/api/decks/strategy-profile/first-blood-plan.ts)
aus FB-03. Bei einem technischen Abruffehler erscheint ein eigener neutraler
Hinweis. Die Auswahl gibt dann keine fachliche Einstufung aus.

## Grenzen der Auswertung

Die [Auswahl](../../../apps/web/features/match-start/first-blood-selection.ts)
prüft den sichtbaren Deckplatz vor der Auflösung des Seeds. Für eine
Zufallsliste, eine serverseitige Deckwahl oder einen rein menschlichen Platz
gibt es keine Profilanfrage. Bei zufälliger Seitenwahl und ausdrücklich
gewählter Liste ist die Aussage bedingt. Bei Seitenwechseln in einer Serie
zählen beide von der KI gespielten Seiten. Getrennte Paare bleiben getrennt.

Für ein Standarddeck zählen Katalog-ID und Fassung. Eigene Listen müssen
dem gespeicherten Stand entsprechen. Bei geänderten Mengen, anderer Seite,
Steuerung, Stufe oder Regelsituation verliert das bisherige Ergebnis sofort
seine Anzeige. Die Oberfläche bricht die alte Anfrage ab und verwirft
verspätete Antworten. Die Weboberfläche übernimmt wie der Spielstart
[die Stufe hard für beide Seiten](../../../apps/web/features/match-start/match-setup-form.ts).
Das Webformular erhält keinen neuen Stufenschalter.

`POST /api/decks/strategy-profile/advice` arbeitet privat mit
`Cache-Control: private, no-store`. Die [Web-API](../../../apps/web/app/api/decks/strategy-profile/first-blood-advice.ts)
liest Standardlisten aus dem Katalog. Für eigene Decks erhält sie die
ausgewählte Liste ohne Notizen oder Tischanordnung. Sie prüft die Liste
mit den wirksamen Regeln und ermittelt die Profilkennung selbst.
Die Antwort enthält Status, Kurzfassung, Stufen und konkrete Hinweise.
Keine dieser Angaben fließt in Matchanforderung, Spielzustand, KI oder Replay.

Die [Prüfung beim Webstart oder Build](../../../apps/web/lib/first-blood-build.ts)
vergleicht die spielrelevanten Paketquellen, Serverquellen, Daten und
Abhängigkeiten mit dem geprüften Git-Stand `40c863633e`. Sie berücksichtigt
auch unversionierte Quellen in diesen Bereichen. Die reine Anzeige,
der erzeugte Editor-Katalog, Bilddateien außerhalb der geprüften
Bereiche und Tests gehen nicht ein.
First Blood selbst bindet Kartenfakten, Analyse- und Belegrevision über FB-04.
Ohne überprüfbaren Git-Vergleich, etwa im Quellarchiv ohne Historie, oder
bei Abweichungen entfällt die historische Fehlzugwarnung zu Fixer. Nach Änderungen an der
Spielsoftware den Nachweis neu prüfen und die Webanwendung neu starten
bzw. bauen. Der Vergleich setzt voraus, dass Web und Spielserver aus
demselben Softwarestand stammen.

Der historische Nachweis gilt für Unlimited, `originalset_proteus`, sieben Agendapunkte
und `modern_open`. Die beiden Runner-Stufen normal und hard sind belegt.
Eine umbenannte Kopie mit derselben wirksamen Liste erhält denselben
Hinweis. Bereits ein anderer Pool oder abweichende Kartenmengen können
die Übereinstimmung aufheben. Für OldBoy und Maestro liegt bei Express
Shutdown eine ausgeführte Folge vor. Daraus entsteht keine Negativwarnung.

## Prüfungen

- [Vergleich der Ausgaben](../../../apps/web/app/api/decks/strategy-profile/first-blood-advice.test.ts)
  für alle 139 aktiven Standardlisten, umbenannte Editor-Kopien und die
  Deckauswahl im jeweiligen Listenformat mit allen öffentlichen Sets.
  Zusätzlich Fixer im belegten Regelkontext sowie Gegenproben mit anderer
  Liste, Stufe, Software und anderen Regeln. Korp-Fehlgriffe stammen
  ausschließlich aus Testdaten.
- [Auswahl und Anzeige](../../../apps/web/features/match-start/first-blood-selection.test.tsx)
  einschließlich derselben Liste bei verdeckter Zufallswahl, getrennter
  Paare, menschlicher Steuerung, ausstehender Antworten und Mischdecks.
  Die Prüfung deckt alle vier Stufen in DE, EN und FR ab. Grün und
  Rot werden mit synthetischen Urteilen geprüft.
- Historischer FB-05-Nachweis vor der Terminologieumstellung: isolierte
  Firefox-Prüfung mit der gerenderten Anzeige und der Web-API im
  Arbeitsspeicher. Bei 360 und 1280 Pixeln in DE, EN und FR liefen Fixer,
  TRQ 17, Publicity Network und Express Shutdown im hellen und dunklen
  Farbschema ohne horizontalen Überlauf. Dieser Nachweis bleibt gültig
  für den damaligen Stand, nicht als Sichtnachweis der neuen Texte.
- Lokale Abnahme der Terminologie und der neuen Strategieanzeige:
  [Prüfmatrix für die Oberfläche](../ui/bot-terminologie-abnahme.md).
  Browser- und Bildnachweise werden dort getrennt von Quellprüfungen geführt.

[FB-06](first-blood-fb-06.md) dokumentiert die unabhängigen Referenzfälle,
den Vergleich des Planspeichers und die Wiederaufnahme.
