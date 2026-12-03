/**
 * Kimaya Landing Pages — Enquiries Web App (Google Apps Script, V8 runtime)
 *
 * Receives HMAC-signed enquiries from the Vercel function POST /api/enquiries,
 * saves them to the existing "Enquiries" tab of the hospital-owned spreadsheet
 * "Kimaya Landing Pages - Enquiries", then sends a MailApp notification.
 *
 * Script Properties (Project Settings → Script Properties):
 *   SPREADSHEET_ID   ID of "Kimaya Landing Pages - Enquiries"
 *   KLP_API_SECRET   shared HMAC secret (same value as the Vercel env var)
 *   NOTIFY_EMAIL     optional; defaults to info.kimayagynec@gmail.com
 *
 * One-time setup functions to run from the editor: checkConfiguration(),
 * installRetryTrigger(). See apps-script/README.md.
 *
 * This script never creates spreadsheets or tabs, never stores campaign
 * parameters / tracking IDs / IP addresses, and never logs names or numbers.
 */

var CONFIG = {
  SHEET_NAME: 'Enquiries',
  HEADERS: ['Submission ID', 'Submitted At (IST)', 'Full Name', 'Phone Number', 'Landing Page',
            'Email Status', 'Email Sent At (IST)', 'Email Attempts'],
  TIMEZONE: 'Asia/Kolkata',
  DATE_FORMAT: 'dd-MM-yyyy HH:mm:ss',
  ALLOWED_PAGES: ['/', '/fertility/', '/mtp/', '/uterus-fibroids/', '/hysterectomy/',
                  '/myomectomy/', '/samhitha-campaign/', '/generic-gynecology/'],
  DEFAULT_NOTIFY_EMAIL: 'info.kimayagynec@gmail.com',
  EMAIL_SUBJECT: 'New Website Consultation Enquiry',
  MAX_EMAIL_ATTEMPTS: 5,
  RETRY_BATCH: 10,
  MAX_BODY_CHARS: 10000,
  TS_SKEW_MS: 5 * 60 * 1000,      // accepted clock difference for signed requests
  NONCE_TTL_S: 15 * 60,           // replay window (> 2 x TS_SKEW)
  IDEMPOTENCY_TTL_S: 6 * 60 * 60, // CacheService maximum
  DEDUPE_TTL_S: 10 * 60,          // same phone + page within 10 minutes = duplicate
  CLAIM_TTL_S: 5 * 60,            // email send claim
  SENT_MARK_TTL_S: 6 * 60 * 60,
  RATE: {                         // persistent across requests (CacheService, under lock)
    ipMax: 5, ipWindowS: 10 * 60,
    phoneMax: 3, phoneWindowS: 60 * 60,
    globalMax: 60, globalWindowS: 60 * 60
  }
};

