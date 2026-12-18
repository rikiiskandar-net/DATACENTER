"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableHeader from "@tiptap/extension-table-header";
import TableCell from "@tiptap/extension-table-cell";
import { saveDocument, renameDocument } from "./actions";
import { AltArrowLeftIcon } from "@solar-icons/react/linear/alt-arrow-left";
import { CheckCircleIcon } from "@solar-icons/react/linear/check-circle";
import { CloudUploadIcon } from "@solar-icons/react/linear/cloud-upload";
import { TextBoldIcon } from "@solar-icons/react/bold/text-bold";
import { TextItalicIcon } from "@solar-icons/react/bold/text-italic";
import { TextUnderlineIcon } from "@solar-icons/react/bold/text-underline";
import { TextStrikeThroughIcon } from "@solar-icons/react/linear/text-cross";
import { ListIcon } from "@solar-icons/react/linear/list";
import { ListNumberedIcon } from "@solar-icons/react/linear/list-numbered";
import { TextHeadingIcon } from "@solar-icons/react/linear/text" ;
import { QuoteUpIcon } from "@solar-icons/react/linear/quote-up";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { TableIcon } from "@solar-icons/react/linear/table";
import { UndoLeftIcon } from "@solar-icons/react/linear/undo-left";
import { RedoRightIcon } from "@solar-icons/react/linear/redo-right";
import { AlignLeftIcon } from "@solar-icons/react/linear/align-left";
import { AlignCenterIcon } from "@solar-icons/react/linear/align-center";
import { AlignRightIcon } from "@solar-icons/react/linear/align-right";

type Doc={id:string;title:string;content:Record<string,unknown>;updated_at:string;is_favorite:boolean;folder_id:string|null};
type SaveState="saved"|"saving"|"unsaved"|"error"|"conflict";

