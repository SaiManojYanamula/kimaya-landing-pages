const fs = require('fs');
const path = require('path');
const { assertNoViolations } = require('./lib/integration-policy');
const { applyHeadTags } = require('./lib/seo');

// Configuration
const BASE_DIR = path.resolve(__dirname, '..');
const TREATMENTS_FILE = path.join(BASE_DIR, 'data/treatments.json');
const INDEX_HTML = path.join(BASE_DIR, 'index.html');

const components = [
    { name: 'header', path: 'components/header/header.html' },
    { name: 'hero', path: 'components/hero/hero.html' },
    { name: 'about', path: 'components/about/about.html' },
    { name: 'doctors', path: 'components/doctors/doctors.html' },
    { name: 'how-it-works', path: 'components/how-it-works/how-it-works.html' },
    { name: 'services', path: 'components/services/services.html' },
    { name: 'why-choose-us', path: 'components/why-choose-us/why-choose-us.html' },
    { name: 'scrolling-images', path: 'components/scrolling-images/scrolling-images.html' },
    { name: 'testimonials', path: 'components/testimonials/testimonials.html' },
    { name: 'bottom-consult', path: 'components/bottom-consult/bottom-consult.html' },
    { name: 'footer', path: 'components/footer/footer.html' }
];

/**
 * Builds every campaign page in memory.
 * @param {{ write?: boolean, log?: boolean }} options
 *   write: write <key>/index.html files (default true). The build uses
 *          write:false to verify the committed pages are in sync.
 * @returns {Object<string,string>} map of output path (e.g. "mtp/index.html") to HTML
 */
