// Kunlik hisobot: shu kuni yozuv kiritgan odamlarga soat 21:00 dan keyin bir marta yuboriladi.
const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const REPORT_HOUR = 21;
const PAGE = 1000;
const OFF_KEY = 'daily_report_off:';
const SENT_KEY = 'daily_report_sent:';

const EMOJI = {
  'Oziq-ovqat': '🍔', 'Transport': '🚕', 'Uy-joy': '🏠', 'Kiyim': '👕', "Sog'liq": '💊', "Ko'ngilochar": '🎉',
  'Ish haqi': '💰', 'Biznes': '💼', "Sovg'a": '🎁', "Qo'shimcha": '➕', 'Boshqa kirim': '📥'
};
const CATEGORY_NAMES = {
  ru: { 'Oziq-ovqat': 'Продукты', 'Transport': 'Транспорт', 'Uy-joy': 'Жильё', 'Kiyim': 'Одежда', "Sog'liq": 'Здоровье', "Ko'ngilochar": 'Развлечения', 'Boshqa': 'Другое' },
  en: { 'Oziq-ovqat': 'Food', 'Transport': 'Transport', 'Uy-joy': 'Housing', 'Kiyim': 'Clothing', "Sog'liq": 'Health', "Ko'ngilochar": 'Entertainment', 'Boshqa': 'Other' }
};
const TEXTS = {
  uz: {
    months: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
    date: (d, m) => d + '-' + m, title: 'Kunlik hisobot', currency: 'so‘m',
    expense: 'Xarajat', income: 'Kirim', others: 'Qolganlari',
    less: x => '🟢 Odatdagi kuningizdan kam. O‘rtacha kunlik xarajat: ' + x,
    more: x => '🟠 Odatdagi kuningizdan ko‘p. O‘rtacha kunlik xarajat: ' + x,
    month: x => '🗓 Shu oy jami xarajat: ' + x,
    week: x => '📅 Shu hafta: ' + x, weekLess: p => ' (o‘tgan haftadan ' + p + '% kam)', weekMore: p => ' (o‘tgan haftadan ' + p + '% ko‘p)',
    empty: 'Bugun hali hech narsa yozilmagan. Masalan, «taksi 20 ming» deb yozing yoki ovozli xabar yuboring.',
    turnOff: '🔕 Kunlik hisobotni o‘chirish', turnOn: '🔔 Kunlik hisobotni yoqish',
    off: '🔕 Kunlik hisobot o‘chirildi. Qayta yoqish: /hisobot', on: '🔔 Kunlik hisobot yoqildi. Har kuni soat 21:00 da keladi.',
    failed: '⚠️ Hisobotni hozir tayyorlab bo‘lmadi. Birozdan so‘ng qayta urinib ko‘ring.'
  },
  ru: {
    months: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
    date: (d, m) => d + ' ' + m, title: 'Отчёт за день', currency: 'сум',
    expense: 'Расход', income: 'Доход', others: 'Остальное',
    less: x => '🟢 Меньше обычного дня. Средний расход в день: ' + x,
    more: x => '🟠 Больше обычного дня. Средний расход в день: ' + x,
    month: x => '🗓 Расходы за этот месяц: ' + x,
    week: x => '📅 Эта неделя: ' + x, weekLess: p => ' (на ' + p + '% меньше прошлой)', weekMore: p => ' (на ' + p + '% больше прошлой)',
    empty: 'Сегодня пока нет записей. Напишите, например, «такси 20 тысяч» или отправьте голосовое сообщение.',
    turnOff: '🔕 Отключить отчёт за день', turnOn: '🔔 Включить отчёт за день',
    off: '🔕 Отчёт за день отключён. Включить снова: /hisobot', on: '🔔 Отчёт за день включён. Он приходит каждый день в 21:00.',
    failed: '⚠️ Сейчас не удалось подготовить отчёт. Попробуйте чуть позже.'
  },
  en: {
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    date: (d, m) => d + ' ' + m, title: 'Daily report', currency: 'UZS',
    expense: 'Expenses', income: 'Income', others: 'Everything else',
    less: x => '🟢 Less than your usual day. Average daily spending: ' + x,
    more: x => '🟠 More than your usual day. Average daily spending: ' + x,
    month: x => '🗓 Spent this month: ' + x,
    week: x => '📅 This week: ' + x, weekLess: p => ' (' + p + '% less than last week)', weekMore: p => ' (' + p + '% more than last week)',
    empty: 'Nothing recorded today yet. Type something like "taxi 20 thousand" or send a voice message.',
    turnOff: '🔕 Turn off the daily report', turnOn: '🔔 Turn on the daily report',
    off: '🔕 Daily report is off. Turn it on again: /hisobot', on: '🔔 Daily report is on. It arrives every day at 21:00.',
    failed: '⚠️ The report could not be prepared right now. Please try again shortly.'
  }
};
const textsFor = lang => TEXTS[lang] || TEXTS.uz;
const escapeHtml = value => String(value).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const formatAmount = amount => String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

