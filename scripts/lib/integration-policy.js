/**
 * Integration policy guard.
 *
 * Fails generation/build when page output contains:
 *   1. Any identifier from the previous vendor's integrations (REVOKED) —
 *      these can never be re-enabled, approved or not.
 *   2. Any tracking / submission identifier or endpoint host that has not been
 *      explicitly approved in integrations.config.json.
 *
 * Hospital-owned integrations are added later by listing their IDs and hosts
 * in integrations.config.json (see MIGRATION.md §Future integrations).
 */
const fs = require('fs');
const path = require('path');

const CONFIG_FILE = path.resolve(__dirname, '../../integrations.config.json');

// Previous vendor (Fronix / fronxai) integrations removed during migration.
// Public identifiers only — these are not credentials.
const REVOKED = [
    'GTM-N2PVH494',            // GTM container (Google Ads call + WhatsApp conversions)
    'AW-18364210146',          // Google tag / Ads account used for WhatsApp conversion
    '18364210146',
    'AW-18364274992',          // Ads account used for call (tel:) conversion
    '18364274992',
    'XIuSCKDh5fAcEOK33rRE',    // Ads conversion label (WhatsApp click)
    'O7wYCOC0svUcELCy4rRE',    // Ads conversion label (tel: click)
    'fronxai',
    'fronix'
];

// Tracking IDs: GTM, Google Ads, GA4, Universal Analytics, Floodlight.
const ID_PATTERN = /\b(GTM-[A-Z0-9]{5,}|AW-\d{8,}|G-[A-Z0-9]{8,}|UA-\d{4,}-\d+|DC-\d{6,})\b/g;

// Hosts that receive tracking hits or form/lead submissions.
const TRACKING_HOSTS = [
    'googletagmanager.com',
    'google-analytics.com',
    'googleadservices.com',
    'doubleclick.net',
    'connect.facebook.net',
    'facebook.com/tr',
    'script.google.com',
    'script.googleusercontent.com',
    'sheets.googleapis.com',
    'hooks.zapier.com',
    'hook.integromat.com',
    'hook.eu1.make.com',
    'formspree.io',
    'getform.io',
    'webhook.site',
    'clarity.ms',
    'hotjar.com'
];

// JS calls that only exist to send tracking hits.
const CALL_PATTERN = /\b(fbq|gtag|ttq|_fbq)\s*\(/g;

function loadConfig() {
    if (!fs.existsSync(CONFIG_FILE)) return { approvedIds: [], approvedHosts: [], approvedCalls: [] };
    const cfg = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    return {
        approvedIds: cfg.approvedIds || [],
        approvedHosts: cfg.approvedHosts || [],
        approvedCalls: cfg.approvedCalls || []
    };
}

/**
 * Returns a list of human-readable violations for one file's contents.
 */
function findViolations(label, text) {
    const cfg = loadConfig();
    const violations = [];
    const lower = text.toLowerCase();

    REVOKED.forEach(id => {
        if (lower.includes(id.toLowerCase())) {
            violations.push(`${label}: revoked previous-vendor identifier "${id}"`);
        }
    });

    for (const m of text.matchAll(ID_PATTERN)) {
        if (!cfg.approvedIds.includes(m[1])) {
            violations.push(`${label}: unapproved tracking ID "${m[1]}"`);
        }
    }

    TRACKING_HOSTS.forEach(host => {
        if (lower.includes(host) && !cfg.approvedHosts.includes(host)) {
            violations.push(`${label}: unapproved tracking/submission host "${host}"`);
        }
    });

    for (const m of text.matchAll(CALL_PATTERN)) {
        if (!cfg.approvedCalls.includes(m[1])) {
            violations.push(`${label}: unapproved tracking call "${m[1]}("`);
        }
    }

    return [...new Set(violations)];
}

function assertNoViolations(files) {
    const all = [];
    files.forEach(({ label, text }) => all.push(...findViolations(label, text)));
    if (all.length) {
        const msg = ['Integration policy violation — build stopped:', ...all.map(v => '  - ' + v),
            'See MIGRATION.md (Future hospital-owned integrations).'].join('\n');
        throw new Error(msg);
    }
}

module.exports = { findViolations, assertNoViolations, REVOKED };
