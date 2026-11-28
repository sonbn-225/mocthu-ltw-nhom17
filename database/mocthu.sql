-- =============================================================
--  MỘC THƯ - Website review & tủ sách cá nhân (Nhóm 17 - LTW)
--  CSDL: MySQL 8 / MariaDB 10.4+ (XAMPP, Laragon)
--  Cách nạp: phpMyAdmin > Import file này, hoặc `npm run db:init`
-- =============================================================

SET NAMES utf8mb4;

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

INSERT INTO books (id, title, original_title, genre_id, publisher_id, publish_year, pages, language, cover_image, description, status, created_by, created_at) VALUES
(1,  'Mắt biếc', NULL, 1, 1, 1990, 300, 'Tiếng Việt', '/uploads/covers/seed-01.png', 'Chuyện tình đơn phương của Ngạn dành cho cô bạn Hà Lan có đôi mắt biếc, từ làng Đo Đo yên bình lên thành phố đầy đổi thay.', 'approved', 2, '2026-10-06 08:00:00'),
(2,  'Tôi thấy hoa vàng trên cỏ xanh', NULL, 1, 1, 2010, 378, 'Tiếng Việt', '/uploads/covers/seed-02.png', 'Tuổi thơ của hai anh em Thiều và Tường ở một làng quê nghèo, với những ghen tuông, hối hận và tình thương rất trong trẻo.', 'approved', 2, '2026-10-06 09:00:00'),
(3,  'Dế Mèn phiêu lưu ký', NULL, 3, 2, 1941, 144, 'Tiếng Việt', '/uploads/covers/seed-03.png', 'Hành trình trưởng thành của chú dế Mèn kiêu ngạo, qua nhiều bài học về tình bạn và lòng dũng cảm.', 'approved', 5, '2026-10-06 10:00:00'),
(4,  'Số đỏ', NULL, 2, 4, 1936, 280, 'Tiếng Việt', '/uploads/covers/seed-04.png', 'Tiểu thuyết trào phúng kể về Xuân Tóc Đỏ, một kẻ vô học leo lên đỉnh cao xã hội thượng lưu thành thị thời Pháp thuộc.', 'approved', 1, '2026-10-07 08:00:00'),
(5,  'Tắt đèn', NULL, 2, 4, 1939, 196, 'Tiếng Việt', '/uploads/covers/seed-05.png', 'Số phận chị Dậu và gia đình nông dân nghèo trong mùa sưu thuế khắc nghiệt.', 'approved', 1, '2026-10-07 09:00:00'),
(6,  'Nỗi buồn chiến tranh', NULL, 1, 1, 1990, 320, 'Tiếng Việt', '/uploads/covers/seed-06.png', 'Ký ức đứt đoạn của người lính Kiên sau chiến tranh, đan xen giữa tình yêu, mất mát và nỗi ám ảnh.', 'approved', 2, '2026-10-07 10:00:00'),
(7,  'Nhà giả kim', 'O Alquimista', 1, 3, 1988, 228, 'Tiếng Việt', '/uploads/covers/seed-07.png', 'Cậu bé chăn cừu Santiago lên đường tìm kho báu và học cách lắng nghe trái tim mình.', 'approved', 3, '2026-10-08 08:00:00'),
(8,  'Hoàng tử bé', 'Le Petit Prince', 3, 3, 1943, 102, 'Tiếng Việt', '/uploads/covers/seed-08.png', 'Cuộc gặp gỡ giữa một phi công lạc trên sa mạc và cậu hoàng tử nhỏ đến từ tiểu tinh cầu B612.', 'approved', 5, '2026-10-08 09:00:00'),
(9,  'Rừng Na Uy', 'ノルウェイの森', 1, 3, 1987, 556, 'Tiếng Việt', '/uploads/covers/seed-09.png', 'Watanabe nhớ lại tuổi trẻ ở Tokyo cuối thập niên 60, giữa hai cô gái Naoko và Midori.', 'approved', 2, '2026-10-08 10:00:00'),
(10, 'Sapiens: Lược sử loài người', 'Sapiens: A Brief History of Humankind', 5, 5, 2011, 560, 'Tiếng Việt', '/uploads/covers/seed-10.png', 'Lược sử loài người qua ba cuộc cách mạng: nhận thức, nông nghiệp và khoa học.', 'approved', 4, '2026-10-09 08:00:00'),
(11, 'Đắc nhân tâm', 'How to Win Friends and Influence People', 6, 6, 1936, 320, 'Tiếng Việt', '/uploads/covers/seed-11.png', 'Những nguyên tắc giao tiếp và ứng xử để tạo thiện cảm với người khác.', 'approved', 3, '2026-10-09 09:00:00'),
(12, 'Thói quen nguyên tử', 'Atomic Habits', 6, 7, 2018, 320, 'Tiếng Việt', '/uploads/covers/seed-12.png', 'Cách xây dựng thói quen tốt và bỏ thói quen xấu bằng những thay đổi nhỏ mỗi ngày.', 'approved', 4, '2026-10-09 10:00:00'),
(13, 'Bố già', 'The Godfather', 4, 4, 1969, 592, 'Tiếng Việt', '/uploads/covers/seed-13.png', 'Gia tộc mafia Corleone và cuộc chuyển giao quyền lực từ Vito sang Michael.', 'approved', 3, '2026-10-10 08:00:00'),
(14, 'Án mạng trên chuyến tàu tốc hành Phương Đông', 'Murder on the Orient Express', 4, 1, 1934, 300, 'Tiếng Việt', '/uploads/covers/seed-14.png', 'Thám tử Hercule Poirot điều tra vụ án mạng trên chuyến tàu bị kẹt giữa bão tuyết.', 'approved', 3, '2026-10-10 09:00:00'),
(15, 'Kafka bên bờ biển', '海辺のカフカ', 1, 3, 2002, 616, 'Tiếng Việt', '/uploads/covers/seed-15.png', 'Cậu thiếu niên mười lăm tuổi bỏ nhà ra đi và ông lão Nakata có thể nói chuyện với mèo.', 'approved', 2, '2026-10-10 10:00:00'),
(16, 'Cho tôi xin một vé đi tuổi thơ', NULL, 1, 1, 2008, 220, 'Tiếng Việt', '/uploads/covers/seed-16.png', 'Cu Mùi và đám bạn nhìn thế giới người lớn bằng con mắt hồn nhiên, tinh nghịch.', 'approved', 5, '2026-10-11 08:00:00'),
(17, 'Lược sử thời gian', 'A Brief History of Time', 5, 1, 1988, 260, 'Tiếng Việt', '/uploads/covers/seed-17.png', 'Vũ trụ học cho người đọc phổ thông: Big Bang, hố đen và bản chất của thời gian.', 'approved', 4, '2026-10-11 09:00:00'),
(18, 'Totto-chan bên cửa sổ', '窓ぎわのトットちゃん', 3, 3, 1981, 344, 'Tiếng Việt', '/uploads/covers/seed-18.png', 'Cô bé Totto-chan và ngôi trường Tomoe với thầy hiệu trưởng hiểu trẻ con.', 'approved', 5, '2026-10-11 10:00:00'),
(19, 'Chí Phèo', NULL, 7, 4, 1941, 120, 'Tiếng Việt', '/uploads/covers/seed-19.png', 'Bi kịch bị tha hóa và khát vọng làm người lương thiện của Chí Phèo làng Vũ Đại.', 'approved', 1, '2026-10-12 08:00:00'),
(20, 'Chiến binh cầu vồng', 'Laskar Pelangi', 1, 3, 2005, 400, 'Tiếng Việt', '/uploads/covers/seed-20.png', 'Mười đứa trẻ nghèo ở đảo Belitong và ngôi trường làng sắp bị đóng cửa.', 'pending', 4, '2026-11-20 08:00:00'),
(21, 'Cây cam ngọt của tôi', 'O Meu Pé de Laranja Lima', 1, 3, 1968, 244, 'Tiếng Việt', '/uploads/covers/seed-21.png', 'Cậu bé Zezé năm tuổi, cây cam ngọt và người bạn lớn Portuga.', 'pending', 5, '2026-11-22 08:00:00');

