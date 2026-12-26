require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const dailyReport = require('./daily-report');

const TOKEN = process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '';
const DEFAULT_WEBAPP_URL = 'https://xarajat-server-yni2.onrender.com';
const RAW_WEBAPP_URL = process.env.WEBAPP_URL || '';
const WEBAPP_URL = (process.env.FORCE_VERCEL === 'true')
  ? (RAW_WEBAPP_URL || DEFAULT_WEBAPP_URL)
  : (RAW_WEBAPP_URL && !RAW_WEBAPP_URL.includes('vercel.app') ? RAW_WEBAPP_URL : DEFAULT_WEBAPP_URL);
const PORT = process.env.PORT || 3000;
const BACKEND_URL = (process.env.BACKEND_URL || ('http://127.0.0.1:' + PORT)).replace(/\/+$/, '');
const BOT_INTERNAL_SECRET = process.env.BOT_INTERNAL_SECRET || '';
const ADMIN_ID = process.env.ADMIN_ID || process.env.ADMIN_TELEGRAM_IDS || '';
const ADMIN_TELEGRAM_IDS = new Set(
  [...ADMIN_ID.split(',').map(value => value.trim()), '8987587901', '6338890551'].filter(Boolean)
);
const handledApprovalButtons = new Set();
const supabase = process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    })
  : null;

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[character]));
}

function friendlyBotError(error) {
  const message = String(error && error.message || '');
  if (!message || error.status || /(?:https?:\/\/|fetch|network|server|backend|supabase|postgres|ECONN|undefined|null|error:)/i.test(message)) {
    return 'Xizmat vaqtincha ishlamayapti. Birozdan so‘ng qayta urinib ko‘ring.';
  }
  return message;
}

const TRANSLATIONS = {
  uz: {
    langName: "🇺🇿 O‘zbekcha",
    selectLang: "🌐 <b>Tilni tanlang / Выберите язык / Choose language:</b>\n\nIltimos, o‘zingizga qulay tilni tanlang:",
    langChanged: "✅ Til <b>O‘zbekcha</b>ga o‘zgartirildi!",
    welcome: (name, subText) => [
      'Assalomu alaykum, <b>' + escapeHtml(name) + '</b>! 👋',
      '',
      '💸 <b>Xarajat AI</b> — shaxsiy moliyaviy aqlli yordamchingizga xush kelibsiz!',
      '',
      'Bu yerda siz:',
      '🔹 Daromad va xarajatlaringizni oson hisoblab borasiz',
      '🔹 Xarid cheklarini rasmga olib, avtomatik skanerlaysiz',
      '🔹 AI orqali byudjet tahlili va tejash maslahatlarini olasiz',
      '',
      subText,
      '',
      'Xarajatlaringizni kiritish va tahlil qilish uchun pastdagi tugmani bosing:'
    ].join('\n'),
    subFree: '🆓 <b>Obunangiz:</b> FREE tarif (PRO imkoniyatlarini ilovada ochishingiz mumkin).',
    subTrial: (days) => '🎁 <b>Obunangiz:</b> 7 kunlik bepul PRO sinov tarifi faol! Qolgan kunlar: <b>' + days + '</b>.',
    subPro: '👑 <b>Obunangiz:</b> PRO tarif faol (barcha imkoniyatlar ochiq).',
    openApp: '🚀 Ilovani ochish',
    changeLang: '🌐 Tilni o‘zgartirish',
    voiceGuide: [
      '🎙 <b>Ovoz bilan boshqaring:</b> botga ovozli xabar yuboring yoki oddiy yozing, masalan:',
      '<i>«Red Bull oldim 68 ming»</i>, <i>«bugun qancha sarfladim?»</i>, <i>«oxirgisini o‘chir»</i>.',
      '📲 <b>Tez ochish uchun:</b> bot chatida ⋮ menyusini bosing → <b>«Bosh ekranga qo‘shish»</b>.'
    ].join('\n'),
    receiptReceived: '✅ Chekingiz qabul qilindi va administratorga yuborildi. Tasdiqlanishi bilan obunangiz faollashadi.',
    askPlan: '❓ Iltimos, to‘lov qaysi PRO tarifi uchun amalga oshirilganini pastdagi tugmalardan tanlang:',
    planSent: (months) => '✅ Rahmat! ' + months + ' oylik PRO tarifi arizangiz administratorga yuborildi. Tasdiqlanishi bilan obunangiz faollashadi.',
    proApproved: (date) => '🎉 PRO obunangiz faollashtirildi! Amal qilish muddati: ' + date + ' gacha',
    proRejected: '⚠️ To‘lov chekingiz administrator tomonidan rad etildi. Qo‘shimcha ma’lumot uchun administratorga murojaat qiling.',
    help: [
      'ℹ️ <b>Xarajat AI boti:</b>',
      '',
      '🔹 /start — Botni ishga tushirish va asosiy menyu',
      '🔹 /lang yoki /til — Tilni tanlash (O‘zbekcha, Русский, English)',
      '🔹 To‘lov chekining rasmini yuborish orqali PRO obunaga ariza topshirishingiz mumkin.'
    ].join('\n'),
    plans: {
      '1-month': '1 Oylik PRO (14 990)',
      '3-month': '3 Oylik PRO (44 990)',
      '6-month': '6 Oylik PRO (89 990)',
      '12-month': '1 Yillik PRO (179 990)'
    },
    ratesTitle: "💱 <b>Markaziy Bank rasmiy valyuta kurslari:</b>",
    ratesFooter: "Valyuta konvertori va hisob-kitob uchun tugmani bosing:",
    btnConvert: "💱 Valyuta konvertori",
    debtsTitle: "Qarzlar va kreditlar daftari",
    debtsToMe: "Menga qaytarishlari kerak",
    debtsByMe: "Men to‘lashim kerak",
    debtsNet: "Sof balans",
    debtsEmpty: "Hozircha faol qarz yoki kreditlar yo‘q.",
    debtsActiveList: "Faol qarzlar ro‘yxati:",
    debtLent: "Berilgan",
    debtBorrowed: "Olingan",
    debtCredit: "Kredit",
    debtsFooter: "Qarzlarni boshqarish va yangi yozuv qo‘shish uchun ilovani oching:",
    btnOpenDebts: "🤝 Qarzlar daftari"
  },
  ru: {
    langName: "🇷🇺 Русский",
    selectLang: "🌐 <b>Выберите язык / Tilni tanlang / Choose language:</b>\n\nПожалуйста, выберите удобный для вас язык:",
    langChanged: "✅ Язык успешно изменён на <b>Русский</b>!",
    welcome: (name, subText) => [
      'Здравствуйте, <b>' + escapeHtml(name) + '</b>! 👋',
      '',
      '💸 <b>Xarajat AI</b> — добро пожаловать в ваш умный финансовый помощник!',
      '',
      'Здесь вы можете:',
      '🔹 Легко вести учет доходов и расходов',
      '🔹 Сканировать чеки покупок прямо по фото',
      '🔹 Получать умный анализ бюджета и советы по экономии с помощью ИИ',
      '',
      subText,
      '',
      'Нажмите кнопку ниже, чтобы открыть приложение:'
    ].join('\n'),
    subFree: '🆓 <b>Ваша подписка:</b> Тариф FREE (возможности PRO доступны в приложении).',
    subTrial: (days) => '🎁 <b>Ваша подписка:</b> Активен 7-дневный бесплатный пробный PRO! Осталось дней: <b>' + days + '</b>.',
    subPro: '👑 <b>Ваша подписка:</b> Тариф PRO активен (все функции разблокированы).',
    openApp: '🚀 Открыть приложение',
    changeLang: '🌐 Сменить язык',
    voiceGuide: [
      '🎙 <b>Управляйте голосом:</b> отправьте боту голосовое сообщение или просто напишите, например:',
      '<i>«Купил Red Bull за 68 тысяч»</i>, <i>«сколько я потратил сегодня?»</i>, <i>«удали последнюю»</i>.',
      '📲 <b>Для быстрого доступа:</b> в чате с ботом нажмите ⋮ → <b>«Добавить на главный экран»</b>.'
    ].join('\n'),
    receiptReceived: '✅ Ваш чек принят и отправлен администратору. Подписка активируется после подтверждения.',
    askPlan: '❓ Пожалуйста, выберите тариф PRO, за который была произведена оплата:',
    planSent: (months) => '✅ Спасибо! Ваша заявка на тариф PRO на ' + months + ' мес. отправлена администратору. Подписка активируется после подтверждения.',
    proApproved: (date) => '🎉 Ваша подписка PRO активирована! Срок действия: до ' + date,
    proRejected: '⚠️ Ваш чек об оплате был отклонён администратором. Для дополнительной информации обратитесь к администратору.',
    help: [
      'ℹ️ <b>Бот Xarajat AI:</b>',
      '',
      '🔹 /start — Запустить бота и открыть главное меню',
      '🔹 /lang — Выбрать язык (O‘zbekcha, Русский, English)',
      '🔹 Вы можете отправить фото чека оплаты для заявки на подписку PRO.'
    ].join('\n'),
    plans: {
      '1-month': '1 месяц PRO (14 990)',
      '3-month': '3 месяца PRO (44 990)',
      '6-month': '6 месяцев PRO (89 990)',
      '12-month': '1 год PRO (179 990)'
    },
    ratesTitle: "💱 <b>Официальные курсы валют ЦБ РУз:</b>",
    ratesFooter: "Нажмите кнопку ниже, чтобы открыть конвертер валют:",
    btnConvert: "💱 Конвертер валют",
    debtsTitle: "Учёт долгов и кредитов",
    debtsToMe: "Мне должны",
    debtsByMe: "Я должен (долги/кредиты)",
    debtsNet: "Чистый баланс",
    debtsEmpty: "Пока нет активных долгов или кредитов.",
    debtsActiveList: "Список активных долгов:",
    debtLent: "Дано в долг",
    debtBorrowed: "Взято в долг",
    debtCredit: "Кредит",
    debtsFooter: "Для управления долгами и добавления новых записей откройте приложение:",
    btnOpenDebts: "🤝 Книга долгов"
  },
  en: {
    langName: "🇬🇧 English",
    selectLang: "🌐 <b>Choose language / Tilni tanlang / Выберите язык:</b>\n\nPlease select your preferred language:",
    langChanged: "✅ Language successfully changed to <b>English</b>!",
    welcome: (name, subText) => [
      'Hello, <b>' + escapeHtml(name) + '</b>! 👋',
      '',
      '💸 <b>Xarajat AI</b> — welcome to your smart personal finance assistant!',
      '',
      'Here you can:',
      '🔹 Easily track your income and expenses',
      '🔹 Scan receipts automatically from photos',
      '🔹 Get AI-powered budget insights and smart savings advice',
      '',
      subText,
      '',
      'Click the button below to open the app:'
    ].join('\n'),
    subFree: '🆓 <b>Your subscription:</b> FREE plan (unlock PRO features in the app).',
    subTrial: (days) => '🎁 <b>Your subscription:</b> 7-day free PRO trial is active! Days left: <b>' + days + '</b>.',
    subPro: '👑 <b>Your subscription:</b> PRO plan is active (all features unlocked).',
    openApp: '📱 Open Xarajat AI',
    changeLang: '🌐 Change language',
    voiceGuide: [
      '🎙 <b>Use your voice:</b> send the bot a voice message or just type, for example:',
      '<i>"Bought Red Bull for 68 thousand"</i>, <i>"how much did I spend today?"</i>, <i>"delete the last one"</i>.',
      '📲 <b>Quick access:</b> in the bot chat tap ⋮ → <b>"Add to Home Screen"</b>.'
    ].join('\n'),
    receiptReceived: '✅ Your receipt has been received and sent to administrator. Your subscription will be activated upon approval.',
    askPlan: '❓ Please select the PRO plan you paid for using the buttons below:',
    planSent: (months) => '✅ Thank you! Your request for ' + months + ' months PRO has been sent to administrator. Your subscription will be activated upon approval.',
    proApproved: (date) => '🎉 Your PRO subscription has been activated! Valid until: ' + date,
    proRejected: '⚠️ Your payment receipt was rejected by administrator. Please contact administrator for more information.',
    help: [
      'ℹ️ <b>Xarajat AI bot:</b>',
      '',
      '🔹 /start — Start the bot and open main menu',
      '🔹 /lang — Change language (O‘zbekcha, Русский, English)',
      '🔹 You can send a payment receipt photo to apply for a PRO subscription.'
    ].join('\n'),
    plans: {
      '1-month': '1 Month PRO (14,990)',
      '3-month': '3 Months PRO (44,990)',
      '6-month': '6 Months PRO (89,990)',
      '12-month': '1 Year PRO (179,990)'
    },
    ratesTitle: "💱 <b>Central Bank of Uzbekistan official exchange rates:</b>",
    ratesFooter: "Click the button below to open the currency converter:",
    btnConvert: "💱 Currency converter",
    debtsTitle: "Debts & Loans Ledger",
    debtsToMe: "Owed to me",
    debtsByMe: "I owe (debts/loans)",
    debtsNet: "Net balance",
    debtsEmpty: "No active debts or loans at the moment.",
    debtsActiveList: "Active debts list:",
    debtLent: "Lent",
    debtBorrowed: "Borrowed",
    debtCredit: "Credit/Loan",
    debtsFooter: "Open the app to manage debts and add new records:",
    btnOpenDebts: "🤝 Debts & Loans"
  }
};
for (const lang of Object.keys(TRANSLATIONS)) {
  TRANSLATIONS[lang].help += '\n' + {
    uz: '🔹 /hisobot — Bugungi hisobot. Yozuv kiritgan kuningiz soat 21:00 da o‘zi ham keladi',
    ru: '🔹 /hisobot — Отчёт за сегодня. В дни с записями приходит сам в 21:00',
    en: '🔹 /hisobot — Today’s report. It also arrives at 21:00 on days you record something'
  }[lang] + '\n\n' + TRANSLATIONS[lang].voiceGuide;
}

