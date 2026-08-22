/**
 * Kimaya Landing Page — Centralized Booking Action Module
 * Configures appointment booking behavior across all page CTAs.
 */
(function($) {
    "use strict";

    const BookingConfig = {
        defaultDestination: 'https://wa.me/919550001640?text=Hello%2C%20I%20would%20like%20to%20enquire%20about%20more%20details%20and%20book%20a%20consultation.',
        modalId: '#booking-modal',
        useModal: false // Set to true when booking modal feature is added in the future
    };

    // Detect if mobile/tablet viewport or touch device
    function isMobileDevice() {
        return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || $(window).width() <= 991;
    }

    function initBookingActions() {
        // Call CTA (header phone button). On mobile the button collapses to a
        // bare phone icon, so it must open the dialer rather than WhatsApp.
        // Desktop has no dialer, so it keeps the WhatsApp destination.
        $(document).off('click', '[data-action="call"]').on('click', '[data-action="call"]', function(e) {
            if (isMobileDevice()) {
                // Let the browser follow the anchor's own tel: href.
                return;
            }
            e.preventDefault();
            window.open(BookingConfig.defaultDestination, '_blank');
        });

        $(document).off('click', '[data-action="booking"]').on('click', '[data-action="booking"]', function(e) {
            e.preventDefault();

            var isMobile = isMobileDevice();

            if (BookingConfig.useModal && $(BookingConfig.modalId).length > 0) {
                $(BookingConfig.modalId).modal('show');
            } else {
                if (isMobile) {
                    // Direct redirect to launch WhatsApp app immediately on mobile (bypasses popup blockers)
                    window.location.href = BookingConfig.defaultDestination;
                } else {
                    // Open in a new tab on desktop
                    window.open(BookingConfig.defaultDestination, '_blank');
                }
            }
        });
    }

    $(document).ready(initBookingActions);
    document.addEventListener('components-loaded', initBookingActions);
})(jQuery);
