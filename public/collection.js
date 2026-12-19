const userId = localStorage.getItem('userId');
const types = ['fish', 'bugs', 'sea'];
const labels = { fish: 'Fish', bugs: 'Bugs', sea: 'Sea Creatures' };

async function loadCritters(type) {
  const res = await fetch(`/api/critters/${type}`);
  if (!res.ok) throw new Error(`failed: ${type}`);
  const list = await res.json();
  return list.map(c => ({ ...c, critterType: type }));
}

async function loadCollection() {
  if (!userId) return [];   
  const res = await fetch(`/collection/${userId}`);
  if (!res.ok) throw new Error('collection failed');
  return res.json();
}

async function init() {
  const message = document.getElementById('collection-message');
  try {
    const [lists, rows] = await Promise.all([
      Promise.all(types.map(loadCritters)),
      loadCollection()
    ]);
    const all = lists.flat();
    const collected = new Set(rows.map(r => `${r.critter_type}:${r.critter_name}`));

    drawCharts(all, collected);
    buildSlider(all, collected);
    message.textContent = `You have collected ${collected.size} of ${all.length} critters.`;
  } catch (err) {
    console.log(err);
    message.textContent = 'Could not load your collection. Please try again.';
  }
}

// ---------- Chart.js ----------
function drawCharts(all, collected) {
  types.forEach(type => {
    const total = all.filter(c => c.critterType === type).length;
    const have = all.filter(c =>
      c.critterType === type && collected.has(`${type}:${c.name}`)
    ).length;

    new Chart(document.getElementById(`${type}-chart`), {
      type: 'doughnut',
      data: {
        labels: ['Collected', 'Missing'],
        datasets: [{
          data: [have, total - have],
          backgroundColor: ['#409720', '#a8a5a5']
        }]
      },
      options: {
        plugins: {
          title: {
            display: true,
            text: `${labels[type]}: ${have} / ${total}`,
            font: { size: 16 }
          }
        }
      }
    });
  });
}

// ---------- Swiper ----------
function buildSlider(all, collected) {
  const mine = all.filter(c => collected.has(`${c.critterType}:${c.name}`));

  if (mine.length === 0) {
    document.getElementById('slider-area').textContent =
      'Nothing collected yet. Go to the Home page and tick "Collected" on a critter!';
    return;
  }

  const wrapper = document.getElementById('slides');
  mine.forEach(c => {
    const slide = document.createElement('div');
    slide.className = 'swiper-slide';
    slide.innerHTML = `
      <img src="${c.image_url || ''}" alt="${c.name}">
      <b>${c.name}</b>
    `;
    wrapper.appendChild(slide);
  });

  new Swiper('.collection-swiper', {
    slidesPerView: 5,
    spaceBetween: 16,
    navigation: {
      nextEl: '.swiper-button-next',
      prevEl: '.swiper-button-prev'
    },
    pagination: {
      el: '.swiper-pagination',
      clickable: true
    }
  });
}

init();