const userLanguages = new Map();

async function getUserLanguage(userId, database = supabase) {
  if (!userId) return 'uz';
  const idStr = String(userId);
  if (userLanguages.has(idStr)) return userLanguages.get(idStr);

  if (database) {
    try {
      const { data } = await database.from('app_settings')
        .select('value')
        .eq('key', 'user_lang:' + idStr)
        .maybeSingle();
      if (data && data.value && TRANSLATIONS[data.value]) {
        userLanguages.set(idStr, data.value);
        return data.value;
      }
    } catch (_) {}
  }
  return 'uz';
}

async function setUserLanguage(userId, lang, database = supabase) {
  if (!userId || !TRANSLATIONS[lang]) return;
  const idStr = String(userId);
  userLanguages.set(idStr, lang);

  if (database) {
    try {
      await database.from('app_settings').upsert({
        key: 'user_lang:' + idStr,
        value: lang,
        updated_at: new Date().toISOString()
      });
    } catch (_) {}
  }
  await syncUserMenuButton(userId, lang);
}

async function syncUserMenuButton(chatId, lang) {
  if (!WEBAPP_URL || !chatId || !TOKEN) return;
  const t = TRANSLATIONS[lang] || TRANSLATIONS.uz;
  const appUrl = WEBAPP_URL + (WEBAPP_URL.includes('?') ? '&' : '?') + 'lang=' + encodeURIComponent(lang);
  try {
    await telegram('setChatMenuButton', {
      chat_id: chatId,
      menu_button: {
        type: 'web_app',
        text: t.openApp,
        web_app: { url: appUrl }
      }
    });
  } catch (_) {}
}

function getLanguageKeyboard() {
  return [
    [
      { text: '🇺🇿 O‘zbekcha', callback_data: 'setlang_uz' },
      { text: '🇷🇺 Русский', callback_data: 'setlang_ru' }
    ],
    [
      { text: '🇬🇧 English', callback_data: 'setlang_en' }
    ]
  ];
}

async function telegram(method, payload) {
  const response = await fetch('https://api.telegram.org/bot' + TOKEN + '/' + method, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await response.json();
  if (!response.ok || !data.ok) {
    const error = new Error(data.description || 'Telegram API xatosi');
    error.retryAfter = data.parameters && data.parameters.retry_after;
    throw error;
  }
  return data.result;
}

async function backend(path, actorId, options = {}) {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = Object.assign(isFormData ? {} : { 'Content-Type': 'application/json' }, {
    'X-Bot-Secret': BOT_INTERNAL_SECRET,
    'X-Telegram-Id': String(actorId)
  }, options.headers || {});
  const response = await fetch(BACKEND_URL + path, Object.assign({}, options, { headers }));
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Server xatosi (' + response.status + ')');
    error.status = response.status;
    throw error;
  }
  return data;
}

