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

        // Navigation link click handling (Submenu toggle on mobile + Smooth scroll for anchors)
        // Strip any handlers bound directly to the links themselves (e.g. the legacy
        // submenu toggle in vendor/js/script.min.js), since that one fights this
        // delegated handler and causes the submenu to open then immediately close.
        $('.main-nav a').off('click');
        $(document).off('click', '.main-nav a').on('click', '.main-nav a', function(e) {
            var $parentLi = $(this).closest('li');
            
            // On mobile viewports, toggle dropdown submenu when clicking parent item
            if ($(window).width() < 992 && $parentLi.hasClass('has-submenu') && $(this).parent().hasClass('has-submenu')) {
                e.preventDefault();
                e.stopPropagation();
                var $submenu = $parentLi.children('.submenu');
                
                if ($submenu.is(':visible')) {
                    $submenu.slideUp(300);
                    $parentLi.removeClass('submenu-open');
                } else {
                    $('.main-nav .submenu').slideUp(300);
                    $('.main-nav .has-submenu').removeClass('submenu-open');
                    $submenu.slideDown(300);
                    $parentLi.addClass('submenu-open');
                }
                return false;
            }

            var target = $(this).attr('href');
            if (!target || target === '#') return;

            // Allow standard page navigation for external links (e.g., ../fertility/) or cross-page anchors (../#about)
            if (target.indexOf('#') === -1 || target.indexOf('../#') === 0 || target.indexOf('./#') === 0) {
                // Close mobile drawer on navigation
                $('html').removeClass('menu-opened');
                $('.sidebar-overlay').removeClass('opened');
                $('.main-wrapper').removeClass('slide-nav');
                window.location.href = target;
                return;
            }

            var hash = target.substring(target.indexOf('#'));
            var $target = $(hash);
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
