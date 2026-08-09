/**
 * Kimaya Landing Page — Back to Top Controller
 * Manages circular scroll progress indicator and smooth scroll to top.
 */
(function($) {
    "use strict";

    function initBackToTop() {
        var progressPath = document.querySelector('.progress-wrap path');
        if (!progressPath) return;

        var pathLength = progressPath.getTotalLength();
        progressPath.style.transition = progressPath.style.WebkitTransition = 'none';
        progressPath.style.strokeDasharray = pathLength + ' ' + pathLength;
        progressPath.style.strokeDashoffset = pathLength;
        progressPath.getBoundingClientRect();
        progressPath.style.transition = progressPath.style.WebkitTransition = 'stroke-dashoffset 10ms linear';

        var updateProgress = function() {
            var scroll = $(window).scrollTop();
            var height = $(document).height() - $(window).height();
            var progress = pathLength - (scroll * pathLength / height);
            progressPath.style.strokeDashoffset = progress;
        };

        updateProgress();
        $(window).scroll(updateProgress);

        $(window).on('scroll', function() {
            if ($(this).scrollTop() > 50) {
                $('.progress-wrap').addClass('active-progress');
            } else {
                $('.progress-wrap').removeClass('active-progress');
            }
        });

        $('.progress-wrap').off('click').on('click', function(event) {
            event.preventDefault();
            $('html, body').animate({ scrollTop: 0 }, 550);
            return false;
        });
    }

    $(document).ready(initBackToTop);
    document.addEventListener('components-loaded', initBackToTop);
})(jQuery);
