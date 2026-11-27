/* Trang Tủ sách: đổi trạng thái, cập nhật trang đang đọc, ghi chú, bỏ sách (Fetch API) */
(function () {
  'use strict';
  const { api, toast, debounce } = window.MocThu;

  document.querySelectorAll('.shelf-item').forEach((row) => {
    const bookId = row.dataset.bookId;
    const pages = Number(row.dataset.pages) || 0;
    const select = row.querySelector('.status-select');
    const progress = row.querySelector('.shelf-progress');
    const pageInput = row.querySelector('.page-input');
    const bar = row.querySelector('.progress span');

    const applyItem = (item) => {
      select.value = item.status;
      select.className = 'input status-select status-' + item.status;
      progress.hidden = item.status !== 'reading';
      pageInput.value = item.current_page;
      if (pages) bar.style.width = Math.min(100, Math.round((item.current_page / pages) * 100)) + '%';
    };

    select.addEventListener('change', async () => {
      try {
        const data = await api('/api/shelf/' + bookId, { method: 'PUT', body: { status: select.value } });
        applyItem(data.item);
        toast(data.message);
      } catch (e) { toast(e.message, 'error'); }
    });

    const savePage = debounce(async () => {
      const page = Number(pageInput.value);
      if (!Number.isInteger(page) || page < 0 || (pages && page > pages)) {
        pageInput.classList.add('invalid');
        toast(pages ? `Nhập số trang từ 0 đến ${pages}.` : 'Số trang không hợp lệ.', 'error');
        return;
      }
      pageInput.classList.remove('invalid');
      try {
        const status = pages && page === pages ? 'read' : 'reading';
        const data = await api('/api/shelf/' + bookId, { method: 'PUT', body: { status, current_page: page } });
        applyItem(data.item);
        toast(status === 'read' ? 'Đã đọc xong - chuyển sang “Đã đọc”.' : `Đã lưu: trang ${page}.`);
      } catch (e) { toast(e.message, 'error'); }
    }, 600);
    pageInput.addEventListener('input', savePage);

    row.querySelector('.save-note').addEventListener('click', async () => {
      const note = row.querySelector('.note-input').value;
      try {
        await api('/api/shelf/' + bookId, { method: 'PUT', body: { private_note: note } });
        row.querySelector('.note summary').textContent = 'Ghi chú riêng' + (note.trim() ? '' : ' (chưa có)');
        toast('Đã lưu ghi chú.');
      } catch (e) { toast(e.message, 'error'); }
    });

    row.querySelector('.remove-item').addEventListener('click', async () => {
      const title = row.querySelector('h3').textContent.trim();
      if (!confirm(`Bỏ “${title}” khỏi tủ sách?`)) return;
      try {
        const data = await api('/api/shelf/' + bookId, { method: 'DELETE' });
        row.classList.add('removing');
        setTimeout(() => row.remove(), 300);
        toast(data.message);
      } catch (e) { toast(e.message, 'error'); }
    });
  });
})();
