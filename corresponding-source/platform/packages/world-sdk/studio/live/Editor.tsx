import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,Undo2,Redo2,Monitor,Camera,Image,Type,Layers,ChevronDown,Box,Settings2,Radio,Play,Users,Coffee,Flag,Shield,Pause,RefreshCw,Clapperboard,FileVideo,MessagesSquare,Clock,Target,Eye,PanelRight,SlidersHorizontal,UserRound,Keyboard} from 'lucide-react';
import {Stage,asData,asset,type Card,type Format,type Manifest,type Send} from './Stage';

const scenes={Starting:Play,Live:Radio,Guest:Users,Break:Coffee,Ending:Flag,Privacy:Shield};
const parts={backdrop:Image,screen:Monitor,game:Monitor,field:Monitor,camera:Camera,guest:Users,title:Type,chat:MessagesSquare,clock:Clock,goal:Target};
export type Design=Format & {scene:string;shape:string;hidden:string[];hideCamera:boolean;hideTicker:boolean;typeSize:number;alignment:string;ink:string;texts:Record<'en'|'ar',Record<string,string>>;camera:string;program:string;guest:string;backdrop:string};
export function initial(format:Format):Design{return {...format,typeSize:0,alignment:'center',ink:'',scene:'Live',shape:'Auto',hidden:[],hideCamera:false,hideTicker:false,texts:{ar:{},en:{}},camera:'',guest:'',backdrop:'',program:''}}
const worlds=['blocky','anime','voxel','realistic'],avatars=['robot','classic','human','anime-boy'];
const labels:Record<string,string>={screen:'Program',game:'Game',field:'Program',slot:'Chat & alerts',clock:'Timer',list:'List',keys:'Keyboard',metric:'Counter',live:'Live badge'};
type Props={kit:Card;start:Design;back:()=>void};
export function Editor({kit,start,back}:Props){
  const [history,setHistory]=useState({steps:[start],at:0});
  const design=history.steps[history.at]!;
  const [part,pick]=useState('scene'),[tools,setTools]=useState<[string,string][]>([]),[visible,setVisible]=useState<string[]>([]),[manifest,setManifest]=useState<Manifest>();
  const [error,setError]=useState(''),[note,setNote]=useState(''),[retry,setRetry]=useState(0),[paused,setPaused]=useState(false),[preview,setPreview]=useState(false);
  const [field,setField]=useState('title');
  const channel=useRef<Send | undefined>(undefined),stage=useRef<HTMLDivElement>(null);
  function edit(changes:Partial<Design>){
    setHistory(h=>{const steps=[...h.steps.slice(0,h.at+1),{...h.steps[h.at]!,...changes}].slice(-30);return {steps,at:steps.length-1}});
  }
  function move(delta:number){setHistory(h=>({...h,at:Math.max(0,Math.min(h.steps.length-1,h.at+delta))}))}
  const send=(value:string)=>channel.current?.({type:'cmd',value});
  const sync=()=>channel.current?.({type:'design',value:design});
  useEffect(()=>{sync()},[design]);
  useEffect(()=>{channel.current?.({type:'highlight',value:preview?'':part})},[part,preview]);
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(e.key==='Escape')setPreview(false);
      if((e.metaKey||e.ctrlKey)&&e.key==='z'&&!(e.target instanceof HTMLInputElement)){e.preventDefault();move(e.shiftKey?1:-1)}
    }
    window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)
  },[]);
  const {mode,lang,scene}=design;
  const source=part==='camera'||part==='guest'||part==='backdrop'?part:'program';
  const picture=async(blob:Blob)=>{
    if(!['image/webp','image/jpeg','image/png'].includes(blob.type)||blob.size>5000000)throw Error('Choose a JPG, WebP or PNG up to 5 MB.');
    const data=await asData(blob);edit({[source]:data});setNote('');
  };
  function choose(name:string,world:boolean){
    void asset(world?'/create/style-'+name+'.webp':'/bodies/'+name+'.webp',new AbortController().signal).then(r=>r.blob()).then(picture).catch(()=>setNote('Picture unavailable. Try another.'));
  }
  function select(key:string){
    if(manifest?.texts[key])setField(key);
    pick(key);
  }
  function text(value:string){
    edit({texts:{...design.texts,[lang]:{...design.texts[lang],[field]:value}}});
  }
  const format=<><label>Layout<select value={mode} onChange={e=>edit({mode:e.target.value as Format['mode']})}><option value="wide">Wide · 16:9</option><option value="tall">Tall · 9:16</option></select></label>
  <label>Language<select value={lang} onChange={e=>edit({lang:e.target.value as Format['lang']})}><option value="en">English</option><option value="ar">العربية</option></select></label></>;
  const photos=(world:boolean)=><details><summary>{world?<Box/>:<UserRound/>}{world?'GenVR world':'GenVR avatar'}</summary><div className="ld-photos">{(world?worlds:avatars).map(name=><button key={name} onClick={()=>choose(name,world)}><img alt="" src={world?'/create/style-'+name+'.webp':'/bodies/'+name+'.webp'}/>{name}</button>)}</div></details>;
  const photoPanel=<>{design[source]&&<img className="ld-current" src={design[source]} alt="Selected picture"/>}
    <button onClick={()=>edit({[source]:''})}><RefreshCw/>{source==='backdrop'?'Kit artwork':'Sample'}</button>
    {source==='backdrop'&&photos(true)}{photos(false)}
    <label className="ld-file"><Image/>Local picture<input type="file" accept="image/png,image/webp,image/jpeg" onChange={e=>{const file=e.target.files?.[0];if(file)void picture(file).catch(err=>setNote(err.message));e.target.value=''}}/></label>
    {source!=='backdrop'&&<><label className="ld-file"><FileVideo/>Choose local clip<input type="file" accept="video/*" onChange={e=>{const file=e.target.files?.[0];if(file){edit({[source]:'',scene:source==='guest'?'Guest':'Live'});channel.current?.({type:'clip',file,slot:source==='camera'?1:source==='guest'?2:0})}e.target.value=''}}/></label>
    <button onClick={()=>send('clear')}>Clear clips</button><button disabled>Devices · Later</button><button disabled>OBS · Later</button></>}
    {source==='camera'&&<><label>Shape<select value={design.shape} onChange={e=>edit({shape:e.target.value})}>{['Auto','Round','Portrait','Wide'].map(v=><option key={v}>{v}</option>)}</select></label>
    <button onClick={()=>edit({hideCamera:!design.hideCamera})}><Eye/>{design.hideCamera?'Show':'Hide'} camera</button></>}
  </>;
  const textPanel=manifest&&<>{format}<label>Text<select value={field} onChange={e=>setField(e.target.value)}>{Object.keys(manifest.texts).map(k=><option key={k}>{k}</option>)}</select></label>
    <input className="ld-edit" aria-label="Visible text" dir="auto" maxLength={field==='Question'?42:field==='live'?10:22} value={design.texts[lang][field]??manifest.texts[field]?.[lang==='ar'?1:0]??''} onChange={e=>text(e.target.value)}/>
        {field==='title'&&<><label>Title size<input type="range" min="0" max="60" step="2" value={design.typeSize} onChange={e=>edit({typeSize:Number(e.target.value)})}/></label>
    <label>Alignment<select value={design.alignment} onChange={e=>edit({alignment:e.target.value})}><option>center</option><option>start</option><option>end</option></select></label>
    <label>Title colour<input type="color" value={design.ink||'#ffffff'} onChange={e=>edit({ink:e.target.value})}/></label>
    <button onClick={()=>edit({ink:'',typeSize:0,alignment:'center'})}>Kit typography</button></>}
    <button onClick={()=>text(manifest.texts[field]?.[lang==='ar'?1:0]||'')}><RefreshCw/>Restore kit text</button></>;
  const names=[...new Set(['backdrop',...visible,'title','camera'])];
  const cueTools=tools.filter(([key])=>/^(cue\d|extra|chapter|key\d|input|auto)$/.test(key));
  const selectScene=(scene:string)=>{edit({scene});pick('scene')};
  return <div className={'liveDesk ld-editor'+(preview?' is-preview':'')}>
    <header><button onClick={back}><ArrowLeft/>Kits</button><b>{kit.names[lang]}</b>
      <button onClick={()=>move(-1)} disabled={!history.at} aria-label="Undo"><Undo2/></button><button aria-label="Redo" onClick={()=>move(1)} disabled={history.at===history.steps.length-1}><Redo2/></button>
      <button onClick={()=>setPreview(!preview)}><Play/>{preview?'Close preview':'Preview'}</button>
    </header>
    <div className="ld-work">
      <aside><button aria-pressed={part==='scene'} onClick={()=>pick('scene')}><Layers/>Scene</button>
        {names.map(key=>{const Icon=parts[key as keyof typeof parts]||SlidersHorizontal;return <button key={key} aria-pressed={key===part} onClick={()=>select(key)}><Icon/>{labels[key]||key}</button>})}
        <details><summary><Settings2/>Kit tools<ChevronDown/></summary>{cueTools.map(([key,name])=><button key={key} onClick={()=>send(key)}>{name}</button>)}
          {['game-dev','lab'].includes(kit.id)&&<input aria-label="Divider" type="range" min="5" max="95" onChange={e=>channel.current?.({type:'option',key:'divider',value:e.target.value})}/>}
          {kit.id==='ramadan'&&<input type="time" onChange={e=>channel.current?.({type:'option',key:'hostTime',value:e.target.value})}/>}
        </details>
      </aside>
      <section className="ld-canvas">
        <div className="ld-line"><b>{scene}</b><span>{mode==='wide'?'16:9':'9:16'}</span><small>Local preview · Muted</small></div>
        <div className="ld-fit"><div ref={stage} className={'ld-stage '+mode}>
          {!error&&<Stage key={retry} id={kit.id} mode={mode} lang={lang} scene={scene} onReady={(m,send)=>{channel.current=send;setManifest(m);sync();if(paused)send({type:'cmd',value:'pause'})}}
          onMessage={m=>{if(m.type==='pick')select(String(m.part));if(m.type==='layout'){setVisible(m.parts as string[]);setTools(m.tools as [string,string][]);if(scene==='Starting'&&m.scene==='Live')edit({scene:'Live'})}}}
          onError={()=>setError('The kit could not open.')}/>}
          {(!manifest||error)&&<div className="ld-wait">{error||'Opening kit…'}{error&&<button onClick={()=>{setError('');setRetry(x=>x+1)}}>Try again</button>}<button onClick={back}>Cancel</button></div>}
        </div></div>
        <div className="ld-line"><button onClick={()=>{send('pause');setPaused(!paused)}}>{paused?<Play/>:<Pause/>}{paused?'Resume':'Pause feed'}</button><button onClick={()=>send('replay')}><RefreshCw/>Replay</button></div>
        <div className="ld-scenes">{Object.entries(scenes).map(([name,Icon])=><button key={name} onClick={()=>selectScene(name)} aria-pressed={scene===name}><span className={'ld-thumb '+mode}><Stage id={kit.id} lang={lang} mode={mode} scene={name} thumb/></span><span className="ld-line"><Icon/>{name}</span></button>)}</div>
      </section>
      <aside className="ld-right"><h2><PanelRight/>Properties</h2><h3>{labels[part]||part}</h3>
        {part==='scene'?<>{format}<button onClick={()=>pick('backdrop')}><Image/>Backdrop</button><button onClick={()=>selectScene('Host')}><UserRound/>Host scene</button><button onClick={()=>selectScene('Game')}><Clapperboard/>Game scene</button>
          <button onClick={()=>edit({hideTicker:!design.hideTicker})}><Eye/>{design.hideTicker?'Show':'Hide'} ticker</button>
          {['chat','goal'].map(k=><button key={k} onClick={()=>edit({hidden:design.hidden.includes(k)?design.hidden.filter(x=>x!==k):[...design.hidden,k]})}><Eye/>{design.hidden.includes(k)?'Show':'Hide'} {k}</button>)}</>:
        ['camera','guest','backdrop','screen','game','field'].includes(part)?photoPanel:textPanel}
        {note&&<p role="status">{note}</p>}
      </aside>
    </div>
  </div>
}
