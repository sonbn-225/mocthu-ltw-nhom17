// Phân hệ người xem: trang chủ, kho sách (tìm kiếm/lọc), chi tiết sách, trang cá nhân công khai
const express = require('express');
const { pool } = require('../config/db');
const Books = require('../models/bookModel');
const { toInt, clean } = require('../utils/helpers');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const [topRated, newest, genres] = await Promise.all([
      Books.listBooks({ sort: 'rating', perPage: 6 }),
      Books.listBooks({ sort: 'newest', perPage: 6 }),
      Books.listGenres(),
    ]);
    const [latestReviews] = await pool.query(
      `SELECT r.id, r.rating, r.title, r.content, r.has_spoiler, r.created_at,
              u.username, u.display_name, u.avatar, b.id AS book_id, b.title AS book_title, b.cover_image
         FROM reviews r JOIN users u ON u.id = r.user_id JOIN books b ON b.id = r.book_id
        WHERE r.status = 'visible' AND b.status = 'approved'
        ORDER BY r.created_at DESC LIMIT 6`);
    const [[stats]] = await pool.query(
      `SELECT (SELECT COUNT(*) FROM books WHERE status = 'approved') AS books,
              (SELECT COUNT(*) FROM reviews WHERE status = 'visible') AS reviews,
              (SELECT COUNT(*) FROM users) AS members`);
    res.render('home', { title: 'Mộc Thư - Góc review sách', topRated: topRated.items, newest: newest.items, genres, latestReviews, stats });
  } catch (err) { next(err); }
});

// Kho sách: GET /sach?q=&genre=&sort=&page=
router.get('/sach', async (req, res, next) => {
  try {
    const filters = {
      q: clean(req.query.q, 100),
      genre: clean(req.query.genre, 100),
      sort: Books.SORTS[req.query.sort] ? req.query.sort : 'newest',
      page: toInt(req.query.page, 1),
    };
    const [{ items, pager }, genres] = await Promise.all([Books.listBooks({ ...filters, perPage: 12 }), Books.listGenres()]);
    const activeGenre = genres.find((g) => g.slug === filters.genre) || null;
    res.render('books', { title: 'Kho sách', items, pager, genres, filters, activeGenre });
  } catch (err) { next(err); }
});

router.get('/sach/:id', async (req, res, next) => {
  try {
    const id = toInt(req.params.id);
    const book = id && await Books.getBook(id);
    const isAdmin = req.user && req.user.role === 'admin';
    const isOwner = req.user && book && book.created_by === req.user.id;
    // Sách chưa duyệt chỉ người đóng góp và quản trị viên được xem
    if (!book || (book.status !== 'approved' && !isAdmin && !isOwner)) {
      return res.status(404).render('error', { title: 'Không tìm thấy sách', code: 404, message: 'Cuốn sách này không tồn tại hoặc chưa được duyệt.' });
    }
    const userId = req.user ? req.user.id : 0;
    const [reviews] = await pool.query(
      `SELECT r.*, u.username, u.display_name, u.avatar,
              (SELECT COUNT(*) FROM review_likes l WHERE l.review_id = r.id) AS likes,
              EXISTS(SELECT 1 FROM review_likes l WHERE l.review_id = r.id AND l.user_id = ?) AS liked,
              (SELECT s.status FROM shelf_items s WHERE s.user_id = r.user_id AND s.book_id = r.book_id) AS reader_status
         FROM reviews r JOIN users u ON u.id = r.user_id
        WHERE r.book_id = ? AND r.status = 'visible'
        ORDER BY (r.user_id = ?) DESC, likes DESC, r.created_at DESC`, [userId, book.id, userId]);
    const breakdown = await Books.ratingBreakdown(book.id);
    let shelf = null;
    let myReview = null;
    if (req.user) {
      const [[s]] = await pool.query('SELECT * FROM shelf_items WHERE user_id = ? AND book_id = ?', [userId, book.id]);
      shelf = s || null;
      const [[r]] = await pool.query('SELECT * FROM reviews WHERE user_id = ? AND book_id = ?', [userId, book.id]);
      myReview = r || null;
    }
    const [related] = await pool.query(
      `SELECT id, title, cover_image FROM books WHERE status = 'approved' AND genre_id = ? AND id <> ? ORDER BY RAND() LIMIT 4`,
      [book.genre_id, book.id]);
    const [[readers]] = await pool.query(
      `SELECT SUM(status = 'read') AS read_count, SUM(status = 'reading') AS reading_count, SUM(status = 'want') AS want_count
         FROM shelf_items WHERE book_id = ?`, [book.id]);
    res.render('book-detail', { title: book.title, book, reviews, breakdown, shelf, myReview, related, readers });
  } catch (err) { next(err); }
});

// Trang công khai của thành viên: /u/:username
router.get('/u/:username', async (req, res, next) => {
  try {
    const [[profile]] = await pool.query(
      'SELECT id, username, display_name, avatar, bio, role, created_at FROM users WHERE username = ?', [req.params.username]);
    if (!profile) return res.status(404).render('error', { title: 'Không tìm thấy', code: 404, message: 'Thành viên này không tồn tại.' });
    const [shelf] = await pool.query(
      `SELECT s.status, s.finished_at, b.id, b.title, b.cover_image
         FROM shelf_items s JOIN books b ON b.id = s.book_id
        WHERE s.user_id = ? AND b.status = 'approved' AND s.status IN ('read', 'reading')
        ORDER BY s.status = 'reading' DESC, s.updated_at DESC`, [profile.id]);
    const [reviews] = await pool.query(
      `SELECT r.*, b.title AS book_title, b.cover_image FROM reviews r JOIN books b ON b.id = r.book_id
        WHERE r.user_id = ? AND r.status = 'visible' AND b.status = 'approved' ORDER BY r.created_at DESC`, [profile.id]);
    const [[counts]] = await pool.query(
      `SELECT SUM(s.status = 'read') AS read_count, SUM(s.status = 'reading') AS reading_count,
              COALESCE(SUM(CASE WHEN s.status = 'read' THEN b.pages END), 0) AS pages_read
         FROM shelf_items s JOIN books b ON b.id = s.book_id WHERE s.user_id = ?`, [profile.id]);
    res.render('profile', { title: profile.display_name, profile, shelf, reviews, counts });
  } catch (err) { next(err); }
});

module.exports = router;
