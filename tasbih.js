const ATHKAR = [
  {
    id: 'subhanallah',
    text: 'سُبْحَانَ اللهِ',
    englishText: 'Subhan Allah',
    virtue: 'عن النبي صلى الله عليه وسلم قال: \"من قال: سبحان الله وبحمده، في يوم مائة مرة، حطت خطاياه وإن كانت مثل زبد البحر\". (صحيح البخاري)'
  },
  {
    id: 'alhamdulillah',
    text: 'الْحَمْدُ للهِ',
    englishText: 'Alhamdulillah',
    virtue: 'أفضل الدعاء وأصل الشكر. قال صلى الله عليه وسلم: \"والحمد لله تملأ الميزان\"، وهي سبب لرضوان الله على العبد ودوام النعم.'
  },
  {
    id: 'lailahaillallah',
    text: 'لَا إِلٰهَ إِلَّا اللهُ',
    englishText: 'La ilaha illallah',
    virtue: 'أفضل الذكر على الإطلاق وهي كلمة التوحيد الحصينة، قال النبي صلى الله عليه وسلم: \"خير ما قلت أنا والنبيون من قبلي: لا إله إلا الله وحده لا شريك له\".'
  },
  {
    id: 'allahuakbar',
    text: 'اللهُ أَكْبَرُ',
    englishText: 'Allahu Akbar',
    virtue: 'تكبير الله يعظم قدره في قلبك، وهو من غراس الجنة الأربعة التي بشر بها النبي صلى الله عليه وسلم في حديث الإسراء.'
  },
  {
    id: 'astaghfirullah',
    text: 'أَسْتَغْفِرُ اللهَ',
    englishText: 'Astaghfirullah',
    virtue: 'باب الفرج والرزق وتيسير الأمور ومحو السيئات. قال تعالى: \"فَقُلْتُ اسْتَغْفِرُوا رَبَّكُمْ إِنَّهُ كَانَ غَفَّارًا يُرْسِلِ السَّمَاءَ عَلَيْكُمْ مِدْرَارًا\".'
  },
  {
    id: 'lahawla',
    text: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللهِ',
    englishText: 'La hawla wa la quwwata illa billah',
    virtue: 'كنز من كنوز الجنة، وبها يستعين العبد على مشاق الحياة والطاعات، وتدفع الهم والكرب والضيق.'
  },
  {
    id: 'salawat',
    text: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ',
    englishText: 'Allahumma salli wa sallim \'ala Nabiyyina Muhammad',
    virtue: 'سبب لكفاية الهموم وغفران الذنوب ونيل شفاعة النبي صلى الله عليه وسلم يوم القيامة، قال صلى الله عليه وسلم: \"من صلى عليَّ صلاة صلى الله عليه بها عشراً\".'
  }
];

class TasbihManager {
  constructor() {
    this.count = 0;
    this.target = 33; // 33, 99, or 0 (infinity)
    this.currentDhikrIndex = 0;
    this.initLocalStorage();
  }

  initLocalStorage() {
    const savedCount = localStorage.getItem('tasbih_count');
    const savedDhikr = localStorage.getItem('tasbih_dhikr_index');
    const savedTarget = localStorage.getItem('tasbih_target');

    if (savedCount) this.count = parseInt(savedCount, 10);
    if (savedDhikr) this.currentDhikrIndex = parseInt(savedDhikr, 10);
    if (savedTarget) this.target = parseInt(savedTarget, 10);
  }

  saveState() {
    localStorage.setItem('tasbih_count', this.count);
    localStorage.setItem('tasbih_dhikr_index', this.currentDhikrIndex);
    localStorage.setItem('tasbih_target', this.target);
  }

  increment() {
    this.count++;
    
    // Provide haptic feedback if supported (40ms vibration)
    if ('vibrate' in navigator) {
      navigator.vibrate(40);
    }

    // Check if target reached
    if (this.target > 0 && this.count >= this.target) {
      // Long vibration to notify target reached
      if ('vibrate' in navigator) {
        navigator.vibrate([100, 50, 100]);
      }
      this.showTargetReachedAlert();
      this.count = 0; // Reset count
    }

    this.saveState();
    this.updateUI();
  }

  reset() {
    this.count = 0;
    this.saveState();
    this.updateUI();
  }

  changeDhikr(index) {
    if (index >= 0 && index < ATHKAR.length) {
      this.currentDhikrIndex = index;
      this.count = 0; // Reset count for new Dhikr
      this.saveState();
      this.updateUI();
    }
  }

