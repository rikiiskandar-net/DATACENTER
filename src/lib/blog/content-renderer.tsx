import Image from "next/image";
import type { ReactNode } from "react";
import { isOptimizableBlogImage } from "./public-data";

type Node={type?:string;text?:string;attrs?:Record<string,unknown>;marks?:{type?:string;attrs?:Record<string,unknown>}[];content?:Node[]};
const safeImage=(value:unknown)=>{if(typeof value!=="string")return null;try{const url=new URL(value);return url.protocol==="https:"?url.toString():null;}catch{return null;}};
const safeLink=(value:unknown)=>{if(typeof value!=="string")return null;try{const url=new URL(value);return ["https:","http:"].includes(url.protocol)?url.toString():null;}catch{return null;}};

function renderText(node:Node,key:string):ReactNode{
  let output:ReactNode=node.text??"";
  for(const mark of node.marks??[]){
    if(mark.type==="bold")output=<strong key={key}>{output}</strong>;
    else if(mark.type==="italic")output=<em key={key}>{output}</em>;
    else if(mark.type==="strike")output=<s key={key}>{output}</s>;
    else if(mark.type==="code")output=<code key={key}>{output}</code>;
    else if(mark.type==="link"){
      const href=safeLink(mark.attrs?.href);
      if(href)output=<a key={key} href={href} target="_blank" rel="noopener noreferrer">{output}</a>;
    }
  }
  return output;
}

function renderNode(node:Node,index:number,headingCounter:{value:number}):ReactNode{
  const key=`${node.type??"node"}-${index}`;
  const children=(node.content??[]).map((child,i)=>renderNode(child,i,headingCounter));
  switch(node.type){
    case "text":return renderText(node,key);
    case "paragraph":return <p key={key}>{children}</p>;
    case "heading":{const level=Math.min(4,Math.max(2,Number(node.attrs?.level)||2));const id="bagian-"+(++headingCounter.value);if(level===2)return <h2 id={id} key={key}>{children}</h2>;if(level===3)return <h3 id={id} key={key}>{children}</h3>;return <h4 id={id} key={key}>{children}</h4>;}
    case "bulletList":return <ul key={key}>{children}</ul>;
    case "orderedList":return <ol key={key}>{children}</ol>;
    case "listItem":return <li key={key}>{children}</li>;
    case "blockquote":return <blockquote key={key}>{children}</blockquote>;
    case "codeBlock":return <pre key={key}><code>{children}</code></pre>;
    case "horizontalRule":return <hr key={key}/>;
    case "hardBreak":return <br key={key}/>;
    case "image":{
      const src=safeImage(node.attrs?.src);if(!src)return null;
      const alt=typeof node.attrs?.alt==="string"?node.attrs.alt:"";
      return <figure key={key} className="blog-inline-image"><Image src={src} alt={alt} width={1200} height={675} unoptimized={!isOptimizableBlogImage(src)} sizes="(max-width: 760px) 100vw, 760px"/>{alt?<figcaption>{alt}</figcaption>:null}</figure>;
    }
    default:return <>{children}</>;
  }
}

export function BlogContent({content}:{content:Record<string,unknown>}){
  const nodes=Array.isArray(content.content)?content.content as Node[]:[];
  const headingCounter={value:0};
  return <div className="blog-prose">{nodes.map((node,index)=>renderNode(node,index,headingCounter))}</div>;
}