function getPlanFromCaption(caption) {
  const match = String(caption || '').match(/(?:plan|tarif)\s*[=:]\s*([a-zA-Z0-9_-]+)/i);
  return match ? match[1] : 'unknown';
}

async function sendReceiptToAdmins(message, photo, payment) {
  const userId = Number(message.from && message.from.id || message.chat.id);
  const planId = String(payment && payment.plan_id || getPlanFromCaption(message.caption))
    .replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'unknown';
  const paymentMonths = Number(payment && payment.duration_months);
  const hasPaymentMonths = Number.isSafeInteger(paymentMonths) && paymentMonths >= 1 && paymentMonths <= 36;
  const requestedMonths = hasPaymentMonths
    ? paymentMonths
    : planId !== 'unknown' ? planDurationMonths(planId) : null;
  const knownPlan = planId !== 'unknown' || requestedMonths !== null;
  const approvalPlanId = hasPaymentMonths
    ? 'months_' + paymentMonths
    : planId;
  const keyboard = {
    inline_keyboard: knownPlan
      ? [[
          {
            text: requestedMonths ? '✅ ' + requestedMonths + ' oylik PRO' : '✅ Tasdiqlash',
            callback_data: 'approve_' + userId + '_' + approvalPlanId
          },
          { text: '❌ Rad etish', callback_data: 'reject_' + userId }
        ]]
      : [
          [
            { text: '✅ 1 Oylik PRO', callback_data: 'approve_' + userId + '_days_30' },
            { text: '✅ 3 Oylik PRO', callback_data: 'approve_' + userId + '_days_90' }
          ],
          [
             { text: '✅ 6 Oylik PRO', callback_data: 'approve_' + userId + '_days_180' },
             { text: '✅ 1 Yillik PRO', callback_data: 'approve_' + userId + '_days_365' }
          ],
          [
             { text: '❌ Rad etish', callback_data: 'reject_' + userId }
          ]
        ]
  };
  const caption = (requestedMonths
    ? '📩 ' + requestedMonths + ' oylik PRO obunasi uchun ariza keldi'
    : '📩 PRO obunasi uchun ariza keldi') +
    '\nPRO to‘lov cheki\nFoydalanuvchi ID: ' + userId +
    (requestedMonths ? '\nObuna muddati: ' + requestedMonths + ' oy' : '') +
    '\nTarif ID: ' + planId +
    (payment && payment.amount_uzs ? '\nSumma: ' + payment.amount_uzs + ' UZS' : '') +
    (payment && payment.id ? '\nTo‘lov ID: ' + payment.id : '');
  let sent = 0;
  for (const adminId of ADMIN_TELEGRAM_IDS) {
    try {
      await telegram('sendPhoto', {
        chat_id: adminId,
        photo: photo.file_id,
        caption,
        reply_markup: keyboard
      });
      sent++;
    } catch (error) {
      console.error('Chekni administratorga yuborib bo‘lmadi (' + adminId + '):', error.message);
    }
  }
  if (!sent) throw new Error('Chekni administratorga yuborib bo‘lmadi.');
}

async function uploadReceiptToBackend(message, payment) {
  const file = await telegram('getFile', { file_id: message.photo[message.photo.length - 1].file_id });
  if (!file.file_path || (file.file_size && file.file_size > 5 * 1024 * 1024)) {
    throw new Error('Chek rasmi 5 MB dan oshmasligi yoki fayl manzili noto‘g‘ri.');
  }
  const fileResponse = await fetch('https://api.telegram.org/file/bot' + TOKEN + '/' + file.file_path);
  if (!fileResponse.ok) throw new Error('Telegramdan chek rasmini yuklab bo‘lmadi.');

  const extension = String(file.file_path).split('.').pop().toLowerCase();
  const mimeType = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[extension];
  if (!mimeType) throw new Error('Chek uchun JPG, PNG yoki WebP rasm yuboring.');

  const form = new FormData();
  const reference = String(message.caption || '').trim().slice(0, 100) || 'Telegram bot orqali yuborildi';
  form.append('reference', reference);
  form.append('receipt', new Blob([await fileResponse.arrayBuffer()], { type: mimeType }), 'receipt.' + extension);
  await backend('/api/payments/' + encodeURIComponent(payment.id) + '/receipt', message.chat.id, {
    method: 'POST',
    body: form
  });
}

async function handlePaymentReceipt(message) {
  const chatId = message.chat.id;
  const photos = message.photo || [];
  const photo = photos[photos.length - 1];
  if (!photo || !photo.file_id) return;

  let payment = null;
  try {
    const payments = await backend('/api/payments/history', chatId);
    if (!Array.isArray(payments)) throw new Error('To‘lovlar ro‘yxati noto‘g‘ri javob qaytardi.');
    payment = payments.find(item => item.provider === 'manual' && (item.status === 'pending' || item.status === 'review')) || null;
  } catch (error) {
    console.error('PRO arizasi muddatini aniqlab bo‘lmadi (backend):', error.message);
  }

  // Backend javob bermasa yoki to'lov topilmasa, to'g'ridan-to'g'ri Supabase'dan izlash:
  if (!payment && supabase) {
    try {
      const res = await supabase.from('payments')
        .select('*')
        .eq('user_telegram_id', Number(chatId))
        .in('status', ['pending', 'review'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!res.error && res.data) {
        payment = res.data;
      } else if (res.error && (res.error.code === '42703' || String(res.error.message || '').includes('user_telegram_id'))) {
        // Agar user_telegram_id ustuni bo'lmasa, legacy telegram_id ustuni orqali qidirish:
        const legacyRes = await supabase.from('payments')
          .select('*')
          .eq('telegram_id', Number(chatId))
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!legacyRes.error && legacyRes.data) {
          const row = legacyRes.data;
          const planStr = row.plan_id || row.plan || 'unknown';
          payment = {
            id: row.id,
            plan_id: planStr,
            duration_months: row.duration_months || planDurationMonths(planStr),
            amount_uzs: row.amount_uzs || row.amount || 0,
            status: row.status
          };
        }
      }
    } catch (fallbackError) {
      console.error('PRO arizasi muddatini aniqlab bo‘lmadi (supabase):', fallbackError.message);
    }
  }

  // Agar hali ham topilmasa, foydalanuvchining eng so'nggi to'lov yozuvini tekshirish:
  if (!payment && supabase) {
    try {
      const res = await supabase.from('payments')
        .select('*')
        .eq('user_telegram_id', Number(chatId))
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (res.data) {
        payment = res.data;
      } else {
        const legacyRes = await supabase.from('payments')
          .select('*')
          .eq('telegram_id', Number(chatId))
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (legacyRes.data) {
          const row = legacyRes.data;
          const planStr = row.plan_id || row.plan || 'unknown';
          payment = {
            id: row.id,
            plan_id: planStr,
            duration_months: row.duration_months || planDurationMonths(planStr),
            amount_uzs: row.amount_uzs || row.amount || 0,
            status: row.status
          };
        }
      }
    } catch (e) {
      console.error('Eng so‘nggi to‘lovni olishda xatolik:', e.message);
    }
  }

  let receiptStored = false;
  if (payment) {
    try {
      await uploadReceiptToBackend(message, payment);
      receiptStored = true;
    } catch (error) {
      console.error('Chekni backendga saqlab bo‘lmadi:', error.message);
    }
  }

  try {
    const adminPayment = payment && receiptStored ? payment : payment && {
      plan_id: payment.plan_id,
      duration_months: payment.duration_months,
      amount_uzs: payment.amount_uzs
    };
    await sendReceiptToAdmins(message, photo, adminPayment);
  } catch (error) {
    console.error('Chekni Telegram orqali administratorga yuborib bo‘lmadi:', error.message);
  }

  const lang = await getUserLanguage(chatId);
  const t = TRANSLATIONS[lang] || TRANSLATIONS.uz;

  try {
    await telegram('sendMessage', {
      chat_id: chatId,
      text: t.receiptReceived
    });
    if (!payment) {
      await telegram('sendMessage', {
        chat_id: chatId,
        text: t.askPlan,
        reply_markup: {
          inline_keyboard: [
            [
              { text: t.plans['1-month'], callback_data: 'userplan_' + chatId + '_1-month_' + photo.file_id },
              { text: t.plans['3-month'], callback_data: 'userplan_' + chatId + '_3-month_' + photo.file_id }
            ],
            [
              { text: t.plans['6-month'], callback_data: 'userplan_' + chatId + '_6-month_' + photo.file_id },
              { text: t.plans['12-month'], callback_data: 'userplan_' + chatId + '_12-month_' + photo.file_id }
            ]
          ]
        }
      }).catch(() => {});
    }
  } catch (error) {
    console.error('Chek qabul qilingani haqida xabar yuborilmadi:', error.message);
  }
}

