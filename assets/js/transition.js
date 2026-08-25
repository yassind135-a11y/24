/* ============================================================
   transition.js — نظام الانتقال السينمائي بين الأقسام
   ------------------------------------------------------------
   الاستخدام من أي مكان في الموقع:

     runTransition('section-3', {
       onSwap()         { ... },  // يُستدعى لحظة تغطية الزهور للشاشة:
                                  // أخفِ القسم الحالي وأظهر القسم التالي
       onCurtainStart() { ... }   // يُستدعى لحظة بدء فتح الستار:
                                  // أطلق أنيميشن دخول القسم التالي
     });

   - كل الأقسام موجودة مسبقًا في نفس المستند، فالتبديل فوري
     (display none/block) ويحدث خلف طبقة الزهور — بلا أي تحميل
     شبكة وبلا شاشة بيضاء أو Flash.
   - يحترم prefers-reduced-motion (Fade بسيط بدل الحركة الكاملة).
   - كل الحركة عبر transform / opacity / filter فقط (WAAPI).
   ============================================================ */
'use strict';

/* ---------- الإعدادات المركزية (عدّل من هنا فقط) ---------- */
const TRANSITION_CONFIG = {
  giftDuration: 900,     // ظهور الصندوق + اهتزاز الغطاء + فتحه
  flowerDuration: 2300,  // خروج الزهور حتى تغطية الشاشة بالكامل
  pauseDuration: 420,    // توقف قصير فوق التغطية الكاملة
  curtainDuration: 820,  // فتح الستارة (يسار/يمين)
  flowerCount: 22,       // توازن بين الجودة والسلاسة
  enableParticles: true
};

/* صور الزهور المستخدمة في الحركة */
const FLOWER_SOURCES = [1, 2, 3, 4, 5].map(i => `assets/image/png${i}.png`);

/* تحميل مسبق لصور الزهور حتى لا يتأخر أول انتقال */
FLOWER_SOURCES.forEach(src => { const img = new Image(); img.src = src; });

const tReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let transitionRunning = false;   // حارس ضد الضغط المتكرر أثناء الحركة

const tWait = ms => new Promise(r => setTimeout(r, ms));
const tRand = (min, max) => min + Math.random() * (max - min);
const tPick = arr => arr[Math.floor(Math.random() * arr.length)];

/* ============================================================
   الدالة الرئيسية — تُستدعى بمعرّف القسم التالي + خطافات التبديل
   ============================================================ */
function runTransition(nextId, hooks = {}) {
  if (transitionRunning) return Promise.resolve(false);
  transitionRunning = true;

  const finish = () => { transitionRunning = false; };
  const job = tReducedMotion ? simpleTransition(hooks) : fullTransition(hooks);

  return job
    .catch(err => {
      // أي خطأ غير متوقع: نفّذ التبديل مباشرة حتى لا يعلق الموقع
      console.error('transition fallback:', err);
      document.getElementById('float-bg')?.classList.remove('t-paused');
      hooks.onSwap && hooks.onSwap();
      hooks.onCurtainStart && hooks.onCurtainStart();
    })
    .then(() => { finish(); return true; });
}

/* ============================================================
   نسخة تقليل الحركة — Fade بسيط
   ============================================================ */
async function simpleTransition(hooks) {
  const overlay = document.getElementById('transition-overlay');
  overlay.classList.add('active', 'simple');
  overlay.style.opacity = '0';
  overlay.getBoundingClientRect();          // إجبار إعادة الحساب
  overlay.style.opacity = '1';
  await tWait(280);
  hooks.onSwap && hooks.onSwap();
  hooks.onCurtainStart && hooks.onCurtainStart();
  await tWait(120);
  overlay.style.opacity = '0';
  await tWait(320);
  overlay.classList.remove('active', 'simple');
  overlay.style.opacity = '';
}

/* ============================================================
   الحركة الكاملة — صندوق → زهور → تغطية → توقف → ستار
   ============================================================ */
