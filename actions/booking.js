/**
 * Kimaya Landing Page — Centralized Booking Action Module
 * Drives every booking / call CTA on the site.
 *
 * All CTAs ("Book Consultation", "Book your consultation", the header phone
 * button) are plain <a href="tel:..."> links. On mobile the browser follows
 * that href straight into the dialer — no JS required, so the CTAs still work
 * if this file fails to load.
 *
 * Desktop has no dialer, so there this module intercepts the click and falls
 * back to WhatsApp instead.
 */
(function($) {
    "use strict";

    const BookingConfig = {
        // Desktop-only fallback: tel: links generally do nothing on a desktop.
        desktopFallback: 'https://wa.me/919550001642?text=Hello%2C%20I%20would%20like%20to%20enquire%20about%20more%20details%20and%20book%20a%20consultation.'
    };

    // Mobile/tablet viewport or touch device
    function isMobileDevice() {
        return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || $(window).width() <= 991;
    }

    function initBookingActions() {
        $(document).off('click', '[data-action="call"]').on('click', '[data-action="call"]', function(e) {
            if (isMobileDevice()) {
                // Let the browser follow the anchor's own tel: href into the dialer.
                return;
            }
            e.preventDefault();
            window.open(BookingConfig.desktopFallback, '_blank');
        });
    }

    $(document).ready(initBookingActions);
    document.addEventListener('components-loaded', initBookingActions);
})(jQuery);
