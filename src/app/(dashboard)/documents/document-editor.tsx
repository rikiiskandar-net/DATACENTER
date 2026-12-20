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
import { TableKit } from "@tiptap/extension-table";
import { saveDocument, getLatestDocumentRevision } from "./actions";
import { AltArrowLeftIcon } from "@solar-icons/react/linear/alt-arrow-left";
import { CheckCircleIcon } from "@solar-icons/react/linear/check-circle";
import { CloudUploadIcon } from "@solar-icons/react/linear/cloud-upload";

type Doc={id:string;title:string;content:Record<string,unknown>;updated_at:string;is_favorite:boolean;folder_id:string|null};
type SaveState="saved"|"saving"|"unsaved"|"error"|"conflict";

export function DocumentEditor({initialDocument}:{initialDocument:Doc}){
  const router=useRouter();
  const [title,setTitle]=useState(initialDocument.title);
  const [saveState,setSaveState]=useState<SaveState>("saved");
  const updatedAt=useRef(initialDocument.updated_at);
  const titleRef=useRef(title);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const pendingContent=useRef<Record<string,unknown>|null>(null);
  const saving=useRef(false);
  const savePromise=useRef<Promise<void>|null>(null);
  const saveFailed=useRef(false);
  const conflict=useRef(false);
  const saveNowRef=useRef<()=>Promise<void>>(async()=>{});
  const scheduleSave=useCallback(()=>{if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>void saveNowRef.current(),900)},[]);
  const editor=useEditor({
    extensions:[
      StarterKit,
      TextAlign.configure({types:["heading","paragraph"]}),
      Placeholder.configure({placeholder:"Start writing your thoughts... Type / for commands"}),
      TaskList,TaskItem.configure({nested:true}),
      TableKit.configure({ table: { resizable: true } }),
    ],
    content:initialDocument.content,
    immediatelyRender:false,
    onUpdate:({editor})=>{pendingContent.current=editor.getJSON() as Record<string,unknown>;setSaveState("unsaved");scheduleSave();},
  });
  const saveNow=useCallback(async()=>{
    if(conflict.current)return;

    // A manual Save/Done action must wait for an in-flight autosave and flush
    // edits made while that request was running.
    if(savePromise.current){
      await savePromise.current;
      if(pendingContent.current&&!conflict.current&&!saveFailed.current)await saveNowRef.current();
      return;
    }
    if(!pendingContent.current)return;

    const content=pendingContent.current;
    pendingContent.current=null;
    saving.current=true;
    saveFailed.current=false;
    setSaveState("saving");

    const operation=(async()=>{
      try{
        const result=await saveDocument({id:initialDocument.id,title:titleRef.current,content,expectedUpdatedAt:updatedAt.current});
        updatedAt.current=result.updatedAt;
        setSaveState(pendingContent.current?"unsaved":"saved");
      }catch(error){
        pendingContent.current=content;
        saveFailed.current=true;
        if(error instanceof Error&&error.message==="CONFLICT"){conflict.current=true;setSaveState("conflict");}
        else setSaveState("error");
      }finally{
        saving.current=false;
        savePromise.current=null;
        if(pendingContent.current&&!conflict.current&&!saveFailed.current)scheduleSave();
      }
    })();

    savePromise.current=operation;
    await operation;
  },[initialDocument.id,scheduleSave]);
  useEffect(()=>{ titleRef.current=title; },[title]);
  useEffect(()=>{ saveNowRef.current=saveNow; },[saveNow]);
  useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current)},[]);
  const changeTitle=(value:string)=>{setTitle(value);titleRef.current=value;setSaveState("unsaved");pendingContent.current=editor?editor.getJSON() as Record<string,unknown>:initialDocument.content;scheduleSave();};
  const run=(fn:()=>void)=>{if(editor){fn();editor.commands.focus();}};
  const stateLabel={saved:"All changes saved",saving:"Saving changes…",unsaved:"Unsaved changes",error:"Could not save · retry",conflict:"Conflict detected"}[saveState];
  const resolveConflict=async()=>{
    try{const latest=await getLatestDocumentRevision(initialDocument.id);updatedAt.current=latest.updatedAt;conflict.current=false;setSaveState("unsaved");await saveNowRef.current();}
    catch{setSaveState("error");}
  };
  const toolbar=(label:string,command:()=>void,active=false)=><button type="button" title={label} aria-label={label} className={active?"active":""} onClick={()=>run(command)}>{label==="Bold"?"B":label==="Italic"?"I":label==="Underline"?"U":label==="Strikethrough"?"S̶":label==="Bullet list"?"•":label==="Numbered list"?"1.":label==="Task list"?"☑":label==="Quote"?"❝":label==="Code block"?"</>":label==="Insert table"?"▦":label==="Undo"?"↶":label==="Redo"?"↷":label==="Align left"?"≡":label==="Align center"?"☰":label==="Align right"?"≣":"H"}</button>;
  return <main className="document-editor-page">
    <header className="document-editor-top"><Link href="/documents" className="document-back"><AltArrowLeftIcon size={18}/> Documents</Link><div className={`document-save-status ${saveState}`}>{saveState==="saved"?<CheckCircleIcon size={15}/>:saveState==="saving"?<CloudUploadIcon size={15}/>:null}{stateLabel}</div><button className="document-done" disabled={saveState==="saving"} onClick={async()=>{if(timer.current)clearTimeout(timer.current);await saveNowRef.current();if(!conflict.current&&pendingContent.current===null&&!saving.current&&!savePromise.current)router.push("/documents")}}>Done</button></header>
    <div className="document-editor-canvas">
      <div className="document-editor-heading"><div className="document-editor-eyebrow">DOCUMENT</div><input className="document-title-input" value={title} onChange={e=>changeTitle(e.target.value)} maxLength={180} aria-label="Document title" placeholder="Untitled document"/><div className="document-editor-subtitle">A quiet space for your ideas.</div></div>
      <div className="document-format-toolbar" role="toolbar" aria-label="Text formatting">
        {toolbar("Paragraph",()=>editor?.chain().focus().setParagraph().run())}<span className="toolbar-divider"/>
        {toolbar("Bold",()=>editor?.chain().focus().toggleBold().run(),!!editor?.isActive("bold"))}
        {toolbar("Italic",()=>editor?.chain().focus().toggleItalic().run(),!!editor?.isActive("italic"))}
        {toolbar("Underline",()=>editor?.chain().focus().toggleUnderline().run(),!!editor?.isActive("underline"))}
        {toolbar("Strikethrough",()=>editor?.chain().focus().toggleStrike().run(),!!editor?.isActive("strike"))}
        <span className="toolbar-divider"/>
        {toolbar("Bullet list",()=>editor?.chain().focus().toggleBulletList().run(),!!editor?.isActive("bulletList"))}
        {toolbar("Numbered list",()=>editor?.chain().focus().toggleOrderedList().run(),!!editor?.isActive("orderedList"))}
        {toolbar("Task list",()=>editor?.chain().focus().toggleTaskList().run(),!!editor?.isActive("taskList"))}
        <span className="toolbar-divider"/>
        {toolbar("Align left",()=>editor?.chain().focus().setTextAlign("left").run())}
        {toolbar("Align center",()=>editor?.chain().focus().setTextAlign("center").run())}
        {toolbar("Align right",()=>editor?.chain().focus().setTextAlign("right").run())}
        <span className="toolbar-divider"/>
        {toolbar("Quote",()=>editor?.chain().focus().toggleBlockquote().run(),!!editor?.isActive("blockquote"))}
        {toolbar("Code block",()=>editor?.chain().focus().toggleCodeBlock().run(),!!editor?.isActive("codeBlock"))}
        {toolbar("Insert table",()=>editor?.chain().focus().insertTable({rows:3,cols:3,withHeaderRow:true}).run())}
        <span className="toolbar-divider"/>
        {toolbar("Undo",()=>editor?.chain().focus().undo().run())}
        {toolbar("Redo",()=>editor?.chain().focus().redo().run())}
      </div>
      <section className="document-writing-surface"><EditorContent editor={editor}/></section>
      <div className="document-editor-footer"><span>DATACENTER DOCUMENTS</span><span>Private to your workspace</span></div>
      {saveState==="conflict"&&<div className="document-conflict" role="alert"><strong>Another session updated this document.</strong><span>Your local edits are preserved. You can explicitly overwrite the latest server version with this draft.</span><button onClick={()=>void resolveConflict()}>Overwrite with my draft</button></div>}
      {saveState==="error"&&<button className="document-retry" onClick={()=>void saveNowRef.current()}>Retry saving</button>}
    </div>
  </main>
}
