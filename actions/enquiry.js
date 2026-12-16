/**
 * Kimaya Landing Pages — Consultation enquiry form
 *
 * Posts { name, phone, page, website (honeypot), idempotencyKey } to the
 * same-origin endpoint POST /api/enquiries. The server re-validates
 * everything; success is shown only after the server confirms the enquiry
 * was saved. No analytics or third-party calls are made from here.
 *
 * Event delegation is used because the root page (/) injects the hero
 * component at runtime (js/app.js), after this script has loaded.
 */
(function () {
    'use strict';

    var ENDPOINT = '/api/enquiries';
    var TIMEOUT_MS = 25000;
    var SUCCESS_MSG = 'Thank you! Your consultation request has been received. Our team will contact you shortly.';
    var FAIL_MSG = 'Sorry, we could not submit your request. Please try again in a moment, or call us directly.';
    var RATE_MSG = 'Too many requests from this device. Please wait a few minutes and try again, or call us directly.';

    // Letters (any script), combining marks, spaces and . ' ’ - ; must start with a letter.
    var NAME_RE = /^\p{L}[\p{L}\p{M} .'’-]*$/u;

    function cleanName(v) {
        return String(v || '').normalize('NFC').replace(/\s+/g, ' ').trim();
    }

    function validateName(v) {
        if (!v) return 'Please enter your name.';
        if (v.length < 2 || v.length > 80 || !NAME_RE.test(v)) return 'Please enter a valid name (letters only).';
        return '';
    }

    // Returns E.164 (+<digits>) or '' if invalid. Indian numbers: 10-digit mobile
    // starting 6–9, optionally prefixed by 0, 91 or +91. Others: +<8–15 digits>.
    function normalizePhone(v) {
        var s = String(v || '').trim().replace(/[\s().-]/g, '');
        if (/^00\d/.test(s)) s = '+' + s.slice(2);
        var m;
        if (/^\+/.test(s)) {
            if (!/^\+[1-9]\d{7,14}$/.test(s)) return '';
            if (/^\+91/.test(s) && !/^\+91[6-9]\d{9}$/.test(s)) return '';
            return s;
        }
        if (!/^\d+$/.test(s)) return '';
        if ((m = s.match(/^0?([6-9]\d{9})$/))) return '+91' + m[1];
        if ((m = s.match(/^91([6-9]\d{9})$/))) return '+91' + m[1];
        return '';
    }

    function validatePhone(raw) {
        if (!String(raw || '').trim()) return 'Please enter your phone number.';
        if (!normalizePhone(raw)) return 'Please enter a valid mobile number, e.g. 98765 43210 or +44 7700 900123.';
        return '';
    }

    function currentPage() {
        var p = location.pathname.replace(/index\.html$/, '');
        if (p.charAt(p.length - 1) !== '/') p += '/';
        return p;
    }

    function newKey() {
        if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
        var b = new Uint8Array(16);
        crypto.getRandomValues(b);
        b[6] = (b[6] & 0x0f) | 0x40;
        b[8] = (b[8] & 0x3f) | 0x80;
        var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
        return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
    }

    function setFieldError(input, msg) {
        var err = document.getElementById(input.getAttribute('aria-describedby'));
        if (msg) {
            input.setAttribute('aria-invalid', 'true');
            if (err) { err.textContent = msg; err.hidden = false; }
        } else {
            input.removeAttribute('aria-invalid');
            if (err) { err.textContent = ''; err.hidden = true; }
        }
    }

    function setStatus(form, type, msg) {
        var el = form.querySelector('.kimaya-consult-status');
        if (!el) return;
        el.classList.remove('is-success', 'is-error');
        if (!msg) { el.hidden = true; el.textContent = ''; return; }
        el.classList.add(type === 'success' ? 'is-success' : 'is-error');
        el.textContent = msg;
        el.hidden = false;
    }

    function setBusy(form, busy) {
        var btn = form.querySelector('.kimaya-consult-submit');
        var text = form.querySelector('.kimaya-consult-submit-text');
        form.setAttribute('aria-busy', busy ? 'true' : 'false');
        if (!btn || !text) return;
        btn.disabled = busy;
        var spinner = btn.querySelector('.kimaya-consult-spinner');
        if (busy) {
            if (!spinner) {
                spinner = document.createElement('span');
                spinner.className = 'kimaya-consult-spinner';
                spinner.setAttribute('aria-hidden', 'true');
                btn.insertBefore(spinner, text);
            }
            text.textContent = 'Submitting…';
        } else {
            if (spinner) spinner.remove();
            text.textContent = 'Request a Call Back';
        }
    }

    function validateForm(form) {
        var nameInput = form.elements.name;
        var phoneInput = form.elements.phone;
        var nameErr = validateName(cleanName(nameInput.value));
        var phoneErr = validatePhone(phoneInput.value);
        setFieldError(nameInput, nameErr);
        setFieldError(phoneInput, phoneErr);
        if (nameErr) nameInput.focus();
        else if (phoneErr) phoneInput.focus();
        return !nameErr && !phoneErr;
    }

    document.addEventListener('submit', function (e) {
        var form = e.target;
        if (!form || !form.classList || !form.classList.contains('kimaya-consult-form')) return;
        e.preventDefault();
        if (form.getAttribute('aria-busy') === 'true') return; // repeated clicks
        setStatus(form, null, '');
        if (!validateForm(form)) return;

        // One key per filled-in form: a retry after a failure reuses it, so the
        // server can recognise a request that was in fact saved (no duplicates).
        if (!form.dataset.idempotencyKey) form.dataset.idempotencyKey = newKey();

        var body = JSON.stringify({
            name: cleanName(form.elements.name.value),
            phone: normalizePhone(form.elements.phone.value),
            page: currentPage(),
            website: form.elements.website ? form.elements.website.value : '',
            idempotencyKey: form.dataset.idempotencyKey
        });

        setBusy(form, true);
        var ctrl = window.AbortController ? new AbortController() : null;
        var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, TIMEOUT_MS) : null;

        fetch(ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: body,
            credentials: 'same-origin',
            cache: 'no-store',
            signal: ctrl ? ctrl.signal : undefined
        }).then(function (res) {
            return res.json().catch(function () { return {}; }).then(function (data) {
                return { status: res.status, data: data };
            });
        }).then(function (r) {
            if (r.status === 200 && r.data && r.data.ok === true) {
                form.reset();
                delete form.dataset.idempotencyKey;
                setFieldError(form.elements.name, '');
                setFieldError(form.elements.phone, '');
                setStatus(form, 'success', SUCCESS_MSG);
                return;
            }
            if (r.status === 400 && r.data && r.data.field) {
                var input = form.elements[r.data.field];
                if (input) { setFieldError(input, r.data.message || 'Please check this field.'); input.focus(); }
                setStatus(form, 'error', 'Please correct the highlighted field and try again.');
                return;
            }
            setStatus(form, 'error', r.status === 429 ? RATE_MSG : FAIL_MSG);
        }).catch(function () {
            setStatus(form, 'error', FAIL_MSG); // entered data is preserved
        }).then(function () {
            if (timer) clearTimeout(timer);
            setBusy(form, false);
        });
    });

    // Editing after a failed attempt starts a new request (new idempotency key)
    // and clears that field's error.
    document.addEventListener('input', function (e) {
        var input = e.target;
        var form = input && input.form;
        if (!form || !form.classList.contains('kimaya-consult-form')) return;
        if (form.getAttribute('aria-busy') === 'true') return;
        delete form.dataset.idempotencyKey;
        if (input.getAttribute('aria-invalid') === 'true') setFieldError(input, '');
    });
})();

