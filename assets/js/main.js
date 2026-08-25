/* ============================================================
   main.js — منطق الأقسام الستة لموقع "Happy 3 Months" (Y ♡ R)
   ------------------------------------------------------------
   التنظيم:
     1) أدوات مساعدة عامة (صوت النقرة، تدرّج الصوت...)
     2) سجلّ الأقسام SECTIONS + دالة goToSection (نقطة الربط
        الوحيدة بين الأزرار ونظام الانتقال)
     3) منطق كل قسم في Module مستقل ومعلّق:
        LockScreen / Puzzle / Memory(4) / Interaction(5) / Finale(6)
     4) نافذة الرسائل السينمائية (LetterModal)
     5) الإقلاع (sound-start + الخلفية العائمة)

   لإضافة قسم مستقبلي:
     أ) أضف <section id="section-7" class="section"> في index.html
     ب) أضف مدخلًا في SECTIONS بنفس المعرّف (enter/leave اختياريان)
     ج) اربطه بأي زر عبر data-goto="section-7" — لا حاجة لأي JS إضافي
   ============================================================ */
'use strict';

/* ============================================================
   1) أدوات مساعدة عامة
   ============================================================ */
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const wait = ms => new Promise(r => setTimeout(r, ms));

/* عناصر الصوت الثابتة في المستند */
const bgMusic   = $('#bg-music');    // music1 — لا يتوقف أبدًا
const clickSnd  = $('#click-sound');
const sectionTracks = {              // أغاني الأقسام (تعمل فوق music1)
  music2: $('#music2'), music3: $('#music3'), music4: $('#music4'),
  music5: $('#music5'), music6: $('#music6')
};

/* صوت نقرة خفيف لكل زر/عنصر تفاعلي في الموقع (تفويض مركزي) */
document.addEventListener('click', e => {
  if (!e.target.closest('button, .puzzle-piece, .puzzle-slot, .s5-video-wrap')) return;
  if (!clickSnd) return;
  clickSnd.currentTime = 0;
  clickSnd.play().catch(() => {});
});

/* تشغيل أغنية قسم بتدرّج صوتي من المستوى الحالي إلى الهدف */
function fadeAudio(audio, target, duration) {
  if (!audio) return;
  cancelAnimationFrame(audio._fadeRaf);
  if (audio.paused) { audio.volume = 0; audio.play().catch(() => {}); }
  const from = audio.volume, t0 = performance.now();
  const tick = t => {
    const p = Math.min(1, (t - t0) / duration);
    audio.volume = from + (target - from) * p;
    if (p < 1) audio._fadeRaf = requestAnimationFrame(tick);
  };
  audio._fadeRaf = requestAnimationFrame(tick);
}

/* إيقاف أغنية قسم نهائيًا (عند مغادرة قسمها) */
function stopAudio(audio) {
  if (!audio) return;
  cancelAnimationFrame(audio._fadeRaf);
  audio.pause();
  audio.currentTime = 0;
}

/* إعادة تشغيل أنيميشن CSS على عنصر (للاستخدام المتكرر) */
function restartCssAnimation(el) {
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
}

/* ============================================================
   2) سجلّ الأقسام + الربط بنظام الانتقال
   ------------------------------------------------------------
   كل قسم مسجّل بمعرّفه مع خطّافَي enter/leave:
   - enter: يُستدعى لحظة تبديل الأقسام (خلف الزهور) — يشغّل
     موسيقى القسم ويهيّئ منطقه.
   - leave: يُستدعى قبل الإخفاء — يوقف موسيقى القسم ومؤقتاته.
   ============================================================ */
let currentSectionId = 'section-1';

const SECTIONS = {
  'section-1': { enter() {}, leave() {} },
  'section-2': { enter: () => LockScreen.enter(),  leave: () => LockScreen.leave() },
  'section-3': { enter: () => Puzzle.enter(),      leave: () => Puzzle.leave() },
  'section-4': { enter: () => Memory.enter(),      leave: () => Memory.leave() },
  'section-5': { enter: () => Interaction.enter(), leave: () => Interaction.leave() },
  'section-6': { enter: () => Finale.enter(),      leave: () => Finale.leave() }
};