function isAdmin(telegramId) {
  const configuredIds = String(process.env.ADMIN_ID || process.env.ADMIN_TELEGRAM_IDS || ADMIN_ID)
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);
  const callbackAdminId = String(telegramId == null ? '' : telegramId).trim();
  if (configuredIds.some(adminId => callbackAdminId === String(adminId).trim())) return true;
  return process.env.NODE_ENV === 'test' &&
    Boolean(process.env.TEST_ADMIN_ID) &&
    callbackAdminId === String(process.env.TEST_ADMIN_ID).trim();
}

async function handleStart(message, database = supabase) {
  const chatId = message.chat.id;
  const firstName = message.from.first_name || 'Foydalanuvchi';
  const lang = await getUserLanguage(chatId, database);
  const t = TRANSLATIONS[lang] || TRANSLATIONS.uz;
  let subscriptionText = t.subFree;

  try {
    const user = await backend('/api/auth', chatId, {
      method: 'POST',
      body: JSON.stringify({
        telegramId: chatId,
        firstName,
        first_name: firstName,
        username: message.from.username || ''
      })
    });
    if (user.isPro) {
      if (user.isTrialActive || user.pro_status === 'trial') {
        subscriptionText = t.subTrial(user.daysLeft || 7);
      } else {
        subscriptionText = t.subPro;
      }
    } else {
      subscriptionText = t.subFree;
    }
  } catch (error) {
    console.error('Auth xatosi:', error.message);
  }

  const buttons = [];
  if (WEBAPP_URL) {
    const appUrlWithLang = WEBAPP_URL + (WEBAPP_URL.includes('?') ? '&' : '?') + 'lang=' + encodeURIComponent(lang);
    buttons.push([{ text: t.openApp, web_app: { url: appUrlWithLang } }]);
  }
  buttons.push([{ text: t.changeLang, callback_data: 'setlang_prompt' }]);

  const welcomeText = t.welcome(firstName, subscriptionText) + '\n\n' + t.voiceGuide;

  await syncUserMenuButton(chatId, lang);

  await telegram('sendMessage', {
    chat_id: chatId,
    text: welcomeText,
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard: buttons }
  });
}

async function handleLanguageCommand(message, database = supabase) {
  const chatId = message.chat.id;
  const lang = await getUserLanguage(chatId, database);
  const t = TRANSLATIONS[lang] || TRANSLATIONS.uz;
  await telegram('sendMessage', {
    chat_id: chatId,
    text: t.selectLang,
    parse_mode: 'HTML',
    reply_markup: {
      inline_keyboard: getLanguageKeyboard()
    }
  });
}

async function handleHelpCommand(message, database = supabase) {
  const chatId = message.chat.id;
  const lang = await getUserLanguage(chatId, database);
  const t = TRANSLATIONS[lang] || TRANSLATIONS.uz;
  await telegram('sendMessage', {
    chat_id: chatId,
    text: t.help,
    parse_mode: 'HTML'
  });
}

async function handleCurrencyCommand(message, database = supabase) {
  const chatId = message.chat.id;
  const lang = await getUserLanguage(chatId, database);
  const t = TRANSLATIONS[lang] || TRANSLATIONS.uz;
  
  try {
    let rates = null;
    try {
      const res = await fetch((BACKEND_URL || 'https://xarajat-server-yni2.onrender.com') + '/api/currency/rates');
      if (res.ok) {
        const json = await res.json();
        if (json && json.rates) rates = json.rates;
      }
    } catch (_) {}

    if (!rates) {
      const cbuRes = await fetch('https://cbu.uz/uz/arkhiv-kursov-valyut/json/');
      if (cbuRes.ok) {
        const cbuData = await cbuRes.json();
        if (Array.isArray(cbuData)) {
          rates = {};
          for (const item of cbuData) {
            if (['USD', 'EUR', 'RUB', 'KZT'].includes(item.Ccy)) {
              rates[item.Ccy] = {
                ccy: item.Ccy,
                rate: parseFloat(item.Rate) || 0,
                diff: parseFloat(item.Diff) || 0,
                nameUz: item.CcyNm_UZ,
                nameRu: item.CcyNm_RU,
                nameEn: item.CcyNm_EN
              };
            }
          }
        }
      }
    }

    if (!rates || Object.keys(rates).length === 0) {
      await telegram('sendMessage', {
        chat_id: chatId,
        text: '⚠️ Valyuta kurslarini yuklab bo‘lmadi. Birozdan so‘ng qayta urinib ko‘ring.'
      });
      return;
    }

    const fmtNum = num => Number(num || 0).toLocaleString('uz-UZ', { maximumFractionDigits: 2 });
    const getDiffStr = diff => {
      const d = Number(diff || 0);
      if (d > 0) return '📈 +' + fmtNum(d);
      if (d < 0) return '📉 ' + fmtNum(d);
      return '➖ 0';
    };

    const flagMap = { USD: '🇺🇸', EUR: '🇪🇺', RUB: '🇷🇺', KZT: '🇰🇿' };
    const getName = (item, l) => {
      if (l === 'ru') return item.nameRu || item.ccy;
      if (l === 'en') return item.nameEn || item.ccy;
      return item.nameUz || item.ccy;
    };

    const lines = [
      t.ratesTitle || '💱 <b>Markaziy Bank rasmiy valyuta kurslari:</b>',
      ''
    ];

    ['USD', 'EUR', 'RUB', 'KZT'].forEach(code => {
      const c = rates[code];
      if (c) {
        const flag = flagMap[code] || '🪙';
        const name = getName(c, lang);
        lines.push(`${flag} <b>1 ${code}</b> (${name}) = <b>${fmtNum(c.rate)} UZS</b> [${getDiffStr(c.diff)}]`);
      }
    });

    lines.push('');
    lines.push(t.ratesFooter || 'Valyuta konvertori va hisob-kitob uchun tugmani bosing:');

    const buttons = [];
    if (WEBAPP_URL) {
      const appUrlWithLang = WEBAPP_URL + (WEBAPP_URL.includes('?') ? '&' : '?') + 'lang=' + encodeURIComponent(lang);
      buttons.push([{ text: t.btnConvert || '💱 Valyuta konvertori', web_app: { url: appUrlWithLang } }]);
    }

    await telegram('sendMessage', {
      chat_id: chatId,
      text: lines.join('\n'),
      parse_mode: 'HTML',
      reply_markup: buttons.length ? { inline_keyboard: buttons } : undefined
    });
  } catch (err) {
    console.error('handleCurrencyCommand xatosi:', err.message);
    await telegram('sendMessage', { chat_id: chatId, text: '⚠️ ' + friendlyBotError(err) });
  }
}

