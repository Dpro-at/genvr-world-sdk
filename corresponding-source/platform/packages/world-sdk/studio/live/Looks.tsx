import {useEffect,useRef,useState} from 'react';
import {Check,Palette,Bookmark,Image as ImageIcon,Globe,Gamepad2,Search,MessageCircle} from 'lucide-react';
import {art,asData,type Card,type Format} from './Stage';

export type Template={id:string;kit:string;name:string};
export type Choice={kit:string;name:string;template?:string;ink:string;world:string;picture:string};
type Props=Format & {catalog:Card[];looks:Template[];current?:string;close:()=>void;submit:(v:Choice,action:'make'|'ask'|'save'|'change')=>Promise<void>};
export function Looks({current,catalog,looks,mode,lang,close,submit}:Props){
 const ref=useRef<HTMLDialogElement>(null),file=useRef<HTMLInputElement>(null);
 useEffect(()=>{ref.current?.showModal()},[]);
 const [tab,setTab]=useState('Gaming'),[query,search]=useState(''),[name,title]=useState(''),[key,choose]=useState(current||'voxel');
 const [world,setWorld]=useState(''),[picture,setPicture]=useState(''),[ink,color]=useState('#b1eb62');
 const [busy,wait]=useState(false),[error,note]=useState(''),[saving,save]=useState(false);
 const own=looks.find(t=>t.id===key);
 const cards=current?(tab==='My looks'?looks:catalog.filter(c=>tab==='All 65'||c.group===tab).map(c=>({id:c.id,kit:c.id,name:c.names[lang]}))):
 ['voxel','pixel','fantasy','esports'].map(id=>({id,kit:id,name:catalog.find(c=>c.id===id)?.names[lang]||id}));
 async function go(action:Parameters<Props['submit']>[1]){
  if(busy)return;
  wait(true);note('');
  try{await submit({kit:own?.kit||key,name:name.trim(),...(own?{template:own.id}:{}),ink,world,picture},action);close()}
  catch{note('Could not finish. Your work is still here. Try again.');wait(false)}
 }
 async function upload(f?:File){
  if(!f)return;
  try{
   if(f.size>5000000||!/^image\/(webp|jpeg|png)$/.test(f.type))throw Error();
   const data=await asData(f),image=new Image();image.src=data;await image.decode();
   setPicture(data);setWorld('');note('');
  }catch{note('Choose a JPG, WebP or PNG up to 5 MB.')}
 }
 return <dialog className="ld-looks" ref={ref} onCancel={close} aria-label={current?'Change look':'Make a look for a game'}>
 <h2>{current?<Palette/>:<Gamepad2/>}{current?'Change look':'Make a look for a game'}</h2>
 <p>{current?'Your texts, names, platforms and pictures stay. Undo brings the old look back.':'Girru keeps it under My looks. Use it for every stream of this game.'}</p>
 {(!current||saving)&&<label>{saving?'Look name':'Game'}<input autoFocus maxLength={80} value={name} onChange={e=>title(e.target.value)}/></label>}
 {current?<div className="ld-actions">{['Gaming','My looks','All 65'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}<label><Search/><input placeholder="Search looks" value={query} onChange={e=>search(e.target.value)}/></label></div>:<h4>Start from</h4>}
 <div className="ld-choices">{cards.filter(c=>c.name.toLowerCase().includes(query.trim().toLowerCase())).map(c=><button key={c.id} aria-pressed={c.id===key} onClick={()=>choose(c.id)}><img alt="" src={art(c.kit,mode)}/>{c.name}</button>)}</div>
 {current&&tab==='My looks'&&!looks.length&&<p>No saved looks yet.</p>}
 {!current&&<>
 <h4>Background</h4>
 <div className="ld-actions">
 <button aria-pressed={!picture&&!world} onClick={()=>{setPicture('');setWorld('')}}><Check/>From the look</button>
 <button aria-pressed={!!picture} onClick={()=>file.current?.click()}><ImageIcon/>My picture</button>
 <input hidden type="file" accept="image/png,image/webp,image/jpeg" ref={file} onChange={e=>void upload(e.target.files?.[0])}/>
 <button aria-pressed={!!world} onClick={()=>{setPicture('');setWorld('voxel')}}><Globe/>GenVR world</button>
 {world&&<select aria-label="World" value={world} onChange={e=>setWorld(e.target.value)}>{['voxel','anime','realistic','blocky'].map(w=><option key={w}>{w}</option>)}</select>}
 </div>
 <h4>Colours</h4>
 <div className="ld-actions">{['#b1eb62','#ffb541','#53caff','#ff6761','#bf8eff'].map(c=><button className="ld-color" aria-label={c} key={c} style={{background:c}} aria-pressed={ink===c} onClick={()=>color(c)}/>)}
 <label>Own colour<input type="color" value={ink} onChange={e=>color(e.target.value)}/></label></div></>}
 {error&&<p role="alert">{error}</p>}
 <div className="ld-actions ld-bottom">
 {current?<button disabled={busy||(saving&&!name.trim())} onClick={()=>saving?void go('save'):save(true)}><Bookmark/>Save as my look</button>:<button disabled={busy||!name.trim()} onClick={()=>void go('ask')}><MessageCircle/>Ask Girru to make it</button>}
 <button disabled={busy} onClick={close}>Cancel</button>
 <button className="primary" disabled={busy||(!current&&!name.trim())} onClick={()=>void go(current?'change':'make')}><Check/>{current?'Use this look':'Make look'}</button>
 </div></dialog>
}
