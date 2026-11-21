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

// Kiểm tra dữ liệu form sách phía server (luôn kiểm tra lại dù client đã validate)
function validateBookInput(body) {
  const data = {
    title: clean(body.title, 200),
    original_title: clean(body.original_title, 200) || null,
    authors: clean(body.authors, 400),
    genre_id: toInt(body.genre_id),
    publisher: clean(body.publisher, 120),
    publish_year: body.publish_year ? toInt(body.publish_year) : null,
    pages: body.pages ? toInt(body.pages) : null,
    isbn: clean(body.isbn, 17).replace(/[\s-]/g, '') || null,
    language: clean(body.language, 40) || 'Tiếng Việt',
    description: clean(body.description, 5000) || null,
  };
  const errors = {};
  const thisYear = new Date().getFullYear();
  if (data.title.length < 2) errors.title = 'Tên sách phải có ít nhất 2 ký tự.';
  const authorList = data.authors.split(',').map((s) => s.trim()).filter(Boolean);
  if (!authorList.length) errors.authors = 'Nhập ít nhất một tác giả (nhiều tác giả cách nhau bằng dấu phẩy).';
  if (!data.genre_id) errors.genre_id = 'Hãy chọn thể loại.';
  if (data.publish_year !== null && (data.publish_year < 1000 || data.publish_year > thisYear)) errors.publish_year = `Năm phát hành từ 1000 đến ${thisYear}.`;
  if (data.pages !== null && (data.pages < 1 || data.pages > 10000)) errors.pages = 'Số trang từ 1 đến 10000.';
  if (data.isbn && !/^(\d{9}[\dXx]|\d{13})$/.test(data.isbn)) errors.isbn = 'ISBN gồm 10 hoặc 13 chữ số.';
  data.authorList = [...new Set(authorList.map((a) => a.slice(0, 120)))];
  return { data, errors };
}

// Tìm tác giả/NXB theo tên, chưa có thì tạo mới (Authority control đơn giản)
async function resolveAuthorIds(conn, names) {
  const ids = [];
  for (const name of names) {
    const [found] = await conn.query('SELECT id FROM authors WHERE name = ?', [name]);
    if (found.length) ids.push(found[0].id);
    else {
      const [res] = await conn.query('INSERT INTO authors (name) VALUES (?)', [name]);
      ids.push(res.insertId);
    }
  }
  return ids;
}

async function resolvePublisherId(conn, name) {
  if (!name) return null;
  const [found] = await conn.query('SELECT id FROM publishers WHERE name = ?', [name]);
  if (found.length) return found[0].id;
  const [res] = await conn.query('INSERT INTO publishers (name) VALUES (?)', [name]);
  return res.insertId;
}

// Thêm mới (id = null) hoặc cập nhật sách trong 1 transaction
async function saveBook(data, { id = null, status, createdBy = null, coverImage } = {}) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const publisherId = await resolvePublisherId(conn, data.publisher);
    const fields = {
      title: data.title, original_title: data.original_title, isbn: data.isbn, genre_id: data.genre_id,
      publisher_id: publisherId, publish_year: data.publish_year, pages: data.pages,
      language: data.language, description: data.description,
    };
    if (status) fields.status = status;
    if (coverImage !== undefined) fields.cover_image = coverImage;
    let bookId = id;
    if (id) {
      await conn.query('UPDATE books SET ? WHERE id = ?', [fields, id]);
      await conn.query('DELETE FROM book_authors WHERE book_id = ?', [id]);
    } else {
      fields.created_by = createdBy;
      const [res] = await conn.query('INSERT INTO books SET ?', [fields]);
      bookId = res.insertId;
    }
    const authorIds = await resolveAuthorIds(conn, data.authorList);
    for (const aid of authorIds) {
      await conn.query('INSERT INTO book_authors (book_id, author_id) VALUES (?, ?)', [bookId, aid]);
    }
    await conn.commit();
    return bookId;
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY' && /isbn/i.test(err.message)) {
      const e = new Error('ISBN này đã có trong kho sách.');
      e.field = 'isbn';
      throw e;
    }
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { listBooks, getBook, ratingBreakdown, listGenres, listPublishers, listAuthorNames, validateBookInput, saveBook, SORTS };
