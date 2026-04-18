/* ═══════════════════════════════════════════════════════
   NEO TRAVEL AGENCY — Frontend Application Logic
   ═══════════════════════════════════════════════════════ */

const API = 'http://localhost:3000/api';

// ── STATE ─────────────────────────────────────────────
let allDestinations = [];
let currentCategory = 'All';
let displayedCount = 8;
let currentTestimonialIndex = 0;
let testimonialInterval;

// ═════════════════════════════ INIT ══════════════════
document.addEventListener('DOMContentLoaded', async () => {
  createParticles();
  initNavbar();
  initBackToTop();
  await Promise.all([
    loadDestinations(),
    loadTestimonials(),
    loadStats()
  ]);
  initCounters();
  startTestimonialAutoplay();
});

// ═══════════════════════════ PARTICLES ═══════════════
function createParticles() {
  const container = document.getElementById('particles');
  for (let i = 0; i < 40; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size = Math.random() * 3 + 1;
    p.style.cssText = `
      left: ${Math.random() * 100}%;
      width: ${size}px;
      height: ${size}px;
      animation-duration: ${Math.random() * 15 + 10}s;
      animation-delay: ${Math.random() * 10}s;
      opacity: ${Math.random() * 0.5 + 0.2};
    `;
    container.appendChild(p);
  }
}

// ═══════════════════════════ NAVBAR ══════════════════
function initNavbar() {
  const navbar = document.getElementById('navbar');
  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 50);

    // Highlight active nav link
    const sections = document.querySelectorAll('section[id]');
    let current = '';
    sections.forEach(s => {
      if (window.scrollY >= s.offsetTop - 200) current = s.id;
    });
    document.querySelectorAll('.nav-link').forEach(link => {
      link.classList.toggle('active', link.getAttribute('href') === `#${current}`);
    });
  });
}

function toggleMenu() {
  const links = document.querySelector('.nav-links');
  links.classList.toggle('open');
}

function scrollToSection(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
}

// ═══════════════════════════ BACK TO TOP ═════════════
function initBackToTop() {
  const btn = document.getElementById('backTop');
  window.addEventListener('scroll', () => {
    btn.classList.toggle('show', window.scrollY > 500);
  });
}

// ═══════════════════════════ STATS COUNTER ═══════════
function initCounters() {
  const nums = document.querySelectorAll('.stat-num');
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        animateCounter(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  nums.forEach(n => observer.observe(n));
}

function animateCounter(el) {
  const target = parseInt(el.dataset.target);
  const duration = 2000;
  const start = performance.now();
  const update = (now) => {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.floor(eased * target).toLocaleString();
    if (progress < 1) requestAnimationFrame(update);
  };
  requestAnimationFrame(update);
}

// ═════════════════════════ DESTINATIONS ══════════════
async function loadDestinations(category = 'All', search = '') {
  const grid = document.getElementById('destGrid');
  grid.innerHTML = `
    <div class="skeleton-card"></div>
    <div class="skeleton-card"></div>
    <div class="skeleton-card"></div>
    <div class="skeleton-card"></div>
  `;

  try {
    let url = `${API}/destinations?`;
    if (category !== 'All') url += `category=${encodeURIComponent(category)}&`;
    if (search) url += `search=${encodeURIComponent(search)}`;

    const res = await fetch(url);
    const json = await res.json();
    allDestinations = json.data;
    renderDestinations(allDestinations.slice(0, displayedCount));
  } catch (err) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:3rem;color:rgba(255,255,255,0.4)">
      <div style="font-size:3rem;margin-bottom:1rem">⚠️</div>
      <p>Could not load destinations. Make sure the server is running.</p>
    </div>`;
  }
}

function renderDestinations(dests) {
  const grid = document.getElementById('destGrid');
  if (!dests.length) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:3rem;color:rgba(255,255,255,0.4)">
      <div style="font-size:3rem;margin-bottom:1rem">🔍</div>
      <p>No destinations found. Try a different search.</p>
    </div>`;
    return;
  }

  grid.innerHTML = dests.map((d, i) => `
    <div class="dest-card" id="dest-${d.id}" onclick="openDestination(${d.id})" style="animation-delay:${i * 0.08}s">
      <div class="dest-card-img">
        <img src="${d.image}&auto=format&fit=crop&w=600&q=80" alt="${d.name}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1488085061387-422e29b40080?w=600'" />
        <div class="dest-card-overlay"></div>
        ${d.featured ? '<div class="hot-badge">🔥 HOT</div>' : ''}
        <div class="dest-card-badge">${d.category}</div>
        <div class="dest-card-rating">★ ${d.rating}</div>
      </div>
      <div class="dest-card-body">
        <div class="dest-card-country">📍 ${d.country}</div>
        <div class="dest-card-name">${d.name}</div>
        <div class="dest-card-desc">${d.description}</div>
        <div class="dest-card-footer">
          <div>
            <div class="dest-card-price">₹${Number(d.price).toLocaleString()} <span>/ person</span></div>
            <div class="dest-card-duration">🕐 ${d.duration}</div>
          </div>
          <button class="dest-card-btn" onclick="event.stopPropagation(); openBooking(${d.id})">Book Now</button>
        </div>
      </div>
    </div>
  `).join('');

  // Show/hide load more
  document.getElementById('loadMoreBtn').style.display =
    allDestinations.length > displayedCount ? 'inline-block' : 'none';
}

