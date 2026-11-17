-- =============================================================
--  MỘC THƯ - Website review & tủ sách cá nhân (Nhóm 17 - LTW)
--  CSDL: MySQL 8 / MariaDB 10.4+ (XAMPP, Laragon)
--  Cách nạp: phpMyAdmin > Import file này, hoặc `npm run db:init`
-- =============================================================

DROP DATABASE IF EXISTS mocthu_db;
CREATE DATABASE mocthu_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE mocthu_db;

-- 1. Người dùng (thành viên + quản trị viên)
CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(50)  NOT NULL UNIQUE,
  email         VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  display_name  VARCHAR(100) NOT NULL,
  avatar        VARCHAR(255) NULL,
  bio           VARCHAR(500) NULL,
  role          ENUM('user','admin') NOT NULL DEFAULT 'user',
  is_locked     TINYINT(1) NOT NULL DEFAULT 0,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Thể loại
CREATE TABLE genres (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(80)  NOT NULL UNIQUE,
  slug        VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(255) NULL
) ENGINE=InnoDB;

-- 3. Tác giả
CREATE TABLE authors (
  id   INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  bio  TEXT NULL
) ENGINE=InnoDB;

-- 4. Nhà xuất bản / đơn vị phát hành
CREATE TABLE publishers (
  id   INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- 5. Sách (kho sách chung)
CREATE TABLE books (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  title          VARCHAR(200) NOT NULL,
  original_title VARCHAR(200) NULL,
  isbn           VARCHAR(17)  NULL UNIQUE,
  genre_id       INT NULL,
  publisher_id   INT NULL,
  publish_year   SMALLINT NULL,
  pages          INT NULL,
  language       VARCHAR(40) NOT NULL DEFAULT 'Tiếng Việt',
  cover_image    VARCHAR(255) NULL,
  description    TEXT NULL,
  status         ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  created_by     INT NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_books_genre     FOREIGN KEY (genre_id)     REFERENCES genres(id)     ON DELETE SET NULL,
  CONSTRAINT fk_books_publisher FOREIGN KEY (publisher_id) REFERENCES publishers(id) ON DELETE SET NULL,
  CONSTRAINT fk_books_creator   FOREIGN KEY (created_by)   REFERENCES users(id)      ON DELETE SET NULL,
  CONSTRAINT chk_books_pages CHECK (pages IS NULL OR pages > 0),
  INDEX idx_books_status (status),
  INDEX idx_books_title (title)
) ENGINE=InnoDB;

-- 6. Sách - Tác giả (N-N)
CREATE TABLE book_authors (
  book_id   INT NOT NULL,
  author_id INT NOT NULL,
  PRIMARY KEY (book_id, author_id),
  CONSTRAINT fk_ba_book   FOREIGN KEY (book_id)   REFERENCES books(id)   ON DELETE CASCADE,
  CONSTRAINT fk_ba_author FOREIGN KEY (author_id) REFERENCES authors(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 7. Tủ sách cá nhân (mỗi thành viên x mỗi cuốn sách = 1 dòng)
CREATE TABLE shelf_items (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  user_id      INT NOT NULL,
  book_id      INT NOT NULL,
  status       ENUM('want','reading','read','dropped') NOT NULL DEFAULT 'want',
  current_page INT NOT NULL DEFAULT 0,
  private_note TEXT NULL,
  started_at   DATE NULL,
  finished_at  DATE NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_shelf_user_book (user_id, book_id),
  CONSTRAINT fk_shelf_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_shelf_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
  CONSTRAINT chk_shelf_page CHECK (current_page >= 0)
) ENGINE=InnoDB;

-- 8. Bài review (mỗi người 1 review / 1 cuốn)
CREATE TABLE reviews (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  book_id     INT NOT NULL,
  user_id     INT NOT NULL,
  rating      TINYINT NOT NULL,
  title       VARCHAR(150) NULL,
  content     TEXT NOT NULL,
  has_spoiler TINYINT(1) NOT NULL DEFAULT 0,
  status      ENUM('visible','hidden') NOT NULL DEFAULT 'visible',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_review_user_book (book_id, user_id),
  CONSTRAINT fk_review_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
  CONSTRAINT fk_review_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT chk_review_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB;

-- 9. Lượt "hữu ích" cho review
CREATE TABLE review_likes (
  review_id  INT NOT NULL,
  user_id    INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (review_id, user_id),
  CONSTRAINT fk_like_review FOREIGN KEY (review_id) REFERENCES reviews(id) ON DELETE CASCADE,
  CONSTRAINT fk_like_user   FOREIGN KEY (user_id)   REFERENCES users(id)   ON DELETE CASCADE
) ENGINE=InnoDB;

-- =============================================================
--  DỮ LIỆU MẪU
--  Mật khẩu: admin / admin123 ; các thành viên còn lại / 123456
-- =============================================================
INSERT INTO users (id, username, email, password_hash, display_name, bio, role, created_at) VALUES
(1, 'admin',   'admin@mocthu.local',   '$2b$10$gy0AQn73YX8.FmbLSXs41OVdflRpqpifjqvxq1UBjXMB3SWRPGlZy', 'Quản trị Mộc Thư', 'Tài khoản quản trị hệ thống.', 'admin', '2026-10-01 08:00:00'),
(2, 'sonbn',   'sonbn@mocthu.local',   '$2b$10$MxTwwfbUov95jp0.gOGZ.eNHg8AlS9nbY169ATMVIL01rcasiZExS', 'Bùi Ngọc Sơn',   'Mê truyện Nguyễn Nhật Ánh và tiểu thuyết Nhật.', 'admin', '2026-10-02 09:00:00'),
(3, 'quangnt', 'quangnt@mocthu.local', '$2b$10$MxTwwfbUov95jp0.gOGZ.eNHg8AlS9nbY169ATMVIL01rcasiZExS', 'Ngô Thế Quang',  'Đọc trinh thám vào cuối tuần.', 'user', '2026-10-03 10:00:00'),
(4, 'thangnv', 'thangnv@mocthu.local', '$2b$10$MxTwwfbUov95jp0.gOGZ.eNHg8AlS9nbY169ATMVIL01rcasiZExS', 'Nguyễn Văn Thắng','Thích sách khoa học phổ thông.', 'user', '2026-10-04 11:00:00'),
(5, 'binhnd',  'binhnd@mocthu.local',  '$2b$10$MxTwwfbUov95jp0.gOGZ.eNHg8AlS9nbY169ATMVIL01rcasiZExS', 'Nguyễn Đức Bình', 'Sưu tầm sách thiếu nhi.', 'user', '2026-10-05 12:00:00');

INSERT INTO genres (id, name, slug, description) VALUES
(1, 'Tiểu thuyết',        'tieu-thuyet',   'Tiểu thuyết Việt Nam và thế giới'),
(2, 'Văn học kinh điển',  'kinh-dien',     'Tác phẩm kinh điển trước 1945'),
(3, 'Thiếu nhi',          'thieu-nhi',     'Sách cho thiếu nhi và mọi lứa tuổi'),
(4, 'Trinh thám',         'trinh-tham',    'Trinh thám, hình sự, giật gân'),
(5, 'Khoa học',           'khoa-hoc',      'Khoa học phổ thông, lịch sử'),
(6, 'Kỹ năng sống',       'ky-nang',       'Phát triển bản thân, kỹ năng'),
(7, 'Truyện ngắn',        'truyen-ngan',   'Tập truyện ngắn');

INSERT INTO authors (id, name, bio) VALUES
(1,  'Nguyễn Nhật Ánh', 'Nhà văn Việt Nam chuyên viết cho tuổi mới lớn.'),
(2,  'Tô Hoài', 'Nhà văn Việt Nam, tác giả nhiều truyện thiếu nhi.'),
(3,  'Vũ Trọng Phụng', 'Nhà văn, nhà báo hiện thực phê phán.'),
(4,  'Ngô Tất Tố', 'Nhà văn hiện thực phê phán.'),
(5,  'Bảo Ninh', 'Nhà văn Việt Nam.'),
(6,  'Paulo Coelho', 'Nhà văn Brazil.'),
(7,  'Antoine de Saint-Exupéry', 'Nhà văn, phi công người Pháp.'),
(8,  'Haruki Murakami', 'Nhà văn Nhật Bản đương đại.'),
(9,  'Yuval Noah Harari', 'Sử gia người Israel.'),
(10, 'Dale Carnegie', 'Nhà văn, diễn giả người Mỹ.'),
(11, 'James Clear', 'Tác giả người Mỹ viết về thói quen.'),
(12, 'Mario Puzo', 'Nhà văn người Mỹ gốc Ý.'),
(13, 'Agatha Christie', 'Nữ hoàng trinh thám người Anh.'),
(14, 'Stephen Hawking', 'Nhà vật lý lý thuyết người Anh.'),
(15, 'Kuroyanagi Tetsuko', 'Diễn viên, tác giả người Nhật.'),
(16, 'Andrea Hirata', 'Nhà văn Indonesia.'),
(17, 'José Mauro de Vasconcelos', 'Nhà văn Brazil.'),
(18, 'Nam Cao', 'Nhà văn hiện thực Việt Nam.');

INSERT INTO publishers (id, name) VALUES
(1, 'NXB Trẻ'), (2, 'NXB Kim Đồng'), (3, 'Nhã Nam'), (4, 'NXB Văn học'),
(5, 'Omega Plus'), (6, 'First News'), (7, 'Alpha Books');

-- Sẽ bổ sung thêm dữ liệu sách mẫu ở bước sau
