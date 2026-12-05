"use strict";

/**
 * Các việc nền chạy theo giờ trong ngày, gộp vào MỘT lịch Cloud Scheduler mỗi giờ (hàm `tick`) thay vì mỗi việc một lịch riêng:
 * Google tính phí từ lịch thứ 4 trở đi (miễn phí 3 lịch mỗi tài khoản thanh toán), nên gộp giúp không bị tính phí Scheduler.
 * Giờ là giờ Việt Nam (0–23). Thuần tính toán để kiểm thử dễ.
 */
const TASKS = [
  { name: "ical", hours: (h) => true },                                       // nhập lịch iCal mỗi giờ
  { name: "staffAlerts", hours: (h) => h >= 5 && h <= 23 },                   // nhân viên chưa vào/ra ca: mỗi giờ 05:00–23:59
  { name: "sweep", hours: (h) => h >= 6 && h <= 21 && (h - 6) % 3 === 0 },    // dọn đặt phòng treo, kiểm giá, tin còn sót: 06, 09, 12, 15, 18, 21
  { name: "reminders", hours: (h) => h === 8 || h === 18 },                    // nhắc cọc, quá hạn, hồ sơ lưu trú, việc định kỳ, xin đánh giá
  { name: "dailyReport", hours: (h) => h === 21 },                             // báo cáo cuối ngày
];

/** Giờ hiện tại theo Việt Nam (0–23). */
const hourVN = (d) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "numeric", hourCycle: "h23" }).format(d));

/** Tên các việc cần chạy ở giờ `h` (giờ Việt Nam). */
const tasksForHour = (h) => TASKS.filter((t) => t.hours(h)).map((t) => t.name);

module.exports = { TASKS, hourVN, tasksForHour };
