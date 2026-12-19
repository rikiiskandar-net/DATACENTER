"use client";

import Link from "next/link";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { DataTable, type DataTableColumn } from "@/components/content/data-table";

export type ProjectRow = {
  id: string; name: string; slug: string; description: string | null;
  project_type: string; status: string; website_url: string | null;
  repository_url: string | null; accent_color: string; created_at: string;
  updated_at: string; environment_count: number;
};

export function ProjectsTable({ projects }: { projects: ProjectRow[] }) {
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const t = useTranslations("Projects");
  const common = useTranslations("Common");
  const locale = useLocale();
  const typeLabel = (value: string) => {
    const labels: Record<string,string> = {
      web_application:"typeWebApplication", website:"typeWebsite", api_backend:"typeApiBackend",
      ai_application:"typeAiApplication", experiment:"typeExperiment", other:"typeOther",
    };
    return t(labels[value] ?? "typeOther");
  };
  const statusLabel = (value: string) => t(value === "active" ? "statusActive" : value === "maintenance" ? "statusMaintenance" : "statusArchived");
  const columns: DataTableColumn<ProjectRow>[] = [
    { id:"project", header:t("name"), sortable:true, sortValue:r=>r.name, searchValue:r=>[r.name,r.slug,r.description??"",r.website_url??"",r.repository_url??""].join(" "), render:r=><div className="project-table-name"><Link href={"/projects/" + r.id}>{r.name}</Link><span>{r.slug}</span></div>, exportValue:r=>r.name },
    { id:"type", header:t("type"), sortable:true, sortValue:r=>r.project_type, render:r=>typeLabel(r.project_type), exportValue:r=>typeLabel(r.project_type) },
    { id:"status", header:common("status"), sortable:true, sortValue:r=>r.status, render:r=><span className="project-status"><span className={"project-status-dot " + r.status}/><Badge variant={r.status==="active"?"success":r.status==="maintenance"?"warning":"default"}>{statusLabel(r.status)}</Badge></span>, exportValue:r=>statusLabel(r.status) },
    { id:"environments", header:t("environments"), sortable:true, sortValue:r=>r.environment_count, render:r=>r.environment_count.toLocaleString(locale), exportValue:r=>r.environment_count },
    { id:"updated", header:t("updated"), sortable:true, sortValue:r=>r.updated_at, render:r=><time dateTime={r.updated_at}>{new Date(r.updated_at).toLocaleDateString(locale==="id"?"id-ID":"en-US",{dateStyle:"medium",timeZone:"Asia/Jakarta"})}</time>, exportValue:r=>r.updated_at },
    { id:"actions", header:t("actions"), render:r=><Link className="ui-button ui-button-outline ui-button-sm" href={"/projects/" + r.id}>{t("openProject")}</Link> },
  ];
  return <DataTable ariaLabel={t("registry")} rows={projects} columns={columns} getRowId={r=>r.id}
    searchPlaceholder={t("searchProjects")} emptyTitle={t("noProjects")} emptyDescription={t("noProjectsDescription")}
    filters={[
      { label:t("allStatuses"), value:status, onChange:setStatus, getValue:r=>r.status, options:[{label:t("allStatuses"),value:""},{label:t("statusActive"),value:"active"},{label:t("statusMaintenance"),value:"maintenance"},{label:t("statusArchived"),value:"archived"}] },
      { label:t("allTypes"), value:type, onChange:setType, getValue:r=>r.project_type, options:[{label:t("allTypes"),value:""},{label:t("typeWebApplication"),value:"web_application"},{label:t("typeWebsite"),value:"website"},{label:t("typeApiBackend"),value:"api_backend"},{label:t("typeAiApplication"),value:"ai_application"},{label:t("typeExperiment"),value:"experiment"},{label:t("typeOther"),value:"other"}] },
    ]} />;
}
