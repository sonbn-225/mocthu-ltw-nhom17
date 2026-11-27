// Đăng ký, đăng nhập (Session + Cookie "ghi nhớ"), đăng xuất, hồ sơ cá nhân
const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { requireLogin } = require('../middleware/auth');
const { verifyCsrf } = require('../middleware/security');
const { avatarUpload, removeUpload } = require('../middleware/upload');
const { clean } = require('../utils/helpers');

const router = express.Router();
const REMEMBER_MS = 30 * 24 * 60 * 60 * 1000; // 30 ngày

// Chống dò mật khẩu: sai 5 lần liên tiếp (theo IP + tên đăng nhập) thì khóa tạm 10 phút.
// Lưu trong bộ nhớ nên khởi động lại server là mất, đủ dùng cho bài tập.
const MAX_FAILS = 5;
const LOCK_MS = 10 * 60 * 1000;
const loginFails = new Map();
function failKey(req, username) { return req.ip + '|' + username.toLowerCase(); }
function isThrottled(key) {
  const f = loginFails.get(key);
  if (!f) return false;
  if (Date.now() - f.last > LOCK_MS) { loginFails.delete(key); return false; }
  return f.count >= MAX_FAILS;
}
function addFail(key) {
  const f = loginFails.get(key) || { count: 0, last: 0 };
  f.count += 1; f.last = Date.now();
  loginFails.set(key, f);
}

// Chỉ cho chuyển hướng nội bộ (chống open redirect)
function safeNext(next) {
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : null;
}

router.get('/dang-nhap', (req, res) => {
  if (req.user) return res.redirect('/');
  res.render('auth/login', { title: 'Đăng nhập', values: {}, error: null, next: safeNext(req.query.next) || '' });
});

router.post('/dang-nhap', async (req, res, next) => {
  try {
    const username = clean(req.body.username, 120);
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const nextUrl = safeNext(req.body.next);
    const fail = (error) => res.status(400).render('auth/login', { title: 'Đăng nhập', values: { username }, error, next: nextUrl || '' });

    if (!username || !password) return fail('Vui lòng nhập tên đăng nhập và mật khẩu.');
    const key = failKey(req, username);
    if (isThrottled(key)) return fail('Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau 10 phút.');
    const [rows] = await pool.query('SELECT * FROM users WHERE username = ? OR email = ?', [username, username]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      addFail(key);
      return fail('Tên đăng nhập hoặc mật khẩu không đúng.');
    }
    loginFails.delete(key);
    if (user.is_locked) return fail('Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.');

    // Tạo phiên mới để chống session fixation
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = user.id;
      if (req.body.remember) req.session.cookie.maxAge = REMEMBER_MS; // cookie tồn tại 30 ngày
      req.session.flash = { type: 'success', message: `Chào mừng trở lại, ${user.display_name}!` };
      const dest = nextUrl || (user.role === 'admin' ? '/admin' : '/tu-sach');
      req.session.save(() => res.redirect(dest));
    });
  } catch (err) { next(err); }
});

router.get('/dang-ky', (req, res) => {
  if (req.user) return res.redirect('/');
  res.render('auth/register', { title: 'Đăng ký', values: {}, errors: {} });
});

