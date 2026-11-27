/* Mộc Thư - script dùng chung: gọi API (Fetch), thông báo, menu, gợi ý tìm kiếm */
(function () {
  'use strict';

  const csrf = document.querySelector('meta[name="csrf-token"]')?.content || '';

  // Gọi API JSON kèm CSRF token; trả về dữ liệu hoặc ném lỗi có message tiếng Việt
  async function api(url, { method = 'GET', body } = {}) {
    const opts = { method, headers: { Accept: 'application/json', 'X-CSRF-Token': csrf }, credentials: 'same-origin' };
    if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    let res;
    try {
      res = await fetch(url, opts);
    } catch (e) {
      throw new Error('Không kết nối được máy chủ.');
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      window.location.href = '/dang-nhap?next=' + encodeURIComponent(location.pathname);
      throw new Error(data.message || 'Bạn cần đăng nhập.');
    }
    if (!res.ok || data.ok === false) throw new Error(data.message || 'Có lỗi xảy ra.');
    return data;
  }

  // Thông báo nhỏ góc màn hình
  function toast(message, type = 'success') {
    const stack = document.getElementById('toast-stack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => { el.classList.add('hide'); setTimeout(() => el.remove(), 300); }, 3200);
  }

  function debounce(fn, ms) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  }

  window.MocThu = { api, toast, debounce };

  // ----- Flash: đóng thủ công / tự ẩn -----
  document.querySelectorAll('.flash').forEach((f) => {
    f.querySelector('.flash-close')?.addEventListener('click', () => f.remove());
    if (f.hasAttribute('data-autohide') && !f.classList.contains('flash-error')) setTimeout(() => f.remove(), 6000);
  });

  // ----- Menu mobile & menu người dùng -----
  document.querySelectorAll('.nav-toggle').forEach((btn) => {
    const target = document.getElementById(btn.getAttribute('aria-controls'));
    btn.addEventListener('click', () => {
      const open = target.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
    });
  });
  const userMenu = document.querySelector('.user-menu');
  if (userMenu) {
    const btn = userMenu.querySelector('.user-menu-btn');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = userMenu.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', (e) => { if (!userMenu.contains(e.target)) userMenu.classList.remove('open'); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') userMenu.classList.remove('open'); });
  }

  // ----- Select tự gửi form khi đổi -----
  document.querySelectorAll('select[data-autosubmit]').forEach((s) => s.addEventListener('change', () => s.form.submit()));

  // ----- Ẩn/hiện mật khẩu -----
  document.querySelectorAll('.toggle-password').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = btn.parentElement.querySelector('input');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
      btn.querySelector('use').setAttribute('href', '/images/icons.svg#i-' + (show ? 'eye-off' : 'eye'));
    });
  });

  // ----- Xem trước ảnh trước khi upload -----
  document.querySelectorAll('input[type=file][data-preview]').forEach((input) => {
    input.addEventListener('change', () => {
      const file = input.files[0];
      const img = document.getElementById(input.dataset.preview);
      if (!file || !img) return;
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { toast('Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP.', 'error'); input.value = ''; return; }
      if (file.size > 2 * 1024 * 1024) { toast('Ảnh vượt quá 2MB.', 'error'); input.value = ''; return; }
      img.src = URL.createObjectURL(file);
      const label = input.closest('.file-btn')?.querySelector('span');
      if (label) label.textContent = file.name.length > 22 ? file.name.slice(0, 20) + '…' : file.name;
    });
  });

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
})();