var STATUS = { PENDING: 'Pending', SENT: 'Sent', FAILED: 'Failed' };
var NAME_RE = /^\p{L}[\p{L}\p{M} .'’-]*$/u;

// ---------------------------------------------------------------------------
// Web App entry point

function doPost(e) {
  var verifiedNonce = null;
  try {
    var raw = e && e.postData && typeof e.postData.contents === 'string' ? e.postData.contents : '';
    if (!raw || raw.length > CONFIG.MAX_BODY_CHARS) return respond_(null, { ok: false, code: 'invalid_request' });

    var env;
    try { env = JSON.parse(raw); } catch (err) { return respond_(null, { ok: false, code: 'invalid_request' }); }
    if (!env || env.v !== 1 || typeof env.ts !== 'number' || typeof env.nonce !== 'string' ||
        typeof env.payload !== 'string' || typeof env.sig !== 'string' || !/^[0-9a-f]{32}$/.test(env.nonce)) {
      return respond_(null, { ok: false, code: 'invalid_request' });
    }

    var secret = getSecret_();
    var expected = hmac_(secret, 'v1\n' + env.ts + '\n' + env.nonce + '\n' + env.payload);
    if (!constantTimeEquals_(expected, env.sig)) return respond_(null, { ok: false, code: 'unauthorized' });
    if (Math.abs(Date.now() - env.ts) > CONFIG.TS_SKEW_MS) return respond_(null, { ok: false, code: 'expired' });
    verifiedNonce = env.nonce;

    var p;
    try { p = JSON.parse(env.payload); } catch (err) { return respond_(verifiedNonce, { ok: false, code: 'invalid_request' }); }
    var invalid = validatePayload_(p);
    if (invalid) return respond_(verifiedNonce, invalid);

    var result = saveEnquiry_(p, env.nonce);
    if (!result.ok) return respond_(verifiedNonce, result);

    // The enquiry is saved. Email delivery is attempted afterwards and never
    // affects the saved row; failures are retried by retryPendingEmails().
    var emailStatus = result.duplicate ? 'n/a' : safeTrySendEmail_(result.rowSubmissionId);
    return respond_(verifiedNonce, {
      ok: true, saved: true, duplicate: !!result.duplicate,
      submissionId: p.submissionId, emailStatus: emailStatus
    });
  } catch (err) {
    var code = err && err.name === 'ConfigError' ? 'config' : 'server_error';
    console.error('doPost failed: ' + code + (err && err.name === 'ConfigError' ? ' — ' + err.message : ''));
    return respond_(verifiedNonce, { ok: false, code: code });
  }
}

function doGet() {
  return ContentService.createTextOutput('Method not allowed').setMimeType(ContentService.MimeType.TEXT);
}

// ---------------------------------------------------------------------------
// Save (under the script lock)

function saveEnquiry_(p, nonce) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, code: 'busy' };
  try {
    var cache = CacheService.getScriptCache();

    // Replay protection: each signed request (nonce) is accepted once.
    if (cache.get('n:' + nonce)) return { ok: false, code: 'replay' };
    cache.put('n:' + nonce, '1', CONFIG.NONCE_TTL_S);

    var sheet = getSheet_(); // validates the 8 headers; throws ConfigError

    // Idempotency: the same submission ID is saved once.
    var knownHash = cache.get('sid:' + p.submissionId);
    if (knownHash) {
      if (knownHash !== p.payloadHash) return { ok: false, code: 'idempotency_conflict' };
      return { ok: true, duplicate: true };
    }
    if (findRowById_(sheet, p.submissionId)) {
      cache.put('sid:' + p.submissionId, p.payloadHash, CONFIG.IDEMPOTENCY_TTL_S);
      return { ok: true, duplicate: true };
    }

    // Duplicate protection: same phone + page again within 10 minutes is
    // treated as the same enquiry (no second row, no second email).
    var dedupeKey = 'd:' + sha256Hex_(p.phone + '|' + p.page);
    if (cache.get(dedupeKey)) {
      cache.put('sid:' + p.submissionId, p.payloadHash, CONFIG.IDEMPOTENCY_TTL_S);
      return { ok: true, duplicate: true };
    }

    // Rate limits for new rows (global, per client, per phone).
    if (!rateAllow_(cache, 'g', 'all', CONFIG.RATE.globalMax, CONFIG.RATE.globalWindowS) ||
        !rateAllow_(cache, 'i', p.ipKey, CONFIG.RATE.ipMax, CONFIG.RATE.ipWindowS) ||
        !rateAllow_(cache, 'p', sha256Hex_(p.phone), CONFIG.RATE.phoneMax, CONFIG.RATE.phoneWindowS)) {
      return { ok: false, code: 'rate_limited' };
    }

    var row = sheet.getLastRow() + 1;
    var range = sheet.getRange(row, 1, 1, CONFIG.HEADERS.length);
    // Plain text for A–G (phone numbers keep their "+", nothing is parsed as a
    // formula or date); number for H (Email Attempts).
    range.setNumberFormats([['@', '@', '@', '@', '@', '@', '@', '0']]);
    range.setValues([[
      p.submissionId,
      nowIst_(),
      safeCell_(p.name),
      p.phone,
      p.page,
      STATUS.PENDING,
      '',
      0
    ]]);
    SpreadsheetApp.flush();

    cache.put('sid:' + p.submissionId, p.payloadHash, CONFIG.IDEMPOTENCY_TTL_S);
    cache.put(dedupeKey, p.submissionId, CONFIG.DEDUPE_TTL_S);
    return { ok: true, duplicate: false, rowSubmissionId: p.submissionId };
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------------------
// Email (saved row first; bounded attempts; no concurrent sends per enquiry)

function trySendEmail_(submissionId) {
  var cache = CacheService.getScriptCache();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return STATUS.PENDING;
  var sheet, row, vals, attempts;
  try {
    sheet = getSheet_();
    row = findRowById_(sheet, submissionId);
    if (!row) return 'unknown';
    vals = sheet.getRange(row, 1, 1, CONFIG.HEADERS.length).getValues()[0];
    if (vals[5] !== STATUS.PENDING) return String(vals[5]);
    attempts = Number(vals[7]) || 0;

    // A previous send was accepted but its status update did not complete.
    if (cache.get('s:' + submissionId)) {
      markSent_(sheet, row);
      return STATUS.SENT;
    }
    if (attempts >= CONFIG.MAX_EMAIL_ATTEMPTS) {
      sheet.getRange(row, 6).setValue(STATUS.FAILED);
      return STATUS.FAILED;
    }
    if (cache.get('c:' + submissionId)) return STATUS.PENDING;   // another execution is sending
    if (MailApp.getRemainingDailyQuota() < 1) return STATUS.PENDING; // quota: retry later, no attempt used

    cache.put('c:' + submissionId, '1', CONFIG.CLAIM_TTL_S);
    sheet.getRange(row, 8).setValue(attempts + 1);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  var sent = false;
  try {
    MailApp.sendEmail({
      to: getNotifyEmail_(),
      subject: CONFIG.EMAIL_SUBJECT,
      body: emailBody_(submissionId, String(vals[2]).replace(/^'/, ''), String(vals[3]), String(vals[1])),
      name: 'Kimaya Website'
    });
    sent = true;
    cache.put('s:' + submissionId, '1', CONFIG.SENT_MARK_TTL_S);
  } catch (err) {
    console.error('MailApp send failed for ' + submissionId + ' (attempt ' + (attempts + 1) + ')');
  }

  var lock2 = LockService.getScriptLock();
  if (!lock2.tryLock(10000)) return sent ? STATUS.SENT : STATUS.PENDING; // claim expires; retry fixes status
  try {
    var r = findRowById_(sheet, submissionId) || row;
    if (sent) {
      markSent_(sheet, r);
    } else if (attempts + 1 >= CONFIG.MAX_EMAIL_ATTEMPTS) {
      sheet.getRange(r, 6).setValue(STATUS.FAILED);
    }
    cache.remove('c:' + submissionId);
    return sent ? STATUS.SENT : (attempts + 1 >= CONFIG.MAX_EMAIL_ATTEMPTS ? STATUS.FAILED : STATUS.PENDING);
  } finally {
    lock2.releaseLock();
  }
}

function markSent_(sheet, row) {
  var r = sheet.getRange(row, 6, 1, 2);
  r.setNumberFormats([['@', '@']]);
  r.setValues([[STATUS.SENT, nowIst_()]]);
  SpreadsheetApp.flush();
}

function emailBody_(submissionId, name, phone, submittedAt) {
  return [
    'New Consultation Enquiry',
    '',
    'Submission ID: ' + submissionId,
    '',
    'Patient Name: ' + name,
    '',
    'Phone Number: ' + phone,
    '',
    'Submitted At: ' + submittedAt + ' IST',
    '',
    'Please contact the patient to arrange a consultation.'
  ].join('\n');
}

/** Time-driven trigger target: retries Pending emails (bounded). */
function retryPendingEmails() {
  var ids = [];
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    var sheet = getSheet_();
    var last = sheet.getLastRow();
    if (last < 2) return;
    var rows = sheet.getRange(2, 1, last - 1, CONFIG.HEADERS.length).getValues();
    for (var i = 0; i < rows.length && ids.length < CONFIG.RETRY_BATCH; i++) {
      if (rows[i][5] === STATUS.PENDING && rows[i][0]) ids.push(String(rows[i][0]));
    }
  } finally {
    lock.releaseLock();
  }
  for (var j = 0; j < ids.length; j++) {
    if (MailApp.getRemainingDailyQuota() < 1) break;
    safeTrySendEmail_(ids[j]);
  }
}

/** Email errors never affect a saved enquiry or the rest of a retry batch. */
function safeTrySendEmail_(submissionId) {
  try {
    return trySendEmail_(submissionId);
  } catch (err) {
    console.error('email step failed for ' + submissionId + '; it will be retried');
    return STATUS.PENDING;
  }
}

// ---------------------------------------------------------------------------
// One-time setup helpers (run manually from the Apps Script editor)

/** Installs the email retry trigger (every 15 minutes). Safe to run again. */
function installRetryTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'retryPendingEmails') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('retryPendingEmails').timeBased().everyMinutes(15).create();
  console.log('retryPendingEmails trigger installed (every 15 minutes).');
}

/** Read-only configuration check. Writes nothing and sends nothing. */
function checkConfiguration() {
  getSecret_();
  var sheet = getSheet_();
  console.log('OK: spreadsheet "' + sheet.getParent().getName() + '", tab "' + CONFIG.SHEET_NAME +
              '", 8 headers valid, rows: ' + Math.max(0, sheet.getLastRow() - 1) +
              ', notify email set: ' + (getNotifyEmail_() ? 'yes' : 'no') +
              ', MailApp quota remaining today: ' + MailApp.getRemainingDailyQuota());
}

// ---------------------------------------------------------------------------
// Validation

function validatePayload_(p) {
  if (!p || typeof p !== 'object') return { ok: false, code: 'invalid_request' };
  if (typeof p.submissionId !== 'string' || !/^KLP-[0-9A-F]{12}$/.test(p.submissionId)) return { ok: false, code: 'invalid_request' };
  if (typeof p.payloadHash !== 'string' || !/^[0-9a-f]{64}$/.test(p.payloadHash)) return { ok: false, code: 'invalid_request' };
  if (typeof p.ipKey !== 'string' || !/^[0-9a-f]{32}$/.test(p.ipKey)) return { ok: false, code: 'invalid_request' };
  if (typeof p.page !== 'string' || CONFIG.ALLOWED_PAGES.indexOf(p.page) === -1) return { ok: false, code: 'invalid_request' };
  if (typeof p.name !== 'string' || p.name.length < 2 || p.name.length > 80 || !NAME_RE.test(p.name) ||
      p.name !== p.name.replace(/\s+/g, ' ').trim()) {
    return { ok: false, code: 'invalid_field', field: 'name' };
  }
  if (typeof p.phone !== 'string' || !/^\+[1-9]\d{7,14}$/.test(p.phone) ||
      (p.phone.indexOf('+91') === 0 && !/^\+91[6-9]\d{9}$/.test(p.phone))) {
    return { ok: false, code: 'invalid_field', field: 'phone' };
  }
  return null;
}

// Names are validated to start with a letter; this is defence in depth against
// spreadsheet formula injection.
function safeCell_(v) {
  v = String(v);
  return /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
}

// ---------------------------------------------------------------------------
// Helpers

function getSheet_() {
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw configError_('SPREADSHEET_ID script property is not set');
  var ss;
  try { ss = SpreadsheetApp.openById(id); } catch (err) { throw configError_('spreadsheet cannot be opened'); }
  var sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) throw configError_('tab "' + CONFIG.SHEET_NAME + '" not found');
  var headers = sheet.getRange(1, 1, 1, CONFIG.HEADERS.length).getDisplayValues()[0];
  for (var i = 0; i < CONFIG.HEADERS.length; i++) {
    if (String(headers[i]).trim() !== CONFIG.HEADERS[i]) {
      throw configError_('header ' + String.fromCharCode(65 + i) + '1 must be "' + CONFIG.HEADERS[i] + '"');
    }
  }
  return sheet;
}