router.post('/dang-ky', async (req, res, next) => {
  try {
    const values = {
      display_name: clean(req.body.display_name, 100),
      username: clean(req.body.username, 50).toLowerCase(),
      email: clean(req.body.email, 120).toLowerCase(),
    };
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const confirm = typeof req.body.confirm_password === 'string' ? req.body.confirm_password : '';
    const errors = {};
    if (values.display_name.length < 2) errors.display_name = 'Tên hiển thị phải có ít nhất 2 ký tự.';
    if (!/^[a-z0-9_.]{4,30}$/.test(values.username)) errors.username = 'Tên đăng nhập 4–30 ký tự: chữ thường, số, dấu _ hoặc .';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) errors.email = 'Email không hợp lệ.';
    if (password.length < 6 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) errors.password = 'Mật khẩu tối thiểu 6 ký tự, có cả chữ và số.';
    if (password !== confirm) errors.confirm_password = 'Mật khẩu nhập lại không khớp.';

    if (!errors.username || !errors.email) {
      const [dup] = await pool.query('SELECT username, email FROM users WHERE username = ? OR email = ?', [values.username, values.email]);
      dup.forEach((u) => {
        if (u.username === values.username) errors.username = 'Tên đăng nhập đã được sử dụng.';
        if (u.email === values.email) errors.email = 'Email đã được đăng ký.';
      });
    }
    if (Object.keys(errors).length) return res.status(400).render('auth/register', { title: 'Đăng ký', values, errors });

    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (username, email, password_hash, display_name) VALUES (?, ?, ?, ?)',
      [values.username, values.email, hash, values.display_name]);
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = result.insertId;
      req.session.flash = { type: 'success', message: 'Tạo tài khoản thành công! Hãy thêm cuốn sách đầu tiên vào tủ của bạn.' };
      req.session.save(() => res.redirect('/sach'));
    });
  } catch (err) { next(err); }
});

router.post('/dang-xuat', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('mocthu.sid');
    res.redirect('/');
  });
});

// ---------- Hồ sơ cá nhân ----------
router.get('/tai-khoan', requireLogin, (req, res) => {
  res.render('account', { title: 'Tài khoản của tôi', values: req.user, errors: {} });
});

router.post('/tai-khoan', requireLogin, avatarUpload, async (req, res, next) => {
  const render = (errors, status = 400) => {
    if (req.file) removeUpload('/uploads/avatars/' + req.file.filename);
    return res.status(status).render('account', { title: 'Tài khoản của tôi', values: { ...req.user, ...req.body }, errors });
  };
  if (req.uploadError) return render({ avatar: req.uploadError });
  verifyCsrf(req, res, async () => {
    try {
      const display_name = clean(req.body.display_name, 100);
      const bio = clean(req.body.bio, 500) || null;
      const email = clean(req.body.email, 120).toLowerCase();
      const errors = {};
      if (display_name.length < 2) errors.display_name = 'Tên hiển thị phải có ít nhất 2 ký tự.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Email không hợp lệ.';
      else {
        const [dup] = await pool.query('SELECT id FROM users WHERE email = ? AND id <> ?', [email, req.user.id]);
        if (dup.length) errors.email = 'Email đã được tài khoản khác sử dụng.';
      }
      if (Object.keys(errors).length) return render(errors);
      const fields = { display_name, bio, email };
      if (req.file) fields.avatar = '/uploads/avatars/' + req.file.filename;
      await pool.query('UPDATE users SET ? WHERE id = ?', [fields, req.user.id]);
      if (req.file) removeUpload(req.user.avatar);
      req.flash('success', 'Đã cập nhật hồ sơ.');
      res.redirect('/tai-khoan');
    } catch (err) { next(err); }
  });
});

router.post('/tai-khoan/mat-khau', requireLogin, async (req, res, next) => {
  try {
    const { current_password: current = '', new_password: pwd = '', confirm_password: confirm = '' } = req.body;
    const [[row]] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
    let error = null;
    if (!(await bcrypt.compare(String(current), row.password_hash))) error = 'Mật khẩu hiện tại không đúng.';
    else if (String(pwd).length < 6 || !/[A-Za-z]/.test(pwd) || !/\d/.test(pwd)) error = 'Mật khẩu mới tối thiểu 6 ký tự, có cả chữ và số.';
    else if (pwd !== confirm) error = 'Mật khẩu nhập lại không khớp.';
    if (error) {
      req.flash('error', error);
    } else {
      await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(pwd, 10), req.user.id]);
      req.flash('success', 'Đã đổi mật khẩu.');
    }
    res.redirect('/tai-khoan#doi-mat-khau');
  } catch (err) { next(err); }
});

module.exports = router;
