import { useEffect, useRef, useState } from "react";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useI18n } from "../i18n";
import { useAudit } from "../lib/audit";

interface Cfg { reportEnabled: boolean; reportTime: string; remindersEnabled: boolean; remindTimes: string[] }
const DEFAULT: Cfg = { reportEnabled: true, reportTime: "21:00", remindersEnabled: true, remindTimes: ["08:00", "18:00"] };
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Cài đặt → bật/tắt và đổi giờ báo cáo cuối ngày và tin nhắc việc của bot Telegram (chủ/quản lý). Máy chủ kiểm tra mỗi 10 phút. */
export default function BotScheduleSettings() {
  const { lang } = useI18n();
  const T = (vi: string, en: string) => (lang === "vi" ? vi : en);
  const audit = useAudit();
  const [saved, setSaved] = useState<Cfg>(DEFAULT);
  const [draft, setDraft] = useState<Cfg>(DEFAULT);
  const [loaded, setLoaded] = useState(false);
  const draftRef = useRef(DEFAULT), savedRef = useRef(DEFAULT);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => onSnapshot(doc(db, "settings", "botSchedule"), (s) => {
    const d = s.data();
    const c: Cfg = !d ? DEFAULT : {
      reportEnabled: d.reportEnabled !== false, reportTime: typeof d.reportTime === "string" && TIME_RE.test(d.reportTime) ? d.reportTime : DEFAULT.reportTime,
      remindersEnabled: d.remindersEnabled !== false, remindTimes: Array.isArray(d.remindTimes) ? d.remindTimes.filter((t: unknown): t is string => typeof t === "string" && TIME_RE.test(t)) : DEFAULT.remindTimes,
    };
    // Chỉ thay bản đang soạn khi người dùng chưa sửa gì so với bản đã lưu (không làm mất chữ đang gõ khi dữ liệu về muộn).
    const untouched = JSON.stringify(draftRef.current) === JSON.stringify(savedRef.current);
    savedRef.current = c; setSaved(c);
    if (untouched) { draftRef.current = c; setDraft(c); }
    setLoaded(true);
  }, () => setLoaded(true)), []);

  draftRef.current = draft;
  const dirty = JSON.stringify(saved) !== JSON.stringify(draft);
  const timesOk = TIME_RE.test(draft.reportTime) && draft.remindTimes.every((t) => TIME_RE.test(t));
  const dup = new Set(draft.remindTimes).size !== draft.remindTimes.length;
  const setTime = (i: number, v: string) => setDraft({ ...draft, remindTimes: draft.remindTimes.map((t, k) => (k === i ? v : t)) });
  const save = async () => {
    setMsg(""); setErr("");
    try {
      const clean = { ...draft, remindTimes: [...new Set(draft.remindTimes)].sort() };
      await setDoc(doc(db, "settings", "botSchedule"), clean);
      audit("settings.bot", `Báo cáo cuối ngày ${clean.reportEnabled ? `bật ${clean.reportTime}` : "tắt"}; tin nhắc việc ${clean.remindersEnabled ? `bật ${clean.remindTimes.join(", ") || "(không có giờ)"}` : "tắt"}`);
      setDraft(clean); setMsg(T("Đã lưu. Bot áp dụng trong vòng 10 phút.", "Saved. The bot applies it within 10 minutes."));
    } catch (e) { console.error("bot schedule", e); setErr(T("Không lưu được.", "Could not save.")); }
  };

  return (
    <div className="card" id="bot-schedule">
      <h3>{T("Báo cáo và nhắc việc qua Telegram", "Telegram reports and reminders")}</h3>
      <small>{T("Gửi cho chủ và quản lý đã liên kết Telegram. Giờ theo giờ Việt Nam; máy chủ kiểm tra mỗi 10 phút nên tin đến trong vòng 10 phút sau giờ đặt.", "Sent to owner and managers who linked Telegram. Times are Vietnam time; the server checks every 10 minutes, so messages arrive within 10 minutes after the set time.")}</small>
      <label className="check">
        <input type="checkbox" checked={draft.reportEnabled} disabled={!loaded} onChange={(e) => setDraft({ ...draft, reportEnabled: e.target.checked })} />
        <span>{T("Báo cáo cuối ngày (nhận/trả phòng, doanh thu, ngày mai, yêu cầu chờ, phòng cần dọn)", "End-of-day report (check-ins/outs, revenue, tomorrow, pending requests, rooms to clean)")}</span>
      </label>
      <label>{T("Giờ gửi báo cáo", "Report time")}
        <input type="time" value={draft.reportTime} disabled={!loaded || !draft.reportEnabled} onChange={(e) => setDraft({ ...draft, reportTime: e.target.value })} />
      </label>
      <label className="check">
        <input type="checkbox" checked={draft.remindersEnabled} disabled={!loaded} onChange={(e) => setDraft({ ...draft, remindersEnabled: e.target.checked })} />
        <span>{T("Tin nhắc việc (cọc chưa đủ, khách chưa đến hoặc quá hạn trả phòng, thiếu hồ sơ lưu trú, việc định kỳ đến hạn)", "Reminders (unpaid deposits, no-shows or overdue check-outs, missing residence records, due recurring tasks)")}</span>
      </label>
      {draft.remindTimes.map((t, i) => (
        <div className="row" key={i}>
          <label>{T("Giờ nhắc", "Reminder time")} {i + 1}<input type="time" value={t} disabled={!loaded || !draft.remindersEnabled} onChange={(e) => setTime(i, e.target.value)} /></label>
          <button type="button" className="ghost danger" disabled={!draft.remindersEnabled} onClick={() => setDraft({ ...draft, remindTimes: draft.remindTimes.filter((_, k) => k !== i) })}>{T("Xóa giờ", "Remove")}</button>
        </div>
      ))}
      {draft.remindTimes.length < 4 && <div><button type="button" className="ghost" disabled={!draft.remindersEnabled} onClick={() => setDraft({ ...draft, remindTimes: [...draft.remindTimes, "12:00"] })}>＋ {T("Thêm giờ nhắc", "Add reminder time")}</button></div>}
      <small>{T("Tin nhắc lịch nhận phòng và email xin đánh giá gửi cho khách vẫn chạy như cũ, không phụ thuộc cài đặt này.", "Guest-facing check-in reminders and review requests keep running as before and do not depend on this.")}</small>
      {dup && <p className="error">{T("Có hai giờ nhắc trùng nhau; hệ thống sẽ gộp lại khi lưu.", "Two reminder times are identical; they are merged when saving.")}</p>}
      <div className="rolebar">
        <button type="button" disabled={!dirty || !timesOk} onClick={save}>{T("Lưu lại", "Save")}</button>
        <button type="button" className="ghost" disabled={!dirty} onClick={() => { setDraft(saved); setMsg(""); setErr(""); }}>{T("Hủy bỏ", "Discard")}</button>
      </div>
      {msg && <p className="ok-msg" role="status">{msg}</p>}
      {err && <p className="error">{err}</p>}
    </div>
  );
}
