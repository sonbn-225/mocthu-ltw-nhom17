/* Trang quản trị: duyệt/xóa sách, ẩn/xóa review, phân quyền/khóa tài khoản - dùng Fetch API */
(function () {
  'use strict';
  const { api, toast } = window.MocThu;
  const dialog = document.getElementById('confirm-dialog');

  // Hộp thoại xác nhận (dùng <dialog>; trình duyệt cũ thì dùng confirm())
  function confirmAction(message, { title = 'Xác nhận xóa', okText = 'Xóa' } = {}) {
    if (!dialog || typeof dialog.showModal !== 'function') return Promise.resolve(window.confirm(message));
    dialog.querySelector('#confirm-title').textContent = title;
    dialog.querySelector('#confirm-message').textContent = message;
    dialog.querySelector('#confirm-ok').textContent = okText;
    dialog.returnValue = '';
    dialog.showModal();
    return new Promise((resolve) => {
      dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), { once: true });
    });
  }

  function removeRow(el) {
    const row = el.closest('[data-row]');
    if (!row) return;
    row.classList.add('row-removing');
    setTimeout(() => row.remove(), 300);
  }

  // Form xóa thường (thể loại) cần xác nhận
  document.querySelectorAll('form[data-confirm]').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      if (form.dataset.confirmed) return;
      e.preventDefault();
      if (await confirmAction(form.dataset.confirm)) {
        form.dataset.confirmed = '1';
        form.submit();
      }
    });
  });

  // Duyệt / từ chối nhanh trên dashboard
  document.querySelectorAll('[data-book-status]').forEach((btn) => btn.addEventListener('click', async () => {
    try {
      const data = await api(`/api/admin/books/${btn.dataset.id}/status`, { method: 'PATCH', body: { status: btn.dataset.bookStatus } });
      toast(data.message);
      removeRow(btn);
    } catch (e) { toast(e.message, 'error'); }
  }));

  // Đổi trạng thái trong bảng sách
  document.querySelectorAll('[data-book-select]').forEach((sel) => {
    let previous = sel.value;
    sel.addEventListener('change', async () => {
      try {
        const data = await api(`/api/admin/books/${sel.dataset.bookSelect}/status`, { method: 'PATCH', body: { status: sel.value } });
        sel.className = 'input input-xs status-pill status-' + data.status;
        previous = sel.value;
        toast(data.message);
      } catch (e) { sel.value = previous; toast(e.message, 'error'); }
    });
  });

  // Xóa sách
  document.querySelectorAll('[data-delete-book]').forEach((btn) => btn.addEventListener('click', async () => {
    const ok = await confirmAction(`Xóa vĩnh viễn “${btn.dataset.title}”? Mọi review và dữ liệu tủ sách liên quan cũng bị xóa.`);
    if (!ok) return;
    try {
      const data = await api('/api/admin/books/' + btn.dataset.deleteBook, { method: 'DELETE' });
      toast(data.message);
      removeRow(btn);
    } catch (e) { toast(e.message, 'error'); }
  }));

  // Ẩn / hiện review
  document.querySelectorAll('[data-toggle-review]').forEach((btn) => btn.addEventListener('click', async () => {
    const next = btn.dataset.status === 'hidden' ? 'visible' : 'hidden';
    try {
      const data = await api('/api/admin/reviews/' + btn.dataset.toggleReview, { method: 'PATCH', body: { status: next } });
      btn.dataset.status = next;
      const row = btn.closest('tr');
      row.classList.toggle('row-muted', next === 'hidden');
      const badge = row.querySelector('[data-status-badge]');
      badge.textContent = next === 'hidden' ? 'Đã ẩn' : 'Đang hiện';
      badge.className = 'badge ' + (next === 'hidden' ? 'badge-rejected' : 'badge-approved');
      btn.querySelector('span').textContent = next === 'hidden' ? 'Hiện' : 'Ẩn';
      btn.querySelector('use').setAttribute('href', '/images/icons.svg#i-' + (next === 'hidden' ? 'eye' : 'eye-off'));
      toast(data.message);
    } catch (e) { toast(e.message, 'error'); }
  }));

  // Xóa review
  document.querySelectorAll('[data-delete-review]').forEach((btn) => btn.addEventListener('click', async () => {
    if (!(await confirmAction('Xóa vĩnh viễn review này?'))) return;
    try {
      const data = await api('/api/reviews/' + btn.dataset.deleteReview, { method: 'DELETE' });
      toast(data.message);
      removeRow(btn);
    } catch (e) { toast(e.message, 'error'); }
  }));

  // Đổi quyền người dùng
  document.querySelectorAll('[data-user-role]').forEach((sel) => {
    let previous = sel.value;
    sel.addEventListener('change', async () => {
      try {
        const data = await api('/api/admin/users/' + sel.dataset.userRole, { method: 'PATCH', body: { role: sel.value } });
        previous = sel.value;
        toast(data.message);
      } catch (e) { sel.value = previous; toast(e.message, 'error'); }
    });
  });

  // Khóa / mở khóa tài khoản
  document.querySelectorAll('[data-user-lock]').forEach((chk) => chk.addEventListener('change', async () => {
    const locked = !chk.checked;
    try {
      await api('/api/admin/users/' + chk.dataset.userLock, { method: 'PATCH', body: { is_locked: locked } });
      chk.parentElement.querySelector('.switch-text').textContent = locked ? 'Đã khóa' : 'Hoạt động';
      toast(locked ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.');
    } catch (e) { chk.checked = !chk.checked; toast(e.message, 'error'); }
  }));
})();