/* نقطة الربط الوحيدة: أي انتقال في الموقع يمر من هنا */
function goToSection(nextId) {
  if (!SECTIONS[nextId] || nextId === currentSectionId) return;

  runTransition(nextId, {
    /* لحظة تغطية الزهور للشاشة: تبديل فوري وغير مرئي */
    onSwap() {
      SECTIONS[currentSectionId].leave();
      $('#' + currentSectionId).classList.remove('active');

      const next = $('#' + nextId);
      next.classList.add('active', 'anim-hold');  // anim-hold: يجمّد
      next.scrollTop = 0;                          // أنيميشن الدخول مؤقتًا
      currentSectionId = nextId;
      SECTIONS[nextId].enter();
    },
    /* لحظة بدء فتح الستار: يبدأ أنيميشن دخول القسم التالي بالضبط */
    onCurtainStart() {
      $('#' + nextId).classList.remove('anim-hold');
    }
  });
}

/* ربط تلقائي: أي عنصر يحمل data-goto="section-N" يشغّل الانتقال */
$$('[data-goto]').forEach(el => {
  el.addEventListener('click', () => goToSection(el.dataset.goto));
});

/* ============================================================
   القسم 2 — شاشة القفل (الكود الصحيح: 2007)
   ============================================================ */
const LockScreen = (() => {
  const CODE = '2007';
  let input = '';
  const video  = $('#lock-video');
  const dots   = $$('#lock-dots .dot');
  const giftKey = $('.key-gift');

  function render() {
    dots.forEach((d, i) => d.classList.toggle('filled', i < input.length));
  }

  function reset() {
    input = '';
    render();
    giftKey.classList.remove('enabled');
    giftKey.disabled = true;
  }

  function wrongAttempt() {
    // اهتزاز خفيف للنقاط + مسح تلقائي — بدون أي رسالة نصية
    const wrap = $('#lock-dots');
    wrap.classList.remove('shake');
    void wrap.offsetWidth;
    wrap.classList.add('shake');
    setTimeout(() => { input = ''; render(); }, 380);
  }

  $('#lock-keypad').addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const key = btn.dataset.key;

    if (key === 'clear') { input = ''; render(); return; }

    if (key === 'gift') {
      if (giftKey.disabled) return;
      goToSection('section-3');
      return;
    }

    if (input.length >= 4) return;
    input += key;
    render();

    if (input.length === 4) {
      if (input === CODE) {
        giftKey.disabled = false;                 // تفعيل صندوق الهدية
        giftKey.classList.add('enabled');
      } else {
        wrongAttempt();
      }
    }
  });

  return {
    enter() {
      reset();
      // الفيديو بالصوت والصورة (ممكن بعد إيماءة المستخدم في sound-start)
      video.muted = false;
      video.volume = 0.7;
      video.play().catch(() => { video.muted = true; video.play().catch(() => {}); });
    },
    leave() { video.pause(); }
  };
})();

/* ============================================================
   القسم 3 — أحجية "Put Us Together" (صورة png6 مقطّعة 4×4)
   ------------------------------------------------------------
   القطع تُصنع من نفس الصورة عبر background-position فقط.
   ============================================================ */