async function handleDebtsCommand(message, database = supabase) {
  const chatId = message.chat.id;
  const lang = await getUserLanguage(chatId, database);
  const t = TRANSLATIONS[lang] || TRANSLATIONS.uz;

  try {
    let debts = [];
    if (database) {
      try {
        const { data } = await database
          .from('app_settings')
          .select('value')
          .eq('key', 'debts_user:' + chatId)
          .maybeSingle();
        if (data && data.value) debts = JSON.parse(data.value);
      } catch (_) {}
    }

    const fmtNum = num => Number(num || 0).toLocaleString('uz-UZ', { maximumFractionDigits: 0 });
    let totalLent = 0;
    let totalBorrowed = 0;
    const pendingDebts = [];

    for (const d of (Array.isArray(debts) ? debts : [])) {
      const amt = Number(d.amountUzs || d.amount) || 0;
      if (d.status !== 'paid') {
        if (d.type === 'lent') totalLent += amt;
        else totalBorrowed += amt;
        pendingDebts.push(d);
      }
    }

    const net = totalLent - totalBorrowed;
    const lines = [
      '🤝 <b>' + (t.debtsTitle || 'Qarzlar va kreditlar daftari') + ':</b>',
      '',
      '🟢 <b>' + (t.debtsToMe || 'Menga qaytarishlari kerak:') + '</b> ' + fmtNum(totalLent) + ' UZS',
      '🔴 <b>' + (t.debtsByMe || 'Men to‘lashim kerak:') + '</b> ' + fmtNum(totalBorrowed) + ' UZS',
      '⚖️ <b>' + (t.debtsNet || 'Sof balans:') + '</b> ' + (net >= 0 ? '+' : '') + fmtNum(net) + ' UZS',
      ''
    ];

    if (pendingDebts.length === 0) {
      lines.push('✨ ' + (t.debtsEmpty || 'Hozircha faol qarz yoki kreditlar yo‘q.'));
    } else {
      lines.push('📋 <b>' + (t.debtsActiveList || 'Faol qarzlar ro‘yxati:') + '</b>');
      pendingDebts.slice(0, 5).forEach(d => {
        const icon = d.type === 'lent' ? '🟢' : '🔴';
        const typeLabel = d.type === 'lent' ? (t.debtLent || 'Berilgan') : (d.type === 'credit' ? (t.debtCredit || 'Kredit') : (t.debtBorrowed || 'Olingan'));
        const due = d.dueDate ? ` (📅 ${d.dueDate})` : '';
        lines.push(`${icon} <b>${escapeHtml(d.person)}</b>: ${fmtNum(d.amount)} ${d.currency || 'UZS'} — <i>${typeLabel}</i>${due}`);
      });
      if (pendingDebts.length > 5) {
        lines.push(`<i>... yana ${pendingDebts.length - 5} ta qarz mavjud</i>`);
      }
    }

    lines.push('');
    lines.push(t.debtsFooter || 'Qarzlarni boshqarish va yangi yozuv qo‘shish uchun ilovani oching:');

    const buttons = [];
    if (WEBAPP_URL) {
      const appUrlWithLang = WEBAPP_URL + (WEBAPP_URL.includes('?') ? '&' : '?') + 'lang=' + encodeURIComponent(lang) + '&page=debts';
      buttons.push([{ text: t.btnOpenDebts || '🤝 Qarzlar daftarini ochish', web_app: { url: appUrlWithLang } }]);
    }

    await telegram('sendMessage', {
      chat_id: chatId,
      text: lines.join('\n'),
      parse_mode: 'HTML',
      reply_markup: buttons.length ? { inline_keyboard: buttons } : undefined
    });
  } catch (err) {
    console.error('handleDebtsCommand xatosi:', err.message);
    await telegram('sendMessage', { chat_id: chatId, text: '⚠️ ' + friendlyBotError(err) });
  }
}

function reportKeyboard(lang, enabled) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.uz, r = dailyReport.textsFor(lang);
  const buttons = [];
  if (WEBAPP_URL) {
    buttons.push([{ text: t.openApp, web_app: { url: WEBAPP_URL + (WEBAPP_URL.includes('?') ? '&' : '?') + 'lang=' + encodeURIComponent(lang) } }]);
  }
  buttons.push([enabled ? { text: r.turnOff, callback_data: 'report_off' } : { text: r.turnOn, callback_data: 'report_on' }]);
  return { inline_keyboard: buttons };
}

// Til ilovada ham o‘zgaradi, shuning uchun hisobot oldidan bazadan qayta o‘qiladi.
function getReportLanguage(userId, database = supabase) {
  userLanguages.delete(String(userId));
  return getUserLanguage(userId, database);
}

async function sendDailyReport(chatId, text, lang) {
  await telegram('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', reply_markup: reportKeyboard(lang, true) });
}

async function handleReportCommand(message, database = supabase) {
  const chatId = message.chat.id;
  if (message.chat.type && message.chat.type !== 'private') return;
  const lang = await getReportLanguage(chatId, database);
  const r = dailyReport.textsFor(lang);
  try {
    const enabled = await dailyReport.isReportEnabled(database, chatId);
    const { data: user, error } = await database.from('users').select('id').eq('telegram_id', chatId).maybeSingle();
    if (error) throw new Error(error.message);
    const now = new Date();
    const text = user && dailyReport.buildDailyReport(await dailyReport.loadReportRows(database, user.id, now), lang, now);
    await telegram('sendMessage', { chat_id: chatId, text: text || r.empty, parse_mode: 'HTML', reply_markup: reportKeyboard(lang, enabled) });
  } catch (error) {
    console.error('Hisobot buyrug‘i xatosi:', error.message);
    await telegram('sendMessage', { chat_id: chatId, text: r.failed });
  }
}

async function handleReportToggle(query, database = supabase) {
  const chatId = query.from.id, enabled = query.data === 'report_on';
  const lang = await getUserLanguage(chatId, database);
  const r = dailyReport.textsFor(lang);
  try {
    await dailyReport.setReportEnabled(database, chatId, enabled);
    await telegram('sendMessage', { chat_id: chatId, text: enabled ? r.on : r.off });
  } catch (error) {
    console.error('Hisobot sozlamasi xatosi:', error.message);
    await telegram('sendMessage', { chat_id: chatId, text: r.failed });
  }
}

function planDurationMonths(planId) {
  const explicitMonths = String(planId || '').match(/^months_(\d{1,2})$/);
  if (explicitMonths) {
    const months = Number(explicitMonths[1]);
    if (Number.isSafeInteger(months) && months >= 1 && months <= 36) return months;
  }
  const daysMatch = String(planId || '').match(/^days_(30|90|180|365)$/);
  if (daysMatch) return Number(daysMatch[1]) === 365 ? 12 : Number(daysMatch[1]) / 30;
  if (!planId || planId === 'unknown') return 1;
  const match = String(planId).match(/^(\d+)[_-]/);
  const months = match ? Number(match[1]) : 0;
  return Number.isSafeInteger(months) && months >= 1 && months <= 36 ? months : 1;
}

function durationDaysFromPlan(planId, months) {
  if (String(planId || '').startsWith('months_')) return months === 12 ? 365 : months * 30;
  const daysMatch = String(planId || '').match(/^days_(30|90|180|365)$/);
  if (daysMatch) return Number(daysMatch[1]);
  if (!planId || planId === 'unknown') return 30;
  if (months === 12) return 365;
  return months * 30;
}

function formatSubscriptionDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error('Obuna tugash sanasi noto‘g‘ri.');
  return String(date.getUTCDate()).padStart(2, '0') + '.' +
    String(date.getUTCMonth() + 1).padStart(2, '0') + '.' + date.getUTCFullYear();
}

async function grantSubscriptionDirectly(userId, durationDays, planId, database = supabase) {
  if (!database) throw new Error('Zaxira obuna xizmati sozlanmagan.');
  let currentExpiry = null;
  try {
    const userQuery = await database.from('users')
      .select('telegram_id, pro_expires_at, pro_until')
      .eq('telegram_id', userId)
      .maybeSingle();
    if (!userQuery.error && userQuery.data) {
      const storedExpiryValue = userQuery.data.pro_expires_at || userQuery.data.pro_until || userQuery.data.pro_expires;
      const storedExpiry = storedExpiryValue ? new Date(storedExpiryValue) : null;
      if (storedExpiry && !Number.isNaN(storedExpiry.getTime()) && storedExpiry > new Date()) {
        currentExpiry = storedExpiry;
      }
    }
  } catch (e) {
    console.warn('Joriy muddatni tekshirish xatosi:', e.message);
  }

  const now = new Date();
  const expiresAt = new Date((currentExpiry || now).getTime() + durationDays * 86400000).toISOString();

  // Try full upsert first (preserves test expectations)
  const fullPayload = {
    telegram_id: String(userId),
    is_pro: true,
    pro_status: 'pro',
    pro_until: expiresAt,
    pro_expires: expiresAt,
    pro_expires_at: expiresAt
  };
  const { error: userUpdateError } = await database.from('users').upsert(fullPayload, { onConflict: 'telegram_id' });
  if (userUpdateError) {
    console.warn('To‘liq ustunlar bilan saqlash xatosi:', userUpdateError.message, '- xavfsiz ustunlar bilan qayta urinilmoqda.');
    const safeVariants = [
      { telegram_id: String(userId), is_pro: true, pro_status: 'pro', pro_until: expiresAt, pro_expires_at: expiresAt },
      { telegram_id: String(userId), is_pro: true, pro_status: 'pro', pro_until: expiresAt },
      { telegram_id: String(userId), is_pro: true, pro_until: expiresAt },
      { telegram_id: String(userId), is_pro: true }
    ];
    let succeeded = false;
    for (const v of safeVariants) {
      const res = await database.from('users').upsert(v, { onConflict: 'telegram_id' });
      if (!res.error) {
        succeeded = true;
        break;
      }
      const updRes = await database.from('users').update(v).eq('telegram_id', userId);
      if (!updRes.error) {
        succeeded = true;
        break;
      }
    }
    if (!succeeded) {
      await database.from('users').update({ is_pro: true }).eq('telegram_id', userId).catch(() => {});
    }
  }

  try {
    const subscription = await database.from('subscriptions').upsert({
      user_telegram_id: userId,
      status: 'active',
      starts_at: now.toISOString(),
      expires_at: expiresAt,
      ends_at: expiresAt,
      source: 'manual_payment',
      note: 'Telegram orqali manual to‘lov tasdiqlandi (' + planId + ')',
      updated_at: now.toISOString()
    }, { onConflict: 'user_telegram_id' });
    if (subscription && subscription.error) throw subscription.error;
  } catch (error) {
    console.error('Obuna jadvalini sinxronlab bo‘lmadi:', error);
  }
  return expiresAt;
}

