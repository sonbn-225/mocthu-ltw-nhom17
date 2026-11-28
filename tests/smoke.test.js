// Kiểm thử nhanh các luồng chính qua HTTP.
// Cách chạy: npm run db:init  ->  npm start  ->  (cửa sổ khác) npm test
// LƯU Ý: test có ghi dữ liệu, nên chạy lại `npm run db:init` sau khi test xong.
const test = require('node:test');
const assert = require('node:assert/strict');

const BASE = process.env.BASE_URL || 'http://localhost:3000';

// Trình duyệt mini: giữ cookie phiên + lấy CSRF token từ thẻ meta
function client() {
  let cookie = '';
  let csrf = '';
  async function req(path, { method = 'GET', form, json, multipart, raw = false } = {}) {
    const headers = { cookie };
    if (method !== 'GET') headers['x-csrf-token'] = csrf; // giống public/js/main.js
    let body;
    if (form) { headers['content-type'] = 'application/x-www-form-urlencoded'; body = new URLSearchParams({ _csrf: csrf, ...form }); }
    if (json !== undefined) { headers['content-type'] = 'application/json'; headers['x-csrf-token'] = csrf; body = JSON.stringify(json); }
    if (multipart) { multipart.append('_csrf', csrf); body = multipart; }
    const res = await fetch(BASE + path, { method, headers, body, redirect: 'manual' });
    const set = res.headers.getSetCookie?.() || [];
    if (set.length) cookie = set.map((c) => c.split(';')[0]).join('; ');
    const text = await res.text();
    const m = text.match(/name="csrf-token" content="([a-f0-9]+)"/);
    if (m) csrf = m[1];
    if (raw) return { res, text };
    let data = null;
    try { data = JSON.parse(text); } catch { /* HTML */ }
    return { status: res.status, location: res.headers.get('location'), text, data };
  }
  async function login(username, password) {
    await req('/dang-nhap');
    const r = await req('/dang-nhap', { method: 'POST', form: { username, password } });
    await req('/'); // lấy CSRF token của phiên mới
    return r;
  }
  return { req, login, setCsrf: (v) => { csrf = v; } };
}

const uniq = Date.now().toString(36);

test('trang công khai trả về 200', async () => {
  const c = client();
  for (const p of ['/', '/sach', '/sach?q=nguyen&sort=rating', '/sach/1', '/u/sonbn', '/dang-nhap', '/dang-ky']) {
    const r = await c.req(p);
    assert.equal(r.status, 200, p);
  }
  assert.equal((await c.req('/khong-ton-tai')).status, 404);
  assert.equal((await c.req('/sach/20')).status, 404, 'sách chờ duyệt không công khai');
});

test('trang cần đăng nhập / quyền admin bị chặn', async () => {
  const c = client();
  assert.equal((await c.req('/tu-sach')).status, 302);
  assert.equal((await c.req('/admin')).status, 302);
  await c.login('quangnt', '123456');
  assert.equal((await c.req('/admin')).status, 403);
  assert.equal((await c.req('/api/admin/books/1', { method: 'DELETE', json: {} })).status, 403);
});

test('đăng nhập sai báo lỗi, đúng thì chuyển hướng', async () => {
  const c = client();
  await c.req('/dang-nhap');
  const bad = await c.req('/dang-nhap', { method: 'POST', form: { username: 'admin', password: 'sai' } });
  assert.equal(bad.status, 400);
  assert.match(bad.text, /không đúng/);
  const ok = await c.req('/dang-nhap', { method: 'POST', form: { username: 'admin', password: 'admin123' } });
  assert.equal(ok.status, 302);
  assert.equal(ok.location, '/admin');
});

test('thiếu CSRF token thì bị từ chối', async () => {
  const c = client();
  await c.login('quangnt', '123456');
  c.setCsrf('sai-token');
  const r = await c.req('/api/shelf/1', { method: 'PUT', json: { status: 'want' } });
  assert.equal(r.status, 403);
});

test('đăng ký -> tủ sách -> review -> bình chọn', async () => {
  const c = client();
  await c.req('/dang-ky');
  const weak = await c.req('/dang-ky', { method: 'POST', form: { display_name: 'T', username: 'ab', email: 'x', password: '1', confirm_password: '2' } });
  assert.equal(weak.status, 400);
  const reg = await c.req('/dang-ky', { method: 'POST', form: { display_name: 'Người Test', username: 'test_' + uniq, email: `t${uniq}@mail.com`, password: 'abc123', confirm_password: 'abc123' } });
  assert.equal(reg.status, 302);
  await c.req('/');

  let r = await c.req('/api/shelf/9', { method: 'PUT', json: { status: 'reading', current_page: 100 } });
  assert.equal(r.status, 200);
  assert.equal(r.data.item.current_page, 100);
  r = await c.req('/api/shelf/9', { method: 'PUT', json: { current_page: 99999 } });
  assert.equal(r.status, 400, 'vượt số trang');
  r = await c.req('/api/shelf/9', { method: 'PUT', json: { status: 'read' } });
  assert.equal(r.data.item.current_page, 556);
  assert.ok(r.data.item.finished_at);
  assert.match((await c.req('/tu-sach')).text, /Rừng Na Uy/);

  r = await c.req('/api/books/9/review', { method: 'POST', json: { rating: 4, content: 'ngắn' } });
  assert.equal(r.status, 400);
  r = await c.req('/api/books/9/review', { method: 'POST', json: { rating: 4, title: 'Test', content: 'Một review đủ dài để vượt qua kiểm tra.' } });
  assert.equal(r.status, 200);
  r = await c.req('/api/reviews/10/like', { method: 'POST' });
  assert.equal(r.data.liked, true);
  r = await c.req('/api/reviews/10/like', { method: 'POST' });
  assert.equal(r.data.liked, false);
  assert.equal((await c.req('/api/shelf/9', { method: 'DELETE' })).status, 200);
});

