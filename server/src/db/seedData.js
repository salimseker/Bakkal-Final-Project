// Demo data for `npm run seed`. Prices are integer kurus (1 TL = 100 kurus).
// Passwords here are demo values only; they are listed in the README.

import { PRODUCT_MEDIA } from "./productMedia.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const COUPON_VALID_DAYS = 365;

export const ADMIN_PASSWORD = "Admin1234";
export const CUSTOMER_PASSWORD = "Customer1234";

export const USERS = [
  { name: "Bakkal Admin", email: "admin@bakkal.test", phone: "05320000001", role: "admin" },
  { name: "Ayşe Demir", email: "ayse@bakkal.test", phone: "05320000002", role: "customer" },
  { name: "Mehmet Kaya", email: "mehmet@bakkal.test", phone: "05320000003", role: "customer" },
];

export const ADDRESSES = {
  "ayse@bakkal.test": [
    {
      title: "Home",
      city: "Istanbul",
      district: "Kadıköy",
      fullAddress: "Caferağa Mah. Moda Cad. No: 24 Daire: 5",
      isDefault: true,
    },
    {
      title: "Office",
      city: "Istanbul",
      district: "Üsküdar",
      fullAddress: "Altunizade Mah. Kuşbakışı Sok. No: 7 Kat: 3",
      isDefault: false,
    },
  ],
  "mehmet@bakkal.test": [
    {
      title: "Home",
      city: "Ankara",
      district: "Çankaya",
      fullAddress: "Kızılay Mah. Atatürk Bulvarı No: 112 Daire: 9",
      isDefault: true,
    },
    {
      title: "Parents",
      city: "Ankara",
      district: "Yenimahalle",
      fullAddress: "Demetevler Mah. 5. Cad. No: 31 Daire: 2",
      isDefault: false,
    },
  ],
};

export const CATEGORIES = [
  { name: "Fruit & Veg", slug: "fruit-veg", icon: "🥬" },
  { name: "Dairy & Eggs", slug: "dairy-eggs", icon: "🥛" },
  { name: "Bakery", slug: "bakery", icon: "🍞" },
  { name: "Snacks", slug: "snacks", icon: "🍫" },
  { name: "Drinks", slug: "drinks", icon: "🥤" },
  { name: "Pantry", slug: "pantry", icon: "🍝" },
  { name: "Cleaning", slug: "cleaning", icon: "🧽" },
  { name: "Personal care", slug: "personal-care", icon: "🧴" },
];

// product(category, name, brand, unit, price, stock, options)
// options: discountPrice, lowStockThreshold, isActive, description
function product(category, name, brand, unit, price, stock, options = {}) {
  return { category, name, brand, unit, price, stock, ...PRODUCT_MEDIA[name], ...options };
}

