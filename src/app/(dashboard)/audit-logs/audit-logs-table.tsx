"use client";
import {useState} from "react";
import {useLocale,useTranslations} from "next-intl";
import {Badge} from "@/components/ui/badge";
import {DataTable,type DataTableColumn} from "@/components/content/data-table";
type Log={id:string;actor_email:string|null;action:string;resource_type:string;resource_id:string|null;outcome:string;context:string;created_at:string};
export function AuditLogsTable({logs}:{logs:Log[]}){
 const [outcome,setOutcome]=useState("");
 const t=useTranslations("Audit"),locale=useLocale();
 const columns:DataTableColumn<Log>[]=[
 {id:"time",header:t("time"),sortable:true,sortValue:row=>row.created_at,render:row=><time className="audit-time" dateTime={row.created_at}>{new Date(row.created_at).toLocaleString(locale==="id"?"id-ID":"en-US",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Jakarta"})}</time>},
 {id:"actor",header:t("actor"),sortable:true,sortValue:row=>row.actor_email||"System",searchValue:row=>row.actor_email||t("system"),render:row=>row.actor_email||t("system")},
 {id:"action",header:t("action"),sortable:true,sortValue:row=>row.action,render:row=><code className="audit-action">{row.action}</code>},
 {id:"resource",header:t("resource"),sortable:true,sortValue:row=>row.resource_type,render:row=><div>{row.resource_type}{row.resource_id?<span className="audit-resource-id"> · {row.resource_id}</span>:null}</div>},
 {id:"outcome",header:t("outcome"),sortable:true,sortValue:row=>row.outcome,render:row=><Badge variant={row.outcome==="success"?"success":row.outcome==="denied"?"warning":"danger"}>{row.outcome==="success"?t("success"):row.outcome==="denied"?t("denied"):t("failure")}</Badge>},
 {id:"context",header:t("context"),searchValue:row=>row.context,render:row=><span className="audit-context">{row.context||"—"}</span>}
 ];
 return <DataTable ariaLabel="Audit event history" rows={logs} columns={columns} getRowId={row=>row.id} searchPlaceholder={t("search")} emptyTitle={t("empty")} emptyDescription={t("emptyDescription")} filters={[{label:t("outcome"),value:outcome,onChange:setOutcome,getValue:row=>row.outcome,options:[{label:t("allOutcomes"),value:""},{label:t("success"),value:"success"},{label:t("failure"),value:"failure"},{label:t("denied"),value:"denied"}]}]}/>;
}
