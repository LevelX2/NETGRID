# Gedeckte Creditfelder nach erfolgreichem Run

Eine installierte offene Runner-Ressource kann getrennte öffentliche Creditfelder
für HQ, F&E und Archiv führen. CardSpec ordnet jedem unterstützten Zentralfort
seine eigene positive ganze Startmenge zu. Die Felder gehören zur aktuellen
Installation, nicht zur Definition oder zum Runner-Standardvorrat. Es handelt
sich nicht um Virusmarker, eingesparte Run-Kosten oder einen verfügbaren
Zahlungsvorrat.

- Erst der nächste tatsächliche Runner-Zugstart füllt die Felder aus der Bank.
  Das Start-Ereignis berichtet Quelle, Fort und Betrag getrennt.
- Die Engine leert nach dem tatsächlich erfolgreichen Run das zum Erfolg
  gehörende Fortfeld vollständig und gibt die Credits über den gemeinsamen
  Zahlungs- und Gewinnpfad an den Runner. Vorläufige Fortziele, abgebrochene
  Runs, wiederholte Runs auf ein geleertes Feld und Nebenforts zahlen nicht.
  Die Auszahlung findet vor dem Zugriff statt, nicht als Zugriffsersatz.
- Offene Restfelder verfallen am eigenen Zugende; beim Verlassen der Installation
  verliert die Karte alle Felder. Weder Wartung noch Wiederinstallation erzeugen
  einen neuen Zugstart.
- Beide PlayerViews und die Spielchronik zeigen die öffentlichen Felder und die
  tatsächlichen Änderungen. Die KI berücksichtigt nur aktuell in ihrer Ansicht
  vorhandene Felder bei der Bewertung des jeweiligen Runziels. Sie handelt
  weiterhin über die normale LegalAction und behandelt das Guthaben nicht als
  vor dem Erfolg verfügbar.

Dreibrücken (MW-R83) startet alle drei Felder mit je zwei Credits. Die
Seltenheit `rare` ist ergänzt, weil die Kartenvorlage keine Seltenheit vorgibt
und die Karte mehrere Runs eines Zuges als eigene Wirtschaftsstrategie
belohnt. Das ist keine zusätzliche Balanceänderung.
