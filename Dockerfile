# Image chạy website Mộc Thư (Node.js 20)
FROM node:20-alpine

WORKDIR /app
ENV NODE_ENV=production

# Cài thư viện trước để tận dụng cache khi chỉ sửa code
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY . .

EXPOSE 3000
CMD ["node", "app.js"]