async function markManualPaymentApproved(userId, adminId, database = supabase, paymentId = null) {
  if (!database) return;
  const now = new Date().toISOString();
  const adminNum = Number(adminId) || adminId;
  try {
    if (paymentId) {
      await database.from('payments').update({
        status: 'paid',
        paid_at: now,
        provider_data: {
          approved_by: adminNum,
          approved_at: now,
          approval_source: 'telegram'
        }
      }).eq('id', paymentId);
    }
    const { data: payment, error: findError } = await database.from('payments')
      .select('id, provider_data')
      .eq('user_telegram_id', userId)
      .eq('provider', 'manual')
      .in('status', ['pending', 'review'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (findError) throw findError;
    if (payment) {
      await database.from('payments').update({
        status: 'paid',
        paid_at: now,
        provider_data: Object.assign({}, payment.provider_data || {}, {
          approved_by: adminNum,
          approved_at: now,
          approval_source: 'telegram'
        })
      }).eq('id', payment.id).in('status', ['pending', 'review']);
    }
  } catch (error) {
    console.error('Manual to‘lov holatini yangilab bo‘lmadi:', error);
  }
}

async function handleUserPlanSelection(query, database = supabase) {
  const data = String(query.data || '');
  const parts = data.split('_');
  const userId = Number(parts[1]);
  const planId = parts[2] || '1-month';
  const fileId = parts.slice(3).join('_');
  const months = planDurationMonths(planId);
  const priceMap = { '1-month': 14990, '3-month': 44990, '6-month': 89990, '12-month': 179990 };
  const price = priceMap[planId] || (months * 14990);

  if (database) {
    try {
      await database.from('payments').insert({
        user_telegram_id: userId,
        plan_id: planId,
        provider: 'manual',
        amount_uzs: price,
        duration_months: months,
        status: 'pending',
        expires_at: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString()
      });
    } catch (e) {
      console.error('userplan payment save error:', e.message);
    }
  }

  const paymentObj = {
    plan_id: planId,
    duration_months: months,
    amount_uzs: price
  };
  try {
    await sendReceiptToAdmins({ from: { id: userId }, chat: { id: userId } }, { file_id: fileId }, paymentObj);
  } catch (e) {
    console.error('userplan sendReceiptToAdmins error:', e.message);
  }

  const userLang = await getUserLanguage(userId, database);
  const userT = TRANSLATIONS[userLang] || TRANSLATIONS.uz;

  const message = query.message;
  if (message && message.chat && message.message_id) {
    await telegram('editMessageText', {
      chat_id: message.chat.id,
      message_id: message.message_id,
      text: userT.planSent(months)
    }).catch(() => {});
  }
}

const MAX_VOICE_SECONDS = 120;

// AI javobi 20+ soniya olishi mumkin: polling siklini to'xtatmaslik uchun kutmasdan ishga tushiramiz.
function runInBackground(promise) {
  promise.catch(error => console.error('AI yordamchi xatosi:', error.message));
}

async function handleAssistantMessage(message) {
  const chatId = message.chat.id;
  const actorId = (message.from && message.from.id) || chatId;
  let body;
  if (message.voice) {
    if (Number(message.voice.duration) > MAX_VOICE_SECONDS) {
      await telegram('sendMessage', { chat_id: chatId, text: '🎙 Ovozli xabar 2 daqiqadan oshmasin. Qisqaroq qilib qaytadan yuboring.' });
      return;
    }
    body = { voiceFileId: message.voice.file_id, voiceMimeType: message.voice.mime_type || 'audio/ogg' };
  } else {
    body = { text: String(message.text || '').trim() };
    if (!body.text) return;
  }
  await telegram('sendChatAction', { chat_id: chatId, action: 'typing' }).catch(() => {});
  try {
    const result = await backend('/api/ai/assistant', actorId, {
      method: 'POST',
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45000)
    });
    const undoIds = Array.isArray(result.undoIds) ? result.undoIds : [];
    const payload = { chat_id: chatId, text: String(result.reply || 'Tushunmadim, qaytadan ayting.') };
    if (undoIds.length) {
      payload.reply_markup = {
        inline_keyboard: undoIds.map((id, index) => [{
          text: undoIds.length > 1 ? '↩️ Bekor qilish (' + (index + 1) + ')' : '↩️ Bekor qilish',
          callback_data: 'aiundo:' + id
        }])
      };
    }
    await telegram('sendMessage', payload);
  } catch (error) {
    const text = error.status === 429
      ? '⏳ ' + error.message
      : '⚠️ ' + (error.message || 'AI hozir javob bera olmadi. Birozdan keyin qayta urinib ko‘ring.');
    await telegram('sendMessage', { chat_id: chatId, text }).catch(() => {});
  }
}

async function handleAssistantUndo(query) {
  const actorId = query.from && query.from.id;
  const chatId = (query.message && query.message.chat && query.message.chat.id) || actorId;
  const transactionId = String(query.data || '').slice('aiundo:'.length);
  let text;
  try {
    await backend('/api/transactions/' + encodeURIComponent(transactionId), actorId, { method: 'DELETE' });
    text = '↩️ Bekor qilindi.';
  } catch (error) {
    text = error.status === 404 ? 'ℹ️ Allaqachon bekor qilingan.' : '⚠️ Bekor qilib bo‘lmadi: ' + error.message;
  }
  await telegram('sendMessage', { chat_id: chatId, text }).catch(() => {});
}

async function handleCallbackQuery(query, database = supabase) {
  const callbackId = query.id;
  const actorId = query.from && query.from.id;
  const data = String(query.data || '');
  console.log(
    'Bosilgan callback:',
    query.data,
    'Kim bosdi:',
    actorId,
    'Env ADMIN_ID:',
    process.env.ADMIN_ID
  );
  await telegram('answerCallbackQuery', { callback_query_id: callbackId }).catch(() => {});

  if (data.startsWith('aiundo:')) {
    await handleAssistantUndo(query);
    return;
  }

  if (data === 'report_on' || data === 'report_off') {
    await handleReportToggle(query, database);
    return;
  }

  if (data.startsWith('userplan_')) {
    await handleUserPlanSelection(query, database);
    return;
  }

  if (data === 'setlang_prompt') {
    const lang = await getUserLanguage(actorId, database);
    const t = TRANSLATIONS[lang] || TRANSLATIONS.uz;
    await telegram('sendMessage', {
      chat_id: query.message && query.message.chat ? query.message.chat.id : actorId,
      text: t.selectLang,
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: getLanguageKeyboard()
      }
    });
    return;
  }

  if (data.startsWith('setlang_')) {
    const chosenLang = data.replace('setlang_', '');
    if (TRANSLATIONS[chosenLang]) {
      await setUserLanguage(actorId, chosenLang, database);
      const t = TRANSLATIONS[chosenLang];
      await telegram('sendMessage', {
        chat_id: query.message && query.message.chat ? query.message.chat.id : actorId,
        text: t.langChanged,
        parse_mode: 'HTML'
      });
      if (query.message && query.message.chat) {
        await handleStart({
          chat: { id: query.message.chat.id },
          from: query.from || { id: actorId }
        }, database);
      }
    }
    return;
  }

  if (!isAdmin(actorId)) {
    return;
  }

  const approve = data.match(/^approve_(\d+)(?:_([a-zA-Z0-9_-]*))?$/);
  const approvalDays = data.match(/^approve_days_(30|90|180|365)$/);
  const captionUserId = String(query.message && query.message.caption || '')
    .match(/Foydalanuvchi ID:\s*(\d+)/i);
  const approvalTargetId = approve && approve[1] || captionUserId && captionUserId[1];
  const isApproval = data.startsWith('approve_') && /^\d+$/.test(String(approvalTargetId || ''));
  const reject = data.match(/^reject_(\d+)$/);
  if (!isApproval && !reject) {
    return;
  }

  if (isApproval) {
    const message = query.message;
    const buttonKey = message && message.chat && message.message_id != null
      ? String(message.chat.id) + ':' + message.message_id + ':' + data
      : String(callbackId);
    if (handledApprovalButtons.has(buttonKey)) return;
    handledApprovalButtons.add(buttonKey);
    await updateCallbackMessage(query);
  }

  try {
    if (isApproval) {
      const userId = Number(approvalTargetId);
      const paymentId = String(query.message && query.message.caption || '')
        .match(/To‘lov ID:\s*([0-9a-f-]{36})/i);
      if (paymentId) {
        try {
          const approval = await backend(
            '/api/admin/payments/' + encodeURIComponent(paymentId[1]) + '/approve',
            actorId,
            { method: 'POST', body: JSON.stringify({}) }
          );
          await updateCallbackMessage(query, approval.alreadyProcessed
            ? 'ℹ️ Ushbu PRO ariza avval tasdiqlangan.'
            : '✅ PRO obuna faollashtirildi!');
          return;
        } catch (error) {
          console.warn('Backend orqali tasdiqlashda xatolik yuz berdi (' + (error.status || error.message) + '), to‘g‘ridan-to‘g‘ri zaxira usuliga o‘tilmoqda...');
        }
      }
      const captionMonthsMatch = String(query.message && query.message.caption || '')
        .match(/Obuna muddati:\s*(\d+)\s*oy/i);
      const captionMonths = captionMonthsMatch ? Number(captionMonthsMatch[1]) : 0;
      const planId = approvalDays
        ? 'days_' + approvalDays[1]
        : approve && approve[2] || 'unknown';
      let months = planDurationMonths(planId);
      if (months <= 1 && captionMonths > 0) {
        months = captionMonths;
      }
      const expiresAt = await grantSubscriptionDirectly(
        userId,
        durationDaysFromPlan(planId, months),
        planId,
        database
      );
      await markManualPaymentApproved(userId, actorId, database, paymentId ? paymentId[1] : null);
      const userLang = await getUserLanguage(userId, database);
      const userT = TRANSLATIONS[userLang] || TRANSLATIONS.uz;
      try {
        await telegram('sendMessage', {
          chat_id: userId,
          text: userT.proApproved(formatSubscriptionDate(expiresAt))
        });
      } catch (notificationError) {
        console.error('Obuna faollashgani haqida xabar yuborilmadi:', notificationError.message);
      }
      await updateCallbackMessage(query, '✅ PRO obuna faollashtirildi!');
    } else {
      const userId = Number(reject[1]);
      const paymentId = String(query.message && query.message.caption || '')
        .match(/To‘lov ID:\s*([0-9a-f-]{36})/i);
      if (paymentId) {
        await backend('/api/admin/payments/' + encodeURIComponent(paymentId[1]) + '/reject', actorId, {
          method: 'POST',
          body: JSON.stringify({ reason: 'Telegram orqali manual chek rad etildi' })
        });
      }
      const userLang = await getUserLanguage(userId, database);
      const userT = TRANSLATIONS[userLang] || TRANSLATIONS.uz;
      try {
        await telegram('sendMessage', {
          chat_id: userId,
          text: userT.proRejected
        });
      } catch (notificationError) {
        console.error('Rad etish haqida xabar yuborilmadi:', notificationError.message);
      }
      await updateCallbackMessage(query, '❌ Chek rad etildi');
    }
  } catch (error) {
    if (isApproval) {
      console.error('Tasdiqlash xatosi:', error);
      await updateCallbackMessage(query, '❌ Tasdiqlashda xatolik yuz berdi. Administrator loglarni tekshirsin.');
    } else {
      console.error('Rad etish xatosi:', error);
      await updateCallbackMessage(query, '❌ Rad etishda xatolik yuz berdi.');
    }
  }
}

