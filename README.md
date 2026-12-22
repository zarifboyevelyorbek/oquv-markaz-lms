# O'quv markaz boshqaruv tizimi

Excel'da yuritilayotgan o'quv markazni bitta veb-tizimga to'liq ko'chirish loyihasi.

> Bu hujjat texnik topshiriq va qurish rejasi. Kod hali yozilmagan. "O'rnatish" bo'limidagi buyruqlar kod tayyor bo'lgandan keyin ishlaydi.

## 1. Maqsad

- Barcha o'quvchi, guruh, davomat va to'lov ma'lumotlari bitta bazada bo'ladi.
- Qarzdorlar avtomatik hisoblanadi.
- Ota-onaga xabar avtomatik boradi.
- Direktor daromad, xarajat va foydani istalgan paytda ko'radi.
- Excel butunlay to'xtatiladi (parallel sinovdan keyin).

## 2. Rollar va ruxsatlar

| Imkoniyat | Direktor | Administrator | O'qituvchi |
|---|---|---|---|
| Lid va o'quvchilar | hammasi | hammasi | faqat o'z guruhi (telefonlarsiz) |
| Guruh va jadval | hammasi | hammasi | o'ziniki (ko'rish) |
| Davomat va baho | hammasi | hammasi | o'z guruhi |
| To'lov qabul qilish | ha | ha | yo'q |
| To'lovni bekor qilish | ha | yo'q | yo'q |
| Xarajat, oylik, foyda | ha | yo'q | faqat o'z oyligi |
| Foydalanuvchi va sozlamalar | ha | yo'q | yo'q |

Ota-ona va o'quvchi tizimga kirmaydi, Telegram bot orqali ma'lumot oladi.

## 3. Modullar

### 3.1 Kirish va xavfsizlik
- Login va parol, rolga qarab menyu
- Parolni o'zgartirish, xodimni bloklash
- Noto'g'ri urinishlarni cheklash
- Amallar jurnali (kim, qachon, nimani o'zgartirdi)

### 3.2 Lidlar (qiziqqanlar)
- Ism, telefon, qiziqqan kurs, qayerdan eshitgani
- Holat: yangi → qo'ng'iroq qilindi → sinov darsi → yozildi / rad etdi
- Keyingi qo'ng'iroq sanasi va eslatma
- Bir tugma bilan o'quvchiga aylantirish

### 3.3 O'quvchilar
- F.I.Sh., tug'ilgan sana, telefon, ota-ona ismi va telefoni, izoh
- Holat: faol, muzlatilgan, ketgan, bitirgan
- Qidiruv va filtr
- Profil: guruhlari, davomati, to'lovlari, qarzi, baholari
- Takroriy yozuvdan ogohlantirish (bir xil ism va telefon)
- O'quvchi o'chirilmaydi, arxivlanadi

### 3.4 Kurslar va guruhlar
- Kurs: nomi, oylik narxi, davomiyligi
- Guruh: nomi, kurs, o'qituvchi, dars kunlari, boshlanish va tugash vaqti, boshlanish sanasi
- Bitta o'qituvchida 2, 3 yoki undan ko'p guruh bo'lishi mumkin, har birining o'z vaqti bor
- O'qituvchi sahifasida uning barcha guruhlari va vaqtlari ko'rinadi
- O'quvchini qo'shish, ko'chirish, chiqarish (tarixi saqlanadi)
- Bitta o'quvchi bir nechta guruhda bo'la oladi

### 3.5 Dars jadvali
- Haftalik va kunlik ko'rinish
- Bitta o'qituvchining ikki guruhi bir vaqtga tushsa, saqlanmaydi
- Darsni bekor qilish yoki ko'chirish
- Bayram va dam olish kunlari

### 3.6 Davomat va baho
- Holat: keldi, kechikdi, kelmadi, sababli
- O'qituvchi guruhni tanlaydi, ro'yxatdan har bir o'quvchini belgilaydi va saqlaydi (telefondan)
- Bugungi guruhlar vaqti bo'yicha tartiblanib chiqadi
- O'quvchi profilida va guruh jadvalida oylik yo'qlama tarixi
- Belgilanmagan darslar administratorga ko'rinadi
- Uy vazifasi va test bahosi, izoh

### 3.7 To'lovlar
- Har oy avtomatik hisob (invoice) yaratiladi
- Har bir o'quvchida oy bo'yicha holat: **To'lagan**, **Qisman**, **To'lamagan**
- To'lov tarixi: qaysi sanada, qancha, qaysi usulda, qaysi oy va guruh uchun, kim qabul qilgan
- Ro'yxatni oy, guruh va holat bo'yicha saralash
- Naqd, karta, bank o'tkazmasi
- Qisman to'lov va oldindan to'lov
- Chegirma: foiz yoki summa, sababi bilan
- Chek chop etish
- To'lov o'chirilmaydi, sababi yozilib bekor qilinadi
- Qarzdorlar ro'yxati (guruh va muddat bo'yicha)

