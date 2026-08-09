/**
 * Kimaya Landing Page — Core Application & Component Loader
 * Loads modular component HTML files asynchronously and initializes UI plugins.
 */
(function($) {
    "use strict";

    const components = [
        { name: 'header', path: 'components/header/header.html' },
        { name: 'hero', path: 'components/hero/hero.html' },
        { name: 'about', path: 'components/about/about.html' },
        { name: 'partners', path: 'components/partners/partners.html' },
        { name: 'how-it-works', path: 'components/how-it-works/how-it-works.html' },
        { name: 'services', path: 'components/services/services.html' },
        { name: 'why-choose-us', path: 'components/why-choose-us/why-choose-us.html' },
        { name: 'doctors', path: 'components/doctors/doctors.html' },
        { name: 'testimonials', path: 'components/testimonials/testimonials.html' },
        { name: 'blog', path: 'components/blog/blog.html' },
        { name: 'marquee', path: 'components/marquee/marquee.html' },
        { name: 'footer', path: 'components/footer/footer.html' }
    ];

    async function loadComponent(comp) {
        const $target = $(`[data-component="${comp.name}"]`);
        if ($target.length === 0) return;

        try {
            const response = await fetch(comp.path);
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            const html = await response.text();
            $target.replaceWith(html);
        } catch (error) {
            console.error(`Error loading component "${comp.name}":`, error);
        }
    }

    async function initApp() {
        // Load all component HTML templates concurrently
        await Promise.all(components.map(comp => loadComponent(comp)));

        // Dispatch custom event indicating components are ready in DOM
        document.dispatchEvent(new CustomEvent('components-loaded'));

        // Initialize vendor plugins after components are in DOM
        initPlugins();
    }

    function initPlugins() {
        // Initialize Feather Icons
        if (typeof feather !== 'undefined') {
            feather.replace();
        }

        // Initialize WOW.js animations
        if (typeof WOW !== 'undefined') {
            new WOW().init();
        }

        // Initialize CounterUp numbers
        if ($.fn.counterUp) {
            $('.counter').counterUp({
                delay: 10,
                time: 2000
            });
        }

        // Initialize Testimonial Slider
        if ($.fn.slick && $('.testimonial-slider-ten').length > 0) {
            if (!$('.testimonial-slider-ten').hasClass('slick-initialized')) {
                $('.testimonial-slider-ten').slick({
                    dots: false,
                    autoplay: false,
                    infinite: true,
                    speed: 2000,
                    slidesToShow: 1,
                    slidesToScroll: 1,
                    swipeToSlide: true
                });
            }
        }
    }

    $(document).ready(initApp);
})(jQuery);
