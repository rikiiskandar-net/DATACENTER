"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createDocument, listDocuments, toggleFavorite, trashDocument, restoreDocument } from "./actions";
import { AddSquareIcon } from "@solar-icons/react/linear/add-square";
import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { StarIcon } from "@solar-icons/react/linear/star";
import { ClockCircleIcon } from "@solar-icons/react/linear/clock-circle";
import { TrashBin2Icon } from "@solar-icons/react/linear/trash-bin-2";
import { FolderIcon } from "@solar-icons/react/linear/folder";
import { WidgetIcon } from "@solar-icons/react/linear/widget";

type Doc = {id:string;title:string;plain_text:string;is_favorite:boolean;folder_id:string|null;created_at:string;updated_at:string;deleted_at:string|null};

export function DocumentsWorkspace({ initialDocuments }: { initialDocuments: Doc[] }) {
  const router = useRouter();
  const [docs,setDocs] = useState(initialDocuments);
  const [filter,setFilter] = useState<"all"|"favorites"|"recent"|"trash">("all");
  const [query,setQuery] = useState("");
  const [view,setView] = useState<"grid"|"list">("grid");
  const [pending,startTransition] = useTransition();
  const [error,setError] = useState("");
  const refreshRequest = useRef(0);
  const visible = useMemo(()=>docs.filter(d=>(filter==="trash"?!!d.deleted_at:!d.deleted_at) && (filter!=="favorites"||d.is_favorite) && (filter!=="recent"||true) && (d.title+" "+d.plain_text).toLowerCase().includes(query.toLowerCase())),[docs,filter,query]);
  const create = () => startTransition(async()=>{try{const doc=await createDocument();router.push(`/documents/${doc.id}`)}catch{setError("Could not create a document. Please try again.")}});
  const refresh = async (nextFilter: typeof filter) => {
    const requestId = ++refreshRequest.current;
    setFilter(nextFilter);
    setError("");
    try {
      const result = await listDocuments(nextFilter);
      // Ignore slower responses from an earlier filter click.
      if (requestId === refreshRequest.current) setDocs(result as Doc[]);
    } catch {
      if (requestId === refreshRequest.current) setError("Documents could not be refreshed.");
    }
  };
  const favorite = (doc:Doc) => startTransition(async()=>{try{await toggleFavorite(doc.id,!doc.is_favorite);setDocs(old=>old.map(d=>d.id===doc.id?{...d,is_favorite:!d.is_favorite}:d))}catch{setError("Favorite could not be updated.")}});
  const remove = (doc:Doc) => startTransition(async()=>{try{await trashDocument(doc.id);setDocs(old=>old.map(d=>d.id===doc.id?{...d,deleted_at:new Date().toISOString()}:d))}catch{setError("Document could not be moved to Trash.")}});
  const restore = (doc:Doc) => startTransition(async()=>{try{await restoreDocument(doc.id);setDocs(old=>old.map(d=>d.id===doc.id?{...d,deleted_at:null}:d))}catch{setError("Document could not be restored.")}});
  const nav=[{id:"all",label:"All documents",icon:FolderIcon},{id:"favorites",label:"Favorites",icon:StarIcon},{id:"recent",label:"Recently edited",icon:ClockCircleIcon},{id:"trash",label:"Trash",icon:TrashBin2Icon}] as const;
  return <main className="documents-page">
    <header className="documents-hero">
      <div><div className="documents-eyebrow">WORKSPACE / KNOWLEDGE</div><h1>Documents</h1><p>Your space to think, write, and keep important things organized.</p></div>
      <button className="documents-primary" onClick={create} disabled={pending}><AddSquareIcon size={18}/> New document</button>
    </header>
    <div className="documents-layout">
      <aside className="documents-nav" aria-label="Document views">
        <div className="documents-nav-label">LIBRARY</div>
        {nav.map(item=>{const Icon=item.icon;return <button key={item.id} className={filter===item.id?"documents-nav-item active":"documents-nav-item"} onClick={()=>void refresh(item.id)}><Icon size={17}/>{item.label}<span>{item.id==="all"?docs.filter(d=>!d.deleted_at).length:item.id==="favorites"?docs.filter(d=>d.is_favorite&&!d.deleted_at).length:item.id==="trash"?docs.filter(d=>!!d.deleted_at).length:""}</span></button>})}
        <div className="documents-nav-foot"><div className="documents-nav-label">YOUR SPACE</div><p>Folders and document templates are coming next.</p></div>
      </aside>
      <section className="documents-content">
        <div className="documents-toolbar">
          <div className="documents-search"><span aria-hidden="true" className="documents-search-glyph">⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search documents..." aria-label="Search documents"/></div>
          <div className="documents-view-toggle"><button aria-label="Grid view" className={view==="grid"?"selected":""} onClick={()=>setView("grid")}><WidgetIcon size={17}/></button><button aria-label="List view" className={view==="list"?"selected":""} onClick={()=>setView("list")}><span aria-hidden="true">☷</span></button></div>
        </div>
        {error&&<div className="documents-error" role="alert">{error}</div>}
        <div className="documents-section-heading"><div><h2>{nav.find(x=>x.id===filter)?.label}</h2><p>{visible.length} {visible.length===1?"document":"documents"}</p></div><span>Sorted by last edited</span></div>
        {visible.length===0?<div className="documents-empty"><div className="documents-empty-icon"><DocumentTextIcon size={27}/></div><h3>{query?"No matching documents":"Nothing here yet"}</h3><p>{query?"Try another title or keyword.":"Create your first document and let your ideas take shape."}</p>{!query&&filter!=="trash"&&<button className="documents-primary" onClick={create}><AddSquareIcon size={17}/> Create document</button>}</div>:
        <div className={view==="grid"?"documents-grid":"documents-list"}>
          {visible.map(doc=><article className="document-card" key={doc.id}>
            <div className="document-card-top"><span className="document-file-icon"><DocumentTextIcon size={20}/></span><div className="document-card-actions">{filter==="trash"?<button onClick={()=>restore(doc)} title="Restore document">Restore</button>:<button onClick={()=>favorite(doc)} aria-label={doc.is_favorite?"Remove favorite":"Add favorite"}><StarIcon size={16} className={doc.is_favorite?"is-favorite":""}/></button>}{filter!=="trash"&&<button onClick={()=>remove(doc)} aria-label="Move to trash"><TrashBin2Icon size={16}/></button>}</div></div>
            <Link href={filter==="trash"?"#":`/documents/${doc.id}`} className="document-card-link" onClick={e=>filter==="trash"&&e.preventDefault()}><h3>{doc.title}</h3><p>{doc.plain_text?.trim()||"Start writing something meaningful..."}</p></Link>
            <div className="document-card-meta"><span>{new Date(doc.updated_at).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})}</span><span>{doc.is_favorite&&!doc.deleted_at?"★ Favorite":""}</span></div>
          </article>)}
        </div>}
      </section>
    </div>
  </main>;
}
