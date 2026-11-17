// Tạo lại CSDL mocthu_db từ database/mocthu.sql (xóa dữ liệu cũ!)
// Chạy: npm run db:init   (thêm --if-missing để chỉ tạo khi chưa có CSDL)
require('dotenv').config({ quiet: true });
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

(async () => {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'database', 'mocthu.sql'), 'utf8');
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
    charset: 'utf8mb4',
  });
  if (process.argv.includes('--if-missing')) {
    const [rows] = await conn.query('SHOW DATABASES LIKE ?', [process.env.DB_NAME || 'mocthu_db']);
    if (rows.length) {
      console.log('CSDL đã có sẵn, bỏ qua bước nạp dữ liệu mẫu.');
      await conn.end();
      return;
    }
  }
  await conn.query(sql);
  await conn.end();
  console.log('Đã tạo CSDL mocthu_db và nạp dữ liệu mẫu.');
})().catch((err) => {
  console.error('Lỗi khởi tạo CSDL:', err.message);
  process.exit(1);
});
