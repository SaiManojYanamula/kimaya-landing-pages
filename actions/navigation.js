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

        // Smooth scroll for nav anchor links
        $('.nav-scroll-link').off('click').on('click', function(e) {
            var target = $(this).attr('href');
            if (!target || target === '#') return;
            var $target = $(target);
            if ($target.length === 0) return;
            
            e.preventDefault();
            e.stopPropagation();

            // Close mobile drawer if open
            $('html').removeClass('menu-opened');
            $('.sidebar-overlay').removeClass('opened');
            $('.main-wrapper').removeClass('slide-nav');

            // Calculate offset to account for sticky header height
            var headerHeight = $('header').outerHeight() || 80;
            var scrollTop = $target.offset().top - headerHeight - 16;

            $('html, body').animate({ scrollTop: scrollTop }, 600, 'swing');
        });

        // Highlight active nav item on scroll using IntersectionObserver
        var sectionIds = ['home', 'about', 'doctors', 'services', 'contact'];
        var observerOptions = { root: null, rootMargin: '-40% 0px -55% 0px', threshold: 0 };

        if ('IntersectionObserver' in window) {
            var observer = new IntersectionObserver(function(entries) {
                entries.forEach(function(entry) {
                    if (entry.isIntersecting) {
                        var id = entry.target.id;
                        $('.main-nav li').removeClass('active');
                        $('.main-nav a[href="#' + id + '"]').closest('li').addClass('active');
                    }
                });
            }, observerOptions);

            sectionIds.forEach(function(id) {
                var el = document.getElementById(id);
                if (el) observer.observe(el);
            });
        }

        // Sticky Header scroll state handler
        function handleStickyHeader() {
            var $header = $('header.header, .header-ten');
            if ($(window).scrollTop() > 10) {
                $header.addClass('is-sticky header-sticky');
            } else {
                $header.removeClass('is-sticky header-sticky');
            }
        }

        $(window).off('scroll.stickyHeader resize.stickyHeader').on('scroll.stickyHeader resize.stickyHeader', handleStickyHeader);
        handleStickyHeader();
    }

    $(document).ready(initNavigation);
    document.addEventListener('components-loaded', initNavigation);
})(jQuery);
