"use client";
import { useRef, useState, useTransition } from "react";
import { CloudIcon } from "@solar-icons/react/linear/cloud";
import { WidgetIcon } from "@solar-icons/react/linear/widget";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { createPortfolioMediaUpload, completePortfolioMediaUpload, listPortfolioMedia } from "./media-actions";

type Media = { id:string; file_name:string; mime_type:string; file_size:number; alt_text:string; created_at:string; url:string };
type Props = { label:string; value:string; aspect:"1:1"|"16:9"|"4:5"; onChange:(url:string)=>void };
const ratios:Record<Props["aspect"],number>={"1:1":1,"16:9":16/9,"4:5":4/5};
const MAX_FILE_SIZE = 8 * 1024 * 1024;
export function PortfolioImageField({label,value,aspect,onChange}:Props){
 const [file,setFile]=useState<File|null>(null);const [source,setSource]=useState("");const [position,setPosition]=useState({x:50,y:50});const [zoom,setZoom]=useState(1);const [open,setOpen]=useState(false);const [library,setLibrary]=useState<Media[]>([]);const [showLibrary,setShowLibrary]=useState(false);const [busy,startTransition]=useTransition();const inputRef=useRef<HTMLInputElement>(null);const stageRef=useRef<HTMLDivElement>(null);const drag=useRef<{x:number;y:number;px:number;py:number}|null>(null);
 const ratio=ratios[aspect];
 function choose(next:File|null){if(!next)return;if(!next.type.startsWith("image/")||next.size>MAX_FILE_SIZE){window.alert("Pilih gambar yang didukung dengan ukuran maksimal 8 MB.");return;}setFile(next);setSource(URL.createObjectURL(next));setPosition({x:50,y:50});setZoom(1);setOpen(true);}
 function closeCrop(){setOpen(false);if(source)URL.revokeObjectURL(source);setSource("");setFile(null);}
 function move(e:React.PointerEvent){if(!drag.current||!stageRef.current)return;const rect=stageRef.current.getBoundingClientRect();setPosition({x:Math.max(0,Math.min(100,drag.current.px+(e.clientX-drag.current.x)/rect.width*100)),y:Math.max(0,Math.min(100,drag.current.py+(e.clientY-drag.current.y)/rect.height*100))});}
 async function saveCrop(){
  if(!file||!source||busy)return;
  try{
   const img=new Image();img.src=source;await img.decode();
   const baseW=Math.min(img.naturalWidth,img.naturalHeight*ratio),baseH=baseW/ratio;
   const cropW=baseW/zoom,cropH=baseH/zoom;
   const maxX=img.naturalWidth-cropW,maxY=img.naturalHeight-cropH;
   const sx=maxX*(position.x/100),sy=maxY*(position.y/100);
   const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(cropW));canvas.height=Math.max(1,Math.round(cropH));
   const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Canvas tidak tersedia.");
   ctx.drawImage(img,sx,sy,cropW,cropH,0,0,canvas.width,canvas.height);
   const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("Gagal memproses gambar.")),"image/jpeg",.9));
   if(blob.size>MAX_FILE_SIZE)throw new Error("Hasil crop melebihi batas 8 MB.");
   startTransition(async()=>{
    try{
     const metadata={fileName:file.name.replace(/\.[^.]+$/,"")+"-crop.jpg",mimeType:"image/jpeg",fileSize:blob.size,altText:label};
     const signed=await createPortfolioMediaUpload(metadata);
     const supabase=createBrowserSupabaseClient();
     const {error:uploadError}=await supabase.storage.from("portfolio-media").uploadToSignedUrl(signed.path,signed.token,blob,{contentType:metadata.mimeType,cacheControl:"31536000"});
     if(uploadError)throw new Error("Upload ke Storage gagal. Silakan coba kembali.");
     const result=await completePortfolioMediaUpload({...metadata,path:signed.path});
     onChange(result.url);closeCrop();
    }catch(error){window.alert(error instanceof Error?error.message:"Upload gagal.");}
   });
  }catch(error){window.alert(error instanceof Error?error.message:"Gagal memproses gambar.");}
 }
 async function openMedia(){startTransition(async()=>{try{setLibrary(await listPortfolioMedia());setShowLibrary(true);}catch(error){window.alert(error instanceof Error?error.message:"Media Library gagal dimuat.");}});}
 return <div className="portfolio-image-field"><span>{label}</span><div className="portfolio-image-control">{value?<img src={value} alt={label}/>:<div className="portfolio-image-placeholder"><WidgetIcon size={23}/><small>Belum ada gambar</small></div>}<div className="portfolio-image-actions"><button type="button" onClick={()=>inputRef.current?.click()}><CloudIcon size={14}/> Upload & crop</button><button type="button" onClick={()=>void openMedia()}>Media Library</button>{value?<button type="button" className="is-remove" onClick={()=>onChange("")}>Hapus</button>:null}</div><input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden onChange={e=>{choose(e.target.files?.[0]??null);e.currentTarget.value="";}}/></div>
 {open?<div className="portfolio-crop-backdrop"><section className="portfolio-crop-modal" role="dialog" aria-modal="true" aria-label="Crop gambar"><header><div><b>Atur gambar</b><small>{aspect} · Geser gambar untuk mengatur framing</small></div><button type="button" onClick={closeCrop}>×</button></header><div ref={stageRef} className="portfolio-crop-stage" style={{aspectRatio:String(ratio)}} onPointerDown={e=>{drag.current={x:e.clientX,y:e.clientY,px:position.x,py:position.y};e.currentTarget.setPointerCapture(e.pointerId);}} onPointerMove={move} onPointerUp={()=>{drag.current=null;}}><img src={source} alt="Pratinjau crop" style={{objectPosition:position.x+"% "+position.y+"%",transform:"scale("+zoom+")"}}/><span className="portfolio-crop-grid"/></div><div className="portfolio-crop-controls"><label>Zoom <strong>{zoom.toFixed(1)}×</strong><input type="range" min="1" max="3" step=".05" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label><button type="button" onClick={()=>setPosition({x:50,y:50})}>Reset posisi</button></div><footer><button type="button" onClick={closeCrop}>Batal</button><button type="button" disabled={busy} onClick={()=>void saveCrop()}>{busy?"Mengunggah…":"Simpan hasil crop"}</button></footer></section></div>:null}
 {showLibrary?<div className="portfolio-crop-backdrop"><section className="portfolio-library-modal" role="dialog" aria-modal="true" aria-label="Pilih dari Media Library"><header><b>Pilih dari Media Library</b><button type="button" onClick={()=>setShowLibrary(false)}>×</button></header><div className="portfolio-library-grid">{library.map(item=><button type="button" key={item.id} onClick={()=>{onChange(item.url);setShowLibrary(false);}}><img src={item.url} alt={item.alt_text||item.file_name}/><small>{item.file_name}</small></button>)}{!library.length?<p>Belum ada gambar di Media Library.</p>:null}</div></section></div>:null}
 </div>;
}