const Puzzle = (() => {
  const SIZE = 4, TOTAL = 16;
  const grid     = $('#puzzle-grid');
  const tray     = $('#puzzle-tray');
  const counter  = $('#puzzle-count');
  const complete = $('#puzzle-complete');
  let placed = 0;
  let selected = null;   // القطعة المحدّدة حاليًا من الصف

  // موضع قصاصة القطعة i داخل الصورة المصدر (background-size: 400%)
  const bgPos = i => `${(i % SIZE) * 100 / (SIZE - 1)}% ${Math.floor(i / SIZE) * 100 / (SIZE - 1)}%`;

  function build() {
    grid.innerHTML = '';
    tray.innerHTML = '';
    grid.classList.remove('done');
    complete.hidden = true;
    placed = 0;
    selected = null;
    counter.textContent = '0';

    // 16 خانة مستهدفة
    for (let i = 0; i < TOTAL; i++) {
      const slot = document.createElement('div');
      slot.className = 'puzzle-slot';
      slot.dataset.index = i;
      grid.appendChild(slot);
    }

    // 16 قطعة مبعثرة بترتيب عشوائي
    const order = [...Array(TOTAL).keys()];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    order.forEach(i => {
      const piece = document.createElement('div');
      piece.className = 'puzzle-piece';
      piece.dataset.index = i;
      piece.style.backgroundPosition = bgPos(i);
      tray.appendChild(piece);
    });
  }

  function win() {
    grid.classList.add('done');              // اختفاء الحدود + zoom + glow
    setTimeout(() => { complete.hidden = false; }, 900);
  }

  grid.addEventListener('click', e => {
    const slot = e.target.closest('.puzzle-slot');
    if (!slot || !selected || slot.classList.contains('filled')) return;

    if (slot.dataset.index === selected.dataset.index) {
      // الخانة الصحيحة: pop + حذف القطعة من الصف + تحديث العداد
      slot.classList.add('filled');
      slot.style.backgroundPosition = selected.style.backgroundPosition;
      selected.remove();
      selected = null;
      counter.textContent = String(++placed);
      if (placed === TOTAL) win();
    } else {
      // خانة خاطئة: اهتزاز لطيف وتعود القطعة للصف
      slot.classList.add('wrong');
      setTimeout(() => slot.classList.remove('wrong'), 420);
      selected.classList.remove('selected');
      selected = null;
    }
  });

  tray.addEventListener('click', e => {
    const piece = e.target.closest('.puzzle-piece');
    if (!piece) return;
    if (selected) selected.classList.remove('selected');
    selected = (selected === piece) ? null : piece;
    if (selected) selected.classList.add('selected');
  });

  return {
    enter() {
      build();                                    // إعادة خلط عند كل دخول
      fadeAudio(sectionTracks.music2, 1, 3000);   // تدرّج 0→100% خلال 3 ثوانٍ
    },
    leave() { stopAudio(sectionTracks.music2); }
  };
})();

/* ============================================================
   القسم 4 — الذكرى: عداد حي بالعربية + رسالة الحب
   ============================================================ */
const Memory = (() => {
  const START = new Date(2026, 4, 24, 0, 0, 0);   // 24/05/2026
  const counterEl = $('#live-counter');
  let timer = null;

  const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  const arNum = n => String(n).replace(/\d/g, d => AR_DIGITS[d]);

  // صيغ الجمع العربية: (مفرد، مثنى، 3-10، 11+)
  function plural(n, one, two, few, many) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return few;
    return many;
  }

  function render() {
    let diff = Math.max(0, Date.now() - START.getTime());
    const d = Math.floor(diff / 86400000); diff %= 86400000;
    const h = Math.floor(diff / 3600000);  diff %= 3600000;
    const m = Math.floor(diff / 60000);    diff %= 60000;
    const s = Math.floor(diff / 1000);
    counterEl.textContent =
      `${arNum(d)} ${plural(d, 'يوم', 'يومان', 'أيام', 'يومًا')}، ` +
      `${arNum(h)} ${plural(h, 'ساعة', 'ساعتان', 'ساعات', 'ساعة')}، ` +
      `${arNum(m)} ${plural(m, 'دقيقة', 'دقيقتان', 'دقائق', 'دقيقة')}، ` +
      `${arNum(s)} ${plural(s, 'ثانية', 'ثانيتان', 'ثوانٍ', 'ثانية')}`;
  }

  $('#envelope-main').addEventListener('click', () => LetterModal.open('main'));

  return {
    enter() {
      render();
      timer = setInterval(render, 1000);          // يتحدّث كل ثانية
      fadeAudio(sectionTracks.music3, 0.9, 4000); // تدرّج تدريجي عند التحميل
    },
    leave() {
      clearInterval(timer);
      stopAudio(sectionTracks.music3);
    }
  };
})();

/* ============================================================
   القسم 5 — التفاعل: فيديو + أغنية/قطة + رسالة اعتذار + Yes/No
   ============================================================ */
