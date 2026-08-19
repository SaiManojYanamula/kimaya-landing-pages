/**
 * Kimaya Landing Page — Manual Scroll Track Controls
 * Drives the left/right arrow buttons for the Awards and Patient Stories
 * image rows in components/scrolling-images (previously auto-scrolling
 * CSS marquees, now manual only) on both desktop and mobile.
 */
(function($) {
    "use strict";

    function initScrollTracks() {
        $('.scroll-track-controls').each(function(index) {
            var $controls = $(this);
            var resizeNs = 'resize.scrollTrack' + index;
            var $wrapper = $controls.find('.achievements-track-wrapper');
            var $track = $wrapper.find('.achievements-track');
            var $prev = $controls.find('.scroll-arrow-left');
            var $next = $controls.find('.scroll-arrow-right');

            if ($wrapper.length === 0 || $track.length === 0) return;

            // Advance by one screenful minus a single tile, so the last
            // visible image carries over as a visual anchor.
            function stepSize() {
                var $firstItem = $track.children().first();
                var itemWidth = ($firstItem.outerWidth(true)) || 200;
                var visible = Math.max(1, Math.floor($wrapper.width() / itemWidth));
                return itemWidth * Math.max(1, visible - 1);
            }

            function updateButtons() {
                var el = $wrapper[0];
                var maxScroll = el.scrollWidth - el.clientWidth;
                var scrollable = maxScroll > 2;

                // Hide both arrows entirely when the row already fits with
                // nothing to scroll, instead of leaving disabled buttons
                // that visually invite a click but do nothing.
                $controls.toggleClass('scroll-track-controls--static', !scrollable);

                if (!scrollable) return;

                $prev.prop('disabled', el.scrollLeft <= 2);
                $next.prop('disabled', el.scrollLeft >= maxScroll - 2);
            }

            $prev.off('click.scrollTrack').on('click.scrollTrack', function() {
                $wrapper[0].scrollBy({ left: -stepSize(), behavior: 'smooth' });
            });

            $next.off('click.scrollTrack').on('click.scrollTrack', function() {
                $wrapper[0].scrollBy({ left: stepSize(), behavior: 'smooth' });
            });

            $wrapper.off('scroll.scrollTrack').on('scroll.scrollTrack', updateButtons);
            $(window).off(resizeNs).on(resizeNs, updateButtons);

            updateButtons();
        });
    }

    $(document).ready(initScrollTracks);
    document.addEventListener('components-loaded', initScrollTracks);
})(jQuery);