### 3.8 Moliya
- Kassa, karta va bank hisoblari
- Xarajat toifalari: ijara, oylik, kommunal, reklama va boshqalar
- Hisoblar orasida o'tkazma
- Kunlik kassa yopish
- Oylik daromad, xarajat, foyda

### 3.9 O'qituvchi oyligi
- Usullar: belgilangan summa, tushumdan foiz, har bir dars uchun
- Avans, qolgan summa, to'langan tarix

### 3.10 Xabarnomalar
- Telegram bot (asosiy) va SMS (Eskiz.uz)
- Darsga kelmadi, to'lov muddati yaqin, qarzdorlik, dars bekor bo'ldi
- Guruhga yoki hammaga e'lon
- Yuborilganlar tarixi, xato bo'lsa qayta urinish

Eslatma: Telegram bot faqat unga o'zi /start bosgan odamga yozadi. SMS matnlari Eskiz'da oldindan tasdiqlanishi kerak.

#### Yo'qlamadan keyin ota-onaga xabar

O'qituvchi **Saqlash** tugmasini bosgach, har bir o'quvchining ota-onasiga avtomatik xabar ketadi.

| Holat | Xabar matni |
|---|---|
| Keldi | `{F.I.Sh.} {sana} kuni o'quv mashg'ulotlariga keldi.` |
| Kechikdi | `{F.I.Sh.} {sana} kuni o'quv mashg'ulotlariga kechikib keldi.` |
| Kelmadi | `{F.I.Sh.} {sana} kuni o'quv mashg'ulotlariga kelmadi.` |
| Sababli | `{F.I.Sh.} {sana} kuni sababli mashg'ulotga qatnashmadi.` |

Qoidalar:
- Matnlarni direktor Sozlamalarda o'zgartira oladi (guruh nomi va vaqtini ham qo'shish mumkin).
- Bitta dars uchun xabar bir marta ketadi, qayta saqlash takror yubormaydi.
- O'qituvchi holatni tuzatsa, ota-onaga "Tuzatish:" deb yangi xabar boradi.
- Avval Telegram orqali (bepul), ota-ona botga ulanmagan bo'lsa SMS orqali (pullik).
- Xabar navbatga qo'yiladi: internet yoki SMS xizmati ishlamasa ham yo'qlama saqlanadi.
- Yuborilmagan xabarlar administratorga ko'rinadi.

Ota-onani botga ulash: ota-ona `/start` bosadi va "Raqamni yuborish" tugmasi orqali telefonini ulashadi. Raqam bazadagi ota-ona raqami bilan mos kelsa, farzandiga bog'lanadi. Bir ota-onaning bir nechta farzandi bo'lishi mumkin.

### 3.11 Bosh sahifa va hisobotlar
- Bugungi darslar, tushum, kelmaganlar, qarzdorlar
- Yangi va ketgan o'quvchilar (oylik)
- Guruhlar to'lganligi
- Lidlardan o'quvchiga aylanish foizi
- Har bir hisobotni Excel'ga yuklash

## 4. Hisob-kitob qoidalari

Quyidagilar boshlang'ich taxmin. **Kod yozishdan oldin markaz bilan tasdiqlang.**

1. To'lov oylik. Har bir guruhga yozilish uchun oyiga bitta hisob yaratiladi.
2. Oy o'rtasida kelgan o'quvchi: `oylik narx × qolgan darslar / oydagi darslar`.
3. To'lov eng eski qarzga birinchi yoziladi.
4. `Qarz = hisoblar yig'indisi − to'lovlar yig'indisi`. Manfiy chiqsa, oldindan to'lov.
5. Muzlatilgan davr uchun hisob yozilmaydi.
6. To'lov muddati: har oyning 10-sanasi (sozlamada o'zgaradi).
7. Summalar butun so'mda saqlanadi.
8. Kurs narxi o'zgarsa, eski hisoblar o'zgarmaydi.

## 5. Texnologiyalar

