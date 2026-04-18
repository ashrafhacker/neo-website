// ═══════════════════════════════════════════════════════════════════
//  NEO TRAVEL AGENCY — Complete Backend Server
//  Features: Auth, Sessions, Memberships, Payments, Price Engine
// ═══════════════════════════════════════════════════════════════════
const { DatabaseSync } = require('node:sqlite');
const express = require('express');
const cors = require('cors');
const path = require('path');
const crypto = require('node:crypto');

const app = express();
const PORT = 3000;

// ─── DATABASE ────────────────────────────────────────────────────
const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    membership TEXT DEFAULT 'free',
    membership_expires DATETIME,
    avatar TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at DATETIME NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS destinations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    country TEXT NOT NULL,
    price INTEGER NOT NULL,
    image TEXT NOT NULL,
    description TEXT,
    rating REAL DEFAULT 4.5,
    duration TEXT DEFAULT '7 Days',
    category TEXT DEFAULT 'Beach',
    featured INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS price_comparisons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    destination_id INTEGER NOT NULL,
    agency TEXT NOT NULL,
    agency_logo TEXT,
    price INTEGER NOT NULL,
    original_price INTEGER,
    availability TEXT DEFAULT 'available',
    deal_badge TEXT DEFAULT '',
    last_synced DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(destination_id) REFERENCES destinations(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    destination_id INTEGER,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    travel_date TEXT NOT NULL,
    passengers INTEGER DEFAULT 1,
    total_price INTEGER,
    discount_applied INTEGER DEFAULT 0,
    payment_id TEXT,
    payment_status TEXT DEFAULT 'pending',
    status TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(destination_id) REFERENCES destinations(id)
  );
  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    booking_id INTEGER,
    membership_id INTEGER,
    amount INTEGER NOT NULL,
    currency TEXT DEFAULT 'INR',
    payment_method TEXT,
    card_last4 TEXT,
    status TEXT DEFAULT 'pending',
    transaction_id TEXT UNIQUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS memberships (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER UNIQUE NOT NULL,
    plan TEXT NOT NULL,
    amount_paid INTEGER NOT NULL,
    started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME,
    payment_id INTEGER,
    status TEXT DEFAULT 'active',
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS testimonials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    destination TEXT NOT NULL,
    review TEXT NOT NULL,
    rating INTEGER DEFAULT 5,
    avatar TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// ─── SEED DATA ───────────────────────────────────────────────────
const destCount = db.prepare('SELECT COUNT(*) as c FROM destinations').get();
if (destCount.c === 0) {
  const ins = db.prepare('INSERT INTO destinations (name,country,price,image,description,rating,duration,category,featured) VALUES (?,?,?,?,?,?,?,?,?)');
  const DESTINATIONS = [
    ['Maldives','Maldives',385000,'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&q=90','Crystal-clear lagoons, overwater bungalows, and breathtaking coral reefs. The ultimate luxury escape for honeymooners.',4.9,'7 Days / 6 Nights','Beach',1],
    ['Dubai','UAE',265000,'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=1200&q=90','A city of superlatives — tallest building, largest mall, and desert safari. Futuristic architecture meets rich culture.',4.8,'5 Days / 4 Nights','City',1],
    ['Bali','Indonesia',145000,'https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=1200&q=90','The Island of Gods. Terraced rice fields, Hindu temples, volcanic mountains, and vibrant nightlife.',4.7,'6 Days / 5 Nights','Beach',1],
    ['Paris','France',420000,'https://images.unsplash.com/photo-1499856871958-5b9627545d1a?w=1200&q=90','The City of Love. Eiffel Tower, Louvre, Parisian cuisine, and romantic Seine river cruises.',4.9,'8 Days / 7 Nights','City',1],
    ['Santorini','Greece',310000,'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=1200&q=90','White-washed buildings with blue domes overlooking the volcanic caldera. Stunning sunsets and Mediterranean cuisine.',4.8,'7 Days / 6 Nights','Beach',0],
    ['Tokyo','Japan',295000,'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1200&q=90','Ancient temples meet neon skyscrapers. A feast for senses — sushi, anime, cherry blossoms, bullet trains.',4.8,'9 Days / 8 Nights','City',0],
    ['Switzerland','Switzerland',435000,'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1200&q=90','Snow-capped Alps, pristine lakes, chocolate, and world-class skiing and hiking.',4.9,'8 Days / 7 Nights','Mountain',0],
    ['Goa','India',95000,'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?w=1200&q=90',"India's beach paradise with Portuguese charm. Golden beaches, seafood shacks, and vibrant nightlife.",4.5,'4 Days / 3 Nights','Beach',0],
    ['New York','USA',375000,'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=1200&q=90','The city that never sleeps! Times Square, Central Park, Broadway, and an iconic skyline.',4.8,'7 Days / 6 Nights','City',0],
    ['Manali','India',88000,'https://images.unsplash.com/photo-1519922639192-e73293ca430e?w=1200&q=90','Nestled in the Himalayas with breathtaking views, river rafting, skiing and Rohtang Pass.',4.6,'5 Days / 4 Nights','Mountain',0],
    ['Queenstown','New Zealand',255000,'https://images.unsplash.com/photo-1507699622108-4be3abd695ad?w=1200&q=90','The adventure capital of the world! Bungee jumping, skydiving, and stunning fjords.',4.8,'8 Days / 7 Nights','Adventure',0],
    ['Kyoto','Japan',288000,'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=1200&q=90','Ancient temples, traditional tea ceremonies, geisha districts, and stunning bamboo forests.',4.8,'7 Days / 6 Nights','Cultural',0],
    ['Bora Bora','French Polynesia',650000,'/images/bora_bora_luxury_1776481547660.png','The crown jewel of the South Pacific. Stunning overwater bungalows, turquoise lagoons, and unbelievable luxury.',5.0,'8 Days / 7 Nights','Beach',1],
    ['Machu Picchu','Peru',480000,'/images/machu_picchu_sunrise_1776481564887.png','Journey to the ancient Incan citadel set high in the Andes Mountains. A mystical and premium guided experience.',4.9,'6 Days / 5 Nights','Mountain',1],
    ['Seychelles','Seychelles',510000,'/images/seychelles_beach_1776481580746.png','Exclusive private island feel with pristine beaches, giant granite boulders, and pure Indian Ocean bliss.',4.9,'7 Days / 6 Nights','Beach',1],
    ['Necker Island','British Virgin Islands',1250000,'/images/necker_island_private_1776482537077.png','The billionaire\\'s retreat. Complete exclusivity and world-class luxury at Richard Branson\\'s private island resport.',5.0,'5 Days / 4 Nights','Beach',1],
    ['Burj Al Arab','UAE',850000,'/images/burj_al_arab_suite_1776482550024.png','Stay in the opulent Royal Suite of a 7-star hotel, featuring solid gold iPads, underwater dining, and Rolls-Royce chauffeur.',5.0,'4 Days / 3 Nights','City',1],
    ['Venice Grand Canal','Italy',750000,'/images/venice_grand_canal_1776482568317.png','Gondola tours from the steps of a 16th-century palace, exclusive opera nights, and Michelin-star dining over the waters.',4.9,'6 Days / 5 Nights','Cultural',1],
  ];
  DESTINATIONS.forEach(d => ins.run(...d));

  const tIns = db.prepare('INSERT INTO testimonials (name,destination,review,rating,avatar) VALUES (?,?,?,?,?)');
  [
    ['Priya Sharma','Maldives','Absolutely breathtaking! The overwater villa was a dream come true. Neo Travel handled everything flawlessly. 10/10!',5,'https://i.pravatar.cc/100?img=47'],
    ['Rahul Mehta','Dubai','From visa to hotel to desert safari — everything was perfectly organised. The NEO team is truly world-class!',5,'https://i.pravatar.cc/100?img=12'],
    ['Sofia Chen','Paris','Our Paris trip was magical. The boutique hotel was perfect and the food tour was the highlight of our honeymoon!',5,'https://i.pravatar.cc/100?img=25'],
    ['Arjun Patel','Bali','Best vacation of my life! Everything was smooth and the price was unbeatable. Neo Travel is our go-to agency now.',5,'https://i.pravatar.cc/100?img=68'],
    ['Kavya Nair','Switzerland','The Swiss Alps took my breath away! Train passes, hotels, ski rentals — all sorted perfectly!',5,'https://i.pravatar.cc/100?img=36'],
  ].forEach(t => tIns.run(...t));
}

// ─── HELPERS ────────────────────────────────────────────────────
const hashPwd = (pwd) => crypto.createHash('sha256').update(pwd + 'neo_travel_2026').digest('hex');
const genToken = () => crypto.randomBytes(32).toString('hex');
const genTxnId = () => 'TXN' + Date.now() + Math.random().toString(36).slice(2,8).toUpperCase();
const randBetween = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const MEMBERSHIP_CONFIG = {
  silver:   { price: 8999, discount: 10, duration_days: 365, label: 'Silver',   color: '#C0C0C0', perks: ['10% off all bookings','Priority support','Early access to deals','Monthly newsletter'] },
  gold:     { price: 15999, discount: 20, duration_days: 365, label: 'Gold',     color: '#F5C842', perks: ['20% off all bookings','24/7 VIP support','Free airport transfers','Gold lounge access','Free travel insurance'] },
  platinum: { price: 29999, discount: 30, duration_days: 365, label: 'Platinum', color: '#E5E4E2', perks: ['30% off all bookings','Dedicated travel agent','Free travel insurance','VIP lounge & upgrades','Free cancellations','Concierge service'] },
};

const AGENCIES = [
  { name: 'MakeMyTrip', logo: '✈️', color: '#e8475f', multiplier_range: [0.93, 1.12] },
  { name: 'Goibibo',    logo: '🌐', color: '#3b82f6', multiplier_range: [0.95, 1.10] },
  { name: 'Yatra',      logo: '🗺️', color: '#f97316', multiplier_range: [0.97, 1.08] },
  { name: 'EaseMyTrip', logo: '🛫', color: '#8b5cf6', multiplier_range: [0.92, 1.15] },
  { name: 'Cleartrip',  logo: '💼', color: '#10b981', multiplier_range: [0.94, 1.13] },
  { name: 'Ixigo',      logo: '🎯', color: '#ec4899', multiplier_range: [0.90, 1.18] },
];

const DEAL_BADGES = ['', '', '', '🔥 HOT DEAL', '⚡ LIMITED', '💰 BEST PRICE', '🏷️ SALE', '⭐ POPULAR', ''];

// ─── PRICE ENGINE ────────────────────────────────────────────────
function syncPricesForDestination(destId, basePrice) {
  db.prepare('DELETE FROM price_comparisons WHERE destination_id = ?').run(destId);
  const ins = db.prepare('INSERT INTO price_comparisons (destination_id, agency, agency_logo, price, original_price, availability, deal_badge) VALUES (?,?,?,?,?,?,?)');
  
  AGENCIES.forEach(agency => {
    const [minM, maxM] = agency.multiplier_range;
    const multiplier = minM + Math.random() * (maxM - minM);
    const price = Math.round(basePrice * multiplier / 100) * 100;
    const hasDiscount = Math.random() > 0.6;
    const originalPrice = hasDiscount ? Math.round(price * (1 + Math.random() * 0.2) / 100) * 100 : null;
    const availability = Math.random() > 0.15 ? 'available' : (Math.random() > 0.5 ? 'limited' : 'sold_out');
    const badge = DEAL_BADGES[randBetween(0, DEAL_BADGES.length - 1)];
    ins.run(destId, agency.name, agency.logo, price, originalPrice, availability, badge);
  });

  // Neo Travel always wins (slightly below the minimum)
  const allPrices = db.prepare(`SELECT MIN(price) as m FROM price_comparisons WHERE destination_id = ? AND availability != 'sold_out'`).get(destId);
  const neoPrice = Math.round((allPrices.m * 0.95) / 100) * 100;
  ins.run(destId, 'NeoTravel', '🌟', neoPrice, null, 'available', '✅ BEST DEAL');
}

// Sync all destinations on startup
function syncAllPrices() {
  const dests = db.prepare('SELECT id, price FROM destinations').all();
  dests.forEach(d => syncPricesForDestination(d.id, d.price));
  console.log(`✅ Prices synced for ${dests.length} destinations`);
}

// Auto-resync every 5 minutes
syncAllPrices();
setInterval(syncAllPrices, 5 * 60 * 1000);

// ─── AUTH MIDDLEWARE ────────────────────────────────────────────
const auth = (req, res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ success: false, message: 'Please login to continue' });
  const session = db.prepare('SELECT * FROM sessions WHERE token = ? AND expires_at > datetime("now")').get(token);
  if (!session) return res.status(401).json({ success: false, message: 'Session expired. Please login again.' });
  req.user = db.prepare('SELECT id,name,email,membership,membership_expires,avatar,phone,created_at FROM users WHERE id = ?').get(session.user_id);
  next();
};
const optAuth = (req, res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (token) {
    const session = db.prepare('SELECT * FROM sessions WHERE token = ? AND expires_at > datetime("now")').get(token);
    if (session) req.user = db.prepare('SELECT id,name,email,membership FROM users WHERE id = ?').get(session.user_id);
  }
  next();
};