const Interaction = (() => {
  const video     = $('#s5-video');
  const playBtn   = $('#s5-video-play');
  const musicBtn  = $('#s5-music-btn');
  const danceCat  = $('#s5-dance-cat');
  const yesBtn    = $('#yes-btn');
  const noBtn     = $('#no-btn');
  const noSide    = $('#no-side');
  const begGif    = $('#yesno-block .gif-beg');
  const kickGif   = $('#gif-kick');
  const tapGif    = $('#yesno-block .gif-tap');
  const yesResult = $('#yes-result');
  const track6    = sectionTracks.music6;
  const track4    = sectionTracks.music4;

  let noKicked = false;      // حدث الركلة: مرة واحدة فقط في التجربة كلها
  let answered = false;
  let yesnoObserver = null;

  /* --- الفيديو: تشغيل/إيقاف بالضغط --- */
  playBtn.addEventListener('click', () => {
    video.play().catch(() => {});
    playBtn.classList.add('hidden');
  });
  video.addEventListener('click', () => {
    if (video.paused) { video.play().catch(() => {}); playBtn.classList.add('hidden'); }
    else { video.pause(); playBtn.classList.remove('hidden'); }
  });
  video.addEventListener('ended', () => playBtn.classList.remove('hidden'));

  /* --- زر الأغنية: تظهر القطة الراقصة طالما الأغنية تعمل --- */
  musicBtn.addEventListener('click', () => {
    track6.currentTime = 0;
    track6.volume = 0.9;
    track6.play().catch(() => {});
    danceCat.hidden = false;
  });
  track6.addEventListener('ended', () => { danceCat.hidden = true; });

  /* --- رسالة الاعتذار --- */
  $('#envelope-sorry').addEventListener('click', () => LetterModal.open('sorry'));

  /* --- music4 تلقائيًا عند ظهور سؤال Yes/No أثناء التمرير --- */
  function armYesNoMusic() {
    if (yesnoObserver) yesnoObserver.disconnect();
    yesnoObserver = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          fadeAudio(track4, 0.9, 1500);
          yesnoObserver.disconnect();
        }
      });
    }, { root: $('#section-5'), threshold: 0.3 });
    yesnoObserver.observe($('#yesno-block'));
  }

  /* --- زر No: الركلة (مرة واحدة فقط ثم يختفي نهائيًا) --- */
  noBtn.addEventListener('click', () => {
    if (noKicked) return;
    noKicked = true;

    // t=0: gif2 يختفي فورًا، gif3 يظهر في نفس اللحظة
    begGif.classList.add('is-gone');
    kickGif.classList.add('is-kicking');
    kickGif.src = kickGif.src;

    // t=0.8s: الزر ينزلق بسرعة نحو اليمين ويخرج من الشاشة
    setTimeout(() => {
      noBtn.classList.add('kicked');
      setTimeout(() => { noBtn.style.display = 'none'; }, 320);
    }, 800);

    // t=1.5s: gif3 يختفي، ثم gif4 يظهر فوق Yes مع تداخل بسيط
    setTimeout(() => {
      kickGif.classList.remove('is-kicking');
      tapGif.classList.add('is-visible');
      tapGif.src = tapGif.src;
    }, 1500);
  });

  /* --- زر Yes: تظهر قطة الهدية، والضغط عليها ينقل للقسم 6 --- */
  yesBtn.addEventListener('click', () => {
    if (answered) return;
    answered = true;
    yesBtn.disabled = true;
    yesResult.hidden = false;
    yesResult.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  return {
    enter() { armYesNoMusic(); },
    leave() {
      stopAudio(track4);
      stopAudio(track6);
      danceCat.hidden = true;
      video.pause();
      playBtn.classList.remove('hidden');
      if (yesnoObserver) yesnoObserver.disconnect();
    }
  };
})();

/* ============================================================
   القسم 6 — الختام + زر إعادة التجربة من الأول
   ============================================================ */
const Finale = (() => {
  $('#restart-btn').addEventListener('click', () => goToSection('section-1'));
  return {
    enter() { fadeAudio(sectionTracks.music5, 0.9, 1500); },  // تلقائي
    leave() { stopAudio(sectionTracks.music5); }
  };
})();

/* ============================================================
   نافذة الرسائل السينمائية (ظرف → ورقة → سطرًا بعد سطر)
   ============================================================ */
