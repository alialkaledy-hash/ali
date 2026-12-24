(function() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(r => r.unregister()));
  }

  const sbScript = document.createElement('script');
  sbScript.src = 'https://cdn.' + 'jsdelivr.net/npm/@supabase/supabase-js@2';
  sbScript.onload = startSystem;
  document.head.appendChild(sbScript);

  function startSystem() {
    const URL = 'https://' + 'wwxgsadsyflbvxktzcbw' + '.supabase.co';
    const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind3eGdzYWRzeWZsYnZ4a3R6Y2J3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY4ODEwOTAsImV4cCI6MjA5MjQ1NzA5MH0.7y-bJMnNFAYxHVPDDHY_dmhXld_MuU6ZyJDkXGuggwE';
    const sb = window.supabase.createClient(URL, KEY);

    let settings = {
      morning_price: '150,000', evening_price: '150,000', full_day_price: '250,000',
      weekend_morning_price: '200,000', weekend_evening_price: '200,000', weekend_full_day_price: '350,000',
      holiday_dates: '',
      gallery_images: '[]',
      morning_time: 'من 9:00 صباحاً إلى 5:00 مساءً',
      evening_time: 'من 6:00 مساءً إلى 2:00 ليلاً',
      full_day_time: 'من 10:00 صباحاً إلى 10:00 صباح اليوم التالي',
      payment_account: 'يرجى التواصل لمعرفة رقم الدفع',
      admin_whatsapp: '9647808860105',
      callmebot_apikey: '',
      telegram_bot_token: '',
      telegram_chat_id: '',
      farm_rules: '• الحفاظ على نظافة المزرعة والمسبح.\n• تثبيت الحجز يتم بعد تحويل نصف المبلغ.',
      admin_username: 'admin',
      admin_password: 'deenoor2026',
      recovery_code: ''
    };

    let debtsCache = [], vipCache = [], pendingRequests = [];
    const fmtIQD = n => Number(n || 0).toLocaleString('en-US') + ' د.ع.';
    const cleanPriceStr = p => String(p || '0').replace(/د\.ع\.?/g, '').trim();

    function normalizeIraqPhone(raw) {
      let ph = String(raw || '').replace(/\D/g, '');
      if (ph.startsWith('00964')) ph = ph.slice(2);
      else if (ph.startsWith('07')) ph = '964' + ph.slice(1);
      return ph;
    }

    function formatWithDayName(isoDate) {
      if (!isoDate) return '-';
      const parts = String(isoDate).slice(0, 10).split('-');
      if (parts.length !== 3) return isoDate;
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      const days = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
      const dayName = days[d.getDay()] || '';
      return dayName ? `${dayName} ${isoDate}` : isoDate;
    }

    function isSpecialDay(isoDate) {
      if (!isoDate) return false;
      const cleanIso = String(isoDate).slice(0, 10);
      const holidays = String(settings.holiday_dates || '')
        .split(/[\s,،]+/)
        .map(s => s.trim())
        .filter(Boolean);
      if (holidays.includes(cleanIso)) return true;

      const parts = cleanIso.split('-');
      if (parts.length !== 3) return false;
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      const dow = d.getDay();
      return dow === 4 || dow === 5 || dow === 6;
    }

    function getPricesForDate(isoDate) {
      const special = isSpecialDay(isoDate);
      return {
        isSpecial: special,
        morning: cleanPriceStr(special ? (settings.weekend_morning_price || settings.morning_price) : settings.morning_price),
        evening: cleanPriceStr(special ? (settings.weekend_evening_price || settings.evening_price) : settings.evening_price),
        full_day: cleanPriceStr(special ? (settings.weekend_full_day_price || settings.full_day_price) : settings.full_day_price)
      };
    }

    function compressImage(file, maxW = 1000, quality = 0.72) {
      return new Promise((resolve) => {
        if (!file || !file.type.startsWith('image/')) return resolve(file);
        const reader = new FileReader();
        reader.onload = (e) => {
          const img = new Image();
          img.onload = () => {
            let w = img.width, h = img.height;
            if (w > maxW) { h = Math.round((h * maxW) / w); w = maxW; }
            const canvas = document.createElement('canvas');
            canvas.width = w; canvas.height = h;
            canvas.getContext('2d').drawImage(img, 0, 0, w, h);
            canvas.toBlob((blob) => {
              resolve(blob ? new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }) : file);
            }, 'image/jpeg', quality);
          };
          img.src = e.target.result;
        };
        reader.readAsDataURL(file);
      });
    }

    async function loadSettings() {
      const { data } = await sb.from('farm_settings').select('*').eq('id', 1).single();
      if (data) settings = { ...settings, ...data };
      return settings;
    }

    async function sendWhatsAppAlert(textMsg) {
      await loadSettings();
      if (settings.telegram_bot_token && settings.telegram_chat_id) {
        const tgUrl = 'https://api.' + 'telegram.org/bot' + settings.telegram_bot_token.trim() + '/sendMessage';
        fetch(tgUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: settings.telegram_chat_id.trim(),
            text: textMsg
          })
        }).catch(() => {});
      }
      if (settings.callmebot_apikey && settings.admin_whatsapp) {
        const cleanPhone = normalizeIraqPhone(settings.admin_whatsapp);
        const apiUrl = 'https://api.' + 'callmebot.com' + '/whatsapp.php?phone=' + cleanPhone + '&text=' + encodeURIComponent(textMsg) + '&apikey=' + encodeURIComponent(settings.callmebot_apikey.trim());
        fetch(apiUrl, { mode: 'no-cors' }).catch(() => {});
      }
      return textMsg;
    }

    async function notifyAdminWhatsApp(req) {
      const dateWithDay = formatWithDayName(req.booking_date);
      const tag = isSpecialDay(req.booking_date) ? ' (يوم تفضيلي/عطلة)' : '';
      const text = `🌿 طلب حجز إلكتروني جديد - مزرعة دينور DeeNooR\n👤 الاسم: ${req.customer_name}\n📱 الهاتف: ${req.phone_number}\n📅 التاريخ: ${dateWithDay}${tag}\n⏰ الفترة: ${req.period}\n💰 العربون: ${fmtIQD(req.deposit_amount)}\n🧾 وصل الدفع: ${req.receipt_image_url || 'لا يوجد'}`;
      return await sendWhatsAppAlert(text);
    }

    async function openAdminLoginModal() {
      await loadSettings();
      document.getElementById('deenoor-login-modal')?.remove();

      let currentOtp = String(Math.floor(1000 + Math.random() * 9000));
      const hasBiometric = !!localStorage.getItem('deenoor_biometric_cred');

      const ov = document.createElement('div');
      ov.id = 'deenoor-login-modal';
      ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.72);z-index:99999;display:flex;align-items:center;justify-content:center;padding:15px;direction:rtl;font-family:Tahoma,Arial,sans-serif;';
      ov.innerHTML = `
        <div style="background:#fff;width:100%;max-width:420px;border-radius:16px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.35);">
          <div style="background:linear-gradient(135deg,#14532d,#166534);color:#fff;padding:16px 20px;display:flex;justify-content:space-between;align-items:center;">
            <div style="font-weight:bold;font-size:17px;">🔐 بوابة دخول إدارة مزرعة دينور</div>
            <button id="close-login-m" style="background:rgba(255,255,255,0.2);color:#fff;border:none;width:30px;height:30px;border-radius:8px;cursor:pointer;font-weight:bold;">×</button>
          </div>

          <div id="login-view-box" style="padding:20px;">
            <div style="margin-bottom:12px;">
              <label style="display:block;font-weight:bold;font-size:13px;margin-bottom:4px;">اسم المستخدم (Username):</label>
              <input type="text" id="adm-user" placeholder="أدخل اسم المستخدم" style="width:100%;box-sizing:border-box;padding:10px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:14px;" />
            </div>
            <div style="margin-bottom:12px;">
              <label style="display:block;font-weight:bold;font-size:13px;margin-bottom:4px;">كلمة المرور (Password):</label>
              <input type="password" id="adm-pass" placeholder="••••••••" style="width:100%;box-sizing:border-box;padding:10px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:14px;" />
            </div>
            <div style="margin-bottom:14px;background:#f8fafc;border:1px solid #e2e8f0;padding:10px;border-radius:8px;">
              <label style="display:block;font-weight:bold;font-size:13px;margin-bottom:6px;">🛡️ رمز التحقق الأمني: <span id="otp-display" style="background:#14532d;color:#fff;padding:2px 10px;border-radius:6px;letter-spacing:3px;font-size:15px;">${currentOtp}</span></label>
              <input type="text" id="adm-otp" placeholder="اكتب الرمز الظاهر أعلاه" maxlength="4" style="width:100%;box-sizing:border-box;padding:8px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:14px;text-align:center;letter-spacing:4px;" />
            </div>

            <button id="adm-login-submit" type="button" style="width:100%;padding:12px;background:#16a34a;color:#fff;border:none;border-radius:10px;font-size:15px;font-weight:bold;cursor:pointer;margin-bottom:10px;">🔓 تسجيل الدخول للإدارة</button>

            ${hasBiometric ? `<button id="adm-bio-btn" type="button" style="width:100%;padding:11px;background:#1e40af;color:#fff;border:none;border-radius:10px;font-size:14px;font-weight:bold;cursor:pointer;margin-bottom:10px;">👆 / 😊 الدخول ببصمة الوجه أو الإصبع</button>` : ''}

            <div style="text-align:center;margin-top:6px;">
              <button id="go-forgot-btn" type="button" style="background:none;border:none;color:#b45309;font-size:13px;font-weight:bold;cursor:pointer;text-decoration:underline;">🔑 نسيت كلمة المرور؟ استعادة الحساب</button>
            </div>
          </div>

          <div id="forgot-view-box" style="display:none;padding:20px;">
            <div style="font-weight:bold;color:#92400e;font-size:14px;margin-bottom:10px;">📲 استعادة كلمة المرور السرية</div>
            <p style="font-size:12px;color:#555;margin:0 0 12px;">يُرسل رمز الاستعادة سرياً في الخلفية إلى تليجرام / واتساب الإدارة دون إظهاره على الشاشة.</p>
            <button id="send-rec-code-btn" type="button" style="width:100%;padding:10px;background:#d97706;color:#fff;border:none;border-radius:8px;font-weight:bold;cursor:pointer;margin-bottom:12px;">📤 إرسال رمز الاستعادة سرياً لهاتف الإدارة</button>
            <div id="rec-wa-link-area" style="margin-bottom:10px;text-align:center;"></div>

            <div style="margin-bottom:10px;">
              <label style="display:block;font-weight:bold;font-size:12px;margin-bottom:3px;">رمز الاستعادة (6 أرقام):</label>
              <input type="text" id="rec-code-input" placeholder="أدخل الرمز المكون من 6 أرقام" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid #ccc;border-radius:6px;" />
            </div>
            <div style="margin-bottom:12px;">
              <label style="display:block;font-weight:bold;font-size:12px;margin-bottom:3px;">كلمة المرور الجديدة:</label>
              <input type="password" id="rec-new-pass" placeholder="اكتب كلمة المرور الجديدة" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid #ccc;border-radius:6px;" />
            </div>
            <button id="confirm-reset-btn" type="button" style="width:100%;padding:10px;background:#16a34a;color:#fff;border:none;border-radius:8px;font-weight:bold;cursor:pointer;margin-bottom:8px;">✅ حفظ كلمة المرور الجديدة</button>
            <button id="back-to-login-btn" type="button" style="width:100%;padding:8px;background:#f3f4f6;color:#333;border:none;border-radius:8px;font-size:12px;cursor:pointer;">↩ العودة لتسجيل الدخول</button>
          </div>
        </div>
      `;

      document.body.appendChild(ov);
      ov.onclick = (e) => { if (e.target === ov || e.target.id === 'close-login-m') ov.remove(); };

      document.getElementById('adm-login-submit').onclick = () => {
        const u = document.getElementById('adm-user').value.trim();
        const p = document.getElementById('adm-pass').value.trim();
        const o = document.getElementById('adm-otp').value.trim();

        if (o !== currentOtp) {
          alert('❌ رمز التحقق غير صحيح!');
          currentOtp = String(Math.floor(1000 + Math.random() * 9000));
          document.getElementById('otp-display').innerText = currentOtp;
          document.getElementById('adm-otp').value = '';
          return;
        }

        if (u === (settings.admin_username || 'admin') && p === (settings.admin_password || 'deenoor2026')) {
          sessionStorage.setItem('deenoor_admin_unlocked', '1');
          window.location.reload();
        } else {
          alert('❌ اسم المستخدم أو كلمة المرور غير صحيحة!');
        }
      };

      const bioBtn = document.getElementById('adm-bio-btn');
      if (bioBtn) {
        bioBtn.onclick = async () => {
          try {
            const challenge = new Uint8Array(32);
            window.crypto.getRandomValues(challenge);
            const credIdB64 = localStorage.getItem('deenoor_biometric_cred');
            const rawId = Uint8Array.from(atob(credIdB64), c => c.charCodeAt(0));
            const assertion = await navigator.credentials.get({
              publicKey: {
                challenge,
                allowCredentials: [{ id: rawId, type: 'public-key' }],
                userVerification: 'required',
                timeout: 60000
              }
            });
            if (assertion) {
              sessionStorage.setItem('deenoor_admin_unlocked', '1');
              window.location.reload();
            }
          } catch (err) {
            alert('⚠️ تعذر التحقق بالبصمة، يرجى الدخول باسم المستخدم وكلمة المرور.');
          }
        };
      }

      document.getElementById('go-forgot-btn').onclick = () => {
        document.getElementById('login-view-box').style.display = 'none';
        document.getElementById('forgot-view-box').style.display = 'block';
      };
      document.getElementById('back-to-login-btn').onclick = () => {
        document.getElementById('forgot-view-box').style.display = 'none';
        document.getElementById('login-view-box').style.display = 'block';
      };

      document.getElementById('send-rec-code-btn').onclick = async () => {
        await loadSettings();
        if (!settings.telegram_bot_token && !settings.callmebot_apikey) {
          document.getElementById('rec-wa-link-area').innerHTML = `
            <div style="font-size:12px;color:#b45309;font-weight:bold;background:#fffbeb;padding:8px;border-radius:6px;border:1px solid #fcd34d;">
              ⚠️ خدمة الإرسال التلقائي (تليجرام أو CallMeBot) غير مفعلة حالياً.<br/>
              يمكنك استعادة أو تغيير كلمة المرور من لوحة تحكم Supabase الخاصة بك (جدول farm_settings) بأمان تام.
            </div>
          `;
          return;
        }
        const code = String(Math.floor(100000 + Math.random() * 900000));
        await sb.from('farm_settings').update({ recovery_code: code }).eq('id', 1);
        settings.recovery_code = code;
        const msg = `🔐 رمز استعادة كلمة مرور إدارة مزرعة دينور هو: ${code}`;
        await sendWhatsAppAlert(msg);
        document.getElementById('rec-wa-link-area').innerHTML = `
          <div style="font-size:12px;color:#15803d;font-weight:bold;background:#f0fdf4;padding:8px;border-radius:6px;border:1px solid #bbf7d0;">
            ✅ تم إرسال رمز الاستعادة سرياً إلى تليجرام / واتساب الإدارة! تفقد رسائلك الآن.
          </div>
        `;
      };

      document.getElementById('confirm-reset-btn').onclick = async () => {
        const enteredCode = document.getElementById('rec-code-input').value.trim();
        const newPass = document.getElementById('rec-new-pass').value.trim();
        await loadSettings();
        if (!enteredCode || enteredCode !== settings.recovery_code) return alert('❌ رمز الاستعادة غير صحيح!');
        if (newPass.length < 4) return alert('⚠️ يرجى كتابة كلمة مرور جديدة من 4 أحرف على الأقل.');
        await sb.from('farm_settings').update({ admin_password: newPass, recovery_code: '' }).eq('id', 1);
        alert('✅ تم تغيير كلمة المرور بنجاح! يمكنك الآن تسجيل الدخول.');
        document.getElementById('back-to-login-btn').click();
      };
    }
    // واجهة الزبائن العامة (الفيديوهات + الصور Lightbox + الطقس التلقائي + التقويم)
    async function renderPublicBookingPortal() {
      await loadSettings();
      const root = document.getElementById('root');
      if (root) root.style.display = 'none';

      const { data: bookedData } = await sb.rpc('get_booked_slots');
      const bookedSlots = bookedData || [];

      const weatherMap = {};
      try {
        const wUrl = 'https://api.' + 'open-meteo.com';
        const wRes = await fetch(wUrl);
        const wJson = await wRes.json();
        if (wJson && wJson.daily && Array.isArray(wJson.daily.time)) {
          wJson.daily.time.forEach((dt, idx) => {
            const code = wJson.daily.weathercode[idx];
            const temp = Math.round(wJson.daily.temperature_2m_max[idx]);
            let icon = '☀️', label = 'صحو';
            if ([1, 2, 3, 45, 48].includes(code)) { icon = '⛅'; label = 'غائم'; }
            else if (code >= 51) { icon = '🌧️'; label = 'ممطر'; }
            weatherMap[dt] = { icon, label, temp };
          });
        }
      } catch (e) {}

      const portal = document.createElement('div');
      portal.id = 'deenoor-public-portal';
      portal.style.cssText = 'min-height:100vh;background:linear-gradient(180deg,#f0fdf4 0%,#ffffff 100%);font-family:Tahoma,Arial,sans-serif;direction:rtl;color:#111;padding-bottom:40px;';

      const todayObj = new Date();
      const todayISO = todayObj.toISOString().slice(0, 10);
      let viewYear = todayObj.getFullYear();
      let viewMonth = todayObj.getMonth();
      let selectedISO = todayISO;

      let galleryImgs = [];
      try {
        const parsed = JSON.parse(settings.gallery_images || '[]');
        if (Array.isArray(parsed)) galleryImgs = parsed;
      } catch (e) {}

      const isVideoUrl = u => /\.(mp4|webm|mov|ogg)(\?|$)/i.test(u) || /youtube\.com|youtu\.be|vimeo\.com/i.test(u);
      const getEmbedUrl = u => {
        const yt = u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
        if (yt) return 'https://www.' + 'youtube.com' + '/embed/' + yt[1] + '?autoplay=1';
        return u;
      };

      let galleryHtml = '';
      if (galleryImgs.length > 0) {
        galleryHtml = `
          <div style="background:#fff;border:1.5px solid #bbf7d0;border-radius:14px;padding:14px;margin-bottom:18px;box-shadow:0 4px 14px rgba(0,0,0,0.05);">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
              <div style="font-weight:bold;color:#14532d;font-size:15px;">📸🎬 جولة مصورة وفيديوهات مزرعة دينور DeeNooR (${galleryImgs.length}):</div>
              <button type="button" onclick="window._openGalleryViewer(0)" style="background:#16a34a;color:#fff;border:none;padding:5px 12px;border-radius:7px;font-size:12px;font-weight:bold;cursor:pointer;">🔍 تصفح بالحجم الكامل</button>
            </div>
            <div style="display:flex;gap:10px;overflow-x:auto;padding-bottom:6px;">
              ${galleryImgs.map((url, idx) => {
                if (isVideoUrl(url)) {
                  return `<div onclick="window._openGalleryViewer(${idx})" style="position:relative;width:170px;height:120px;border-radius:10px;border:1.5px solid #2563eb;cursor:pointer;flex-shrink:0;background:#0f172a;display:flex;align-items:center;justify-content:center;overflow:hidden;">
                    ${/\.(mp4|webm|mov|ogg)(\?|$)/i.test(url) ? `<video src="${url}#t=0.5" muted playsinline style="width:100%;height:100%;object-fit:cover;opacity:0.8;"></video>` : ''}
                    <div style="position:absolute;background:rgba(22,163,74,0.92);color:#fff;width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 4px 12px rgba(0,0,0,0.4);">▶</div>
                    <span style="position:absolute;bottom:5px;right:6px;background:rgba(0,0,0,0.7);color:#fff;font-size:10px;padding:2px 6px;border-radius:4px;">🎬 فيديو</span>
                  </div>`;
                }
                return `<img src="${url}" onclick="window._openGalleryViewer(${idx})" style="width:170px;height:120px;object-fit:cover;border-radius:10px;border:1.5px solid #86efac;cursor:pointer;flex-shrink:0;" />`;
              }).join('')}
            </div>
          </div>
        `;
      }

      window._openGalleryViewer = (startIndex = 0) => {
        if (!galleryImgs.length) return;
        document.getElementById('deenoor-lightbox')?.remove();
        let curIdx = startIndex;

        const lb = document.createElement('div');
        lb.id = 'deenoor-lightbox';
        lb.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.92);z-index:999999;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:15px;direction:rtl;user-select:none;';
        lb.innerHTML = `
          <div style="width:100%;max-width:900px;display:flex;justify-content:space-between;align-items:center;color:#fff;margin-bottom:10px;">
            <span id="lb-counter" style="font-weight:bold;font-size:15px;background:rgba(255,255,255,0.15);padding:4px 12px;border-radius:8px;"></span>
            <button id="lb-close" style="background:#dc2626;color:#fff;border:none;padding:6px 14px;border-radius:8px;font-weight:bold;cursor:pointer;font-size:14px;">✕ إغلاق</button>
          </div>
          <div style="position:relative;width:100%;max-width:900px;display:flex;align-items:center;justify-content:center;">
            <button id="lb-prev" style="position:absolute;right:8px;background:rgba(22,163,74,0.88);color:#fff;border:none;width:44px;height:44px;border-radius:50%;font-size:20px;font-weight:bold;cursor:pointer;z-index:2;">▶</button>
            <div id="lb-media-stage" style="width:100%;display:flex;align-items:center;justify-content:center;"></div>
            <button id="lb-next" style="position:absolute;left:8px;background:rgba(22,163,74,0.88);color:#fff;border:none;width:44px;height:44px;border-radius:50%;font-size:20px;font-weight:bold;cursor:pointer;z-index:2;">◀</button>
          </div>
          <div style="color:#d1d5db;font-size:12px;margin-top:10px;">اسحب يميناً أو يساراً للتنقل، أو استخدم أزرار الأسهم</div>
        `;
        document.body.appendChild(lb);

        const updateLb = () => {
          const itemUrl = galleryImgs[curIdx];
          const stage = document.getElementById('lb-media-stage');
          if (/youtube\.com|youtu\.be/i.test(itemUrl)) {
            stage.innerHTML = `<iframe src="${getEmbedUrl(itemUrl)}" style="width:92%;max-width:800px;height:65vh;border:none;border-radius:12px;" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
          } else if (isVideoUrl(itemUrl)) {
            stage.innerHTML = `<video src="${itemUrl}" controls autoplay playsinline style="max-width:100%;max-height:74vh;border-radius:12px;background:#000;"></video>`;
          } else {
            stage.innerHTML = `<img src="${itemUrl}" style="max-width:100%;max-height:74vh;border-radius:12px;object-fit:contain;box-shadow:0 10px 30px rgba(0,0,0,0.5);" />`;
          }
          document.getElementById('lb-counter').innerText = `${isVideoUrl(itemUrl) ? '🎬 فيديو' : '📸 صورة'} ${curIdx + 1} من ${galleryImgs.length}`;
        };
        const goNext = () => { curIdx = (curIdx + 1) % galleryImgs.length; updateLb(); };
        const goPrev = () => { curIdx = (curIdx - 1 + galleryImgs.length) % galleryImgs.length; updateLb(); };

        document.getElementById('lb-next').onclick = goNext;
        document.getElementById('lb-prev').onclick = goPrev;
        document.getElementById('lb-close').onclick = () => lb.remove();
        lb.onclick = (e) => { if (e.target === lb) lb.remove(); };

        let touchStartX = 0;
        const stageEl = document.getElementById('lb-media-stage');
        stageEl.addEventListener('touchstart', e => { touchStartX = e.changedTouches[0].screenX; }, { passive: true });
        stageEl.addEventListener('touchend', e => {
          const diff = e.changedTouches[0].screenX - touchStartX;
          if (Math.abs(diff) > 40) {
            if (diff > 0) goNext();
            else goPrev();
          }
        }, { passive: true });

        const keyHandler = (e) => {
          if (!document.getElementById('deenoor-lightbox')) return document.removeEventListener('keydown', keyHandler);
          if (e.key === 'ArrowLeft') goNext();
          else if (e.key === 'ArrowRight') goPrev();
          else if (e.key === 'Escape') lb.remove();
        };
        document.addEventListener('keydown', keyHandler);

        updateLb();
      };

      const mReg = cleanPriceStr(settings.morning_price);
      const mWknd = cleanPriceStr(settings.weekend_morning_price || settings.morning_price);
      const eReg = cleanPriceStr(settings.evening_price);
      const eWknd = cleanPriceStr(settings.weekend_evening_price || settings.evening_price);
      const fReg = cleanPriceStr(settings.full_day_price);
      const fWknd = cleanPriceStr(settings.weekend_full_day_price || settings.full_day_price);

      portal.innerHTML = `
        <div style="background:linear-gradient(135deg,#14532d,#166534);color:white;padding:18px 20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;box-shadow:0 4px 12px rgba(0,0,0,0.15);">
          <div>
            <h1 style="margin:0;font-size:22px;">🌿 مزرعة دينور DeeNooR ترحب بكم</h1>
            <p style="margin:4px 0 0;font-size:13px;opacity:0.9;">الاستعلام عن الأيام المتاحة وتثبيت الحجز الإلكتروني</p>
          </div>
          <button id="open-admin-login-btn" type="button" style="background:rgba(255,255,255,0.16);color:white;border:1px solid rgba(255,255,255,0.35);padding:7px 14px;border-radius:8px;cursor:pointer;font-size:13px;font-weight:bold;">🔐 الإدارة</button>
        </div>

        <div style="max-width:820px;margin:20px auto;padding:0 15px;">
          ${galleryHtml}

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin-bottom:18px;">
            <div style="background:#fff;border:1.5px solid #bbf7d0;border-radius:12px;padding:14px;text-align:center;box-shadow:0 2px 6px rgba(0,0,0,0.04);">
              <div style="font-weight:bold;color:#166534;font-size:16px;">☀️ الفترة الصباحية</div>
              <div style="font-size:14px;font-weight:bold;color:#111;margin-top:6px;">الأحد - الأربعاء: <span style="color:#15803d;">${mReg} د.ع.</span></div>
              <div style="font-size:13px;font-weight:bold;color:#b45309;margin:3px 0 6px;">الخميس - السبت والأعياد: ${mWknd} د.ع.</div>
              <div style="font-size:12px;color:#555;">${settings.morning_time}</div>
            </div>
            <div style="background:#fff;border:1.5px solid #bbf7d0;border-radius:12px;padding:14px;text-align:center;box-shadow:0 2px 6px rgba(0,0,0,0.04);">
              <div style="font-weight:bold;color:#166534;font-size:16px;">🌙 الفترة المسائية</div>
              <div style="font-size:14px;font-weight:bold;color:#111;margin-top:6px;">الأحد - الأربعاء: <span style="color:#15803d;">${eReg} د.ع.</span></div>
              <div style="font-size:13px;font-weight:bold;color:#b45309;margin:3px 0 6px;">الخميس - السبت والأعياد: ${eWknd} د.ع.</div>
              <div style="font-size:12px;color:#555;">${settings.evening_time}</div>
            </div>
            <div style="background:#fff;border:1.5px solid #bbf7d0;border-radius:12px;padding:14px;text-align:center;box-shadow:0 2px 6px rgba(0,0,0,0.04);">
              <div style="font-weight:bold;color:#166534;font-size:16px;">🌟 يوم كامل</div>
              <div style="font-size:14px;font-weight:bold;color:#111;margin-top:6px;">الأحد - الأربعاء: <span style="color:#15803d;">${fReg} د.ع.</span></div>
              <div style="font-size:13px;font-weight:bold;color:#b45309;margin:3px 0 6px;">الخميس - السبت والأعياد: ${fWknd} د.ع.</div>
              <div style="font-size:12px;color:#555;">${settings.full_day_time}</div>
            </div>
          </div>

          <div style="background:#fff;border-radius:14px;padding:18px;box-shadow:0 6px 20px rgba(0,0,0,0.07);border:1px solid #e5e7eb;margin-bottom:18px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
              <h2 style="margin:0;font-size:18px;color:#14532d;">📅 اضغط على اليوم المطلوب في التقويم</h2>
              <div style="display:flex;align-items:center;gap:8px;">
                <button type="button" id="cal-prev-m" style="background:#f3f4f6;border:1px solid #ccc;padding:5px 12px;border-radius:6px;cursor:pointer;font-weight:bold;">السابق ▶</button>
                <span id="cal-month-title" style="font-weight:bold;font-size:15px;min-width:130px;text-align:center;"></span>
                <button type="button" id="cal-next-m" style="background:#f3f4f6;border:1px solid #ccc;padding:5px 12px;border-radius:6px;cursor:pointer;font-weight:bold;">◀ التالي</button>
              </div>
            </div>

            <div style="display:flex;gap:12px;flex-wrap:wrap;font-size:12px;margin-bottom:10px;font-weight:bold;">
              <span style="color:#15803d;">🟢 متاح بالكامل</span>
              <span style="color:#b45309;">🟡 متاح فترة واحدة</span>
              <span style="color:#dc2626;">🔴 محجوز بالكامل</span>
              <span style="color:#b45309;">🌟 نهاية أسبوع / أعياد</span>
              <span style="color:#0369a1;">☀️ صحو | ⛅ غائم | 🌧️ ممطر</span>
            </div>

            <div id="pub-calendar-grid" style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;text-align:center;"></div>
          </div>

          <div style="background:#fff;border-radius:14px;padding:20px;box-shadow:0 6px 20px rgba(0,0,0,0.07);border:1px solid #e5e7eb;">
            <div id="pub-availability-box" style="padding:12px 14px;border-radius:10px;background:#f0fdf4;border:1.5px solid #16a34a;font-weight:bold;font-size:15px;color:#166534;margin-bottom:14px;"></div>

            <div style="background:#eff6ff;border:1.5px solid #93c5fd;border-radius:10px;padding:12px 15px;margin-bottom:16px;">
              <div style="font-weight:bold;color:#1e40af;font-size:14px;margin-bottom:4px;">💳 معلومات تحويل نصف مبلغ الحجز (العربون):</div>
              <div style="font-size:15px;font-weight:bold;color:#111;">${settings.payment_account}</div>
            </div>

            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-bottom:14px;">
              <div>
                <label style="display:block;font-weight:bold;font-size:13px;margin-bottom:4px;">الاسم الكامل للمستأجر *</label>
                <input type="text" id="pub-name" placeholder="اكتب اسمك الثلاثي" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #ccc;border-radius:8px;font-size:14px;" />
              </div>
              <div>
                <label style="display:block;font-weight:bold;font-size:13px;margin-bottom:4px;">رقم الهاتف (واتساب) *</label>
                <input type="tel" id="pub-phone" placeholder="07700000000" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #ccc;border-radius:8px;font-size:14px;" />
              </div>
              <div>
                <label style="display:block;font-weight:bold;font-size:13px;margin-bottom:4px;">الفترة المطلوبة *</label>
                <select id="pub-period" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #ccc;border-radius:8px;font-size:14px;background:#fff;">
                  <option value="صباحي">صباحي (${mReg} د.ع.)</option>
                  <option value="مسائي">مسائي (${eReg} د.ع.)</option>
                  <option value="يوم كامل">يوم كامل (${fReg} د.ع.)</option>
                </select>
              </div>
              <div>
                <label style="display:block;font-weight:bold;font-size:13px;margin-bottom:4px;">المبلغ المحوّل (نصف المبلغ) *</label>
                <input type="number" id="pub-deposit" placeholder="مثال: 75000" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #ccc;border-radius:8px;font-size:14px;" />
              </div>
            </div>

            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-bottom:14px;">
              <div style="border:1.5px dashed #16a34a;border-radius:10px;padding:10px;text-align:center;background:#f0fdf4;">
                <label for="pub-receipt-file" style="cursor:pointer;font-weight:bold;color:#166534;display:block;">🧾 إرفاق صورة وصل التحويل *</label>
                <input type="file" id="pub-receipt-file" accept="image/*" style="display:none;" />
                <div id="pub-receipt-status" style="font-size:12px;color:#555;margin-top:4px;">لم يتم اختيار صورة</div>
              </div>
              <div style="border:1.5px dashed #2563eb;border-radius:10px;padding:10px;text-align:center;background:#eff6ff;">
                <label for="pub-id-file" style="cursor:pointer;font-weight:bold;color:#1e40af;display:block;">🪪 إرفاق صورة الهوية *</label>
                <input type="file" id="pub-id-file" accept="image/*" style="display:none;" />
                <div id="pub-id-status" style="font-size:12px;color:#555;margin-top:4px;">لم يتم اختيار صورة</div>
              </div>
            </div>

            <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:13px;color:#78350f;white-space:pre-line;">
              <strong>📜 شروط وتعليمات المزرعة:</strong>\n${String(settings.farm_rules || '').replace(/\\n/g, '\n')}
            </div>

            <label style="display:flex;align-items:center;gap:8px;font-weight:bold;font-size:14px;margin-bottom:16px;cursor:pointer;">
              <input type="checkbox" id="pub-agree" style="width:18px;height:18px;" />
              <span>أوافق على شروط المزرعة وأؤكد صحة بيانات التحويل</span>
            </label>

            <button id="pub-submit-btn" type="button" style="width:100%;padding:13px;background:#16a34a;color:white;border:none;border-radius:10px;font-size:16px;font-weight:bold;cursor:pointer;">✅ إرسال وتثبيت طلب الحجز</button>
            <div id="pub-result-box" style="margin-top:14px;display:none;"></div>
          </div>
        </div>
      `;

      document.body.appendChild(portal);

      document.getElementById('open-admin-login-btn').onclick = openAdminLoginModal;

      const availBox = document.getElementById('pub-availability-box');
      const periodSelect = document.getElementById('pub-period');
      const submitBtn = document.getElementById('pub-submit-btn');

      function getDayBookingState(isoStr) {
        const periods = bookedSlots
          .filter(s => String(s.booking_date || s.date || '').slice(0, 10) === isoStr)
          .map(b => String(b.period || '').trim());
        const hasMorn = periods.some(p => p === 'morning' || p === 'صباحي' || p === 'maintenance_morning');
        const hasEve = periods.some(p => p === 'evening' || p === 'مسائي' || p === 'maintenance_evening');
        const hasFull = periods.some(p => p === 'fullDay' || p === 'full' || p === 'full_day' || p === 'يوم كامل' || p === 'maintenance_full_day' || p === 'maintenance') || (hasMorn && hasEve);
        return { hasFull, hasMorn, hasEve };
      }

      function updateSelectedDayUI(isoStr) {
        selectedISO = isoStr;
        const labelWithDay = formatWithDayName(isoStr);
        const st = getDayBookingState(isoStr);
        const dayPrices = getPricesForDate(isoStr);
        const specialBadge = dayPrices.isSpecial ? ' 🌟 [تسعيرة نهاية الأسبوع / الأعياد]' : '';
        const wInfo = weatherMap[isoStr] ? ` | الطقس: ${weatherMap[isoStr].icon} ${weatherMap[isoStr].label} (${weatherMap[isoStr].temp}°)` : '';

        periodSelect.options[0].text = `صباحي (${dayPrices.morning} د.ع.)`;
        periodSelect.options[1].text = `مسائي (${dayPrices.evening} د.ع.)`;
        periodSelect.options[2].text = `يوم كامل (${dayPrices.full_day} د.ع.)`;

        Array.from(periodSelect.options).forEach(opt => opt.disabled = false);

        if (st.hasFull) {
          availBox.style.background = '#fef2f2'; availBox.style.borderColor = '#dc2626'; availBox.style.color = '#b91c1c';
          availBox.innerText = `❌ عذراً، هذا التاريخ (${labelWithDay}) محجوز بالكامل ولا يمكن الحجز عليه`;
          submitBtn.style.background = '#dc2626';
          submitBtn.innerText = '⛔ هذا التاريخ محجوز مسبقاً (اضغط لاختيار يوم آخر)';
        } else if (st.hasMorn) {
          availBox.style.background = '#fffbeb'; availBox.style.borderColor = '#f59e0b'; availBox.style.color = '#b45309';
          availBox.innerText = `⚠️ (${labelWithDay})${specialBadge}${wInfo} — الصباحي محجوز، متاح: الفترة المسائية فقط`;
          periodSelect.options[0].disabled = true; periodSelect.options[2].disabled = true;
          periodSelect.value = 'مسائي';
          submitBtn.style.background = '#16a34a';
          submitBtn.innerText = '✅ إرسال وتثبيت طلب الحجز';
        } else if (st.hasEve) {
          availBox.style.background = '#fffbeb'; availBox.style.borderColor = '#f59e0b'; availBox.style.color = '#b45309';
          availBox.innerText = `⚠️ (${labelWithDay})${specialBadge}${wInfo} — المسائي محجوز، متاح: الفترة الصباحية فقط`;
          periodSelect.options[1].disabled = true; periodSelect.options[2].disabled = true;
          periodSelect.value = 'صباحي';
          submitBtn.style.background = '#16a34a';
          submitBtn.innerText = '✅ إرسال وتثبيت طلب الحجز';
        } else {
          availBox.style.background = '#f0fdf4'; availBox.style.borderColor = '#16a34a'; availBox.style.color = '#166534';
          availBox.innerText = `✅ (${labelWithDay})${specialBadge}${wInfo} — متاح بالكامل (صباحي / مسائي / يوم كامل)`;
          submitBtn.style.background = '#16a34a';
          submitBtn.innerText = '✅ إرسال وتثبيت طلب الحجز';
        }
        renderCalendarGrid();
      }

      function renderCalendarGrid() {
        const grid = document.getElementById('pub-calendar-grid');
        const titleEl = document.getElementById('cal-month-title');
        const monthNames = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
        titleEl.innerText = `${monthNames[viewMonth]} ${viewYear}`;

        const dayHeaders = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
        let html = dayHeaders.map(d => `<div style="font-weight:bold;font-size:12px;color:#374151;padding:6px 0;background:#f3f4f6;border-radius:6px;">${d}</div>`).join('');

        const firstDay = new Date(viewYear, viewMonth, 1).getDay();
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

        for (let i = 0; i < firstDay; i++) html += `<div></div>`;

        for (let day = 1; day <= daysInMonth; day++) {
          const mStr = String(viewMonth + 1).padStart(2, '0');
          const dStr = String(day).padStart(2, '0');
          const iso = `${viewYear}-${mStr}-${dStr}`;
          const isPast = iso < todayISO;
          const st = getDayBookingState(iso);
          const isSelected = iso === selectedISO;
          const special = isSpecialDay(iso);

          let bg = '#dcfce7', border = '#86efac', color = '#14532d', statusTxt = special ? 'متاح 🌟' : 'متاح';
          if (isPast) {
            bg = '#f3f4f6'; border = '#e5e7eb'; color = '#9ca3af'; statusTxt = 'منتهي';
          } else if (st.hasFull) {
            bg = '#fee2e2'; border = '#fca5a5'; color = '#991b1b'; statusTxt = 'محجوز';
          } else if (st.hasMorn || st.hasEve) {
            bg = '#fef3c7'; border = '#fcd34d'; color = '#92400e'; statusTxt = st.hasMorn ? 'متاح مسائي' : 'متاح صباحي';
          }

          if (isSelected) border = '2.5px solid #111827';

          html += `
            <div data-iso="${iso}" data-past="${isPast ? '1' : '0'}" style="background:${bg};border:${border};color:${color};border-radius:8px;padding:7px 2px;cursor:pointer;user-select:none;">
              <div style="display:flex;justify-content:space-between;align-items:center;padding:0 3px;">
                <span style="font-weight:bold;font-size:14px;">${day}</span>
                ${weatherMap[iso] ? `<span title="${weatherMap[iso].label}" style="font-size:11px;">${weatherMap[iso].icon}${weatherMap[iso].temp}°</span>` : ''}
              </div>
              <div style="font-size:10px;margin-top:2px;">${statusTxt}</div>
            </div>
          `;
        }

        grid.innerHTML = html;
        Array.from(grid.querySelectorAll('[data-iso]')).forEach(cell => {
          cell.onclick = () => {
            if (cell.dataset.past === '1') {
              alert(`⚠️ عذراً، هذا التاريخ (${formatWithDayName(cell.dataset.iso)}) قد انتهى، يرجى اختيار تاريخ قادم.`);
              return;
            }
            const st = getDayBookingState(cell.dataset.iso);
            if (st.hasFull) {
              alert(`❌ عذراً، هذا التاريخ (${formatWithDayName(cell.dataset.iso)}) محجوز بالكامل مسبقاً، يرجى اختيار يوم آخر متاح.`);
            }
            updateSelectedDayUI(cell.dataset.iso);
          };
        });
      }

      document.getElementById('cal-prev-m').onclick = () => { viewMonth--; if (viewMonth < 0) { viewMonth = 11; viewYear--; } renderCalendarGrid(); };
      document.getElementById('cal-next-m').onclick = () => { viewMonth++; if (viewMonth > 11) { viewMonth = 0; viewYear++; } renderCalendarGrid(); };

      updateSelectedDayUI(selectedISO);

      let receiptUrl = '', idUrl = '';
      async function uploadPublicFile(file, prefix, statusEl) {
        if (!file) return '';
        statusEl.innerText = '⏳ جاري ضغط ورفع الصورة...';
        const compressed = await compressImage(file);
        const fileName = `${prefix}_${Date.now()}.jpg`;
        const { error } = await sb.storage.from('farm-images').upload(fileName, compressed);
        if (error) { statusEl.innerText = '❌ فشل الرفع: ' + error.message; return ''; }
        const { data } = sb.storage.from('farm-images').getPublicUrl(fileName);
        statusEl.innerText = '✅ تم إرفاق الصورة بنجاح';
        return data.publicUrl;
      }

      document.getElementById('pub-receipt-file').addEventListener('change', async (e) => {
        receiptUrl = await uploadPublicFile(e.target.files[0], 'receipt', document.getElementById('pub-receipt-status'));
      });
      document.getElementById('pub-id-file').addEventListener('change', async (e) => {
        idUrl = await uploadPublicFile(e.target.files[0], 'pubid', document.getElementById('pub-id-status'));
      });

      submitBtn.addEventListener('click', async () => {
        const st = getDayBookingState(selectedISO);
        const period = periodSelect.value;
        if (st.hasFull || (period === 'صباحي' && st.hasMorn) || (period === 'مسائي' && st.hasEve) || (period === 'يوم كامل' && (st.hasMorn || st.hasEve))) {
          alert(`❌ عذراً، هذا التاريخ (${formatWithDayName(selectedISO)}) والفترة (${period}) محجوزان مسبقاً، يرجى اختيار موعد آخر!`);
          window.scrollTo({ top: 180, behavior: 'smooth' });
          return;
        }

        const name = document.getElementById('pub-name').value.trim();
        const phone = document.getElementById('pub-phone').value.trim();
        const deposit = Number(document.getElementById('pub-deposit').value || 0);
        const agreed = document.getElementById('pub-agree').checked;

        if (!name || !phone || !selectedISO || !deposit) return alert('يرجى ملء الاسم ورقم الهاتف ومبلغ التحويل');
        if (!receiptUrl) return alert('يرجى إرفاق صورة وصل تحويل نصف المبلغ');
        if (!agreed) return alert('يرجى الموافقة على شروط المزرعة أولاً');

        submitBtn.disabled = true; submitBtn.innerText = '⏳ جاري التحقق وإرسال الطلب...';

        const { data: liveSlots } = await sb.rpc('get_booked_slots');
        const liveTaken = (liveSlots || []).filter(s => String(s.booking_date || s.date || '').slice(0, 10) === selectedISO).map(b => String(b.period || '').trim());
        const liveMorn = liveTaken.some(p => p === 'morning' || p === 'صباحي' || p === 'maintenance_morning');
        const liveEve = liveTaken.some(p => p === 'evening' || p === 'مسائي' || p === 'maintenance_evening');
        const liveFull = liveTaken.some(p => p === 'fullDay' || p === 'full' || p === 'full_day' || p === 'يوم كامل' || p === 'maintenance_full_day' || p === 'maintenance') || (liveMorn && liveEve);

        const conflict = liveFull || (period === 'يوم كامل' && (liveMorn || liveEve)) || (period === 'صباحي' && liveMorn) || (period === 'مسائي' && liveEve);

        if (conflict) {
          submitBtn.disabled = false; submitBtn.innerText = '✅ إرسال وتثبيت طلب الحجز';
          return alert(`❌ عذراً، هذا التاريخ (${formatWithDayName(selectedISO)}) والفترة (${period}) محجوزان مسبقاً، يرجى اختيار موعد آخر!`);
        }

        const reqPayload = {
          customer_name: name, phone_number: phone, booking_date: selectedISO,
          period: period, deposit_amount: deposit, receipt_image_url: receiptUrl,
          identity_image_url: idUrl, status: 'pending'
        };

        const { error } = await sb.from('online_booking_requests').insert([reqPayload]);
        if (error) {
          submitBtn.disabled = false; submitBtn.innerText = '✅ إرسال وتثبيت طلب الحجز';
          return alert('❌ عذراً، هذا التاريخ محجوز مسبقاً أو تعذر إرسال الطلب.');
        }

        const waMsg = await notifyAdminWhatsApp(reqPayload);
        const adminPhone = normalizeIraqPhone(settings.admin_whatsapp);
        const waLink = 'https://' + 'wa.me/' + adminPhone + '?text=' + encodeURIComponent(waMsg);

        const resBox = document.getElementById('pub-result-box');
        resBox.style.display = 'block';
        resBox.innerHTML = `
          <div style="background:#f0fdf4;border:2px solid #16a34a;border-radius:10px;padding:16px;text-align:center;">
            <div style="font-size:17px;font-weight:bold;color:#14532d;margin-bottom:8px;">🎉 تم استلام طلب حجزك ليوم (${formatWithDayName(selectedISO)}) بنجاح!</div>
            <p style="font-size:13px;color:#333;margin-bottom:12px;">سيتم مراجعة وصل التحويل وتثبيت الحجز فوراً. اضغط الزر أدناه لإرسال إشعار تأكيد مباشر لإدارة المزرعة عبر واتساب:</p>
            <a href="${waLink}" target="_blank" style="display:inline-block;background:#16a34a;color:white;padding:10px 20px;border-radius:8px;text-decoration:none;font-weight:bold;">📲 تأكيد عبر واتساب الإدارة</a>
          </div>
        `;
        submitBtn.style.display = 'none';
      });
    }
    // =========================================================
    // التوجيه الذكي: هل الجلسة للإدارة أم للزبائن؟
    // =========================================================
    const isAdminUnlocked = sessionStorage.getItem('deenoor_admin_unlocked') === '1';

    if (!isAdminUnlocked) {
      document.title = 'مزرعة دينور DeeNooR ترحب بكم';
      renderPublicBookingPortal();
      return;
    }

    // =========================================================
    // لوحة تحكم الإدارة (الفيديوهات + تليجرام + واتساب + التقارير)
    // =========================================================
    loadSettings();

    async function refreshAnalytics() {
      const [bRes, rRes] = await Promise.all([
        sb.from('bookings').select('*').order('date', { ascending: false }),
        sb.from('online_booking_requests').select('*').eq('status', 'pending').order('id', { ascending: false })
      ]);

      pendingRequests = rRes.data || [];
      const data = bRes.data || [];

      debtsCache = data.filter(row => {
        const name = (row.customer_name || '').trim();
        if (!name || name === 'صيانة') return false;
        const rem = Number(row.remaining_amount);
        const calc = Number(row.total_amount || 0) - Number(row.paid_amount || 0);
        row._rem = !isNaN(rem) ? rem : calc;
        return row._rem > 0;
      });

      const map = new Map();
      data.forEach(row => {
        const name = (row.customer_name || '').trim();
        const phone = (row.phone_number || '').replace(/\s+/g, '');
        if (!name || name === 'صيانة') return;
        const key = phone.length >= 7 ? phone : name;
        if (!map.has(key)) map.set(key, { customer_name: name, phone_number: row.phone_number || '', visits: 0, total_paid: 0, last_date: row.date || '-' });
        const e = map.get(key);
        e.visits += 1; e.total_paid += Number(row.paid_amount || 0);
        if (name.length > e.customer_name.length) e.customer_name = name;
        if (!e.phone_number && row.phone_number) e.phone_number = row.phone_number;
        if (row.date && (e.last_date === '-' || row.date > e.last_date)) e.last_date = row.date;
      });
      vipCache = Array.from(map.values()).filter(c => c.visits >= 2).sort((a, b) => b.visits - a.visits);

      const bReq = document.getElementById('req-nav-badge');
      if (bReq) { bReq.innerText = pendingRequests.length; bReq.style.display = pendingRequests.length > 0 ? 'inline-flex' : 'none'; }
      const bDebt = document.getElementById('debts-nav-badge');
      if (bDebt) { bDebt.innerText = debtsCache.length; bDebt.style.display = debtsCache.length > 0 ? 'inline-flex' : 'none'; }
      const bVip = document.getElementById('vip-nav-badge');
      if (bVip) { bVip.innerText = vipCache.length; bVip.style.display = vipCache.length > 0 ? 'inline-flex' : 'none'; }
    }

    function injectAdminTopButtons() {
      const logoutEl = Array.from(document.querySelectorAll('button')).find(el => el.innerText && el.innerText.includes('تسجيل الخروج'));
      if (!logoutEl || !logoutEl.parentElement || document.getElementById('farm-admin-bar')) return;

      const bar = document.createElement('div');
      bar.id = 'farm-admin-bar';
      bar.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;margin-left:8px;';

      bar.innerHTML = `
        <button id="btn-public-view" type="button" style="padding:5px 10px;border-radius:7px;border:1.5px solid #16a34a;background:#f0fdf4;color:#15803d;font-weight:bold;font-size:12px;cursor:pointer;">🔒 خروج لصفحة الزبائن</button>
        <button id="btn-online-reqs" type="button" style="padding:5px 10px;border-radius:7px;border:1.5px solid #2563eb;background:#eff6ff;color:#1d4ed8;font-weight:bold;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;">📩 طلبات النت <span id="req-nav-badge" style="display:none;background:#2563eb;color:#fff;padding:1px 6px;border-radius:99px;font-size:11px;">0</span></button>
        <button id="btn-debts-open" type="button" style="padding:5px 10px;border-radius:7px;border:1.5px solid #dc2626;background:#fef2f2;color:#b91c1c;font-weight:bold;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;">🔔 الديون <span id="debts-nav-badge" style="display:none;background:#dc2626;color:#fff;padding:1px 6px;border-radius:99px;font-size:11px;">0</span></button>
        <button id="btn-vip-open" type="button" style="padding:5px 10px;border-radius:7px;border:1.5px solid #d97706;background:#fffbeb;color:#b45309;font-weight:bold;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;">⭐ VIP <span id="vip-nav-badge" style="display:none;background:#d97706;color:#fff;padding:1px 6px;border-radius:99px;font-size:11px;">0</span></button>
        <button id="btn-campaign-open" type="button" style="padding:5px 10px;border-radius:7px;border:1.5px solid #059669;background:#ecfdf5;color:#047857;font-weight:bold;font-size:12px;cursor:pointer;">📢 حملة دعائية</button>
        <button id="btn-settings-open" type="button" style="padding:5px 11px;border-radius:7px;border:1.5px solid #374151;background:#e5e7eb;color:#111827;font-weight:bold;font-size:12px;cursor:pointer;">⚙️ الضبط والأمان</button>
      `;

      logoutEl.parentElement.insertBefore(bar, logoutEl.parentElement.firstChild);

      document.getElementById('btn-public-view').onclick = () => {
        sessionStorage.removeItem('deenoor_admin_unlocked');
        window.location.href = window.location.pathname;
      };
      document.getElementById('btn-online-reqs').onclick = openOnlineRequestsModal;
      document.getElementById('btn-debts-open').onclick = openDebtsModal;
      document.getElementById('btn-vip-open').onclick = openVipModal;
      document.getElementById('btn-campaign-open').onclick = openCampaignModal;
      document.getElementById('btn-settings-open').onclick = openSettingsModal;

      refreshAnalytics();
    }

    async function openSettingsModal() {
      await loadSettings();
      const overlay = createBaseModal('⚙️ إعدادات المزرعة والأسعار التفضيلية والمعرض والأمان', '#1f2937');
      const body = overlay.querySelector('.m-body');
      body.innerHTML = `
        <div style="background:#fef3c7;border:1px solid #f59e0b;border-radius:8px;padding:10px;margin-bottom:12px;">
          <div style="font-weight:bold;color:#92400e;font-size:13px;margin-bottom:8px;">🔐 إعدادات دخول الإدارة والبصمة:</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px;margin-bottom:8px;">
            <div><label>اسم المستخدم (Username):</label><input id="set-adm-u" dir="ltr" value="${settings.admin_username || 'admin'}" style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #ccc;border-radius:6px;"></div>
            <div><label>كلمة المرور (Password):</label><input id="set-adm-p" dir="ltr" value="${settings.admin_password || 'deenoor2026'}" style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #ccc;border-radius:6px;"></div>
          </div>
          <button id="register-bio-btn" type="button" style="background:#1e40af;color:#fff;border:none;padding:7px 14px;border-radius:6px;font-size:12px;font-weight:bold;cursor:pointer;">👆 / 😊 تفعيل بصمة الوجه أو الإصبع لهذا الجهاز</button>
        </div>

        <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:10px;margin-bottom:12px;">
          <div style="font-weight:bold;color:#14532d;font-size:13px;margin-bottom:8px;">📅 أسعار الأيام العادية (الأحد – الأربعاء) — اكتب الرقم فقط:</div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;font-size:13px;">
            <div><label>صباحي عادي:</label><input id="set-mp" value="${cleanPriceStr(settings.morning_price)}" style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #ccc;border-radius:6px;"></div>
            <div><label>مسائي عادي:</label><input id="set-ep" value="${cleanPriceStr(settings.evening_price)}" style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #ccc;border-radius:6px;"></div>
            <div><label>يوم كامل عادي:</label><input id="set-fp" value="${cleanPriceStr(settings.full_day_price)}" style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #ccc;border-radius:6px;"></div>
          </div>
        </div>

        <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:8px;padding:10px;margin-bottom:12px;">
          <div style="font-weight:bold;color:#b45309;font-size:13px;margin-bottom:8px;">🌟 الأسعار التفضيلية (الخميس، الجمعة، السبت + الأعياد):</div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;font-size:13px;margin-bottom:8px;">
            <div><label>صباحي تفضيلي:</label><input id="set-wmp" value="${cleanPriceStr(settings.weekend_morning_price || settings.morning_price)}" style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #ccc;border-radius:6px;"></div>
            <div><label>مسائي تفضيلي:</label><input id="set-wep" value="${cleanPriceStr(settings.weekend_evening_price || settings.evening_price)}" style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #ccc;border-radius:6px;"></div>
            <div><label>يوم كامل تفضيلي:</label><input id="set-wfp" value="${cleanPriceStr(settings.weekend_full_day_price || settings.full_day_price)}" style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #ccc;border-radius:6px;"></div>
          </div>
          <div>
            <label style="font-size:12px;font-weight:bold;">🎉 تواريخ الأعياد والمناسبات الإضافية (افصل بينها بفاصلة):</label>
            <input id="set-holidays" dir="ltr" value="${settings.holiday_dates || ''}" placeholder="2026-12-31, 2027-03-30" style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #ccc;border-radius:6px;margin-top:3px;">
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;font-size:13px;margin-bottom:10px;">
          <div><label>وقت الصباحي:</label><input id="set-mt" value="${settings.morning_time}" style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #ccc;border-radius:6px;"></div>
          <div><label>وقت المسائي:</label><input id="set-et" value="${settings.evening_time}" style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #ccc;border-radius:6px;"></div>
          <div><label>وقت اليوم الكامل:</label><input id="set-ft" value="${settings.full_day_time}" style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #ccc;border-radius:6px;"></div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:13px;">
          <div style="grid-column:1/-1;"><label>رقم الماستر كارد / زين كاش:</label><input id="set-pay" value="${settings.payment_account}" style="width:100%;box-sizing:border-box;padding:7px;border:1px solid #ccc;border-radius:6px;"></div>
          <div><label>رقم واتساب الإدارة:</label><input id="set-wa" dir="ltr" value="${settings.admin_whatsapp}" style="width:100%;box-sizing:border-box;padding:7px;border:1px solid #ccc;border-radius:6px;"></div>
          <div><label>رمز CallMeBot API (واتساب):</label><input id="set-api" dir="ltr" value="${settings.callmebot_apikey || ''}" placeholder="اختياري" style="width:100%;box-sizing:border-box;padding:7px;border:1px solid #ccc;border-radius:6px;"></div>
          <div><label>🤖 توكن بوت تليجرام (Bot Token):</label><input id="set-tg-token" dir="ltr" value="${settings.telegram_bot_token || ''}" placeholder="123456:ABC-DEF..." style="width:100%;box-sizing:border-box;padding:7px;border:1px solid #ccc;border-radius:6px;"></div>
          <div><label>🆔 رقم حساب تليجرام (Chat ID):</label><input id="set-tg-chat" dir="ltr" value="${settings.telegram_chat_id || ''}" placeholder="مثال: 277830619" style="width:100%;box-sizing:border-box;padding:7px;border:1px solid #ccc;border-radius:6px;"></div>
          <div style="grid-column:1/-1;"><button id="test-tg-btn" type="button" style="background:#0284c7;color:#fff;border:none;padding:7px 14px;border-radius:6px;font-size:12px;font-weight:bold;cursor:pointer;">🧪 اختبار إرسال رسالة لتليجرام الآن</button> <span id="test-tg-res" style="font-size:12px;font-weight:bold;margin-right:6px;"></span></div>
          <div style="grid-column:1/-1;"><label>شروط المزرعة العامة:</label><textarea id="set-rules" rows="3" style="width:100%;box-sizing:border-box;padding:7px;border:1px solid #ccc;border-radius:6px;">${String(settings.farm_rules || '').replace(/\\n/g, '\n')}</textarea></div>
        </div>

        <div style="background:#eff6ff;border:1px solid #93c5fd;border-radius:8px;padding:10px;margin-top:12px;">
          <div style="font-weight:bold;color:#1e40af;font-size:13px;margin-bottom:8px;">🖼️🎬 صور وفيديوهات المزرعة المعروضة للزبائن:</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px;">
            <label for="upload-gallery-inp" style="display:inline-block;background:#2563eb;color:#fff;padding:7px 14px;border-radius:6px;font-size:12px;font-weight:bold;cursor:pointer;">➕ رفع صور أو فيديو (MP4)</label>
            <input type="file" id="upload-gallery-inp" accept="image/*,video/mp4,video/webm,video/quicktime" multiple style="display:none;">
            <button id="add-video-url-btn" type="button" style="background:#0f766e;color:#fff;border:none;padding:7px 12px;border-radius:6px;font-size:12px;font-weight:bold;cursor:pointer;">🔗 إضافة رابط فيديو يوتيوب</button>
          </div>
          <span id="gallery-up-status" style="font-size:12px;color:#1e40af;display:block;margin-bottom:6px;"></span>
          <div id="admin-gallery-list" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;"></div>
        </div>

        <button id="save-settings-btn" style="margin-top:14px;width:100%;padding:10px;background:#16a34a;color:#fff;border:none;border-radius:8px;font-weight:bold;cursor:pointer;">💾 حفظ جميع الإعدادات فوراً</button>
      `;

      document.getElementById('test-tg-btn').onclick = async () => {
        const tok = document.getElementById('set-tg-token').value.trim();
        const cid = document.getElementById('set-tg-chat').value.trim();
        const resEl = document.getElementById('test-tg-res');
        if (!tok || !cid) return alert('⚠️ يرجى إدخال Bot Token و Chat ID أولاً');
        resEl.innerText = '⏳ جاري الاختبار...';
        try {
          const r = await fetch('https://api.' + 'telegram.org/bot' + tok + '/sendMessage', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: cid, text: '✅ نجح ربط بوت مزرعة دينور DeeNooR بنجاح!' })
          });
          const j = await r.json();
          if (j.ok) {
            resEl.style.color = '#15803d';
            resEl.innerText = '✅ وصلت الرسالة لتليجرام بنجاح! اضغط حفظ بالأسفل.';
          } else {
            resEl.style.color = '#dc2626';
            resEl.innerText = '❌ خطأ: ' + (j.description || 'تأكد من التوكن والآيدي');
          }
        } catch (e) {
          resEl.style.color = '#dc2626';
          resEl.innerText = '❌ تعذر الاتصال بتليجرام';
        }
      };

      let galleryArr = [];
      try { galleryArr = JSON.parse(settings.gallery_images || '[]'); } catch (e) { galleryArr = []; }
      if (!Array.isArray(galleryArr)) galleryArr = [];

      const isVid = u => /\.(mp4|webm|mov|ogg)(\?|$)/i.test(u) || /youtube\.com|youtu\.be/i.test(u);

      const renderAdminGallery = () => {
        const listEl = document.getElementById('admin-gallery-list');
        if (!listEl) return;
        listEl.innerHTML = galleryArr.map((url, idx) => `
          <div style="position:relative;width:85px;height:65px;border-radius:6px;overflow:hidden;border:1px solid #ccc;background:#0f172a;display:flex;align-items:center;justify-content:center;">
            ${isVid(url) ? `<span style="color:#fff;font-size:11px;font-weight:bold;">🎬 فيديو</span>` : `<img src="${url}" style="width:100%;height:100%;object-fit:cover;">`}
            <button type="button" data-del-idx="${idx}" style="position:absolute;top:2px;right:2px;background:#dc2626;color:#fff;border:none;border-radius:4px;font-size:11px;padding:1px 5px;cursor:pointer;font-weight:bold;">×</button>
          </div>
        `).join('') || '<span style="font-size:12px;color:#666;">لا توجد صور أو فيديوهات مضافة بعد.</span>';

        Array.from(listEl.querySelectorAll('[data-del-idx]')).forEach(btn => {
          btn.onclick = async () => {
            galleryArr.splice(Number(btn.dataset.delIdx), 1);
            const jsonStr = JSON.stringify(galleryArr);
            await sb.from('farm_settings').update({ gallery_images: jsonStr }).eq('id', 1);
            settings.gallery_images = jsonStr;
            renderAdminGallery();
          };
        });
      };
      renderAdminGallery();

      document.getElementById('add-video-url-btn').onclick = async () => {
        const vUrl = prompt('الصق رابط فيديو اليوتيوب أو رابط الفيديو المباشر (MP4):');
        if (!vUrl || !vUrl.trim().startsWith('http')) return;
        galleryArr.push(vUrl.trim());
        const jsonStr = JSON.stringify(galleryArr);
        await sb.from('farm_settings').update({ gallery_images: jsonStr }).eq('id', 1);
        settings.gallery_images = jsonStr;
        renderAdminGallery();
      };

      document.getElementById('upload-gallery-inp').onchange = async (e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        const stEl = document.getElementById('gallery-up-status');
        stEl.innerText = `⏳ جاري رفع ${files.length} ملف...`;
        for (const f of files) {
          if (f.type.startsWith('video/')) {
            if (f.size > 25 * 1024 * 1024) {
              alert(`⚠️ حجم الفيديو (${f.name}) أكبر من 25 ميجا؛ يفضل قصه أو رفعه على يوتيوب ولصق رابطه لتوفير المساحة.`);
              continue;
            }
            const ext = (f.name.split('.').pop() || 'mp4').toLowerCase();
            const fn = `video_${Date.now()}_${Math.floor(Math.random() * 999)}.${ext}`;
            const { error } = await sb.storage.from('farm-images').upload(fn, f, { contentType: f.type });
            if (!error) {
              const { data } = sb.storage.from('farm-images').getPublicUrl(fn);
              galleryArr.push(data.publicUrl);
            }
          } else {
            const comp = await compressImage(f, 1100, 0.78);
            const fn = `gallery_${Date.now()}_${Math.floor(Math.random() * 999)}.jpg`;
            const { error } = await sb.storage.from('farm-images').upload(fn, comp);
            if (!error) {
              const { data } = sb.storage.from('farm-images').getPublicUrl(fn);
              galleryArr.push(data.publicUrl);
            }
          }
        }
        const jsonStr = JSON.stringify(galleryArr);
        await sb.from('farm_settings').update({ gallery_images: jsonStr }).eq('id', 1);
        settings.gallery_images = jsonStr;
        stEl.innerText = '✅ تم حفظ الصور والفيديوهات في واجهة الزبائن!';
        renderAdminGallery();
      };

      document.getElementById('register-bio-btn').onclick = async () => {
        try {
          if (!window.PublicKeyCredential) return alert('⚠️ هذا المتصفح لا يدعم البصمة.');
          const challenge = new Uint8Array(32);
          window.crypto.getRandomValues(challenge);
          const userId = new Uint8Array(16);
          window.crypto.getRandomValues(userId);
          const cred = await navigator.credentials.create({
            publicKey: {
              challenge,
              rp: { name: 'مزرعة دينور DeeNooR' },
              user: { id: userId, name: 'admin@deenoor', displayName: 'إدارة مزرعة دينور' },
              pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
              authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
              timeout: 60000
            }
          });
          if (cred && cred.rawId) {
            const b64 = btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
            localStorage.setItem('deenoor_biometric_cred', b64);
            alert('✅ تم تسجيل بصمة الوجه / الإصبع لهذا الجهاز بنجاح!');
          }
        } catch (err) {
          alert('⚠️ تعذر تفعيل البصمة على هذا الجهاز: ' + err.message);
        }
      };

      document.getElementById('save-settings-btn').onclick = async () => {
        const updated = {
          admin_username: document.getElementById('set-adm-u').value.trim() || 'admin',
          admin_password: document.getElementById('set-adm-p').value.trim() || 'deenoor2026',
          morning_price: cleanPriceStr(document.getElementById('set-mp').value),
          evening_price: cleanPriceStr(document.getElementById('set-ep').value),
          full_day_price: cleanPriceStr(document.getElementById('set-fp').value),
          weekend_morning_price: cleanPriceStr(document.getElementById('set-wmp').value),
          weekend_evening_price: cleanPriceStr(document.getElementById('set-wep').value),
          weekend_full_day_price: cleanPriceStr(document.getElementById('set-wfp').value),
          holiday_dates: document.getElementById('set-holidays').value.trim(),
          morning_time: document.getElementById('set-mt').value,
          evening_time: document.getElementById('set-et').value,
          full_day_time: document.getElementById('set-ft').value,
          payment_account: document.getElementById('set-pay').value,
          admin_whatsapp: normalizeIraqPhone(document.getElementById('set-wa').value),
          callmebot_apikey: document.getElementById('set-api').value.trim(),
          telegram_bot_token: document.getElementById('set-tg-token').value.trim(),
          telegram_chat_id: document.getElementById('set-tg-chat').value.trim(),
          farm_rules: document.getElementById('set-rules').value
        };
        await sb.from('farm_settings').update(updated).eq('id', 1);
        settings = { ...settings, ...updated };
        alert('✅ تم حفظ جميع الإعدادات بنجاح!');
        overlay.remove();
      };
    }

    async function openOnlineRequestsModal() {
      await refreshAnalytics();
      await loadSettings();
      const overlay = createBaseModal('📩 طلبات الحجز الإلكتروني الواردة من الإنترنت', '#1d4ed8');
      const body = overlay.querySelector('.m-body');
      if (pendingRequests.length === 0) {
        body.innerHTML = '<div style="text-align:center;padding:30px;color:#666;">لا توجد طلبات حجز معلقة حالياً.</div>';
        return;
      }

      body.innerHTML = pendingRequests.map(r => {
        const dayPrices = getPricesForDate(r.booking_date);
        const defaultPriceStr = r.period === 'صباحي' ? dayPrices.morning : (r.period === 'مسائي' ? dayPrices.evening : dayPrices.full_day);
        const defaultTotal = Number(String(defaultPriceStr).replace(/,/g, '')) || (Number(r.deposit_amount || 0) * 2);
        const defaultPaid = Number(r.deposit_amount || 0);
        const dateWithDay = formatWithDayName(r.booking_date);
        const specialTag = dayPrices.isSpecial ? ' 🌟 (يوم تفضيلي/عيد)' : '';

        return `
          <div id="req-card-${r.id}" style="border:1.5px solid #93c5fd;border-radius:12px;padding:14px;margin-bottom:14px;background:#eff6ff;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
              <div style="font-weight:bold;font-size:16px;color:#1e3a8a;">👤 ${r.customer_name} — 📱 ${r.phone_number}</div>
              <div style="background:#dbeafe;color:#1e40af;padding:4px 10px;border-radius:6px;font-size:13px;font-weight:bold;">📅 ${dateWithDay}${specialTag} | ⏰ ${r.period}</div>
            </div>

            <div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
              ${r.receipt_image_url ? `<a href="${r.receipt_image_url}" target="_blank" style="background:#fff;border:1px solid #16a34a;padding:5px 12px;border-radius:6px;text-decoration:none;color:#15803d;font-size:12px;font-weight:bold;">🧾 معاينة وصل الدفع</a>` : ''}
              ${r.identity_image_url ? `<a href="${r.identity_image_url}" target="_blank" style="background:#fff;border:1px solid #2563eb;padding:5px 12px;border-radius:6px;text-decoration:none;color:#1d4ed8;font-size:12px;font-weight:bold;">🪪 معاينة الهوية</a>` : ''}
              <button type="button" onclick="window._toggleEditReq(${r.id})" style="background:#f59e0b;color:#fff;border:none;padding:5px 12px;border-radius:6px;font-size:12px;font-weight:bold;cursor:pointer;">✏️ تعديل السعر (${fmtIQD(defaultTotal)}) / إضافة شروط</button>
            </div>

            <div id="req-edit-panel-${r.id}" style="display:none;background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:12px;margin-bottom:10px;font-size:13px;">
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:8px;">
                <div>
                  <label style="display:block;font-weight:bold;margin-bottom:3px;">السعر الكلي (د.ع.):</label>
                  <input type="number" id="req-total-${r.id}" value="${defaultTotal}" style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #ccc;border-radius:6px;" />
                </div>
                <div>
                  <label style="display:block;font-weight:bold;margin-bottom:3px;">المدفوع / العربون:</label>
                  <input type="number" id="req-paid-${r.id}" value="${defaultPaid}" style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #ccc;border-radius:6px;" />
                </div>
                <div>
                  <label style="display:block;font-weight:bold;margin-bottom:3px;">العنوان / المنطقة:</label>
                  <input type="text" id="req-addr-${r.id}" value="${r.notes || 'حجز إلكتروني'}" style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #ccc;border-radius:6px;" />
                </div>
              </div>
              <div>
                <label style="display:block;font-weight:bold;margin-bottom:3px;">📝 شروط إضافية أو ملاحظات خاصة بهذا الحجز:</label>
                <textarea id="req-notes-${r.id}" rows="2" placeholder="اكتب أي شروط خاصة أو ملاحظات اتفاق مع الزبون..." style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #ccc;border-radius:6px;font-family:inherit;">حجز إلكتروني معتمد</textarea>
              </div>
            </div>

            <div style="display:flex;gap:8px;">
              <button type="button" onclick="window._approveReq(${r.id})" style="background:#16a34a;color:#fff;border:none;padding:8px 16px;border-radius:8px;font-weight:bold;cursor:pointer;font-size:13px;">✅ اعتماد وتثبيت في التقويم</button>
              <button type="button" onclick="window._rejectReq(${r.id})" style="background:#dc2626;color:#fff;border:none;padding:8px 14px;border-radius:8px;font-weight:bold;cursor:pointer;font-size:13px;">❌ رفض</button>
            </div>
          </div>
        `;
      }).join('');
    }
    window._toggleEditReq = (reqId) => {
      const panel = document.getElementById(`req-edit-panel-${reqId}`);
      if (panel) panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    };

    window._approveReq = async (reqId) => {
      const req = pendingRequests.find(x => x.id === reqId);
      if (!req) return;
      const pMap = { 'صباحي': 'morning', 'مسائي': 'evening', 'يوم كامل': 'fullDay' };
      const dbPeriod = pMap[req.period] || req.period;

      const { data: existingBookings } = await sb.from('bookings')
        .select('id, period')
        .eq('date', req.booking_date);

      if (existingBookings && existingBookings.length > 0) {
        const takenPeriods = existingBookings.map(b => b.period);
        const isConflict =
          takenPeriods.includes('fullDay') ||
          takenPeriods.includes('full') ||
          takenPeriods.includes('full_day') ||
          dbPeriod === 'fullDay' ||
          takenPeriods.includes(dbPeriod);

        if (isConflict) {
          alert(`❌ عذراً، هذا التاريخ (${formatWithDayName(req.booking_date)}) والفترة (${req.period}) محجوزان مسبقاً في التقويم!`);
          return;
        }
      }

      const dayPrices = getPricesForDate(req.booking_date);
      const fallbackPriceStr = req.period === 'صباحي' ? dayPrices.morning : (req.period === 'مسائي' ? dayPrices.evening : dayPrices.full_day);
      const fallbackTotal = Number(String(fallbackPriceStr).replace(/,/g, '')) || (Number(req.deposit_amount || 0) * 2);

      const totalInput = document.getElementById(`req-total-${reqId}`);
      const paidInput = document.getElementById(`req-paid-${reqId}`);
      const addrInput = document.getElementById(`req-addr-${reqId}`);
      const notesInput = document.getElementById(`req-notes-${reqId}`);

      const totalNum = totalInput ? Number(totalInput.value || 0) : fallbackTotal;
      const paidNum = paidInput ? Number(paidInput.value || 0) : Number(req.deposit_amount || 0);
      const remNum = Math.max(0, totalNum - paidNum);
      const addressVal = (addrInput && addrInput.value.trim()) ? addrInput.value.trim() : 'حجز إلكتروني - مزرعة دينور';
      const notesVal = (notesInput && notesInput.value.trim()) ? notesInput.value.trim() : 'حجز إلكتروني معتمد';

      const { error } = await sb.from('bookings').insert([{
        customer_name: req.customer_name,
        phone_number: req.phone_number,
        address: addressVal,
        date: req.booking_date,
        period: dbPeriod,
        total_amount: totalNum,
        paid_amount: paidNum,
        remaining_amount: remNum,
        notes: notesVal
      }]);

      if (error) {
        alert(`❌ تعذر تثبيت الحجز: ${error.message}`);
        return;
      }

      const parts = req.booking_date.split('-');
      const dmy = parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : req.booking_date;
      await sb.from('tenant_images').insert([{
        customer_name: req.customer_name, phone_number: req.phone_number,
        booking_date: dmy, period: req.period,
        image_url: req.identity_image_url || '', other_document_url: req.receipt_image_url || ''
      }]);

      await sb.from('online_booking_requests').update({ status: 'approved' }).eq('id', reqId);
      alert(`✅ تم تثبيت الحجز ليوم (${formatWithDayName(req.booking_date)}) في التقويم بنجاح!`);
      window.location.reload();
    };

    window._rejectReq = async (reqId) => {
      if (!confirm('رفض وحذف هذا الطلب؟')) return;
      await sb.from('online_booking_requests').delete().eq('id', reqId);
      document.getElementById('farm-generic-modal')?.remove();
      refreshAnalytics();
    };

    async function openCampaignModal() {
      const { data } = await sb.from('bookings').select('customer_name, phone_number').order('id', { ascending: false });
      const uniqueMap = new Map();
      (data || []).forEach(row => {
        const name = (row.customer_name || '').trim();
        const wa = normalizeIraqPhone(row.phone_number);
        if (!name || name === 'صيانة' || wa.length < 10) return;
        if (!uniqueMap.has(wa)) {
          uniqueMap.set(wa, { customer_name: name, phone: wa });
        } else if (name.length > uniqueMap.get(wa).customer_name.length) {
          uniqueMap.get(wa).customer_name = name;
        }
      });

      const customers = Array.from(uniqueMap.values());
      const sentSet = new Set();

      const overlay = createBaseModal(`📢 حملة دعائية خاصة لجميع الزبائن (${customers.length} رقم فريد)`, '#047857');
      const body = overlay.querySelector('.m-body');

      body.innerHTML = `
        <div style="background:#ecfdf5;border:1px solid #6ee7b7;border-radius:8px;padding:10px;margin-bottom:12px;font-size:12px;color:#065f46;">
          🔒 <strong>خصوصية 100%:</strong> تُرسل الرسائل كمحادثات فردية خاصة لكل زبون على حدة دون أي كروب مشترك ودون أن يرى أحد أرقام الآخرين.
        </div>

        <label style="display:block;font-weight:bold;font-size:13px;margin-bottom:4px;">نص الرسالة الدعائية (استخدم {الاسم} لإدراج اسم كل زبون تلقائياً):</label>
        <textarea id="camp-msg-text" rows="3" style="width:100%;box-sizing:border-box;padding:9px;border:1.5px solid #10b981;border-radius:8px;margin-bottom:10px;font-family:inherit;">مرحباً {الاسم} 🌿، يسعدنا دعوتكم لزيارة مزرعة دينور DeeNooR والاستمتاع بأجوائنا العائلية المميزة. للحجز والاستعلام المباشر: https://vercel.app ✨</textarea>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
          <button id="camp-next-btn" type="button" style="flex:1;background:#16a34a;color:#fff;border:none;padding:10px 14px;border-radius:8px;font-weight:bold;cursor:pointer;font-size:13px;">🚀 إرسال للزبون التالي (0 / ${customers.length})</button>
          <button id="camp-vcf-btn" type="button" style="background:#1e40af;color:#fff;border:none;padding:10px 14px;border-radius:8px;font-weight:bold;cursor:pointer;font-size:13px;">📥 تنزيل ملف جهات اتصال (VCF) للبث الجماعي</button>
        </div>

        <div id="camp-list-container" style="max-height:320px;overflow-y:auto;border:1px solid #e5e7eb;border-radius:8px;"></div>
      `;

      const renderCustomerRows = () => {
        const tpl = document.getElementById('camp-msg-text').value;
        const container = document.getElementById('camp-list-container');
        container.innerHTML = customers.map((c, idx) => {
          const isSent = sentSet.has(c.phone);
          const msg = tpl.replace(/\{الاسم\}/g, c.customer_name);
          const href = 'https://' + 'wa.me/' + c.phone + '?text=' + encodeURIComponent(msg);
          return `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border-bottom:1px solid #f3f4f6;background:${isSent ? '#f0fdf4' : '#fff'};">
              <div>
                <span style="font-weight:bold;font-size:13px;">${idx + 1}. ${c.customer_name}</span>
                <span style="color:#6b7280;font-size:12px;margin-right:6px;">(${c.phone})</span>
              </div>
              <a href="${href}" target="_blank" data-wa="${c.phone}" class="camp-send-link" style="background:${isSent ? '#6b7280' : '#16a34a'};color:#fff;padding:5px 12px;border-radius:6px;text-decoration:none;font-size:12px;font-weight:bold;">
                ${isSent ? '✅ تم الإرسال' : '💬 إرسال خاص'}
              </a>
            </div>
          `;
        }).join('') || '<div style="padding:20px;text-align:center;color:#666;">لا توجد أرقام زبائن مسجلة بعد.</div>';

        document.getElementById('camp-next-btn').innerText = `🚀 إرسال للزبون التالي (${sentSet.size} / ${customers.length})`;

        Array.from(container.querySelectorAll('.camp-send-link')).forEach(a => {
          a.onclick = () => {
            sentSet.add(a.dataset.wa);
            setTimeout(renderCustomerRows, 300);
          };
        });
      };

      document.getElementById('camp-msg-text').oninput = renderCustomerRows;
      renderCustomerRows();

      document.getElementById('camp-next-btn').onclick = () => {
        const nextCust = customers.find(c => !sentSet.has(c.phone));
        if (!nextCust) return alert('🎉 تم الإرسال لجميع الزبائن في القائمة بنجاح!');
        sentSet.add(nextCust.phone);
        const tpl = document.getElementById('camp-msg-text').value;
        const msg = tpl.replace(/\{الاسم\}/g, nextCust.customer_name);
        const href = 'https://' + 'wa.me/' + nextCust.phone + '?text=' + encodeURIComponent(msg);
        window.open(href, '_blank');
        renderCustomerRows();
      };

      document.getElementById('camp-vcf-btn').onclick = () => {
        if (!customers.length) return alert('⚠️ لا توجد أرقام زبائن مسجلة للتنزيل بعد.');
        const vcfLines = customers.map(c =>
          `BEGIN:VCARD\r\nVERSION:3.0\r\nFN:دينور - ${c.customer_name}\r\nTEL;TYPE=CELL:+${c.phone}\r\nEND:VCARD`
        ).join('\r\n');
        const dataUri = 'data:text/vcard;charset=utf-8,' + encodeURIComponent(vcfLines);
        const a = document.createElement('a');
        a.setAttribute('href', dataUri);
        a.setAttribute('download', 'DeeNooR_Customers.vcf');
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        alert(`✅ تم تنزيل ملف جهات الاتصال (${customers.length} زبون) باسم DeeNooR_Customers.vcf!`);
      };
    }

    async function openDebtsModal() {
      await refreshAnalytics();
      const overlay = createBaseModal('🔔 سجل الديون والمبالغ المتبقية بذمة العملاء', '#b91c1c');
      const body = overlay.querySelector('.m-body');
      const total = debtsCache.reduce((s, x) => s + x._rem, 0);
      body.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;background:#fef2f2;padding:10px;border-radius:8px;margin-bottom:10px;font-weight:bold;">
          <span>الإجمالي: <span style="color:#dc2626;">${fmtIQD(total)}</span> (${debtsCache.length} حجوزات)</span>
          <button id="do-print-debts" style="background:#b91c1c;color:#fff;border:none;padding:6px 12px;border-radius:6px;cursor:pointer;font-weight:bold;">🖨️ طباعة الكشف</button>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:13px;text-align:right;">
          <tr style="background:#f3f4f6;"><th style="padding:8px;">العميل</th><th style="padding:8px;">التاريخ</th><th style="padding:8px;">المتبقي</th><th style="padding:8px;">واتساب</th></tr>
          ${debtsCache.map(d => {
            const wa = normalizeIraqPhone(d.phone_number);
            const dLabel = formatWithDayName(d.date);
            const msg = `مرحباً ${d.customer_name}، تذكير بالمبلغ المتبقي (${fmtIQD(d._rem)}) عن حجز مزرعة دينور بتاريخ ${dLabel}.`;
            const waHref = 'https://' + 'wa.me/' + wa + '?text=' + encodeURIComponent(msg);
            return `<tr style="border-bottom:1px solid #eee;">
              <td style="padding:8px;font-weight:bold;">${d.customer_name}</td>
              <td style="padding:8px;">${dLabel}</td>
              <td style="padding:8px;color:#dc2626;font-weight:bold;">${fmtIQD(d._rem)}</td>
              <td style="padding:8px;">${wa ? `<a href="${waHref}" target="_blank" style="background:#16a34a;color:#fff;padding:4px 8px;border-radius:5px;text-decoration:none;font-size:12px;">💬 تذكير</a>` : '-'}</td>
            </tr>`;
          }).join('')}
        </table>
      `;
      document.getElementById('do-print-debts').onclick = () => window.print();
    }

    async function openVipModal() {
      await refreshAnalytics();
      const overlay = createBaseModal('⭐ قائمة عملاء VIP والرسائل الترويجية', '#b45309');
      const body = overlay.querySelector('.m-body');
      body.innerHTML = `
        <textarea id="vip-msg-box" rows="2" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid #fcd34d;border-radius:8px;margin-bottom:10px;font-family:inherit;">مرحباً {الاسم} ⭐، بصفتكم من عملاء VIP في مزرعة دينور DeeNooR، يسعدنا دعوتكم لزيارتنا مجدداً مع خصم خاص لزبائننا الدائمين 🌿</textarea>
        <div id="vip-rows"></div>
      `;
      const renderRows = () => {
        const tpl = document.getElementById('vip-msg-box').value;
        document.getElementById('vip-rows').innerHTML = vipCache.map(v => {
          const wa = normalizeIraqPhone(v.phone_number);
          const link = 'https://' + 'wa.me/' + wa + '?text=' + encodeURIComponent(tpl.replace(/\{الاسم\}/g, v.customer_name));
          return `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px;border-bottom:1px solid #fef3c7;">
            <div><strong>⭐ ${v.customer_name}</strong> <span style="color:#b45309;font-size:12px;">(${v.visits} زيارات)</span></div>
            ${wa ? `<a href="${link}" target="_blank" style="background:#16a34a;color:#fff;padding:5px 10px;border-radius:6px;text-decoration:none;font-size:12px;font-weight:bold;">📣 إرسال عرض</a>` : ''}
          </div>`;
        }).join('') || '<div style="text-align:center;color:#666;">لا يوجد عملاء بأكثر من زيارة بعد</div>';
      };
      document.getElementById('vip-msg-box').oninput = renderRows;
      renderRows();
    }

    function createBaseModal(title, color) {
      document.getElementById('farm-generic-modal')?.remove();
      const ov = document.createElement('div');
      ov.id = 'farm-generic-modal';
      ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:99995;display:flex;align-items:center;justify-content:center;padding:15px;direction:rtl;font-family:inherit;';
      ov.innerHTML = `
        <div style="background:#fff;width:100%;max-width:780px;max-height:88vh;border-radius:12px;overflow:hidden;display:flex;flex-direction:column;">
          <div style="background:${color};color:#fff;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;font-weight:bold;">
            <span>${title}</span>
            <button id="close-gen-m" style="background:rgba(255,255,255,0.2);color:#fff;border:none;width:28px;height:28px;border-radius:6px;cursor:pointer;font-weight:bold;">×</button>
          </div>
          <div class="m-body" style="padding:16px;overflow-y:auto;flex:1;"></div>
        </div>
      `;
      document.body.appendChild(ov);
      ov.onclick = (e) => { if (e.target === ov || e.target.id === 'close-gen-m') ov.remove(); };
      return ov;
    }

    async function injectArchiveToolsInDataTab() {
      if (!(document.body.innerText || '').includes('إدارة البيانات') || document.getElementById('deenoor-archive-box')) return;
      const target = Array.from(document.querySelectorAll('h2, h3, div')).find(el => el.children.length === 0 && el.innerText && el.innerText.includes('تصدير البيانات'));
      if (!target || !target.parentElement) return;

      const box = document.createElement('div');
      box.id = 'deenoor-archive-box';
      box.style.cssText = 'margin-top:20px;padding:16px;border:2px solid #16a34a;border-radius:12px;background:#f0fdf4;text-align:right;';
      box.innerHTML = `
        <h3 style="margin:0 0 8px;color:#14532d;font-size:17px;">📦 الأرشفة الذكية بالأشهر الأقدم وحماية المساحة السحابية</h3>
        <p style="font-size:13px;color:#333;margin:0 0 12px;">يُحافظ النظام تلقائياً على أحدث شهرين في السحابة، ويتيح لك تصدير الأشهر الأقدم مع صورها لقراءتها من جهازك بدون إنترنت أو سحابة ثم تفريغها.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px;">
          <select id="arch-month-select" style="padding:8px 12px;border:1.5px solid #16a34a;border-radius:8px;font-size:14px;background:#fff;"><option>جاري تحميل الأشهر...</option></select>
          <button id="arch-export-btn" type="button" style="background:#16a34a;color:#fff;border:none;padding:9px 16px;border-radius:8px;font-weight:bold;cursor:pointer;">⬇️ تنزيل أرشيف الشهر (مع الصور)</button>
          <label for="arch-local-file" style="background:#2563eb;color:#fff;padding:9px 16px;border-radius:8px;font-weight:bold;cursor:pointer;">📂 قراءة أرشيف من الجهاز (بدون سحابة)</label>
          <input type="file" id="arch-local-file" accept=".json" style="display:none;" />
        </div>
        <div id="arch-delete-zone" style="display:none;background:#fef2f2;border:1px solid #fecaca;padding:10px;border-radius:8px;margin-top:10px;">
          <span style="font-size:13px;color:#991b1b;font-weight:bold;">⚠️ لتفريغ هذا الشهر من السحابة بعد تنزيل النسخة، اكتب كلمة (حذف): </span>
          <input id="arch-confirm-word" placeholder="حذف" style="padding:5px 8px;border:1px solid #dc2626;border-radius:6px;width:80px;" />
          <button id="arch-delete-btn" type="button" style="background:#dc2626;color:#fff;border:none;padding:6px 14px;border-radius:6px;font-weight:bold;cursor:pointer;">🗑️ حذف الشهر من السحابة</button>
        </div>
      `;
      target.parentElement.parentElement.appendChild(box);

      const { data: allB } = await sb.from('bookings').select('date').order('date', { ascending: true });
      const monthsSet = new Set((allB || []).map(x => String(x.date || '').slice(0, 7)).filter(m => m.length === 7));
      const allMonths = Array.from(monthsSet).sort();
      const archivableMonths = allMonths.length > 2 ? allMonths.slice(0, allMonths.length - 2) : allMonths;

      const sel = document.getElementById('arch-month-select');
      sel.innerHTML = archivableMonths.length
        ? archivableMonths.map(m => `<option value="${m}">شهر ${m} (الأقدم)</option>`).join('')
        : '<option value="">لا توجد أشهر قديمة للتفريغ حالياً</option>';

      document.getElementById('arch-export-btn').onclick = async () => {
        const m = sel.value;
        if (!m) return alert('لا يوجد شهر محدد');
        const btn = document.getElementById('arch-export-btn');
        btn.innerText = '⏳ جاري تجميع البيانات والصور...';

        const { data: bData } = await sb.from('bookings').select('*').gte('date', `${m}-01`).lte('date', `${m}-31`);
        const { data: iData } = await sb.from('tenant_images').select('*');
        const mParts = m.split('-');
        const monthImages = (iData || []).filter(img => (img.booking_date || '').endsWith(`-${mParts[1]}-${mParts[0]}`));

        for (const imgRec of monthImages) {
          for (const field of ['image_url', 'other_document_url']) {
            if (imgRec[field] && imgRec[field].startsWith('http')) {
              try {
                const resp = await fetch(imgRec[field]);
                const blob = await resp.blob();
                imgRec[field + '_offline'] = await new Promise(res => {
                  const r = new FileReader(); r.onloadend = () => res(r.result); r.readAsDataURL(blob);
                });
              } catch (e) {}
            }
          }
        }

        const backupObj = { farm: 'DeeNooR', month: m, exported_at: new Date().toISOString(), bookings: bData || [], images: monthImages };
        const blob = new Blob([JSON.stringify(backupObj)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `DeeNooR_Archive_${m}.json`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => document.body.removeChild(a), 1000);

        btn.innerText = '✅ تم تنزيل الأرشيف بنجاح';
        if (allMonths.length > 2) document.getElementById('arch-delete-zone').style.display = 'block';
      };

      document.getElementById('arch-delete-btn').onclick = async () => {
        const m = sel.value;
        if (document.getElementById('arch-confirm-word').value.trim() !== 'حذف') return alert('يرجى كتابة كلمة (حذف) للتأكيد');
        await sb.from('bookings').delete().gte('date', `${m}-01`).lte('date', `${m}-31`);
        alert(`✅ تم تفريغ حجوزات شهر ${m} من السحابة لتوفير المساحة!`);
        window.location.reload();
      };

      document.getElementById('arch-local-file').onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          try {
            const parsed = JSON.parse(ev.target.result);
            const ov = createBaseModal(`📂 أرشيف محلي من الجهاز — شهر ${parsed.month || ''}`, '#1e40af');
            const b = ov.querySelector('.m-body');
            b.innerHTML = `<div style="margin-bottom:10px;font-weight:bold;color:#1e40af;">عدد الحجوزات المؤرشفة: ${(parsed.bookings || []).length} (تُقرأ من جهازك مباشرة دون السحابة)</div>` +
              (parsed.bookings || []).map(bk => {
                const imgs = (parsed.images || []).filter(im => im.customer_name === bk.customer_name);
                return `<div style="border:1px solid #ddd;border-radius:8px;padding:10px;margin-bottom:8px;">
                  <div><strong>${bk.customer_name}</strong> | 📱 ${bk.phone_number || '-'} | 📅 ${formatWithDayName(bk.date)} | 💰 المدفوع: ${fmtIQD(bk.paid_amount)}</div>
                  <div style="display:flex;gap:8px;margin-top:6px;">
                    ${imgs.map(im => `
                      ${im.image_url_offline ? `<img src="${im.image_url_offline}" style="width:70px;height:70px;object-fit:cover;border-radius:6px;border:1px solid #ccc;">` : ''}
                      ${im.other_document_url_offline ? `<img src="${im.other_document_url_offline}" style="width:70px;height:70px;object-fit:cover;border-radius:6px;border:1px solid #ccc;">` : ''}
                    `).join('')}
                  </div>
                </div>`;
              }).join('');
          } catch (err) { alert('ملف الأرشيف غير صالح'); }
        };
        reader.readAsText(file);
      };
    }

    async function injectFinancialReportsInAccountsTab() {
      const pageTxt = document.body.innerText || '';
      if (!pageTxt.includes('المصاريف الشهرية') || document.getElementById('deenoor-finance-report')) return;

      const hostContainer = Array.from(document.querySelectorAll('div')).find(
        el => el.innerText && el.innerText.includes('المصاريف الشهرية') && el.offsetWidth > 500 && el.offsetHeight < 500
      )?.parentElement;
      if (!hostContainer) return;

      const wrap = document.createElement('div');
      wrap.id = 'deenoor-finance-report';
      wrap.style.cssText = 'margin-top:24px;padding:20px;background:#fff;border:2px solid #16a34a;border-radius:14px;box-shadow:0 6px 20px rgba(0,0,0,0.06);direction:rtl;font-family:inherit;';
      wrap.innerHTML = `<div style="text-align:center;padding:20px;color:#166534;font-weight:bold;">⏳ جاري تحليل البيانات المالية والحجوزات...</div>`;
      hostContainer.appendChild(wrap);

      const [{ data: allBookings }, { data: allExpenses }] = await Promise.all([
        sb.from('bookings').select('*').order('date', { ascending: true }),
        sb.from('expenses').select('*').order('date', { ascending: true })
      ]);

      const bookings = (allBookings || []).filter(b => (b.customer_name || '').trim() !== 'صيانة');
      const expenses = allExpenses || [];

      const yearsSet = new Set([new Date().getFullYear().toString()]);
      bookings.forEach(b => { if (b.date) yearsSet.add(String(b.date).slice(0, 4)); });
      expenses.forEach(e => { if (e.date) yearsSet.add(String(e.date).slice(0, 4)); });
      const yearsList = Array.from(yearsSet).sort().reverse();

      const renderReportForYear = (selectedYear) => {
        const yrBookings = bookings.filter(b => String(b.date || '').startsWith(selectedYear));
        const yrExpenses = expenses.filter(e => String(e.date || '').startsWith(selectedYear));

        const periodsStats = {
          morning: { label: '☀️ الفترة الصباحية', count: 0, total: 0, paid: 0 },
          evening: { label: '🌙 الفترة المسائية', count: 0, total: 0, paid: 0 },
          fullDay: { label: '🌟 اليوم الكامل', count: 0, total: 0, paid: 0 }
        };

        yrBookings.forEach(b => {
          const p = b.period === 'morning' || b.period === 'صباحي' ? 'morning'
                  : (b.period === 'evening' || b.period === 'مسائي' ? 'evening' : 'fullDay');
          periodsStats[p].count += 1;
          periodsStats[p].total += Number(b.total_amount || 0);
          periodsStats[p].paid += Number(b.paid_amount || 0);
        });

        const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
        const dayCounts = [0, 0, 0, 0, 0, 0, 0];
        yrBookings.forEach(b => {
          if (!b.date) return;
          const pts = String(b.date).slice(0, 10).split('-');
          if (pts.length === 3) {
            const d = new Date(Number(pts[0]), Number(pts[1]) - 1, Number(pts[2]));
            dayCounts[d.getDay()] += 1;
          }
        });
        let topDayIdx = 0;
        dayCounts.forEach((c, idx) => { if (c > dayCounts[topDayIdx]) topDayIdx = idx; });

        const monthNames = ['كانون الثاني (1)', 'شباط (2)', 'آذار (3)', 'نيسان (4)', 'أيار (5)', 'حزيران (6)', 'تموز (7)', 'آب (8)', 'أيلول (9)', 'تشرين الأول (10)', 'تشرين الثاني (11)', 'كانون الأول (12)'];
        let totalYrPaid = 0, totalYrRem = 0, totalYrExp = 0;

        const monthlyRowsHtml = monthNames.map((mName, idx) => {
          const mPrefix = `${selectedYear}-${String(idx + 1).padStart(2, '0')}`;
          const mB = yrBookings.filter(b => String(b.date || '').startsWith(mPrefix));
          const mE = yrExpenses.filter(e => String(e.date || '').startsWith(mPrefix));

          const mPaid = mB.reduce((s, x) => s + Number(x.paid_amount || 0), 0);
          const mRem = mB.reduce((s, x) => s + Math.max(0, Number(x.total_amount || 0) - Number(x.paid_amount || 0)), 0);
          const mExp = mE.reduce((s, x) => s + Number(x.amount || x.cost || 0), 0);
          const mNet = mPaid - mExp;

          totalYrPaid += mPaid;
          totalYrRem += mRem;
          totalYrExp += mExp;

          return `
            <tr style="border-bottom:1px solid #e5e7eb;background:${mB.length > 0 || mE.length > 0 ? '#fff' : '#f9fafb'};">
              <td style="padding:8px;font-weight:bold;">${mName}</td>
              <td style="padding:8px;text-align:center;">${mB.length}</td>
              <td style="padding:8px;color:#15803d;font-weight:bold;">${fmtIQD(mPaid)}</td>
              <td style="padding:8px;color:#d97706;">${fmtIQD(mRem)}</td>
              <td style="padding:8px;color:#dc2626;">${fmtIQD(mExp)}</td>
              <td style="padding:8px;font-weight:bold;color:${mNet >= 0 ? '#14532d' : '#b91c1c'};">${fmtIQD(mNet)}</td>
            </tr>
          `;
        }).join('');

        const totalYrNet = totalYrPaid - totalYrExp;
        const collectionRate = (totalYrPaid + totalYrRem) > 0 ? Math.round((totalYrPaid / (totalYrPaid + totalYrRem)) * 100) : 100;

        wrap.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;border-bottom:2px solid #e5e7eb;padding-bottom:12px;margin-bottom:16px;">
            <div>
              <h3 style="margin:0;color:#14532d;font-size:18px;">📊 التقرير المالي التحليلي الشامل — مزرعة دينور DeeNooR</h3>
              <p style="margin:3px 0 0;font-size:12px;color:#555;">تحليل الأرباح الصافية، أداء الفترات، ونسبة التحصيل المالي لعام ${selectedYear}</p>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <select id="fin-rep-year" style="padding:7px 12px;border:1.5px solid #16a34a;border-radius:8px;font-weight:bold;font-size:14px;background:#f0fdf4;">
                ${yearsList.map(y => `<option value="${y}" ${y === selectedYear ? 'selected' : ''}>سنة ${y}</option>`).join('')}
              </select>
              <button id="fin-print-btn" type="button" style="background:#14532d;color:#fff;border:none;padding:8px 16px;border-radius:8px;font-weight:bold;cursor:pointer;font-size:13px;">🖨️ طباعة التقرير المالي</button>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:18px;">
            <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:12px;text-align:center;">
              <div style="font-size:12px;color:#166534;font-weight:bold;">عدد حجوزات السنة</div>
              <div style="font-size:20px;font-weight:bold;color:#14532d;margin-top:4px;">${yrBookings.length} حجز</div>
            </div>
            <div style="background:#eff6ff;border:1px solid #93c5fd;border-radius:10px;padding:12px;text-align:center;">
              <div style="font-size:12px;color:#1e40af;font-weight:bold;">نسبة تحصيل المبالغ</div>
              <div style="font-size:20px;font-weight:bold;color:#1e3a8a;margin-top:4px;">${collectionRate}%</div>
            </div>
            <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:10px;padding:12px;text-align:center;">
              <div style="font-size:12px;color:#b45309;font-weight:bold;">أكثر يوم طلباً</div>
              <div style="font-size:18px;font-weight:bold;color:#92400e;margin-top:4px;">${yrBookings.length > 0 ? `${dayNames[topDayIdx]} (${dayCounts[topDayIdx]})` : '-'}</div>
            </div>
            <div style="background:#f0fdf4;border:1.5px solid #16a34a;border-radius:10px;padding:12px;text-align:center;">
              <div style="font-size:12px;color:#166534;font-weight:bold;">صافي الربح السنوي المحصّل</div>
              <div style="font-size:18px;font-weight:bold;color:${totalYrNet >= 0 ? '#15803d' : '#dc2626'};margin-top:4px;">${fmtIQD(totalYrNet)}</div>
            </div>
          </div>

          <h4 style="margin:0 0 8px;color:#1f2937;font-size:15px;">⏱️ تحليل الإيرادات حسب الفترة:</h4>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin-bottom:18px;">
            ${Object.values(periodsStats).map(st => `
              <div style="border:1px solid #e5e7eb;border-radius:10px;padding:12px;background:#f8fafc;">
                <div style="font-weight:bold;font-size:14px;color:#111;">${st.label}</div>
                <div style="font-size:13px;color:#374151;margin-top:4px;">عدد الحجوزات: <strong>${st.count}</strong></div>
                <div style="font-size:13px;color:#15803d;margin-top:2px;">المقبوض: <strong>${fmtIQD(st.paid)}</strong></div>
              </div>
            `).join('')}
          </div>

          <h4 style="margin:0 0 8px;color:#1f2937;font-size:15px;">📅 كشف المقارنة الشهرية لعام ${selectedYear}:</h4>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:13px;text-align:right;">
              <thead>
                <tr style="background:#14532d;color:#fff;">
                  <th style="padding:9px;">الشهر</th>
                  <th style="padding:9px;text-align:center;">الحجوزات</th>
                  <th style="padding:9px;">المدفوع المحصّل</th>
                  <th style="padding:9px;">المتبقي (الذمم)</th>
                  <th style="padding:9px;">المصاريف</th>
                  <th style="padding:9px;">صافي الربح</th>
                </tr>
              </thead>
              <tbody>
                ${monthlyRowsHtml}
                <tr style="background:#f0fdf4;font-weight:bold;border-top:2px solid #16a34a;">
                  <td style="padding:10px;">المجموع السنوي الكلي</td>
                  <td style="padding:10px;text-align:center;">${yrBookings.length}</td>
                  <td style="padding:10px;color:#15803d;">${fmtIQD(totalYrPaid)}</td>
                  <td style="padding:10px;color:#d97706;">${fmtIQD(totalYrRem)}</td>
                  <td style="padding:10px;color:#dc2626;">${fmtIQD(totalYrExp)}</td>
                  <td style="padding:10px;color:${totalYrNet >= 0 ? '#14532d' : '#b91c1c'};">${fmtIQD(totalYrNet)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        `;

        document.getElementById('fin-rep-year').onchange = (e) => renderReportForYear(e.target.value);
        document.getElementById('fin-print-btn').onclick = () => window.print();
      };

      renderReportForYear(yearsList[0]);
    }

    function handleBookingModalAndSearch() {
      const actionBtn = Array.from(document.querySelectorAll('button')).find(b => ['حفظ', 'تحديث'].includes((b.innerText || '').trim()));
      if (actionBtn) {
        let modal = actionBtn.parentElement;
        for (let i = 0; i < 12 && modal; i++) {
          if ((modal.innerText || '').includes('حجز جديد') || (modal.innerText || '').includes('تعديل الحجز')) break;
          modal = modal.parentElement;
        }
        if (modal && !modal.querySelector('#tenant-photo-box')) {
          const isNewBooking = (modal.innerText || '').includes('حجز جديد');

          const box = document.createElement('div');
          box.id = 'tenant-photo-box';
          box.style.cssText = 'margin:10px 0;padding:10px;border:1.5px dashed #16a34a;border-radius:10px;background:#f0fdf4;';
          box.innerHTML = `
            <div id="repeat-cust-hint" style="display:none;background:#fef3c7;color:#92400e;padding:6px 10px;border-radius:6px;font-size:12px;font-weight:bold;margin-bottom:8px;"></div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div style="background:#fff;padding:8px;border-radius:8px;text-align:center;border:1px solid #bbf7d0;">
                <label for="f-doc1" style="background:#16a34a;color:#fff;padding:6px 10px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:bold;display:block;">📷 صورة الهوية (مضغوطة)</label>
                <input type="file" id="f-doc1" accept="image/*" style="display:none;">
                <div id="st-doc1" style="font-size:11px;color:#666;margin-top:4px;">لا توجد صورة</div>
                <img id="pr-doc1" style="display:none;width:75px;height:75px;object-fit:cover;margin:6px auto 0;border-radius:6px;cursor:pointer;">
              </div>
              <div style="background:#fff;padding:8px;border-radius:8px;text-align:center;border:1px solid #bfdbfe;">
                <label for="f-doc2" style="background:#2563eb;color:#fff;padding:6px 10px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:bold;display:block;">📄 مستمسك / وصل آخر</label>
                <input type="file" id="f-doc2" accept="image/*" style="display:none;">
                <div id="st-doc2" style="font-size:11px;color:#666;margin-top:4px;">لا توجد صورة</div>
                <img id="pr-doc2" style="display:none;width:75px;height:75px;object-fit:cover;margin:6px auto 0;border-radius:6px;cursor:pointer;">
              </div>
            </div>
          `;
          actionBtn.parentElement.parentElement.insertBefore(box, actionBtn.parentElement);

          const inps = Array.from(modal.querySelectorAll('input:not([type="file"]), textarea'));
          const nameInput = inps[0];
          const phoneInput = inps[1];
          const addrInput = inps[2];

          const getInfo = () => {
            const txt = modal.innerText || '';
            const m = txt.match(/(\d{2}-\d{2}-\d{4})/);
            const per = txt.includes('صباحي') ? 'صباحي' : (txt.includes('مسائي') ? 'مسائي' : 'يوم كامل');
            return {
              customer_name: nameInput?.value.trim() || '',
              phone_number: phoneInput?.value.trim() || '',
              booking_date: m ? m[1] : '',
              period: per
            };
          };

          const resetPhotosUI = () => {
            ['1', '2'].forEach(n => {
              const p = box.querySelector(`#pr-doc${n}`);
              p.src = ''; p.style.display = 'none';
              box.querySelector(`#st-doc${n}`).innerText = 'لا توجد صورة';
            });
            box.querySelector('#repeat-cust-hint').style.display = 'none';
          };

          const showCustomerPhotos = (rec, fromPreviousVisit = false) => {
            resetPhotosUI();
            if (!rec) return;
            let hasAny = false;
            if (rec.image_url) {
              const p = box.querySelector('#pr-doc1');
              p.src = rec.image_url; p.style.display = 'block';
              p.onclick = () => window.open(rec.image_url, '_blank');
              box.querySelector('#st-doc1').innerText = fromPreviousVisit ? '✅ مسترجعة من زيارة سابقة' : '✅ محفوظة';
              hasAny = true;
            }
            if (rec.other_document_url) {
              const p = box.querySelector('#pr-doc2');
              p.src = rec.other_document_url; p.style.display = 'block';
              p.onclick = () => window.open(rec.other_document_url, '_blank');
              box.querySelector('#st-doc2').innerText = fromPreviousVisit ? '✅ مسترجعة من زيارة سابقة' : '✅ محفوظة';
              hasAny = true;
            }
            if (hasAny && fromPreviousVisit) {
              const hint = box.querySelector('#repeat-cust-hint');
              hint.style.display = 'block';
              hint.innerText = `⭐ زبون سابق (${rec.customer_name}): تم استرجاع مستمسكاته المحفوظة تلقائياً!`;
            }
          };

          const lookupCustomerHistory = async () => {
            const info = getInfo();

            if (!isNewBooking && info.booking_date && info.period) {
              const { data } = await sb.from('tenant_images')
                .select('*')
                .eq('booking_date', info.booking_date)
                .eq('period', info.period)
                .order('id', { ascending: false })
                .limit(1);
              if (data && data[0] && (!info.customer_name || (data[0].customer_name || '').includes(info.customer_name))) {
                showCustomerPhotos(data[0], false);
                return;
              }
            }

            if (info.customer_name.length >= 4 || info.phone_number.length >= 7) {
              let bQuery = sb.from('bookings').select('customer_name, phone_number, address').order('id', { ascending: false }).limit(1);
              if (info.phone_number.length >= 7) bQuery = bQuery.ilike('phone_number', `%${info.phone_number}%`);
              else bQuery = bQuery.ilike('customer_name', `%${info.customer_name}%`);

              const { data: prevBookings } = await bQuery;
              if (prevBookings && prevBookings[0]) {
                const pb = prevBookings[0];
                if (phoneInput && !phoneInput.value.trim() && pb.phone_number) {
                  phoneInput.value = pb.phone_number;
                  phoneInput.dispatchEvent(new Event('input', { bubbles: true }));
                }
                if (addrInput && !addrInput.value.trim() && pb.address) {
                  addrInput.value = pb.address;
                  addrInput.dispatchEvent(new Event('input', { bubbles: true }));
                }
              }

              let imgQuery = sb.from('tenant_images').select('*').order('id', { ascending: false }).limit(1);
              if (info.phone_number.length >= 7) imgQuery = imgQuery.ilike('phone_number', `%${info.phone_number}%`);
              else imgQuery = imgQuery.ilike('customer_name', `%${info.customer_name}%`);

              const { data: prevImgs } = await imgQuery;
              if (prevImgs && prevImgs[0]) {
                showCustomerPhotos(prevImgs[0], true);
              } else {
                resetPhotosUI();
              }
            } else {
              resetPhotosUI();
            }
          };

          if (!isNewBooking) {
            setTimeout(lookupCustomerHistory, 300);
          }

          let searchTimer = null;
          const triggerSearch = () => {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(lookupCustomerHistory, 500);
          };
          if (nameInput) nameInput.addEventListener('input', triggerSearch);
          if (phoneInput) phoneInput.addEventListener('input', triggerSearch);

          const upSlot = async (file, col, stId, prId) => {
            if (!file) return;
            const st = box.querySelector(stId);
            st.innerText = '⏳ ضغط ورفع...';
            const comp = await compressImage(file);
            const fn = `${col}_${Date.now()}.jpg`;
            const { error } = await sb.storage.from('farm-images').upload(fn, comp);
            if (error) { st.innerText = '❌ خطأ'; return; }
            const { data } = sb.storage.from('farm-images').getPublicUrl(fn);
            const info = getInfo();
            const { data: ex } = await sb.from('tenant_images')
              .select('id')
              .eq('booking_date', info.booking_date)
              .eq('period', info.period)
              .eq('customer_name', info.customer_name)
              .limit(1);
            if (ex && ex[0]) {
              await sb.from('tenant_images').update({ [col]: data.publicUrl, phone_number: info.phone_number }).eq('id', ex[0].id);
            } else {
              await sb.from('tenant_images').insert([{ ...info, [col]: data.publicUrl }]);
            }
            const p = box.querySelector(prId);
            p.src = data.publicUrl; p.style.display = 'block';
            p.onclick = () => window.open(data.publicUrl, '_blank');
            st.innerText = '✅ محفوظة ومضغوطة';
          };

          box.querySelector('#f-doc1').onchange = (e) => upSlot(e.target.files[0], 'image_url', '#st-doc1', '#pr-doc1');
          box.querySelector('#f-doc2').onchange = (e) => upSlot(e.target.files[0], 'other_document_url', '#st-doc2', '#pr-doc2');
        }
      }

      if ((document.body.innerText || '').includes('بحث العملاء')) {
        const searchInp = Array.from(document.querySelectorAll('input[type="text"], input:not([type])')).find(el => !el.closest('#farm-generic-modal'));
        if (searchInp && !searchInp.dataset.photoHooked) {
          searchInp.dataset.photoHooked = '1';
          let t = null;
          searchInp.addEventListener('input', () => {
            clearTimeout(t);
            t = setTimeout(async () => {
              const qVal = searchInp.value.trim();
              document.getElementById('search-cust-photos-box')?.remove();
              if (qVal.length < 3) return;
              const { data } = await sb.from('tenant_images')
                .select('*')
                .or(`customer_name.ilike.%${qVal}%,phone_number.ilike.%${qVal}%`)
                .order('id', { ascending: false })
                .limit(4);
              if (!data || data.length === 0) return;

              const holder = document.createElement('div');
              holder.id = 'search-cust-photos-box';
              holder.style.cssText = 'max-width:900px;margin:12px auto;padding:12px;background:#f0fdf4;border:1.5px solid #16a34a;border-radius:10px;direction:rtl;';
              holder.innerHTML = `<div style="font-weight:bold;color:#14532d;margin-bottom:8px;font-size:14px;">🪪 المستمسكات والوصولات المحفوظة للعميل (${qVal}):</div>` +
                `<div style="display:flex;gap:12px;flex-wrap:wrap;">` +
                data.map(item => `
                  ${item.image_url ? `<div style="text-align:center;background:#fff;padding:6px;border-radius:8px;border:1px solid #bbf7d0;"><a href="${item.image_url}" target="_blank"><img src="${item.image_url}" style="width:110px;height:110px;object-fit:cover;border-radius:6px;display:block;"></a><div style="font-size:11px;color:#166534;margin-top:4px;font-weight:bold;">هوية (${item.booking_date || ''})</div></div>` : ''}
                  ${item.other_document_url ? `<div style="text-align:center;background:#fff;padding:6px;border-radius:8px;border:1px solid #bfdbfe;"><a href="${item.other_document_url}" target="_blank"><img src="${item.other_document_url}" style="width:110px;height:110px;object-fit:cover;border-radius:6px;display:block;"></a><div style="font-size:11px;color:#1e40af;margin-top:4px;font-weight:bold;">وصل/مستمسك (${item.booking_date || ''})</div></div>` : ''}
                `).join('') + `</div>`;

              const card = searchInp.closest('div')?.parentElement;
              if (card) card.appendChild(holder);
            }, 450);
          });
        }
      }
    }

    const obs = new MutationObserver(() => {
      injectAdminTopButtons();
      injectArchiveToolsInDataTab();
      injectFinancialReportsInAccountsTab();
      handleBookingModalAndSearch();
    });
    obs.observe(document.body, { childList: true, subtree: true });
    setInterval(() => {
      injectAdminTopButtons();
      injectArchiveToolsInDataTab();
      injectFinancialReportsInAccountsTab();
    }, 1000);
  }
})();
