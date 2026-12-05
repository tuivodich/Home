"use strict";

/**
 * Lịch việc nền. MỘT lịch Cloud Scheduler chạy hàm `tick` mỗi 10 phút; mỗi lần `plan()` quyết định việc nào đến hạn:
 * - Việc theo giờ (nhập iCal, cảnh báo ca, dọn đặt phòng treo, tin nhắc khách): chạy ở lần tick thuộc phút 20–29 của giờ.
 * - Việc theo giờ do chủ chọn (báo cáo cuối ngày, tin nhắc việc cho nhân viên): chạy khi đã đến giờ đặt và trong vòng 60 phút sau đó;
 *   mỗi (việc, ngày, giờ đặt) chỉ chạy một lần (khóa `key`, hàm tick ghi vào tgSent), nên lần tick nào bị lỡ vẫn được chạy bù ở lần sau.
 * Giờ là giờ Việt Nam. Thuần tính toán để kiểm thử dễ.
 */
const HOURLY = [
  { name: "ical", hours: () => true },                                       // nhập lịch iCal mỗi giờ
  { name: "staffAlerts", hours: (h) => h >= 5 && h <= 23 },                   // nhân viên chưa vào/ra ca: mỗi giờ 05:00–23:59
  { name: "sweep", hours: (h) => h >= 6 && h <= 21 && (h - 6) % 3 === 0 },    // dọn đặt phòng treo, kiểm giá, tin còn sót: 06, 09, 12, 15, 18, 21
  { name: "guestReminders", hours: (h) => h === 8 || h === 18 },              // tin nhắc lịch nhận phòng ngày mai và email xin đánh giá cho khách
];
const HOURLY_MINUTE_FROM = 20, HOURLY_MINUTE_TO = 29; // lần tick ở phút 20 (cho phép Scheduler trễ vài phút)
const CATCH_UP_MIN = 60;                               // đến giờ đặt rồi thì còn được chạy bù tối đa 60 phút

/** Cấu hình mặc định (khớp hành vi cũ): báo cáo 21:00, tin nhắc việc 08:00 và 18:00. */
const DEFAULT_CFG = { reportEnabled: true, reportTime: "21:00", remindersEnabled: true, remindTimes: ["08:00", "18:00"] };
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

/** Đọc `settings/botSchedule`; giá trị thiếu hoặc sai dùng mặc định. */
function parseCfg(d) {
  const o = d && typeof d === "object" ? d : {};
  const times = Array.isArray(o.remindTimes) ? [...new Set(o.remindTimes.filter((t) => typeof t === "string" && TIME_RE.test(t)))].sort().slice(0, 4) : null;
  return {
    reportEnabled: typeof o.reportEnabled === "boolean" ? o.reportEnabled : DEFAULT_CFG.reportEnabled,
    reportTime: typeof o.reportTime === "string" && TIME_RE.test(o.reportTime) ? o.reportTime : DEFAULT_CFG.reportTime,
    remindersEnabled: typeof o.remindersEnabled === "boolean" ? o.remindersEnabled : DEFAULT_CFG.remindersEnabled,
    remindTimes: times ?? DEFAULT_CFG.remindTimes,
  };
}

/** Ngày (yyyy-mm-dd), giờ và phút hiện tại theo giờ Việt Nam. */
function vnClock(d) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), minute: Number(p.minute) };
}

/** Việc cần chạy ở thời điểm `now`: { hourly: [tên], timed: [{ task: "dailyReport" | "reminders", key }] }. */
function plan(now, cfgRaw) {
  const cfg = parseCfg(cfgRaw);
  const { date, hour, minute } = vnClock(now);
  const nowMin = hour * 60 + minute;
  const hourly = minute >= HOURLY_MINUTE_FROM && minute <= HOURLY_MINUTE_TO ? HOURLY.filter((t) => t.hours(hour)).map((t) => t.name) : [];
  const timed = [];
  const due = (t) => nowMin >= toMin(t) && nowMin < toMin(t) + CATCH_UP_MIN;
  if (cfg.reportEnabled && due(cfg.reportTime)) timed.push({ task: "dailyReport", key: `rpt_${date}_${cfg.reportTime}` });
  if (cfg.remindersEnabled) for (const t of cfg.remindTimes) if (due(t)) timed.push({ task: "reminders", key: `rem_${date}_${t}` });
  return { hourly, timed };
}

module.exports = { HOURLY, DEFAULT_CFG, TIME_RE, parseCfg, vnClock, plan };