  changeTarget(target) {
    this.target = target;
    this.count = 0; // Reset
    this.saveState();
    this.updateUI();
  }

  showTargetReachedAlert() {
    // We can display a nice toast or trigger sound
    const notificationContainer = document.getElementById('tasbih-alert-banner');
    if (notificationContainer) {
      notificationContainer.classList.add('show');
      notificationContainer.innerText = `تم إكمال ${this.target} تسبيحة! تقبل الله طاعتك.`;
      setTimeout(() => {
        notificationContainer.classList.remove('show');
      }, 3000);
    }
  }

  updateUI() {
    const counterNum = document.getElementById('counter-number');
    const targetBadge = document.getElementById('target-badge');
    const dhikrVirtue = document.getElementById('dhikr-virtue');
    const selectDhikr = document.getElementById('select-dhikr');
    const selectTarget = document.getElementById('select-target');

    if (counterNum) counterNum.innerText = this.count;
    
    if (targetBadge) {
      if (this.target > 0) {
        targetBadge.style.display = 'block';
        targetBadge.innerText = `${this.count}/${this.target}`;
      } else {
        targetBadge.style.display = 'block';
        targetBadge.innerText = `${this.count}/∞`;
      }
    }

    const currentDhikr = ATHKAR[this.currentDhikrIndex];
    if (dhikrVirtue && currentDhikr) {
      dhikrVirtue.innerText = currentDhikr.virtue;
    }

    if (selectDhikr) {
      selectDhikr.value = this.currentDhikrIndex;
    }

    if (selectTarget) {
      selectTarget.value = this.target;
    }
  }

  renderTasbihPage() {
    const container = document.getElementById('tasbih-page-container');
    if (!container) return;

    // Create dropdown items for Athkar
    let selectOptions = '';
    ATHKAR.forEach((item, index) => {
      selectOptions += `<option value="${index}">${item.text} (${item.englishText})</option>`;
    });

    container.innerHTML = `
      <div class="tasbih-container">
        <div class="tasbih-header">
          <h2>المسبحة الإلكترونية</h2>
          <p style="color: var(--text-secondary); font-size: 14px; margin-top: 4px;">اذكر الله يذكرك، واحتسب الأجر والثواب</p>
          
          <div class="tasbih-select-wrapper">
            <select id="select-dhikr" class="option-select" style="width: 100%; margin-bottom: 12px;">
              ${selectOptions}
            </select>
            
            <select id="select-target" class="option-select" style="width: 100%;">
              <option value="33">العدد المستهدف: 33 تسبيحة</option>
              <option value="99">العدد المستهدف: 99 تسبيحة</option>
              <option value="100">العدد المستهدف: 100 تسبيحة</option>
              <option value="0">تسبيح حر (مستمر)</option>
            </select>
          </div>
        </div>
        
        <div id="dhikr-virtue" class="dhikr-virtue">
          ${ATHKAR[this.currentDhikrIndex].virtue}
        </div>

        <div id="tasbih-alert-banner" class="dhikr-virtue" style="display: none; background-color: var(--color-accent); color: #153e35; border-right-color: var(--color-primary); font-weight: bold; margin: 0; text-align: center;"></div>
        
        <div class="counter-ring-outer" id="counter-button">
          <div id="target-badge" class="target-badge">${this.count}/${this.target > 0 ? this.target : '∞'}</div>
          <div class="counter-ring-inner">
            <div id="counter-number" class="counter-number">${this.count}</div>
            <div class="counter-label">اضغط للتسبيح</div>
          </div>
        </div>
        
        <div class="tasbih-controls">
          <button id="btn-reset-tasbih" class="btn-tasbih">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M3 21v-5h5"/></svg>
            <span>إعادة ضبط</span>
          </button>
        </div>
      </div>
    `;

    // Hook listeners
    const counterBtn = document.getElementById('counter-button');
    const selectDhikrEl = document.getElementById('select-dhikr');
    const selectTargetEl = document.getElementById('select-target');
    const resetBtn = document.getElementById('btn-reset-tasbih');

    if (counterBtn) {
      // Use both click and touchend for absolute responsiveness on mobile
      counterBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.increment();
      });
    }

    if (selectDhikrEl) {
      selectDhikrEl.addEventListener('change', (e) => {
        this.changeDhikr(parseInt(e.target.value, 10));
      });
    }

    if (selectTargetEl) {
      selectTargetEl.addEventListener('change', (e) => {
        this.changeTarget(parseInt(e.target.value, 10));
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        this.reset();
      });
    }
  }
}

// Export singleton instance
window.tasbihManager = new TasbihManager();
