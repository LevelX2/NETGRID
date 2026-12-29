# Picasso · NETGRID-Kartenbilder verbessern

Picasso ist der Einstieg für jede neue Bildrunde. Wir ersetzen schwache
Illustrationen durch eigenständige Motive, die beim Spielen erkennbar sind
und zur Bedeutung der Karte passen. Die technischen Anleitungen bündelt die
[Bildverwaltung](README.md).

## Stand und nächste Entscheidung

Die [aktive Auswahl](../../../data/card-assets/delivery-selection.json) ist
v6. Gegenüber v1 haben 101 von 976 Karten eine andere Illustration.
In Runde 6 liegen 20 Vorschläge aus den 875 unveränderten Motiven vor.
Die lokale Galerie liegt im Worktree `codex/bildreview-runde6` unter
`output/bildreview-runde6/index.html`. Sie zeigt die bisherigen Karten
und die Bildideen. Neue Illustrationen und ihre Übernahme sind offen.
Nach Abschluss der Runde diesen Absatz aktualisieren und den Verweis auf
die Arbeitsgalerie entfernen.

| Runde | Paketstand | Ergebnis                                                                       |
| ----- | ---------- | ------------------------------------------------------------------------------ |
| 1     | v2         | 20 Illustrationen. Rücksicherung nach frischem Download aus OneDrive geprüft.  |
| 2     | v3         | 20 Illustrationen. Inkrementelle Sicherung mit automatischer Speicherprüfung.  |
| 3     | v4         | 20 neue Motive und zwei Handkorrekturen. Elf Karten mit neuen Stimmungstexten. |
| 4     | v5         | 20 Illustrationen. 14 Karten mit neuen Stimmungstexten.                        |
| 5     | v6         | 20 Illustrationen. 14 Karten mit neuen Stimmungstexten.                        |

Die 102 Änderungen betreffen 101 Karten. „In dieser Reihenfolge“ (MW-R31)
wurde zweimal überarbeitet. Bei v3 bis v6 erfolgte die Rücksicherung aus
dem synchronisierten OneDrive-Ordner. Die
[Veröffentlichungsdaten](../../runbooks/card-asset-publication.md#veröffentlichter-und-anonym-geprüfter-bestand)
enthalten die geprüften Paketstände und die Prüfsummen für eine erneute Rücksicherung.

## Woran wir eine Verbesserung erkennen

In Spielgröße soll eine Figur, eine Handlung oder eine markante Form
sofort erkennbar sein. Bei „Gideons Pfandhaus“ lohnt sich etwa die Frage,
ob der Blick zuerst auf das geprüfte Pfand fällt oder im Halbdunkel des
Ladens hängen bleibt. Ein heller Umriss allein hilft wenig, wenn der
interessante Teil des Motivs hinter dem Titel oder einem Symbol liegt.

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
   nur fehlende Dateien sichern, Synchronisierung und Rücksicherung
   prüfen. Die freigegebenen Pakete als Entwürfe hochladen, zurückladen,
   mit dem Plan abgleichen und erst dann veröffentlichen.
   Anonymen Erstbezug, Aktualisierung, erneuten Bezug und Offline-Betrieb
   prüfen. Die lokale Integration nach `main` braucht eine eigene Freigabe.

## Was nach einer Runde bleibt

Den Stand hier aktualisieren und pro abgeschlossener Runde eine kurze
Ergebniszeile ergänzen. Die technischen Werte für die Wiederherstellung
einmal im Veröffentlichungs-Runbook festhalten. Die eigentlichen Bilder,
benötigte Vorgängerarchive und privaten Sicherungen bleiben erhalten.

Zum Abschluss die Verweise und Nutzer der Arbeitsdateien prüfen. Mit
expliziter Freigabe für den konkreten Umfang nach dem
[Cleanup-Runbook](../../runbooks/netgrid-cleanup.md) entbehrliche Entwürfe,
Vergleichsgalerien, Testkopien, lokale Plan- und Indexkopien, Prüfprotokolle
und leere Rundenordner entfernen. Den Arbeits-Worktree erst nach vollständiger
Integration und Abschluss der laufenden Arbeiten bereinigen.
Bei einer offenen Störung hier festhalten, welche Datei wofür und bis
wann gebraucht wird. Eine neue Wiederherstellungsprüfung verwendet die
gesicherten Pakete und die unabhängig dokumentierten Prüfsummen.
