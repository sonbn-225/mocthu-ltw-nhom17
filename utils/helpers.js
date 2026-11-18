// Các hàm tiện ích dùng chung cho route và view

const SHELF_STATUS = {
  want: 'Muốn đọc',
  reading: 'Đang đọc',
  read: 'Đã đọc',
  dropped: 'Bỏ dở',
};

const BOOK_STATUS = {
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt',
  rejected: 'Từ chối',
};

function toInt(value, fallback = null) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
}

// Chuỗi tìm kiếm cho LIKE: thoát ký tự % và _ để người dùng gõ vào không thành ký tự đại diện
function likePattern(value) {
  return '%' + String(value).replace(/[\\%_]/g, '\\$&') + '%';
}

function clean(value, max = 500) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

// Tính thông tin phân trang
function paginate(total, page, perPage) {
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const current = Math.min(Math.max(1, toInt(page, 1)), totalPages);
  return { total, perPage, totalPages, page: current, offset: (current - 1) * perPage };
}

// Tạo URL giữ nguyên query string, chỉ thay vài tham số (dùng cho phân trang, bộ lọc)
function buildQuery(base, query, changes = {}) {
  const params = new URLSearchParams();
  const merged = { ...query, ...changes };
  Object.entries(merged).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && !(k === 'page' && Number(v) === 1)) params.set(k, v);
  });
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

function formatDate(value) {
  if (!value) return '';
  const [d] = String(value).split(' ');
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

function slugify(text) {
  return String(text)
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function coverOf(book) {
  return (book && book.cover_image) || '/images/default-cover.svg';
}

function avatarOf(user) {
  return (user && user.avatar) || null;
}

function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/);
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0].slice(0, 2)).toUpperCase();
}

// Icon SVG dùng sprite /images/icons.svg (chỉ nhận tên hằng trong code, không nhận dữ liệu người dùng)
function icon(name, cls = '') {
  return `<svg class="ic ${cls}" aria-hidden="true"><use href="/images/icons.svg#i-${name}"></use></svg>`;
}

// Hiển thị số sao (làm tròn 0.5) dạng HTML
function stars(value, cls = '') {
  const v = Math.max(0, Math.min(5, Number(value || 0)));
  const row = Array(5).fill('<svg class="star" aria-hidden="true"><use href="/images/icons.svg#i-star"></use></svg>').join('');
  // 2 lớp sao chồng nhau: lớp trên được cắt theo % điểm => hiển thị chính xác cả sao lẻ
  return `<span class="stars ${cls}" role="img" aria-label="${v.toFixed(1)} trên 5 sao">`
    + `<span class="stars-bg">${row}</span><span class="stars-fg" style="width:${(v / 5) * 100}%">${row}</span></span>`;
}

function fmtRating(value) {
  return Number(value || 0).toFixed(1).replace('.', ',');
}

module.exports = { icon, stars, fmtRating, likePattern, SHELF_STATUS, BOOK_STATUS, toInt, clean, paginate, buildQuery, formatDate, slugify, coverOf, avatarOf, initials };
