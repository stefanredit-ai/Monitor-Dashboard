import { useRef, useState } from "react";
import { desktopApi } from "./api";
import { useReportWorkspace } from "./reportWorkspace";
import { loadWorkroomConfig } from "./workroom";

type Link = { label: string; url: string };
type Card = { id: string; title: string; source: string; text: string; sections: number[];
  links: Link[]; kind: "story" | "article" | "direction"; topic?: string; published?: string };
type Draft = { run_id: string; mode: string; items: Card[] };
const url = "https://caskauzffgfjxiwiexhf.supabase.co/functions/v1/bank-drafts";

export function BankDrafts({ token }: { token: string }) {
  const report = useReportWorkspace();
  const dialog = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<Draft | null>(null);
  const [message, setMessage] = useState("");
  const [section, setSection] = useState(0);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    dialog.current?.showModal();
    setData(null); setBusy(true); setMessage("Загрузка…");
    try {
      const cfg = loadWorkroomConfig();
      if (new URL(cfg.url).origin !== "https://kcmmnngcjfmyjzzczvko.supabase.co") throw Error();
      const response = await fetch(url, { headers: { Authorization: "Bearer " + token, "x-monitor-key": cfg.anonKey },
        cache: "no-store", redirect: "error", signal: AbortSignal.timeout(25000) });
      if (!response.ok) {
        setMessage([401,403].includes(response.status) ? "Проверьте вход и права администратора." : "Ошибка загрузки " + response.status);
        return;
      }
      const { draft } = await response.json();
      if (draft === null) { setMessage("В Bank-BB ещё нет черновиков."); return; }
      if (draft.schema !== "bank.draft.v1" || !Array.isArray(draft.items)) throw Error();
      setData(draft); setMessage("");
    } catch { setMessage("Не удалось получить выпуск Bank-BB. Проверьте подключение."); }
    finally { setBusy(false); }
  }
  const rows = (data?.items ?? []).filter(c => (!section || c.sections.includes(section)) &&
    [c.title,c.source,c.text,c.topic].join(" ").toLowerCase().includes(query.toLowerCase().trim()));
  const full = report.maxItems !== null && report.items.length >= report.maxItems;
  function add(c: Card) {
    const refs = c.links.map(l => l.label + " — " + l.url).join("\n");
    try {
      report.addManualItem({title:c.title, source:c.source, region:"", quality:"partial",
        text:c.text + (c.kind === "article" ? "" : "\n\n" + refs), url:c.links[0].url});
      setMessage("Материал добавлен в текущий обзор.");
    } catch { setMessage("Не удалось добавить материал."); }
  }
  return <>
    <button disabled={busy} onClick={() => void load()}>Банки</button>
    <dialog ref={dialog} style={{width:"min(850px,90vw)",maxHeight:"85vh",padding:24,color:"#17333a",background:"#fff",border:"1px solid #aac",borderRadius:12}}>
      <button style={{float:"right"}} onClick={() => dialog.current?.close()}>Закрыть</button>
      <h2>Bank-BB · Черновик</h2>
      {data && <><p>{data.run_id} · {data.mode === "reviewed" ? "После редактуры" : "Автоматический отбор"} · {rows.length} материалов</p>
        <p>Выбранные материалы попадут в обзор активного модуля. Перед экспортом проверьте текст.</p>
        <select aria-label="Раздел" value={section} onChange={e=>setSection(Number(e.target.value))}>
          {["Все разделы","Нацбанк","Банки Беларуси","Экспертные оценки","Мировые рынки"].map((t,i)=><option key={i} value={i}>{t}</option>)}
        </select> <input placeholder="Поиск по выпуску" value={query} onChange={e=>setQuery(e.target.value)}/>
      </>}
      <p role="status">{full ? "Достигнут лимит текущего обзора." : message}</p>
      {rows.map(c=>{
        const added=report.items.some(x=>x.url===c.links[0].url && x.title===c.title);
        return <article key={c.id} style={{borderTop:"1px solid #ccc",padding:"16px 0",whiteSpace:"normal"}}>
          <small>{c.sections.join(", ")} · {c.kind==="story"?"Сюжет":c.kind==="direction"?"Направление":c.source} {c.published?.slice(0,10)}</small>
          <h3>{c.title}</h3><p style={{whiteSpace:"pre-wrap"}}>{c.text}</p>
          {c.links.map((l,i)=><button key={i} style={{color:"#075c63",whiteSpace:"normal",textDecoration:"underline"}} onClick={()=>void desktopApi.openUrl(l.url).catch(()=>setMessage("Ссылка не открылась."))}>{l.label}</button>)}
          <button disabled={!report.ready || added || full} onClick={()=>add(c)}>{added?"В обзоре":"Добавить в обзор"}</button>
        </article>;
      })}
    </dialog>
  </>;
}
