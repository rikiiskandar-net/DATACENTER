"use client";
import {useState} from "react";import {Badge} from "@/components/ui/badge";import {DataTable,type DataTableColumn} from "@/components/content/data-table";
type Log={id:string;actor_email:string|null;action:string;resource_type:string;resource_id:string|null;outcome:string;context:string;created_at:string};
export function AuditLogsTable({logs}:{logs:Log[]}){const [outcome,setOutcome]=useState("");const columns:DataTableColumn<Log>[]=[
{id:"time",header:"Time",sortable:true,sortValue:r=>r.created_at,render:r=><time className="audit-time" dateTime={r.created_at}>{new Date(r.created_at).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Jakarta"})}</time>},
{id:"actor",header:"Actor",sortable:true,sortValue:r=>r.actor_email||"System",searchValue:r=>r.actor_email||"System / unknown",render:r=>r.actor_email||"System / unknown"},
{id:"action",header:"Action",sortable:true,sortValue:r=>r.action,render:r=><code className="audit-action">{r.action}</code>},
{id:"resource",header:"Resource",sortable:true,sortValue:r=>r.resource_type,render:r=><div>{r.resource_type}{r.resource_id?<span className="audit-resource-id"> · {r.resource_id}</span>:null}</div>},
{id:"outcome",header:"Outcome",sortable:true,sortValue:r=>r.outcome,render:r=><Badge variant={r.outcome==="success"?"success":r.outcome==="denied"?"warning":"danger"}>{r.outcome}</Badge>},
{id:"context",header:"Context",searchValue:r=>r.context,render:r=><span className="audit-context">{r.context||"—"}</span>}];
return <DataTable ariaLabel="Audit event history" rows={logs} columns={columns} getRowId={r=>r.id} searchPlaceholder="Search actor, action, resource…" emptyTitle="No audit events found" emptyDescription="No events match the current search or outcome filter." filters={[{label:"Outcome",value:outcome,onChange:setOutcome,getValue:r=>r.outcome,options:[{label:"All outcomes",value:""},{label:"Success",value:"success"},{label:"Failure",value:"failure"},{label:"Denied",value:"denied"}]}]}/>;}
