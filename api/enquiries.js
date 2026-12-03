/**
 * POST /api/enquiries — Kimaya landing-page consultation enquiries.
 *
 * Browser → this Vercel Function → Google Apps Script Web App → Google Sheet
 * (+ MailApp notification). Success (200 { ok: true }) is returned ONLY after
 * Apps Script returns a valid HMAC-signed confirmation that the row was saved.
 *
 * Security:
 *  - same-origin POST, JSON only, 8 KB body limit, strict field validation
 *  - honeypot field, route allow-list (the 8 landing pages)
 *  - rate limiting: optional persistent limiter (Upstash Redis REST) plus a
 *    per-instance in-memory limiter; Apps Script enforces global limits too
 *  - server-derived submission ID from the client idempotency key (retries of
 *    the same request never create a second row)
 *  - HMAC-SHA256 signed request (timestamp + nonce) and signed response
 *  - request timeout; generic error messages; logs never contain names,
 *    phone numbers or IP addresses
 *
 * Environment variables (never exposed to the browser): see .env.example.
 * Node.js built-ins only — no dependencies.
 */
'use strict';

const crypto = require('crypto');

const MAX_BODY_BYTES = 8 * 1024;
const UPSTREAM_TIMEOUT_MS = 15000;
const RATE_LIMIT = { max: 5, windowSec: 600 }; // per client IP
const ALLOWED_PAGES = ['/', '/fertility/', '/mtp/', '/uterus-fibroids/', '/hysterectomy/',
    '/myomectomy/', '/samhitha-campaign/', '/generic-gynecology/'];

const NAME_RE = /^\p{L}[\p{L}\p{M} .'’-]*$/u;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// ---------------------------------------------------------------------------
// Validation (mirrors actions/enquiry.js and apps-script/Code.gs)

function cleanName(v) {
    return String(v).normalize('NFC').replace(/\s+/g, ' ').trim();
}

function validName(v) {
    return v.length >= 2 && v.length <= 80 && NAME_RE.test(v);
}

// E.164 or '' — Indian mobiles (6–9 + 9 digits, optional 0/91/+91), others +<8–15 digits>.
function normalizePhone(v) {
    let s = String(v).trim().replace(/[\s().-]/g, '');
    if (/^00\d/.test(s)) s = '+' + s.slice(2);
    let m;
    if (s.startsWith('+')) {
        if (!/^\+[1-9]\d{7,14}$/.test(s)) return '';
        if (s.startsWith('+91') && !/^\+91[6-9]\d{9}$/.test(s)) return '';
        return s;
    }
    if (!/^\d+$/.test(s)) return '';
    if ((m = s.match(/^0?([6-9]\d{9})$/))) return '+91' + m[1];
    if ((m = s.match(/^91([6-9]\d{9})$/))) return '+91' + m[1];
    return '';
}

function validate(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'invalid_request' };
    const allowed = new Set(['name', 'phone', 'page', 'website', 'idempotencyKey']);
    if (Object.keys(body).some(k => !allowed.has(k))) return { error: 'invalid_request' };
    for (const k of ['name', 'phone', 'page', 'idempotencyKey']) {
        if (typeof body[k] !== 'string') return { error: 'invalid_request' };
    }
    if (body.website !== undefined && typeof body.website !== 'string') return { error: 'invalid_request' };
    if (body.website) return { error: 'spam' };
    if (!UUID_RE.test(body.idempotencyKey)) return { error: 'invalid_request' };
    if (!ALLOWED_PAGES.includes(body.page)) return { error: 'invalid_page' };
    const name = cleanName(body.name);
    if (!validName(name)) return { error: 'invalid_field', field: 'name', message: 'Please enter a valid name (letters only).' };
    const phone = normalizePhone(body.phone);
    if (!phone) return { error: 'invalid_field', field: 'phone', message: 'Please enter a valid mobile number.' };
    return { value: { name, phone, page: body.page, idempotencyKey: body.idempotencyKey.toLowerCase() } };
}

// ---------------------------------------------------------------------------
// Rate limiting

const memoryHits = new Map(); // best effort only: per warm instance, not global

