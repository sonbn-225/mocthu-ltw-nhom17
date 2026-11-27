/* Trang chi tiết sách: tủ sách, viết review, bình chọn - tất cả bằng Fetch API (không tải lại trang) */
(function () {
  'use strict';
  const { api, toast } = window.MocThu;

  // ----- Hộp "Trong tủ sách của bạn" -----
  const box = document.getElementById('shelf-box');
  if (box && box.querySelector('.segmented')) {
    const bookId = box.dataset.bookId;
    const pages = Number(box.dataset.pages) || 0;
    const progressBox = document.getElementById('progress-box');
    const pageInput = document.getElementById('current-page');
    const bar = document.getElementById('progress-bar');
    const removeBtn = document.getElementById('remove-shelf');
    const buttons = box.querySelectorAll('.seg-btn');

    const setActive = (status) => {
      buttons.forEach((b) => {
        const on = b.dataset.status === status;
        b.classList.toggle('active', on);
        b.setAttribute('aria-checked', String(on));
      });
      progressBox.hidden = status !== 'reading';
      removeBtn.hidden = !status;
    };
    const setProgress = (page) => {
      pageInput.value = page;
      if (pages) bar.style.width = Math.min(100, Math.round((page / pages) * 100)) + '%';
    };

    buttons.forEach((btn) => btn.addEventListener('click', async () => {
      try {
        const data = await api('/api/shelf/' + bookId, { method: 'PUT', body: { status: btn.dataset.status } });
        setActive(data.item.status);
        setProgress(data.item.current_page);
        toast(data.message);
      } catch (e) { toast(e.message, 'error'); }
    }));

    document.getElementById('save-page').addEventListener('click', async () => {
      const page = Number(pageInput.value);
      if (!Number.isInteger(page) || page < 0 || (pages && page > pages)) {
        toast(pages ? `Nhập số trang từ 0 đến ${pages}.` : 'Số trang không hợp lệ.', 'error');
        pageInput.classList.add('invalid');
        return;
      }
      pageInput.classList.remove('invalid');
      try {
        const status = pages && page === pages ? 'read' : 'reading';
        const data = await api('/api/shelf/' + bookId, { method: 'PUT', body: { status, current_page: page } });
        setActive(data.item.status);
        setProgress(data.item.current_page);
        toast(status === 'read' ? 'Chúc mừng, bạn đã đọc xong cuốn này!' : `Đã lưu: trang ${page}.`);
      } catch (e) { toast(e.message, 'error'); }
    });

    removeBtn.addEventListener('click', async () => {
      if (!confirm('Bỏ cuốn này khỏi tủ sách? Ghi chú riêng cũng sẽ bị xóa.')) return;
      try {
        const data = await api('/api/shelf/' + bookId, { method: 'DELETE' });
        setActive(null);
        setProgress(0);
        toast(data.message);
      } catch (e) { toast(e.message, 'error'); }
    });
  }

  // ----- Form review -----
  const form = document.getElementById('review-form');
  if (form) {
    const content = form.querySelector('#review-content');
    const counter = document.getElementById('char-count');
    const errRating = document.getElementById('err-rating');
    const errContent = document.getElementById('err-content');
    const updateCount = () => { counter.textContent = `${content.value.length} / 5000`; };
    content.addEventListener('input', updateCount);
    updateCount();

    const showErr = (el, msg) => { el.textContent = msg; el.hidden = !msg; };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const rating = form.querySelector('input[name=rating]:checked');
      const text = content.value.trim();
      let valid = true;
      showErr(errRating, rating ? '' : 'Hãy chọn số sao.');
      if (!rating) valid = false;
      if (text.length < 20) { showErr(errContent, `Cần thêm ${20 - text.length} ký tự nữa (tối thiểu 20).`); content.classList.add('invalid'); valid = false; }
      else { showErr(errContent, ''); content.classList.remove('invalid'); }
      if (!valid) return;
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true;
      try {
        const data = await api('/api/books/' + form.dataset.bookId + '/review', {
          method: 'POST',
          body: { rating: Number(rating.value), title: form.elements.title.value.trim(), content: text, has_spoiler: form.elements.has_spoiler.checked },
        });
        toast(data.message);
        setTimeout(() => { window.location.hash = 'reviews'; window.location.reload(); }, 600);
      } catch (err) {
        toast(err.message, 'error');
        btn.disabled = false;
      }
    });

    document.getElementById('delete-review')?.addEventListener('click', async (e) => {
      if (!confirm('Xóa review của bạn? Thao tác này không thể hoàn tác.')) return;
      try {
        await api('/api/reviews/' + e.currentTarget.dataset.reviewId, { method: 'DELETE' });
        toast('Đã xóa review.');
        setTimeout(() => window.location.reload(), 600);
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  // ----- Nút "Hữu ích" -----
  document.querySelectorAll('.like-btn').forEach((btn) => btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      const data = await api('/api/reviews/' + btn.dataset.reviewId + '/like', { method: 'POST' });
      btn.classList.toggle('liked', data.liked);
      btn.setAttribute('aria-pressed', String(data.liked));
      btn.querySelector('.like-count').textContent = data.likes;
    } catch (e) { toast(e.message, 'error'); }
    btn.disabled = false;
  }));

  // ----- Mở review có spoiler -----
  document.querySelectorAll('.spoiler-reveal').forEach((btn) => btn.addEventListener('click', () => {
    btn.parentElement.classList.remove('is-spoiler');
    btn.remove();
  }));
})();
