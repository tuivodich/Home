import { useEffect, useRef, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { tgGuestLink } from "../lib/telegram";
import { useG } from "../i18n/guest";

/**
 * Liên kết Telegram của khách: bot chỉ nhắn được cho người đã mở bot và bấm Start một lần, nên khách bấm nút một lần để nhận
 * xác nhận, nhắc lịch… ngay trên Telegram. `autoStart` tạo sẵn đường dẫn (khách chỉ cần một lần bấm “Mở Telegram”).
 * Đã liên kết thì `compact` không hiện gì, ngược lại hiện dòng “Đã liên kết”.
 */
export default function TelegramLink({ uid, autoStart = false, compact = false, className = "lp-panel lp-tg", id }: { uid: string; autoStart?: boolean; compact?: boolean; className?: string; id?: string }) {
  const G = useG();
  const [linked, setLinked] = useState<boolean | null>(null);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const started = useRef(false);
  useEffect(() => onSnapshot(query(collection(db, "tgGuests"), where("uid", "==", uid)), (s) => setLinked(!s.empty), () => setLinked(null)), [uid]);

  const make = async (quiet = false) => {
    setBusy(true); setErr("");
    try { setLink((await tgGuestLink()).link); } catch (ex) { console.error("tg link", ex); if (!quiet) setErr(G.tgFail); } finally { setBusy(false); }
  };
  useEffect(() => { if (autoStart && linked === false && !started.current) { started.current = true; void make(true); } }, [autoStart, linked]); // eslint-disable-line react-hooks/exhaustive-deps

  if (linked === null || (linked && compact)) return null;
  return (
    <div className={className} id={id}>
      {compact ? <strong>{G.tgTitle}</strong> : <h3>{G.tgTitle}</h3>}
      {linked ? <div className="lp-ok">✅ {G.tgLinked}</div> : (
        <>
          <div className="lp-muted lp-small">{compact ? G.tgOneTap : G.tgDesc}</div>
          <div>
            {link
              ? <a className="lp-btn primary sm" href={link} target="_blank" rel="noopener noreferrer">{G.tgOpen}</a>
              : <button type="button" className="lp-btn primary sm" disabled={busy} onClick={() => make()}>{G.tgBtn}</button>}
          </div>
          {err && <p className="lp-error">{err}</p>}
        </>
      )}
    </div>
  );
}