function memoryLimit(key) {
    const now = Date.now();
    const winStart = now - RATE_LIMIT.windowSec * 1000;
    const hits = (memoryHits.get(key) || []).filter(t => t > winStart);
    hits.push(now);
    memoryHits.set(key, hits);
    if (memoryHits.size > 5000) { // bound memory
        for (const [k, v] of memoryHits) if (!v.length || v[v.length - 1] < winStart) memoryHits.delete(k);
    }
    return hits.length <= RATE_LIMIT.max;
}

// Persistent fixed-window limiter via the Upstash Redis REST API, if configured.
// Returns true/false, or null if not configured / unavailable (fail open; the
// in-memory and Apps Script limits still apply).
async function persistentLimit(key) {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) return null;
    const window = Math.floor(Date.now() / 1000 / RATE_LIMIT.windowSec);
    const k = `klp:rl:${key}:${window}`;
    try {
        const res = await fetch(`${url.replace(/\/$/, '')}/pipeline`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify([['INCR', k], ['EXPIRE', k, String(RATE_LIMIT.windowSec + 60)]]),
            signal: AbortSignal.timeout(2000)
        });
        if (!res.ok) return null;
        const out = await res.json();
        const count = Array.isArray(out) && out[0] && typeof out[0].result === 'number' ? out[0].result : null;
        return count === null ? null : count <= RATE_LIMIT.max;
    } catch {
        return null;
    }
}

// ---------------------------------------------------------------------------
// Helpers

function hmac(secret, text, enc = 'base64url') {
    return crypto.createHmac('sha256', secret).update(text, 'utf8').digest(enc);
}

function safeEqual(a, b) {
    const x = Buffer.from(String(a).replace(/=+$/, ''));
    const y = Buffer.from(String(b).replace(/=+$/, ''));
    return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function clientIp(req) {
    // Vercel overwrites X-Forwarded-For with the real client IP.
    const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    return xff || (req.socket && req.socket.remoteAddress) || 'unknown';
}

function sameOrigin(req) {
    const origin = req.headers.origin;
    const host = req.headers.host;
    if (!origin || !host) return false;
    try { return new URL(origin).host === host; } catch { return false; }
}

function readBody(req) {
    return new Promise((resolve, reject) => {
        const declared = Number(req.headers['content-length'] || 0);
        if (declared > MAX_BODY_BYTES) return reject(Object.assign(new Error('too_large'), { status: 413 }));
        let size = 0;
        const chunks = [];
        req.on('data', c => {
            size += c.length;
            if (size > MAX_BODY_BYTES) {
                reject(Object.assign(new Error('too_large'), { status: 413 }));
                req.destroy();
                return;
            }
            chunks.push(c);
        });
        req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        req.on('error', reject);
    });
}

function send(res, status, payload, extraHeaders = {}) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v);
    res.end(JSON.stringify(payload));
}

function log(event, fields = {}) {
    // Never pass names, phone numbers, IPs or request bodies here.
    console.log(JSON.stringify({ svc: 'enquiries', event, ...fields }));
}

const MSG = {
    generic: 'We could not submit your request. Please try again in a moment, or call us directly.',
    rate: 'Too many requests. Please wait a few minutes and try again, or call us directly.'
};

// ---------------------------------------------------------------------------
// Apps Script call

async function saveToAppsScript(enquiry, ipKey) {
    const url = process.env.KLP_APPS_SCRIPT_URL;
    const secret = process.env.KLP_API_SECRET;
    const submissionId = 'KLP-' + hmac(secret, 'sid:' + enquiry.idempotencyKey, 'hex').slice(0, 12).toUpperCase();
    const payload = JSON.stringify({
        submissionId,
        name: enquiry.name,
        phone: enquiry.phone,
        page: enquiry.page,
        payloadHash: hmac(secret, ['p', enquiry.name, enquiry.phone, enquiry.page].join('\n'), 'hex'),
        ipKey
    });
    const ts = Date.now();
    const nonce = crypto.randomBytes(16).toString('hex');
    const sig = hmac(secret, `v1\n${ts}\n${nonce}\n${payload}`);

    let res;
    try {
        res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // Apps Script reads e.postData.contents
            body: JSON.stringify({ v: 1, ts, nonce, payload, sig }),
            redirect: 'follow',
            signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
        });
    } catch (err) {
        return { kind: err && err.name === 'TimeoutError' ? 'timeout' : 'network', submissionId };
    }
    if (!res.ok) return { kind: 'upstream_http', status: res.status, submissionId };

    let outer;
    try { outer = JSON.parse(await res.text()); } catch { return { kind: 'bad_response', submissionId }; }
    if (!outer || typeof outer.payload !== 'string' || typeof outer.sig !== 'string' ||
        !safeEqual(outer.sig, hmac(secret, `v1-resp\n${nonce}\n${outer.payload}`))) {
        return { kind: 'bad_signature', submissionId };
    }
    let r;
    try { r = JSON.parse(outer.payload); } catch { return { kind: 'bad_response', submissionId }; }
    return { kind: 'ok', r, submissionId };
}

