// =============================================================
//  MỘC THƯ - Website review sách & tủ sách cá nhân
//  Nhóm 17 - Lập trình Web - Node.js (Express) + MySQL
// =============================================================
require('dotenv').config({ quiet: true });
const path = require('path');
const express = require('express');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);

const { pool, dbConfig } = require('./config/db');
const { loadUser } = require('./middleware/auth');
const { csrfToken, csrfGuard, flash } = require('./middleware/security');
const helpers = require('./utils/helpers');

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.disable('x-powered-by');

// Tệp tĩnh: CSS, JS, ảnh, font, ảnh upload
// Một vài header bảo mật cơ bản
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'same-origin',
  });
  next();
});

app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));
app.use(express.urlencoded({ extended: false, limit: '200kb' }));
app.use(express.json({ limit: '200kb' }));

// Session lưu trong bảng `sessions` của MySQL (tự tạo); cookie httpOnly
const sessionStore = new MySQLStore({ ...dbConfig, createDatabaseTable: true, clearExpired: true });
app.use(session({
  name: 'mocthu.sid',
  secret: process.env.SESSION_SECRET || 'mocthu-dev-secret',
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  // Chỉ bật cookie secure khi chạy sau HTTPS (đặt COOKIE_SECURE=true)
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.COOKIE_SECURE === 'true' },
}));

// Biến dùng chung cho mọi view
app.use((req, res, next) => {
  res.locals.h = helpers;
  res.locals.currentPath = req.path;
  res.locals.query = req.query;
  next();
});

app.use(csrfToken);
app.use(flash);
app.use(loadUser);
app.use(csrfGuard);


app.use('/', require('./routes/auth'));
app.use('/', require('./routes/site'));
app.use('/', require('./routes/shelf'));
app.use('/api', require('./routes/api'));
app.use('/admin', require('./routes/admin'));

// 404
app.use((req, res) => {
  if (req.originalUrl.startsWith('/api/')) return res.status(404).json({ ok: false, message: 'Không tìm thấy.' });
  res.status(404).render('error', { title: 'Không tìm thấy trang', code: 404, message: 'Trang bạn tìm có thể đã bị xóa hoặc chưa từng tồn tại.' });
});

// Xử lý lỗi chung
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  if (req.originalUrl.startsWith('/api/')) return res.status(500).json({ ok: false, message: 'Lỗi máy chủ, vui lòng thử lại.' });
  res.status(500).render('error', { title: 'Lỗi máy chủ', code: 500, message: 'Đã có lỗi xảy ra. Vui lòng thử lại sau.' });
});

if (require.main === module) {
  pool.query('SELECT 1')
    .then(() => app.listen(PORT, () => console.log(`Mộc Thư đang chạy tại http://localhost:${PORT}`)))
    .catch((err) => {
      console.error('Không kết nối được MySQL. Kiểm tra XAMPP/Laragon đã bật MySQL và file .env.\n', err.message);
      process.exit(1);
    });
}

module.exports = app;
