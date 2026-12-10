# Thu chi tài xế (Xanh SM + Grab)

Web app ghi thu chi cho tài xế công nghệ, dùng trên điện thoại như app thật (cài lên màn hình chính).

- Nhập **từng cuốc** cho Xanh SM và Grab: Ròng (thực nhận), Thưởng, Tip, Trạm thu phí, Phí khác (Gửi xe / Rửa xe), Ghi chú, tick **Khách chưa trả**. App tự đếm số cuốc.
- **Chi tiêu**: Sạc, Ăn uống, Bảo dưỡng, Rửa xe, Gửi xe, Trạm thu phí, Khác, tự thêm loại mới.
- Ngày mặc định là hôm nay. Chọn ngày khác để nhập bù, nhập xong tự quay về hôm nay.
- Lịch sử có **Sửa**, **Xoá** có hỏi lại. Cuốc khách còn nợ không xoá được cho tới khi tick **Đã trả**.
- **Thống kê** theo Ngày / Tuần / Tháng / Năm / Tự chọn: lợi nhuận, tổng thu, tổng chi, khách còn nợ, tiền đã cầm về, số cuốc, lãi mỗi cuốc, Xanh SM so với Grab, biểu đồ, chi phí theo loại, **xuất Excel (CSV)**, danh sách khách nợ gom theo tên.
- **Báo cáo tuần** chi tiết, **xuất PDF** trên điện thoại.
- Dữ liệu lưu **Firebase** (đăng nhập Google), vẫn nhập được khi mất mạng, có mạng lại tự đồng bộ.

Không cần cài đặt hay build gì: chỉ là các file HTML/CSS/JS tĩnh.

## 1. Tạo Firebase (miễn phí, gói Spark)

1. Vào <https://console.firebase.google.com>, bấm **Tạo dự án**.
2. **Authentication** → Bắt đầu → bật nhà cung cấp **Google**.
3. **Firestore Database** → Tạo cơ sở dữ liệu → chọn vùng `asia-southeast1` → chế độ production.
4. Firestore → tab **Rules**: dán nội dung file [`firestore.rules`](firestore.rules) → Publish.
5. **Cài đặt dự án** → Ứng dụng của bạn → biểu tượng **Web `</>`** → đăng ký app → copy đoạn `firebaseConfig`.
6. Mở file [`firebase-config.js`](firebase-config.js), thay `null` bằng đoạn config vừa copy.
7. Authentication → **Settings** → **Authorized domains** → thêm `<tên-github>.github.io`.

Chưa gắn Firebase thì app chạy **chế độ thử**: dữ liệu chỉ lưu trên trình duyệt đang mở.

## 2. Đưa lên mạng bằng GitHub Pages

1. Repo phải để **Public** (GitHub miễn phí chỉ cho Pages với repo public). Dữ liệu vẫn an toàn vì nằm trên Firebase và bị khoá theo tài khoản Google.
2. Repo → **Settings** → **Pages** → Source: *Deploy from a branch* → Branch `main`, thư mục `/ (root)` → Save.
3. Sau 1–2 phút, app chạy ở `https://<tên-github>.github.io/<tên-repo>/`.

## 3. Cài lên điện thoại

- **iPhone (Safari)**: mở link → nút Chia sẻ → **Thêm vào MH chính**.
- **Android (Chrome)**: mở link → menu ⋮ → **Cài đặt ứng dụng** / **Thêm vào màn hình chính**.

## Ghi chú kỹ thuật

- `store.js`: lớp dữ liệu. Firestore `users/{uid}/entries/{id}`, cài đặt ở `users/{uid}`. Chỉ nghe trực tiếp dữ liệu từ đầu tháng (lùi 7 ngày) để tiết kiệm lượt đọc gói miễn phí; khoảng cũ hơn tải một lần khi xem thống kê.
- `sw.js`: lưu sẵn giao diện để mở được khi mất mạng.
- Firebase JS SDK 13.4.0 tải từ CDN `www.gstatic.com`.
- Biểu tượng "XSM" / "G" là ô màu tạm. Muốn dùng logo thật (dùng cá nhân), thêm ảnh vào `icons/` và sửa `LOGO` trong `app.js`.

## Để làm sau

- Nhập từ ảnh chụp màn hình thống kê của app tài xế: Gemini gói miễn phí (Firebase AI Logic), hết lượt thì OCR trên máy (Tesseract.js), luôn điền sẵn để kiểm tra trước khi nhập.
