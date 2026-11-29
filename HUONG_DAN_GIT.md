# Hướng dẫn dùng Git cho nhóm 17

Repo do trưởng nhóm (sonbn-225) tạo và đẩy lên GitHub. Mỗi bạn clone về, làm phần việc của mình trên nhánh riêng, commit bằng tài khoản của mình rồi tạo Pull Request để trưởng nhóm gộp vào `main`.

## 1. Trưởng nhóm đẩy repo lên GitHub (làm 1 lần)

1. Tạo repo trống trên GitHub, ví dụ `mocthu-ltw-nhom17` (không tích tạo README).
2. Trong thư mục `MocThu_SourceCode`:
   ```bash
   git remote add origin https://github.com/sonbn-225/mocthu-ltw-nhom17.git
   git push -u origin main
   ```
3. Vào Settings → Collaborators, mời `ngoquang67`, `thangnguyen-max`, `minhpolice`.

## 2. Mỗi thành viên (làm 1 lần)

```bash
git clone https://github.com/sonbn-225/mocthu-ltw-nhom17.git
cd mocthu-ltw-nhom17
git config user.name "tên-github-của-bạn"
git config user.email "email-đăng-ký-github-của-bạn"
npm install
```

Chạy thử bằng `CHAY_DOCKER.bat` hoặc XAMPP như trong README.

## 3. Mỗi lần làm việc

```bash
git checkout main
git pull                       # lấy code mới nhất
git checkout -b ten-nhanh      # ví dụ: quang/sua-giao-dien-mobile
# ... sửa code, chạy npm test ...
git add <các file đã sửa>
git commit -m "Sửa lỗi tràn chữ ở card sách trên điện thoại"
git push -u origin ten-nhanh
```

Sau đó vào GitHub bấm **Compare & pull request**, nhờ một bạn khác xem lại rồi mới gộp vào `main`.

## 4. Gợi ý phần việc theo phân công

| Thành viên | GitHub | Phần phụ trách | File chính |
|---|---|---|---|
| Bùi Ngọc Sơn | sonbn-225 | CSDL, Back-end, gộp code, báo cáo | `database/`, `routes/`, `models/`, `app.js` |
| Ngô Thế Quang | ngoquang67 | Giao diện, Responsive | `views/`, `public/css/` |
| Nguyễn Văn Thắng | thangnguyen-max | JavaScript, form quản trị, validation | `public/js/`, `views/admin/` |
| Nguyễn Đức Bình | minhpolice | Upload ảnh, đăng nhập/Session, kiểm thử | `middleware/`, `routes/auth.js`, `tests/` |

Một số việc còn có thể làm thêm (xem mục Hạn chế trong báo cáo): phân trang danh sách review, chế độ nền tối, quên mật khẩu, nén ảnh khi upload, thêm test.

## 5. Quy ước commit

- Viết tiếng Việt, ngắn gọn, bắt đầu bằng động từ: “Thêm…”, “Sửa…”, “Xóa…”, “Đổi…”.
- Mỗi commit chỉ làm một việc; chạy `npm test` trước khi commit.
- Không commit `node_modules/`, `.env`, ảnh người dùng upload (đã có trong `.gitignore`).
