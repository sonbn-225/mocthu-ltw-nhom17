// Script kiểm tra nhanh ban đầu trước khi chuyển sang node:test
fetch('http://localhost:3000/').then((r) => console.log('GET / ->', r.status));
