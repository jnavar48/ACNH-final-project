const modal = document.getElementById('critter-modal');

document.querySelectorAll('.critter-card').forEach(card => {
  card.addEventListener('click', () => {
    document.getElementById('modal-name').textContent = card.dataset.name;
    document.getElementById('modal-type').textContent = card.dataset.type;
    document.getElementById('modal-months').textContent = card.dataset.months;
    document.getElementById('modal-time').textContent = card.dataset.time;
    document.getElementById('modal-location').textContent = card.dataset.location;
    document.getElementById('modal-price').textContent = card.dataset.price;
    modal.showModal();   // opens it in front of the page
  });
});

document.getElementById('modal-close').addEventListener('click', () => modal.close());

// clicking the dark area outside the card closes it too
modal.addEventListener('click', e => {
  if (e.target === modal) modal.close();
});