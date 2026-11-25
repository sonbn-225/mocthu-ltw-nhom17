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


})();