function loadMore() {
  displayedCount += 4;
  renderDestinations(allDestinations.slice(0, displayedCount));
}

function filterCategory(cat, el) {
  currentCategory = cat;
  displayedCount = 8;
  document.querySelectorAll('.cat-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  loadDestinations(cat, document.getElementById('heroSearch').value);
}

let searchTimeout;
function liveSearch(value) {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    loadDestinations(currentCategory, value);
  }, 400);
}

function performSearch() {
  loadDestinations(currentCategory, document.getElementById('heroSearch').value);
  scrollToSection('destinations');
}

// ═══════════════════════ DESTINATION MODAL ═══════════
async function openDestination(id) {
  const dest = allDestinations.find(d => d.id === id);
  if (!dest) return;

  document.getElementById('destModalContent').innerHTML = `
    <img class="dest-modal-img" src="${dest.image}&auto=format&fit=crop&w=900&q=80" alt="${dest.name}" 
      onerror="this.src='https://images.unsplash.com/photo-1488085061387-422e29b40080?w=600'" />
    <div class="dest-modal-body">
      <div class="dest-modal-country">📍 ${dest.country}</div>
      <div class="dest-modal-name">${dest.name}</div>
      <div class="dest-modal-meta">
        <div class="dest-meta-item">★ <strong style="color:var(--clr-gold)">${dest.rating}</strong> Rating</div>
        <div class="dest-meta-item">🕐 ${dest.duration}</div>
        <div class="dest-meta-item">🏷️ ${dest.category}</div>
        ${dest.featured ? '<div class="dest-meta-item">🔥 Featured</div>' : ''}
      </div>
      <div class="dest-modal-desc">${dest.description}</div>

      <div style="background:rgba(255,255,255,0.03);border-radius:12px;padding:1.25rem;margin-bottom:1rem;border:1px solid var(--clr-border)">
        <h4 style="color:white;margin-bottom:0.75rem;font-size:0.95rem;">✅ Package Includes</h4>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;font-size:0.85rem;color:rgba(255,255,255,0.6)">
          <div>✈️ Round Trip Flights</div>
          <div>🏨 Premium Hotel Stay</div>
          <div>🚗 Airport Transfers</div>
          <div>🍽️ Daily Breakfast</div>
          <div>🗺️ City Tour Guide</div>
          <div>📋 Visa Assistance</div>
        </div>
      </div>

      <div class="dest-modal-price-row">
        <div>
          <div class="dest-modal-price">₹${Number(dest.price).toLocaleString()}</div>
          <div class="dest-modal-price-label">per person | ${dest.duration}</div>
        </div>
        <button class="btn-primary" onclick="closeModal('destModal'); openBooking(${dest.id})">
          Book This Trip 🚀
        </button>
      </div>
    </div>
  `;

  openModal('destModal');
}

