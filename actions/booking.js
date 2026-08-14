/**
 * Kimaya Landing Page — Centralized Booking Action Module
 * Configures appointment booking behavior across all page CTAs.
 */
(function($) {
    "use strict";

    const BookingConfig = {
        defaultDestination: 'https://wa.me/919100900099?text=Hello%2C%20I%20would%20like%20to%20enquire%20about%20more%20details%20and%20book%20a%20consultation.',
        modalId: '#booking-modal',
        useModal: false // Set to true when booking modal feature is added in the future
    };

    function initBookingActions() {
        $(document).off('click', '[data-action="booking"]').on('click', '[data-action="booking"]', function(e) {
            e.preventDefault();
            
            // Detect if mobile/tablet viewport or touch device
            var isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || $(window).width() <= 991;
            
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