// ---------------------------------------------------------------------------
// Handler

module.exports = async function handler(req, res) {
    if (req.method !== 'POST') {
        return send(res, 405, { ok: false, error: 'method_not_allowed' }, { Allow: 'POST' });
    }
    if (!sameOrigin(req)) return send(res, 403, { ok: false, error: 'forbidden', message: MSG.generic });
    if (!/^application\/json\b/i.test(String(req.headers['content-type'] || ''))) {
        return send(res, 415, { ok: false, error: 'unsupported_media_type', message: MSG.generic });
    }
    const url = process.env.KLP_APPS_SCRIPT_URL;
    const secret = process.env.KLP_API_SECRET;
    if (!url || !/^https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/.test(url) || !secret || secret.length < 32) {
        log('config_missing');
        return send(res, 503, { ok: false, error: 'unavailable', message: MSG.generic });
    }

    let raw;
    try { raw = await readBody(req); } catch (err) {
        return send(res, err.status === 413 ? 413 : 400, { ok: false, error: err.status === 413 ? 'too_large' : 'invalid_request', message: MSG.generic });
    }
    let body;
    try { body = JSON.parse(raw); } catch { return send(res, 400, { ok: false, error: 'invalid_request', message: MSG.generic }); }

    const ipKey = hmac(secret, 'ip:' + clientIp(req), 'hex').slice(0, 32); // pseudonymous, never stored
    const persistent = await persistentLimit(ipKey);
    const allowed = persistent === null ? memoryLimit(ipKey) : (persistent && memoryLimit(ipKey));
    if (!allowed) {
        log('rate_limited', { layer: persistent === false ? 'persistent' : 'memory' });
        return send(res, 429, { ok: false, error: 'rate_limited', message: MSG.rate }, { 'Retry-After': String(RATE_LIMIT.windowSec) });
    }

    const v = validate(body);
    if (v.error) {
        log('rejected', { reason: v.error });
        if (v.error === 'invalid_field') return send(res, 400, { ok: false, error: v.error, field: v.field, message: v.message });
        return send(res, 400, { ok: false, error: v.error, message: MSG.generic });
    }

    const out = await saveToAppsScript(v.value, ipKey);
    if (out.kind !== 'ok') {
        // Timeouts are ambiguous (the row may have been saved): the client
        // retries with the same idempotency key, which cannot create a duplicate.
        log('upstream_failed', { kind: out.kind, status: out.status, submissionId: out.submissionId });
        return send(res, out.kind === 'timeout' ? 504 : 502, { ok: false, error: 'upstream_failed', message: MSG.generic });
    }
    const r = out.r;
    if (r.ok === true && r.saved === true && r.submissionId === out.submissionId) {
        log('saved', { submissionId: r.submissionId, duplicate: !!r.duplicate, email: r.emailStatus || 'unknown' });
        return send(res, 200, { ok: true, submissionId: r.submissionId });
    }
    log('upstream_rejected', { code: r.code, submissionId: out.submissionId });
    if (r.code === 'rate_limited') return send(res, 429, { ok: false, error: 'rate_limited', message: MSG.rate });
    if (r.code === 'invalid_field' && (r.field === 'name' || r.field === 'phone')) {
        return send(res, 400, { ok: false, error: 'invalid_field', field: r.field, message: 'Please check this field.' });
    }
    if (r.code === 'idempotency_conflict') return send(res, 409, { ok: false, error: 'conflict', message: MSG.generic });
    return send(res, 502, { ok: false, error: 'upstream_failed', message: MSG.generic });
};

// Exposed for local tests only.
module.exports._internal = { validate, normalizePhone, cleanName, ALLOWED_PAGES, memoryHits };
