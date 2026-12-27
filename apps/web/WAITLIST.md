# Collegare il modulo al foglio Google

1. Crea un foglio Google con la prima riga: `Data | Nome | Email | Ruolo | Servizio | Zona | Canale | Video`.
2. Estensioni > Apps Script, cancella tutto e incolla:

```js
function safe(v) {
  v = String(v || '').slice(0, 200);
  return /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
}
function reply(result) {
  return ContentService.createTextOutput(JSON.stringify({ result: result }))
    .setMimeType(ContentService.MimeType.JSON);
}
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var d = JSON.parse(e.postData.contents);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email || '')) return reply('invalid');
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    var n = sheet.getLastRow();
    var known = n > 1 ? sheet.getRange(2, 3, n - 1, 1).getValues().join('\n').toLowerCase().split('\n') : [];
    if (known.indexOf(d.email.toLowerCase()) < 0) {
      sheet.appendRow([new Date(), safe(d.name), safe(d.email), safe(d.role),
        safe(d.service), safe(d.zone), safe(d.source), safe(d.video)]);
    }
    return reply('ok');
  } catch (err) {
    return reply('error');
  } finally {
    lock.releaseLock();
  }
}
```

3. Esegui il deployment: Nuovo deployment > App web > Esegui come: te > Accesso: chiunque.
4. Copia l'indirizzo che finisce con `/exec` in `GOOGLE_SCRIPT_URL` (`src/app/landing/page.tsx`).
5. Registrati con una tua email e controlla che compaia la riga nel foglio.
