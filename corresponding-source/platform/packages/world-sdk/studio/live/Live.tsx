import {useEffect, useRef, useState} from 'react';
import {Radio,Gamepad2,Clapperboard,Search,Languages,LayoutGrid,Bookmark,Newspaper,Mic,PenTool,GraduationCap,Snowflake,Leaf,SquarePlus,ArrowUpRight,Monitor,Smartphone,LoaderCircle,RefreshCw,X,ArrowLeft} from 'lucide-react';
import {Stage,asset,art,type Card,type Format} from './Stage';
import './live.css';

const groups={Gaming:Gamepad2,News:Newspaper,Talk:Mic,Create:PenTool,Learn:GraduationCap,Seasons:Snowflake,Arabic:Languages,Calm:Leaf};
type Props={leave:(target:'games'|'films')=>void};
export function Live({leave}:Props){
  const [catalog,setCatalog]=useState<Card[]>([]),[problem,setProblem]=useState(false),[retry,setRetry]=useState(0);
  const [lang,setLang]=useState<Format['lang']>(navigator.language.startsWith('ar')?'ar':'en'),[mode,setMode]=useState<Format['mode']>('wide');
  const [group,setGroup]=useState('All kits'),[query,setQuery]=useState(''),[hover,setHover]=useState('');
  const [selected,setSelected]=useState<Card|null>(null);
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
  const results=catalog.filter(k=>(group==='All kits'||group===k.group)&&[k.names.en,k.names.ar,k.id,k.group].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  function peek(id:string){if(!matchMedia('(prefers-reduced-motion: reduce)').matches)setHover(id)}
  if(selected)return <div className="liveDesk"><button onClick={()=>setSelected(null)}><ArrowLeft/>Kits</button><div className="ld-preview"><Stage id={selected.id} mode={mode} lang={lang}/></div></div>;
  return <div className="liveDesk">
    <header><b>Genvr Studio</b><div className="ld-switch"><button onClick={()=>leave('games')}><Gamepad2/>Games</button><button onClick={()=>leave('films')}><Clapperboard/>Films</button><button aria-pressed="true"><Radio/>Live</button></div><span/></header>
    <div className="ld-work">
      <aside>{Object.entries({'All kits':LayoutGrid,'Saved kits':Bookmark,...groups}).map(([name,Icon])=><button key={name} aria-pressed={group===name} onClick={()=>{setGroup(name);setQuery('');setHover('')}}><Icon/>{name}{name==='All kits'&&<small>{catalog.length}</small>}</button>)}</aside>
      <section>
        <div className="ld-bar"><h1>{group}</h1><label><Search/><input ref={search} type="search" value={query} placeholder="Search kits" aria-label="Search kits" onChange={e=>setQuery(e.target.value)}/></label>
          <div className="ld-switch"><button aria-pressed={mode==='wide'} onClick={()=>setMode('wide')}><Monitor/>Wide</button><button aria-pressed={mode==='tall'} onClick={()=>setMode('tall')}><Smartphone/>Tall</button></div>
          <label><Languages/><select value={lang} aria-label="Language" onChange={e=>setLang(e.target.value as Format['lang'])}><option value="en">English</option><option value="ar">العربية</option></select></label>
        </div>
        {problem?<div className="ld-center">The kit library couldn't open.<button onClick={()=>setRetry(r=>r+1)}><RefreshCw/>Try again</button></div>:!catalog.length?<div className="ld-center"><LoaderCircle/>Loading kits…</div>:!results.length?<div className="ld-center">{group==='Saved kits'&&!query?<><Bookmark/>Save a kit in the studio to find it here.<button className="primary" onClick={()=>setGroup('All kits')}>Browse kits</button></>:<><Search/>No kits found<button className="primary" onClick={()=>{setQuery('');search.current?.focus()}}><X/>Clear search</button></>}</div>:
        <div className={'ld-grid '+mode}>
          {group==='All kits'&&!query&&<button disabled className="ld-new"><SquarePlus/>Create your own<small>Later</small></button>}
          {results.map(k=><button key={k.id} className="ld-card" onMouseEnter={()=>peek(k.id)} onMouseLeave={()=>setHover('')} onFocus={()=>peek(k.id)} onBlur={()=>setHover('')} onClick={()=>{setHover('');setSelected(k)}}>
            <span className="ld-pic"><img loading="lazy" src={art(k.id,mode)} alt=""/>{hover===k.id&&<Stage id={k.id} mode={mode} lang={lang}/>}</span>
            <span className="ld-caption"><b dir="auto">{k.names[lang]}</b><ArrowUpRight/></span>
          </button>)}
        </div>}
      </section>
    </div>
    <footer><Monitor/>Local Studio · Private preview</footer>
  </div>;
}
