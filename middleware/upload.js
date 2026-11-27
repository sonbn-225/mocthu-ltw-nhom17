// Upload ảnh bằng multer: chỉ nhận JPG/PNG/WEBP, tối đa 2MB, đặt tên file ngẫu nhiên
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');

const UPLOAD_ROOT = path.join(__dirname, '..', 'public', 'uploads');
const ALLOWED = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

function makeUploader(subdir, prefix) {
  const dir = path.join(UPLOAD_ROOT, subdir);
  fs.mkdirSync(dir, { recursive: true });
  return multer({
    storage: multer.diskStorage({
      destination: dir,
      filename: (req, file, cb) => cb(null, `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ALLOWED[file.mimetype]}`),
    }),
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      if (ALLOWED[file.mimetype]) return cb(null, true);
      const err = new Error('Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP.');
      err.code = 'INVALID_FILE_TYPE';
      cb(err);
    },
  });
}

// Bọc multer để lỗi upload thành thông báo thân thiện (req.uploadError) thay vì trang lỗi 500
// Kiểm tra vài byte đầu của file (đuôi file và mimetype do trình duyệt gửi lên có thể bị giả)
function looksLikeImage(filePath) {
  const buf = Buffer.alloc(12);
  const fd = fs.openSync(filePath, 'r');
  fs.readSync(fd, buf, 0, 12, 0);
  fs.closeSync(fd);
  const isPng = buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isWebp = buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
  return isPng || isJpg || isWebp;
}

function single(uploader, field) {
  const handler = uploader.single(field);
  return (req, res, next) => handler(req, res, (err) => {
    if (err) {
      req.uploadError = err.code === 'LIMIT_FILE_SIZE' ? 'Ảnh vượt quá 2MB.' : (err.message || 'Không tải được ảnh.');
    } else if (req.file && !looksLikeImage(req.file.path)) {
      fs.unlink(req.file.path, () => {});
      req.file = undefined;
      req.uploadError = 'File không phải ảnh hợp lệ.';
    }
    next();
  });
}

// Xóa file ảnh cũ do người dùng upload (không xóa ảnh mẫu seed-*)
function removeUpload(publicPath) {
  if (!publicPath || !publicPath.startsWith('/uploads/') || /\/seed-\d+\./.test(publicPath)) return;
  const abs = path.join(__dirname, '..', 'public', publicPath);
  if (abs.startsWith(UPLOAD_ROOT)) fs.unlink(abs, () => {});
}

module.exports = {
  coverUpload: single(makeUploader('covers', 'u'), 'cover'),
  avatarUpload: single(makeUploader('avatars', 'avatar'), 'avatar'),
  removeUpload,
};