// Toshkent bo‘yicha kun: boshlanish vaqti, soat, oy va hafta boshi.
function tashkentDay(now) {
  const local = new Date(now.getTime() + TASHKENT_OFFSET_MS);
  const start = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - TASHKENT_OFFSET_MS;
  const weekday = (local.getUTCDay() + 6) % 7; // dushanba = 0
  return {
    key: local.toISOString().slice(0, 10), hour: local.getUTCHours(), day: local.getUTCDate(), month: local.getUTCMonth(),
    weekday, start, end: start + DAY_MS,
    monthStart: Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - TASHKENT_OFFSET_MS,
    weekStart: start - weekday * DAY_MS
  };
}

function buildDailyReport(rows, lang, now) {
  const t = textsFor(lang), day = tashkentDay(now);
  const money = amount => formatAmount(amount) + ' ' + t.currency;
  const spent = (from, to) => rows.reduce((sum, r) => {
    const at = new Date(r.date).getTime();
    return r.type === 'expense' && at >= from && at < to ? sum + Number(r.amount) : sum;
  }, 0);
  const today = rows.filter(r => { const at = new Date(r.date).getTime(); return at >= day.start && at < day.end; });
  if (!today.length) return null;

  const byCategory = {};
  let expense = 0, income = 0;
  for (const r of today) {
    if (r.type === 'income') { income += Number(r.amount); continue; }
    expense += Number(r.amount);
    byCategory[r.category] = (byCategory[r.category] || 0) + Number(r.amount);
  }
  const lines = ['📊 <b>' + t.title + '</b> · ' + t.date(day.day, t.months[day.month]), ''];
  if (expense) lines.push('➖ ' + t.expense + ': <b>' + money(expense) + '</b>');
  const categories = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  for (const [name, sum] of categories.slice(0, 5)) {
    const label = (CATEGORY_NAMES[lang] || {})[name] || name;
    lines.push('   ' + (EMOJI[name] || '📦') + ' ' + escapeHtml(label) + ' · ' + money(sum));
  }
  if (categories.length > 5) lines.push('   ' + t.others + ' · ' + money(categories.slice(5).reduce((s, c) => s + c[1], 0)));
  if (income) lines.push('➕ ' + t.income + ': <b>+' + money(income) + '</b>');
  lines.push('');

  // Taqqoslash faqat oldingi haftada kamida uch kun yozuv bo‘lsa ma’noli.
  const weekAgo = day.start - 7 * DAY_MS;
  const activeDays = new Set(rows.filter(r => {
    const at = new Date(r.date).getTime();
    return r.type === 'expense' && at >= weekAgo && at < day.start;
  }).map(r => tashkentDay(new Date(r.date)).key));
  const usual = spent(weekAgo, day.start) / 7;
  if (expense && activeDays.size >= 3 && Math.round(usual) !== expense) {
    lines.push(expense < usual ? t.less(money(usual)) : t.more(money(usual)));
  }
  if (day.weekday === 6) {
    const week = spent(day.weekStart, day.end), previous = spent(day.weekStart - 7 * DAY_MS, day.weekStart);
    const change = previous ? Math.round((week - previous) / previous * 100) : 0;
    if (week) lines.push(t.week(money(week)) + (change < 0 ? t.weekLess(-change) : change > 0 ? t.weekMore(change) : ''));
  }
  const month = spent(day.monthStart, day.end);
  if (month) lines.push(t.month(money(month)));
  return lines.join('\n').trim();
}

