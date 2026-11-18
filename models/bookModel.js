// Truy vấn & ghi dữ liệu sách (dùng chung cho trang người dùng và trang quản trị)
const { pool } = require('../config/db');
const { clean, toInt, paginate, likePattern } = require('../utils/helpers');

const BASE_SELECT = `
  SELECT b.*, g.name AS genre_name, g.slug AS genre_slug, p.name AS publisher_name,
         (SELECT GROUP_CONCAT(a.name ORDER BY a.name SEPARATOR ', ')
            FROM book_authors ba JOIN authors a ON a.id = ba.author_id
           WHERE ba.book_id = b.id) AS authors,
         COALESCE(r.avg_rating, 0) AS avg_rating,
         COALESCE(r.review_count, 0) AS review_count
    FROM books b
    LEFT JOIN genres g ON g.id = b.genre_id
    LEFT JOIN publishers p ON p.id = b.publisher_id
    LEFT JOIN (SELECT book_id, AVG(rating) AS avg_rating, COUNT(*) AS review_count
                 FROM reviews WHERE status = 'visible' GROUP BY book_id) r ON r.book_id = b.id`;

const SORTS = {
  newest: 'b.created_at DESC, b.id DESC',
  // Điểm "có trọng số": sách ít review bị kéo về mức trung bình 3.5 để không xếp trên sách nhiều review
  rating: '(COALESCE(r.avg_rating, 0) * COALESCE(r.review_count, 0) + 3.5 * 2) / (COALESCE(r.review_count, 0) + 2) DESC, b.title',
  popular: 'review_count DESC, avg_rating DESC, b.title',
  title: 'b.title ASC',
  year: 'b.publish_year DESC, b.title',
};

// Danh sách sách có tìm kiếm / lọc / sắp xếp / phân trang
async function listBooks({ q = '', genre = '', status = 'approved', sort = 'newest', page = 1, perPage = 12, createdBy = null } = {}) {
  const where = [];
  const params = [];
  if (status) { where.push('b.status = ?'); params.push(status); }
  if (createdBy) { where.push('b.created_by = ?'); params.push(createdBy); }
  if (genre) { where.push('g.slug = ?'); params.push(genre); }
  const keyword = clean(q, 100);
  if (keyword) {
    const like = likePattern(keyword);
    where.push(`(b.title LIKE ? OR b.original_title LIKE ? OR b.isbn LIKE ?
                 OR EXISTS (SELECT 1 FROM book_authors ba2 JOIN authors a2 ON a2.id = ba2.author_id
                             WHERE ba2.book_id = b.id AND a2.name LIKE ?))`);
    params.push(like, like, like, like);
  }
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM books b LEFT JOIN genres g ON g.id = b.genre_id ${whereSql}`, params);
  const pager = paginate(total, page, perPage);
  const orderBy = SORTS[sort] || SORTS.newest;
  const [items] = await pool.query(
    `${BASE_SELECT} ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`, [...params, pager.perPage, pager.offset]);
  return { items, pager };
}

async function getBook(id) {
  const [rows] = await pool.query(`${BASE_SELECT} WHERE b.id = ?`, [id]);
  return rows[0] || null;
}

// Phân bố số sao (5 -> 1) của một cuốn sách
async function ratingBreakdown(bookId) {
  const [rows] = await pool.query(
    `SELECT rating, COUNT(*) AS n FROM reviews WHERE book_id = ? AND status = 'visible' GROUP BY rating`, [bookId]);
  const map = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  rows.forEach((r) => { map[r.rating] = r.n; });
  return map;
}

async function listGenres() {
  const [rows] = await pool.query(
    `SELECT g.*, (SELECT COUNT(*) FROM books b WHERE b.genre_id = g.id AND b.status = 'approved') AS book_count
       FROM genres g ORDER BY g.name`);
  return rows;
}

async function listPublishers() {
  const [rows] = await pool.query('SELECT name FROM publishers ORDER BY name');
  return rows.map((r) => r.name);
}

async function listAuthorNames() {
  const [rows] = await pool.query('SELECT name FROM authors ORDER BY name');
  return rows.map((r) => r.name);
}


module.exports = { listBooks, getBook, ratingBreakdown, listGenres, listPublishers, listAuthorNames, SORTS };
