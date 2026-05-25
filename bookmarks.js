class BookmarksManager {
  constructor() {
    this.bookmarks = [];
    this.lastRead = null; // { surahNum, surahName, surahNameAr, ayahNum }
    this.initLocalStorage();
  }

  initLocalStorage() {
    const savedBookmarks = localStorage.getItem('quran_bookmarks');
    const savedLastRead = localStorage.getItem('quran_last_read');

    if (savedBookmarks) {
      this.bookmarks = JSON.parse(savedBookmarks);
    }
    if (savedLastRead) {
      this.lastRead = JSON.parse(savedLastRead);
    }
  }

  saveState() {
    localStorage.setItem('quran_bookmarks', JSON.stringify(this.bookmarks));
    if (this.lastRead) {
      localStorage.setItem('quran_last_read', JSON.stringify(this.lastRead));
    }
  }

  toggleBookmark(surahNum, surahName, surahNameAr, ayahNum, textAr, textEn) {
    const index = this.bookmarks.findIndex(b => b.surahNum === surahNum && b.ayahNum === ayahNum);
    
    if (index > -1) {
      // Remove
      this.bookmarks.splice(index, 1);
      this.saveState();
      return false; // Not bookmarked anymore
    } else {
      // Add
      this.bookmarks.push({
        surahNum,
        surahName,
        surahNameAr,
        ayahNum,
        textAr,
        textEn,
        timestamp: Date.now()
      });
      this.saveState();
      return true; // Bookmarked now
    }
  }

  isBookmarked(surahNum, ayahNum) {
    return this.bookmarks.some(b => b.surahNum === surahNum && b.ayahNum === ayahNum);
  }

  setLastRead(surahNum, surahName, surahNameAr, ayahNum) {
    this.lastRead = {
      surahNum,
      surahName,
      surahNameAr,
      ayahNum,
      timestamp: Date.now()
    };
    this.saveState();
    this.updateLastReadUI();
  }

  updateLastReadUI() {
    const banner = document.getElementById('last-read-banner');
    if (!banner) return;

    if (this.lastRead) {
      banner.style.display = 'flex';
      banner.innerHTML = `
        <div class="bookmark-info">
          <div class="bookmark-title" style="color: var(--color-primary);">مواصلة القراءة (آخر موضع)</div>
          <div style="font-size: 13px; color: var(--text-secondary);">سورة ${this.lastRead.surahNameAr} - الآية ${this.lastRead.ayahNum}</div>
        </div>
        <button class="btn-tasbih btn-tasbih-accent" style="padding: 6px 14px; font-size: 12px;" onclick="window.quranManager.loadSurah(${this.lastRead.surahNum}, ${this.lastRead.ayahNum})">انتقال</button>
      `;
    } else {
      banner.style.display = 'none';
    }
  }

  renderBookmarksPage() {
    const container = document.getElementById('bookmarks-page-container');
    if (!container) return;

    this.updateLastReadUI();

    if (this.bookmarks.length === 0) {
      container.innerHTML = `
        <div id="last-read-banner" class="bookmark-card" style="margin-bottom: 20px; display: none;"></div>
        <div style="text-align: center; padding: 40px 20px; background-color: var(--bg-secondary); border-radius: var(--card-border-radius); border: 1px solid var(--border-color); box-shadow: var(--shadow-sm);">
          <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom: 12px;"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>
          <h3>قائمة المفضلة فارغة</h3>
          <p style="color: var(--text-muted); font-size: 14px; margin-top: 8px;">يمكنك إضافة الآيات إلى المفضلة بالضغط على أيقونة الإشارة المرجعية أثناء القراءة.</p>
        </div>
      `;
      this.updateLastReadUI(); // Make sure it tries to render last-read banner inside container if banner element was replaced
      return;
    }

    let bookmarksHtml = '';
    // Sort by newest added
    const sorted = [...this.bookmarks].sort((a, b) => b.timestamp - a.timestamp);

    sorted.forEach((item) => {
      bookmarksHtml += `
        <div class="bookmark-card" onclick="window.quranManager.loadSurah(${item.surahNum}, ${item.ayahNum})">
          <div class="bookmark-info">
            <div class="bookmark-title">سورة ${item.surahNameAr} (${item.surahName}) - الآية ${item.ayahNum}</div>
            <div class="bookmark-desc">${item.textAr}</div>
          </div>
          <button class="btn-ayah-action" style="color: #ef4444;" onclick="event.stopPropagation(); window.bookmarksManager.removeBookmark(${item.surahNum}, ${item.ayahNum})">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>
          </button>
        </div>
      `;
    });

    container.innerHTML = `
      <div id="last-read-banner" class="bookmark-card" style="margin-bottom: 20px; display: none;"></div>
      <div class="bookmark-list">
        ${bookmarksHtml}
      </div>
    `;

    this.updateLastReadUI();
  }

  removeBookmark(surahNum, ayahNum) {
    const index = this.bookmarks.findIndex(b => b.surahNum === surahNum && b.ayahNum === ayahNum);
    if (index > -1) {
      this.bookmarks.splice(index, 1);
      this.saveState();
      
      // If we are currently on the Bookmarks page, re-render it
      if (document.getElementById('nav-bookmarks').classList.contains('active')) {
        this.renderBookmarksPage();
      }
      
      // If we are reading that surah, we can update the bookmarks icon active state
      const btn = document.getElementById(`btn-bookmark-${surahNum}-${ayahNum}`);
      if (btn) {
        btn.classList.remove('active');
        btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`;
      }
    }
  }
}

// Export singleton instance
window.bookmarksManager = new BookmarksManager();