| Qism | Tanlov |
|---|---|
| Backend | Node.js, Express, TypeScript |
| Baza | PostgreSQL 16, Prisma 7 |
| Frontend | React, Vite, Tailwind |
| Login | JWT, parollar bcrypt yoki argon2 |
| Tekshirish | Zod |
| Bot | grammY |
| Ishga tushirish | Docker, Nginx, HTTPS |

## 6. Papkalar tuzilishi

```
oquv-markaz/
├── backend/
│   ├── prisma/            # schema.prisma, migratsiyalar, seed
│   ├── prisma.config.ts
│   └── src/
│       ├── modules/       # auth, leads, students, groups, ...
│       ├── middleware/    # auth, rol, xatolar
│       ├── jobs/          # oylik hisob, eslatmalar, zaxira
│       ├── bot/
│       └── server.ts
├── frontend/src/          # pages, components, api
├── import/                # Excel shablonlari
├── docker-compose.yml
└── README.md
```

## 7. Ma'lumotlar bazasi

| Jadval | Asosiy maydonlar |
|---|---|
| User | ism, login, passwordHash, role, isActive |
| Lead | ism, telefon, courseId, manba, status, nextCallAt |
| Student | ism, tug'ilgan sana, telefon, status |
| Guardian | studentId, ism, telefon, telegramChatId |
| Course | nom, monthlyPrice |
| Group | name, courseId, teacherId, startDate, status |
| ScheduleSlot | groupId, hafta kuni, startTime, endTime |
| Enrollment | studentId, groupId, joinedAt, leftAt, chegirma |
| Lesson | groupId, sana, vaqt, status |
| Attendance | lessonId, studentId, status (lesson+student takrorlanmas) |
| Grade | lessonId, studentId, ball, izoh |
| Invoice | enrollmentId, period, amount, dueDate (enrollment+period takrorlanmas) |
| Payment | studentId, amount, method, accountId, paidAt, voidedAt, voidReason |
| PaymentAllocation | paymentId, invoiceId, amount |
| Account | nom, turi, boshlang'ich qoldiq |
| Transaction | accountId, categoryId, turi, amount, sana, izoh |
| Salary | teacherId, period, amount, paidAmount |
| Notification | qabul qiluvchi, kanal, matn, status, sentAt |
| AuditLog | userId, amal, obyekt, eski va yangi qiymat, vaqt |
| Setting | kalit, qiymat |

## 8. API (`/api/v1`)

| Yo'l | Vazifa |
|---|---|
| `POST /auth/login` | kirish |
| `/users` | xodimlar |
| `/leads`, `POST /leads/:id/convert` | lidlar |
| `/students`, `/students/:id/balance` | o'quvchilar |
| `/courses`, `/groups` | ma'lumotnomalar |
| `POST /groups/:id/students` | guruhga qo'shish |
| `/lessons`, `PUT /lessons/:id/attendance` | dars va davomat |
| `/invoices`, `POST /invoices/generate` | hisoblar |
| `/payments`, `POST /payments/:id/void` | to'lovlar |
| `/transactions`, `/accounts`, `/salaries` | moliya |
| `/notifications` | xabarlar |
| `/reports/*` | hisobotlar |
| `POST /import` | Excel import |

Har bir yo'lda rol serverda tekshiriladi. Tugmani yashirishning o'zi yetarli emas.

## 9. Ekranlar

Kirish, Bosh sahifa, Lidlar, O'quvchilar, O'quvchi profili, Guruhlar, Jadval, Davomat (telefon uchun), To'lovlar, Qarzdorlar, Moliya, Oylik, Xabarlar, Hisobotlar, Xodimlar, Sozlamalar.

## 10. Excel'dan ko'chirish

Bu eng muhim bosqich.

1. Markazdan barcha Excel fayllarini oling va asl nusxasini saqlab qo'ying.
2. Ma'lumotni shablonlarga tartiblang:

| Fayl | Ustunlar |
|---|---|
| teachers.xlsx | ism, telefon, oylik usuli, stavka |
| courses.xlsx | nom, oylik narx |
| groups.xlsx | guruh, kurs, o'qituvchi, kunlar, boshlanish va tugash vaqti |
| students.xlsx | ism, telefon, ota-ona, ota-ona telefoni, tug'ilgan sana |
| enrollments.xlsx | o'quvchi telefoni, ism, guruh, qo'shilgan sana, chegirma |
| balances.xlsx | o'quvchi telefoni, ism, guruh, qarz yoki oldindan to'lov, qaysi sanaga |
| payments.xlsx | o'quvchi telefoni, ism, guruh, to'lov sanasi, summa, qaysi oy uchun |

