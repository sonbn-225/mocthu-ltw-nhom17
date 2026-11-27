/* Kiểm tra dữ liệu form phía client trước khi gửi (server vẫn kiểm tra lại) */
(function () {
  'use strict';

  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const thisYear = new Date().getFullYear();

  // Mỗi loại form khai báo danh sách luật: [tên trường, hàm kiểm tra trả về thông báo lỗi hoặc '']
  const RULES = {
    login: [
      ['username', (v) => (v.trim() ? '' : 'Nhập tên đăng nhập hoặc email.')],
      ['password', (v) => (v ? '' : 'Nhập mật khẩu.')],
    ],
    register: [
      ['display_name', (v) => (v.trim().length >= 2 ? '' : 'Tên hiển thị phải có ít nhất 2 ký tự.')],
      ['username', (v) => (/^[a-z0-9_.]{4,30}$/.test(v.trim().toLowerCase()) ? '' : 'Tên đăng nhập 4–30 ký tự: chữ thường, số, dấu _ hoặc .')],
      ['email', (v) => (EMAIL.test(v.trim()) ? '' : 'Email không hợp lệ.')],
      ['password', (v) => (v.length >= 6 && /[A-Za-z]/.test(v) && /\d/.test(v) ? '' : 'Mật khẩu tối thiểu 6 ký tự, có cả chữ và số.')],
      ['confirm_password', (v, f) => (v === f.elements.password.value ? '' : 'Mật khẩu nhập lại không khớp.')],
    ],
    profile: [
      ['display_name', (v) => (v.trim().length >= 2 ? '' : 'Tên hiển thị phải có ít nhất 2 ký tự.')],
      ['email', (v) => (EMAIL.test(v.trim()) ? '' : 'Email không hợp lệ.')],
    ],
    password: [
      ['new_password', (v) => (v.length >= 6 && /[A-Za-z]/.test(v) && /\d/.test(v) ? '' : 'Tối thiểu 6 ký tự, có cả chữ và số.')],
      ['confirm_password', (v, f) => (v === f.elements.new_password.value ? '' : 'Mật khẩu nhập lại không khớp.')],
    ],
    genre: [
      ['name', (v) => (v.trim().length >= 2 ? '' : 'Tên thể loại tối thiểu 2 ký tự.')],
    ],
    book: [
      ['title', (v) => (v.trim().length >= 2 ? '' : 'Tên sách phải có ít nhất 2 ký tự.')],
      ['authors', (v) => (v.split(',').some((s) => s.trim()) ? '' : 'Nhập ít nhất một tác giả.')],
      ['genre_id', (v) => (v ? '' : 'Hãy chọn thể loại.')],
      ['publish_year', (v) => (!v || (Number(v) >= 1000 && Number(v) <= thisYear) ? '' : `Năm phát hành từ 1000 đến ${thisYear}.`)],
      ['pages', (v) => (!v || (Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 10000) ? '' : 'Số trang từ 1 đến 10000.')],
      ['isbn', (v) => { const s = v.replace(/[\s-]/g, ''); return !s || /^(\d{9}[\dXx]|\d{13})$/.test(s) ? '' : 'ISBN gồm 10 hoặc 13 chữ số.'; }],
    ],
  };

  function setError(form, name, message) {
    const input = form.elements[name];
    const err = form.querySelector('#err-' + name);
    if (input) {
      input.classList.toggle('invalid', !!message);
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
      if (err) input.setAttribute('aria-describedby', err.id);
    }
    if (err) { err.textContent = message; err.hidden = !message; }
  }

  function validate(form, rules, only) {
    let firstInvalid = null;
    rules.forEach(([name, check]) => {
      if (only && only !== name) return;
      const input = form.elements[name];
      if (!input) return;
      const message = check(input.value || '', form);
      setError(form, name, message);
      if (message && !firstInvalid) firstInvalid = input;
    });
    return firstInvalid;
  }

  document.querySelectorAll('form[data-validate]').forEach((form) => {
    const rules = RULES[form.dataset.validate];
    if (!rules) return;
    form.addEventListener('submit', (e) => {
      const bad = validate(form, rules);
      if (bad) {
        e.preventDefault();
        bad.focus();
        window.MocThu?.toast('Vui lòng kiểm tra lại các ô được đánh dấu.', 'error');
      } else {
        const btn = form.querySelector('button[type=submit]');
        if (btn) setTimeout(() => { btn.disabled = true; }, 0); // chống bấm gửi 2 lần
      }
    });
    // Kiểm tra lại ngay khi người dùng rời khỏi ô
    rules.forEach(([name]) => {
      const input = form.elements[name];
      if (input && input.addEventListener) {
        input.addEventListener('blur', () => { if (input.value) validate(form, rules, name); });
        input.addEventListener('input', () => { if (input.classList.contains('invalid')) validate(form, rules, name); });
      }
    });
  });

  // Thanh độ mạnh mật khẩu (trang đăng ký)
  const strength = document.getElementById('strength');
  const pwd = document.querySelector('form[data-validate=register] #password');
  if (strength && pwd) {
    const bar = strength.querySelector('span');
    pwd.addEventListener('input', () => {
      const v = pwd.value;
      let score = 0;
      if (v.length >= 6) score++;
      if (v.length >= 10) score++;
      if (/[A-Z]/.test(v) && /[a-z]/.test(v)) score++;
      if (/\d/.test(v)) score++;
      if (/[^A-Za-z0-9]/.test(v)) score++;
      const colors = ['#B3402F', '#B3402F', '#C9A24A', '#C9A24A', '#3E7D4A', '#3E7D4A'];
      bar.style.width = (score / 5) * 100 + '%';
      bar.style.background = colors[score];
    });
  }
})();
