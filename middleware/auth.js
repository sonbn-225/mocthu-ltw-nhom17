// Xác thực bằng Session: nạp người dùng hiện tại và chặn truy cập trái phép
const { pool } = require('../config/db');

async function loadUser(req, res, next) {
  res.locals.currentUser = null;
  if (!req.session.userId) return next();
  try {
    const [rows] = await pool.query(
      'SELECT id, username, email, display_name, avatar, bio, role FROM users WHERE id = ?',
      [req.session.userId]
    );
    if (rows[0]) {
      req.user = rows[0];
      res.locals.currentUser = rows[0];
    }
    next();
  } catch (err) { next(err); }
}

function requireLogin(req, res, next) {
  if (req.user) return next();
  res.redirect('/dang-nhap');
}

function requireAdmin(req, res, next) {
  if (req.user && req.user.role === 'admin') return next();
  res.status(403).render('error', { title: 'Không có quyền', code: 403, message: 'Trang này chỉ dành cho quản trị viên.' });
}

module.exports = { loadUser, requireLogin, requireAdmin };