Eski to'lovlar (payments.xlsx) faqat tarix sifatida ko'rsatiladi va qarzga qo'shilmaydi. Boshlang'ich qarz balances.xlsx'dan olinadi.

3. Telefonlarni `+998XXXXXXXXX` ko'rinishiga keltiring, takroriylarni tekshiring.
4. Import avval **sinov rejimida** ishlaydi: xato qatorlarni ko'rsatadi, bazaga yozmaydi.
5. Xatolar tuzatilgach, import bitta tranzaksiyada bajariladi.
6. Solishtiring: o'quvchilar soni, guruhlar soni va umumiy qarz Excel bilan bir xil bo'lishi shart.
7. 2–4 hafta Excel va tizimni parallel yuriting.
8. Raqamlar mos kelsa, Excel to'xtatiladi.

## 11. Xavfsizlik va zaxira

- HTTPS majburiy
- `.env` fayli Git'ga qo'shilmaydi
- Har kecha avtomatik zaxira, nusxasi boshqa joyda ham saqlanadi
- Oyiga bir marta zaxiradan tiklashni sinab ko'ring
- Ma'lumotlar orasida bolalarniki bor: server tanlashdan oldin O'zbekistonning shaxsiy ma'lumotlar qonuni talablarini (ma'lumot qayerda saqlanishi, rozilik) tekshiring

## 12. O'rnatish (kod tayyor bo'lgach)

Kerak: Node.js (Prisma 7 qo'llaydigan LTS), Docker, Git.

`backend/.env`:

```
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/oquv_markaz"
JWT_SECRET="uzun-tasodifiy-matn"
TELEGRAM_BOT_TOKEN=""
ESKIZ_EMAIL=""
ESKIZ_PASSWORD=""
```

`prisma.config.ts` boshida `import "dotenv/config";` bo'lishi kerak, aks holda `DATABASE_URL` topilmaydi.

```bash
docker compose up -d
cd backend
npm install
npx prisma migrate dev --name init
npx prisma generate
npm run seed
npm run dev

# boshqa terminalda
cd frontend
npm install
npm run dev
```

Serverga qo'yishda `migrate dev` emas, `npx prisma migrate deploy` ishlatiladi.

## 13. Qurish bosqichlari

| Bosqich | Nima qilinadi | Tayyor hisoblanadi, agar |
|---|---|---|
| 1 | Baza, login, rollar | uch rol ham to'g'ri cheklangan |
| 2 | Kurs, guruh, o'quvchi | guruhga o'quvchi qo'shiladi |
| 3 | Excel import | sonlar Excel bilan mos |
| 4 | Hisoblar, to'lovlar, qarz | qarz qo'lda hisoblangani bilan bir xil |
| 5 | Jadval va davomat | o'qituvchi telefondan belgilaydi |
| 6 | Telegram va SMS | xabar haqiqiy telefonga boradi |
| 7 | Moliya, oylik, hisobotlar | oylik foyda to'g'ri chiqadi |
| 8 | Lidlar, baholar | xodimlar ishlata oladi |
| 9 | Server, zaxira, o'qitish | zaxiradan tiklash sinovdan o'tgan |

Parallel sinov 4-bosqichdan keyin boshlanishi mumkin, lekin Excel barcha kerakli qismlar tayyor bo'lgandagina to'xtatiladi.

## 14. Majburiy testlar

- Oy o'rtasida qo'shilgan o'quvchining hisobi
- Chegirmali, qisman va oldindan to'lov
- Bekor qilingan to'lovdan keyin qarz
- Yo'qlama qayta saqlanganda ota-onaga takror xabar ketmasligi
- Bir oy uchun hisob ikki marta yaratilmasligi
- O'qituvchi guruhlari vaqtining to'qnashuvi
- O'qituvchi boshqa guruhni ko'ra olmasligi

## 15. Markazdan so'raladigan savollar

- [ ] To'lov oylikmi yoki darslar soniga qarabmi?
- [ ] To'lov muddati qachon?
- [ ] Sababli qoldirilgan dars uchun pul qaytadimi?
- [ ] Qanday chegirmalar bor?
- [ ] O'qituvchi oyligi qanday hisoblanadi?
- [ ] Nechta o'quvchi, guruh va xodim bor?
- [ ] Filial bitta mi?
- [ ] Ota-onalar Telegram'dan foydalanadimi?
- [ ] Server va SMS xarajatini kim to'laydi?