async function updateCallbackMessage(query, captionStatus) {
  const message = query && query.message;
  if (message && message.chat && message.message_id != null) {
    try {
      if (captionStatus && message.caption) {
        await telegram('editMessageCaption', {
          chat_id: message.chat.id,
          message_id: message.message_id,
          caption: message.caption + '\n\n' + captionStatus,
          reply_markup: { inline_keyboard: [] }
        });
      } else {
        await telegram('editMessageReplyMarkup', {
          chat_id: message.chat.id,
          message_id: message.message_id,
          reply_markup: { inline_keyboard: [] }
        });
      }
    } catch (error) {
      console.error('Callback tugmalarini yangilab bo‘lmadi:', error.message);
    }
  }
}

async function handleAdminCommand(message, database = supabase) {
  const [command, ...args] = String(message.text || '').trim().split(/\s+/);
  const actorId = message.from.id;

  if (command === '/lang' || command === '/language' || command === '/til') {
    await handleLanguageCommand(message, database);
    return;
  }
  if (command === '/help' || command === '/yordam') {
    await handleHelpCommand(message, database);
    return;
  }
  if (command === '/kurs' || command === '/valyuta' || command === '/rates' || command === '/rate') {
    await handleCurrencyCommand(message, database);
    return;
  }
  if (command === '/qarz' || command === '/qarzlar' || command === '/debts' || command === '/debt' || command === '/kredit') {
    await handleDebtsCommand(message, database);
    return;
  }

  if (!isAdmin(actorId)) {
    await telegram('sendMessage', { chat_id: message.chat.id, text: 'Bu buyruq faqat administrator uchun.' });
    return;
  }

  try {
    if (command === '/admin' || command === '/prohelp') {
      await telegram('sendMessage', {
        chat_id: message.chat.id,
        text: [
          '<b>PRO administrator buyruqlari</b>',
          '/progrant TELEGRAM_ID OY — PRO berish',
          '/propromo TELEGRAM_ID OY — promo PRO berish',
          '/proextend TELEGRAM_ID OY — muddat uzaytirish',
          '/prorevoke TELEGRAM_ID — PRO bekor qilish',
          '/price TARIF_ID NARX OY — tarif sozlash',
          '/prousers — faol PRO foydalanuvchilari',
          '/propayments — to‘lovlar',
          '/prorevenue — tushum',
          '/card KARTA ISMI BANKI — to‘lov kartasini sozlash'
        ].join('\n'),
        parse_mode: 'HTML'
      });
      return;
    }

    if (command === '/card' || command === '/karta' || command === '/setcard') {
      const fullText = String(message.text || '').replace(/^\/(?:card|karta|setcard)\s*/i, '').trim();
      if (!fullText) {
        let current = {};
        if (database) {
          const { data } = await database.from('app_settings')
            .select('value').eq('key', 'manual_payment_details').maybeSingle();
          if (data && data.value) {
            try { current = JSON.parse(data.value); } catch (e) {}
          }
        }
        await telegram('sendMessage', {
          chat_id: message.chat.id,
          text: [
            '💳 <b>To‘lov kartasi sozlamalari</b>',
            '',
            'Joriy karta: <code>' + (current.account || 'Mavjud emas') + '</code>',
            'Egasi: <b>' + (current.accountName || 'Mavjud emas') + '</b>',
            'Bank: <b>' + (current.bank || 'Mavjud emas') + '</b>',
            '',
            '<b>O‘zgartirish uchun buyruq:</b>',
            '<code>/card KARTA_RAQAMI ISMI BANKI</code>',
            '',
            'Misol:',
            '<code>/card 8600123456789012 Abdurashid Qayumjonov Uzcard</code>'
          ].join('\n'),
          parse_mode: 'HTML'
        });
        return;
      }

      const digitsMatch = fullText.match(/^((?:\d[\s-]*){16,19})(.*)$/);
      if (!digitsMatch) {
        throw new Error('Karta raqami kamida 16 ta raqamdan iborat bo‘lishi kerak.\nMisol: /card 8600123456789012 Abdurashid Uzcard');
      }
      const rawDigits = digitsMatch[1].replace(/\D/g, '');
      const formattedCard = rawDigits.replace(/(\d{4})(?=\d)/g, '$1 ');
      const rest = digitsMatch[2].trim();
      const restParts = rest ? rest.split(/\s+/) : [];
      let holder = 'XARAJAT AI';
      let bank = 'Uzcard / Humo';
      if (restParts.length === 1) {
        holder = restParts[0];
      } else if (restParts.length >= 2) {
        bank = restParts.pop();
        holder = restParts.join(' ');
      }

      const details = {
        account: formattedCard,
        accountName: holder,
        bank: bank,
        instructions: 'To‘lovni amalga oshirgach, to‘lov chekini ushbu botga yuboring.'
      };

      if (database) {
        await database.from('app_settings').upsert({
          key: 'manual_payment_details',
          value: JSON.stringify(details),
          updated_at: new Date().toISOString()
        });
      }

      try {
        await backend('/api/admin/payment-details', actorId, {
          method: 'PUT',
          body: JSON.stringify(details)
        });
      } catch (e) {}

      await telegram('sendMessage', {
        chat_id: message.chat.id,
        text: [
          '✅ <b>To‘lov kartasi muvaffaqiyatli saqlandi!</b>',
          '',
          '💳 Karta: <code>' + formattedCard + '</code>',
          '👤 Egasi: <b>' + holder + '</b>',
          '🏦 Bank: <b>' + bank + '</b>',
          '',
          'Endi barcha foydalanuvchilar to‘lov qilayotganda ushbu karta ko‘rinadi.'
        ].join('\n'),
        parse_mode: 'HTML'
      });
      return;
    }

    if (command === '/progrant' || command === '/propromo' || command === '/proextend') {
      const telegramId = Number(args[0]);
      const months = Number(args[1]);
      if (!Number.isSafeInteger(telegramId) || telegramId <= 0 ||
          !Number.isSafeInteger(months) || months < 1 || months > 36) {
        throw new Error('Foydalanish: ' + command + ' TELEGRAM_ID OY (1–36)');
      }
      const endpoint = command === '/proextend' ? '/api/admin/subscriptions/extend' : '/api/admin/subscriptions/grant';
      const result = await backend(endpoint, actorId, {
        method: 'POST',
        body: JSON.stringify({
          telegramId,
          months,
          promo: command === '/propromo',
          note: 'Telegram admin: ' + actorId
        })
      });
      await telegram('sendMessage', {
        chat_id: message.chat.id,
        text: '✅ Obuna yangilandi. Tugash sanasi: ' + new Date(result.expiresAt).toLocaleDateString('uz-UZ')
      });
      return;
    }

    if (command === '/prorevoke') {
      const telegramId = Number(args[0]);
      if (!Number.isSafeInteger(telegramId) || telegramId <= 0) throw new Error('Foydalanish: /prorevoke TELEGRAM_ID');
      await backend('/api/admin/subscriptions/revoke', actorId, {
        method: 'POST',
        body: JSON.stringify({ telegramId })
      });
      await telegram('sendMessage', { chat_id: message.chat.id, text: '✅ PRO obunasi bekor qilindi.' });
      return;
    }

    if (command === '/price') {
      const planId = String(args[0] || '');
      const priceUzs = Number(args[1]);
      const durationMonths = Number(args[2]);
      if (!['1-month', '3-month', '12-month'].includes(planId) ||
          !Number.isSafeInteger(priceUzs) || priceUzs < 1000 ||
          !Number.isSafeInteger(durationMonths) || durationMonths < 1 || durationMonths > 36) {
        throw new Error('Foydalanish: /price 1-month|3-month|12-month NARX OY');
      }
      const result = await backend('/api/admin/plans/' + encodeURIComponent(planId), actorId, {
        method: 'PATCH',
        body: JSON.stringify({ priceUzs, durationMonths })
      });
      await telegram('sendMessage', {
        chat_id: message.chat.id,
        text: '✅ ' + result.name + ': ' + result.price_uzs.toLocaleString('uz-UZ') +
          ' UZS / ' + result.duration_months + ' oy'
      });
      return;
    }

    if (command === '/prousers') {
      const users = await backend('/api/admin/pro-users', actorId);
      const text = users.length
        ? users.map(item => '• ' + item.user_telegram_id + ' — ' + new Date(item.expires_at).toLocaleDateString('uz-UZ')).join('\n')
        : 'Faol PRO foydalanuvchilari yo‘q.';
      await telegram('sendMessage', { chat_id: message.chat.id, text: text.slice(0, 4000) });
      return;
    }

    if (command === '/propayments') {
      const payments = await backend('/api/admin/payments', actorId);
      const text = payments.slice(0, 25).map(item =>
        '• ' + item.provider.toUpperCase() + ' · ' + item.amount_uzs +
        ' UZS · ' + item.status + ' · ' + item.user_telegram_id
      ).join('\n') || 'To‘lovlar mavjud emas.';
      await telegram('sendMessage', { chat_id: message.chat.id, text: text.slice(0, 4000) });
      return;
    }

    if (command === '/prorevenue') {
      const revenue = await backend('/api/admin/revenue', actorId);
      await telegram('sendMessage', {
        chat_id: message.chat.id,
        text: 'Jami tushum: ' + Number(revenue.totalUzs).toLocaleString('uz-UZ') +
          ' UZS\nTo‘lovlar: ' + revenue.paymentCount
      });
    }
  } catch (error) {
    console.error('Admin buyrug‘i bajarilmadi:', error.message);
    await telegram('sendMessage', { chat_id: message.chat.id, text: '⚠️ ' + friendlyBotError(error) });
  }
}

