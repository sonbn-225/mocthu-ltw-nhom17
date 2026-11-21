// Phân hệ quản trị: Dashboard thống kê, CRUD sách (upload bìa), thể loại, kiểm duyệt review, người dùng
const express = require('express');
const { pool } = require('../config/db');
const Books = require('../models/bookModel');
const { requireAdmin } = require('../middleware/auth');
const { verifyCsrf } = require('../middleware/security');
const { coverUpload, removeUpload } = require('../middleware/upload');
const { toInt, clean, paginate, slugify, likePattern, BOOK_STATUS } = require('../utils/helpers');

const router = express.Router();
router.use(requireAdmin);
router.use((req, res, next) => { res.locals.layout = 'admin'; next(); });

// ---------- Dashboard ----------
router.get('/', async (req, res, next) => {
  try {
    const [[stats]] = await pool.query(
      `SELECT (SELECT COUNT(*) FROM books WHERE status = 'approved') AS books,
              (SELECT COUNT(*) FROM books WHERE status = 'pending') AS pending,
              (SELECT COUNT(*) FROM reviews) AS reviews,
              (SELECT COUNT(*) FROM reviews WHERE status = 'hidden') AS hidden_reviews,
              (SELECT COUNT(*) FROM users) AS users,
              (SELECT COUNT(*) FROM users WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)) AS new_users,
              (SELECT ROUND(AVG(rating), 2) FROM reviews WHERE status = 'visible') AS avg_rating`);
    const [byGenre] = await pool.query(
      `SELECT g.name, COUNT(b.id) AS n FROM genres g
         LEFT JOIN books b ON b.genre_id = g.id AND b.status = 'approved'
        GROUP BY g.id, g.name ORDER BY n DESC, g.name`);
    const [byMonth] = await pool.query(
      `SELECT DATE_FORMAT(created_at, '%m/%Y') AS label, DATE_FORMAT(created_at, '%Y-%m') AS ym, COUNT(*) AS n
         FROM reviews WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
        GROUP BY ym, label ORDER BY ym`);
    const [pendingBooks] = await pool.query(
      `SELECT b.id, b.title, b.cover_image, b.created_at, u.display_name AS contributor
         FROM books b LEFT JOIN users u ON u.id = b.created_by WHERE b.status = 'pending' ORDER BY b.created_at LIMIT 5`);
    const [topBooks] = await pool.query(
      `SELECT b.id, b.title, ROUND(AVG(r.rating), 1) AS avg_rating, COUNT(r.id) AS n
         FROM books b JOIN reviews r ON r.book_id = b.id AND r.status = 'visible'
        WHERE b.status = 'approved' GROUP BY b.id, b.title ORDER BY n DESC, avg_rating DESC LIMIT 5`);
    res.render('admin/dashboard', { title: 'Tổng quan', stats, byGenre, byMonth, pendingBooks, topBooks });
  } catch (err) { next(err); }
});

// ---------- Quản lý sách ----------
router.get('/sach', async (req, res, next) => {
  try {
    const filters = {
      q: clean(req.query.q, 100),
      status: BOOK_STATUS[req.query.status] ? req.query.status : '',
      genre: clean(req.query.genre, 100),
      page: toInt(req.query.page, 1),
    };
    const [{ items, pager }, genres] = await Promise.all([
      Books.listBooks({ ...filters, status: filters.status || null, sort: 'newest', perPage: 10 }),
      Books.listGenres(),
    ]);
    const [[counts]] = await pool.query(
      `SELECT COUNT(*) AS all_count, SUM(status = 'pending') AS pending, SUM(status = 'approved') AS approved, SUM(status = 'rejected') AS rejected FROM books`);
    res.render('admin/books', { title: 'Quản lý sách', items, pager, filters, genres, counts });
  } catch (err) { next(err); }
});

async function renderBookForm(res, { book = null, values = {}, errors = {}, status = 200 } = {}) {
  const [genres, publishers, authors] = await Promise.all([Books.listGenres(), Books.listPublishers(), Books.listAuthorNames()]);
  res.status(status).render('admin/book-form', {
    title: book ? 'Sửa sách' : 'Thêm sách mới', book, values, errors, genres, publishers, authors,
  });
}

function bookToValues(book) {
  return {
    title: book.title, original_title: book.original_title, authors: book.authors, genre_id: book.genre_id,
    publisher: book.publisher_name, publish_year: book.publish_year, pages: book.pages, isbn: book.isbn,
    language: book.language, description: book.description, status: book.status,
  };
}

router.get('/sach/them', async (req, res, next) => {
  try { await renderBookForm(res, { values: { status: 'approved', language: 'Tiếng Việt' } }); } catch (err) { next(err); }
});

router.get('/sach/:id/sua', async (req, res, next) => {
  try {
    const book = await Books.getBook(toInt(req.params.id));
    if (!book) { req.flash('error', 'Không tìm thấy sách.'); return res.redirect('/admin/sach'); }
    await renderBookForm(res, { book, values: bookToValues(book) });
  } catch (err) { next(err); }
});

