# Bot Telegram

Bot chạy bằng Cloud Functions (thư mục `functions/`, Node 22, vùng `us-central1`). Cần gói Blaze.

## Bot làm gì
- **Thông báo** tới chat nhân viên đã liên kết: yêu cầu đặt phòng mới (kèm nút **✅ Xác nhận / ❌ Từ chối**), khách tự hủy, cảm nhận mới chờ duyệt.
- **Lệnh nhân viên**: `/homnay` (nhận/trả phòng hôm nay + số yêu cầu chờ), `/cho` (yêu cầu đang chờ, có nút xử lý), `/doanhthu` hoặc `/doanhthu thang` (doanh thu tuần/tháng, chỉ chủ và quản lý), `/tra MÃ`, `/huylienket`.
- **Lệnh cho khách** (chat chưa liên kết, có chống spam): `/trong 25/12 27/12`, `/gia 2 4 [25/12]` (báo giá nhanh: 2 đêm, 4 khách, nhận ngày…; dùng bảng giá/phụ thu/giảm ở dài ngày/cọc trong Giá & chính sách), `/phong`, `/tiennghi`, `/chinhsach` (giờ nhận/trả phòng, cọc, hủy), `/diachi` (địa chỉ + nút bản đồ từ Cài đặt → Thông tin liên hệ), `/tra MÃ` (trạng thái đặt phòng theo mã; không lộ họ tên, điện thoại, email), `/lienhe`, `/dat`.
- **Buồng phòng**: khi nhân viên bấm Trả phòng, bot báo "phòng X cần dọn" kèm nút **✅ Đã dọn xong** — bấm là phòng về trạng thái sẵn sàng.
- **Cảnh báo tự động cho chủ/quản lý**: mỗi giờ (phút thứ 20) trong 05:00–23:59 (nhân viên được xếp ca nhưng quá 15 phút chưa vào ca; hết ca 60 phút mà chưa ra ca — không có ca thì sau 12 giờ); lúc 08:00 và 18:00 (khách nhận phòng trong 2 ngày tới mà chưa đủ cọc, có nút "Đã nhận cọc"; khách vừa trả phòng mà chưa có hồ sơ lưu trú). Mỗi việc chỉ báo một lần.
- Nút Xác nhận kiểm tra trùng lịch như trên web; Xác nhận/Từ chối cập nhật luôn lịch bận công khai và nhả "khe" giới hạn yêu cầu chờ.

## Khách dùng bot (không cần đăng nhập)
Bất kỳ ai nhắn bot cũng dùng được các lệnh dưới đây (dữ liệu công khai giống trang web, không lộ thông tin khách):
- `/trong` (đêm nay), `/trong 25/12` (1 đêm), `/trong 25/12 27/12` (nhận → trả): phòng còn trống, giá, tạm tính, kèm nút **Đặt phòng trên website** mở sẵn ngày đã chọn. Không ghi năm thì lấy lần tới của ngày đó; tối đa 30 đêm.
- `/phong` (các phòng và giá), `/lienhe` (liên hệ), `/dat [ngày]` (nút mở trang đặt phòng).
- Đặt phòng vẫn làm trên website (cần đăng nhập, có giới hạn số yêu cầu chờ).
- Thông tin `/lienhe` do chủ/quản lý nhập ở **Cài đặt → Thông tin liên hệ** (lưu ở `settings/contact`), cùng nguồn với chân trang website; mục nào để trống thì bỏ qua. Tên homestay và địa chỉ website của bot nằm ở `functions/site.js`.

### Chống spam
- Chat chưa liên kết (khách): tối đa **6 tin/phút** và **80 tin/ngày**; vượt thì bot báo **một lần** rồi im lặng cho tới khi hết giới hạn.
- Mọi chat: lớp chặn trong bộ nhớ **20 tin/phút** (bỏ qua hẳn, không tốn lượt đọc/ghi cơ sở dữ liệu). Chat nhân viên đã liên kết chỉ chịu lớp này.
- Bộ đếm lưu ở `tgRate/{chatId}` (có trường `expireAt`; có thể bật chính sách TTL ở Firestore → TTL để tự dọn).
- Chỉnh số trong `LIMITS` ở `functions/bot.js`.

## Thiết lập (một lần)
1. **Token bot**: dùng token mới của bot (BotFather → `/token` hoặc `/revoke` để lấy cái mới; token cũ đã lộ thì phải thu hồi). Vào GitHub → Settings → Secrets and variables → Actions → thêm secret **`TELEGRAM_BOT_TOKEN`**. Không dán token vào chat/mã nguồn.
2. **Quyền cho service account** (Google Cloud → IAM → tài khoản trong secret `FIREBASE_SERVICE_ACCOUNT`), thêm các vai trò: *Cloud Functions Admin*, *Service Account User*, *Secret Manager Admin*, *Cloud Build Editor*, *Artifact Registry Administrator*. Nếu deploy báo thiếu quyền, đọc tên quyền trong log và thêm tương ứng.
3. Chạy workflow **Deploy Cloud Functions** (Actions → chạy tay) hoặc đẩy thay đổi vào `functions/`. Lần đầu Firebase tự bật các API cần thiết.
4. Trên web: **Cài đặt → Bot Telegram → Kết nối bot** (chỉ chủ; đăng ký webhook, chỉ cần một lần hoặc khi đổi token).
5. **Liên kết Telegram của tôi** → bấm đường dẫn mở Telegram → Start. Mỗi chủ/quản lý tự liên kết chat của mình. Có thể liên kết một **nhóm** nhân viên: thêm bot vào nhóm rồi gửi `/start MÃ` trong nhóm (ai trong nhóm cũng bấm được nút, nên chỉ lập nhóm với người tin cậy).