const LetterModal = (() => {
  const modal   = $('#letter-modal');
  const paper   = $('#letter-paper');
  const content = $('#letter-content');
  const hearts  = $('.letter-hearts');
  let revealTimers = [];

  /* نصوص الرسائل (كما كُتبت حرفيًا) */
  const LETTERS = {
    main: [
      'إلى أغلى ما عندي، إلى طفلتي الصغيرة ❤️',
      'هاو تعدّاو 3 أشهر… 3 أشهر يمكن للناس تشوفهم مدة قصيرة، أما بالنسبة ليا فيهم برشا حاجات، برشا ضحكات، برشا كلام، برشا لحظات صغيرة يمكن ما ينتبهلها حتى حد، أما أنا نحبها ونحفظها في قلبي.',
      'نعرف اللي الهدية هاذي بسيطة برشا، ويمكن موش أحسن حاجة باش نعطيهالك في حياتنا، أما صدقيني، كل تفصيلة فيها عملتها وأنا نفكر فيك، وكل حاجة فيها جاية من قلبي. يمكن ما تكفيش باش نعبرلك على كل اللي نحسو، أما نتمنى كي تشوفيها تحسي قداش إنتِ غالية عندي.',
      'من نهار دخلتي لحياتي، حاجات برشا تبدلت فيا… أما تبدلت بطريقة حلوة. وليت نستنى كلامك، ضحكتك، حتى عصبيتك الصغيرة ههه، وكل التفاصيل اللي فيك واللي تخليك إنتِ بالذات.',
      'كل يوم نقضيه معاك يحسسني وكأني نعيش في حلم جميل ما نحبش نفيق منو. إنتِ تنجمي تبدلي نهاري بكلمة، بضحكة، حتى بميساج صغير منك. وأحلى حاجة فيك بالنسبة ليا موش حاجة وحدة… هي إنتِ الكل، بطريقة كلامك، حنيتك، اهتمامك، وحتى التفاصيل الصغيرة اللي يمكن إنتِ ما تعطيهاش قيمة، أما عندي تعني برشا.',
      'أنا ممتن برشا لأنك دخلتي لحياتي، وممتن لكل لحظة عشناها مع بعضنا، من أبسط كلام وضحك بيناتنا للحظات اللي حكينا فيها على حاجات عميقة، وعلى حياتنا وعلى المستقبل.',
      'وإذا كانت 3 أشهر عدّاو هكا بسرعة، نتمنى من قلبي اللي ما يوقفوش هنا.',
      'نتمنى نهار نرجعوا نشوفوا هالرسالة ونضحكوا ونقولوا: "شوف كفاش كنا في البداية ههه."',
      'ونكونوا عشنا مع بعضنا شهور وسنين أكثر، وخلقنا ذكريات أكثر، وضحكنا أكثر، وتعدينا الصعيب قبل الساهل، وبقينا ديما نختاروا بعضنا.',
      'أما خليت الرسالة هاذي قصيرة شوية، خاطر لو باش نكتبلك كل اللي في قلبي، الموقع هذا الكل ما يكفينيش هههه…',
      'فقط نحبك تعرفي حاجة واحدة: مهما تبدلت الأيام، ومهما خذاتنا الحياة في طرق مختلفة، إنتِ عندك بلاصة خاصة في قلبي، وبالنسبة ليا هالثلاثة أشهر موش مجرد تاريخ… هما بداية لحكاية نتمنى تكمل لأبعد ما نتصور.',
      'إنتِ موش مجرد شخص نحبو… إنتِ الشخص اللي نحب نعيش معاه اللحظات الجاية.',
      'نحبك برشا يا اميرتي الصغيرة، وعلى فكرة… Happy 3 Months, My Princess. ❤️',
      'ردي بالك على روحك ديما، وما تنسيش اللي فما إنسان هنا يحبك، يخاف عليك، ويفرح كي يشوفك فرحانة.',
      'إلى الأبد، Y ❤️ R'
    ],
    sorry: [
      'أنا آسف يا اميرتي ❤️',
      'آسف على كل حاجة عملتها ووجعتك بيها، وعلى كل غلطة مني خلاتك تحسي اللي إنتِ موش محبوبة. والله مش هذا اللي نحبك تحسي بيه، خاطر إنتِ تعنيلي برشا وبرشا.',
      'نعرف اللي موش ديما نتصرف بالطريقة الصحيحة ونغلط، أما نحبك تعرفي اللي أنا مستعد نصلّح من روحي ونبدّل من الغلطات متاعي، ونحاول كل يوم نكون خير على خاطرك وعلى خاطرنا.',
      'سامحني يا اغلى حاجة عندي، وإذا تنجمي تعطيني فرصة أخرى، نحب نثبتلك بالأفعال موش بالكلام برك اللي نجم نكون خير ونحافظ عليك.',
      'نحبك ديما ❤️'
    ]
  };

  function spawnHearts() {
    hearts.innerHTML = '';
    for (let i = 0; i < 8; i++) {
      const h = document.createElement('span');
      h.textContent = '♡';
      h.style.left = Math.random() * 90 + '%';
      h.style.fontSize = (12 + Math.random() * 14) + 'px';
      h.style.animationDuration = (5 + Math.random() * 4) + 's';
      h.style.animationDelay = (Math.random() * 3) + 's';
      hearts.appendChild(h);
    }
  }

  function open(key) {
    const lines = LETTERS[key];
    if (!lines) return;

    // تنظيف أي عرض سابق
    revealTimers.forEach(clearTimeout);
    revealTimers = [];
    content.innerHTML = '';
    lines.forEach(t => {
      const p = document.createElement('p');
      p.textContent = t;
      content.appendChild(p);
    });

    modal.hidden = false;
    restartCssAnimation(paper);
    paper.style.visibility = 'hidden';

    // المراحل 1-5: الخلفية تغمق + ظرف يتوسط الشاشة ثم "ينفتح" إلى ورقة
    const env = document.createElement('div');
    env.className = 'letter-env';
    env.textContent = '💌';
    modal.appendChild(env);

    revealTimers.push(setTimeout(() => {
      env.classList.add('open');                     // الظرف يفتح ويتلاشى
      paper.style.visibility = '';
      restartCssAnimation(paper);                    // الورقة تتموضع بالوسط
      spawnHearts();                                 // قلوب هادئة حول الرسالة

      // المرحلة 6: النص يظهر سطرًا بعد سطر
      $$('p', content).forEach((p, i) => {
        revealTimers.push(setTimeout(() => p.classList.add('revealed'), 500 + i * 650));
      });
      revealTimers.push(setTimeout(() => env.remove(), 600));
    }, 1100));
  }

  function close() {
    revealTimers.forEach(clearTimeout);
    revealTimers = [];
    modal.hidden = true;
    content.innerHTML = '';
    const env = $('.letter-env', modal);
    if (env) env.remove();
  }

  $('#letter-close').addEventListener('click', close);
  $('.letter-backdrop').addEventListener('click', close);

  return { open, close };
})();

/* ============================================================
   5) الإقلاع — زر بدء الصوت + الخلفية العائمة
   ============================================================ */
(function boot() {
  /* خلفية الورد والقلوب العائمة عبر كامل الموقع */
  const FLOAT_ITEMS = ['🌹', '🌸', '💗', '🤍', '♡', '🌷'];
  const floatBg = $('#float-bg');
  for (let i = 0; i < 14; i++) {
    const s = document.createElement('span');
    s.className = 'float-item';
    s.textContent = FLOAT_ITEMS[i % FLOAT_ITEMS.length];
    s.style.left = Math.random() * 96 + '%';
    s.style.fontSize = (13 + Math.random() * 17) + 'px';
    s.style.animationDuration = (9 + Math.random() * 9) + 's';
    s.style.animationDelay = (Math.random() * 12) + 's';
    floatBg.appendChild(s);
  }

  /* سياسة autoplay: أول ضغطة تبدأ music1 (مستوى منخفض جدًا، loop) */
  const startBtn = $('#sound-start');
  startBtn.addEventListener('click', () => {
    bgMusic.volume = 0.22;
    bgMusic.play().catch(() => {});
    startBtn.classList.add('hidden');
  }, { once: true });
})();
