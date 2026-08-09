/**
 * Kimaya Landing Page — Theme Switcher
 * Manages Dark Mode / Light Mode state via localStorage.
 */
(function() {
  const darkMode = localStorage.getItem('darkMode');
  const themeClass = darkMode === 'enabled' ? 'dark-mode' : 'light-mode';

  // Immediately set theme class on document element before DOM render
  document.documentElement.className = themeClass;

  function initThemeControls() {
      const darkModeToggle = document.getElementById('dark-mode-toggle');
      const lightModeToggle = document.getElementById('light-mode-toggle');

      const toggleMode = (isDarkMode) => {
          document.documentElement.classList.toggle('dark-mode', isDarkMode);
          localStorage.setItem('darkMode', isDarkMode ? 'enabled' : 'disabled');
          updateToggleButtons(isDarkMode);
      };

      const updateToggleButtons = (isDarkMode) => {
          if (!darkModeToggle || !lightModeToggle) return;
          if (isDarkMode) {
              darkModeToggle.classList.remove('activate');
              lightModeToggle.classList.add('activate');
          } else {
              lightModeToggle.classList.remove('activate');
              darkModeToggle.classList.add('activate');
          }
      };

      updateToggleButtons(themeClass === 'dark-mode');

      if (darkModeToggle && lightModeToggle) {
          darkModeToggle.addEventListener('click', () => toggleMode(true));
          lightModeToggle.addEventListener('click', () => toggleMode(false));
      }
  }

  if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initThemeControls);
  } else {
      initThemeControls();
  }
  
  // Re-bind when components finish loading
  document.addEventListener('components-loaded', initThemeControls);
})();