function findRowById_(sheet, submissionId) {
  var last = sheet.getLastRow();
  if (last < 2) return null;
  var cell = sheet.getRange(2, 1, last - 1, 1).createTextFinder(submissionId).matchEntireCell(true).findNext();
  return cell ? cell.getRow() : null;
}

function rateAllow_(cache, kind, key, max, windowS) {
  var bucket = Math.floor(Date.now() / 1000 / windowS);
  var k = 'r:' + kind + ':' + key + ':' + bucket;
  var n = Number(cache.get(k) || 0) + 1;
  cache.put(k, String(n), windowS + 60);
  return n <= max;
}

function getSecret_() {
  var s = PropertiesService.getScriptProperties().getProperty('KLP_API_SECRET');
  if (!s || s.length < 32) throw configError_('KLP_API_SECRET script property is missing or too short');
  return s;
}

function getNotifyEmail_() {
  return PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAIL') || CONFIG.DEFAULT_NOTIFY_EMAIL;
}

function respond_(nonce, obj) {
  var payload = JSON.stringify(obj);
  var out = { payload: payload };
  if (nonce) out.sig = hmac_(getSecret_(), 'v1-resp\n' + nonce + '\n' + payload);
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function hmac_(secret, text) {
  var bytes = Utilities.computeHmacSha256Signature(text, secret, Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
}

function sha256Hex_(text) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ((b + 256) % 256).toString(16).padStart(2, '0'); }).join('');
}

function constantTimeEquals_(a, b) {
  a = String(a); b = String(b).replace(/=+$/, '');
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function nowIst_() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, CONFIG.DATE_FORMAT);
}

function configError_(msg) {
  var e = new Error(msg);
  e.name = 'ConfigError';
  return e;
}
