// Đăng ký, đăng nhập (Session), đăng xuất
const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { clean } = require('../utils/helpers');

const router = express.Router();

router.get('/dang-nhap', (req, res) => {
  if (req.user) return res.redirect('/');
  res.render('auth/login', { title: 'Đăng nhập', values: {}, error: null, next: '' });
});

router.post('/dang-nhap', async (req, res, next) => {
  try {
    const username = clean(req.body.username, 120);
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const fail = (error) => res.status(400).render('auth/login', { title: 'Đăng nhập', values: { username }, error, next: '' });
    if (!username || !password) return fail('Vui lòng nhập tên đăng nhập và mật khẩu.');
    const [rows] = await pool.query('SELECT * FROM users WHERE username = ? OR email = ?', [username, username]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return fail('Tên đăng nhập hoặc mật khẩu không đúng.');
    }
    req.session.userId = user.id;
    req.session.save(() => res.redirect(user.role === 'admin' ? '/admin' : '/tu-sach'));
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
    if (password.length < 6) errors.password = 'Mật khẩu tối thiểu 6 ký tự.';
    if (password !== confirm) errors.confirm_password = 'Mật khẩu nhập lại không khớp.';
    if (Object.keys(errors).length) return res.status(400).render('auth/register', { title: 'Đăng ký', values, errors });
    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (username, email, password_hash, display_name) VALUES (?, ?, ?, ?)',
      [values.username, values.email, hash, values.display_name]);
    req.session.userId = result.insertId;
    req.session.save(() => res.redirect('/sach'));
  } catch (err) { next(err); }
});

router.post('/dang-xuat', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

module.exports = router;
