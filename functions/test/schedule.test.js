"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { tasksForHour, hourVN, TASKS } = require("../schedule");

test("gộp lịch: mỗi giờ đúng các việc như các lịch riêng trước đây", () => {
  const by = (name) => Array.from({ length: 24 }, (_, h) => h).filter((h) => tasksForHour(h).includes(name));
  assert.deepEqual(by("ical"), Array.from({ length: 24 }, (_, h) => h));
  assert.deepEqual(by("staffAlerts"), Array.from({ length: 19 }, (_, i) => i + 5));
  assert.deepEqual(by("sweep"), [6, 9, 12, 15, 18, 21]);
  assert.deepEqual(by("reminders"), [8, 18]);
  assert.deepEqual(by("dailyReport"), [21]);
  assert.equal(TASKS.length, 5);
});

test("ví dụ theo giờ", () => {
  assert.deepEqual(tasksForHour(3), ["ical"]);
  assert.deepEqual(tasksForHour(6), ["ical", "staffAlerts", "sweep"]);
  assert.deepEqual(tasksForHour(21), ["ical", "staffAlerts", "sweep", "dailyReport"]);
});

test("hourVN đổi đúng múi giờ Việt Nam (UTC+7)", () => {
  assert.equal(hourVN(new Date("2026-12-05T17:20:00Z")), 0);  // 00:20 ngày hôm sau
  assert.equal(hourVN(new Date("2026-12-05T01:20:00Z")), 8);
  assert.equal(hourVN(new Date("2026-12-05T14:00:00Z")), 21);
});