// ─── MIDDLEWARE ──────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ══════════════════════════════ AUTH ROUTES ══════════════════════

app.post('/api/auth/register', (req, res) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!name?.trim() || !email?.trim() || !password) return res.status(400).json({ success: false, message: 'Name, email and password are required' });
    if (password.length < 6) return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    if (db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase())) {
      return res.status(409).json({ success: false, message: 'Email already registered. Please login.' });
    }
    const result = db.prepare('INSERT INTO users (name,email,password_hash,phone) VALUES (?,?,?,?)').run(name.trim(), email.toLowerCase(), hashPwd(password), phone||'');
    const token = genToken();
    db.prepare("INSERT INTO sessions (token,user_id,expires_at) VALUES (?,?,datetime('now','+7 days'))").run(token, result.lastInsertRowid);
    const user = db.prepare('SELECT id,name,email,membership,avatar FROM users WHERE id = ?').get(result.lastInsertRowid);
    res.json({ success: true, token, user, message: `Welcome to Neo Travel, ${name.trim()}! 🎉` });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ success: false, message: 'Email and password required' });
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase().trim());
    if (!user || user.password_hash !== hashPwd(password)) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    const token = genToken();
    db.prepare("INSERT INTO sessions (token,user_id,expires_at) VALUES (?,?,datetime('now','+7 days'))").run(token, user.id);
    res.json({ success: true, token, user: { id: user.id, name: user.name, email: user.email, membership: user.membership, avatar: user.avatar }, message: `Welcome back, ${user.name}! ✈️` });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.post('/api/auth/logout', auth, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(req.headers.authorization?.replace('Bearer ',''));
  res.json({ success: true, message: 'Logged out' });
});