// Xử lý chung cho Thêm (id = null) và Sửa
function handleBookSave(getId) {
  return (req, res, next) => {
    const id = getId(req);
    const fail = async (errors) => {
      if (req.file) removeUpload('/uploads/covers/' + req.file.filename);
      const book = id ? await Books.getBook(id) : null;
      await renderBookForm(res, { book, values: req.body, errors, status: 400 });
    };
    if (req.uploadError) return fail({ cover: req.uploadError }).catch(next);
    verifyCsrf(req, res, async () => {
      try {
        const old = id ? await Books.getBook(id) : null;
        if (id && !old) { req.flash('error', 'Không tìm thấy sách.'); return res.redirect('/admin/sach'); }
        const { data, errors } = Books.validateBookInput(req.body);
        const status = BOOK_STATUS[req.body.status] ? req.body.status : 'approved';
        if (Object.keys(errors).length) return await fail(errors);
        let coverImage;
        if (req.file) coverImage = '/uploads/covers/' + req.file.filename;
        else if (req.body.remove_cover) coverImage = null;
        let bookId;
        try {
          bookId = await Books.saveBook(data, { id, status, createdBy: req.user.id, coverImage });
        } catch (e) {
          if (e.field) return await fail({ [e.field]: e.message });
          throw e;
        }
        if (old && coverImage !== undefined) removeUpload(old.cover_image);
        req.flash('success', id ? `Đã cập nhật "${data.title}".` : `Đã thêm "${data.title}".`);
        res.redirect(req.body.after === 'view' ? '/sach/' + bookId : '/admin/sach');
      } catch (err) { next(err); }
    });
  };
}

router.post('/sach/them', coverUpload, handleBookSave(() => null));
router.post('/sach/:id/sua', coverUpload, handleBookSave((req) => toInt(req.params.id)));

// ---------- Thể loại ----------
router.get('/the-loai', async (req, res, next) => {
  try {
    const genres = await Books.listGenres();
    const editing = genres.find((g) => g.id === toInt(req.query.sua)) || null;
    res.render('admin/genres', { title: 'Thể loại', genres, editing, error: null, values: editing || {} });
  } catch (err) { next(err); }
});

router.post('/the-loai', async (req, res, next) => {
  try {
    const id = toInt(req.body.id);
    const name = clean(req.body.name, 80);
    const description = clean(req.body.description, 255) || null;
    const slug = slugify(name);
    if (name.length < 2) {
      const genres = await Books.listGenres();
      return res.status(400).render('admin/genres', { title: 'Thể loại', genres, editing: id ? { id } : null, error: 'Tên thể loại tối thiểu 2 ký tự.', values: req.body });
    }
    try {
      if (id) await pool.query('UPDATE genres SET name = ?, slug = ?, description = ? WHERE id = ?', [name, slug, description, id]);
      else await pool.query('INSERT INTO genres (name, slug, description) VALUES (?, ?, ?)', [name, slug, description]);
    } catch (e) {
      if (e.code !== 'ER_DUP_ENTRY') throw e;
      const genres = await Books.listGenres();
      return res.status(400).render('admin/genres', { title: 'Thể loại', genres, editing: id ? { id } : null, error: 'Thể loại này đã tồn tại.', values: req.body });
    }
    req.flash('success', id ? 'Đã cập nhật thể loại.' : 'Đã thêm thể loại.');
    res.redirect('/admin/the-loai');
  } catch (err) { next(err); }
});

router.post('/the-loai/:id/xoa', async (req, res, next) => {
  try {
    await pool.query('DELETE FROM genres WHERE id = ?', [toInt(req.params.id)]); // sách thuộc thể loại -> genre_id = NULL
    req.flash('success', 'Đã xóa thể loại.');
    res.redirect('/admin/the-loai');
  } catch (err) { next(err); }
});

// ---------- Kiểm duyệt review ----------
router.get('/review', async (req, res, next) => {
  try {
    const status = ['visible', 'hidden'].includes(req.query.status) ? req.query.status : '';
    const q = clean(req.query.q, 100);
    const where = [];
    const params = [];
    if (status) { where.push('r.status = ?'); params.push(status); }
    if (q) { where.push('(r.content LIKE ? OR r.title LIKE ? OR b.title LIKE ? OR u.username LIKE ?)'); params.push(...Array(4).fill(likePattern(q))); }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const from = 'FROM reviews r JOIN users u ON u.id = r.user_id JOIN books b ON b.id = r.book_id';
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total ${from} ${whereSql}`, params);
    const pager = paginate(total, req.query.page, 10);
    const [items] = await pool.query(
      `SELECT r.*, u.username, u.display_name, b.title AS book_title ${from} ${whereSql}
        ORDER BY r.created_at DESC LIMIT ? OFFSET ?`, [...params, pager.perPage, pager.offset]);
    res.render('admin/reviews', { title: 'Kiểm duyệt review', items, pager, filters: { status, q } });
  } catch (err) { next(err); }
});

// ---------- Người dùng ----------
router.get('/nguoi-dung', async (req, res, next) => {
  try {
    const q = clean(req.query.q, 100);
    const params = [];
    let whereSql = '';
    if (q) { whereSql = 'WHERE u.username LIKE ? OR u.display_name LIKE ? OR u.email LIKE ?'; params.push(...Array(3).fill(likePattern(q))); }
    const [users] = await pool.query(
      `SELECT u.id, u.username, u.display_name, u.email, u.avatar, u.role, u.is_locked, u.created_at,
              (SELECT COUNT(*) FROM shelf_items s WHERE s.user_id = u.id) AS shelf_count,
              (SELECT COUNT(*) FROM reviews r WHERE r.user_id = u.id) AS review_count
         FROM users u ${whereSql} ORDER BY u.created_at DESC`, params);
    res.render('admin/users', { title: 'Người dùng', users, q });
  } catch (err) { next(err); }
});

module.exports = router;
