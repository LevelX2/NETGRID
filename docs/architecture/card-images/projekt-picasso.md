# Picasso · NETGRID-Kartenbilder verbessern

Picasso ist der Einstieg für jede neue Bildrunde. Wir ersetzen schwache
Illustrationen durch eigenständige Motive, die beim Spielen erkennbar sind
und zur Bedeutung der Karte passen. Die technischen Anleitungen bündelt die
[Bildverwaltung](README.md).

## Aktueller Stand

Die [aktive Auswahl](../../../data/card-assets/delivery-selection.json) verbindet
Spielbilder v11 mit Produktionsbildern v10. Die Textkorrektur für Pavit Bharat
in v11 ändert kein Motiv. Gegenüber v1 haben 201 von 976 Karten eine andere Illustration.
Für die nächste Auswahl bleiben 775 bisher unveränderte Motive.

| Runde | Paketstand | Ergebnis                                                                       |
| ----- | ---------- | ------------------------------------------------------------------------------ |
| 1     | v2         | 20 Illustrationen. Rücksicherung nach erneutem Cloud-Download geprüft.         |
| 2     | v3         | 20 Illustrationen. Inkrementelle Sicherung mit automatischer Speicherprüfung.  |
| 3     | v4         | 20 neue Motive und zwei Handkorrekturen. Elf Karten mit neuen Stimmungstexten. |
| 4     | v5         | 20 Illustrationen. 14 Karten mit neuen Stimmungstexten.                        |
| 5     | v6         | 20 Illustrationen. 14 Karten mit neuen Stimmungstexten.                        |
| 6     | v7         | 20 Illustrationen, davon vier in früher CGI. Acht neue Stimmungstexte.         |
| 7     | v8         | 20 Illustrationen. Alle Kartentexte und Spielwerte bleiben gleich.             |
| 8     | v9         | 30 Illustrationen. Nuri Fenn trägt auf Deutsch den Untertyp „Kontakt“.         |
| 9     | v10        | 30 Illustrationen. Vier französische Drucke mit größerer Regelschrift.         |

