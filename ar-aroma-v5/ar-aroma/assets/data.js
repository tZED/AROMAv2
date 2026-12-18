/* AR AROMA — все данные сайта в одном файле.
   Поменять цену, добавить аромат, сменить консультанта — только здесь.
   Цены 10–100 мл взяты со старого сайта AR AROMA и из Telegram-канала (декабрь 2026).
   Где цены нет (null), сайт пишет «цену скажет консультант». */
window.AR = (function () {
  const CONFIG = {
    CHANNEL: 'ARaroma5555',                 // Telegram-канал
    INSTAGRAM: 'ar_aroma.uz',
    PHONE: '+998771255555',
    PHONE_TEXT: '+998 77 125 55 55',
    // Консультанты. men — мужские и «для всех», women — женские.
    CONSULTANTS: {
      men:   { tg: 'laziz_0707', name: { ru: 'Абдулазиз', uz: 'Abdulaziz' } },
      women: { tg: 'R_Gshop5',   name: { ru: 'Рукия',     uz: 'Ruqiya' } }
    },
    VOLUMES: [10, 20, 30, 50, 100, 250],
    HERO_PERFUME: 'montabaco'               // аромат, который крутится на первом экране
  };

  // cat: men | women | all («для всех» пишет Абдулазиз)
  // tags для подбора: fresh (свежий), sweet (сладкий), floral (цветочный), warm (тёплый/древесный); day / evening
  // prices: цена в сумах за объём; нет объёма = цену скажет консультант
  const PERFUMES = [
    { id: 'montabaco', name: 'Montabaco', house: 'Ormonde Jayne', cat: 'all', color: '#c7741a', hit: true,
      tags: ['warm', 'evening', 'day'],
      words: { ru: 'Тёплый, табачный, благородный', uz: "Iliq, tamakili, olijanob" },
      notes: { ru: ['Кардамон, бергамот', 'Чайный лист, фиалка, роза', 'Табак, замша, сандал'],
               uz: ['Kardamon, bergamot', "Choy bargi, binafsha, atirgul", "Tamaki, zamsh, sandal"] },
      prices: { 10: 150000, 20: 270000, 30: 380000, 50: 560000, 100: 980000 } },
    { id: 'cucinelli', name: 'Brunello Cucinelli', house: 'Brunello Cucinelli', cat: 'men', color: '#a8571c', hit: true,
      tags: ['warm', 'day', 'evening'],
      words: { ru: 'Пряный, древесный, уверенный', uz: "Ziravorli, yog'ochli, ishonchli" },
      notes: { ru: ['Бергамот, чёрный перец', 'Можжевельник, имбирь', 'Амбра, кашемировое дерево'],
               uz: ['Bergamot, qora murch', 'Archa, zanjabil', "Ambra, kashmir yog'och"] },
      prices: { 10: 135000, 20: 245000, 30: 340000, 50: 510000, 100: 890000 } },
    { id: 'bleu', name: 'Bleu de Chanel Parfum', house: 'Chanel', cat: 'men', color: '#2350b0',
      tags: ['fresh', 'day'],
      words: { ru: 'Свежий, чистый, на каждый день', uz: "Yangi, toza, har kun uchun" },
      notes: { ru: ['Лимон, бергамот, мята', 'Лаванда, герань', 'Сандал, кедр'],
               uz: ['Limon, bergamot, yalpiz', 'Lavanda, geran', 'Sandal, kedr'] },
      prices: { 10: 120000, 20: 220000, 30: 310000, 50: 470000, 100: 820000 } },
    { id: 'afgano', name: 'Black Afgano', house: 'Nasomatto', cat: 'all', color: '#5a3420',
      tags: ['warm', 'evening'],
      words: { ru: 'Глубокий, смолистый, вечерний', uz: "Chuqur, smolali, kechki" },
      notes: { ru: ['Зелёные ноты', 'Смолы, кофе, табак', 'Уд, ладан'],
               uz: ["Yashil notalar", "Smola, qahva, tamaki", 'Ud, ladan'] },
      prices: { 10: 140000, 20: 255000, 30: 350000, 50: 530000, 100: 920000 } },
    { id: 'jadore', name: "J'adore", house: 'Dior', cat: 'women', color: '#e2b04a', hit: true,
      tags: ['floral', 'day'],
      words: { ru: 'Цветочный, светлый, женственный', uz: "Gulli, yorqin, nafis" },
      notes: { ru: ['Груша, дыня, бергамот', 'Жасмин, роза, ландыш', 'Мускус, ваниль, кедр'],
               uz: ['Nok, qovun, bergamot', 'Yasmin, atirgul, marvaridgul', 'Mushk, vanil, kedr'] },
      prices: { 10: 130000 } },
    { id: 'erbapura', name: 'Erba Pura', house: 'Xerjoff', cat: 'women', color: '#b07be8',
      tags: ['sweet', 'fresh', 'day'],
      words: { ru: 'Сочный, фруктовый, яркий', uz: "Sersuv, mevali, yorqin" },
      notes: { ru: ['Апельсин, лимон, бергамот', 'Средиземноморские фрукты', 'Белый мускус, ваниль'],
               uz: ['Apelsin, limon, bergamot', "O'rta yer dengizi mevalari", "Oq mushk, vanil"] },
      prices: { 10: 130000, 20: 240000, 30: 330000, 50: 495000, 100: 860000 } },
    { id: 'flora', name: 'Flora Gorgeous Gardenia', house: 'Gucci', cat: 'women', color: '#ef9fb4',
      tags: ['floral', 'sweet', 'day'],
      words: { ru: 'Нежный, цветочный, сладкий', uz: "Nozik, gulli, shirin" },
      notes: { ru: ['Груша, красные ягоды', 'Гардения, жасмин', 'Коричневый сахар, пачули'],
               uz: ["Nok, qizil rezavorlar", 'Gardeniya, yasmin', "Jigarrang shakar, pachuli"] },
      prices: { 10: 115000, 20: 210000, 30: 295000, 50: 440000, 100: 780000 } },
    { id: 'molecule', name: 'Molecule 01', house: 'Escentric Molecules', cat: 'all', color: '#c9cfd6',
      tags: ['fresh', 'day'],
      words: { ru: 'Лёгкий, «запах чистой кожи»', uz: "Yengil, «toza teri hidi»" },
      notes: { ru: ['Iso E Super', 'Мягкое дерево', 'Чистая кожа'],
               uz: ['Iso E Super', "Yumshoq yog'och", 'Toza teri'] },
      prices: {} },
    { id: 'br540', name: 'Baccarat Rouge 540', house: 'Maison Francis Kurkdjian', cat: 'all', color: '#c4362f', hit: true,
      tags: ['sweet', 'warm', 'evening'],
      words: { ru: 'Сладкий, сияющий, дорогой', uz: "Shirin, yorqin, qimmatbaho" },
      notes: { ru: ['Шафран, жасмин', 'Амбровое дерево', 'Смола ели, кедр'],
               uz: ['Za\u2019faron, yasmin', "Ambra yog'ochi", "Qoraqarag'ay smolasi, kedr"] },
      prices: {} },
    { id: 'aventus', name: 'Aventus', house: 'Creed', cat: 'men', color: '#46604a',
      tags: ['fresh', 'warm', 'day'],
      words: { ru: 'Фруктово-древесный, статусный', uz: "Mevali-yog'ochli, maqomli" },
      notes: { ru: ['Ананас, бергамот, смородина', 'Берёза, пачули, жасмин', 'Мускус, дубовый мох, ваниль'],
               uz: ['Ananas, bergamot, qorag\u2018at', "Qayin, pachuli, yasmin", "Mushk, eman moxi, vanil"] },
      prices: {} },
    { id: 'sauvage', name: 'Sauvage', house: 'Dior', cat: 'men', color: '#2b5f92',
      tags: ['fresh', 'day', 'evening'],
      words: { ru: 'Свежий, пряный, мужской', uz: "Yangi, ziravorli, erkakona" },
      notes: { ru: ['Бергамот', 'Лаванда, перец, мускатный орех', 'Амброксан, ваниль'],
               uz: ['Bergamot', "Lavanda, murch, muskat yong'og'i", 'Ambroksan, vanil'] },
      prices: {} },
    { id: 'tobacco', name: 'Tobacco Vanille', house: 'Tom Ford', cat: 'all', color: '#8a4b1d',
      tags: ['sweet', 'warm', 'evening'],
      words: { ru: 'Ваниль и табак, уютный', uz: "Vanil va tamaki, issiq" },
      notes: { ru: ['Табачный лист, пряности', 'Ваниль, какао, тонка', 'Сухофрукты, дерево'],
               uz: ['Tamaki bargi, ziravorlar', 'Vanil, kakao, tonka', "Quritilgan mevalar, yog'och"] },
      prices: {} },
    { id: 'lostcherry', name: 'Lost Cherry', house: 'Tom Ford', cat: 'women', color: '#9b1b30',
      tags: ['sweet', 'evening'],
      words: { ru: 'Вишня и миндаль, сладкий', uz: "Olcha va bodom, shirin" },
      notes: { ru: ['Вишня, горький миндаль', 'Роза, жасмин', 'Тонка, сандал, ветивер'],
               uz: ['Olcha, achchiq bodom', 'Atirgul, yasmin', 'Tonka, sandal, vetiver'] },
      prices: {} },
    { id: 'libre', name: 'Libre', house: 'Yves Saint Laurent', cat: 'women', color: '#d4973a',
      tags: ['floral', 'sweet', 'evening'],
      words: { ru: 'Лаванда и ваниль, смелый', uz: "Lavanda va vanil, jasur" },
      notes: { ru: ['Лаванда, мандарин', 'Жасмин, цветок апельсина', 'Ваниль, мускус, кедр'],
               uz: ['Lavanda, mandarin', 'Yasmin, apelsin guli', 'Vanil, mushk, kedr'] },
      prices: {} },
    { id: 'lavie', name: 'La Vie Est Belle', house: 'Lancôme', cat: 'women', color: '#d784a3',
      tags: ['sweet', 'floral', 'day'],
      words: { ru: 'Пралине и ирис, радостный', uz: "Pralin va iris, quvnoq" },
      notes: { ru: ['Чёрная смородина, груша', 'Ирис, жасмин', 'Пралине, ваниль, пачули'],
               uz: ["Qora qorag'at, nok", 'Iris, yasmin', 'Pralin, vanil, pachuli'] },
      prices: {} },
    { id: 'kirke', name: 'Kirke', house: 'Tiziana Terenzi', cat: 'all', color: '#e0587a',
      tags: ['sweet', 'fresh', 'day'],
      words: { ru: 'Фрукты и ягоды, сочный', uz: "Meva va rezavorlar, sersuv" },
      notes: { ru: ['Маракуйя, персик, малина', 'Ландыш', 'Мускус, сандал, ваниль'],
               uz: ['Marakuyya, shaftoli, malina', 'Marvaridgul', 'Mushk, sandal, vanil'] },
      prices: {} }
  ];

  // Объёмы: сколько нажатий и на сколько хватит (1 нажатие ≈ 0,1 мл, 3 нажатия в день)
  const VOL_INFO = {
    10:  { ru: ['Попробовать и носить с собой', '≈ 100 нажатий', 'на 1 месяц'],  uz: ["Sinab ko'rish va yonda olib yurish", '≈ 100 marta sepish', '1 oyga'] },
    20:  { ru: ['Карманный, в сумочку', '≈ 200 нажатий', 'на 2 месяца'],          uz: ["Cho'ntak uchun, sumkaga", '≈ 200 marta sepish', '2 oyga'] },
    30:  { ru: ['Хороший подарок', '≈ 300 нажатий', 'на 3 месяца'],               uz: ["Yaxshi sovg'a", '≈ 300 marta sepish', '3 oyga'] },
    50:  { ru: ['Любимый аромат на сезон', '≈ 500 нажатий', 'на 5 месяцев'],     uz: ["Sevimli atir bir mavsumga", '≈ 500 marta sepish', '5 oyga'] },
    100: { ru: ['Полный флакон, выгоднее', '≈ 1000 нажатий', 'на 10 месяцев'],  uz: ["To'liq flakon, foydaliroq", '≈ 1000 marta sepish', '10 oyga'] },
    250: { ru: ['Большой запас, на всю семью', '≈ 2500 нажатий', 'на 2 года'],   uz: ["Katta zaxira, butun oilaga", '≈ 2500 marta sepish', '2 yilga'] }
  };

  // Разборка флакона: [название, пояснение]
  const PARTS = {
    ru: [
      ['Крышка', 'Закрывает распылитель, чтобы аромат не выдыхался.'],
      ['Распылитель', 'Даёт мелкое облачко. Одно нажатие ≈ 0,1 мл.'],
      ['Горлышко', 'Плотно обжато: флакон не течёт в сумке и в дороге.'],
      ['Трубочка', 'Идёт до самого дна, чтобы хватило до последней капли.'],
      ['Аромат', 'Тот, что вы выбрали, в нужном объёме: от 10 до 250 мл.'],
      ['Стекло', 'Толстое и прозрачное, бережёт аромат от света.']
    ],
    uz: [
      ['Qopqoq', "Sepgichni yopadi, atir uchib ketmaydi."],
      ['Sepgich', "Mayin bulut beradi. Bir bosish ≈ 0,1 ml."],
      ["Bo'g'iz", "Mahkam qisilgan: sumkada va yo'lda oqmaydi."],
      ['Naycha', "Tubigacha boradi, oxirgi tomchigacha yetadi."],
      ['Atir', "Siz tanlagan atir, kerakli hajmda: 10 dan 250 ml gacha."],
      ["Shisha", "Qalin va tiniq, atirni yorug'likdan asraydi."]
    ]
  };

  return { CONFIG, PERFUMES, VOL_INFO, PARTS };
})();