async function allRows(makeQuery) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await makeQuery().order('id').range(from, from + PAGE - 1);
    if (error) throw new Error('Hisobot ma’lumotini yuklab bo‘lmadi: ' + error.message);
    rows.push(...(data || []));
    if (!data || data.length < PAGE) return rows;
  }
}

function loadReportRows(db, userId, now) {
  const day = tashkentDay(now);
  const from = Math.min(day.monthStart, day.start - 13 * DAY_MS);
  return allRows(() => db.from('transactions').select('id, type, amount, category, date').eq('user_id', userId)
    .gte('date', new Date(from).toISOString()).lt('date', new Date(day.end).toISOString()));
}

async function readSetting(db, key) {
  const { data, error } = await db.from('app_settings').select('value').eq('key', key).maybeSingle();
  if (error) throw new Error('Sozlamani o‘qib bo‘lmadi: ' + error.message);
  return data ? data.value : null;
}

async function isReportEnabled(db, telegramId) {
  return await readSetting(db, OFF_KEY + telegramId) !== 'true';
}

async function setReportEnabled(db, telegramId, enabled) {
  const { error } = await db.from('app_settings')
    .upsert({ key: OFF_KEY + telegramId, value: enabled ? 'false' : 'true', updated_at: new Date().toISOString() });
  if (error) throw new Error('Sozlamani saqlab bo‘lmadi: ' + error.message);
}

// Bir kunda bitta hisobot: ikkita server bir vaqtda ishlasa ham faqat bittasi "band" qila oladi.
async function claimDay(db, telegramId, dayKey) {
  const key = SENT_KEY + telegramId, updated_at = new Date().toISOString();
  const { data, error } = await db.from('app_settings').update({ value: dayKey, updated_at })
    .eq('key', key).neq('value', dayKey).select('key');
  if (error) throw new Error('Hisobot belgisini saqlab bo‘lmadi: ' + error.message);
  if (data && data.length) return true;
  const inserted = await db.from('app_settings').insert({ key, value: dayKey, updated_at });
  if (inserted.error && inserted.error.code !== '23505') throw new Error('Hisobot belgisini saqlab bo‘lmadi: ' + inserted.error.message);
  return !inserted.error;
}

// true qaytarsa, bugungi ish tugagan.
async function runDailyReports({ db, now = new Date(), send, getLanguage, pause = 0 }) {
  const day = tashkentDay(now);
  if (day.hour < REPORT_HOUR) return false;
  if (await readSetting(db, 'notifications_enabled') === 'false') return true;
  const today = await allRows(() => db.from('transactions').select('id, user_id')
    .gte('date', new Date(day.start).toISOString()).lt('date', new Date(day.end).toISOString()));
  const ids = [...new Set(today.map(r => r.user_id))];
  let complete = true;
  for (let i = 0; i < ids.length; i += 100) {
    const { data: users, error } = await db.from('users').select('id, telegram_id').in('id', ids.slice(i, i + 100));
    if (error) throw new Error('Foydalanuvchilarni yuklab bo‘lmadi: ' + error.message);
    for (const user of users || []) {
      let claimed = false;
      try {
        if (!await isReportEnabled(db, user.telegram_id)) continue;
        const lang = await getLanguage(user.telegram_id);
        const text = buildDailyReport(await loadReportRows(db, user.id, now), lang, now);
        if (!text || !await claimDay(db, user.telegram_id, day.key)) continue;
        claimed = true;
        await send(user.telegram_id, text, lang);
      } catch (error) {
        if (!claimed) complete = false; // baza xatosi: keyingi urinishda qayta ko‘riladi
        console.error('Kunlik hisobot yuborilmadi:', error.message);
      }
      if (pause) await new Promise(resolve => setTimeout(resolve, pause));
    }
  }
  return complete;
}

function startDailyReports(options) {
  let doneDay = '', running = false;
  const tick = async () => {
    const now = new Date(), key = tashkentDay(now).key;
    if (running || doneDay === key) return;
    running = true;
    try { if (await runDailyReports(Object.assign({ pause: 50 }, options, { now }))) doneDay = key; }
    catch (error) { console.error('Kunlik hisobot xatosi:', error.message); }
    finally { running = false; }
  };
  tick();
  return setInterval(tick, 60 * 1000);
}

module.exports = {
  buildDailyReport, isReportEnabled, loadReportRows, runDailyReports, setReportEnabled, startDailyReports, tashkentDay, textsFor
};
