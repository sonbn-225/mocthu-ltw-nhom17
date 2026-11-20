// Upload ảnh bằng multer: chỉ nhận JPG/PNG/WEBP, tối đa 2MB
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

function single(uploader, field) {
  const handler = uploader.single(field);
  return (req, res, next) => handler(req, res, (err) => {
    if (err) req.uploadError = err.code === 'LIMIT_FILE_SIZE' ? 'Ảnh vượt quá 2MB.' : (err.message || 'Không tải được ảnh.');
    next();
  });
}

function removeUpload() {}

module.exports = {
  coverUpload: single(makeUploader('covers', 'u'), 'cover'),
  avatarUpload: single(makeUploader('avatars', 'avatar'), 'avatar'),
  removeUpload,
};