Die 202 Änderungen betreffen 201 Karten. „In dieser Reihenfolge“ (MW-R31)
wurde zweimal überarbeitet. Bei v3 bis v10 erfolgte die Rücksicherung aus
dem synchronisierten Ordner. Die
[Veröffentlichungsdaten](../../runbooks/card-asset-publication.md#veröffentlichter-bestand)
enthalten die geprüften Paketstände und die Prüfsummen der veröffentlichten Dateien.

## Woran wir eine Verbesserung erkennen

In Spielgröße soll eine Figur, eine Handlung oder eine markante Form
sofort erkennbar sein. Bei „Gideons Pfandhaus“ lohnt sich etwa die Frage,
ob der Blick zuerst auf das geprüfte Pfand fällt oder im Halbdunkel des
Ladens hängen bleibt. Ein heller Umriss allein hilft wenig, wenn der
interessante Teil des Motivs hinter dem Titel oder einem Symbol liegt.

## Die Welt hinter dem Namen

Das [ursprüngliche Netrunner von 1996](https://www.arasaka.de/content/introduction/whatisnetrunner.html)
greift die Welt von [Cyberpunk 2020](https://sf-encyclopedia.com/entry/cyberpunk_game)
auf. Der [Verlag](https://rtalsoriangames.com/cyberpunk/) ordnet Cyberpunk RED
zeitlich zwischen 2020 und 2077 ein. Diese späteren Epochen können andere
Technik und gesellschaftliche Verhältnisse zeigen. Bei Eigennamen
und Berufsbezeichnungen zuerst nachsehen, welche Rolle sie in der
ursprünglichen Spielwelt spielen. Beispiele aus Runde 6 helfen bei der Auswahl.

- **The Shell Traders** sind unabhängige Runner in Kiribati. Sie handeln
  mit Code und Daten, die auf Datenträgern per Post oder Kurier reisen.
  Der Versand erklärt die Wartezeit bis zur Installation. Auf der Karte wird
  die Muschel zum Siegel auf einem Luftpostbrief.
  [The Top Runners’ Quarterly, AI Advisor, S. 55–56](https://www.arasaka.de/content/articles/trq/ai_advisor/aiadvisor.pdf#page=55)
- **Crash Everett, Inventive Fixer** heißt auf Deutsch „Tüftler“. Ein
  [Fixer](https://deaduplink.com/cyberpunk-2020-knowledge-base/roles/fixer)
  organisiert über seine Kontakte auch schwer beschaffbare Ware. Zwei
  Angebote auf Bildtelefonen erklären, warum Crash mehr Auswahl verschafft.
- **Danshi License** lässt den Runner Tags entfernen.
  [Danshi ID](https://deaduplink.com/cyberpunk-2020-knowledge-base/corporations/danshi-id)
  wird im _Chromebook 1_ mit einem Gerät für Dienstausweise in Verbindung
  gebracht. Die abziehbare Fahndungsfolie auf dem Passbild ist unsere
  Deutung. Ob diese Lizenz mit genau diesem Gerät entstand, bleibt offen.
- **Vienna 22** gibt nach erfolgreichen Runs mehr Einblick ins HQ. Im
  Spiegelbild des Hauses leuchten daher mehr Fenster als in der Fassade.
  Die Herkunft der Zahl 22 ist ungeklärt.

Bei der gemeinsamen Sichtung gezielt auch frühe 3D-Computergrafik prüfen.
Für eine Netzszene eignen sich einfache Polygonkörper, harte Schlagschatten,
Spiegelungen, gerasterte Verläufe und unnatürliche Perspektiven. Leuchtende
Vektorlinien allein erzeugen einen anderen Eindruck. Für eine manipulierte
Pressemeldung kann die sichtbare Schnittkante einer Fotomontage mehr erzählen.

## Von der Auswahl bis zur Abnahme

1. **Auswählen.** Den aktuellen Paketstand und die klein dargestellte
   Karte im Rahmen ansehen. Bereits ersetzte Motive über die Prüfsummen
   der Illustrationen je `printingId` erkennen. Konkrete Funde aus Partien
   haben Vorrang. Üblicherweise 20 Kandidaten mit jeweils einem konkreten
   Mangel und einer neuen Idee zeigen. Frühere Motive bei begründetem
   Korrekturbedarf erneut aufnehmen.
2. **Den Namen verstehen.** Originaltitel, Übersetzung, Funktion und
   Stimmungstext anhand der [Kartenquellen](../card-rules/card-authoring-sources.json)
   gemeinsam lesen. Bei „misc.for-sale“ gibt der Untertyp BBS den Hinweis
   auf digitale Kleinanzeigen. Bei ungeklärten Namen die Bildidee aus der
   Kartenwirkung entwickeln und Vermutungen kenntlich machen.
3. **Entwerfen und vergleichen.** Die [Bildregel](../../set-design/knowledge/set-design-defaults.md#bildsprache-des-klassischen-netrunner)
   anwenden. Je nach Motiv auch Fotomontage, Siebdruck oder die
   Computergrafik der 1970er-Jahre einsetzen.
   Klare Silhouetten, Kontrast, Hände, Proportionen und Beschnitt im
   tatsächlichen Bildfenster prüfen. Bisherige und neue
   Karte in gleicher Größe nebeneinander zeigen. Wo Platz bleibt,
   kurze Stimmungstexte mit einer Pointe oder einem Rätsel vorschlagen.
   Jede Karte lässt sich einzeln annehmen, verwerfen oder nachbessern.
4. **Produzieren.** Nur angenommene Änderungen im
   [Full-Worktree](../../runbooks/card-asset-workspaces.md) umsetzen.
   Für DE, EN und FR Bildzuordnung, Lesbarkeit, vollständige Texte und
   unveränderte Spielregeln prüfen. Die geänderten Dateien mit der
   Freigabe abgleichen.
5. **Sichern und veröffentlichen.** Nach dem
   [Veröffentlichungsablauf](../../runbooks/card-asset-publication.md)
   den konkreten Plan freigeben lassen. Freien Cloudspeicher prüfen,
   nur fehlende Dateien sichern und die Synchronisierung bestätigen.
   Die neuen Uploads mit dem Plan abgleichen, veröffentlichen und die
   GitHub-Attestierung prüfen. Nur auf ausdrücklichen Auftrag eine
   Rücksicherung oder einen vollständigen Erstbezug durchführen.
   Die lokale Integration nach `main` braucht eine eigene Freigabe.

## Was nach einer Runde bleibt

Den Stand hier aktualisieren und pro abgeschlossener Runde eine kurze
Ergebniszeile ergänzen. Die veröffentlichten Prüfsummen im
[Veröffentlichungs-Runbook](../../runbooks/card-asset-publication.md#abschluss-einer-bildrunde)
festhalten. Die Nachweise für die Wiederherstellung
[privat aufbewahren](../../decisions/documentation-structure.md#private-dokumentation).
Die Bilder, benötigte Vorgängerarchive und privaten Sicherungen bleiben erhalten.

Zum Abschluss die Verweise und Nutzer der Arbeitsdateien prüfen. Mit
expliziter Freigabe für den konkreten Umfang nach dem
[Cleanup-Runbook](../../runbooks/netgrid-cleanup.md) entbehrliche Entwürfe,
Vergleichsgalerien, Testkopien, lokale Plan- und Indexkopien, Prüfprotokolle
und leere Rundenordner entfernen. Den Arbeits-Worktree erst nach vollständiger
Integration und Abschluss der laufenden Arbeiten bereinigen.
Bei einer offenen Störung hier festhalten, welche Datei wofür und bis
wann gebraucht wird. Eine neue Wiederherstellungsprüfung verwendet die
gesicherten Pakete und die unabhängig dokumentierten Prüfsummen.
