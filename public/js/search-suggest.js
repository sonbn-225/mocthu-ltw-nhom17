// File thử nghiệm gợi ý tìm kiếm trước khi gộp vào main.js
  // ----- Gợi ý tìm kiếm trên header (Fetch API + debounce) -----
  const searchInput = document.getElementById('global-search');
  const suggest = document.getElementById('search-suggest');
  if (searchInput && suggest) {
    let active = -1;
    const render = (items, q) => {
      suggest.innerHTML = '';
      active = -1;
      if (!items.length) {
        const empty = document.createElement('div');
        empty.className = 'suggest-empty';
        empty.textContent = `Không thấy “${q}”. Nhấn Enter để tìm đầy đủ.`;
        suggest.appendChild(empty);
      }
      items.forEach((b) => {
        const a = document.createElement('a');
        a.className = 'suggest-item';
        a.href = '/sach/' + b.id;
        a.setAttribute('role', 'option');
        const img = document.createElement('img');
        img.src = b.cover_image || '/images/default-cover.svg';
        img.alt = '';
        const text = document.createElement('div');
        const strong = document.createElement('strong');
        strong.textContent = b.title;
        const small = document.createElement('small');
        small.textContent = [b.authors, b.publish_year].filter(Boolean).join(' · ');
        text.append(strong, small);
        a.append(img, text);
        suggest.appendChild(a);
      });
      suggest.hidden = false;
    };
    const load = debounce(async () => {
      const q = searchInput.value.trim();
      if (q.length < 2) { suggest.hidden = true; return; }
      try {
        const data = await api('/api/search?q=' + encodeURIComponent(q));
        if (searchInput.value.trim() === q) render(data.items, q);
      } catch (e) { suggest.hidden = true; }
    }, 250);
    searchInput.addEventListener('input', load);
    searchInput.addEventListener('keydown', (e) => {
      const items = [...suggest.querySelectorAll('.suggest-item')];
      if (suggest.hidden || !items.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items.forEach((it, i) => it.classList.toggle('active', i === active));
      } else if (e.key === 'Enter' && active >= 0) {
        e.preventDefault();
        window.location.href = items[active].href;
      } else if (e.key === 'Escape') suggest.hidden = true;
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.header-search')) suggest.hidden = true; });
  }
