// Kết nối MySQL dùng connection pool (mysql2/promise)
const mysql = require('mysql2/promise');

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'mocthu_db',
  charset: 'utf8mb4',
  dateStrings: true, // trả DATE/DATETIME dạng chuỗi, tránh lệch múi giờ
};

const pool = mysql.createPool({ ...dbConfig, waitForConnections: true, connectionLimit: 10 });

module.exports = { pool, dbConfig };
