// REST API trả JSON - được gọi bằng Fetch API từ public/js/*.js
const express = require('express');
const { pool } = require('../config/db');
const { requireLogin, requireAdmin } = require('../middleware/auth');
const { removeUpload } = require('../middleware/upload');
const { toInt, clean, likePattern, SHELF_STATUS, BOOK_STATUS } = require('../utils/helpers');

const router = express.Router();

const ok = (res, data = {}) => res.json({ ok: true, ...data });
const bad = (res, message, status = 400) => res.status(status).json({ ok: false, message });

// Kiểm tra người dùng có được thao tác với sách này không (sách đã duyệt, hoặc do chính họ đóng góp)
async function findVisibleBook(bookId, user) {
  const [[book]] = await pool.query('SELECT id, pages, status, created_by FROM books WHERE id = ?', [bookId]);
  if (!book) return null;
  if (book.status === 'approved' || user.role === 'admin' || book.created_by === user.id) return book;
  return null;
}

// ---------- Gợi ý tìm kiếm (ô tìm kiếm trên header) ----------
router.get('/search', async (req, res, next) => {
  try {
    const q = clean(req.query.q, 100);
    if (q.length < 2) return ok(res, { items: [] });
    const like = likePattern(q);
    const [items] = await pool.query(
      `SELECT b.id, b.title, b.cover_image, b.publish_year,
              (SELECT GROUP_CONCAT(a.name SEPARATOR ', ') FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id) AS authors
         FROM books b
        WHERE b.status = 'approved' AND (b.title LIKE ? OR b.original_title LIKE ? OR EXISTS (
              SELECT 1 FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id AND a.name LIKE ?))
        ORDER BY (b.title LIKE ?) DESC, b.title LIMIT 6`, [like, like, like, like.slice(1)]);
    ok(res, { items });
  } catch (err) { next(err); }
});

// ---------- Tủ sách ----------
// Thêm / đổi trạng thái sách trong tủ: PUT /api/shelf/:bookId  { status, current_page?, private_note? }
router.put('/shelf/:bookId', requireLogin, async (req, res, next) => {
  try {
    const book = await findVisibleBook(toInt(req.params.bookId), req.user);
    if (!book) return bad(res, 'Không tìm thấy sách.', 404);
    const [[existing]] = await pool.query('SELECT * FROM shelf_items WHERE user_id = ? AND book_id = ?', [req.user.id, book.id]);

    const status = req.body.status !== undefined ? req.body.status : (existing ? existing.status : 'want');
    if (!SHELF_STATUS[status]) return bad(res, 'Trạng thái không hợp lệ.');
    let page = req.body.current_page !== undefined ? toInt(req.body.current_page) : (existing ? existing.current_page : 0);
    if (page === null || page < 0) return bad(res, 'Số trang không hợp lệ.');
    if (book.pages && page > book.pages) return bad(res, `Sách chỉ có ${book.pages} trang.`);
    const note = req.body.private_note !== undefined ? (clean(req.body.private_note, 2000) || null) : (existing ? existing.private_note : null);

    // Tự điền ngày bắt đầu / ngày đọc xong theo trạng thái
    const today = new Date().toISOString().slice(0, 10);
    let startedAt = existing ? existing.started_at : null;
    let finishedAt = existing ? existing.finished_at : null;
    if ((status === 'reading' || status === 'read') && !startedAt) startedAt = today;
    if (status === 'read') {
      finishedAt = finishedAt || today;
      if (book.pages) page = book.pages;
    } else finishedAt = null;
    if (status === 'want') { page = 0; startedAt = null; }
    if (status === 'reading' && book.pages && page >= book.pages) return bad(res, 'Đã tới trang cuối - hãy chọn "Đã đọc".');

    await pool.query(
      `INSERT INTO shelf_items (user_id, book_id, status, current_page, private_note, started_at, finished_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE status = VALUES(status), current_page = VALUES(current_page), private_note = VALUES(private_note),
                               started_at = VALUES(started_at), finished_at = VALUES(finished_at)`,
      [req.user.id, book.id, status, page, note, startedAt, finishedAt]);
    ok(res, {
      message: existing ? `Đã cập nhật: ${SHELF_STATUS[status]}.` : `Đã thêm vào tủ sách (${SHELF_STATUS[status]}).`,
      item: { status, status_label: SHELF_STATUS[status], current_page: page, pages: book.pages, started_at: startedAt, finished_at: finishedAt },
    });
  } catch (err) { next(err); }
});

router.delete('/shelf/:bookId', requireLogin, async (req, res, next) => {
  try {
    const [result] = await pool.query('DELETE FROM shelf_items WHERE user_id = ? AND book_id = ?', [req.user.id, toInt(req.params.bookId)]);
    if (!result.affectedRows) return bad(res, 'Sách không có trong tủ.', 404);
    ok(res, { message: 'Đã bỏ sách khỏi tủ.' });
  } catch (err) { next(err); }
});

