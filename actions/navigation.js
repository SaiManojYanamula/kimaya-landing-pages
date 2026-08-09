/**
 * Kimaya Landing Page — Centralized Navigation Action Module
 * Manages mobile drawer toggle, overlay backdrop, and menu close behaviors.
 */
(function($) {
    "use strict";

    function initNavigation() {
        // Ensure backdrop overlay element exists
        if ($('.sidebar-overlay').length === 0) {
            $('body').append('<div class="sidebar-overlay"></div>');
        }

        // Mobile menu trigger button click
        $(document).off('click', '#mobile_btn').on('click', '#mobile_btn', function() {
            $('.sidebar-overlay').toggleClass('opened');
            $('html').toggleClass('menu-opened');
            $('.main-wrapper').toggleClass('slide-nav');
            return false;
        });

        // Click outside menu overlay to close
        $(document).off('click', '.sidebar-overlay').on('click', '.sidebar-overlay', function() {
            $('html').removeClass('menu-opened');
            $(this).removeClass('opened');
            $('.main-wrapper').removeClass('slide-nav');
        });

        // Close menu button inside drawer
        $(document).off('click', '#menu_close').on('click', '#menu_close', function() {
            $('html').removeClass('menu-opened');
            $('.sidebar-overlay').removeClass('opened');
            $('.main-wrapper').removeClass('slide-nav');
        });

        // Responsive submenu toggles on mobile devices
        if ($(window).width() <= 991) {
            $('.main-nav a').off('click').on('click', function(e) {
                if ($(this).parent().hasClass('has-submenu')) {
                    e.preventDefault();
                    if ($(this).hasClass('submenu')) {
                        $(this).removeClass('submenu');
                        $(this).next('ul').slideUp(350);
                    } else {
                        $('ul', $(this).parents('ul:first')).slideUp(350);
                        $('a', $(this).parents('ul:first')).removeClass('submenu');
                        $(this).next('ul').slideDown(350);
                        $(this).addClass('submenu');
                    }
                }
            });
        }
    }

    $(document).ready(initNavigation);
    document.addEventListener('components-loaded', initNavigation);
})(jQuery);
