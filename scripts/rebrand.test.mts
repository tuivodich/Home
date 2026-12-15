// node --experimental-strip-types --test scripts/rebrand.test.mts
import test from "node:test";
import assert from "node:assert/strict";
import { OLD_BRAND_NAMES, replaceDeep } from "../src/lib/rebrand.ts";

test("thay tên cũ ở mọi tầng, đếm số chỗ", () => {
  const doc = { vi: "Nhà Gỗ Homestay tôn trọng bạn. Liên hệ Nhà Gỗ Homestay.", en: "Nhà Gỗ Homestay respects you", items: [{ q: "Ở Nhà gỗ Homestay có bếp không?", a: "Có." }, { q: "Khác", a: "Nhà Gỗ Bảo Lộc sẵn sàng" }], n: 3, ok: true, none: null };
  const r = replaceDeep(doc, OLD_BRAND_NAMES, "Nhà Gỗ Bảo Lộc");
  assert.equal(r.changes, 4);
  assert.equal(r.value.vi, "Nhà Gỗ Bảo Lộc tôn trọng bạn. Liên hệ Nhà Gỗ Bảo Lộc.");
  assert.equal(r.value.items[0].q, "Ở Nhà Gỗ Bảo Lộc có bếp không?");
  assert.equal(r.value.items[1].a, "Nhà Gỗ Bảo Lộc sẵn sàng"); // đã đúng tên mới: giữ nguyên
  assert.deepEqual([r.value.n, r.value.ok, r.value.none], [3, true, null]);
  assert.equal(doc.vi.includes("Homestay"), true, "không sửa đối tượng gốc");
});

test("chạy lại không đổi gì thêm (idempotent) và giữ đối tượng đặc biệt", () => {
  const stamp = new Date("2026-12-15T00:00:00Z");
  const doc = { at: stamp, text: "Nhà Gỗ Homestay" };
  const a = replaceDeep(doc, OLD_BRAND_NAMES, "Nhà Gỗ Bảo Lộc");
  assert.equal(a.value.at, stamp);
  const b = replaceDeep(a.value, OLD_BRAND_NAMES, "Nhà Gỗ Bảo Lộc");
  assert.equal(b.changes, 0);
  assert.equal(replaceDeep("không có tên", OLD_BRAND_NAMES, "X").changes, 0);
});
