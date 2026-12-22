# Mini app dizaynini sayqallash (6.5 → 10 maqsad)

## Nima uchun
Foydalanuvchi ilova dizayni 10/10 darajada bo'lishini xohlaydi (Monobank / Revolut sifati).
Halol baho: hozir 6.5/10 — ranglar va shrift kuchli, lekin tartib, izchillik va mayda xatolar sifatni tushiradi.

## Tanlangan yondashuv
**A — mavjud `index.html` ni bosqichma-bosqich sayqallash** (foydalanuvchi tanladi).

Ko'rib chiqilgan:
- A. Bosqichma-bosqich sayqal: funksiyalar buzilmaydi, har bosqich alohida tekshiriladi va ko'rsatiladi. ✅ tanlandi.
- B. Noldan qayta chizish: yangiroq ko'rinish, lekin ~4700 qatorli faylni qayta yozish ishlab turgan funksiyalarni (chek, qarz, AI, PRO, oila) buzish xavfi katta.

## Maqsadlar
- Hamma joyda bir xil raqam, valyuta, belgi va bo'shliq qoidalari.
- Asosiy amal (xarajat qo'shish) bir bosishda.
- Navigatsiya ≤ 5 bo'lim.
- Qorong'i va yorug' rejim ikkalasi ham to'liq.
- Silliq, lekin ortiqcha bo'lmagan animatsiyalar; `prefers-reduced-motion` hurmat qilinadi.

## Maqsad emas
- Yangi funksiya qo'shish, backend yoki bot o'zgarishlari.
- Brend ranglarini (to'q yashil) almashtirish.

## Anti-maqsad
- Birorta mavjud funksiya ishlamay qolishi.
- uz/ru/en tarjimalardan birining buzilishi.

## Bosqichlar (har biridan keyin foydalanuvchi "tayyor" deydi)

### 1. Xatolar va izchillik
- Tez amal tugmalaridagi SVG belgilar ko'rinmaydi: `.quick-btn-icon svg` ga `stroke: currentColor` qo'shish.
- `fmt()` hamma joyda `5 397 000` (bo'shliq bilan) qaytarsin — `toLocaleString` ga tayanmasdan.
- Summalar yonidagi `UZS` yozuvi foydalanuvchiga ko'rinadigan joylarda `so'm` bo'lsin (valyuta tanlovi va konvertor `UZS` bo'lib qoladi).
- Sozlamalar tugmalari: aralash belgilar (◐ ▦ ◉ ?) o'rniga bir xil chiziqli SVG belgilar, matn chapga tekislangan ro'yxat ko'rinishi (uz/ru/en).
- Sarlavha: `XARAJAT AI` → `Xarajat AI` (kirish ekrani bilan bir xil).

### 2. Yangi pastki menyu (avval rasm ko'rsatiladi)
- 5 bo'lim + o'rtada katta ＋ tugma; ＋ pastdan chiqadigan oynada xarajat/kirim qo'shish formasi.
- Chek, PRO va boshqa bo'limlar ichki sahifalar orqali ochiladi.

### 3. Bosh sahifa (avval rasm ko'rsatiladi)
- Balans → so'nggi operatsiyalar → qisqa grafik; kurslar, oila reklamasi va forma o'z joyiga ko'chadi.

### 4. Qolgan sahifalar
- Statistika, budjet, chek, PRO, sozlamalar, yorug' rejim (pastki menyu ham).

### 5. Jilo
- Raqamlar sanab chiqishi, yuklanish skeletlari, Telegram `HapticFeedback`, kontrast tekshiruvi.

## Cheklovlar
- Bitta `index.html` (vanilla JS), Render serverdan beriladi.
- `npm test` dagi mavjud 69 ta o'tadigan test o'tishda davom etishi kerak (3 ta eski xato avvaldan bor).
- Har bosqichdan keyin Playwright bilan qorong'i/yorug' skrinshotlar va JS xatolar tekshiruvi.
- `main` ga faqat foydalanuvchi ruxsati bilan.

## Quruvchiga qoldirilgan
- Aniq SVG belgilar to'plami, bo'shliq qiymatlari, animatsiya vaqtlari — mavjud uslubga mos holda.