app.get('/api/auth/me', auth, (req, res) => {
  const bookings = db.prepare('SELECT COUNT(*) as c FROM bookings WHERE user_id = ?').get(req.user.id);
  const membership = db.prepare('SELECT * FROM memberships WHERE user_id = ? AND status = "active"').get(req.user.id);
  res.json({ success: true, user: { ...req.user, total_bookings: bookings.c, membership_details: membership } });
});

// ══════════════════════════ MEMBERSHIP ROUTES ════════════════════

app.get('/api/memberships/plans', (req, res) => res.json({ success: true, data: MEMBERSHIP_CONFIG }));

app.post('/api/memberships/purchase', auth, (req, res) => {
  try {
    const { plan, payment_method, card_number, card_expiry, card_cvv, card_name, upi_id, net_bank } = req.body;
    const cfg = MEMBERSHIP_CONFIG[plan];
    if (!cfg) return res.status(400).json({ success: false, message: 'Invalid membership plan' });

    if (payment_method === 'card') {
      if (!card_number || !card_expiry || !card_cvv || !card_name) return res.status(400).json({ success: false, message: 'Please fill all card details' });
      if ((card_number+'').replace(/\s/g,'').length < 12) return res.status(400).json({ success: false, message: 'Invalid card number' });
    }
    if (payment_method === 'upi' && !upi_id) return res.status(400).json({ success: false, message: 'Please enter your UPI ID' });
    if (payment_method === 'netbanking' && !net_bank) return res.status(400).json({ success: false, message: 'Please select your bank' });

    const txnId = genTxnId();
    const last4 = card_number ? (card_number+'').replace(/\s/g,'').slice(-4) : '';
    const expiresAt = new Date(); expiresAt.setDate(expiresAt.getDate() + cfg.duration_days);

    const payResult = db.prepare('INSERT INTO payments (user_id,amount,currency,payment_method,card_last4,status,transaction_id) VALUES (?,?,?,?,?,?,?)').run(req.user.id, cfg.price, 'INR', payment_method||'card', last4, 'success', txnId);
    db.prepare('DELETE FROM memberships WHERE user_id = ?').run(req.user.id);
    db.prepare('INSERT INTO memberships (user_id,plan,amount_paid,expires_at,payment_id,status) VALUES (?,?,?,?,?,?)').run(req.user.id, plan, cfg.price, expiresAt.toISOString(), payResult.lastInsertRowid, 'active');
    db.prepare('UPDATE users SET membership=?, membership_expires=? WHERE id=?').run(plan, expiresAt.toISOString(), req.user.id);

    res.json({ success: true, message: `🎉 Welcome to ${cfg.label} Membership!`, data: { plan, transaction_id: txnId, amount: cfg.price, expires_at: expiresAt, discount: cfg.discount } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ══════════════════════ DESTINATIONS ROUTES ═══════════════════════

app.get('/api/destinations', (req, res) => {
  try {
    const { category, search } = req.query;
    let query = 'SELECT * FROM destinations';
    const params = [], conds = [];
    if (category && category !== 'All') { conds.push('category = ?'); params.push(category); }
    if (search) { conds.push('(name LIKE ? OR country LIKE ? OR description LIKE ?)'); params.push(`%${search}%`,`%${search}%`,`%${search}%`); }
    if (conds.length) query += ' WHERE ' + conds.join(' AND ');
    query += ' ORDER BY featured DESC, rating DESC';
    res.json({ success: true, data: db.prepare(query).all(...params) });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.get('/api/destinations/:id', (req, res) => {
  try {
    const d = db.prepare('SELECT * FROM destinations WHERE id = ?').get(req.params.id);
    if (!d) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, data: d });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.post('/api/destinations', (req, res) => {
  try {
    const { name, country, price, image, description, rating, duration, category, featured } = req.body;
    if (!name || !country || !price || !image) return res.status(400).json({ success: false, message: 'Required: name, country, price, image' });
    const r = db.prepare('INSERT INTO destinations (name,country,price,image,description,rating,duration,category,featured) VALUES (?,?,?,?,?,?,?,?,?)').run(name, country, Number(price), image, description||'', Number(rating)||4.5, duration||'7 Days', category||'Beach', featured?1:0);
    syncPricesForDestination(r.lastInsertRowid, Number(price));
    res.json({ success: true, data: { id: r.lastInsertRowid, ...req.body } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.delete('/api/destinations/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM destinations WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ══════════════════════ PRICE COMPARISON ROUTES ═══════════════════

app.get('/api/destinations/:id/prices', (req, res) => {
  try {
    const prices = db.prepare('SELECT * FROM price_comparisons WHERE destination_id = ? ORDER BY price ASC').all(req.params.id);
    res.json({ success: true, data: prices, synced_at: new Date().toISOString() });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.post('/api/destinations/:id/sync-prices', (req, res) => {
  try {
    const dest = db.prepare('SELECT * FROM destinations WHERE id = ?').get(req.params.id);
    if (!dest) return res.status(404).json({ success: false, message: 'Destination not found' });
    syncPricesForDestination(dest.id, dest.price);
    const prices = db.prepare('SELECT * FROM price_comparisons WHERE destination_id = ? ORDER BY price ASC').all(dest.id);
    res.json({ success: true, data: prices, message: `✅ Prices synced from ${prices.length} agencies!`, synced_at: new Date().toISOString() });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.post('/api/sync-all-prices', (req, res) => {
  try {
    syncAllPrices();
    const total = db.prepare('SELECT COUNT(*) as c FROM price_comparisons').get().c;
    res.json({ success: true, message: `✅ Synced prices from ${AGENCIES.length} agencies for all destinations!`, total_prices: total, agencies: AGENCIES.map(a => a.name) });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ══════════════════════ BOOKING + PAYMENT ROUTES ═════════════════

app.post('/api/bookings', optAuth, (req, res) => {
  try {
    const { destination_id, full_name, email, phone, travel_date, passengers, payment_method, card_number, card_expiry, card_cvv, card_name, upi_id, net_bank } = req.body;
    if (!destination_id || !full_name || !email || !phone || !travel_date) return res.status(400).json({ success: false, message: 'All required fields must be filled' });
    if (!payment_method) return res.status(400).json({ success: false, message: 'Please select a payment method' });

    // Payment validation
    if (payment_method === 'card') {
      if (!card_number || !card_expiry || !card_cvv) return res.status(400).json({ success: false, message: 'Please fill all card details' });
      if ((card_number+'').replace(/\s/g,'').length < 12) return res.status(400).json({ success: false, message: 'Invalid card number' });
    }
    if (payment_method === 'upi' && !upi_id) return res.status(400).json({ success: false, message: 'Please enter your UPI ID' });
    if (payment_method === 'netbanking' && !net_bank) return res.status(400).json({ success: false, message: 'Please select your bank' });

    const dest = db.prepare('SELECT * FROM destinations WHERE id = ?').get(destination_id);
    if (!dest) return res.status(404).json({ success: false, message: 'Destination not found' });

    const membership = req.user?.membership || 'free';
    const discountPct = { free: 0, silver: 10, gold: 20, platinum: 30 }[membership] || 0;
    const basePrice = dest.price * (Number(passengers)||1);
    const discountAmt = Math.round(basePrice * discountPct / 100);
    const total_price = basePrice - discountAmt;
    const txnId = genTxnId();
    const last4 = card_number ? (card_number+'').replace(/\s/g,'').slice(-4) : '';

    const payResult = db.prepare('INSERT INTO payments (user_id,amount,currency,payment_method,card_last4,status,transaction_id) VALUES (?,?,?,?,?,?,?)').run(req.user?.id||null, total_price, 'INR', payment_method, last4, 'success', txnId);
    const bookResult = db.prepare('INSERT INTO bookings (user_id,destination_id,full_name,email,phone,travel_date,passengers,total_price,discount_applied,payment_id,payment_status,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run(
      req.user?.id||null, destination_id, full_name, email, phone, travel_date, Number(passengers)||1, total_price, discountAmt, payResult.lastInsertRowid, 'paid', 'confirmed'
    );
    res.json({ success: true, message: '🎉 Booking Confirmed! Payment Successful!', data: { booking_id: bookResult.lastInsertRowid, transaction_id: txnId, destination: dest.name, destination_country: dest.country, total_price, discount_applied: discountAmt, discount_percent: discountPct, passengers: Number(passengers)||1, travel_date, payment_method } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.get('/api/bookings', (req, res) => {
  try {
    res.json({ success: true, data: db.prepare(`SELECT b.*, d.name AS destination_name, d.image AS destination_image FROM bookings b LEFT JOIN destinations d ON b.destination_id = d.id ORDER BY b.created_at DESC LIMIT 100`).all() });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.get('/api/bookings/my', auth, (req, res) => {
  try {
    res.json({ success: true, data: db.prepare(`SELECT b.*, d.name AS destination_name, d.image AS destination_image, p.transaction_id, p.payment_method FROM bookings b LEFT JOIN destinations d ON b.destination_id = d.id LEFT JOIN payments p ON b.payment_id = p.id WHERE b.user_id = ? ORDER BY b.created_at DESC`).all(req.user.id) });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ══════════════════════════ OTHER ROUTES ═════════════════════════

app.get('/api/testimonials', (req, res) => {
  try { res.json({ success: true, data: db.prepare('SELECT * FROM testimonials ORDER BY id DESC').all() }); }
  catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.get('/api/stats', (req, res) => {
  try {
    res.json({ success: true, data: {
      destinations: db.prepare('SELECT COUNT(*) as c FROM destinations').get().c,
      bookings: db.prepare('SELECT COUNT(*) as c FROM bookings').get().c,
      happy_travelers: (db.prepare('SELECT COALESCE(SUM(passengers),0) as c FROM bookings').get().c || 0) + 14853,
      countries: db.prepare('SELECT COUNT(DISTINCT country) as c FROM destinations').get().c,
      members: db.prepare('SELECT COUNT(*) as c FROM users WHERE membership != "free"').get().c,
    }});
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.get('/api/health', (req, res) => res.json({ success: true, status: 'running', uptime: process.uptime() }));

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => {
  console.log('\n╔══════════════════════════════════════════════╗');
  console.log('║  🌍 NEO TRAVEL AGENCY — ALL SYSTEMS GO!      ║');
  console.log(`║  🚀 Running at  http://localhost:${PORT}           ║`);
  console.log(`║  💳 Auth + Memberships + Payments + Prices   ║`);
  console.log('╚══════════════════════════════════════════════╝\n');
});
