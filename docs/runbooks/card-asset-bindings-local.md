# Kartenbildbindungen und Bestandsabgleich

Der Windows-Release-Build verlangt im Modus `verified` zusätzlich eine explizit
geprüfte Spielpaket-Auswahl (siehe [Auslieferung](card-asset-delivery.md)) und
prüft deren WebP-Dateien anhand von SHA-256 und Bytezahl. Die folgenden
Bestands- und Generatorwerkzeuge sind ein getrennter, rein lesender
Quellbildabgleich; sie stellen keine Installer-Bildquelle bereit.
Ein unbekannter oder fehlender Prüfmodus bricht die Auswahl ab.

## Inventar vor der Auslagerung

Im vollständigen Checkout mit den tatsächlichen WebP-Dateien ausführen.
Die Ausgabe außerhalb der versionierten Dateien ablegen.

```powershell
node --import tsx scripts/card-asset-inventory.mjs > card-asset-inventory.json
```

Der vollständige Lauf gleicht die Auswahl zusätzlich mit der früheren
Git-Prüfung ab und liest die versionierten Textverweise. Ein unvollständiger
Abgleich, abweichende Windows-Ziele und fehlende Metadaten ergeben einen
Fehlerstatus. `--metadata-only` überspringt WebP-Inhalte, Windows-Vergleich
und Bereinigungsvorschau. Beobachtete Bytes sind keine Paketfreigabe.

Für jede Bindung erfasst der Bericht Katalog- und Druckkennung, Sprache
oder Identität, Familie, logischen Windows-Pfad ohne `app/netgrid-images/`,
Quellpfad, SHA-256 und Bytezahl. Identitäten verwenden `identity` im Inventar
und weiterhin `en` im Windows-Transport. Mehrere Bindungen dürfen denselben
Inhalt verwenden. Katalog, Familien und Browserprojektion müssen übereinstimmen.

`sources` enthält auch versionierte Motive in den Art-Verzeichnissen des
Studios und der Kartenfamilien, selbst wenn das Manifest nur den Hash nennt.
`designReferences` führt übrige Designbilder gesondert auf.
`requiredEarlierFullCards`, `fixedReferences` und `unknownUses` vor jeder
Bereinigung prüfen. Die Vorschau aus `pruneCardImageDerivatives({write:false})`
gilt nur für diesen Checkout. Alle anderen Worktrees, ihre lokalen Änderungen
und externe Verwendungen separat abgleichen. Historische Quellkarten von MW-C69,
englische Quellkarten aus `crop-provenance.json`, französische Manifeste,
lokal erzeugte Rohlinge im Entwurf und die Ausschnitte schützen.
Die Vorschau erteilt keine Löschfreigabe.

## Bindungen bei neuen Bildern pflegen

Die Familienmanifeste enthalten je Fassung `sha256` und `byteSize`.
Feste deutsche Vollkarten verwenden `rendered.fullSha256` und
`rendered.fullByteSize` in `cards.de.json`. Die beiden Systemidentitäten
stehen unter `systemIdentities` in `scripts/card-image-manifests.json`.
Bei einem gewollten Austausch am festen Pfad zuerst die überprüften
Quelldaten aktualisieren. Abgeleitete Browserdaten nur per Aktivierung erzeugen.

Nach der regulären Bildproduktion und Aktivierung die Bindungen im
vollständigen Checkout überprüfen. Wenn neue Familienfassungen mit
bestätigtem SHA-256 noch keine Größe enthalten, diese über `--write`
ergänzen und die Aktivierung kontrollieren.

```powershell
node --import tsx scripts/generate-card-asset-bindings.mjs
node --import tsx scripts/generate-card-asset-bindings.mjs --write
corepack pnpm check:display-assets
```

Im Modus `verified` arbeitet der Generator-Quellabgleich ohne Git-Objekte.
Bei fehlenden oder widersprüchlichen Prüfsummen die Quelle untersuchen.
Ein neuer fester Pfad braucht eine explizite Bindung. Der Generator ersetzt
keine beschädigte Prüfsumme durch die gemessene.

Für den einmaligen Abgleich ausgehend von `legacy` dient
`node --import tsx scripts/generate-card-asset-bindings.mjs --write --enable`.
Zuvor Inventar und Rücksicherung bestätigen. Der Wechsel setzt
identische Windows-Ziele, Karten, Sprachen und Hashes voraus. Die lokale
Gegenprobe vom 25.12.2026 auf Basis `87c6c7e5ec` bestätigte alle 2.930
Bindungen auch ohne Git im isolierten Ziel. Der [Paketbau](card-asset-packages.md)
verwendet dieselben Bindungen.

## Gezielt testen

```powershell
node --import tsx --test scripts/lib/card-asset-bindings.test.mjs scripts/activate-card-image-manifests.test.mjs
```

Der Test der Set-Cover-Quellen benötigt die echten Marken- und Bilddateien.
