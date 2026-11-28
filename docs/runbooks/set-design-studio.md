# Lokales NETGRID-Designstudio

Stand: 2026-11-28

## Start und Isolation

Voraussetzung sind Node 24 und eine funktionierende Codex-Anmeldung. Die
eigenständige Werkzeugabhängigkeit ist auf SDK und CLI 0.164.0 gebunden.
Im Verzeichnis `tools/set-design-studio/` einmalig ausführen:

```powershell
npm ci --ignore-scripts --workspaces=false
```

Der Studio-Starter ist ein eigenständiger lokaler Werkzeugstart. Er startet
weder den NETGRID-Spielserver noch den Webclient neu. Im eigenen Checkout:

```powershell
./scripts/start-set-design-studio.ps1 -SourceRepository C:/Projekte/NETGRID -Background -OpenBrowser
```

`SourceRepository` bezeichnet den Checkout mit den aktuellen Entwurfsquellen.
Ohne Parameter führt der eigene Checkout. Im ersten Studio-Worktree kommen
die 24 Kandidaten und CardSpec-Titel aus dem primären Checkout; Setbrief,
Studiovertrag, Skills und Rollenprofile kommen ausdrücklich aus dem
Studio-Checkout. Fehlende Quellen führen zu einer konkreten Diagnose.

Der Leitstand ist unter `http://localhost:4891` ausschließlich lokal
erreichbar. `-Port` erlaubt einen anderen nachweislich freien Port; 3100
und 8787 sind gesperrt. Ein belegter Port wird nicht übernommen.
Firefox ist der vorgesehene Browser. Die Loopback-Grenze gehört hier zur
privilegierten Studioverwaltung, nicht zum normalen LAN-Spielzugang.

Jeder Checkout verwendet seine eigene Datei
`data/local/set-design-studio/studio.sqlite`. `process.json` und die beiden
Controllerlogs liegen daneben. Keine dieser Dateien wird versioniert.
Der Starter verwendet ein verborgenes Fenster für Hintergrundprozesse.

## Zugriff von unterwegs

Der Studiozugriff bleibt ausschließlich lokal. Der Nutzer hat am 28.11.2026
ausdrücklich nur eine Einschätzung des mobilen Zugangs beauftragt und noch
keine Umstellung. Für einen späteren Auftrag wird der bereits für NETGRID
verwendete FRITZ!Box-VPN-Zugang bevorzugt.

Mit einem funktionierenden Handy-VPN führt der Weg über das private Heimnetz
zum laufenden Studiorechner. Die Oberfläche ist bereits bei 390 Pixel Breite
geprüft. Zusätzlich müssten Studio-Listener beziehungsweise interner Proxy,
Host-/Originbindung und eine auf den Betreiber begrenzte Anmeldung passend
eingerichtet und gegen den bestehenden lokalen Zugriff geprüft werden.
Die reine VPN-Verbindung hebt die aktuelle Loopback-Grenze nicht auf.
Der Rechner muss eingeschaltet und online bleiben.

