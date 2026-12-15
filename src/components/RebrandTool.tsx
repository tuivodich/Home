import { useState } from "react";
import { collection, doc, getDoc, getDocs, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useI18n } from "../i18n";
import { useAudit } from "../lib/audit";
import { site } from "../lib/siteConfig";
import { OLD_BRAND_NAMES, replaceDeep } from "../lib/rebrand";

interface Change { path: string; patch: Record<string, unknown>; count: number }

/** Chủ: tìm và thay tên cũ ("Nhà Gỗ Homestay") bằng tên hiện tại trong dữ liệu đã lưu: nội dung trang, tên người gửi email, thông tin liên hệ, mô tả phòng. */
export default function RebrandTool() {
  const { lang } = useI18n();
  const T = (vi: string, en: string) => (lang === "vi" ? vi : en);
  const audit = useAudit();
  const [found, setFound] = useState<Change[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const scan = async () => {
    setBusy(true); setMsg(""); setErr(""); setFound(null);
    try {
      const out: Change[] = [];
      const consider = (path: string, data: Record<string, unknown>, only?: string[]) => {
        const patch: Record<string, unknown> = {}; let count = 0;
        for (const [k, v] of Object.entries(data)) {
          if (only && !only.includes(k)) continue;
          const r = replaceDeep(v, OLD_BRAND_NAMES, site.name);
          if (r.changes > 0) { patch[k] = r.value; count += r.changes; }
        }
        if (count > 0) out.push({ path, patch, count });
      };
      for (const c of ["pages", "rooms"]) (await getDocs(collection(db, c))).forEach((d) => consider(`${c}/${d.id}`, d.data()));
      for (const id of ["mail", "contact"]) { const s = await getDoc(doc(db, "settings", id)); if (s.exists()) consider(`settings/${id}`, s.data(), id === "mail" ? ["fromName"] : undefined); }
      setFound(out);
      if (out.length === 0) setMsg(T(`Không còn tên cũ trong dữ liệu. Tên hiện tại: “${site.name}”.`, `No old name left in the data. Current name: “${site.name}”.`));
    } catch (e) { console.error("rebrand scan", e); setErr(T("Không quét được dữ liệu.", "Could not scan the data.")); }
    finally { setBusy(false); }
  };

  const apply = async () => {
    if (!found || !confirm(T(`Thay tên cũ bằng “${site.name}” ở ${found.length} tài liệu?`, `Replace the old name with “${site.name}” in ${found.length} document(s)?`))) return;
    setBusy(true); setErr("");
    try {
      for (const c of found) { const [col, id] = c.path.split("/"); await updateDoc(doc(db, col, id), c.patch); }
      const total = found.reduce((s, c) => s + c.count, 0);
      audit("settings.brand", `Đổi tên thương hiệu trong dữ liệu sang “${site.name}”: ${total} chỗ, ${found.length} tài liệu (${found.map((c) => c.path).join(", ")})`.slice(0, 290));
      setMsg(T(`Đã cập nhật ${total} chỗ trong ${found.length} tài liệu.`, `Updated ${total} place(s) in ${found.length} document(s).`)); setFound(null);
    } catch (e) { console.error("rebrand apply", e); setErr(T("Không cập nhật được một số tài liệu. Hãy quét lại.", "Some documents could not be updated. Scan again.")); }
    finally { setBusy(false); }
  };

  return (
    <div className="card" id="rebrand">
      <h3>{T("Đổi tên thương hiệu trong dữ liệu (chỉ chủ)", "Rename the brand in stored data (owner only)")}</h3>
      <small>{T(`Tên hiện tại của website: “${site.name}”. Nếu nội dung trang Nội quy, Quyền riêng tư, Hỏi & Đáp, tên người gửi email hoặc mô tả phòng còn tên cũ “Nhà Gỗ Homestay”, bấm Kiểm tra để xem, rồi Áp dụng để thay.`, `The site's current name is “${site.name}”. If the House rules, Privacy, FAQ, email sender name or room descriptions still contain the old name “Nhà Gỗ Homestay”, press Check to preview, then Apply to replace.`)}</small>
      <div className="rolebar">
        <button type="button" className="ghost" disabled={busy} onClick={scan}>{T("Kiểm tra", "Check")}</button>
        {found && found.length > 0 && <button type="button" disabled={busy} onClick={apply}>{T("Áp dụng", "Apply")}</button>}
      </div>
      {found && found.length > 0 && <ul>{found.map((c) => <li key={c.path}><code>{c.path}</code>: {c.count} {T("chỗ", "place(s)")}</li>)}</ul>}
      {msg && <p className="ok-msg" role="status">{msg}</p>}
      {err && <p className="error">{err}</p>}
    </div>
  );
}