INSERT INTO book_authors (book_id, author_id) VALUES
(1,1),(2,1),(3,2),(4,3),(5,4),(6,5),(7,6),(8,7),(9,8),(10,9),(11,10),(12,11),(13,12),(14,13),(15,8),(16,1),(17,14),(18,15),(19,18),(20,16),(21,17);

INSERT INTO shelf_items (user_id, book_id, status, current_page, private_note, started_at, finished_at) VALUES
(2, 1,  'read',    300, 'Đọc lại lần thứ ba vẫn buồn.', '2026-09-01', '2026-09-10'),
(2, 9,  'reading', 210, NULL, '2026-11-10', NULL),
(2, 15, 'want',    0,   'Mượn của Quang', NULL, NULL),
(2, 2,  'read',    378, NULL, '2026-08-01', '2026-08-12'),
(2, 6,  'read',    320, NULL, '2026-10-01', '2026-10-20'),
(3, 13, 'read',    592, NULL, '2026-07-01', '2026-07-30'),
(3, 14, 'read',    300, NULL, '2026-10-02', '2026-10-06'),
(3, 7,  'reading', 120, NULL, '2026-11-15', NULL),
(3, 11, 'dropped', 90,  'Hơi khô so với mong đợi', '2026-06-01', NULL),
(4, 10, 'read',    560, NULL, '2026-05-01', '2026-06-15'),
(4, 17, 'reading', 140, NULL, '2026-11-01', NULL),
(4, 12, 'read',    320, NULL, '2026-09-05', '2026-09-20'),
(5, 3,  'read',    144, NULL, '2026-03-01', '2026-03-05'),
(5, 8,  'read',    102, NULL, '2026-04-01', '2026-04-02'),
(5, 18, 'reading', 200, NULL, '2026-11-18', NULL),
(5, 16, 'want',    0,   NULL, NULL, NULL);