## Bảo mật
- Token nằm trong Secret Manager (`TELEGRAM_BOT_TOKEN`), không có trong mã hay Firestore.
- Webhook chỉ nhận yêu cầu có header `X-Telegram-Bot-Api-Secret-Token` đúng (suy ra từ token).
- Khách chỉ dùng được lệnh công khai; nút Xác nhận/Từ chối và lệnh `/homnay` `/cho` chỉ chạy trong chat đã liên kết.
- Chat chỉ nhận thông báo/bấm nút khi đã liên kết bằng mã dùng một lần (hết hạn 30 phút) do tài khoản có vai trò chủ/quản lý/lễ tân tạo; **vai trò được kiểm tra lại mỗi lần** (bị hạ quyền thì chat bị ngắt).
- Khách chỉ gọi được hàm thông báo cho đặt phòng/cảm nhận **của chính họ**, mỗi sự kiện gửi tối đa một lần.
- Chủ/quản lý xem và gỡ các chat đã liên kết ở Cài đặt (bộ sưu tập `tgChats`; mã liên kết và nhật ký gửi chỉ Cloud Functions truy cập).

## Phát triển / kiểm thử
```bash
npm ci --prefix functions
npx firebase-tools emulators:exec --only firestore "npm test --prefix functions"
```

## Hàm theo lịch (Cloud Scheduler)
`backupScheduled` (sao lưu) và `tick` (mỗi 10 phút: cảnh báo ca làm, nhắc việc, báo cáo ngày, dọn đặt phòng treo, iCal) chạy theo lịch. Chủ/quản lý bật/tắt và đổi giờ **báo cáo cuối ngày** và **tin nhắc việc** ở Tổng quan → Cài đặt → “Báo cáo và nhắc việc qua Telegram” nên cần bật **Cloud Scheduler API**: https://console.cloud.google.com/apis/library/cloudscheduler.googleapis.com?project=sisterhome . Nếu deploy báo thiếu quyền, thêm vai trò *Cloud Scheduler Admin* cho tài khoản dịch vụ deploy.

## Khách liên kết Telegram
Bot **không thể nhắn theo số điện thoại**: Telegram chỉ cho bot nhắn người đã mở bot và bấm Start một lần, và bot không tra được người dùng theo số điện thoại. Vì vậy hệ thống gợi ý khách liên kết ngay lúc dễ nhất: (1) màn hình “Đã gửi yêu cầu” sau khi đặt phòng hiện khung **Thông báo qua Telegram** với nút **Mở Telegram** đã tạo sẵn mã (khách bấm Start một lần là xong); (2) email “đã nhận yêu cầu” và “đã xác nhận” có dòng liên kết `…/account?tg=1` (mở trang Đặt phòng của tôi và tạo sẵn liên kết) cho khách chưa liên kết; (3) trang *Đặt phòng của tôi* có nút như trước. Đã liên kết thì các gợi ý tự ẩn. Cần kênh theo số điện thoại thì dùng SMS hoặc Zalo ZNS (dịch vụ trả phí).

Khách đăng nhập website → *Đặt phòng của tôi* → **Nhận thông báo qua Telegram** (mở bot với mã dùng một lần, 30 phút). Chat được lưu ở `tgGuests/{chatId}` (khác `tgChats` của nhân viên nên không nhận thông báo nội bộ). Khách nhận tin xác nhận/hủy/nhắc lịch, dùng `/cuatoi` để xem 5 đặt phòng gần nhất và `/huylienket` để ngừng nhận.

## Lệnh nhân viên bổ sung
- `/taodat PHÒNG NGÀY_NHẬN SỐ_ĐÊM SỐ_KHÁCH HỌ_TÊN ĐIỆN_THOẠI` — tạo đặt phòng **đã xác nhận** ngay trong chat (vd `/taodat P1 25/12 2 3 Nguyễn Văn A 0909123456`). Phòng gọi theo `P1`, `P2`… (gõ `/taodat` để xem bảng) hoặc một đoạn tên duy nhất. Giá theo bảng giá và cọc theo Giá & chính sách; bị từ chối nếu trùng lịch, quá sức chứa hoặc phòng đang tạm ngưng. Bổ sung hồ sơ khách trên trang quản trị trước khi nhận phòng.
- `/phongban` — các phòng đang bẩn/đang dọn, mỗi phòng một nút **Đã dọn xong**.
- `/baocao` — báo cáo trong ngày (nhận/trả phòng, doanh thu đã trả phòng, khách đến ngày mai chưa đủ cọc, yêu cầu chờ, phòng cần dọn). Hàm `tgDailyReport` tự gửi báo cáo này cho chủ/quản lý lúc 21:00.
