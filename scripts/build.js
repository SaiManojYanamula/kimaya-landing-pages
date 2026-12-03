/**
 * Deployment build — produces dist/, the ONLY directory Vercel serves.
 *
 *  1. Verifies the committed campaign pages are exactly what the generator
 *     produces from index.html + components/ + data/treatments.json
 *     (fails instead of silently regenerating — see MIGRATION.md).
 *  2. Copies an explicit allowlist of public files into dist/.
 *  3. Copies only the images actually referenced by the deployed pages/CSS/JS.
 *  4. Enforces the integration policy on every deployed text file.
 *  5. Writes sitemap.xml and the host-specific robots files, and validates
 *     canonical / og:url / og:image tags, the sitemap and the vercel.json
 *     indexing rules (see scripts/lib/seo.js and MIGRATION.md → "Indexing").
 *  6. Asserts that no internal/source file reached dist/.
 *
 * Uses Node built-ins only — no dependencies need to be installed to build.
 */
const fs = require('fs');
const path = require('path');
const { compileStaticPages, BASE_DIR } = require('./generate-static');
const { assertNoViolations } = require('./lib/integration-policy');
const seo = require('./lib/seo');

const DIST = path.join(BASE_DIR, 'dist');
const TREATMENTS = Object.keys(JSON.parse(fs.readFileSync(path.join(BASE_DIR, 'data/treatments.json'), 'utf8')));

// Public files and folders copied as-is.
const ALLOW_FILES = ['index.html', ...TREATMENTS.map(k => `${k}/index.html`)];
const ALLOW_DIRS = [
    { dir: 'css', ext: ['.css'] },
    { dir: 'styles', ext: ['.css'] },
    { dir: 'js', ext: ['.js'] },
    { dir: 'actions', ext: ['.js'] },
    { dir: 'vendor/js', ext: ['.js'] },
    { dir: 'fonts', ext: ['.woff2', '.woff', '.ttf', '.eot', '.svg'] },
    // The root page (/) loads component HTML at runtime via js/app.js.
    { dir: 'components', ext: ['.html', '.css'] }
];
const TEXT_EXT = ['.html', '.css', '.js'];

// Must never appear in dist/.
const FORBIDDEN = [/^\.git/, /^\.env/, /^\.vercel/, /^node_modules/, /^content-pdfs/, /^scratch/,
    /^scripts/, /^data/, /^package(-lock)?\.json$/, /\.md$/i, /\.pdf$/i, /\.txt$/i, /\.zip$/i,
    /^integrations\.config\.json$/, /^vercel\.json$/, /^api(\/|$)/, /^apps-script(\/|$)/];

// Written by this script; exempt from FORBIDDEN (which blocks *.txt).
// /robots.txt itself is NOT a file: vercel.json rewrites it by host to one of
// these, so a host that is not production can never be served the production file.
const GENERATED = {
    'sitemap.xml': seo.sitemapXml(),
    'robots-production.txt': seo.ROBOTS_PRODUCTION,
    'robots-preview.txt': seo.ROBOTS_PREVIEW
};

const norm = s => s.replace(/\r\n/g, '\n');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const rel = p => path.relative(BASE_DIR, p).split(path.sep).join('/');

function copy(relPath) {
    const dest = path.join(DIST, relPath);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(BASE_DIR, relPath), dest);
}

