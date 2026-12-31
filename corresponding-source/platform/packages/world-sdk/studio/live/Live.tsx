import {studioTransactions} from '../../src/studio-db.js';
import {Editor,initial,type Design} from './Editor';
import {useEffect, useRef, useState} from 'react';
import {Ellipsis,Copy,Pencil,FolderOpen,FlaskConical,PanelLeft,Settings,Radio,Gamepad2,Clapperboard,Search,Languages,LayoutGrid,Bookmark,Newspaper,Mic,PenTool,GraduationCap,Snowflake,Leaf,SquarePlus,ArrowUpRight,Monitor,Smartphone,LoaderCircle,RefreshCw,X,ArrowLeft} from 'lucide-react';
import {Stage,asset,art,type Card,type Format} from './Stage';
import './live.css';

const groups={Gaming:Gamepad2,News:Newspaper,Talk:Mic,Create:PenTool,Learn:GraduationCap,Seasons:Snowflake,Arabic:Languages,Calm:Leaf};
type Saved={id:string;name:string;kit:string;design:Design};
const transaction=studioTransactions('genvr-local-studio-live');
type Props={importProject:()=>void;lab:()=>void;leave:(target:'games'|'films')=>void};
export function Live({leave,importProject,lab}:Props){
  const [sidebar,toggle]=useState(true),[settings,panel]=useState(false);
  const [catalog,setCatalog]=useState<Card[]>([]),[problem,setProblem]=useState(false),[retry,setRetry]=useState(0);
  const [lang,setLang]=useState<Format['lang']>(navigator.language.startsWith('ar')?'ar':'en'),[mode,setMode]=useState<Format['mode']>('wide');
  const [group,setGroup]=useState('All kits'),[query,setQuery]=useState(''),[hover,setHover]=useState('');
  const [selected,setSelected]=useState<Card|null>(null);
  const [saved,setSaved]=useState<Saved[]>([]),[current,setCurrent]=useState<Saved|null>(null);
  const [menu,menuFor]=useState<Saved|null>(null),[rename,setRename]=useState(false),[warning,warn]=useState('');
  useEffect(()=>{void transaction('readonly',s=>s.getAll()).then(setSaved).catch(()=>warn('Saved kits unavailable'))},[]);
  async function save(record:Saved){
    try{
      await transaction('readwrite',s=>s.put(record));
      setSaved(list=>[record,...list.filter(k=>k.id!==record.id)]);warn('');return true;
    }catch{warn('Local save failed. Check storage space.');return false}
  }
  const search=useRef<HTMLInputElement>(null);
  useEffect(()=>{
    const controller=new AbortController();
    setProblem(false);
    void asset('/live/catalog.json',controller.signal).then(r=>r.json()).then(data=>{
      if(!Array.isArray(data)||!data.length)throw Error('Missing catalog');
      setCatalog(data);
    }).catch(()=>{if(!controller.signal.aborted)setProblem(true)});
    return ()=>controller.abort();
  },[retry]);
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(!selected&&(e.ctrlKey||e.metaKey)&&e.key==='f'){e.preventDefault();search.current?.focus()}
    }
    window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key);
  },[selected]);
  const library=group==='Saved kits';
  const results=library?saved.flatMap(doc=>{
    const card=catalog.find(k=>k.id===doc.kit);
    return card&&doc.name.toLowerCase().includes(query.trim().toLowerCase())?[{...card,doc}]:[];
  }):catalog.filter(k=>(group==='All kits'||group===k.group)&&[k.names.en,k.names.ar,k.id,k.group].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  function peek(id:string){if(!matchMedia('(prefers-reduced-motion: reduce)').matches)setHover(id)}
  function navigate(e:React.KeyboardEvent<HTMLElement>){
    const target=e.target as HTMLElement;
    if(!['ArrowDown','ArrowUp'].includes(e.key)||!target.matches('button'))return;
    const container=target.closest('aside,.ld-grid');if(!container)return;
    const choices=Array.from(container.querySelectorAll<HTMLElement>('button:not(:disabled):not(.ld-mark)'));
    const columns=container.matches('aside')?1:getComputedStyle(container).gridTemplateColumns.split(' ').length;
    e.preventDefault();choices[choices.indexOf(target)+(e.key==='ArrowDown'?columns:-columns)]?.focus()
  }
  if(selected)return <Editor kit={selected} start={current?.design??initial({lang,mode})} name={current?.name||selected.names[lang]} onSave={async design=>{
    const record={id:current?.id||crypto.randomUUID(),kit:selected.id,name:current?.name||selected.names[lang],design};
    if(await save(record)){setCurrent(record);return true}return false
  }} back={()=>{setSelected(null);setCurrent(null)}}/>;
  return <div className="liveDesk" onKeyDown={navigate}>
    <header><div className="ld-line"><b>Genvr Studio</b><button aria-label="Import project" onClick={importProject}><FolderOpen/></button><button onClick={lab}><FlaskConical/>Motion lab</button></div><div className="ld-switch"><button onClick={()=>leave('games')}><Gamepad2/>Games</button><button onClick={()=>leave('films')}><Clapperboard/>Films</button><button aria-pressed="true"><Radio/>Live</button></div><div className="ld-line"><button aria-label="Panels" onClick={()=>toggle(!sidebar)}><PanelLeft/></button><button aria-label="Settings" onClick={()=>panel(!settings)}><Settings/></button></div></header>
    {settings&&<div className="ld-settings"><button onClick={()=>setLang(lang==='en'?'ar':'en')}><Languages/> {lang==='en'?'العربية':'English'}</button><button onClick={()=>setMode(mode==='wide'?'tall':'wide')}><Monitor/>Switch to {mode==='wide'?'tall':'wide'}</button></div>}
    <div className="ld-work">
      <aside hidden={!sidebar}>{Object.entries({'All kits':LayoutGrid,'Saved kits':Bookmark,...groups}).map(([name,Icon])=><div key={name}>{name==="Gaming"&&<h3>Groups</h3>}<button aria-pressed={group===name} onClick={()=>{setGroup(name);setQuery('');setHover('')}}><Icon/>{name}{name==='All kits'&&<small>{catalog.length}</small>}</button></div>)}</aside>
      <section>
        <div className="ld-bar"><h1>{group}</h1><label><Search/><input ref={search} type="search" value={query} placeholder="Search kits" aria-label="Search kits" onChange={e=>setQuery(e.target.value)}/></label>
          <div className="ld-switch"><button aria-pressed={mode==='wide'} onClick={()=>setMode('wide')}><Monitor/>Wide</button><button aria-pressed={mode==='tall'} onClick={()=>setMode('tall')}><Smartphone/>Tall</button></div>
          <label><Languages/><select value={lang} aria-label="Language" onChange={e=>setLang(e.target.value as Format['lang'])}><option value="en">English</option><option value="ar">العربية</option></select></label>
        </div>
        {problem?<div className="ld-center">The kit library couldn't open.<button onClick={()=>setRetry(r=>r+1)}><RefreshCw/>Try again</button></div>:!catalog.length?<div className="ld-center"><LoaderCircle/>Loading kits…</div>:!results.length?<div className="ld-center">{group==='Saved kits'&&!query?<><Bookmark/>Save a kit in the studio to find it here.<button className="primary" onClick={()=>setGroup('All kits')}>Browse kits</button></>:<><Search/>No kits found<button className="primary" onClick={()=>{setQuery('');search.current?.focus()}}><X/>Clear search</button></>}</div>:
        <div className={'ld-grid '+mode}>
          {group==='All kits'&&!query&&<button disabled className="ld-new"><SquarePlus/>Create your own<small>Later</small></button>}
          {results.map((k:Card & {doc?:Saved})=>{
            const key=k.doc?.id||k.id,marked=saved.some(d=>d.kit===k.id);
            return <div className="ld-tile" key={key}>
            <button className="ld-card" onMouseEnter={()=>peek(key)} onMouseLeave={()=>setHover('')} onFocus={()=>peek(key)} onBlur={()=>setHover('')} onClick={()=>{setHover('');setCurrent(k.doc??null);setSelected(k)}}>
              <span className="ld-pic"><img loading="lazy" src={art(k.id,mode)} alt=""/>{hover===key&&<Stage id={k.id} mode={mode} lang={lang} onReady={(_,send)=>{if(k.doc)send({type:'design',value:{...k.doc.design,mode,lang}})}}/>}</span>
              <span className="ld-caption"><b dir="auto">{k.doc?.name||k.names[lang]}</b><span className="ld-open"><ArrowUpRight/>Open</span></span>
            </button>
            <button className="ld-mark" aria-label={(library?'Manage ':marked?'View saved ':'Save ')+(k.doc?.name||k.names[lang])} onClick={()=>{
              if(k.doc){menuFor(k.doc);setRename(false)}
              else if(marked){setGroup('Saved kits');setQuery('')}
              else void save({id:crypto.randomUUID(),kit:k.id,name:k.names[lang],design:initial({lang,mode})})
            }}>{library?<Ellipsis/>:<Bookmark fill={marked?'currentColor':'none'}/>}</button></div>
          })}
        </div>}
      </section>
    </div>
    {menu&&<dialog className="ld-dialog" ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={()=>menuFor(null)}>
      <button aria-label="Close" onClick={()=>menuFor(null)}><X/></button>
      {rename?<form onSubmit={e=>{e.preventDefault();if(menu.name.trim())void save({...menu,name:menu.name.trim()}).then(ok=>{if(ok)menuFor(null)})}}>
        <label>Rename kit<input autoFocus maxLength={70} value={menu.name} onChange={e=>menuFor({...menu,name:e.target.value})}/></label>
        <button className="primary" disabled={!menu.name.trim()}>Rename</button></form>:<>
        <b>{menu.name}</b><button onClick={()=>setRename(true)}><Pencil/>Rename</button>
        <button onClick={()=>void save({...menu,id:crypto.randomUUID(),name:menu.name+' copy'}).then(ok=>{if(ok)menuFor(null)})}><Copy/>Duplicate</button>
        <button disabled><Copy/>Copy for OBS · Later</button></>}
        {warning}
    </dialog>}
    <footer>{warning}<Monitor/>Local Studio · Private preview</footer>
  </div>;
}
