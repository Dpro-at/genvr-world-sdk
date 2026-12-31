import {useEffect, useRef, useState} from 'react';

export type Card = {id:string; names:Record<'ar'|'en',string>;group:string;cover:string};
export type Manifest = Card & {version:number; texts:Record<string,[string,string]>;kit:{keys:string[];action?:string};scenes:string[];events:Record<string,string>};
export type Format = {lang:'ar'|'en'; mode:'wide'|'tall'};
export type Message = {type:string;[key:string]:unknown};
export type Send = (message:Message)=>void;
export const art = (id:string,mode:string)=>'/live/'+id+'/'+mode+'.webp';
export async function asset(path:string,signal:AbortSignal){
  const res=await fetch(path,{signal,credentials:'omit',redirect:'error'});
  if(!res.ok) throw Error('Could not open '+path);
  return res;
}
export async function asData(blob:Blob):Promise<string>{
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result));
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
let shell:string|undefined;
export function Stage(props:Format & {
  id:string; scene?:string; onReady?:(manifest:Manifest,send:Send)=>void;
  onMessage?:(data:Message)=>void; onError?:()=>void;
}){
  const {id,mode,lang}=props;
  const latest=useRef(props); latest.current=props;
  const frame=useRef<HTMLIFrameElement>(null);
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    const controller=new AbortController(), {signal}=controller;
    const iframe=frame.current!;
    setReady(false);
    const send:Send=data=>{if(!signal.aborted)iframe.contentWindow?.postMessage({...data,channel:'live.v4'},'*')};
    const fail=()=>{if(!signal.aborted)latest.current.onError?.()};
    const timeout=setTimeout(fail,12000);
    async function open(){
      if(!/^[a-z0-9-]+$/.test(id))throw Error('Invalid kit');
      const [html,manifest,paint]=await Promise.all([
        shell??asset('/live/frame.html',signal).then(r=>r.text()),
        asset('/live/'+id+'/manifest.json',signal).then(r=>r.json()) as Promise<Manifest>,
        asset(art(id,mode),signal).then(r=>r.blob()).then(asData)
      ]);
      if(signal.aborted)return;
      if(manifest.id!==id||manifest.version!==4||!paint.startsWith('data:image/webp'))throw Error('Invalid local kit');
      shell=html;
      let sent=false;
      window.addEventListener('message',e=>{
        if(e.source!==iframe.contentWindow||e.data?.channel!=='live.v4')return;
        if(e.data.type==='boot'&&!sent){
          sent=true;
          send({type:'init',manifest,images:{[mode]:paint},lang,mode,scene:latest.current.scene||'Live',outputOnly:true});
        }else if(e.data.type==='ready'&&e.data.id===id){
          clearTimeout(timeout);setReady(true);latest.current.onReady?.(manifest,send);
        }else latest.current.onMessage?.(e.data);
      },{signal});
      iframe.srcdoc=html;
    }
    void open().catch(fail);
    return ()=>{clearTimeout(timeout);controller.abort()};
  },[id,mode,lang]);
  return <iframe ref={frame} data-ready={ready?id:undefined} title={'Preview '+id} sandbox="allow-scripts" referrerPolicy="no-referrer" style={{width:'100%',height:'100%',display:'block',border:0,opacity:ready?1:0}}/>;
}
