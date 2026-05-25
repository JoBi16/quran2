class AppManager {
  constructor() {
    this.currentPage = 'home';
    this.theme = localStorage.getItem('quran_theme') || 'dark'; // Default to dark mode for elegant look
    this.deferredInstallPrompt = null;
    
    this.init();
  }

  init() {
    // Set initial theme
    document.documentElement.setAttribute('data-theme', this.theme);
    
    // Register PWA Service Worker
    this.registerServiceWorker();
    
    // Setup general events on DOMContentLoaded
    document.addEventListener('DOMContentLoaded', () => {
      this.bindEvents();
      this.updateThemeUI();
      
      // Load initial lists
      window.quranManager.getSurahs();
      window.bookmarksManager.renderBookmarksPage();
      
      // Check install prompt
      this.listenForInstallPrompt();
    });
  }

  registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./service-worker.js')
          .then((reg) => console.log('Service Worker registered successfully:', reg.scope))
          .catch((err) => console.warn('Service Worker registration failed:', err));
      });
    }
  }

  listenForInstallPrompt() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      
      // Show install buttons
      const installBtns = document.querySelectorAll('.btn-install-app');
      installBtns.forEach(btn => {
        if (btn) btn.style.display = 'flex';
      });
    });

    window.addEventListener('appinstalled', () => {
      console.log('App was installed.');
      this.deferredInstallPrompt = null;
      const installBtns = document.querySelectorAll('.btn-install-app');
      installBtns.forEach(btn => {
        if (btn) btn.style.display = 'none';
      });
    });
  }

  async installApp() {
    if (!this.deferredInstallPrompt) {
      alert('التطبيق مثبت بالفعل أو أن متصفحك لا يدعم التثبيت المباشر. يمكنك استخدام خيار "إضافة إلى الصفحة الرئيسية" من قائمة المتصفح.');
      return;
    }
    
    this.deferredInstallPrompt.prompt();
    const { outcome } = await this.deferredInstallPrompt.userChoice;
    console.log(`User response to install prompt: ${outcome}`);
    this.deferredInstallPrompt = null;
  }

  toggleTheme() {
    this.theme = this.theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('quran_theme', this.theme);
    document.documentElement.setAttribute('data-theme', this.theme);
    this.updateThemeUI();
  }

  updateThemeUI() {
    const themeBtns = document.querySelectorAll('.btn-toggle-theme');
    
    themeBtns.forEach(btn => {
      if (btn) {
        if (this.theme === 'light') {
          // Show moon icon for light mode (to switch to dark)
          btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;
          btn.title = 'تفعيل الوضع الليلي';
        } else {
          // Show sun icon for dark mode (to switch to light)
          btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`;
          btn.title = 'تفعيل الوضع النهاري';
        }
      }
    });
  }

  switchTab(tabId) {
    this.currentPage = tabId;

    // List of pages to handle
    const pages = ['home', 'reader', 'bookmarks', 'tasbih', 'prayer'];
    
    pages.forEach(p => {
      const pageEl = document.getElementById(`${p}-page-container`);
      if (pageEl) {
        pageEl.style.display = p === tabId ? 'block' : 'none';
      }
    });

    // Update Nav bar active states (Sidebar)
    document.querySelectorAll('.nav-item').forEach(item => {
      if (item.id === `nav-${tabId}`) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });

    // Update Mobile Nav bar active states
    document.querySelectorAll('.mobile-nav-item').forEach(item => {
      if (item.id === `m-nav-${tabId}`) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });

    // Handle page-specific initializations
    if (tabId === 'bookmarks') {
      window.bookmarksManager.renderBookmarksPage();
    } else if (tabId === 'tasbih') {
      window.tasbihManager.renderTasbihPage();
    } else if (tabId === 'prayer') {
      window.prayerManager.renderPrayerPage();
    }

    // Scroll to top
    const mainEl = document.querySelector('.main-content');
    if (mainEl) mainEl.scrollTop = 0;
  }

  bindEvents() {
    // Sidebar nav clicks
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', () => {
        const tabId = item.id.replace('nav-', '');
        this.switchTab(tabId);
      });
    });

    // Mobile nav clicks
    document.querySelectorAll('.mobile-nav-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const tabId = item.id.replace('m-nav-', '');
        this.switchTab(tabId);
      });
    });

    // Theme toggling
    document.querySelectorAll('.btn-toggle-theme').forEach(btn => {
      btn.addEventListener('click', () => this.toggleTheme());
    });

    // Open/Close settings modal
    const settingsBtn = document.getElementById('btn-open-settings');
    const closeSettingsBtn = document.getElementById('btn-close-settings');
    const settingsModal = document.getElementById('settings-modal');

    if (settingsBtn && settingsModal) {
      settingsBtn.addEventListener('click', () => {
        settingsModal.style.display = 'flex';
      });
    }

    if (closeSettingsBtn && settingsModal) {
      closeSettingsBtn.addEventListener('click', () => {
        settingsModal.style.display = 'none';
      });
    }

    // Modal background click to close
    if (settingsModal) {
      settingsModal.addEventListener('click', (e) => {
        if (e.target === settingsModal) {
          settingsModal.style.display = 'none';
        }
      });
    }

    // Install app click
    document.querySelectorAll('.btn-install-app').forEach(btn => {
      btn.addEventListener('click', () => this.installApp());
    });

    // Search bar event
    const searchInput = document.getElementById('surah-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        window.quranManager.renderSurahList(e.target.value);
      });
    }

    // Reciter settings changes in modal
    const modalReciterSelect = document.getElementById('modal-reciter-select');
    if (modalReciterSelect) {
      modalReciterSelect.value = window.quranManager.reciter;
      modalReciterSelect.addEventListener('change', (e) => {
        window.quranManager.changeReciter(e.target.value);
      });
    }

    // Reciter changes in audio player bar
    const playerReciterSelect = document.getElementById('player-reciter-select');
    if (playerReciterSelect) {
      playerReciterSelect.addEventListener('change', (e) => {
        window.quranManager.changeReciter(e.target.value);
        
        // Also update modal selection
        if (modalReciterSelect) modalReciterSelect.value = e.target.value;
      });
    }

    // Audio player progress clicks
    const progressBarBg = document.getElementById('player-progress-bg');
    if (progressBarBg) {
      progressBarBg.addEventListener('click', (e) => {
        window.quranManager.seek(e);
      });
    }

    // Audio volume slider
    const volumeSlider = document.getElementById('player-volume');
    if (volumeSlider) {
      volumeSlider.addEventListener('input', (e) => {
        window.quranManager.audio.volume = e.target.value;
      });
    }
  }
}

// Export singleton instance
window.appManager = new AppManager();