async function fullTransition(hooks) {
  const overlay = document.getElementById('transition-overlay');
  const gift    = document.getElementById('t-gift');
  const lid     = gift.querySelector('.t-gift-lid');
  const bow     = gift.querySelector('.t-gift-bow');
  const glow    = gift.querySelector('.t-gift-glow');
  const field   = document.getElementById('t-flowers');

  field.innerHTML = '';
  overlay.classList.add('active');

  const isMobile  = Math.min(window.innerWidth, window.innerHeight) < 480;
  const giftScale = isMobile ? 0.75 : 1;

  /* ---- المرحلة 1–2: ظهور الصندوق → اهتزاز → فتح الغطاء ---- */
  gift.animate([
    { opacity: 0, transform: `translate(-50%,-50%) scale(${0.55 * giftScale})` },
    { opacity: 1, transform: `translate(-50%,-50%) scale(${giftScale})` }
  ], { duration: 300, fill: 'forwards', easing: 'cubic-bezier(.2,.9,.3,1.15)' });

  await tWait(300);

  // اهتزاز خفيف للغطاء (والـbow معه)
  const shakeFrames = [
    { transform: 'rotate(0deg)' },
    { transform: 'rotate(-2.4deg)' },
    { transform: 'rotate(2.2deg)' },
    { transform: 'rotate(-1.2deg)' },
    { transform: 'rotate(0deg)' }
  ];
  lid.animate(shakeFrames, { duration: 250, easing: 'ease-in-out' });
  bow.animate(shakeFrames, { duration: 250, easing: 'ease-in-out' });

  await tWait(250);

  // فتح الغطاء: يرتفع مع ميلان بسيط للخلف/للأعلى، والـbow يتبعه
  const openFrames = [
    { transform: 'rotate(0deg) translate(0,0)', opacity: 1 },
    { transform: 'rotate(-26deg) translate(-34px,-78px)', opacity: 0 }
  ];
  const openOpts = { duration: 380, fill: 'forwards', easing: 'cubic-bezier(.45,.05,.3,1)' };
  lid.animate(openFrames, openOpts);
  bow.animate(openFrames, openOpts);

  // glow خفيف جدًا
  glow.animate([
    { opacity: 0, transform: 'translate(-50%,-50%) scale(.7)' },
    { opacity: 1, transform: 'translate(-50%,-50%) scale(1.1)' },
    { opacity: 0.4, transform: 'translate(-50%,-50%) scale(1)' }
  ], { duration: 600, fill: 'forwards', easing: 'ease-out' });

  // جزيئات خفيفة عند الفتح (أقل على الموبايل)
  if (TRANSITION_CONFIG.enableParticles) spawnParticles(field, isMobile ? 6 : 10);
  await tWait(350);   // المجموع ≈ giftDuration (900ms)

  /* ---- المرحلة 3–7: خروج الزهور حتى تغطية الشاشة ---- */
  // إيقاف خلفية الورد/القلوب العائمة أثناء الانتقال لتقليل التقطيع
  document.getElementById('float-bg')?.classList.add('t-paused');
  const flowers = spawnFlowers(field, isMobile);
  await tWait(TRANSITION_CONFIG.flowerDuration);

  /* ---- تبديل الأقسام فورًا خلف طبقة الزهور (مخفي تمامًا) ---- */
  hooks.onSwap && hooks.onSwap();

  /* ---- المرحلة 8: توقف قصير ---- */
  await tWait(TRANSITION_CONFIG.pauseDuration);

  /* ---- المرحلة 9: فتح الستار — القسم التالي يبدأ دخوله الآن ---- */
  hooks.onCurtainStart && hooks.onCurtainStart();
  flowers.forEach(f => f.openCurtain());
  await tWait(TRANSITION_CONFIG.curtainDuration + 200);

  /* ---- تنظيف كامل حتى يكون الانتقال التالي نظيفًا ---- */
  document.getElementById('float-bg')?.classList.remove('t-paused');
  overlay.classList.remove('active');
  field.innerHTML = '';
  [gift, lid, bow, glow].forEach(el => el.getAnimations().forEach(a => a.cancel()));
}

/* ============================================================
   جزيئات صغيرة تتطاير لحظة فتح الصندوق
   ============================================================ */