// ════════════════════════ BOOKING MODAL ══════════════
async function openBooking(destId) {
  const dest = allDestinations.find(d => d.id === destId);
  if (!dest) return;

  document.getElementById('bookingModalContent').innerHTML = `
    <div class="booking-form">
      <h3>✈️ Book Your Trip</h3>
      <div class="booking-dest-name">${dest.name}, ${dest.country} — ₹${Number(dest.price).toLocaleString()} / person</div>
      <form onsubmit="submitBooking(event, ${dest.id}, ${dest.price})">
        <div class="form-group">
          <label>Full Name</label>
          <input type="text" id="bName" placeholder="Your full name" required />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Email</label>
            <input type="email" id="bEmail" placeholder="your@email.com" required />
          </div>
          <div class="form-group">
            <label>Phone</label>
            <input type="tel" id="bPhone" placeholder="+91 98765 43210" required />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Travel Date</label>
            <input type="date" id="bDate" required min="${new Date().toISOString().split('T')[0]}" />
          </div>
          <div class="form-group">
            <label>Passengers</label>
            <select id="bPassengers">
              ${[1,2,3,4,5,6].map(n => `<option value="${n}">${n} Traveler${n>1?'s':''}</option>`).join('')}
            </select>
          </div>
        </div>
        <div id="bPricePreview" style="background:rgba(79,142,247,0.06);border:1px solid rgba(79,142,247,0.15);border-radius:12px;padding:1rem;margin-bottom:1.25rem;display:flex;justify-content:space-between;align-items:center">
          <span style="color:rgba(255,255,255,0.6);font-size:0.9rem">Estimated Total</span>
          <span id="bTotalPrice" style="font-size:1.4rem;font-weight:800;color:var(--clr-primary)">₹${Number(dest.price).toLocaleString()}</span>
        </div>
        <button class="btn-primary full-width" type="submit">Confirm Booking 🎉</button>
      </form>
    </div>
  `;

  // Live price update
  setTimeout(() => {
    document.getElementById('bPassengers').addEventListener('change', function() {
      const total = dest.price * parseInt(this.value);
      document.getElementById('bTotalPrice').textContent = `₹${total.toLocaleString()}`;
    });
  }, 100);

  openModal('bookingModal');
}