export function DocumentEditor({initialDocument}:{initialDocument:Doc}){
  const router=useRouter();
  const [title,setTitle]=useState(initialDocument.title);
  const [saveState,setSaveState]=useState<SaveState>("saved");
  const updatedAt=useRef(initialDocument.updated_at);
  const titleRef=useRef(title); titleRef.current=title;
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const pendingContent=useRef<Record<string,unknown>|null>(null);
  const saving=useRef(false);
  const editor=useEditor({
    extensions:[
      StarterKit,
      TextAlign.configure({types:["heading","paragraph"]}),
      Placeholder.configure({placeholder:"Start writing your thoughts... Type / for commands"}),
      TaskList,TaskItem.configure({nested:true}),
      Table.configure({resizable:true}),TableRow,TableHeader,TableCell,
    ],
    content:initialDocument.content,
    immediatelyRender:false,
    onUpdate:({editor})=>{pendingContent.current=editor.getJSON() as Record<string,unknown>;setSaveState("unsaved");scheduleSave();},
  });
  const saveNow=useCallback(async()=>{
    if(!pendingContent.current||saving.current)return;
    const content=pendingContent.current;pendingContent.current=null;saving.current=true;setSaveState("saving");
    try{
      const result=await saveDocument({id:initialDocument.id,title:titleRef.current,content,expectedUpdatedAt:updatedAt.current});
      updatedAt.current=result.updatedAt;setSaveState(pendingContent.current?"unsaved":"saved");
    }catch(error){
      if(error instanceof Error&&error.message==="CONFLICT"){pendingContent.current=content;setSaveState("conflict");}
      else{pendingContent.current=content;setSaveState("error");}
    }finally{saving.current=false;if(pendingContent.current&&saveState!=="conflict")scheduleSave();}
  },[initialDocument.id]);
  const scheduleSave=useCallback(()=>{if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>void saveNow(),850)},[saveNow]);
  useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current)},[]);
  const changeTitle=(value:string)=>{setTitle(value);titleRef.current=value;setSaveState("unsaved");if(pendingContent.current)scheduleSave();else if(editor){pendingContent.current=editor.getJSON() as Record<string,unknown>;scheduleSave();}};
  const run=(fn:()=>void)=>{if(editor){fn();editor.commands.focus();}};
  const stateLabel={saved:"All changes saved",saving:"Saving changes…",unsaved:"Unsaved changes",error:"Could not save · retrying",conflict:"This document changed in another session"}[saveState];
  return <main className="document-editor-page">
    <header className="document-editor-top"><Link href="/documents" className="document-back"><AltArrowLeftIcon size={18}/> Documents</Link><div className={`document-save-status ${saveState}`}>{saveState==="saved"?<CheckCircleIcon size={15}/>:saveState==="saving"?<CloudUploadIcon size={15}/>:null}{stateLabel}</div><button className="document-done" onClick={()=>{if(timer.current)clearTimeout(timer.current);void saveNow().then(()=>router.push("/documents"))}}>Done</button></header>
    <div className="document-editor-canvas">
      <div className="document-editor-heading"><div className="document-editor-eyebrow">DOCUMENT</div><input className="document-title-input" value={title} onChange={e=>changeTitle(e.target.value)} maxLength={180} aria-label="Document title" placeholder="Untitled document"/><div className="document-editor-subtitle">A quiet space for your ideas.</div></div>
      <div className="document-format-toolbar" role="toolbar" aria-label="Text formatting">
        <button title="Paragraph" onClick={()=>run(()=>editor?.chain().focus().setParagraph().run())}><TextHeadingIcon size={17}/></button>
        <span className="toolbar-divider"/>
        <button title="Bold" onClick={()=>run(()=>editor?.chain().focus().toggleBold().run())} className={editor?.isActive("bold")?"active":""}><TextBoldIcon size={17}/></button>
        <button title="Italic" onClick={()=>run(()=>editor?.chain().focus().toggleItalic().run())}><TextItalicIcon size={17}/></button>
        <button title="Underline" onClick={()=>run(()=>editor?.chain().focus().toggleUnderline().run())}><TextUnderlineIcon size={17}/></button>
        <button title="Strikethrough" onClick={()=>run(()=>editor?.chain().focus().toggleStrike().run())}><TextStrikeThroughIcon size={17}/></button>
        <span className="toolbar-divider"/>
        <button title="Bullet list" onClick={()=>run(()=>editor?.chain().focus().toggleBulletList().run())}><ListIcon size={17}/></button>
        <button title="Numbered list" onClick={()=>run(()=>editor?.chain().focus().toggleOrderedList().run())}><ListNumberedIcon size={17}/></button>
        <button title="Task list" onClick={()=>run(()=>editor?.chain().focus().toggleTaskList().run())}>☑</button>
        <span className="toolbar-divider"/>
        <button title="Align left" onClick={()=>run(()=>editor?.chain().focus().setTextAlign("left").run())}><AlignLeftIcon size={17}/></button>
        <button title="Align center" onClick={()=>run(()=>editor?.chain().focus().setTextAlign("center").run())}><AlignCenterIcon size={17}/></button>
        <button title="Align right" onClick={()=>run(()=>editor?.chain().focus().setTextAlign("right").run())}><AlignRightIcon size={17}/></button>
        <span className="toolbar-divider"/>
        <button title="Quote" onClick={()=>run(()=>editor?.chain().focus().toggleBlockquote().run())}><QuoteUpIcon size={17}/></button>
        <button title="Code block" onClick={()=>run(()=>editor?.chain().focus().toggleCodeBlock().run())}><CodeIcon size={17}/></button>
        <button title="Insert table" onClick={()=>run(()=>editor?.chain().focus().insertTable({rows:3,cols:3,withHeaderRow:true}).run())}><TableIcon size={17}/></button>
        <span className="toolbar-divider"/>
        <button title="Undo" onClick={()=>run(()=>editor?.chain().focus().undo().run())}><UndoLeftIcon size={17}/></button>
        <button title="Redo" onClick={()=>run(()=>editor?.chain().focus().redo().run())}><RedoRightIcon size={17}/></button>
      </div>
      <section className="document-writing-surface"><EditorContent editor={editor}/></section>
      <div className="document-editor-footer"><span>DATACENTER DOCUMENTS</span><span>Private to your workspace</span></div>
      {saveState==="conflict"&&<div className="document-conflict" role="alert"><strong>Save conflict detected.</strong><span>Your local draft is preserved. Reloading could discard it, so copy your latest text before resolving this conflict.</span><button onClick={()=>{setSaveState("unsaved");updatedAt.current=new Date().toISOString();void saveNow()}}>Try saving again</button></div>}
      {saveState==="error"&&<button className="document-retry" onClick={()=>void saveNow()}>Retry saving</button>}
    </div>
  </main>
}