INSERT INTO reviews (id, book_id, user_id, rating, title, content, has_spoiler, status, created_at) VALUES
(1,  1,  2, 5, 'Buồn mà đẹp', 'Giọng văn nhẹ, cảnh làng Đo Đo hiện lên rất rõ. Nhân vật Ngạn hiền đến mức làm người đọc sốt ruột, nhưng chính điều đó tạo nên dư vị của cuốn sách.', 0, 'visible', '2026-09-11 20:00:00'),
(2,  1,  5, 4, 'Đáng đọc ít nhất một lần', 'Mình đọc hồi cấp ba và bây giờ đọc lại vẫn thấy hay. Đoạn cuối hơi hụt hẫng nhưng hợp với mạch truyện.', 0, 'visible', '2026-09-20 21:00:00'),
(3,  2,  2, 5, 'Tuổi thơ ai cũng có', 'Những chi tiết nhỏ như con cóc, cái cây, đám ma mèo... được kể rất tự nhiên. Đọc xong muốn gọi điện cho em trai.', 0, 'visible', '2026-08-13 19:00:00'),
(4,  13, 3, 5, 'Kinh điển của dòng gangster', 'Nhịp truyện chắc, nhân vật Michael chuyển biến rất thuyết phục. Bản dịch đọc trôi chảy.', 0, 'visible', '2026-07-31 22:00:00'),
(5,  14, 3, 4, 'Cái kết bất ngờ', 'Cấu trúc vụ án gọn, manh mối rải đều. Ai thích giải đố sẽ thích, dù nhịp ở giữa hơi chậm.', 1, 'visible', '2026-10-07 20:00:00'),
(6,  10, 4, 5, 'Mở mang góc nhìn', 'Cách tác giả nối các mốc lịch sử bằng khái niệm "câu chuyện chung" rất thú vị. Có vài kết luận hơi vội, nên đọc với tinh thần phản biện.', 0, 'visible', '2026-06-16 21:00:00'),
(7,  12, 4, 4, 'Thực tế, dễ áp dụng', 'Ý tưởng cải thiện 1% mỗi ngày không mới nhưng được trình bày mạch lạc, có ví dụ cụ thể.', 0, 'visible', '2026-09-21 20:00:00'),
(8,  3,  5, 5, 'Đọc cho con nghe', 'Hai bố con đọc mỗi tối một chương. Bài học về sự kiêu ngạo qua chuyện Dế Choắt vẫn còn nguyên giá trị.', 0, 'visible', '2026-03-06 20:00:00'),
(9,  8,  5, 5, 'Càng lớn càng thấm', 'Mỗi lần đọc lại hiểu thêm một tầng. Đoạn về con cáo và việc cảm hóa là phần mình thích nhất.', 0, 'visible', '2026-04-03 20:00:00'),
(10, 9,  3, 3, 'Không hợp gu lắm', 'Văn đẹp nhưng không khí u buồn kéo dài làm mình hơi mệt. Có lẽ cần đọc vào đúng thời điểm.', 0, 'visible', '2026-10-15 20:00:00'),
(11, 6,  2, 5, 'Ám ảnh', 'Cấu trúc phi tuyến tính khiến mình phải đọc chậm, nhưng cảm xúc thì rất thật. Một trong những tiểu thuyết Việt hay nhất mình từng đọc.', 0, 'visible', '2026-10-21 20:00:00'),
(12, 7,  4, 4, 'Ngắn gọn, truyền cảm hứng', 'Đọc trong một buổi chiều. Thông điệp đơn giản nhưng đúng lúc.', 0, 'visible', '2026-08-10 20:00:00'),
(13, 11, 3, 2, 'Nhiều ví dụ lặp', 'Có vài nguyên tắc hữu ích nhưng sách dài hơn cần thiết.', 0, 'visible', '2026-06-20 20:00:00'),
(14, 4,  2, 5, 'Châm biếm sắc sảo', 'Ngôn ngữ trào phúng đến giờ vẫn còn rất "đời". Nhiều câu thoại đọc xong phải bật cười.', 0, 'visible', '2026-09-25 20:00:00'),
(15, 17, 4, 4, 'Dễ hiểu hơn mình nghĩ', 'Gần như không có công thức, tác giả giải thích bằng hình ảnh trực quan. Chương về hố đen hay nhất.', 0, 'visible', '2026-11-12 20:00:00'),
(16, 18, 5, 5, 'Ước gì có ngôi trường như Tomoe', 'Rất hợp cho phụ huynh và giáo viên. Đọc thấy nhẹ nhõm.', 0, 'visible', '2026-11-25 20:00:00'),
(17, 16, 3, 4, 'Vui và hơi xót', 'Nhiều đoạn cười lớn, nhưng gấp sách lại thì thấy chạnh lòng về chuyện lớn lên.', 0, 'visible', '2026-11-01 20:00:00'),
(18, 5,  4, 4, 'Hiện thực đến nghẹt thở', 'Đọc để hiểu thêm về đời sống nông thôn thời trước. Chị Dậu là một hình tượng rất mạnh.', 0, 'visible', '2026-10-28 20:00:00'),
(19, 19, 2, 5, 'Truyện ngắn đỉnh cao', 'Đọc lại khi đã lớn mới thấy hết bi kịch của Chí. Tiếng chửi mở đầu là một trong những đoạn mở hay nhất văn học Việt.', 0, 'visible', '2026-11-05 20:00:00'),
(20, 7,  5, 1, 'Spam quảng cáo', 'Mua sách giá rẻ tại link ...', 0, 'hidden', '2026-11-26 20:00:00');

INSERT INTO review_likes (review_id, user_id) VALUES
(1,3),(1,4),(1,5),(3,4),(4,2),(4,5),(6,2),(6,3),(8,2),(9,2),(9,3),(11,3),(11,4),(14,5),(19,3);

-- Dữ liệu mẫu: thời điểm cập nhật = thời điểm tạo (để không hiện nhãn "đã sửa")
UPDATE reviews SET updated_at = created_at;
UPDATE books SET updated_at = created_at;
