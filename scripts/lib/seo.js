/**
 * Single source of truth for technical SEO: the production origin, the
 * canonical URL of every page and each page's Open Graph image.
 *
 * Used by scripts/generate-static.js (per-page <head> tags) and
 * scripts/build.js (sitemap.xml, robots files, validation).
 *
 * Indexing is controlled by host in vercel.json, not here: only requests
 * whose Host is PRODUCTION_HOST are indexable. Every other host (the
 * *.vercel.app project/branch/preview URLs) gets `X-Robots-Tag: noindex`
 * and a robots.txt without the sitemap. See MIGRATION.md → "Indexing".
 */
const PRODUCTION_HOST = 'contact.kimayahospitals.com';
const ORIGIN = `https://${PRODUCTION_HOST}`;

// Existing images already shown on each page (no new assets). SVG heroes are
// not usable as og:image, so each page uses its first service-card photo.
const PAGES = [
    { key: '', ogImage: 'images/services/home/1.jpg' },
    ...['fertility', 'mtp', 'uterus-fibroids', 'hysterectomy', 'myomectomy', 'samhitha-campaign', 'generic-gynecology']
        .map(key => ({ key, ogImage: `images/services/${key}/1.jpg` }))
].map(p => ({
    ...p,
    file: p.key ? `${p.key}/index.html` : 'index.html',
    canonical: `${ORIGIN}/${p.key ? p.key + '/' : ''}`,
    ogImageUrl: `${ORIGIN}/${p.ogImage}`
}));

const pageFor = key => {
    const p = PAGES.find(x => x.key === key);
    if (!p) throw new Error(`No SEO entry for page "${key}" — add it to scripts/lib/seo.js`);
    return p;
};

// Replace the canonical / og:url / og:image tags. Each must exist exactly once.
function applyHeadTags(html, key) {
    const p = pageFor(key);
    const swaps = [
        ['canonical', /<link rel="canonical" href="[^"]*">/g, `<link rel="canonical" href="${p.canonical}">`],
        ['og:url', /<meta property="og:url" content="[^"]*">/g, `<meta property="og:url" content="${p.canonical}">`],
        ['og:image', /<meta property="og:image" content="[^"]*">/g, `<meta property="og:image" content="${p.ogImageUrl}">`]
    ];
    for (const [name, rx, tag] of swaps) {
        const n = (html.match(rx) || []).length;
        if (n !== 1) throw new Error(`Expected exactly one ${name} tag in the index.html template (generating ${p.file}), found ${n}`);
        html = html.replace(rx, tag);
    }
    return html;
}

// Read the SEO tags back out of a page (used by build validation).
function readHeadTags(html) {
    const all = rx => [...html.matchAll(rx)].map(m => m[1]);
    return {
        canonical: all(/<link rel="canonical" href="([^"]*)">/g),
        ogUrl: all(/<meta property="og:url" content="([^"]*)">/g),
        ogImage: all(/<meta property="og:image" content="([^"]*)">/g),
        robotsMeta: all(/<meta name="robots" content="([^"]*)">/gi)
    };
}

function sitemapXml() {
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        PAGES.map(p => `  <url><loc>${p.canonical}</loc></url>\n`).join('') +
        '</urlset>\n';
}

const ROBOTS_PRODUCTION = `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`;
// Non-production hosts: crawling is allowed on purpose so crawlers can see the
// X-Robots-Tag: noindex header (a Disallow would hide it and could leave
// URL-only entries in search results). No Sitemap line.
const ROBOTS_PREVIEW = '# Non-production host: every response carries X-Robots-Tag: noindex, nofollow.\n' +
    '# Crawling is allowed so that crawlers can see that header. No sitemap here.\n' +
    'User-agent: *\nAllow: /\n';

module.exports = { PRODUCTION_HOST, ORIGIN, PAGES, pageFor, applyHeadTags, readHeadTags, sitemapXml, ROBOTS_PRODUCTION, ROBOTS_PREVIEW };
