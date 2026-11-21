// Phân hệ thành viên: Tủ sách cá nhân và Đóng góp sách mới vào kho chung
const express = require('express');
const { pool } = require('../config/db');
const Books = require('../models/bookModel');
const { requireLogin } = require('../middleware/auth');
const { verifyCsrf } = require('../middleware/security');
const { coverUpload, removeUpload } = require('../middleware/upload');
const { SHELF_STATUS } = require('../utils/helpers');

const router = express.Router();

router.get('/tu-sach', requireLogin, async (req, res, next) => {
  try {
    const tab = SHELF_STATUS[req.query.tab] ? req.query.tab : 'all';
    const params = [req.user.id];
    let filter = '';
    if (tab !== 'all') { filter = 'AND s.status = ?'; params.push(tab); }
    const [items] = await pool.query(
      `SELECT s.*, b.title, b.cover_image, b.pages, b.status AS book_status,
              (SELECT GROUP_CONCAT(a.name SEPARATOR ', ') FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id) AS authors,
              (SELECT rating FROM reviews r WHERE r.user_id = s.user_id AND r.book_id = s.book_id) AS my_rating
         FROM shelf_items s JOIN books b ON b.id = s.book_id
        WHERE s.user_id = ? ${filter}
        ORDER BY FIELD(s.status, 'reading', 'want', 'read', 'dropped'), s.updated_at DESC`, params);
    const [countRows] = await pool.query('SELECT status, COUNT(*) AS n FROM shelf_items WHERE user_id = ? GROUP BY status', [req.user.id]);
    const counts = { all: 0, want: 0, reading: 0, read: 0, dropped: 0 };
    countRows.forEach((r) => { counts[r.status] = r.n; counts.all += r.n; });
    const [[yearStats]] = await pool.query(
      `SELECT COUNT(*) AS books_this_year, COALESCE(SUM(b.pages), 0) AS pages_this_year
         FROM shelf_items s JOIN books b ON b.id = s.book_id
        WHERE s.user_id = ? AND s.status = 'read' AND YEAR(s.finished_at) = YEAR(CURDATE())`, [req.user.id]);
    res.render('shelf', { title: 'Tủ sách của tôi', items, counts, tab, yearStats });
  } catch (err) { next(err); }
});

async function renderContribute(res, { values = {}, errors = {}, status = 200 } = {}) {
  const [genres, publishers, authors] = await Promise.all([Books.listGenres(), Books.listPublishers(), Books.listAuthorNames()]);
  const mine = await Books.listBooks({ status: null, createdBy: res.locals.currentUser.id, perPage: 50 });
  res.status(status).render('contribute', { title: 'Đóng góp sách', values, errors, genres, publishers, authors, mine: mine.items });
}

router.get('/dong-gop', requireLogin, async (req, res, next) => {
  try { await renderContribute(res); } catch (err) { next(err); }
});

// Thành viên đóng góp sách -> trạng thái "Chờ duyệt"; quản trị viên đóng góp -> duyệt luôn
router.post('/dong-gop', requireLogin, coverUpload, (req, res, next) => {
  const fail = async (errors) => {
    if (req.file) removeUpload('/uploads/covers/' + req.file.filename);
    await renderContribute(res, { values: req.body, errors, status: 400 });
  };
  if (req.uploadError) return fail({ cover: req.uploadError }).catch(next);
  verifyCsrf(req, res, async () => {
    try {
      const { data, errors } = Books.validateBookInput(req.body);
      if (Object.keys(errors).length) return await fail(errors);
      const status = req.user.role === 'admin' ? 'approved' : 'pending';
      const cover = req.file ? '/uploads/covers/' + req.file.filename : null;
      let bookId;
      try {
        bookId = await Books.saveBook(data, { status, createdBy: req.user.id, coverImage: cover });
      } catch (e) {
        if (e.field) return await fail({ [e.field]: e.message });
        throw e;
      }
      if (req.body.add_to_shelf) {
        await pool.query('INSERT IGNORE INTO shelf_items (user_id, book_id, status) VALUES (?, ?, ?)', [req.user.id, bookId, 'want']);
      }
      req.flash('success', status === 'approved'
        ? 'Đã thêm sách vào kho chung.'
        : 'Cảm ơn bạn! Sách đã được gửi và đang chờ quản trị viên duyệt.');
      res.redirect('/sach/' + bookId);
    } catch (err) { next(err); }
  });
});

module.exports = router;
