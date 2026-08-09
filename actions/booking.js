/**
 * Kimaya Landing Page — Centralized Booking Action Module
 * Configures appointment booking behavior across all page CTAs.
 */
(function($) {
    "use strict";

    const BookingConfig = {
        defaultDestination: 'booking.html',
        modalId: '#booking-modal',
        useModal: false // Set to true when booking modal feature is added in the future
    };

    function initBookingActions() {
        $(document).off('click', '[data-action="booking"]').on('click', '[data-action="booking"]', function(e) {
            if (BookingConfig.useModal && $(BookingConfig.modalId).length > 0) {
                e.preventDefault();
                $(BookingConfig.modalId).modal('show');
            } else {
                // Default navigation fallback
                const href = $(this).attr('href');
                if (!href || href === '#' || href === 'booking.html') {
                    // Centralized destination handling
                    window.location.href = BookingConfig.defaultDestination;
                }
            }
        });
    }

    $(document).ready(initBookingActions);
    document.addEventListener('components-loaded', initBookingActions);
})(jQuery);