function compileStaticPages({ write = true, log = true } = {}) {
    const say = log ? (...a) => console.log(...a) : () => {};
    const outputs = {};
    say('Compiling static campaign landing pages...');

    // 1. Read JSON Data
    const treatmentsData = JSON.parse(fs.readFileSync(TREATMENTS_FILE, 'utf8'));

    // 2. Read index.html as the base shell
    let baseHtml = fs.readFileSync(INDEX_HTML, 'utf8');

    // 3. Inline all component templates into the placeholders
    components.forEach(comp => {
        const compPath = path.join(BASE_DIR, comp.path);
        if (fs.existsSync(compPath)) {
            const compHtml = fs.readFileSync(compPath, 'utf8');
            const placeholder = `<div data-component="${comp.name}"></div>`;
            baseHtml = baseHtml.replace(placeholder, compHtml);
        } else {
            throw new Error(`Component template file not found: ${comp.path}`);
        }
    });

    // 4. Remove app.js loader tag since pages are compiled static, and replace with plugins initializer
    const appJsTag = '<script src="js/app.js"></script>';
    const initScript = `
    <!-- Compiled Static Plugins Initializer -->
    <script>
        $(document).ready(function() {
            if (typeof feather !== 'undefined') {
                feather.replace();
            }
            if (typeof WOW !== 'undefined') {
                new WOW().init();
            }
            // Note: counterUp is intentionally NOT re-initialized here.
            // On these static pages the .counter elements already exist in
            // the HTML when vendor/js/script.min.js runs, so it initializes
            // them itself. Calling .counterUp() again here races with that
            // first call (both bind competing waypoint handlers that fight
            // over the same jQuery .data() countdown state) and leaves every
            // counter frozen at 0.
            if ($.fn.slick && $('.testimonial-slider-ten').length > 0) {
                if (!$('.testimonial-slider-ten').hasClass('slick-initialized')) {
                    $('.testimonial-slider-ten').slick({
                        dots: false,
                        autoplay: false,
                        infinite: true,
                        slidesToShow: 3,
                        slidesToScroll: 1,
                        arrows: true,
                        responsive: [
                            {
                                breakpoint: 991,
                                settings: {
                                    slidesToShow: 2
                                }
                            },
                            {
                                breakpoint: 767,
                                settings: {
                                    slidesToShow: 1
                                }
                            }
                        ]
                    });
                }
            }
            if ($.fn.slick && $('.slider-nav-ten').length > 0) {
                if (!$('.slider-nav-ten').hasClass('slick-initialized')) {
                    $('.slider-nav-ten').slick({
                        slidesToShow: 6,
                        slidesToScroll: 1,
                        asNavFor: '.testimonial-slider-ten',
                        dots: false,
                        arrows: false,
                        focusOnSelect: true
                    });
                }
            }
        });
    </script>
    `;
    baseHtml = baseHtml.replace(appJsTag, initScript);

    // 5. Generate a standalone folder & index.html for each treatment/campaign
    Object.keys(treatmentsData).forEach(key => {
        const item = treatmentsData[key];
        let html = baseHtml;

        say(`Generating page for: ${key}`);

        // Mark generated campaign pages so component CSS can target them
        // without affecting the homepage, which shares the same components.
        html = html.replace('<body class="theme-9">', '<body class="theme-9 campaign-page">');

        // Update Title & Meta Description
        html = html.replace(/<title>.*?<\/title>/i, `<title>${item.title}</title>`);
        html = html.replace(/<meta name="description" content=".*?">/i, `<meta name="description" content="${item.metaDescription}">`);

        // Canonical, og:url and og:image (absolute production URLs; see scripts/lib/seo.js)
        html = applyHeadTags(html, key);

        // --- SECTION 1: HERO ---
        if (item.hero) {
            // Replace Hero Heading
            html = html.replace(
                /<h1>Your Journey to <span>Parenthood<\/span> Begins Here<\/h1>/i,
                `<h1>${item.hero.title}</h1>`
            );
            // Replace Hero Body Description
            html = html.replace(
                /<p class="banner-desc">.*?<\/p>/i,
                `<p class="banner-desc">${item.hero.description}</p>`
            );
            // Replace Hero CTA button text
            html = html.replace(
                /<a href="tel:\+919550001642" class="btn btn-secondary" data-action="call"><i class="isax isax-calendar-edit me-2"><\/i>Book Consultation<\/a>/gi,
                `<a href="tel:+919550001642" class="btn btn-secondary" data-action="call"><i class="isax isax-calendar-edit me-2"></i>${item.hero.ctaText}</a>`
            );
            // Replace Hero main images (Circle & Desktop Banner)
            html = html.replaceAll('images/banner-04.png', item.hero.image);
        }

        // --- SECTION 2: ABOUT US (INTRO) ---
        if (item.aboutIntro) {
            // About Intro subtitle
            html = html.replace(
                /<div class="section-sub-title"><span class="sec-circle" aria-hidden="true"><\/span>About Us<\/div>/i,
                `<div class="section-sub-title"><span class="sec-circle" aria-hidden="true"></span>${item.aboutIntro.subtitle}</div>`
            );
            // About Intro Heading
            html = html.replace(
                /<h2 class="section-title">Your Path to Parenthood Begins With Trusted Care<\/h2>/i,
                `<h2 class="section-title">${item.aboutIntro.heading}</h2>`
            );
            // About Intro Body
            html = html.replace(
                /<p>Start your journey with expert support, advanced fertility treatments, and compassionate guidance every step of the way\.<\/p>/i,
                `<p>${item.aboutIntro.body}</p>`
            );
            // Highlights (Term Items)
            const defaultHighlights = [
                'Expert Fertility Specialists',
                'Personalized Treatment Plans',
                'Continuous Care & Support'
            ];
            defaultHighlights.forEach((hl, idx) => {
                if (item.aboutIntro.highlights[idx]) {
                    html = html.replace(
                        new RegExp(`<h3 class="custom-title">${hl}<\/h3>`, 'i'),
                        `<h3 class="custom-title">${item.aboutIntro.highlights[idx]}</h3>`
                    );
                }
            });
            // Intro Stat Card
            html = html.replace(
                /<h3 class="custom-title"><span>10K\+<\/span> Parenthood Journeys<\/h3>/i,
                `<h3 class="custom-title"><span>${item.aboutIntro.statCard.number}</span> ${item.aboutIntro.statCard.label}</h3>`
            );
        }

        // --- SECTION 3: ABOUT US (DETAILED) ---
        if (item.aboutDetailed) {
            // Family photo (trust image)
            if (item.aboutDetailed.image) {
                html = html.replaceAll('images/about-05.png', item.aboutDetailed.image);
            }
            // Heading
            html = html.replace(
                /<h2 class="section-title">Your Trusted Partner in Fertility Care<\/h2>/i,
                `<h2 class="section-title">${item.aboutDetailed.heading}</h2>`
            );
            // Description
            html = html.replace(
                /<p>Starting a family is a deeply personal journey and we’re here to support you with compassion, expertise, and hope\..*?<\/p>/i,
                `<p>${item.aboutDetailed.body}</p>`
            );
            // Experience Badge
            html = html.replace(
                /<div class="about-exp">12\+<span>years of Experience<\/span><\/div>/i,
                `<div class="about-exp">${item.aboutDetailed.experienceBadge.number}<span>${item.aboutDetailed.experienceBadge.label}</span></div>`
            );
            // Feature 1
            html = html.replace(
                /<h3 class="custom-title">Decades of Combined Medical Expertise<\/h3>\s*<p>Guiding your parenthood journey with seasoned specialists\.<\/p>/i,
                `<h3 class="custom-title">${item.aboutDetailed.features[0].title}</h3>\n<p>${item.aboutDetailed.features[0].description}</p>`
            );
            // Feature 2
            html = html.replace(
                /<h3 class="custom-title">Empowering Parenthood Through Science<\/h3>\s*<p>Combining medical innovation with care for every family\.<\/p>/i,
                `<h3 class="custom-title">${item.aboutDetailed.features[1].title}</h3>\n<p>${item.aboutDetailed.features[1].description}</p>`
            );
        }

        // --- SECTION 4: DOCTORS ---
        if (item.doctors && item.doctors.list) {
            // Heading
            html = html.replace(
                /<h2 class="section-title">Meet Our Specialists<\/h2>/i,
                `<h2 class="section-title">${item.doctors.heading}</h2>`
            );
            
            // Rebuild doctors grid
            const docsHtml = item.doctors.list.map((doc, index) => `
            <div class="col-xl-6 col-md-6 d-flex wow fadeInUp" data-wow-delay="${(index + 1) * 0.2}s" data-wow-duration="1s">
                <div class="team-item-ten flex-fill">
                    <div class="team-img">
                        <img src="${doc.image}" alt="${doc.name}" class="img-fluid">
                        <div class="team-icon">
                            <img src="images/fertility.svg" alt="icon" class="img-fluid">
                        </div>
                    </div>
                    <div class="team-content">
                        <h3 class="custom-title">${doc.name}</h3>
                        <p>${doc.designation}</p>
                        <a href="tel:+919550001642" class="btn btn-secondary btn-sm doctor-book-btn" data-action="call">
                            <i class="isax isax-calendar-edit me-2"></i>Book your consultation
                        </a>
                    </div>
                </div>
            </div>
            `).join('\n');

            // Replace the doctor grid row
            const startStr = '<!-- Team Section -->';
            const endStr = '<!-- Team Section End -->';
            const teamStartIdx = html.indexOf(startStr);
            const teamEndIdx = html.indexOf(endStr);
            if (teamStartIdx !== -1 && teamEndIdx !== -1) {
                const teamSectionHtml = html.substring(teamStartIdx, teamEndIdx);
                // Replace everything inside <div class="row g-4"> ... </div> with our docsHtml
                const replacedSection = teamSectionHtml.replace(
                    /<div class="row g-4">[\s\S]*?<\/div>\s*<\/div>\s*<\/section>/i,
                    `<div class="row g-4 justify-content-center">\n${docsHtml}\n</div>\n</div>\n</section>`
                );
                html = html.replace(teamSectionHtml, replacedSection);
            }
        }

        // --- SECTION 5: HOW IT WORKS ---
        if (item.howItWorks && item.howItWorks.steps) {
            // Heading
            html = html.replace(
                /<h2 class="section-title">A Simple Guide to Your Fertility Journey<\/h2>/i,
                `<h2 class="section-title">${item.howItWorks.heading}</h2>`
            );
            // Steps
            const defaultSteps = [
                { title: 'Select Your Service', desc: 'Choose the type of consultation you need based on your concerns and goals\\.' },
                { title: 'Pick Your Specialist', desc: 'Browse experts and select the doctor who best matches your preferences\\.' },
                { title: 'Choose Date & Time', desc: 'View available slots and book a time that works best for your schedule\\.' },
                { title: 'Confirm & Attend', desc: 'Complete the booking & join your appointment with instant confirmation\\.' }
            ];
            defaultSteps.forEach((step, idx) => {
                if (item.howItWorks.steps[idx]) {
                    // Replace Step Title
                    html = html.replace(
                        new RegExp(`<h3 class="custom-title">${step.title}<\/h3>`, 'i'),
                        `<h3 class="custom-title">${item.howItWorks.steps[idx].title}</h3>`
                    );
                    // Replace Step Description
                    html = html.replace(
                        new RegExp(`<p>${step.desc}<\/p>`, 'i'),
                        `<p>${item.howItWorks.steps[idx].description}</p>`
                    );
                }
            });
        }

        // --- SECTION 6: SERVICES ---
        if (item.services && item.services.cards) {
            // Heading
            html = html.replace(
                /<h2 class="section-title">Specialized Fertility Solutions<\/h2>/i,
                `<h2 class="section-title">${item.services.heading}</h2>`
            );
            
            // Rebuild services grid
            const icons = ['images/service-12.svg', 'images/service-13.svg', 'images/service-14.svg'];
            // Per-campaign card photos come from services.images in treatments.json.
            // A campaign without its own set falls back to the shared stock photos,
            // so a partially-supplied set never breaks the other pages.
            const defaultImages = ['images/service-10.jpg', 'images/service-11.jpg', 'images/service-12.jpg'];
            const images = (item.services.images && item.services.images.length)
                ? item.services.images
                : defaultImages;
            const cardsHtml = item.services.cards.map((card, idx) => `
            <div class="col-xl-4 col-md-6 d-flex">							
                <div class="services-item-ten flex-fill wow fadeInUp" data-wow-duration="${1 + idx * 0.5}s">
                    <div class="service-img">
                        <img src="${images[idx % images.length]}" alt="${card.title}" class="img-fluid">
                        <div class="service-icon">
                            <img src="${icons[idx % 3]}" alt="icon" class="img-fluid">
                        </div>
                    </div>
                    <div class="service-content">
                        <h3 class="custom-title">${card.title}</h3>
                        <p>${card.description}</p>
                    </div>
                </div>
            </div>
            `).join('\n');

            // Replace service grid row
            const startStr = '<!-- Service Section -->';
            const endStr = '<!-- Service Section End -->';
            const servStartIdx = html.indexOf(startStr);
            const servEndIdx = html.indexOf(endStr);
            if (servStartIdx !== -1 && servEndIdx !== -1) {
                const servSectionHtml = html.substring(servStartIdx, servEndIdx);
                const replacedSection = servSectionHtml.replace(
                    /<div class="row g-4 justify-content-center">[\s\S]*?<\/div>\s*<\/div>\s*<\/section>/i,
                    `<div class="row g-4 justify-content-center">\n${cardsHtml}\n</div>\n</div>\n</section>`
                );
                html = html.replace(servSectionHtml, replacedSection);
            }
        }

        // --- SECTION 7: WHY CHOOSE US ---
        if (item.whyChooseUs && item.whyChooseUs.points) {
            // Heading
            html = html.replace(
                /<h2 class="section-title" id="why-kimaya-title">Why Choose Kimaya for Fertility Care<\/h2>/i,
                `<h2 class="section-title" id="why-kimaya-title">${item.whyChooseUs.heading}</h2>`
            );

            // Rebuild choose-us points grid
            const chooseIcons = ['images/choose-05.svg', 'images/choose-06.svg', 'images/choose-07.svg', 'images/choose-08.svg'];
            // A point may name an iconsax icon ("icon": "user-tick"); otherwise
            // the original illustrated icons are used in turn.
            const pointsHtml = item.whyChooseUs.points.map((pt, idx) => `
            <div class="col-lg-4 col-md-6 d-flex wow fadeInUp" data-wow-delay="0.2s" data-wow-duration="1s">
                <div class="choose-item-ten flex-fill">
                    <div class="choose-icon">
                        ${pt.icon
                            ? `<i class="isax isax-${pt.icon}" aria-hidden="true"></i>`
                            : `<img src="${chooseIcons[idx % chooseIcons.length]}" alt="icon" class="img-fluid">`}
                    </div>
                    <div>
                        <h3 class="custom-title">${pt.title}</h3>
                        <p>${pt.description}</p>
                    </div>
                </div>
            </div>
            `).join('\n');

            // Replace the choose-us grid row
            const startStr = '<!-- Chooseus Section -->';
            const endStr = '<!-- Chooseus Section End -->';
            const chooseStartIdx = html.indexOf(startStr);
            const chooseEndIdx = html.indexOf(endStr);
            if (chooseStartIdx !== -1 && chooseEndIdx !== -1) {
                const chooseSectionHtml = html.substring(chooseStartIdx, chooseEndIdx);
                // Replace everything inside <div class="row g-4"> ... </div> up to the bg images with pointsHtml
                const replacedSection = chooseSectionHtml.replace(
                    /<div class="row g-4">[\s\S]*?<\/div>\s*<\/div>\s*<img/i,
                    `<div class="row g-4">\n${pointsHtml}\n</div>\n</div>\n<img`
                );
                html = html.replace(chooseSectionHtml, replacedSection);
            }
        }

        // --- SECTION 8: PATIENT STORIES ---
        if (item.testimonials && item.testimonials.list) {
            // Heading
            html = html.replace(
                /<h2 class="section-title">What Our Patients Say<\/h2>/i,
                `<h2 class="section-title">${item.testimonials.heading}</h2>`
            );
            
            // Rebuild review cards
            const testimonialsHtml = item.testimonials.list.map((t, idx) => `
            <div class="col-lg-6 d-flex wow fadeInUp" data-wow-delay="${(idx + 1) * 0.1}s" data-wow-duration="1s">
                <div class="testimonial-item-ten flex-fill">
                    <div class="testimonials-info">
                        <div class="quote-icon">
                            <img src="images/quote-icon-04.svg" alt="quote" class="img-fluid">
                        </div>
                        <div class="rating">
                            <i class="fa-solid fa-star filled me-1"></i>
                            <i class="fa-solid fa-star filled me-1"></i>
                            <i class="fa-solid fa-star filled me-1"></i>
                            <i class="fa-solid fa-star filled me-1"></i>
                            <i class="fa-solid fa-star filled"></i>
                        </div>
                        <div class="testimonial-content">
                            <h3 class="custom-title">${t.title}</h3>
                            <p>${t.quote}</p>
                        </div>
                        <div class="testimonial-author-info">
                            <div class="testimonial-author-img">
                                <img src="${t.avatar}" class="rounded-circle" alt="${t.author}">
                            </div>
                            <div>
                                <p class="author-name">${t.author}</p>
                                <small class="text-muted">${t.type}</small>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            `).join('\n');

            // Replace testimonial cards block
            const startStr = '<!-- Reviews -->';
            const endStr = '<!-- Reviews End -->';
            const revStartIdx = html.indexOf(startStr);
            const revEndIdx = html.indexOf(endStr);
            if (revStartIdx !== -1 && revEndIdx !== -1) {
                const revSectionHtml = html.substring(revStartIdx, revEndIdx);
                const replacedSection = revSectionHtml.replace(
                    /<div class="row g-4">[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/i,
                    `<div class="row g-4">\n${testimonialsHtml}\n</div>\n</div>\n</div>`
                );
                html = html.replace(revSectionHtml, replacedSection);
            }
        }

        // --- SECTION 9: FAQs ---
        if (item.faqs && item.faqs.list) {
            // FAQs Intro Text
            html = html.replace(
                /<p>Have more questions\? Our specialists are happy to help you understand your fertility journey\.<\/p>/i,
                `<p>${item.faqs.intro}</p>`
            );

            // Rebuild Accordions
            const faqsHtml = item.faqs.list.map((faq, idx) => {
                const idxNum = idx + 1;
                const isFirst = idx === 0;
                return `
                <div class="accordion-item faq-item">
                    <h3 class="accordion-header" id="faq-h${idxNum}">
                        <button class="accordion-button ${isFirst ? '' : 'collapsed'}" type="button" data-bs-toggle="collapse" data-bs-target="#faq-c${idxNum}" aria-expanded="${isFirst ? 'true' : 'false'}" aria-controls="faq-c${idxNum}">
                            ${faq.question}
                        </button>
                    </h3>
                    <div id="faq-c${idxNum}" class="accordion-collapse collapse ${isFirst ? 'show' : ''}" aria-labelledby="faq-h${idxNum}" data-bs-parent="#kimayaFAQ">
                        <div class="accordion-body">
                            ${faq.answer}
                        </div>
                    </div>
                </div>`;
            }).join('\n');

            const startStr = '<!-- Right: Accordion -->';
            const endStr = '<!-- /FAQ Section -->';
            const faqStartIdx = html.indexOf(startStr);
            const faqEndIdx = html.indexOf(endStr);
            if (faqStartIdx !== -1 && faqEndIdx !== -1) {
                const faqBlock = html.substring(faqStartIdx, faqEndIdx);
                const replacementBlock = `<!-- Right: Accordion -->\n<div class="col-lg-8 wow fadeInRight" data-wow-duration="1s">\n<div class="accordion kimaya-faq-accordion" id="kimayaFAQ">\n${faqsHtml}\n</div>\n</div>\n</div>\n</div>\n`;
                html = html.replace(faqBlock, replacementBlock);
            }
        }

        const outputDir = path.join(BASE_DIR, key);

        // --- PREFIX PATHS WITH "../" ---
        // Match relative paths for css, styles, components, images, js, vendor, actions, index.html, booking.html.
        // Component CSS is referenced from the single shared root components/
        // folder rather than a per-page copy — there is only one source of
        // truth for each component, used by every generated page.
        html = html.replaceAll('href="css/', 'href="../css/');
        html = html.replaceAll('href="styles/', 'href="../styles/');
        html = html.replaceAll('href="components/', 'href="../components/');
        html = html.replaceAll('href="index.html', 'href="../index.html');
        html = html.replaceAll('href="booking.html', 'href="../booking.html');

        // Keep the header logo pointing at the current campaign page rather
        // than routing back to the homepage — each campaign page is meant to
        // be a self-contained landing page for its ad traffic.
        html = html.replace('<a href="../index.html" class="navbar-brand logo">', '<a href="index.html" class="navbar-brand logo">');
        html = html.replace('<a href="../index.html" class="menu-logo">', '<a href="index.html" class="menu-logo">');

        // Keep in-page anchor links (Home/About/Services/Doctors/Contact in
        // the header and footer nav) scrolling within the current campaign
        // page — every treatment page already has its own #home, #about,
        // #services, #doctors and #contact sections, so these should never
        // be rewritten to point back at the homepage.

        // Prefix links pointing to treatment sub-folders
        Object.keys(treatmentsData).forEach(k => {
            html = html.replaceAll(`href="${k}/`, `href="../${k}/`);
        });
        
        html = html.replaceAll('src="images/', 'src="../images/');
        html = html.replaceAll('href="images/', 'href="../images/');
        html = html.replaceAll('src="vendor/', 'src="../vendor/');
        html = html.replaceAll('src="js/', 'src="../js/');
        html = html.replaceAll('src="actions/', 'src="../actions/');

        outputs[`${key}/index.html`] = html;
    });

    // Refuse to emit pages carrying revoked previous-vendor or unapproved
    // tracking/submission integrations (see scripts/lib/integration-policy.js).
    assertNoViolations(Object.entries(outputs).map(([label, text]) => ({ label, text })));

    if (write) {
        Object.entries(outputs).forEach(([rel, html]) => {
            const outputPath = path.join(BASE_DIR, rel);
            fs.mkdirSync(path.dirname(outputPath), { recursive: true });
            fs.writeFileSync(outputPath, html, 'utf8');
            say(`Generated standalone static file: ${outputPath}`);
        });
        say('Static pages generated successfully!');
    }
    return outputs;
}

module.exports = { compileStaticPages, BASE_DIR };

if (require.main === module) {
    try {
        compileStaticPages();
    } catch (err) {
        console.error(err.message);
        process.exit(1);
    }
}
