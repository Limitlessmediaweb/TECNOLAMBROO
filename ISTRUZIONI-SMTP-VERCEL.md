# Inserire su Vercel la password email di info@tecnolambro.it (Aruba)

Queste variabili le inserisci tu a mano. Nessuno le vede in chat e non vanno scritte in nessun file del progetto.
Situazione verificata il 04/12/2026: sul progetto Vercel `tecnolambroooo` non c'è ancora nessuna variabile per email, Blob o pulizia.

## 1. Dove si inseriscono
1. Vai su **vercel.com**, apri il progetto **tecnolambroooo**, poi **Settings → Environment Variables**.
2. Per ogni riga della tabella sotto:
   - premi **Add New**;
   - scrivi il **Key** (il nome) esattamente come in tabella;
   - scrivi il **Value**;
   - in **Environments** spunta **Production** (e anche **Preview** se vuoi provare l'invio vero sull'anteprima);
   - per le password attiva **Sensitive**: dopo il salvataggio non si può più leggere, nemmeno da te;
   - premi **Save**.

## 2. Variabili per l'email via Aruba
| Key | Value | Note |
|---|---|---|
| `SMTP_PASS` | la password della casella info@tecnolambro.it | **Sensitive**. È lei che accende l'invio via Aruba |
| `SMTP_HOST` | `smtps.aruba.it` | server di posta in uscita di Aruba |
| `SMTP_PORT` | `465` | porta con SSL. Non usare 25 né 587 |
| `SMTP_USER` | `info@tecnolambro.it` | l'indirizzo completo, che è anche il nome utente |
| `QUOTE_FROM_EMAIL` | `Tecnolambro <info@tecnolambro.it>` | mittente delle email del preventivo |
| `QUOTE_TO_EMAIL` | `info@tecnolambro.it` | dove arrivano le richieste |

Attenzione:
- **Non** creare anche `RESEND_API_KEY`: se esiste, il sito usa Resend al posto di Aruba.
- **Non** creare `QUOTE_TEST_MODE` in Production. In produzione viene comunque ignorata.

## 3. Variabili per la pulizia automatica dei file (24 mesi)
| Key | Value | Note |
|---|---|---|
| `CRON_SECRET` | una stringa casuale lunga (vedi sotto) | **Sensitive**. Senza questa, la pulizia notturna non parte |
| `BLOB_READ_WRITE_TOKEN` | non la scrivi tu | la crea Vercel quando colleghi lo spazio Blob (passo 4) |

Per generare il `CRON_SECRET` sul tuo PC, incolla in PowerShell il comando qui sotto e copia il risultato dentro Vercel:
```powershell
-join ((48..57)+(65..90)+(97..122) | Get-Random -Count 40 | ForEach-Object {[char]$_})
```

## 4. Collegare lo spazio per i file grandi (Vercel Blob)
Serve per i file oltre 4,5 MB. Senza, il sito chiede al cliente di mandarli via email.
1. Vai su **Storage → Create Database → Blob**, dagli un nome (es. `tecnolambro-file`) e premi **Create**.
2. Premi **Connect Project**, scegli **tecnolambroooo** e gli ambienti **Production** e **Preview**.
3. Vercel aggiunge da solo `BLOB_READ_WRITE_TOKEN`.

La pulizia gira ogni notte alle 03:00 UTC e cancella i file caricati da più di 24 mesi (`vercel.json` → `/api/cron/pulizia-blob`). Puoi controllarla in **Settings → Cron Jobs**.

## 5. Rendere effettive le variabili
Le variabili valgono solo per i deploy fatti **dopo** averle salvate. Quindi:
1. vai in **Deployments**;
2. sull'ultimo deploy premi **⋯ → Redeploy**;
3. non spuntare "Use existing Build Cache".

## 6. Prova
1. Apri il sito (anteprima o produzione).
2. Fai una richiesta di preventivo di prova con il tuo indirizzo email e un PDF piccolo.
3. Deve arrivare:
   - un'email a info@tecnolambro.it;
   - una conferma all'indirizzo che hai inserito nel form.
4. Se non arriva niente, vai in **Deployments → il deploy → Logs** e cerca `[quote]`. Gli errori più comuni:
   - `Invalid login`: password sbagliata, oppure la casella ha l'SMTP disattivato nel pannello Aruba (Webmail → Impostazioni);
   - `timeout`: porta sbagliata. Deve essere 465.

## Se cambi la password della casella su Aruba
Aggiorna `SMTP_PASS` su Vercel (Edit, nuova password, Save) e fai di nuovo **Redeploy**. Altrimenti i preventivi dal sito smettono di arrivare.
