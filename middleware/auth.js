// Xác thực bằng Session: nạp người dùng hiện tại và chặn truy cập trái phép
const { pool } = require('../config/db');

// Nạp thông tin user từ session vào req.user / res.locals.currentUser
async function loadUser(req, res, next) {
  res.locals.currentUser = null;
  if (!req.session.userId) return next();
  try {
    const [rows] = await pool.query(
      'SELECT id, username, email, display_name, avatar, bio, role, is_locked FROM users WHERE id = ?',
      [req.session.userId]
    );
    const user = rows[0];
    if (!user || user.is_locked) {
      // Tài khoản bị xóa hoặc bị khóa trong lúc đang đăng nhập -> hủy phiên
      delete req.session.userId;
      return next();
    }
    req.user = user;
    res.locals.currentUser = user;
    next();
  } catch (err) {
    next(err);
  }
}

function wantsJson(req) {
  return req.originalUrl.startsWith('/api/') || req.get('accept')?.includes('application/json');
}

function requireLogin(req, res, next) {
  if (req.user) return next();
  if (wantsJson(req)) return res.status(401).json({ ok: false, message: 'Bạn cần đăng nhập.' });
  req.session.flash = { type: 'info', message: 'Vui lòng đăng nhập để tiếp tục.' };
  res.redirect('/dang-nhap?next=' + encodeURIComponent(req.originalUrl));
}

function requireAdmin(req, res, next) {
  if (req.user && req.user.role === 'admin') return next();
  if (!req.user) return requireLogin(req, res, next);
  if (wantsJson(req)) return res.status(403).json({ ok: false, message: 'Chỉ quản trị viên được thực hiện.' });
  res.status(403).render('error', { title: 'Không có quyền', code: 403, message: 'Trang này chỉ dành cho quản trị viên.' });
}

module.exports = { loadUser, requireLogin, requireAdmin };