/**
 * Sticky consultation form
 *  - < 992px (mobile/tablet): once the hero is scrolled past, a slim bottom bar
 *    "Request a Call Back" appears; tapping it scrolls back to the form and
 *    focuses the name field.
 *  - >= 992px (desktop): once the hero is scrolled past, the same form card
 *    floats at the bottom-right of the screen; × minimises it to a small pill.
 * It is always the same single form, so typed data is never lost.
 *  - While the bottom consultation section (above the footer) is on screen,
 *    the floating card and the callback bar step aside, so two forms are never
 *    shown on top of each other.
 */
(function () {
    'use strict';

    var DESKTOP = window.matchMedia('(min-width: 992px)');
    var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
    var state = { pastHero: false, minimised: false, atBottomForm: false };
    var card, hero, launcher, closeBtn, placeholder, bottomSection;

    function bottomFormInView() {
        // The root page (/) injects components at runtime, so look it up lazily.
        if (!bottomSection) bottomSection = document.querySelector('.kimaya-callback-section');
        if (!bottomSection) return false;
        var r = bottomSection.getBoundingClientRect();
        return r.top < window.innerHeight && r.bottom > 0;
    }

    // The hero is its own stacking context (z-index:1), so a fixed card left
    // inside it would sit under later sections. While floating, the same node
    // is moved to <body> (typed values are kept) and returned to the
    // placeholder's spot afterwards.
    function moveCard(target, before) {
        var active = document.activeElement;
        var hadFocus = active && card.contains(active);
        if (before) { target.insertBefore(card, before); } else { target.appendChild(card); }
        if (hadFocus && active.focus) { active.focus({ preventScroll: true }); }
    }

    function unfloat() {
        card.classList.remove('is-floating');
        if (placeholder.parentNode && card.nextSibling !== placeholder.nextSibling) {
            moveCard(placeholder.parentNode, placeholder.nextSibling);
        }
        placeholder.hidden = true;
    }

    function render() {
        if (!card) return;
        var desktop = DESKTOP.matches;
        var floating = desktop && state.pastHero && !state.minimised && !state.atBottomForm;

        if (floating && !card.classList.contains('is-floating')) {
            // Keep the hero's layout unchanged when the card leaves the flow.
            if (getComputedStyle(card).position === 'static' || getComputedStyle(card).position === 'relative') {
                placeholder.style.height = card.offsetHeight + 'px';
                placeholder.style.marginTop = getComputedStyle(card).marginTop;
                placeholder.style.marginBottom = getComputedStyle(card).marginBottom;
                placeholder.hidden = false;
            }
            card.classList.add('is-floating');
            moveCard(document.body, null);
        } else if (!floating && card.classList.contains('is-floating')) {
            unfloat();
        }
        closeBtn.hidden = !floating;

        var showLauncher = state.pastHero && !state.atBottomForm && (!desktop || state.minimised);
        launcher.hidden = !showLauncher;
        launcher.classList.toggle('is-pill', desktop);
        document.body.classList.toggle('kimaya-consult-bar-on', showLauncher && !desktop);
        document.body.classList.toggle('kimaya-consult-float-on', floating || (showLauncher && desktop));
    }

    function goToForm() {
        if (DESKTOP.matches) {
            state.minimised = false;
            render();
            var nameInput = card.querySelector('input[name="name"]');
            if (nameInput) nameInput.focus({ preventScroll: true });
            return;
        }
        card.scrollIntoView({ behavior: REDUCED.matches ? 'auto' : 'smooth', block: 'center' });
        setTimeout(function () {
            var nameInput = card.querySelector('input[name="name"]');
            if (nameInput) nameInput.focus({ preventScroll: true });
        }, REDUCED.matches ? 0 : 450);
    }

    function init() {
        card = document.querySelector('.kimaya-consult');
        hero = document.getElementById('home');
        if (!card || !hero || card.dataset.stickyInit) return !!card;
        card.dataset.stickyInit = '1';

        placeholder = document.createElement('div');
        placeholder.className = 'kimaya-consult-placeholder';
        placeholder.hidden = true;
        placeholder.setAttribute('aria-hidden', 'true');
        card.parentNode.insertBefore(placeholder, card);

        closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'kimaya-consult-close';
        closeBtn.setAttribute('aria-label', 'Minimise consultation form');
        closeBtn.innerHTML = '<span aria-hidden="true">&times;</span>';
        closeBtn.hidden = true;
        closeBtn.addEventListener('click', function () { state.minimised = true; render(); launcher.focus(); });
        card.querySelector('.kimaya-consult-form').appendChild(closeBtn);

        launcher = document.createElement('button');
        launcher.type = 'button';
        launcher.className = 'btn btn-secondary kimaya-consult-launcher';
        launcher.innerHTML = '<i class="isax isax-call me-2" aria-hidden="true"></i>Request a Call Back';
        launcher.hidden = true;
        launcher.addEventListener('click', goToForm);
        document.body.appendChild(launcher);

        var onScroll = function () {
            var past = hero.getBoundingClientRect().bottom < 0;
            var atBottom = bottomFormInView();
            if (past !== state.pastHero || atBottom !== state.atBottomForm) {
                if (!past) state.minimised = false;
                state.pastHero = past;
                state.atBottomForm = atBottom;
                render();
            }
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', function () { if (card.classList.contains('is-floating')) { unfloat(); } render(); });
        if (DESKTOP.addEventListener) DESKTOP.addEventListener('change', render);
        onScroll();
        render();
        return true;
    }

    // The root page (/) injects the hero component after load (js/app.js).
    function boot() {
        if (init()) return;
        var mo = new MutationObserver(function () { if (init()) mo.disconnect(); });
        mo.observe(document.body, { childList: true, subtree: true });
        setTimeout(function () { mo.disconnect(); }, 20000);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