export const PRODUCTS = [
  // Fruit & Veg
  product("fruit-veg", "Tomatoes", null, "kg", 6500, 80, { description: "Ripe greenhouse tomatoes." }),
  product("fruit-veg", "Cucumbers", null, "kg", 5500, 60),
  product("fruit-veg", "Bananas", null, "kg", 8900, 45, { discountPrice: 7900 }),
  product("fruit-veg", "Starking Apples", null, "kg", 4900, 70),
  product("fruit-veg", "Lemons", null, "kg", 4500, 8, { description: "Juicy lemons, low stock." }),
  product("fruit-veg", "Potatoes", null, "kg", 3500, 120),
  product("fruit-veg", "Dry Onions", null, "kg", 2800, 150),
  product("fruit-veg", "Fresh Parsley", null, "piece", 1200, 0),

  // Dairy & Eggs
  product("dairy-eggs", "Whole Milk 1 L", "Sütaş", "piece", 4500, 90),
  product("dairy-eggs", "Yogurt 1 kg", "Pınar", "piece", 9500, 55),
  product("dairy-eggs", "White Cheese 500 g", "Sütaş", "pack", 17500, 30, { discountPrice: 15900 }),
  product("dairy-eggs", "Free-range Eggs 15 pcs", "Keskinoğlu", "pack", 11500, 40),
  product("dairy-eggs", "Butter 250 g", "Sütaş", "pack", 13500, 25),
  product("dairy-eggs", "Ayran 1 L", "Sütaş", "piece", 3500, 70),
  product("dairy-eggs", "Kashar Cheese 400 g", "Pınar", "pack", 25900, 18),
  product("dairy-eggs", "Kefir 500 ml", "Sütaş", "piece", 4200, 6),

  // Bakery
  product("bakery", "Fresh Bread", "Bakkal Bakery", "piece", 1000, 100),
  product("bakery", "Simit", "Bakkal Bakery", "piece", 1500, 60),
  product("bakery", "Whole Wheat Bread", "Bakkal Bakery", "piece", 2500, 35),
  product("bakery", "Toast Bread 500 g", "Uno", "pack", 3500, 50),
  product("bakery", "Butter Croissant", "Bakkal Bakery", "piece", 2500, 24),
  product("bakery", "Baklava Box 400 g", "Karaköy Güllüoğlu", "pack", 24900, 12, { discountPrice: 21900 }),
  product("bakery", "Lavash 10 pcs", "Uno", "pack", 3200, 0),

  // Snacks
  product("snacks", "Chocolate Wafer", "Ülker", "piece", 1500, 140),
  product("snacks", "Burçak Biscuits", "Eti", "piece", 1100, 110),
  product("snacks", "Potato Chips 150 g", "Lay's", "piece", 4500, 65),
  product("snacks", "Roasted Chickpeas 200 g", "Tadım", "pack", 5500, 40),
  product("snacks", "Roasted Hazelnuts 250 g", "Tadım", "pack", 17900, 28, { discountPrice: 15900 }),
  product("snacks", "Sunflower Seeds 300 g", "Tadım", "pack", 4900, 7),
  product("snacks", "Gummy Bears 100 g", "Haribo", "piece", 3200, 52),
  product("snacks", "Original Crisps Tube", "Pringles", "piece", 5900, 0),

  // Drinks
  product("drinks", "Spring Water 5 L", "Erikli", "piece", 3500, 85),
  product("drinks", "Cola 2.5 L", "Coca-Cola", "piece", 8500, 60),
  product("drinks", "Orange Juice 1 L", "Cappy", "piece", 6500, 45),
  product("drinks", "Black Tea 500 g", "Çaykur", "pack", 18500, 38, { description: "Rize black tea." }),
  product("drinks", "Turkish Coffee 100 g", "Kurukahveci Mehmet Efendi", "pack", 7500, 50),
  product("drinks", "Sparkling Water 6 pack", "Uludağ", "pack", 5400, 33),
  product("drinks", "Iced Tea Peach 1.5 L", "Lipton", "piece", 5900, 9),
  product("drinks", "Sour Cherry Juice 1 L", "Dimes", "piece", 5200, 20, { isActive: false }),

  // Pantry
  product("pantry", "Spaghetti 500 g", "Filiz", "pack", 2200, 120),
  product("pantry", "Rice 1 kg", "Baldo", "pack", 8900, 48, { discountPrice: 7900 }),
  product("pantry", "Red Lentils 1 kg", "Duru", "pack", 7500, 42),
  product("pantry", "Sunflower Oil 1 L", "Yudum", "piece", 9500, 66),
  product("pantry", "Extra Virgin Olive Oil 1 L", "Komili", "piece", 42900, 22),
  product("pantry", "Sugar 1 kg", "Torku", "pack", 5500, 90),
  product("pantry", "Table Salt 750 g", "Billur", "pack", 1500, 100),
  product("pantry", "Tomato Paste 830 g", "Tat", "piece", 7900, 35),
  product("pantry", "Bulgur 1 kg", "Duru", "pack", 4500, 5),

  // Cleaning
  product("cleaning", "Dishwashing Liquid 750 ml", "Fairy", "piece", 7900, 44),
  product("cleaning", "Laundry Detergent 3 kg", "Ariel", "pack", 34900, 20, { discountPrice: 29900 }),
  product("cleaning", "Bleach 750 ml", "Domestos", "piece", 5900, 37),
  product("cleaning", "Paper Towels 6 rolls", "Selpak", "pack", 5500, 41),
  product("cleaning", "Toilet Paper 16 rolls", "Selpak", "pack", 17900, 30),
  product("cleaning", "Surface Cleaner Cream 500 ml", "Cif", "piece", 4900, 26),
  product("cleaning", "Trash Bags 20 pcs", "Bakkal Home", "pack", 3500, 15, { isActive: false }),

  // Personal care
  product("personal-care", "Shampoo 400 ml", "Elidor", "piece", 8900, 31, { discountPrice: 7900 }),
  product("personal-care", "Bar Soap 100 g", "Dove", "piece", 2900, 75),
  product("personal-care", "Toothpaste 100 ml", "Colgate", "piece", 4500, 58),
  product("personal-care", "Toothbrush Medium", "Oral-B", "piece", 3500, 46),
  product("personal-care", "Deodorant 150 ml", "Rexona", "piece", 7900, 29),
  product("personal-care", "Moisturising Cream 150 ml", "Nivea", "piece", 8500, 10),
  product("personal-care", "Shower Gel 500 ml", "Duru", "piece", 5500, 0),
];

/** Coupons: two valid ones and one that has already expired. */
export function buildCoupons(now = new Date()) {
  const validUntil = new Date(now.getTime() + COUPON_VALID_DAYS * DAY_MS).toISOString();
  const expiredAt = new Date(now.getTime() - 30 * DAY_MS).toISOString();
  return [
    { code: "WELCOME10", type: "percent", value: 10, minOrder: 15000, expiresAt: validUntil },
    { code: "SAVE50", type: "fixed", value: 5000, minOrder: 40000, expiresAt: validUntil },
    { code: "OLD5", type: "percent", value: 5, minOrder: 0, expiresAt: expiredAt },
  ];
}
