"use client";
import {useTransition} from "react";
import {useRouter} from "next/navigation";
import {restorePortfolioRevision} from "../actions";
type Revision={id:string;content_id:string;title:string;slug:string;status:string;created_at:string};
export function RevisionList({items}:{items:Revision[]}){
 const [busy,start]=useTransition();const router=useRouter();
 function restore(item:Revision){if(!window.confirm(`Pulihkan versi sebelumnya dari “${item.title}”? Konten saat ini akan tersimpan sebagai revisi baru dan hasil pemulihan berstatus Draft.`))return;start(async()=>{try{await restorePortfolioRevision(item.id);router.refresh();}catch(e){window.alert(e instanceof Error?e.message:"Gagal memulihkan versi.");}});}
 return <div className="cms-list">{items.length?items.map(item=><article className="cms-item" key={item.id}><div className="cms-item-main"><span className="cms-status">{item.status} · revisi</span><h3>{item.title}</h3><p>/{item.slug}</p><small>{new Date(item.created_at).toLocaleString("id-ID")}</small></div><div className="cms-item-actions"><button disabled={busy} onClick={()=>restore(item)}>Pulihkan versi</button></div></article>):<div className="cms-empty"><strong>Belum ada riwayat perubahan</strong><p>Versi sebelumnya akan tersimpan otomatis saat konten diperbarui.</p></div>}</div>;
}