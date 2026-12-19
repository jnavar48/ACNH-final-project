const grid = document.getElementById('critter-grid');
const title = document.getElementById('catch-title');
const modal = document.getElementById('critter-modal');
const searchInput = document.getElementById('stock-input');
const catchableFilter = document.getElementById('catchable-filter');
const missingFilter = document.getElementById('missing-filter');
const monthFilter = document.getElementById('month-filter');
const collectedBox = document.getElementById('modal-collected');

const hemisphere = 'north'; 
let allCritters = [];       
let currentType = 'all';
let currentCritter = null;  
const collected = new Set();  


let userId = localStorage.getItem('userId');
if (!userId) {
  userId = crypto.randomUUID();
  localStorage.setItem('userId', userId);
}

function locationOf(c) {
  return c.location || 'Ocean';   
}

function inMonth(c, month) {
  const data = c[hemisphere];
  return !!(data && data.months_array && data.months_array.includes(month));
}

function keyOf(c) {
  return `${c.critterType}:${c.name}`;
}

function toHour(text) {
  const m = text.match(/(\d+)\s*(AM|PM)/i);
  if (!m) return null;
  let h = parseInt(m[1]) % 12;
  if (m[2].toUpperCase() === 'PM') h += 12;
  return h;
}


function hourInRange(rangeText, hour) {
  if (!rangeText || /all day/i.test(rangeText)) return true;
  return rangeText.split('&').some(part => {
    const [a, b] = part.split(/[–-]/);
    const start = toHour(a || '');
    const end = toHour(b || '');
    if (start === null || end === null) return false;
    if (start < end) return hour >= start && hour < end;
    return hour >= start || hour < end; 
  });
}

function timeThisMonth(c, month) {
  const data = c[hemisphere];
  if (!data) return null;
  if (data.times_by_month && data.times_by_month[String(month)]) {
    return data.times_by_month[String(month)];
  }
  const first = data.availability_array && data.availability_array[0];
  return first ? first.time : null;
}

function isCatchableNow(c) {
  const now = new Date();
  const month = now.getMonth() + 1;
  const hour = now.getHours();
  const data = c[hemisphere];
  if (!data || !data.months_array || !data.months_array.includes(month)) return false;
  return hourInRange(timeThisMonth(c, month), hour);
}

// ---------- loading ----------
async function loadCritters() {
  const types = ['fish', 'bugs', 'sea'];
  const results = await Promise.all(types.map(async t => {
    const res = await fetch(`/api/critters/${t}`);
    if (!res.ok) throw new Error(`failed: ${t}`);
    const list = await res.json();
    return list.map(c => ({ ...c, critterType: t }));
  }));
  allCritters = results.flat();
}

async function loadCollection() {
  try {
    const res = await fetch(`/collection/${userId}`);
    if (!res.ok) throw new Error('collection failed');
    const rows = await res.json();
    rows.forEach(r => collected.add(`${r.critter_type}:${r.critter_name}`));
  } catch (err) {
    console.log(err); 
  }
}

async function init() {
  grid.textContent = 'Loading critters...';
  try {
    await Promise.all([loadCritters(), loadCollection()]);
    updateProgress();
    render();
  } catch (err) {
    console.log(err);
    grid.textContent = 'Could not load critters. Please try again.';
  }
}


function updateProgress() {
  ['fish', 'bugs', 'sea'].forEach(type => {
    const total = allCritters.filter(c => c.critterType === type).length;
    const have = allCritters.filter(c => c.critterType === type && collected.has(keyOf(c))).length;
    const percent = total > 0 ? Math.round((have / total) * 100) : 0;

    document.getElementById(`${type}-count`).textContent = `${have} / ${total}`;
    document.getElementById(`${type}-fill`).style.width = `${percent}%`;
  });
}


function render() {
  const search = searchInput.value.trim().toLowerCase();

  const shown = allCritters.filter(c =>
    (!catchableFilter.checked || isCatchableNow(c)) &&
    (!missingFilter.checked || !collected.has(keyOf(c))) &&
    (currentType === 'all' || c.critterType === currentType) &&
    (!monthFilter.value || inMonth(c, Number(monthFilter.value))) &&
    c.name.toLowerCase().includes(search)
  );

  title.textContent =
    `${catchableFilter.checked ? 'Catchable right now' : 'All critters'} (${shown.length})`;
  grid.innerHTML = '';

  if (shown.length === 0) {
    grid.textContent = 'Nothing matches right now.';
    return;
  }

  shown.forEach(c => {
    const card = document.createElement('button');
    card.className = 'critter-card';
    if (collected.has(keyOf(c))) card.classList.add('collected');
    card.dataset.id = allCritters.indexOf(c);
    card.innerHTML = `
      <div class="critter-img"><img src="${c.image_url || ''}" alt="${c.name}" loading="lazy"></div>
      <b>${c.name}</b>
    `;
    grid.appendChild(card);
  });
}

grid.addEventListener('click', e => {
  const card = e.target.closest('.critter-card');
  if (!card) return;
  const c = allCritters[card.dataset.id];
  const data = c[hemisphere] || {};
  currentCritter = c;

  document.getElementById('modal-name').textContent = c.name;
  document.getElementById('modal-type').textContent = c.critterType;
  document.getElementById('modal-months').textContent = data.months || 'Unknown';
  document.getElementById('modal-time').textContent =
    timeThisMonth(c, new Date().getMonth() + 1) || 'Unknown';
  document.getElementById('modal-location').textContent = locationOf(c);
  document.getElementById('modal-price').textContent = c.sell_nook || 'Unknown';
  document.getElementById('modal-img').innerHTML =
    `<img src="${c.image_url || ''}" alt="${c.name}">`;
  collectedBox.checked = collected.has(keyOf(c));
  modal.showModal();
});


collectedBox.addEventListener('change', async () => {
  if (!currentCritter) return;
  const wantCollected = collectedBox.checked;
  const key = keyOf(currentCritter);

  try {
    const res = await fetch('/collection', {
      method: wantCollected ? 'POST' : 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        type: currentCritter.critterType,
        name: currentCritter.name
      })
    });
    if (!res.ok) throw new Error('save failed');

    if (wantCollected) collected.add(key);
    else collected.delete(key);
    updateProgress();
  } catch (err) {
    console.log(err);
    collectedBox.checked = !wantCollected;   
  }
});

document.getElementById('modal-close').addEventListener('click', () => modal.close());
modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });


modal.addEventListener('close', render);


document.querySelectorAll('.chip[data-type]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.chip[data-type]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentType = btn.dataset.type;
    render();
  });
});

searchInput.addEventListener('input', render);
catchableFilter.addEventListener('change', render);
missingFilter.addEventListener('change', render);
monthFilter.addEventListener('change', render);

init();

