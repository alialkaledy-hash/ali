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
      morning_time: 'من 9:00 صباحاً إلى 5:00 مساءً',
      evening_time: 'من 6:00 مساءً إلى 2:00 ليلاً',
      full_day_time: 'من 10:00 صباحاً إلى 10:00 صباح اليوم التالي',
      payment_account: 'يرجى التواصل لمعرفة رقم الدفع',
      admin_whatsapp: '9647808860105',
      callmebot_apikey: '',
      farm_rules: '• الحفاظ على نظافة المزرعة والمسبح.\n• تثبيت الحجز يتم بعد تحويل نصف المبلغ.',
      admin_username: 'admin',
      admin_password: 'deenoor2026',
      recovery_code: ''
    };

    let debtsCache = [], vipCache = [], pendingRequests = [];
    const fmtIQD = n => Number(n || 0).toLocaleString('en-US') + ' د.ع.';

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
      if (settings.callmebot_apikey && settings.admin_whatsapp) {
        const cleanPhone = normalizeIraqPhone(settings.admin_whatsapp);
        const apiUrl = 'https://api.' + 'callmebot.com' + '/whatsapp.php?phone=' + cleanPhone + '&text=' + encodeURIComponent(textMsg) + '&apikey=' + encodeURIComponent(settings.callmebot_apikey.trim());
        fetch(apiUrl, { mode: 'no-cors' }).catch(() => {});
      }
      return textMsg;
    }

    async function notifyAdminWhatsApp(req) {
      const dateWithDay = formatWithDayName(req.booking_date);
      const text = `🌿 طلب حجز إلكتروني جديد - مزرعة دينور DeeNooR\n👤 الاسم: ${req.customer_name}\n📱 الهاتف: ${req.phone_number}\n📅 التاريخ: ${dateWithDay}\n⏰ الفترة: ${req.period}\n💰 العربون: ${fmtIQD(req.deposit_amount)}\n🧾 وصل الدفع: ${req.receipt_image_url || 'لا يوجد'}`;
      return await sendWhatsAppAlert(text);
    }

    const isAdminUnlocked = sessionStorage.getItem('deenoor_admin_unlocked') === '1';

    if (!isAdminUnlocked) {
      document.title = 'مزرعة دينور DeeNooR ترحب بكم';
      renderPublicBookingPortal();
      return;
    }

    // =========================================================
    // نافذة تسجيل دخول الإدارة المؤمّنة بالكامل (بدون تسريب روابط)
    // =========================================================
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
            <p style="font-size:12px;color:#555;margin:0 0 12px;">يُرسل رمز الاستعادة سرياً في الخلفية إلى رقم واتساب الإدارة المسجل في CallMeBot دون إظهاره على الشاشة.</p>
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
        if (!settings.callmebot_apikey) {
          document.getElementById('rec-wa-link-area').innerHTML = `
            <div style="font-size:12px;color:#b45309;font-weight:bold;background:#fffbeb;padding:8px;border-radius:6px;border:1px solid #fcd34d;">
              ⚠️ خدمة الإرسال التلقائي (CallMeBot) غير مفعلة حالياً.<br/>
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
            ✅ تم إرسال رمز الاستعادة سرياً إلى واتساب الإدارة! تفقد رسائل واتساب على هاتفك.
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

    // =========================================================
    // واجهة الزبائن العامة (مزرعة دينور DeeNooR ترحب بكم)
    // =========================================================
    async function renderPublicBookingPortal() {
      await loadSettings();
      const root = document.getElementById('root');
      if (root) root.style.display = 'none';

      const { data: bookedData } = await sb.rpc('get_booked_slots');
      const bookedSlots = bookedData || [];

      const portal = document.createElement('div');
      portal.id = 'deenoor-public-portal';
      portal.style.cssText = 'min-height:100vh;background:linear-gradient(180deg,#f0fdf4 0%,#ffffff 100%);font-family:Tahoma,Arial,sans-serif;direction:rtl;color:#111;padding-bottom:40px;';

      const todayObj = new Date();
      const todayISO = todayObj.toISOString().slice(0, 10);
      let viewYear = todayObj.getFullYear();
      let viewMonth = todayObj.getMonth();
      let selectedISO = todayISO;

      portal.innerHTML = `
        <div style="background:linear-gradient(135deg,#14532d,#166534);color:white;padding:18px 20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;box-shadow:0 4px 12px rgba(0,0,0,0.15);">
          <div>
            <h1 style="margin:0;font-size:22px;">🌿 مزرعة دينور DeeNooR ترحب بكم</h1>
            <p style="margin:4px 0 0;font-size:13px;opacity:0.9;">الاستعلام عن الأيام المتاحة وتثبيت الحجز الإلكتروني</p>
          </div>
          <button id="open-admin-login-btn" type="button" style="background:rgba(255,255,255,0.16);color:white;border:1px solid rgba(255,255,255,0.35);padding:7px 14px;border-radius:8px;cursor:pointer;font-size:13px;font-weight:bold;">🔐 الإدارة</button>
        </div>

        <div style="max-width:820px;margin:20px auto;padding:0 15px;">
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin-bottom:18px;">
            <div style="background:#fff;border:1.5px solid #bbf7d0;border-radius:12px;padding:14px;text-align:center;box-shadow:0 2px 6px rgba(0,0,0,0.04);">
              <div style="font-weight:bold;color:#166534;font-size:16px;">☀️ الفترة الصباحية</div>
              <div style="font-size:18px;font-weight:bold;color:#111;margin:6px 0;">${settings.morning_price} د.ع.</div>
              <div style="font-size:12px;color:#555;">${settings.morning_time}</div>
            </div>
            <div style="background:#fff;border:1.5px solid #bbf7d0;border-radius:12px;padding:14px;text-align:center;box-shadow:0 2px 6px rgba(0,0,0,0.04);">
              <div style="font-weight:bold;color:#166534;font-size:16px;">🌙 الفترة المسائية</div>
              <div style="font-size:18px;font-weight:bold;color:#111;margin:6px 0;">${settings.evening_price} د.ع.</div>
              <div style="font-size:12px;color:#555;">${settings.evening_time}</div>
            </div>
            <div style="background:#fff;border:1.5px solid #bbf7d0;border-radius:12px;padding:14px;text-align:center;box-shadow:0 2px 6px rgba(0,0,0,0.04);">
              <div style="font-weight:bold;color:#166534;font-size:16px;">🌟 يوم كامل</div>
              <div style="font-size:18px;font-weight:bold;color:#111;margin:6px 0;">${settings.full_day_price} د.ع.</div>
              <div style="font-size:12px;color:#555;">${settings.full_day_time}</div>
            </div>
          </div>

          <div style="background:#fff;border-radius:14px;padding:18px;box-shadow:0 6px 20px rgba(0,0,0,0.07);border:1px solid #e5e7eb;margin-bottom:18px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
              <h2 style="margin:0;font-size:18px;color:#14532d;">📅 اضغط على اليوم المطلوب في التقويم</h2>
              <div style="display:flex;align-items:center;gap:8px;">
                <button type="button" id="cal-prev-m" style="background:#f3f4f6;border:1px solid #ccc;padding:5px 12px;border-radius:6px;cursor:pointer;font-weight:bold;">◀ السابق</button>
                <span id="cal-month-title" style="font-weight:bold;font-size:15px;min-width:130px;text-align:center;"></span>
                <button type="button" id="cal-next-m" style="background:#f3f4f6;border:1px solid #ccc;padding:5px 12px;border-radius:6px;cursor:pointer;font-weight:bold;">التالي ▶</button>
              </div>
            </div>

            <div style="display:flex;gap:12px;flex-wrap:wrap;font-size:12px;margin-bottom:10px;font-weight:bold;">
              <span style="color:#15803d;">🟢 متاح بالكامل</span>
              <span style="color:#b45309;">🟡 متاح فترة واحدة</span>
              <span style="color:#dc2626;">🔴 محجوز بالكامل</span>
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
                  <option value="صباحي">صباحي (${settings.morning_price} د.ع.)</option>
                  <option value="مسائي">مسائي (${settings.evening_price} د.ع.)</option>
                  <option value="يوم كامل">يوم كامل (${settings.full_day_price} د.ع.)</option>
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
        const periods = bookedSlots.filter(s => s.booking_date === isoStr).map(b => b.period);
        const hasFull = periods.includes('full') || periods.includes('full_day') || periods.includes('يوم كامل') || (periods.includes('morning') && periods.includes('evening')) || (periods.includes('صباحي') && periods.includes('مسائي'));
        const hasMorn = periods.includes('morning') || periods.includes('صباحي');
        const hasEve = periods.includes('evening') || periods.includes('مسائي');
        return { hasFull, hasMorn, hasEve };
      }

      function updateSelectedDayUI(isoStr) {
        selectedISO = isoStr;
        const labelWithDay = formatWithDayName(isoStr);
        const st = getDayBookingState(isoStr);
        Array.from(periodSelect.options).forEach(opt => opt.disabled = false);

        if (st.hasFull) {
          availBox.style.background = '#fef2f2'; availBox.style.borderColor = '#dc2626'; availBox.style.color = '#b91c1c';
          availBox.innerText = `❌ عذراً، هذا التاريخ (${labelWithDay}) محجوز بالكامل ولا يمكن الحجز عليه`;
          submitBtn.style.background = '#dc2626';
          submitBtn.innerText = '⛔ هذا التاريخ محجوز مسبقاً (اضغط لاختيار يوم آخر)';
        } else if (st.hasMorn) {
          availBox.style.background = '#fffbeb'; availBox.style.borderColor = '#f59e0b'; availBox.style.color = '#b45309';
          availBox.innerText = `⚠️ (${labelWithDay}) — الصباحي محجوز، متاح: الفترة المسائية فقط`;
          periodSelect.options[0].disabled = true; periodSelect.options[2].disabled = true;
          periodSelect.value = 'مسائي';
          submitBtn.style.background = '#16a34a';
          submitBtn.innerText = '✅ إرسال وتثبيت طلب الحجز';
        } else if (st.hasEve) {
          availBox.style.background = '#fffbeb'; availBox.style.borderColor = '#f59e0b'; availBox.style.color = '#b45309';
          availBox.innerText = `⚠️ (${labelWithDay}) — المسائي محجوز، متاح: الفترة الصباحية فقط`;
          periodSelect.options[1].disabled = true; periodSelect.options[2].disabled = true;
          periodSelect.value = 'صباحي';
          submitBtn.style.background = '#16a34a';
          submitBtn.innerText = '✅ إرسال وتثبيت طلب الحجز';
        } else {
          availBox.style.background = '#f0fdf4'; availBox.style.borderColor = '#16a34a'; availBox.style.color = '#166534';
          availBox.innerText = `✅ (${labelWithDay}) — متاح بالكامل (صباحي / مسائي / يوم كامل)`;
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

          let bg = '#dcfce7', border = '#86efac', color = '#14532d', statusTxt = 'متاح';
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
              <div style="font-weight:bold;font-size:14px;">${day}</div>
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
        const liveTaken = (liveSlots || []).filter(s => s.booking_date === selectedISO).map(b => b.period);
        const conflict = liveTaken.includes('full') || liveTaken.includes('full_day') || (period === 'يوم كامل' && liveTaken.length > 0) ||
          (period === 'صباحي' && (liveTaken.includes('morning') || liveTaken.includes('صباحي'))) ||
          (period === 'مسائي' && (liveTaken.includes('evening') || liveTaken.includes('مسائي')));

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
