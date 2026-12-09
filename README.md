# ⚔️ Đại Chiến Cổ Đại — Đấu Trường Ném Skill

Website game multiplayer 2D vui nhộn: tạo nhân vật, chọn nguồn gốc (**Hy Lạp / La Mã / Ai Cập / Viking**), thả vào bản đồ đầy cây cỏ vui nhộn, nhặt skill rồi ném nhau!

## ✨ Tính năng chính
- **Tạo nhân vật**: Nhập tên (hoặc random tên hài hước), chọn màu áo choàng, xem trước nhân vật trực tiếp.
- **4 Nguồn gốc với ngoại hình & skill gốc riêng**:
  - **🏛️ Hy Lạp**: Tốc độ nhanh (100 HP), vòng nguyệt quế, skill gốc **⚡ Sét Zeus** (bắn nhanh + choáng nhẹ).
  - **🛡️ La Mã**: Cứng cáp (115 HP), mũ chóp đỏ, skill gốc **🗡️ Lao Pilum** (sát thương cao + đẩy lùi mạnh).
  - **🏺 Ai Cập**: Phép thuật (105 HP), mũ Pharaoh, skill gốc **🌪️ Bão Cát Anubis** (nổ lan AoE + choáng nhẹ).
  - **🪓 Viking**: Siêu trâu (125 HP), mũ sừng Viking, skill gốc **🪓 Rìu Bão Tố** (sát thương lớn + nảy tường 1 lần).
- **Nhặt Skill trên Map & Ném nhau**:
  - 🔥 **Cầu Lửa**: Nổ lan AoE.
  - 🌊 **Sóng Thần**: Đẩy lùi cực xa.
  - 🪨 **Đá Tảng**: Sát thương lớn + gây choáng.
  - 🍎 **Táo Hỗn Loạn**: Bắn 3 quả tỏa ra, nảy tường & cột đá.
- **Map cây cỏ vui nhộn**: Cây ô-liu, cây bách đung đưa, bụi cây rung lắc (có cả mắt lấp ló), hoa cỏ, cột đá cẩm thạch, đài phun nước trung tâm + **Bot tự động** để test 1 mình vẫn vui ngay!

---

## 🚀 1. Test nhanh trên máy local

```bash
npm install
npm start
```
Mở trình duyệt tại: `http://localhost:4567`

---

## 📦 2. Đẩy code lên GitHub

```bash
git init
git add .
git commit -m "Initial commit: Greece vs Rome arena game"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
git push -u origin main
```

---

## ☁️ 3. Deploy lên EC2 Debian (Docker + Nginx)

### Bước 1: Mở Port trên AWS EC2 Security Group
Trong **EC2 → Security Groups → Inbound rules**, mở:
- **Custom TCP** Port `8088` (Source `0.0.0.0/0`) — hoặc đổi `"8088:80"` thành `"80:80"` trong `docker-compose.yml` nếu port 80 trên EC2 đang trống.
- **SSH** (Port `22`)

### Bước 2: SSH vào EC2 Debian & cài Docker + Git
```bash
sudo apt update
sudo apt install -y git ca-certificates curl gnupg

# Cài Docker & Docker Compose plugin
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
newgrp docker
```

### Bước 3: Clone repo từ GitHub & chạy
```bash
git clone https://github.com/<USERNAME>/<REPO_NAME>.git
cd <REPO_NAME>
docker compose up -d --build
```

### Bước 4: Kiểm tra hoạt động
```bash
docker compose ps
curl http://localhost:8088/health
```
Sau đó mở trình duyệt truy cập `http://<EC2_PUBLIC_IP>:8088` để chơi ngay!

### Cập nhật code sau này trên EC2
```bash
git pull origin main
docker compose up -d --build
```
