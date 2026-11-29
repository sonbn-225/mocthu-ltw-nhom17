# Mộc Thư - Website review sách & tủ sách cá nhân

Bài tập nhóm môn **Lập trình Web** - Nhóm 17 (lớp D24TXCN05-K), GVHD: ThS. Phạm Quang Hiếu.

| Thành viên | Mã SV | Vai trò |
|---|---|---|
| Bùi Ngọc Sơn | K24DTCN226 | Trưởng nhóm - CSDL, Back-end |
| Ngô Thế Quang | K24DTCN221 | Front-end (EJS/CSS), Responsive |
| Nguyễn Văn Thắng | K24DTCN230 | JavaScript (Fetch, DOM), form quản trị, validation |
| Nguyễn Đức Bình | K24DTCN173 | Upload ảnh, Đăng nhập/Session, kiểm thử, video |

**Công nghệ:** Node.js + Express 4, EJS, MySQL/MariaDB (XAMPP/Laragon), HTML5/CSS3/JavaScript thuần.

## Chạy dự án

### Cách 1: XAMPP / Laragon

1. Cài **Node.js 18+** và **XAMPP** (hoặc Laragon). Mở XAMPP → **Start MySQL**.
2. Tạo CSDL - chọn một trong hai cách:
   - phpMyAdmin → *Import* → chọn `database/mocthu.sql`
   - hoặc chạy `npm run db:init` (sau bước 3)
3. Trong thư mục này (hoặc nhấp đúp file `CHAY_WEB.bat` trên Windows: tự bật MySQL của XAMPP, cài thư viện, nạp CSDL lần đầu và mở trình duyệt):
   ```bash
   npm install
   npm start
   ```
4. Mở http://localhost:3000

Cấu hình kết nối nằm trong `.env` (mẫu: `.env.example`). Mặc định MySQL `root`, mật khẩu trống, `127.0.0.1:3306` - đúng với XAMPP.
Nếu MySQL của bạn có mật khẩu, sửa `DB_PASSWORD` trong `.env`.

### Cách 2: chạy bằng Docker

Cần cài Docker Desktop. Nhấp đúp `CHAY_DOCKER.bat`, hoặc trong thư mục này chạy:

```bash
docker compose up -d --build
```

Lệnh trên tạo 2 container: `mocthu-db` (MySQL 8, tự nạp `database/mocthu.sql` ở lần chạy đầu) và `mocthu-web` (Node.js). Mở http://localhost:3000.
MySQL trong Docker mở ra ngoài ở cổng `3307` (user `root`, mật khẩu `mocthu123`) để không trùng với MySQL của XAMPP.

- Dừng: `docker compose down`
- Xóa sạch dữ liệu để nạp lại từ đầu: nhấp đúp `NAP_LAI_DU_LIEU_DOCKER.bat` (hoặc `docker compose down -v` rồi `docker compose up -d`)

> Lưu ý: nếu chạy lại `npm run db:init` khi server đang chạy thì hãy khởi động lại server (bảng `sessions` được tạo khi server khởi động).

## Tài khoản dùng thử

| Vai trò | Tên đăng nhập | Mật khẩu |
|---|---|---|
| Quản trị viên | `admin` | `admin123` |
| Quản trị viên | `sonbn` | `123456` |
| Thành viên | `quangnt`, `thangnv`, `binhnd` | `123456` |

## Chức năng

- **Khách:** trang chủ, kho sách dạng lưới (tìm theo tên/tác giả/ISBN, lọc thể loại, sắp xếp, phân trang), gợi ý tìm kiếm tức thì, chi tiết sách, trang cá nhân công khai.
- **Thành viên:** đăng ký/đăng nhập (Session + cookie "ghi nhớ 30 ngày"), tủ sách (Muốn đọc / Đang đọc / Đã đọc / Bỏ dở, số trang, ghi chú riêng), viết/sửa/xóa review, bình chọn "Hữu ích", đóng góp sách mới kèm ảnh bìa (chờ duyệt), sửa hồ sơ + ảnh đại diện, đổi mật khẩu.
- **Quản trị:** dashboard thống kê, CRUD sách + upload ảnh bìa, duyệt/từ chối sách đóng góp, CRUD thể loại, ẩn/hiện/xóa review, phân quyền và khóa tài khoản.

## Cấu trúc

```
app.js            Khởi động Express, session, middleware, router
config/db.js      Kết nối MySQL (pool)
database/         Script SQL tạo CSDL + dữ liệu mẫu
middleware/       auth (phân quyền), security (CSRF, flash), upload (multer)
models/           Truy vấn sách dùng chung
routes/           auth, site, shelf, api (JSON), admin
views/            Giao diện EJS (partials, auth, admin)
public/           CSS, JS, font, ảnh, uploads
tests/            Kiểm thử tự động (npm test)
```

## Kiểm thử

Với server đang chạy trên CSDL mẫu: `npm test` (10 kịch bản). Test có ghi dữ liệu nên chạy lại `npm run db:init` rồi khởi động lại server sau khi test.

## Làm việc nhóm với Git

Xem `HUONG_DAN_GIT.md`.
