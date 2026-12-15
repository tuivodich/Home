/** Tên thương hiệu cũ cần thay trong dữ liệu đã lưu (nội dung trang, tên người gửi email, liên hệ, mô tả phòng). */
export const OLD_BRAND_NAMES = ["Nhà Gỗ Homestay", "Nhà gỗ Homestay"];

const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && Object.getPrototypeOf(v) === Object.prototype;

/** Thay mọi chuỗi chứa tên cũ trong giá trị lồng nhau (chuỗi, mảng, đối tượng thường); đối tượng đặc biệt (thời gian Firestore…) giữ nguyên. Trả về số chỗ đã thay. */
export function replaceDeep<T>(value: T, names: string[], to: string): { value: T; changes: number } {
  let changes = 0;
  const walk = (v: unknown): unknown => {
    if (typeof v === "string") {
      let out = v;
      for (const n of names) if (out.includes(n)) { changes += out.split(n).length - 1; out = out.split(n).join(to); }
      return out;
    }
    if (Array.isArray(v)) return v.map(walk);
    if (isPlain(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  const next = walk(value) as T;
  return { value: next, changes };
}