async function submitBooking(e, destId, price) {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  btn.textContent = 'Processing...';
  btn.disabled = true;

  const payload = {
    destination_id: destId,
    full_name: document.getElementById('bName').value,
    email: document.getElementById('bEmail').value,
    phone: document.getElementById('bPhone').value,
    travel_date: document.getElementById('bDate').value,
    passengers: parseInt(document.getElementById('bPassengers').value)
  };

  try {
    const res = await fetch(`${API}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();

    if (json.success) {
      closeModal('bookingModal');
      showToast(`🎉 Booking confirmed! Total: ₹${json.data.total_price.toLocaleString()}`, 'success');
    } else {
      showToast('❌ ' + json.message, 'error');
    }
  } catch {
    showToast('❌ Server error. Please try again.', 'error');
  } finally {
    btn.textContent = 'Confirm Booking 🎉';
    btn.disabled = false;
  }
}

// ════════════════════════ TESTIMONIALS ═══════════════
async function loadTestimonials() {
  try {
    const res = await fetch(`${API}/testimonials`);
    const json = await res.json();
    renderTestimonials(json.data);
  } catch {
    document.getElementById('testimonialsTrack').innerHTML =
      '<div style="text-align:center;color:rgba(255,255,255,0.4);padding:2rem">Could not load reviews</div>';
  }
}

function renderTestimonials(testimonials) {
  const track = document.getElementById('testimonialsTrack');
  const dots = document.getElementById('testimonialDots');

  track.innerHTML = testimonials.map(t => `
    <div class="testimonial-card">
      <div class="test-stars">${'★'.repeat(t.rating)}${'☆'.repeat(5-t.rating)}</div>
      <p class="test-text">"${t.review}"</p>
      <div class="test-author">
        <img class="test-avatar" src="${t.avatar || `https://i.pravatar.cc/100?u=${t.id}`}" alt="${t.name}" loading="lazy" />
        <div>
          <div class="test-name">${t.name}</div>
          <div class="test-dest">📍 ${t.destination}</div>
        </div>
      </div>
    </div>
  `).join('');

  dots.innerHTML = testimonials.map((_, i) => `
    <div class="t-dot ${i===0?'active':''}" onclick="goToTestimonial(${i})"></div>
  `).join('');

  track.addEventListener('scroll', updateDots);
}

function updateDots() {
  const track = document.getElementById('testimonialsTrack');
  const cardWidth = track.querySelector('.testimonial-card')?.offsetWidth + 24 || 400;
  const index = Math.round(track.scrollLeft / cardWidth);
  document.querySelectorAll('.t-dot').forEach((d, i) => {
    d.classList.toggle('active', i === index);
  });
  currentTestimonialIndex = index;
}

function goToTestimonial(index) {
  const track = document.getElementById('testimonialsTrack');
  const cardWidth = track.querySelector('.testimonial-card')?.offsetWidth + 24 || 400;
  track.scrollTo({ left: cardWidth * index, behavior: 'smooth' });
}

function startTestimonialAutoplay() {
  testimonialInterval = setInterval(() => {
    const track = document.getElementById('testimonialsTrack');
    const cards = track.querySelectorAll('.testimonial-card');
    if (!cards.length) return;
    const next = (currentTestimonialIndex + 1) % cards.length;
    goToTestimonial(next);
  }, 4000);
}

// ════════════════════════ STATS API ══════════════════
async function loadStats() {
  try {
    const res = await fetch(`${API}/stats`);
    const json = await res.json();
    const s = json.data;
    const nums = document.querySelectorAll('.stat-num');
    if (nums[0]) nums[0].dataset.target = s.destinations + 0;
    if (nums[1]) nums[1].dataset.target = s.happy_travelers;
    if (nums[2]) nums[2].dataset.target = 12;
    if (nums[3]) nums[3].dataset.target = 98;
  } catch { /* use defaults */ }
}

// ════════════════════════ CONTACT FORM ═══════════════
function sendQuery(e) {
  e.preventDefault();
  showToast('✅ Message sent! We\'ll get back to you within 24 hours.', 'success');
  e.target.reset();
}

// ═══════════════════════ ADMIN PANEL ═════════════════
function openAdminModal() {
  showAdminTab('add', document.querySelector('.admin-tab'));
  openModal('adminModal');
}

function showAdminTab(tab, el) {
  document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');

  const content = document.getElementById('adminTabContent');
  if (tab === 'add') {
    content.innerHTML = `
      <h3 style="color:rgba(255,255,255,0.7);font-size:1rem;margin-bottom:1.5rem">Add a new destination to the system</h3>
      <form onsubmit="adminAddDestination(event)">
        <div class="form-row">
          <div class="form-group">
            <label>Destination Name *</label>
            <input type="text" id="aName" placeholder="e.g. Maldives" required />
          </div>
          <div class="form-group">
            <label>Country *</label>
            <input type="text" id="aCountry" placeholder="e.g. Maldives" required />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Price (₹ per person) *</label>
            <input type="number" id="aPrice" placeholder="e.g. 50000" required />
          </div>
          <div class="form-group">
            <label>Category</label>
            <select id="aCategory">
              <option>Beach</option>
              <option>City</option>
              <option>Mountain</option>
              <option>Adventure</option>
              <option>Cultural</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Image URL *</label>
          <input type="url" id="aImage" placeholder="https://images.unsplash.com/..." required />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Duration</label>
            <input type="text" id="aDuration" placeholder="e.g. 7 Days / 6 Nights" />
          </div>
          <div class="form-group">
            <label>Rating (1-5)</label>
            <input type="number" id="aRating" min="1" max="5" step="0.1" placeholder="4.5" />
          </div>
        </div>
        <div class="form-group">
          <label>Description</label>
          <textarea id="aDesc" rows="3" placeholder="Describe this destination..."></textarea>
        </div>
        <div class="form-group" style="display:flex;align-items:center;gap:0.75rem">
          <input type="checkbox" id="aFeatured" style="width:auto" />
          <label style="margin:0">Mark as Featured Destination 🔥</label>
        </div>
        <button type="submit" class="btn-primary">Add Destination 🌍</button>
      </form>
    `;
  } else if (tab === 'bookings') {
    loadAdminBookings();
  } else if (tab === 'prices') {
    loadAdminPrices();
  }
}

async function loadAdminPrices() {
  const content = document.getElementById('adminTabContent');
  content.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1.5rem">
      <h3 style="color:rgba(255,255,255,0.7);font-size:1rem;">Price Engine Configuration & Live Sync</h3>
      <button class="btn-primary" onclick="syncAllPricesAdmin(event)">🔄 Manual Global Sync</button>
    </div>
    <div id="priceLog" style="background:rgba(0,0,0,0.3); border:1px solid rgba(255,255,255,0.1); border-radius:12px; padding:1.5rem; color:var(--clr-emerald); font-family:monospace; min-height:100px;">
      ✅ Price Engine is active and auto-syncing every 5 minutes.<br>
      Ready for manual sync.
    </div>
  `;
}

async function syncAllPricesAdmin(e) {
  const btn = e.target;
  btn.textContent = 'Syncing...';
  btn.disabled = true;
  const log = document.getElementById('priceLog');
  log.innerHTML += '<br>⏳ Syncing live prices from MakeMyTrip, Goibibo, Yatra, EaseMyTrip, Cleartrip, Ixigo...';
  
  try {
    const res = await fetch(`${API}/sync-all-prices`, { method: 'POST' });
    const json = await res.json();
    if (json.success) {
      log.innerHTML += `<br><span style="color:var(--clr-gold)">✨ Success:</span> ${json.message}`;
      showToast('Global price sync completed!', 'success');
    } else {
      log.innerHTML += `<br><span style="color:var(--clr-danger)">❌ Error:</span> ${json.message}`;
    }
  } catch (err) {
    log.innerHTML += `<br><span style="color:var(--clr-danger)">❌ Fatal Error:</span> Could not reach server.`;
  } finally {
    btn.textContent = '🔄 Manual Global Sync';
    btn.disabled = false;
  }
}

async function adminAddDestination(e) {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  btn.textContent = 'Adding...';
  btn.disabled = true;

  const payload = {
    name: document.getElementById('aName').value,
    country: document.getElementById('aCountry').value,
    price: parseInt(document.getElementById('aPrice').value),
    image: document.getElementById('aImage').value,
    category: document.getElementById('aCategory').value,
    duration: document.getElementById('aDuration').value || '7 Days',
    rating: parseFloat(document.getElementById('aRating').value) || 4.5,
    description: document.getElementById('aDesc').value,
    featured: document.getElementById('aFeatured').checked
  };

  try {
    const res = await fetch(`${API}/destinations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (json.success) {
      closeModal('adminModal');
      showToast('🌍 Destination added successfully!', 'success');
      displayedCount = 8;
      loadDestinations(currentCategory);
    } else {
      showToast('❌ ' + json.message, 'error');
    }
  } catch {
    showToast('❌ Failed to add destination', 'error');
  } finally {
    btn.textContent = 'Add Destination 🌍';
    btn.disabled = false;
  }
}

async function loadAdminBookings() {
  const content = document.getElementById('adminTabContent');
  content.innerHTML = `<div style="text-align:center;padding:2rem;color:rgba(255,255,255,0.4)">Loading bookings...</div>`;

  try {
    const res = await fetch(`${API}/bookings`);
    const json = await res.json();
    const bookings = json.data;

    if (!bookings.length) {
      content.innerHTML = `<div style="text-align:center;padding:2rem;color:rgba(255,255,255,0.4)">No bookings yet</div>`;
      return;
    }

    content.innerHTML = `
      <div style="overflow-x:auto">
        <table class="admin-booking-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Customer</th>
              <th>Destination</th>
              <th>Travel Date</th>
              <th>Passengers</th>
              <th>Total</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${bookings.map(b => `
              <tr>
                <td style="color:rgba(255,255,255,0.4)">#${b.id}</td>
                <td>
                  <div style="font-weight:600;color:white">${b.full_name}</div>
                  <div style="font-size:0.8rem;color:rgba(255,255,255,0.4)">${b.email}</div>
                </td>
                <td>${b.destination_name || '—'}</td>
                <td>${new Date(b.travel_date).toLocaleDateString('en-IN', {day:'numeric',month:'short',year:'numeric'})}</td>
                <td>${b.passengers}</td>
                <td style="font-weight:700;color:var(--clr-emerald)">₹${Number(b.total_price).toLocaleString()}</td>
                <td><span class="status-badge status-${b.status}">${b.status}</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
// ════════════════════════ AUTH & USER ════════════════
let currentUser = null;

function switchAuthTab(type) {
  document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
  document.getElementById(type + 'Tab').classList.add('active');
  document.getElementById('loginForm').classList.toggle('hidden', type !== 'login');
  document.getElementById('registerForm').classList.toggle('hidden', type !== 'register');
}

function togglePwd(id, btn) {
  const input = document.getElementById(id);
  if (input.type === 'password') {
    input.type = 'text';
    btn.textContent = '🔒';
  } else {
    input.type = 'password';
    btn.textContent = '👁';
  }
}

async function doLogin(e) {
  e.preventDefault();
  const btn = document.getElementById('loginSubmitBtn');
  btn.textContent = 'Logging in...';
  btn.disabled = true;

  try {
    const res = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: document.getElementById('liEmail').value,
        password: document.getElementById('liPwd').value
      })
    });
    const json = await res.json();
    if (json.success) {
      localStorage.setItem('neo_token', json.token);
      currentUser = json.user;
      closeModal('authModal');
      showToast(json.message, 'success');
      updateNavUser();
    } else {
      showToast('❌ ' + json.message, 'error');
    }
  } catch {
    showToast('❌ Server error.', 'error');
  } finally {
    btn.textContent = 'Login →';
    btn.disabled = false;
  }
}

async function doRegister(e) {
  e.preventDefault();
  const btn = document.getElementById('registerSubmitBtn');
  btn.textContent = 'Creating...';
  btn.disabled = true;

  try {
    const res = await fetch(`${API}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: document.getElementById('regName').value,
        email: document.getElementById('regEmail').value,
        phone: document.getElementById('regPhone').value,
        password: document.getElementById('regPwd').value
      })
    });
    const json = await res.json();
    if (json.success) {
      localStorage.setItem('neo_token', json.token);
      currentUser = json.user;
      closeModal('authModal');
      showToast(json.message, 'success');
      updateNavUser();
    } else {
      showToast('❌ ' + json.message, 'error');
    }
  } catch {
    showToast('❌ Server error.', 'error');
  } finally {
    btn.textContent = 'Create Account →';
    btn.disabled = false;
  }
}

async function logoutUser() {
  const token = localStorage.getItem('neo_token');
  if (token) {
    await fetch(`${API}/auth/logout`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` }
    });
  }
  localStorage.removeItem('neo_token');
  currentUser = null;
  updateNavUser();
  document.getElementById('userMenu').classList.add('hidden');
  showToast('Logged out successfully', 'success');
}

function toggleUserMenu() {
  document.getElementById('userMenu').classList.toggle('hidden');
}

function updateNavUser() {
  const actions = document.getElementById('navActions');
  const user = document.getElementById('navUser');
  if (currentUser) {
    actions.classList.add('hidden');
    user.classList.remove('hidden');
    document.getElementById('userInitial').textContent = currentUser.name.charAt(0).toUpperCase();
    document.getElementById('umName').textContent = currentUser.name;
    document.getElementById('umEmail').textContent = currentUser.email;
    document.getElementById('umMembership').textContent = `👑 ${currentUser.membership.toUpperCase()}`;
    const badge = document.getElementById('navMemberBadge');
    if (currentUser.membership !== 'free') {
      badge.textContent = `👑 ` + currentUser.membership.toUpperCase();
      badge.style.display = 'block';
    } else {
      badge.style.display = 'none';
    }
  } else {
    actions.classList.remove('hidden');
    user.classList.add('hidden');
  }
}

async function openMyBookings() {
  closeModal('authModal');
  document.getElementById('userMenu').classList.add('hidden');
  const token = localStorage.getItem('neo_token');
  if (!token) return;

  const content = document.getElementById('myBookingsContent');
  content.innerHTML = `<div style="text-align:center;padding:2rem;color:rgba(255,255,255,0.4)">Loading bookings...</div>`;
  openModal('myBookingsModal');

  try {
    const res = await fetch(`${API}/bookings/my`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const json = await res.json();
    const bks = json.data;

    if (!bks.length) {
      content.innerHTML = `<h3>📋 My Bookings</h3><div style="text-align:center;padding:2rem;color:rgba(255,255,255,0.4)">You have no bookings yet. Time to travel!</div>`;
      return;
    }

    content.innerHTML = `
      <h3>📋 My Bookings</h3>
      <div style="display:grid;gap:1rem;margin-top:1rem;">
        ${bks.map(b => `
          <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.1);padding:1rem;border-radius:12px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-weight:700;font-size:1.1rem;color:white;">${b.destination_name}</div>
              <div style="color:rgba(255,255,255,0.6);font-size:0.85rem;margin-top:0.25rem;">
                ${new Date(b.travel_date).toLocaleDateString()} | ${b.passengers} Passenger(s)
              </div>
            </div>
            <div style="text-align:right;">
              <div style="font-weight:800;color:var(--clr-primary);font-size:1.2rem;">₹${Number(b.total_price).toLocaleString()}</div>
              <div class="status-badge status-${b.status}" style="margin-top:0.25rem;display:inline-block">${b.status}</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  } catch {
    content.innerHTML = `<div style="padding:2rem;text-align:center;color:red">Failed to load bookings</div>`;
  }
}

function openMembershipModal() {
  document.getElementById('userMenu').classList.add('hidden');
  scrollToSection('membership-section');
}

async function purchaseMembership(plan) {
  const token = localStorage.getItem('neo_token');
  if (!token) {
    showToast('Please login to purchase a membership', 'error');
    openModal('authModal');
    return;
  }

  try {
    const res = await fetch(`${API}/memberships/purchase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ plan, payment_method: 'card', card_number: '4242424242424242', card_expiry: '12/28', card_cvv: '123', card_name: currentUser?.name || 'Test User' })
    });
    const json = await res.json();
    if (json.success) {
      showToast(json.message, 'success');
      currentUser.membership = plan;
      updateNavUser();
    } else {
      showToast(json.message, 'error');
    }
  } catch {
    showToast('Failed to purchase membership', 'error');
  }
}

// Ensure token checking on load
setTimeout(async () => {
  const token = localStorage.getItem('neo_token');
  if (token) {
    try {
      const res = await fetch(`${API}/auth/me`, { headers: { 'Authorization': `Bearer ${token}` } });
      const json = await res.json();
      if (json.success) { currentUser = json.user; updateNavUser(); }
      else localStorage.removeItem('neo_token');
    } catch {}
  }
}, 500);

  } catch {
    content.innerHTML = \`<div style="text-align:center;padding:2rem;color:rgba(255,255,255,0.4)">Failed to load bookings</div>\`;
  }
}

// ══════════════════════ MODAL HELPERS ════════════════
function openModal(id) {
  document.getElementById(id).classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
  document.body.style.overflow = '';
}

// Close modal on Escape
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    ['destModal', 'bookingModal', 'adminModal'].forEach(id => closeModal(id));
  }
});

// ════════════════════════ TOAST ═══════════════════════
function showToast(msg, type = '') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast ${type} show`;
  setTimeout(() => toast.classList.remove('show'), 4000);
}