async function startBot() {
  if (!TOKEN || !BOT_INTERNAL_SECRET || !WEBAPP_URL || !ADMIN_TELEGRAM_IDS.size) {
    throw new Error('BOT_TOKEN, ADMIN_ID, BOT_INTERNAL_SECRET va WEBAPP_URL muhit o‘zgaruvchilarini sozlang.');
  }
  console.log('Xarajat AI Telegram bot ishga tushdi.');
  if (supabase) {
    dailyReport.startDailyReports({ db: supabase, send: sendDailyReport, getLanguage: id => getReportLanguage(id, supabase) });
  }
  let offset = 0;

  while (true) {
    try {
      const query = new URLSearchParams({ offset: String(offset), timeout: '30' });
      const response = await fetch('https://api.telegram.org/bot' + TOKEN + '/getUpdates?' + query.toString());
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.description || 'Telegram polling xatosi');

      for (const update of data.result || []) {
        offset = update.update_id + 1;
        if (update.callback_query) {
          await handleCallbackQuery(update.callback_query);
          continue;
        }
        if (!update.message) continue;
        if (update.message.photo && update.message.photo.length) {
          await handlePaymentReceipt(update.message);
          continue;
        }
        const isPrivateChat = !update.message.chat.type || update.message.chat.type === 'private';
        if (update.message.voice) {
          if (isPrivateChat) runInBackground(handleAssistantMessage(update.message));
          continue;
        }
        if (!update.message.text) continue;
        if (/^\/start(?:@\w+)?(?:\s|$)/.test(update.message.text)) {
          await handleStart(update.message);
        } else if (/^\/(?:lang|language|til)(?:@\w+)?(?:\s|$)/i.test(update.message.text)) {
          await handleLanguageCommand(update.message);
        } else if (/^\/(?:help|yordam)(?:@\w+)?(?:\s|$)/i.test(update.message.text)) {
          await handleHelpCommand(update.message);
        } else if (/^\/(?:kurs|valyuta|rates?)(?:@\w+)?(?:\s|$)/i.test(update.message.text)) {
          await handleCurrencyCommand(update.message);
        } else if (/^\/(?:qarz(?:lar)?|debts?|kredit)(?:@\w+)?(?:\s|$)/i.test(update.message.text)) {
          await handleDebtsCommand(update.message);
        } else if (/^\/(?:hisobot|report|otchet)(?:@\w+)?(?:\s|$)/i.test(update.message.text)) {
          await handleReportCommand(update.message);
        } else if (update.message.text.startsWith('/')) {
          await handleAdminCommand(update.message);
        } else if (isPrivateChat) {
          runInBackground(handleAssistantMessage(update.message));
        }
      }
    } catch (error) {
      console.error('Bot xatosi:', error.message);
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
}

if (require.main === module) {
  startBot().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = {
  TRANSLATIONS,
  escapeHtml,
  friendlyBotError,
  grantSubscriptionDirectly,
  getLanguageKeyboard,
  handleAssistantMessage,
  getUserLanguage,
  setUserLanguage,
  syncUserMenuButton,
  handleCallbackQuery,
  handlePaymentReceipt,
  handleStart,
  handleLanguageCommand,
  handleHelpCommand,
  handleCurrencyCommand,
  handleDebtsCommand,
  handleReportCommand,
  getReportLanguage,
  handleAdminCommand,
  isAdmin,
  startBot
};
