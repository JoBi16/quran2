class PrayerManager {
  constructor() {
    this.coords = null; // { latitude, longitude }
    this.city = '';
    this.country = '';
    this.timings = null;
    this.qiblaAngle = null;
    this.notificationsEnabled = false;
    this.lastNotified = { date: '', prayer: '' }; // Prevent double alerts
    
    this.initLocalStorage();
    this.startNotificationTimer();
  }

  initLocalStorage() {
    const savedCoords = localStorage.getItem('quran_coords');
    const savedCity = localStorage.getItem('quran_city');
    const savedCountry = localStorage.getItem('quran_country');
    const savedTimings = localStorage.getItem('quran_timings');
    const savedQibla = localStorage.getItem('quran_qibla');
    const savedNotif = localStorage.getItem('quran_notif_enabled');
    const savedLastNotified = localStorage.getItem('quran_last_notified');

    if (savedCoords) this.coords = JSON.parse(savedCoords);
    if (savedCity) this.city = savedCity;
    if (savedCountry) this.country = savedCountry;
    if (savedTimings) this.timings = JSON.parse(savedTimings);
    if (savedQibla) this.qiblaAngle = parseFloat(savedQibla);
    if (savedNotif) this.notificationsEnabled = savedNotif === 'true';
    if (savedLastNotified) this.lastNotified = JSON.parse(savedLastNotified);
  }

  saveState() {
    if (this.coords) localStorage.setItem('quran_coords', JSON.stringify(this.coords));
    if (this.city) localStorage.setItem('quran_city', this.city);
    if (this.country) localStorage.setItem('quran_country', this.country);
    if (this.timings) localStorage.setItem('quran_timings', JSON.stringify(this.timings));
    if (this.qiblaAngle !== null) localStorage.setItem('quran_qibla', this.qiblaAngle);
    localStorage.setItem('quran_notif_enabled', this.notificationsEnabled);
    localStorage.setItem('quran_last_notified', JSON.stringify(this.lastNotified));
  }

  async getPrayerTimes() {
    try {
      const today = Math.floor(Date.now() / 1000);
      let url = '';

      if (this.coords) {
        url = `https://api.aladhan.com/v1/timings/${today}?latitude=${this.coords.latitude}&longitude=${this.coords.longitude}&method=5`;
      } else if (this.city && this.country) {
        url = `https://api.aladhan.com/v1/timingsByCity/${today}?city=${encodeURIComponent(this.city)}&country=${encodeURIComponent(this.country)}&method=5`;
      } else {
        // Default to Alger if nothing is set
        url = `https://api.aladhan.com/v1/timingsByCity/${today}?city=Alger&country=Algeria&method=5`;
        this.city = 'Alger';
        this.country = 'Algeria';
      }

      const res = await fetch(url);
      const data = await res.json();

      if (data.code === 200 && data.data) {
        this.timings = data.data.timings;
        
        // If coords weren't present, check if response returned meta coords
        if (!this.coords && data.data.meta) {
          this.coords = {
            latitude: parseFloat(data.data.meta.latitude),
            longitude: parseFloat(data.data.meta.longitude)
          };
        }

        // Calculate Qibla if we have coords
        if (this.coords) {
          this.qiblaAngle = this.calculateQibla(this.coords.latitude, this.coords.longitude);
        }

        this.saveState();
        this.updateUI();
        return true;
      }
      return false;
    } catch (e) {
      console.error('Error fetching prayer times:', e);
      return false;
    }
  }

  calculateQibla(latitude, longitude) {
    const latRad = latitude * Math.PI / 180;
    const lngRad = longitude * Math.PI / 180;
    const kaabaLatRad = 21.422487 * Math.PI / 180;
    const kaabaLngRad = 39.826206 * Math.PI / 180;

    const dLng = kaabaLngRad - lngRad;
    const y = Math.sin(dLng);
    const x = Math.cos(latRad) * Math.tan(kaabaLatRad) - Math.sin(latRad) * Math.cos(dLng);

    let qiblaRad = Math.atan2(y, x);
    let qiblaDeg = qiblaRad * 180 / Math.PI;

    return (qiblaDeg + 360) % 360;
  }

  // Get location via Geolocation API
  detectLocation() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject('التحقق من الموقع غير مدعوم في متصفحك');
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          this.coords = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          };
          this.city = 'الموقع التلقائي';
          this.country = '';
          
          await this.getPrayerTimes();
          resolve(true);
        },
        (error) => {
          console.warn('Geolocation failed:', error);
          reject('تم رفض الإذن لتحديد الموقع أو حدث خطأ. يمكنك إدخال مدينتك يدوياً.');
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  }

  // Toggle browser notifications
  async toggleNotifications() {
    if (this.notificationsEnabled) {
      this.notificationsEnabled = false;
      this.saveState();
      this.updateUI();
      return false;
    }

    if (!('Notification' in window)) {
      alert('متصفحك لا يدعم الإشعارات.');
      return false;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      this.notificationsEnabled = true;
      this.saveState();
      this.updateUI();
      
      // Send a test notification
      new Notification('القرآن الكريم', {
        body: 'تم تفعيل تنبيهات مواقيت الصلاة بنجاح!',
        icon: 'images/favicon.png'
      });
      return true;
    } else {
      alert('يجب السماح بالإشعارات من إعدادات المتصفح لتفعيل التنبيهات.');
      return false;
    }
  }

  // Timer checking every 30 seconds for prayer time match
  startNotificationTimer() {
    setInterval(() => {
      if (!this.notificationsEnabled || !this.timings) return;

      const now = new Date();
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      const currentTimeString = `${hours}:${minutes}`;
      const currentDateString = now.toDateString();

      const prayerNamesAr = {
        Fajr: 'الفجر',
        Dhuhr: 'الظهر',
        Asr: 'العصر',
        Maghrib: 'المغرب',
        Isha: 'العشاء'
      };

      for (const [key, value] of Object.entries(this.timings)) {
        if (!prayerNamesAr[key]) continue; // Skip sunrise/sunset/imsak/etc

        // API timing string is usually "05:14 (EEST)" or just "05:14"
        const cleanPrayerTime = value.split(' ')[0];

        if (currentTimeString === cleanPrayerTime) {
          // Check if we already notified for this today
          if (this.lastNotified.date === currentDateString && this.lastNotified.prayer === key) {
            continue;
          }

          // Trigger notification
          this.triggerPrayerNotification(prayerNamesAr[key], cleanPrayerTime);
          this.lastNotified = { date: currentDateString, prayer: key };
          this.saveState();
          break;
        }
      }
    }, 30000); // Check every 30 seconds
  }

  triggerPrayerNotification(prayerNameAr, time) {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('نداء الصلاة 🕋', {
        body: `حان الآن موعد أذان صلاة ${prayerNameAr} (${time}) بتوقيتك المحلي.`,
        icon: 'images/favicon.png',
        silent: false
      });
      
      // Play a short chime
      try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, audioCtx.currentTime); // A4
        osc.frequency.setValueAtTime(554, audioCtx.currentTime + 0.3); // C#5
        osc.frequency.setValueAtTime(659, audioCtx.currentTime + 0.6); // E5
        
        gain.gain.setValueAtTime(0.5, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 1.2);
        
        osc.start();
        osc.stop(audioCtx.currentTime + 1.2);
      } catch (e) {
        console.warn('Could not play chime', e);
      }
    }
  }

  updateUI() {
    const listContainer = document.getElementById('prayer-times-list');
    const locationText = document.getElementById('prayer-location-text');
    const toggleNotifBtn = document.getElementById('btn-toggle-notif');
    const qiblaValue = document.getElementById('qibla-angle-value');
    
    // Update location text
    if (locationText) {
      if (this.city) {
        locationText.innerText = `${this.city} ${this.country ? ', ' + this.country : ''}`;
      } else {
        locationText.innerText = 'الجزائر، الجزائر (افتراضي)';
      }
    }

    // Update notifications toggle button
    if (toggleNotifBtn) {
      if (this.notificationsEnabled) {
        toggleNotifBtn.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
          <span>تنبيهات الأذان مفعلة</span>
        `;
        toggleNotifBtn.classList.add('btn-tasbih-accent');
      } else {
        toggleNotifBtn.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 8 2 2-2 2"/><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/><path d="m2 2 22 22"/></svg>
          <span>تفعيل تنبيهات الأذان</span>
        `;
        toggleNotifBtn.classList.remove('btn-tasbih-accent');
      }
    }

    if (this.timings) {
      const prayerNamesAr = {
        Fajr: 'الفجر',
        Dhuhr: 'الظهر',
        Asr: 'العصر',
        Maghrib: 'المغرب',
        Isha: 'العشاء'
      };

      // Determine active prayer
      const now = new Date();
      const currentMin = now.getHours() * 60 + now.getMinutes();
      let activePrayerKey = 'Isha'; // Default fallback
      let minDiff = Infinity;
      let activeIndex = -1;

      const entries = Object.entries(this.timings).filter(([key]) => prayerNamesAr[key]);
      
      // Sort entries chronologically to find current
      const sortedEntries = entries.map(([key, val]) => {
        const parts = val.split(' ')[0].split(':');
        const min = parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
        return { key, time: val.split(' ')[0], min };
      }).sort((a, b) => a.min - b.min);

      // Find the active (the one that already started but next hasn't)
      for (let i = 0; i < sortedEntries.length; i++) {
        const current = sortedEntries[i];
        const next = sortedEntries[i + 1] || { min: sortedEntries[0].min + 24 * 60 }; // wrapping to next day
        
        // If current minutes lies between this prayer and the next
        if (currentMin >= current.min && currentMin < next.min) {
          activePrayerKey = current.key;
          activeIndex = i;
          break;
        }
      }

      // If we are before the first prayer (Fajr) of the day, active is Isha of yesterday
      if (activeIndex === -1 && currentMin < sortedEntries[0].min) {
        activePrayerKey = 'Isha';
      }

      // Update prayer times rows
      if (listContainer) {
        listContainer.innerHTML = sortedEntries.map((item) => {
          const isActive = item.key === activePrayerKey;
          return `
            <div class="prayer-time-row ${isActive ? 'active' : ''}">
              <div class="prayer-name">
                <span class="prayer-bullet" style="width: 8px; height: 8px; border-radius: 50%; background-color: ${isActive ? 'var(--color-primary)' : 'var(--text-muted)'}; display: inline-block;"></span>
                <span>صلاة ${prayerNamesAr[item.key]}</span>
              </div>
              <span class="prayer-time">${item.time}</span>
            </div>
          `;
        }).join('');
      }

      // Update next prayer banner
      const bannerName = document.getElementById('next-prayer-name');
      const bannerTime = document.getElementById('next-prayer-time');
      
      if (bannerName && bannerTime) {
        // Find next prayer
        let nextIndex = (activeIndex + 1) % sortedEntries.length;
        if (activeIndex === -1 && currentMin < sortedEntries[0].min) {
          nextIndex = 0; // Next is Fajr
        }
        
        const nextPrayer = sortedEntries[nextIndex];
        bannerName.innerText = `صلاة ${prayerNamesAr[nextPrayer.key]}`;
        bannerTime.innerText = nextPrayer.time;
      }
    }

    // Update Qibla Compass angle text
    if (qiblaValue) {
      if (this.qiblaAngle !== null) {
        qiblaValue.innerText = `اتجاه الكعبة: ${Math.round(this.qiblaAngle)}° من الشمال`;
        
        // Rotate compass pointer statically in desktop (North is up, pointer rotates by qiblaAngle)
        const compassPointer = document.getElementById('qibla-pointer');
        if (compassPointer) {
          compassPointer.style.transform = `rotate(${this.qiblaAngle}deg)`;
        }
      } else {
        qiblaValue.innerText = 'يرجى تحديد الموقع لحساب القبلة';
      }
    }
  }

  // Setup mobile sensor compass listeners
  setupCompassSensors() {
    const compassRose = document.getElementById('compass-rose');
    const compassPointer = document.getElementById('qibla-pointer');
    
    if (!compassRose || this.qiblaAngle === null) return;

    const handleOrientation = (event) => {
      let heading = null;

      // iOS devices
      if (event.webkitCompassHeading !== undefined) {
        heading = event.webkitCompassHeading;
      } 
      // Android / standard devices
      else if (event.alpha !== null) {
        // standard alpha is 0 when pointing North, increments counter-clockwise.
        // We want clockwise heading
        heading = 360 - event.alpha; 
      }

      if (heading !== null) {
        // Rotate rose in opposite direction of phone rotation so North always faces real North
        compassRose.style.transform = `rotate(${-heading}deg)`;
        // Rotate pointer relative to rose
        compassPointer.style.transform = `rotate(${this.qiblaAngle - heading}deg)`;
      }
    };

    // Request permissions for iOS 13+ devices
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const compassCard = document.querySelector('.qibla-card');
      const sensorBtnId = 'btn-sensor-permit';
      
      // Add a permission button if not already there
      if (compassCard && !document.getElementById(sensorBtnId)) {
        const permitBtn = document.createElement('button');
        permitBtn.id = sensorBtnId;
        permitBtn.className = 'btn-tasbih';
        permitBtn.style.marginTop = '12px';
        permitBtn.innerText = 'تشغيل حساس البوصلة للهاتف';
        permitBtn.addEventListener('click', async () => {
          try {
            const response = await DeviceOrientationEvent.requestPermission();
            if (response === 'granted') {
              window.addEventListener('deviceorientation', handleOrientation, true);
              permitBtn.remove();
            } else {
              alert('تم رفض الوصول للحساسات.');
            }
          } catch (e) {
            console.error('Compass sensor permission error:', e);
          }
        });
        compassCard.appendChild(permitBtn);
      }
    } else {
      // Direct listener for other devices
      window.addEventListener('deviceorientation', handleOrientation, true);
    }
  }

  renderPrayerPage() {
    const container = document.getElementById('prayer-page-container');
    if (!container) return;

    container.innerHTML = `
      <div class="prayer-dashboard">
        <div class="prayer-card-large">
          <div class="next-prayer-banner">
            <div class="next-prayer-label">الصلاة القادمة</div>
            <div id="next-prayer-name" class="next-prayer-name">...</div>
            <div id="next-prayer-time" class="next-prayer-time">...</div>
          </div>
          
          <div class="prayer-location-info">
            <div>
              <div style="font-weight: bold; font-size: 16px;">موقعك الحالي:</div>
              <div id="prayer-location-text" style="color: var(--text-secondary); font-size: 14px; margin-top: 4px;">جاري التحديد...</div>
            </div>
            <button id="btn-detect-gps" class="btn-icon" title="تحديد الموقع التلقائي">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/><line x1='12' y1='1' x2='12' y2='3'/><line x1='12' y1='21' x2='12' y2='23'/><line x1='1' y1='12' x2='3' y2='12'/><line x1='21' y1='12' x2='23' y2='12'/></svg>
            </button>
          </div>

          <div style="display: flex; gap: 8px; margin-bottom: 8px;">
            <input type="text" id="input-city" placeholder="المدينة يدوياً (مثال: Alger)" class="search-input" style="padding: 8px 12px; font-size: 13px;" />
            <input type="text" id="input-country" placeholder="الدولة (مثال: Algeria)" class="search-input" style="padding: 8px 12px; font-size: 13px;" />
            <button id="btn-search-city" class="btn-tasbih btn-tasbih-accent" style="padding: 8px 16px; font-size: 13px;">تطبيق</button>
          </div>

          <div id="prayer-times-list" class="prayer-list-dashboard">
            <div style="text-align: center; padding: 20px; color: var(--text-muted);">جاري تحميل مواقيت الصلاة...</div>
          </div>

          <button id="btn-toggle-notif" class="btn-tasbih" style="width: 100%; justify-content: center; margin-top: 12px;">
            <!-- Updated dynamically -->
          </button>
        </div>

        <div class="qibla-card">
          <h2>اتجاه القبلة</h2>
          <p style="color: var(--text-secondary); font-size: 14px;">ضع الهاتف في وضع مستوٍ واتجه نحو الكعبة</p>
          
          <div class="compass-wrapper">
            <div class="compass-kaaba" title="مكة المكرمة">كعبة</div>
            <div class="compass-rose" id="compass-rose">
              <span class="rose-east">ش</span>
              <span class="rose-west">غ</span>
            </div>
            <div class="qibla-pointer" id="qibla-pointer"></div>
          </div>
          
          <div id="qibla-angle-value" class="qibla-angle-value">...</div>
        </div>
      </div>
    `;

    // Hook listeners
    const detectGpsBtn = document.getElementById('btn-detect-gps');
    const searchCityBtn = document.getElementById('btn-search-city');
    const toggleNotifBtn = document.getElementById('btn-toggle-notif');

    if (detectGpsBtn) {
      detectGpsBtn.addEventListener('click', async () => {
        const originalText = document.getElementById('prayer-location-text').innerText;
        document.getElementById('prayer-location-text').innerText = 'جاري تحديد موقعك GPS...';
        try {
          await this.detectLocation();
          this.setupCompassSensors();
        } catch (err) {
          alert(err);
          document.getElementById('prayer-location-text').innerText = originalText;
        }
      });
    }

    if (searchCityBtn) {
      searchCityBtn.addEventListener('click', async () => {
        const cityVal = document.getElementById('input-city').value.trim();
        const countryVal = document.getElementById('input-country').value.trim();
        if (cityVal && countryVal) {
          this.city = cityVal;
          this.country = countryVal;
          this.coords = null; // Clear GPS coords to force city search
          this.qiblaAngle = null; // Clear qibla
          const success = await this.getPrayerTimes();
          if (success) {
            this.setupCompassSensors();
          } else {
            alert('تعذر العثور على أوقات الصلاة لهذه المدينة. تأكد من تهجئة الاسم باللغة الإنجليزية.');
          }
        } else {
          alert('يرجى كتابة المدينة والدولة (باللغة الإنجليزية).');
        }
      });
    }

    if (toggleNotifBtn) {
      toggleNotifBtn.addEventListener('click', () => {
        this.toggleNotifications();
      });
    }

    // Populate input values if manual search was used
    if (this.coords === null && this.city && this.city !== 'الموقع التلقائي') {
      const cityInput = document.getElementById('input-city');
      const countryInput = document.getElementById('input-country');
      if (cityInput) cityInput.value = this.city;
      if (countryInput) countryInput.value = this.country;
    }

    // Trigger initial UI update
    this.updateUI();
    // Setup phone orientation if available
    this.setupCompassSensors();
  }
}

// Export singleton instance
window.prayerManager = new PrayerManager();
// Fetch initial times
window.prayerManager.getPrayerTimes();
