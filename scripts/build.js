/**
 * Deployment build — produces dist/, the ONLY directory Vercel serves.
 *
 *  1. Verifies the committed campaign pages are exactly what the generator
 *     produces from index.html + components/ + data/treatments.json
 *     (fails instead of silently regenerating — see MIGRATION.md).
 *  2. Copies an explicit allowlist of public files into dist/.
 *  3. Copies only the images actually referenced by the deployed pages/CSS/JS.
 *  4. Enforces the integration policy on every deployed text file.
 *  5. Asserts that no internal/source file reached dist/.
 *
 * Uses Node built-ins only — no dependencies need to be installed to build.
 */
const fs = require('fs');
const path = require('path');
const { compileStaticPages, BASE_DIR } = require('./generate-static');
const { assertNoViolations } = require('./lib/integration-policy');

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
    /^integrations\.config\.json$/, /^vercel\.json$/];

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

    // 5. Nothing internal leaked.
    const deployed = walk(DIST).map(f => path.relative(DIST, f).split(path.sep).join('/'));
    const leaked = deployed.filter(p => FORBIDDEN.some(rx => rx.test(p)));
    if (leaked.length) throw new Error(`Internal files reached dist/: ${leaked.join(', ')}`);

    const bytes = deployed.reduce((n, p) => n + fs.statSync(path.join(DIST, p)).size, 0);
    console.log(`dist/ built: ${deployed.length} files, ${(bytes / 1048576).toFixed(1)} MB`);
    console.log(`  pages: ${ALLOW_FILES.length}, images: ${refs.size - missing.size}`);
    if (missing.size) {
        console.log(`  note: ${missing.size} image reference(s) in vendor/template CSS point to files that do not exist ` +
            '(pre-existing, also 404 in production):');
        [...missing].sort().forEach(m => console.log('    - ' + m));
    }
}

try {
    build();
} catch (err) {
    console.error(err.message);
    process.exit(1);
}