// ---------- Review ----------
// Viết mới hoặc sửa review của chính mình: POST /api/books/:id/review
router.post('/books/:id/review', requireLogin, async (req, res, next) => {
  try {
    const book = await findVisibleBook(toInt(req.params.id), req.user);
    if (!book || book.status !== 'approved') return bad(res, 'Chỉ review được sách đã duyệt.', 404);
    const rating = toInt(req.body.rating);
    const title = clean(req.body.title, 150) || null;
    const content = clean(req.body.content, 5000);
    const hasSpoiler = req.body.has_spoiler ? 1 : 0;
    if (!rating || rating < 1 || rating > 5) return bad(res, 'Hãy chọn từ 1 đến 5 sao.');
    if (content.length < 20) return bad(res, 'Nội dung review cần ít nhất 20 ký tự.');
    await pool.query(
      `INSERT INTO reviews (book_id, user_id, rating, title, content, has_spoiler) VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE rating = VALUES(rating), title = VALUES(title), content = VALUES(content), has_spoiler = VALUES(has_spoiler)`,
      [book.id, req.user.id, rating, title, content, hasSpoiler]);
    // Viết review => đánh dấu "Đã đọc" nếu chưa có trong tủ
    await pool.query(
      `INSERT IGNORE INTO shelf_items (user_id, book_id, status, current_page, started_at, finished_at)
       VALUES (?, ?, 'read', ?, CURDATE(), CURDATE())`, [req.user.id, book.id, book.pages || 0]);
    ok(res, { message: 'Đã lưu review của bạn.' });
  } catch (err) { next(err); }
});

router.delete('/reviews/:id', requireLogin, async (req, res, next) => {
  try {
    const [[review]] = await pool.query('SELECT id, user_id FROM reviews WHERE id = ?', [toInt(req.params.id)]);
    if (!review) return bad(res, 'Không tìm thấy review.', 404);
    if (review.user_id !== req.user.id && req.user.role !== 'admin') return bad(res, 'Bạn không thể xóa review của người khác.', 403);
    await pool.query('DELETE FROM reviews WHERE id = ?', [review.id]);
    ok(res, { message: 'Đã xóa review.' });
  } catch (err) { next(err); }
});

// Bấm "Hữu ích" (bấm lần nữa để bỏ)
router.post('/reviews/:id/like', requireLogin, async (req, res, next) => {
  try {
    const [[review]] = await pool.query("SELECT id, user_id FROM reviews WHERE id = ? AND status = 'visible'", [toInt(req.params.id)]);
    if (!review) return bad(res, 'Không tìm thấy review.', 404);
    if (review.user_id === req.user.id) return bad(res, 'Không thể tự bình chọn review của mình.');
    const [del] = await pool.query('DELETE FROM review_likes WHERE review_id = ? AND user_id = ?', [review.id, req.user.id]);
    if (!del.affectedRows) await pool.query('INSERT INTO review_likes (review_id, user_id) VALUES (?, ?)', [review.id, req.user.id]);
    const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM review_likes WHERE review_id = ?', [review.id]);
    ok(res, { liked: !del.affectedRows, likes: n });
  } catch (err) { next(err); }
});

// ---------- API quản trị ----------
router.patch('/admin/books/:id/status', requireAdmin, async (req, res, next) => {
  try {
    const status = req.body.status;
    if (!BOOK_STATUS[status]) return bad(res, 'Trạng thái không hợp lệ.');
    const [result] = await pool.query('UPDATE books SET status = ? WHERE id = ?', [status, toInt(req.params.id)]);
    if (!result.affectedRows) return bad(res, 'Không tìm thấy sách.', 404);
    ok(res, { message: `Đã chuyển sang "${BOOK_STATUS[status]}".`, status, status_label: BOOK_STATUS[status] });
  } catch (err) { next(err); }
});

router.delete('/admin/books/:id', requireAdmin, async (req, res, next) => {
  try {
    const [[book]] = await pool.query('SELECT id, title, cover_image FROM books WHERE id = ?', [toInt(req.params.id)]);
    if (!book) return bad(res, 'Không tìm thấy sách.', 404);
    await pool.query('DELETE FROM books WHERE id = ?', [book.id]); // review, tủ sách, tác giả liên kết xóa theo CASCADE
    removeUpload(book.cover_image);
    ok(res, { message: `Đã xóa "${book.title}".` });
  } catch (err) { next(err); }
});

router.patch('/admin/reviews/:id', requireAdmin, async (req, res, next) => {
  try {
    const status = req.body.status;
    if (!['visible', 'hidden'].includes(status)) return bad(res, 'Trạng thái không hợp lệ.');
    const [result] = await pool.query('UPDATE reviews SET status = ? WHERE id = ?', [status, toInt(req.params.id)]);
    if (!result.affectedRows) return bad(res, 'Không tìm thấy review.', 404);
    ok(res, { message: status === 'hidden' ? 'Đã ẩn review.' : 'Đã hiện lại review.', status });
  } catch (err) { next(err); }
});

router.patch('/admin/users/:id', requireAdmin, async (req, res, next) => {
  try {
    const id = toInt(req.params.id);
    if (id === req.user.id) return bad(res, 'Không thể tự khóa hoặc đổi quyền của chính mình.');
    const fields = {};
    if (req.body.role !== undefined) {
      if (!['user', 'admin'].includes(req.body.role)) return bad(res, 'Quyền không hợp lệ.');
      fields.role = req.body.role;
    }
    if (req.body.is_locked !== undefined) fields.is_locked = req.body.is_locked ? 1 : 0;
    if (!Object.keys(fields).length) return bad(res, 'Không có gì để cập nhật.');
    const [result] = await pool.query('UPDATE users SET ? WHERE id = ?', [fields, id]);
    if (!result.affectedRows) return bad(res, 'Không tìm thấy người dùng.', 404);
    ok(res, { message: 'Đã cập nhật tài khoản.', ...fields });
  } catch (err) { next(err); }
});

module.exports = router;
