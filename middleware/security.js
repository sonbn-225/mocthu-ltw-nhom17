// Chống CSRF đơn giản: mỗi phiên có 1 token, mọi request ghi (POST/PUT/PATCH/DELETE)
// phải gửi kèm token qua trường ẩn `_csrf` (form) hoặc header `X-CSRF-Token` (Fetch API).
const crypto = require('crypto');

function csrfToken(req, res, next) {
  if (!req.session.csrfToken) req.session.csrfToken = crypto.randomBytes(24).toString('hex');
  res.locals.csrfToken = req.session.csrfToken;
  next();
}

function tokensMatch(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

function verifyCsrf(req, res, next) {
  const sent = (req.body && req.body._csrf) || req.get('x-csrf-token');
  if (tokensMatch(sent, req.session.csrfToken)) return next();
  if (req.originalUrl.startsWith('/api/')) {
    return res.status(403).json({ ok: false, message: 'Phiên làm việc hết hạn, hãy tải lại trang.' });
  }
  res.status(403).render('error', { title: 'Yêu cầu không hợp lệ', code: 403, message: 'Phiên làm việc đã hết hạn. Vui lòng tải lại trang và thử lại.' });
}

// Áp dụng cho mọi request ghi, trừ form multipart (được kiểm tra sau khi multer đọc xong body)
function csrfGuard(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.is('multipart/form-data')) return next();
  return verifyCsrf(req, res, next);
}

// Thông báo flash 1 lần (lưu trong session, hiển thị ở request kế tiếp)
function flash(req, res, next) {
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  req.flash = (type, message) => { req.session.flash = { type, message }; };
  next();
}

module.exports = { csrfToken, csrfGuard, verifyCsrf, flash };