function build() {
    // 1. Generated pages must match their sources.
    const expected = compileStaticPages({ write: false, log: false });
    const stale = Object.entries(expected).filter(([p, html]) => {
        const f = path.join(BASE_DIR, p);
        return !fs.existsSync(f) || norm(fs.readFileSync(f, 'utf8')) !== norm(html);
    }).map(([p]) => p);
    if (stale.length) {
        throw new Error(`Generated pages are out of date with their sources: ${stale.join(', ')}\n` +
            'Run `npm run generate`, review the diff, and commit the result.');
    }

    // 2. Allowlisted files.
    fs.rmSync(DIST, { recursive: true, force: true });
    ALLOW_FILES.forEach(copy);
    ALLOW_DIRS.forEach(({ dir, ext }) => walk(path.join(BASE_DIR, dir))
        .filter(f => ext.includes(path.extname(f).toLowerCase()))
        .forEach(f => copy(rel(f))));

    // 3. Referenced images only.
    const textFiles = walk(DIST).filter(f => TEXT_EXT.includes(path.extname(f)));
    const refs = new Set();
    const missing = new Set();
    // Spaces are allowed: some filenames contain them (e.g. "dr campain.svg").
    const REF = /(?:\.\.\/)*(images\/[^"'()<>?#\r\n]+?\.(?:png|jpe?g|svg|webp|gif|ico|avif))/gi;
    textFiles.forEach(f => {
        for (const m of fs.readFileSync(f, 'utf8').matchAll(REF)) {
            refs.add(decodeURIComponent(m[1]));
        }
    });
    refs.forEach(r => fs.existsSync(path.join(BASE_DIR, r)) ? copy(r) : missing.add(r));

    // 4. Integration policy on everything deployed.
    assertNoViolations(textFiles.map(f => ({ label: rel(f).replace(/^dist\//, ''), text: fs.readFileSync(f, 'utf8') })));

    // 5. SEO files and checks.
    Object.entries(GENERATED).forEach(([name, text]) => fs.writeFileSync(path.join(DIST, name), text, 'utf8'));
    validateSeo();

    // 6. Nothing internal leaked.
    const deployed = walk(DIST).map(f => path.relative(DIST, f).split(path.sep).join('/'));
    const leaked = deployed.filter(p => !(p in GENERATED) && FORBIDDEN.some(rx => rx.test(p)));
    if (leaked.length) throw new Error(`Internal files reached dist/: ${leaked.join(', ')}`);

    const bytes = deployed.reduce((n, p) => n + fs.statSync(path.join(DIST, p)).size, 0);
    console.log(`dist/ built: ${deployed.length} files, ${(bytes / 1048576).toFixed(1)} MB`);
    console.log(`  pages: ${ALLOW_FILES.length}, images: ${refs.size - missing.size}`);
    console.log(`  seo: ${seo.PAGES.length} canonical URLs in sitemap.xml; indexable only on ${seo.PRODUCTION_HOST}`);
    if (missing.size) {
        console.log(`  note: ${missing.size} image reference(s) in vendor/template CSS point to files that do not exist ` +
            '(pre-existing, also 404 in production):');
        [...missing].sort().forEach(m => console.log('    - ' + m));
    }
}

function validateSeo() {
    const errors = [];
    const fail = m => errors.push(m);

    // Every deployed page has exactly one correct canonical / og:url / og:image.
    const pageFiles = new Set(ALLOW_FILES);
    seo.PAGES.forEach(p => { if (!pageFiles.has(p.file)) fail(`seo.js lists ${p.file}, which is not deployed`); });
    ALLOW_FILES.forEach(file => {
        const p = seo.PAGES.find(x => x.file === file);
        if (!p) return fail(`${file} has no entry in scripts/lib/seo.js`);
        const t = seo.readHeadTags(fs.readFileSync(path.join(DIST, file), 'utf8'));
        const one = (name, list, want) => {
            if (list.length !== 1 || list[0] !== want) fail(`${file}: ${name} is ${JSON.stringify(list)}, expected "${want}"`);
        };
        one('canonical', t.canonical, p.canonical);
        one('og:url', t.ogUrl, p.canonical);
        one('og:image', t.ogImage, p.ogImageUrl);
        if (!fs.existsSync(path.join(DIST, p.ogImage))) fail(`${file}: og:image ${p.ogImage} is not in dist/`);
        if (t.robotsMeta.length) fail(`${file}: has a <meta name="robots"> tag; indexing is controlled in vercel.json`);
    });
    const canon = seo.PAGES.map(p => p.canonical);
    if (new Set(canon).size !== canon.length) fail('canonical URLs are not unique');

    // Sitemap: exactly the canonical production URLs.
    const locs = [...GENERATED['sitemap.xml'].matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => m[1]);
    if (locs.join() !== canon.join()) fail('sitemap.xml does not list exactly the canonical URLs');
    locs.forEach(u => { if (!u.startsWith(seo.ORIGIN + '/') || /vercel\.app/i.test(u)) fail(`sitemap.xml: non-production URL ${u}`); });

    // vercel.json: exactly two MUTUALLY EXCLUSIVE header rules on "/(.*)", so no
    // request ever depends on how Vercel combines overlapping rules:
    //   has:     host = production -> security headers, no X-Robots-Tag
    //   missing: host = production -> the same security headers + noindex (fail closed)
    // and /robots.txt rewritten by host.
    const cfg = JSON.parse(fs.readFileSync(path.join(BASE_DIR, 'vercel.json'), 'utf8'));
    const hostCond = list => (list || []).length === 1 && list[0].type === 'host' && list[0].value === seo.PRODUCTION_HOST && !list[0].key;
    const rules = cfg.headers || [];
    const prodRule = rules.find(r => hostCond(r.has) && !r.missing);
    const otherRule = rules.find(r => hostCond(r.missing) && !r.has);
    const keys = r => (r.headers || []).filter(h => !/^x-robots-tag$/i.test(h.key)).map(h => `${h.key}: ${h.value}`).sort().join('\n');
    const robotsOf = r => (r.headers || []).filter(h => /^x-robots-tag$/i.test(h.key));
    if (rules.length !== 2 || !prodRule || !otherRule || prodRule.source !== '/(.*)' || otherRule.source !== '/(.*)' ||
        robotsOf(prodRule).length !== 0 || robotsOf(otherRule).length !== 1 || !/noindex/.test(robotsOf(otherRule)[0].value) ||
        keys(prodRule) !== keys(otherRule) || !/X-Content-Type-Options: nosniff/.test(keys(prodRule))) {
        fail('vercel.json headers must be exactly two rules on "/(.*)": one with has host ' +
            `"${seo.PRODUCTION_HOST}" (security headers only) and one with missing host "${seo.PRODUCTION_HOST}" ` +
            '(the same security headers plus X-Robots-Tag noindex)');
    }
    const rw = (cfg.rewrites || []).filter(r => r.source === '/robots.txt');
    const prodRw = rw.find(r => r.destination === '/robots-production.txt');
    const prevRw = rw.find(r => r.destination === '/robots-preview.txt');
    const prodOnly = prodRw && !prodRw.missing && (prodRw.has || []).length === 1 &&
        prodRw.has[0].type === 'host' && prodRw.has[0].value === seo.PRODUCTION_HOST;
    if (rw.length !== 2 || !prodOnly || !prevRw || prevRw.has || prevRw.missing || rw[0] !== prodRw) {
        fail('vercel.json must rewrite /robots.txt to /robots-production.txt only when host is ' +
            `${seo.PRODUCTION_HOST}, and otherwise to /robots-preview.txt (production rule first)`);
    }
    if (!GENERATED['robots-production.txt'].includes(`Sitemap: ${seo.ORIGIN}/sitemap.xml`)) fail('robots-production.txt must reference the sitemap');
    if (/sitemap|disallow/i.test(GENERATED['robots-preview.txt'].replace(/^#.*$/gm, ''))) {
        fail('robots-preview.txt must not list the sitemap or Disallow (crawlers must be able to see the noindex header)');
    }
    if (fs.existsSync(path.join(DIST, 'robots.txt'))) fail('dist/robots.txt must not exist (it would bypass the host rewrite)');

    // Consultation form: present on every page; the API and Apps Script
    // accept exactly the 8 canonical routes.
    const routes = seo.PAGES.map(p => '/' + (p.key ? p.key + '/' : ''));
    ALLOW_FILES.filter(f => f !== 'index.html').forEach(file => {
        if (!fs.readFileSync(path.join(DIST, file), 'utf8').includes('class="kimaya-consult-form"')) fail(`${file}: consultation form missing`);
    });
    if (!fs.readFileSync(path.join(DIST, 'components/hero/hero.html'), 'utf8').includes('class="kimaya-consult-form"')) fail('components/hero/hero.html: consultation form missing');
    const listIn = (rel, rx) => { const m = fs.readFileSync(path.join(BASE_DIR, rel), 'utf8').match(rx); return m ? [...m[1].matchAll(/'([^']*)'/g)].map(x => x[1]) : null; };
    const apiPages = listIn('api/enquiries.js', /const ALLOWED_PAGES = \[([^\]]*)\]/);
    const gasPages = listIn('apps-script/Code.gs', /ALLOWED_PAGES: \[([^\]]*)\]/);
    if (JSON.stringify(apiPages) !== JSON.stringify(routes)) fail('api/enquiries.js ALLOWED_PAGES must equal the 8 canonical routes');
    if (JSON.stringify(gasPages) !== JSON.stringify(routes)) fail('apps-script/Code.gs ALLOWED_PAGES must equal the 8 canonical routes');

    if (errors.length) throw new Error('SEO validation failed:\n  - ' + errors.join('\n  - '));
}

try {
    build();
} catch (err) {
    console.error(err.message);
    process.exit(1);
}