test('đóng góp sách có ảnh bìa -> chờ duyệt -> admin duyệt và xóa', async () => {
  const member = client();
  await member.login('thangnv', '123456');
  await member.req('/dong-gop');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const fd = new FormData();
  fd.append('title', 'Sách test ' + uniq);
  fd.append('authors', 'Tác Giả Thử, Người Thứ Hai');
  fd.append('genre_id', '1');
  fd.append('publisher', 'NXB Thử ' + uniq);
  fd.append('pages', '123');
  fd.append('cover', new Blob([png], { type: 'image/png' }), 'cover.png');
  const r = await member.req('/dong-gop', { method: 'POST', multipart: fd });
  assert.equal(r.status, 302);
  const id = Number(r.location.split('/').pop());
  assert.ok(id > 0);
  assert.equal((await client().req('/sach/' + id)).status, 404, 'khách chưa thấy sách chờ duyệt');

  const admin = client();
  await admin.login('admin', 'admin123');
  let a = await admin.req(`/api/admin/books/${id}/status`, { method: 'PATCH', json: { status: 'approved' } });
  assert.equal(a.status, 200);
  const page = await client().req('/sach/' + id);
  assert.equal(page.status, 200);
  assert.match(page.text, /Người Thứ Hai/);
  assert.match(page.text, /\/uploads\/covers\/u-/);
  a = await admin.req('/api/admin/books/' + id, { method: 'DELETE' });
  assert.equal(a.status, 200);
});

test('admin: thêm/sửa sách, thể loại, khóa tài khoản', async () => {
  const admin = client();
  await admin.login('admin', 'admin123');
  await admin.req('/admin/sach/them');
  let fd = new FormData();
  fd.append('title', '');
  fd.append('authors', '');
  let r = await admin.req('/admin/sach/them', { method: 'POST', multipart: fd });
  assert.equal(r.status, 400, 'validate server');
  fd = new FormData();
  Object.entries({ title: 'Admin thêm ' + uniq, authors: 'Tô Hoài', genre_id: '3', isbn: '978-0-00-000000-2', status: 'approved' }).forEach(([k, v]) => fd.append(k, v));
  r = await admin.req('/admin/sach/them', { method: 'POST', multipart: fd });
  assert.equal(r.status, 302);
  const list = await admin.req('/admin/sach?q=' + encodeURIComponent('Admin thêm ' + uniq));
  const id = Number(list.text.match(/\/admin\/sach\/(\d+)\/sua/)[1]);
  fd = new FormData();
  Object.entries({ title: 'Đã sửa ' + uniq, authors: 'Tô Hoài', genre_id: '3', status: 'approved' }).forEach(([k, v]) => fd.append(k, v));
  r = await admin.req(`/admin/sach/${id}/sua`, { method: 'POST', multipart: fd });
  assert.equal(r.status, 302);
  assert.match((await admin.req('/sach/' + id)).text, /Đã sửa/);
  await admin.req('/api/admin/books/' + id, { method: 'DELETE' });

  await admin.req('/admin/the-loai');
  r = await admin.req('/admin/the-loai', { method: 'POST', form: { name: 'Thể loại ' + uniq } });
  assert.equal(r.status, 302);

  r = await admin.req('/api/admin/users/5', { method: 'PATCH', json: { is_locked: true } });
  assert.equal(r.status, 200);
  const locked = client();
  const lr = await locked.login('binhnd', '123456');
  assert.equal(lr.status, 400);
  await admin.req('/api/admin/users/5', { method: 'PATCH', json: { is_locked: false } });
  r = await admin.req('/api/admin/users/1', { method: 'PATCH', json: { role: 'user' } });
  assert.equal(r.status, 400, 'không tự hạ quyền');
});

test('tìm kiếm với ký tự % không trả về toàn bộ kho', async () => {
  const c = client();
  const r = await c.req('/sach?q=%25');
  assert.equal(r.status, 200);
  assert.match(r.text, /Chưa tìm thấy cuốn nào/);
});

test('sai mật khẩu nhiều lần thì bị khóa tạm', async () => {
  const c = client();
  await c.req('/dang-nhap');
  let r;
  for (let i = 0; i < 6; i++) r = await c.req('/dang-nhap', { method: 'POST', form: { username: 'khongco_' + uniq, password: 'sai' } });
  assert.match(r.text, /quá nhiều lần/);
});

test('upload file giả ảnh bị từ chối', async () => {
  const c = client();
  await c.login('quangnt', '123456');
  await c.req('/dong-gop');
  const fd = new FormData();
  fd.append('title', 'Thử file giả');
  fd.append('authors', 'Ai Đó');
  fd.append('genre_id', '1');
  fd.append('cover', new Blob(['day khong phai anh'], { type: 'image/png' }), 'gia.png');
  const r = await c.req('/dong-gop', { method: 'POST', multipart: fd });
  assert.equal(r.status, 400);
  assert.match(r.text, /không phải ảnh hợp lệ/);
});