Der geschätzte Aufwand beträgt bei vorhandenem funktionierendem Handy-VPN
ein bis zwei Stunden einschließlich Tests. Ein alternativer privater Zugang
ist [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve);
ein Browserzugang mit separater Anmeldung ist über
[Cloudflare Tunnel und Access](https://developers.cloudflare.com/cloudflare-one/setup/secure-private-apps/private-web-app/)
möglich. Die
[FRITZ!-Anleitung](https://uk.fritz.com/service/vpn/setting-up-a-wireguard-vpn-to-the-fritzbox-on-a-smartphone-or-tablet/)
beschreibt den mobilen VPN-Weg. Keine dieser Freigaben ist eingerichtet.
Status und Entscheidungen können bis dahin über den Chat laufen.

## Bedienung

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
5. **Unabhängige Review-Abnahme** entscheidet über vorgelegte Facharbeit.
   Annahme bestätigt ausschließlich die geleistete Prüfung. Eine Rückgabe
   bindet konkrete Schwächen und das Überarbeitungsziel, entwertet betroffene
   Folgearbeit und plant den ursprünglichen Autor erneut ein. Nach drei
   erfolglosen Autorenfassungen wird eine Entscheidung verlangt.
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

Die Kartenakte hält importierten Quelltext und Änderungsvorschläge getrennt.
Die Sprachwahl zeigt DE und EN getrennt. Ein fehlendes EN wird nicht durch
deutschen Text ersetzt. Vollständige zweisprachige Vorschläge erscheinen
im Reviewergebnis; ihre Annahme wird getrennt von Spielbarkeit ausgewiesen.
Ein Vorschlag überschreibt weder den führenden Kartentext noch die CardSpec.
Angenommene Reviews erzeugen keine Engine-, KI-, Balance- oder Poolfreigabe.
Bildproduktion und tatsächliche Partien mit den neuen Karten sind im ersten
Ausbau noch nicht angebunden und im Leitstand entsprechend ausgewiesen.

Der reine Folgeplan-Vertrag in `src/work-plan.ts` des Studio-Werkzeugs bindet
bis zu 16 weitere Aufgaben an Setbrief, Quellen und den vorherigen Reviewstand.
Er prüft Abhängigkeiten, verfügbare Fähigkeiten und den beauftragten Umfang.
Dieser Baustein ist geprüft, aber noch nicht an eine automatische Folge
mehrerer Läufe angeschlossen. Die durchgehende Ausführung eines vollständigen
Setauftrags einschließlich Übernahme neuer Kartenfassungen, Bildern und
Spieltests ist die nächste Ausbaustufe.

## Bindungen, Unterbrechungen und Diagnose

### Modell und Reasoning

Die Rollenprofile unter `.codex/agents/netgrid-set-*.toml` setzen `model`
und `model_reasoning_effort` ausdrücklich. Der aktuelle Zuschnitt ist:

| Rollen | Modell | Reasoning |
| --- | --- | --- |
| Koordinator, Regelredaktion, Balanceprüfung, Setabnahme, Review-Abnahme | `gpt-6-astra` | `max` |
| Implementierung, Studioqualität | `gpt-6.1-sol` | `xhigh` |
| Drei Designer, Namen, Art Direction, Playtestauswertung | `gpt-6.1-sol` | `high` |

Diese Kombinationen wurden am 28.11.2026 gegen die tatsächlich angebotene
Modellliste des gebundenen lokalen Codex-Clients geprüft. Vor jedem
Controllerstart wird der aktuelle Katalog erneut gelesen. Ein nicht
angebotenes Modell oder Reasoning verhindert den Start mit konkreter Diagnose.
Die Modellauswahl verleiht einer Rolle keine zusätzlichen Werkzeuge.

Die drei Designer bearbeiten begrenzte Entwurfsfragen mit `high`. Eine erste
breite Setgerüst-Runde mit `xhigh` endete bei allen drei Aufrufen mit
`max_output_tokens`, bevor ein gültiges Ergebnis vorlag. Das ist eine
technische Grenze des Einzelaufrufs und keine Kontingentvorgabe des Nutzers.
Der Adapter verlangt deshalb konkrete Ergebnisse bis etwa 1.200 Wörter,
höchstens vier Befunde und 12.000 Zeichen Vorschlagstext. Weitere Fragen
erhalten eigene Folgeaufträge. Weder eine größere Einzelgrenze noch ihre
genaue Höhe ist über die gebundene SDK-Schnittstelle belegt.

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

Die fachlichen Quellen besitzen führende Pfade und inhaltsgebundene Fassungen.
Für einen Agentenaufruf werden die benötigten Inhalte bereitgestellt; ein
Dateilink ersetzt den Modellkontext nicht. Abnahmen erhalten die vollständigen
ursprünglichen Eingaben aus dem gespeicherten Versuch, einschließlich damaliger
Codequellen und Ereignisse. Innerhalb dieses Pakets referenzieren gleiche
Quellen das vorhandene Eingabefeld oder einen einmalig enthaltenen Objektwert
mit Inhalts-Hash. Das vermeidet wiederholte Quelltexte im selben Prüfauftrag.
Gespeicherte Eingabestände pro Versuch bleiben bewusst erhalten, damit eine
Abnahme nach einem Quellenwechsel weiterhin genau zugeordnet werden kann.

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

Alle Verwaltungsbefehle erfordern eine lokale Sitzung, CSRF-Kennung und
passende Revision. Host, Origin und browserübergreifende Anfragen werden
geprüft. Rollen führen im ersten Ausbau keine Shell-, App-, MCP-, Websuch-
oder Dateimutationsaufträge aus. Der Controller lädt ihre Quellen ausdrücklich
in den lesenden SDK-Auftrag.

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

Ein echter SDK- und Firefox-Durchlauf ergänzt diese Prüfungen. Er ist
Review-Evidence für das Studio und keine Balance- oder Spielevidence für
die entworfenen Karten. Engine- und produktive KI-Gates sind erst bei
entsprechenden Änderungen erforderlich.
