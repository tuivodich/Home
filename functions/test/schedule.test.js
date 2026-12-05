"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { plan, parseCfg, vnClock, DEFAULT_CFG } = require("../schedule");

// 2026-12-05 21:20 giờ Việt Nam = 14:20 UTC
const at = (hhmm, date = "2026-12-05") => new Date(`${date}T${hhmm}:00+07:00`);

test("vnClock đổi đúng múi giờ Việt Nam (UTC+7), kể cả qua nửa đêm", () => {
  assert.deepEqual(vnClock(new Date("2026-12-05T17:20:00Z")), { date: "2026-12-06", hour: 0, minute: 20 });
  assert.deepEqual(vnClock(new Date("2026-12-05T14:00:00Z")), { date: "2026-12-05", hour: 21, minute: 0 });
});

test("việc theo giờ chỉ chạy ở lần tick phút 20–29, đúng các giờ như các lịch riêng trước đây", () => {
  const names = (hhmm) => plan(at(hhmm), {}).hourly;
  assert.deepEqual(names("03:20"), ["ical"]);
  assert.deepEqual(names("06:20"), ["ical", "staffAlerts", "sweep"]);
  assert.deepEqual(names("08:20"), ["ical", "staffAlerts", "guestReminders"]);
  assert.deepEqual(names("21:20"), ["ical", "staffAlerts", "sweep"]);
  assert.deepEqual(names("21:25"), ["ical", "staffAlerts", "sweep"]); // Scheduler trễ vài phút vẫn chạy
  for (const m of ["00", "10", "30", "40", "50"]) assert.deepEqual(names(`12:${m}`), []);
  const all = Array.from({ length: 24 }, (_, h) => h).filter((h) => plan(at(`${String(h).padStart(2, "0")}:20`), {}).hourly.includes("sweep"));
  assert.deepEqual(all, [6, 9, 12, 15, 18, 21]);
});

test("báo cáo và tin nhắc việc theo cấu hình: mặc định 21:00, 08:00 và 18:00", () => {
  assert.deepEqual(DEFAULT_CFG.remindTimes, ["08:00", "18:00"]);
  assert.deepEqual(plan(at("20:50"), {}).timed, []);
  assert.deepEqual(plan(at("21:00"), {}).timed, [{ task: "dailyReport", key: "rpt_2026-12-05_21:00" }]);
  assert.deepEqual(plan(at("08:10"), {}).timed, [{ task: "reminders", key: "rem_2026-12-05_08:00" }]);
  assert.deepEqual(plan(at("18:30"), {}).timed.map((t) => t.task), ["reminders"]);
});

test("chạy bù tối đa 60 phút sau giờ đặt; quá thì bỏ", () => {
  assert.equal(plan(at("21:50"), {}).timed.length, 1);
  assert.equal(plan(at("22:00"), {}).timed.length, 0);
  assert.equal(plan(at("08:59"), {}).timed.length, 1);
});

test("chủ đổi giờ và tắt/bật", () => {
  const cfg = { reportEnabled: true, reportTime: "20:45", remindersEnabled: true, remindTimes: ["07:30", "12:00", "17:00"] };
  assert.deepEqual(plan(at("20:40"), cfg).timed, []);
  assert.deepEqual(plan(at("20:50"), cfg).timed, [{ task: "dailyReport", key: "rpt_2026-12-05_20:45" }]);
  assert.deepEqual(plan(at("12:10"), cfg).timed, [{ task: "reminders", key: "rem_2026-12-05_12:00" }]);
  assert.deepEqual(plan(at("22:00"), cfg).timed, []); // giờ cũ (21:00) không còn chạy
  assert.equal(plan(at("21:20"), { ...cfg, reportTime: "21:00" }).timed[0].key, "rpt_2026-12-05_21:00");
  assert.deepEqual(plan(at("20:50"), { ...cfg, reportEnabled: false }).timed, []);
  assert.deepEqual(plan(at("12:10"), { ...cfg, remindersEnabled: false }).timed, []);
  // tắt báo cáo/nhắc việc không ảnh hưởng việc theo giờ khác (tin nhắc cho khách, dọn đặt phòng treo…)
  assert.deepEqual(plan(at("08:20"), { reportEnabled: false, remindersEnabled: false }).hourly, ["ical", "staffAlerts", "guestReminders"]);
});

test("khóa mỗi (việc, ngày, giờ đặt): đổi giờ hoặc sang ngày khác thì khóa khác", () => {
  const a = plan(at("21:05"), {}).timed[0].key, b = plan(at("21:35"), {}).timed[0].key;
  assert.equal(a, b);
  assert.notEqual(a, plan(at("21:05", "2026-12-06"), {}).timed[0].key);
  assert.notEqual(a, plan(at("21:05"), { reportEnabled: true, reportTime: "20:30" }).timed[0].key);
});

test("parseCfg: giá trị sai dùng mặc định, giờ trùng gộp, tối đa 4 giờ nhắc", () => {
  assert.deepEqual(parseCfg(undefined), DEFAULT_CFG);
  const c = parseCfg({ reportTime: "25:00", reportEnabled: "yes", remindTimes: ["09:00", "09:00", "bad", "10:00", "11:00", "12:00", "13:00"], remindersEnabled: false });
  assert.equal(c.reportTime, "21:00"); assert.equal(c.reportEnabled, true); assert.equal(c.remindersEnabled, false);
  assert.deepEqual(c.remindTimes, ["09:00", "10:00", "11:00", "12:00"]);
  assert.deepEqual(parseCfg({ remindTimes: [] }).remindTimes, []); // danh sách rỗng hợp lệ = không nhắc giờ nào
});
