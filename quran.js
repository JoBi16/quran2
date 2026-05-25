class QuranManager {
  constructor() {
    this.surahs = [];
    this.currentSurah = null;
    this.activeAyahNum = null;
    this.fontSize = 28; // Default Arabic font size in px
    this.reciter = localStorage.getItem('quran_reciter') || 'ar.alafasy';
    this.showEnglish = true;
    this.showTafsir = false;
    
    // Audio Player State
    this.audio = new Audio();
    this.isPlaying = false;
    this.currentPlayingIndex = -1; // Index in the active surah's ayahs
    
    this.initAudioListeners();
  }

  // Fetch Surah list (cached in localStorage)
  async getSurahs() {
    try {
      const cached = localStorage.getItem('quran_surah_list');
      if (cached) {
        this.surahs = JSON.parse(cached);
        this.renderSurahList();
        return;
      }

      const res = await fetch('https://api.alquran.cloud/v1/surah');
      const data = await res.json();

      if (data.code === 200 && data.data) {
        this.surahs = data.data;
        localStorage.setItem('quran_surah_list', JSON.stringify(this.surahs));
        this.renderSurahList();
      }
    } catch (e) {
      console.error('Error fetching Surahs:', e);
      document.getElementById('surah-list-container').innerHTML = `
        <div style="text-align: center; padding: 40px; color: var(--text-muted);">
          <p>تعذر الاتصال بالخادم. تأكد من اتصالك بالإنترنت وأعد المحاولة.</p>
          <button class="btn-tasbih btn-tasbih-accent" style="margin-top: 12px;" onclick="window.quranManager.getSurahs()">إعادة المحاولة</button>
        </div>
      `;
    }
  }

  renderSurahList(filterText = '') {
    const container = document.getElementById('surah-list-container');
    if (!container) return;

    const filtered = this.surahs.filter(s => {
      const search = filterText.toLowerCase().trim();
      return s.name.includes(search) || 
             s.englishName.toLowerCase().includes(search) || 
             s.englishNameTranslation.toLowerCase().includes(search) ||
             s.number.toString() === search;
    });

    if (filtered.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 40px; color: var(--text-muted);">
          لا توجد نتائج تطابق "${filterText}"
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(s => {
      const typeAr = s.revelationType === 'Meccan' ? 'مكية' : 'مدنية';
      return `
        <div class="surah-card" onclick="window.quranManager.loadSurah(${s.number})">
          <div class="surah-info-left">
            <div class="surah-number-badge">${s.number}</div>
            <div class="surah-details">
              <span class="surah-name-en">${s.englishName}</span>
              <div class="surah-sub-details">
                <span>${s.englishNameTranslation}</span>
                <span>•</span>
                <span>${s.numberOfAyahs} آية</span>
                <span>•</span>
                <span class="badge-type">${typeAr}</span>
              </div>
            </div>
          </div>
          <span class="surah-name-ar">${s.name}</span>
        </div>
      `;
    }).join('');
  }

  // Load complete Surah (Arabic, English Sahih, Tafsir Jalalayn)
  async loadSurah(surahNumber, scrollToAyah = null) {
    // Show loading spinner
    window.appManager.switchTab('reader');
    const container = document.getElementById('reader-page-container');
    container.innerHTML = `
      <div style="text-align: center; padding: 60px; color: var(--color-primary);">
        <div style="font-size: 16px; font-weight: bold; margin-bottom: 8px;">جاري تحميل السورة...</div>
        <p style="color: var(--text-muted); font-size: 13px;">يرجى الانتظار قليلاً</p>
      </div>
    `;

    try {
      // Fetch three editions in parallel (Uthmani, English Sahih International, Arabic Tafsir Jalalayn)
      const res = await fetch(`https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,en.sahih,ar.jalalayn`);
      const data = await res.json();

      if (data.code === 200 && data.data) {
        const editions = data.data;
        const arEdition = editions[0];
        const enEdition = editions[1];
        const tafsirEdition = editions[2];

        // Format into structured array
        const ayahs = arEdition.ayahs.map((ayah, idx) => {
          return {
            numberInSurah: ayah.numberInSurah,
            number: ayah.number, // Global number (used for audio)
            textAr: ayah.text,
            textEn: enEdition.ayahs[idx].text,
            tafsir: tafsirEdition.ayahs[idx].text
          };
        });

        this.currentSurah = {
          number: arEdition.number,
          name: arEdition.name,
          englishName: arEdition.englishName,
          englishNameTranslation: arEdition.englishNameTranslation,
          revelationType: arEdition.revelationType,
          numberOfAyahs: arEdition.numberOfAyahs,
          ayahs: ayahs
        };

        // Render Reader
        this.renderReader();

        // Scroll to specific ayah if requested
        if (scrollToAyah) {
          setTimeout(() => {
            const el = document.getElementById(`ayah-${this.currentSurah.number}-${scrollToAyah}`);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              el.classList.add('playing');
              setTimeout(() => el.classList.remove('playing'), 3000);
            }
          }, 300);
        }

        // Set last read
        window.bookmarksManager.setLastRead(
          this.currentSurah.number,
          this.currentSurah.englishName,
          this.currentSurah.name,
          scrollToAyah || 1
        );
      }
    } catch (e) {
      console.error('Error loading Surah:', e);
      container.innerHTML = `
        <div style="text-align: center; padding: 40px; color: var(--text-muted);">
          <p>حدث خطأ أثناء تحميل السورة.</p>
          <button class="btn-tasbih btn-tasbih-accent" style="margin-top: 12px;" onclick="window.quranManager.loadSurah(${surahNumber})">إعادة المحاولة</button>
        </div>
      `;
    }
  }

  renderReader() {
    const container = document.getElementById('reader-page-container');
    if (!container || !this.currentSurah) return;

    // Determine type in Arabic
    const typeAr = this.currentSurah.revelationType === 'Meccan' ? 'مكية' : 'مدنية';

    // Check if we show Bismillah (exclude Al-Fatihah and At-Tawbah)
    const showBismillah = this.currentSurah.number !== 1 && this.currentSurah.number !== 9;
    const bismillahImg = showBismillah 
      ? `<img src="https://images.alquran.cloud/bismillah.png" class="bismillah-img" alt="بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ">` 
      : '';

    // Generate ayahs markup
    const ayahsHtml = this.currentSurah.ayahs.map((ayah) => {
      let isBookmarked = window.bookmarksManager.isBookmarked(this.currentSurah.number, ayah.numberInSurah);
      
      // Clean Bismillah out of first ayah if needed (since it is already drawn separately)
      let cleanTextAr = ayah.textAr;
      if (this.currentSurah.number !== 1 && ayah.numberInSurah === 1 && cleanTextAr.startsWith('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ')) {
        cleanTextAr = cleanTextAr.replace('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', '').trim();
      }

      return `
        <div class="ayah-card ${this.showTafsir ? 'show-tafsir' : ''}" id="ayah-${this.currentSurah.number}-${ayah.numberInSurah}">
          <div class="ayah-action-bar">
            <span class="ayah-number">${ayah.numberInSurah}</span>
            <button class="btn-ayah-action" onclick="window.quranManager.playAyahAudio(${ayah.number - 1})" title="استماع">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            </button>
            <button id="btn-bookmark-${this.currentSurah.number}-${ayah.numberInSurah}" class="btn-ayah-action ${isBookmarked ? 'active' : ''}" onclick="window.quranManager.toggleBookmark(${ayah.numberInSurah})" title="المفضلة">
              ${isBookmarked 
                ? `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`
                : `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`
              }
            </button>
            <button class="btn-ayah-action" onclick="window.quranManager.toggleTafsirCard(${ayah.numberInSurah})" title="التفسير">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
            </button>
          </div>
          <div class="ayah-text-ar">${cleanTextAr}</div>
          ${this.showEnglish ? `<div class="ayah-text-en">${ayah.textEn}</div>` : ''}
          <div class="ayah-tafsir"><strong>تفسير الجلالين:</strong><br>${ayah.tafsir}</div>
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <div class="reader-container" style="--quran-font-size: ${this.fontSize}px;">
        <div class="reader-header">
          <button class="btn-text" style="position: absolute; right: 0; top: 0;" onclick="window.appManager.switchTab('home')">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 19 12 12 5"/></svg>
            <span>السور</span>
          </button>
          <div class="reader-surah-title">${this.currentSurah.name}</div>
          <div class="reader-surah-meta">
            <span>نزولها: ${typeAr}</span>
            <span>•</span>
            <span>عدد الآيات: ${this.currentSurah.numberOfAyahs}</span>
          </div>
          ${bismillahImg}
        </div>

        <div class="reader-options">
          <div class="options-group">
            <button id="btn-toggle-en" class="btn-text ${this.showEnglish ? 'active' : ''}" onclick="window.quranManager.toggleEnglish()">
              <span>الترجمة</span>
            </button>
            <button id="btn-toggle-tafsir-all" class="btn-text ${this.showTafsir ? 'active' : ''}" onclick="window.quranManager.toggleAllTafsir()">
              <span>التفسير الكامل</span>
            </button>
          </div>
          
          <div class="options-group">
            <button class="btn-icon" onclick="window.quranManager.zoomFont(-2)" title="تصغير الخط" style="width: 32px; height: 32px;">-</button>
            <span style="font-size: 13px; font-weight: bold; width: 40px; text-align: center;">الخط</span>
            <button class="btn-icon" onclick="window.quranManager.zoomFont(2)" title="تكبير الخط" style="width: 32px; height: 32px;">+</button>
          </div>
        </div>

        <div class="ayah-list">
          ${ayahsHtml}
        </div>
      </div>
    `;
  }

  // Font sizing
  zoomFont(amount) {
    this.fontSize = Math.max(20, Math.min(48, this.fontSize + amount));
    const container = document.querySelector('.reader-container');
    if (container) {
      container.style.setProperty('--quran-font-size', `${this.fontSize}px`);
    }
  }

  // Options toggling
  toggleEnglish() {
    this.showEnglish = !this.showEnglish;
    this.renderReader();
  }

  toggleAllTafsir() {
    this.showTafsir = !this.showTafsir;
    this.renderReader();
  }

  toggleTafsirCard(ayahNum) {
    const card = document.getElementById(`ayah-${this.currentSurah.number}-${ayahNum}`);
    if (card) {
      card.classList.toggle('show-tafsir');
    }
  }

  toggleBookmark(ayahNum) {
    if (!this.currentSurah) return;
    const ayah = this.currentSurah.ayahs[ayahNum - 1];
    
    const isAdded = window.bookmarksManager.toggleBookmark(
      this.currentSurah.number,
      this.currentSurah.englishName,
      this.currentSurah.name,
      ayahNum,
      ayah.textAr,
      ayah.textEn
    );

    const btn = document.getElementById(`btn-bookmark-${this.currentSurah.number}-${ayahNum}`);
    if (btn) {
      if (isAdded) {
        btn.classList.add('active');
        btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`;
      } else {
        btn.classList.remove('active');
        btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`;
      }
    }
  }

  // AUDIO PLAYBACK MANAGEMENT
  initAudioListeners() {
    this.audio.addEventListener('play', () => {
      this.isPlaying = true;
      this.updatePlayerBarUI();
    });

    this.audio.addEventListener('pause', () => {
      this.isPlaying = false;
      this.updatePlayerBarUI();
    });

    this.audio.addEventListener('timeupdate', () => {
      this.updateProgressUI();
    });

    this.audio.addEventListener('ended', () => {
      this.playNextAyah();
    });

    this.audio.addEventListener('error', (e) => {
      console.error('Audio load error:', e);
      this.isPlaying = false;
      this.updatePlayerBarUI();
      // Show failure message in progress bar
      const pFill = document.getElementById('player-progress-fill');
      if (pFill) pFill.style.backgroundColor = '#ef4444';
    });
  }

  changeReciter(reciterId) {
    this.reciter = reciterId;
    localStorage.setItem('quran_reciter', reciterId);
    
    // If playing, reload current audio stream with new reciter immediately
    if (this.currentPlayingIndex > -1 && this.currentSurah) {
      const currentAyah = this.currentSurah.ayahs[this.currentPlayingIndex];
      this.playAyahAudio(currentAyah.number - 1); // global index is number - 1
    }
  }

  // Plays a verse by global index (0-indexed from 1 to 6236)
  playAyahAudio(globalIndex) {
    // Show player bar
    const playerBar = document.getElementById('audio-player');
    if (playerBar) playerBar.style.display = 'flex';

    // Find surah and local index of this global index
    // Wait, if it's in the current loaded surah:
    if (this.currentSurah) {
      const idx = this.currentSurah.ayahs.findIndex(a => a.number === (globalIndex + 1));
      if (idx > -1) {
        this.currentPlayingIndex = idx;
        
        // Remove highlight on all ayahs, add to playing
        document.querySelectorAll('.ayah-card').forEach(card => card.classList.remove('playing'));
        const playingCard = document.getElementById(`ayah-${this.currentSurah.number}-${idx + 1}`);
        if (playingCard) {
          playingCard.classList.add('playing');
          // Scroll playing card into center view
          playingCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }
    }

    // Set audio source (standard global ayah numbering from 1 to 6236)
    const ayahId = globalIndex + 1;
    this.audio.src = `https://cdn.alquran.cloud/media/audio/ayah/${this.reciter}/${ayahId}`;
    this.audio.load();
    this.audio.play()
      .then(() => {
        // Set last read to this playing verse
        if (this.currentSurah && this.currentPlayingIndex > -1) {
          window.bookmarksManager.setLastRead(
            this.currentSurah.number,
            this.currentSurah.englishName,
            this.currentSurah.name,
            this.currentPlayingIndex + 1
          );
        }
      })
      .catch(e => {
        console.warn('Playback failed:', e);
      });
      
    this.updatePlayerBarUI();
  }

  playNextAyah() {
    if (!this.currentSurah || this.currentPlayingIndex === -1) return;

    if (this.currentPlayingIndex < (this.currentSurah.ayahs.length - 1)) {
      // Play next in same Surah
      const nextIndex = this.currentPlayingIndex + 1;
      const nextGlobalNum = this.currentSurah.ayahs[nextIndex].number;
      this.playAyahAudio(nextGlobalNum - 1);
    } else {
      // Surah finished: load next Surah
      const nextSurahNum = this.currentSurah.number + 1;
      if (nextSurahNum <= 114) {
        this.loadSurah(nextSurahNum).then(() => {
          // Play first ayah of next surah
          const firstGlobalNum = this.currentSurah.ayahs[0].number;
          this.playAyahAudio(firstGlobalNum - 1);
        });
      } else {
        // Entire Quran finished
        this.stopAudio();
      }
    }
  }

  playPrevAyah() {
    if (!this.currentSurah || this.currentPlayingIndex === -1) return;

    if (this.currentPlayingIndex > 0) {
      const prevIndex = this.currentPlayingIndex - 1;
      const prevGlobalNum = this.currentSurah.ayahs[prevIndex].number;
      this.playAyahAudio(prevGlobalNum - 1);
    }
  }

  togglePlayPause() {
    if (!this.audio.src) return;

    if (this.isPlaying) {
      this.audio.pause();
    } else {
      this.audio.play().catch(e => console.warn('Play interrupted:', e));
    }
  }

  stopAudio() {
    this.audio.pause();
    this.audio.src = '';
    this.isPlaying = false;
    this.currentPlayingIndex = -1;
    document.querySelectorAll('.ayah-card').forEach(card => card.classList.remove('playing'));
    
    const playerBar = document.getElementById('audio-player');
    if (playerBar) playerBar.style.display = 'none';
  }

  updatePlayerBarUI() {
    const playBtn = document.getElementById('player-play-btn');
    const playerSurah = document.getElementById('player-surah-title');
    const playerAyah = document.getElementById('player-ayah-desc');
    const reciterSelect = document.getElementById('player-reciter-select');

    if (playBtn) {
      playBtn.innerHTML = this.isPlaying
        ? `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="none"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`
        : `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="5 3 19 12 5 21 5 3"/></svg>`;
    }

    if (this.currentSurah && this.currentPlayingIndex > -1) {
      const ayah = this.currentSurah.ayahs[this.currentPlayingIndex];
      if (playerSurah) playerSurah.innerText = `سورة ${this.currentSurah.name}`;
      if (playerAyah) playerAyah.innerText = `الآية ${ayah.numberInSurah}: ${ayah.textAr.substring(0, 45)}...`;
    }

    if (reciterSelect) {
      reciterSelect.value = this.reciter;
    }
  }

  updateProgressUI() {
    const duration = this.audio.duration || 0;
    const currentTime = this.audio.currentTime || 0;

    const fill = document.getElementById('player-progress-fill');
    const currentLabel = document.getElementById('player-time-current');
    const durationLabel = document.getElementById('player-time-duration');

    if (fill) {
      const pct = duration > 0 ? (currentTime / duration) * 100 : 0;
      fill.style.width = `${pct}%`;
    }

    if (currentLabel) currentLabel.innerText = this.formatTime(currentTime);
    if (durationLabel) durationLabel.innerText = this.formatTime(duration);
  }

  formatTime(secs) {
    if (isNaN(secs)) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  seek(e) {
    const bar = document.getElementById('player-progress-bg');
    if (!bar || !this.audio.duration) return;

    const rect = bar.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const pct = clickX / rect.width;
    this.audio.currentTime = pct * this.audio.duration;
  }
}

// Export singleton instance
window.quranManager = new QuranManager();