function spawnParticles(field, count = 10) {
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 't-particle';
    field.appendChild(p);
    const angle = tRand(-Math.PI * 0.85, -Math.PI * 0.15);   // للأعلى غالبًا
    const dist  = tRand(60, 170);
    p.animate([
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist}px)) scale(.2)`, opacity: 0 }
    ], { duration: tRand(550, 850), delay: tRand(0, 120), fill: 'forwards', easing: 'cubic-bezier(.2,.7,.3,1)' });
  }
}

/* ============================================================
   توليد الزهور — نسخ عشوائية محكومة من png1–png5
   ------------------------------------------------------------
   كل زهرة: موضع نهائي على شبكة مبعثرة تغطي الشاشة، حجم، دوران،
   تأخير، اتجاه وسرعة مختلفة. تبدأ من داخل الصندوق ثم تكبر وتنتشر.
   الحركة عبر transform + opacity (بدون blur متحرك) مع ظل ثابت خفيف.
   ============================================================ */
function spawnFlowers(field, isMobile) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const count = isMobile
    ? Math.round(TRANSITION_CONFIG.flowerCount * 0.72)
    : TRANSITION_CONFIG.flowerCount;

  /* شبكة مبعثرة (stratified) تضمن تغطية كاملة بدون فراغات بيضاء */
  const cols = Math.max(3, Math.ceil(Math.sqrt(count * (W / H))));
  const rows = Math.ceil(count / cols);
  const cells = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      cells.push({ x: ((c + 0.5) / cols - 0.5) * W, y: ((r + 0.5) / rows - 0.5) * H });
  // خلط الخلايا
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }

  const flowers = [];
  const heroCount = isMobile ? 4 : 5;
  const heroIndexes = new Set();
  while (heroIndexes.size < Math.min(heroCount, count)) heroIndexes.add(Math.floor(Math.random() * count));

  for (let i = 0; i < count; i++) {
    const cell = cells[i % cells.length];
    const isHero = heroIndexes.has(i);

    // توازن متوسط: أوضح من النسخة الخفيفة، أخف من النسخة الثقيلة
    const baseSize = isMobile ? tRand(70, 105) : tRand(88, 140);
    const finalScale = isHero
      ? (isMobile ? tRand(3.8, 5.2) : tRand(4.2, 5.8))
      : (isMobile ? tRand(1.7, 2.9) : tRand(1.8, 3.1));
    const x = cell.x + tRand(-0.09, 0.09) * W;
    const y = cell.y + tRand(-0.09, 0.09) * H;
    const rot = tPick([1, -1]) * tRand(160, 360);
    const delay = tRand(0, 600);
    const duration = TRANSITION_CONFIG.flowerDuration - delay;

    // نقطة وسطية تعطي قوسًا عضويًا للخروج من الصندوق
    const midX = x * 0.35 + tRand(-40, 40);
    const midY = y * 0.35 - tRand(30, 90);

    const el = document.createElement('div');
    el.className = 't-flower';
    el.style.width = baseSize + 'px';
    const img = document.createElement('img');
    img.src = tPick(FLOWER_SOURCES);
    img.alt = '';
    img.draggable = false;
    img.decoding = 'async';
    el.appendChild(img);
    field.appendChild(el);

    /* خروج + تكبير + انتشار + دوران — بدون blur متحرك */
    el.animate([
      { transform: 'translate3d(-50%,-50%,0) translate3d(0px,0px,0) rotate(0deg) scale(0.1)', opacity: 0, offset: 0 },
      { transform: `translate3d(-50%,-50%,0) translate3d(${midX}px,${midY}px,0) rotate(${rot * 0.4}deg) scale(0.95)`, opacity: 1, offset: 0.42 },
      { transform: `translate3d(-50%,-50%,0) translate3d(${x * 0.82}px,${y * 0.82}px,0) rotate(${rot * 0.75}deg) scale(${finalScale * 0.78})`, opacity: 1, offset: 0.72 },
      { transform: `translate3d(-50%,-50%,0) translate3d(${x}px,${y}px,0) rotate(${rot}deg) scale(${finalScale})`, opacity: 1, offset: 1 }
    ], { duration, delay, fill: 'forwards', easing: 'cubic-bezier(.22,.75,.28,1)' });

    /* دالة فتح الستار الخاصة بهذه الزهرة (طبقات/Parallax) */
    const side = x < 0 ? -1 : 1;
    const depth = Math.random();
    const dist = W * (0.75 + depth * 0.45);
    const curtainDur = TRANSITION_CONFIG.curtainDuration * (0.75 + depth * 0.45);
    const extraRot = rot + side * tRand(40, 120);
    const driftY = y + tRand(-30, 30);

    flowers.push({
      openCurtain() {
        el.animate([
          { transform: `translate3d(-50%,-50%,0) translate3d(${x}px,${y}px,0) rotate(${rot}deg) scale(${finalScale})`, opacity: 1 },
          { transform: `translate3d(-50%,-50%,0) translate3d(${x + side * dist}px,${driftY}px,0) rotate(${extraRot}deg) scale(${finalScale * 1.08})`, opacity: 0 }
        ], { duration: curtainDur, fill: 'forwards', easing: 'cubic-bezier(.55,.06,.35,.95)' });
      }
    });
  }
  return flowers;
}
