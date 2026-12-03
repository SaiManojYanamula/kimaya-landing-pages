# Kimaya Landing Pages — Enquiries Apps Script

This script receives consultation enquiries from the website, saves them to the spreadsheet and sends a notification email. The flow is:
1. The form posts to the Vercel Function `POST /api/enquiries`.
2. The function sends a signed request to this Apps Script Web App.
3. The script adds a row to the **Enquiries** tab of **Kimaya Landing Pages - Enquiries**.
4. It then sends an email to `info.kimayagynec@gmail.com`.

The website shows "Thank you…" only after this script confirms the row was saved.

> Use the hospital-owned Google account that owns the spreadsheet. Do **not** reuse a script, deployment or secret from any other website.

Files to copy into the Apps Script project:
- `Code.gs`
- `appsscript.json`, which sets the time zone to Asia/Kolkata, the runtime to V8, the minimum OAuth scopes and the Web App settings.

---

## 1. Create the Apps Script project
1. Open the spreadsheet **Kimaya Landing Pages - Enquiries**.
2. Check the **Enquiries** tab. Row 1 must be exactly:

   | A | B | C | D | E | F | G | H |
   |---|---|---|---|---|---|---|---|
   | Submission ID | Submitted At (IST) | Full Name | Phone Number | Landing Page | Email Status | Email Sent At (IST) | Email Attempts |

3. Go to **Extensions → Apps Script**. This creates a project bound to the spreadsheet. Rename it **Kimaya Landing Pages – Enquiries**.
4. Go to **Project Settings** (gear icon) and tick **Show "appsscript.json" manifest file in editor**.
5. In the editor:
   - replace the contents of `Code.gs` with this folder's `Code.gs`;
   - replace the contents of `appsscript.json` with this folder's `appsscript.json`;
   - save.

## 2. Spreadsheet ID
In the spreadsheet URL `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`, copy the `<SPREADSHEET_ID>` part.

## 3. Generate a dedicated API secret
On any computer with Node.js, run:
```
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```
- This gives a 64-character secret.
- Use it **only** for this project.
- Store it in a password manager. Never put it in Git, chat or email.

## 4. Script Properties
In **Project Settings → Script Properties → Add script property**, add:

| Property | Value |
|---|---|
| `SPREADSHEET_ID` | the ID from step 2 |
| `KLP_API_SECRET` | the secret from step 3 |
| `NOTIFY_EMAIL` | `info.kimayagynec@gmail.com` (optional; this is the default) |

## 5. Authorise and check the configuration
1. In the editor, select the function **`checkConfiguration`** and click **Run**.
2. Approve the permission prompt with the hospital account. The script asks for these permissions:
   - read and write this spreadsheet;
   - send email as you (MailApp);
   - manage its own triggers.
3. The execution log must show `OK: … 8 headers valid …`.

`checkConfiguration` only reads. It writes nothing and sends nothing.

## 6. Deploy the Web App
1. Go to **Deploy → New deployment**, open **Select type** (gear icon) and choose **Web app**.
2. Set:
   - **Description:** `Kimaya landing pages enquiries v1`
   - **Execute as:** **Me** (the hospital account)
   - **Who has access:** **Anyone**. The website's server must be able to call the Web App without signing in. Every request must carry a valid HMAC signature made with the secret, a fresh timestamp and a single-use nonce. Unsigned, tampered, expired or replayed requests are rejected without touching the sheet.
3. Click **Deploy** and copy the **Web app URL**. It looks like `https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec`.

> When you change `Code.gs` later, use **Deploy → Manage deployments → Edit → Version: New version**. The URL stays the same. A *New deployment* would create a new URL.

## 7. Email retry trigger
In the editor, select **`installRetryTrigger`** and click **Run**. This creates one time-driven trigger that runs `retryPendingEmails` every 15 minutes. Running it again replaces the trigger rather than adding a duplicate.

What the trigger does:
- It retries rows whose **Email Status** is `Pending`, up to 10 per run.
- After 5 failed attempts the status becomes `Failed`. Staff should then contact the patient using the row in the sheet.
- If the daily MailApp quota is used up, rows stay `Pending`, no attempt is counted, and they are retried after the quota resets. A consumer Gmail account has a limit of roughly 100 recipients a day; Workspace accounts have more.
- To check: open **Triggers** (clock icon) and confirm there is one `retryPendingEmails` trigger, time-based, every 15 minutes.

## 8. Vercel environment variables
Set these in Vercel → Project → **Settings → Environment Variables**, for the **Production** environment:

| Name | Value |
|---|---|
| `KLP_APPS_SCRIPT_URL` | the Web app URL from step 6 |
| `KLP_API_SECRET` | the same secret as in step 4 |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | optional, for persistent rate limiting |

Changes take effect on the next deployment. Without these variables, the endpoint returns "temporarily unavailable" and the form shows its failure message. It never fakes success.

## 9. Go-live test (after approval only)
1. Submit one clearly marked test enquiry on the production site, for example the name `Test Kimaya Team` with a staff phone number.
2. Confirm all of the following:
   - one new row appears;
   - the phone number is shown as text with `+91`;
   - **Email Status** is `Sent`, with a time in **Email Sent At (IST)**;
   - the email arrives at `info.kimayagynec@gmail.com`.
3. Delete or mark the test row afterwards.

---

## How it behaves

- **Order:** the row is saved first, with Email Status `Pending`, and only then is the email attempted. An email failure never loses the enquiry.
- **Duplicates:**
  - Each request carries a submission ID derived from the browser's request key, so a retried request never creates a second row.
  - The same phone number and page again within 10 minutes counts as the same enquiry.
- **Concurrency:** all writes happen under `LockService`. Each email is claimed before sending, so two executions cannot send the same enquiry at the same time.
- **Possible duplicate email:** if MailApp accepts an email but the script fails before writing `Sent`, a cache marker usually stops a resend. If that marker has also expired, which takes 6 hours, the retry can send the email a second time. Staff may rarely see two emails with the same Submission ID.
- **Delivery:** "Sent" means MailApp **accepted** the email. It does not guarantee inbox delivery; check the Spam folder too.
- **Privacy:**
  - The email contains only the submission ID, name, phone number and time. It has no treatment, page or campaign information.
  - The sheet stores only the 8 columns: no campaign parameters, tracking IDs or IP addresses.
  - Logs contain no names or phone numbers.
- **Formula safety:** columns A–G are written as plain text, and names must start with a letter. Nothing a visitor types can become a spreadsheet formula.
- **Rate limits** (kept in Apps Script and shared across all requests):
  - 5 new enquiries per visitor per 10 minutes;
  - 3 per phone number per hour;
  - 60 in total per hour.
- **Fail-safe:** if the spreadsheet ID, tab or headers are wrong, the script refuses to write and the website shows its failure message. It never creates spreadsheets or tabs.
