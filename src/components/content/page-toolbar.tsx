"use client";
import type {ReactNode} from "react";
import {useLocale,useTranslations} from "next-intl";
import {MagnifierIcon} from "@solar-icons/react/linear/magnifier";
import {CloseCircleIcon} from "@solar-icons/react/linear/close-circle";
export function PageToolbar({search,onSearchChange,searchPlaceholder,filters,actions,resultCount,selectedCount=0,onClearSelection}:{search:string;onSearchChange:(v:string)=>void;searchPlaceholder?:string;filters?:ReactNode;actions?:ReactNode;resultCount?:number;selectedCount?:number;onClearSelection?:()=>void}){
 const t=useTranslations("DataTable"),locale=useLocale();
 return <div className="dc-toolbar"><div className="dc-toolbar-main"><label className="dc-table-search"><MagnifierIcon size={17}/><span className="sr-only">{t("search")}</span><input value={search} onChange={event=>onSearchChange(event.target.value)} placeholder={searchPlaceholder??t("search")}/>{search?<button type="button" aria-label={t("clearSearch")} onClick={()=>onSearchChange("")}><CloseCircleIcon size={16}/></button>:null}</label>{filters?<div className="dc-toolbar-filters">{filters}</div>:null}</div><div className="dc-toolbar-meta">{selectedCount>0?<div className="dc-selection-summary"><strong>{selectedCount}</strong> {t("selected")} <button type="button" onClick={onClearSelection}>{t("clear")}</button></div>:null}{typeof resultCount==="number"?<span className="dc-result-count">{resultCount.toLocaleString(locale)} {t("records")}</span>:null}{actions?<div className="dc-toolbar-actions">{actions}</div>:null}</div></div>;
}
