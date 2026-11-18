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
const helpers = require('./utils/helpers');

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: false, limit: '200kb' }));
app.use(express.json({ limit: '200kb' }));

const sessionStore = new MySQLStore({ ...dbConfig, createDatabaseTable: true, clearExpired: true });
app.use(session({
  name: 'mocthu.sid',
  secret: process.env.SESSION_SECRET || 'mocthu-dev-secret',
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' },
}));

app.use((req, res, next) => {
  res.locals.h = helpers;
  res.locals.currentPath = req.path;
  res.locals.query = req.query;
  next();
});

if (require.main === module) {
  pool.query('SELECT 1')
    .then(() => app.listen(PORT, () => console.log(`Mộc Thư đang chạy tại http://localhost:${PORT}`)))
    .catch((err) => {
      console.error('Không kết nối được MySQL:', err.message);
      process.exit(1);
    });
}

module.exports = app;
