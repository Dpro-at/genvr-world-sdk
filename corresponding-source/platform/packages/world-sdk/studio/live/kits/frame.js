/* Position maps of the first five kits. [x, y, width, height] in stream pixels.
   wide 1920x1080, tall 1080x1920 (nothing important below 1700).
   slot = the one place for question, alert or poll; it never covers a feed.
   A part name ending in * may lie on a feed. dir = language the map is drawn for; the other language mirrors x. */
const LAYOUTS = {
  code: { dir: 'ltr', shape: 'cut corners, two slanted stripes', wide: {
    live: [64, 40, 520, 64], task: [1040, 40, 816, 64], screen: [64, 120, 1376, 774],
    camera: [1464, 120, 392, 294], name: [1464, 426, 392, 84], slot: [1464, 534, 392, 360],
    tests: [64, 918, 900, 98], clock: [988, 918, 452, 98], goal: [1464, 918, 392, 98] }, tall: {
    live: [64, 120, 420, 64], clock: [716, 120, 300, 64], task: [64, 204, 952, 72], screen: [64, 296, 952, 884],
    tests: [64, 1200, 952, 110], camera: [64, 1330, 460, 284], name: [64, 1636, 460, 64], slot: [548, 1330, 468, 370] } },
  podcast: { dir: 'ltr', shape: 'thin gold circles on velvet', wide: {
    live: [64, 48, 360, 72], title: [1360, 48, 496, 72], camera: [120, 170, 560, 560], guest: [720, 170, 560, 560],
    name: [180, 750, 440, 88], guestname: [780, 750, 440, 88], chapters: [1360, 170, 496, 420], slot: [1360, 614, 496, 224],
    now: [64, 920, 1792, 96] }, tall: {
    live: [64, 120, 420, 64], camera: [160, 220, 760, 760], name: [240, 1000, 600, 90], slot: [64, 1120, 952, 300],
    guest: [64, 1450, 240, 240], chapters: [328, 1450, 688, 110], now: [328, 1580, 688, 110] } },
  arabic: { dir: 'rtl', shape: 'pointed arch with a gold line', wide: {
    live: [1496, 40, 360, 64], clock: [64, 40, 420, 64], camera: [1376, 120, 480, 640], name: [1376, 776, 480, 72],
    slot: [1012, 120, 340, 728], field: [64, 120, 924, 728], headline: [64, 868, 1792, 108], ticker: [0, 1000, 1920, 80] }, tall: {
    live: [596, 120, 420, 64], clock: [64, 120, 420, 64], camera: [190, 210, 700, 820], name: [290, 1050, 500, 72],
    headline: [64, 1146, 952, 200], slot: [64, 1370, 952, 220], ticker: [0, 1620, 1080, 80] } },
  shift: { dir: 'ltr', shape: 'hard angles, corner brackets', wide: {
    game: [0, 0, 1472, 828], 'live*': [64, 48, 300, 56], camera: [1496, 48, 360, 270], name: [1496, 330, 360, 64],
    chat: [1496, 414, 360, 414], score: [64, 852, 560, 164], lap: [648, 852, 500, 164], keys: [1172, 852, 300, 164],
    slot: [1496, 852, 360, 164] }, tall: {
    live: [64, 120, 420, 64], score: [508, 120, 508, 64], camera: [64, 204, 952, 520], 'name*': [88, 636, 460, 64],
    game: [0, 744, 1080, 608], lap: [64, 1376, 464, 110], keys: [552, 1376, 464, 110], slot: [64, 1506, 952, 194] } },
  ramadan: { dir: 'ltr', shape: 'wide centre arch, lanterns in the empty corners', wide: {
    live: [760, 32, 400, 64], camera: [448, 120, 1024, 760], slot: [64, 200, 352, 560], name: [64, 790, 352, 90],
    clock: [1504, 200, 352, 250], next: [1504, 480, 352, 280], alert: [1504, 790, 352, 90], goal: [448, 910, 1024, 84] }, tall: {
    live: [340, 120, 400, 64], camera: [64, 210, 952, 860], name: [240, 1090, 600, 84], clock: [64, 1198, 464, 130],
    next: [552, 1198, 464, 130], slot: [64, 1352, 952, 230], goal: [64, 1606, 952, 90] } }
};
if (typeof module !== 'undefined') module.exports = LAYOUTS;

;
// Display strings are independent of action IDs and host-authored content.
const localCopy={
 title:['Channel title','عنوان القناة'],live:['LIVE','مباشر'],chat:['Live chat','الدردشة'],goal:['Goal','الهدف'],
 Starting:['Starting soon','نبدأ بعد قليل'],Break:['Be right back','استراحة قصيرة'],Privacy:['Off camera','الخصوصية'],Ending:['Thank you','شكراً لكم'],
 subtitle:['See you soon','نلتقي قريباً'],Follow:['New follower','متابع جديد'],Subscribe:['New subscriber','اشتراك جديد'],Tip:['Tip · $5','دعم · ٥ دولار'],Question:['What comes next?','شنو الخطوة الجاية؟'],host:['Mohamed','محمد'],guest:['Sara','سارة']
}
const deckAR={Auto:'تلقائي',compare:'مقارنة',Motion:'متحرك',Light:'فاتح',Dark:'داكن',Off:'شفاف',pause:'إيقاف مؤقت',reset:'إعادة',load0:'فيديو البث',load1:'فيديو الكاميرا',load2:'فيديو الضيف',clear:'إزالة المقاطع',Live:'مباشر',Host:'المضيف',Guest:'الضيف',Game:'اللعبة',Starting:'البداية',Break:'استراحة',Privacy:'خصوصية',Ending:'النهاية',cam:'الكاميرا',ticker:'شريط الأخبار',chat:'الدردشة',goal:'الهدف',replay:'إعادة الدخول',Follow:'متابعة',Subscribe:'اشتراك',Tip:'دعم','Goal +10':'الهدف +١٠',Question:'سؤال','Vote A':'تصويت أ','Vote B':'تصويت ب',Clear:'مسح',auto:'تلقائي'}
const effectsAR={abbey:'إضاءة الشموع',berry:'إرسال قلب',petal:'تشغيل القطار',volt:'دفعة طاقة',lunar:'شهب',brut:'عكس الألوان',tea:'صب الشاي',ridge:'رسم المسار'}
const sessionCopy=new Map()
function readLocal(k){try{return localStorage.getItem(k)??sessionCopy.get(k)}catch{return sessionCopy.get(k)}}
function writeLocal(k,v){sessionCopy.set(k,v);if(window.parent!==window&&typeof notify==="function")notify("save",{k,v});try{localStorage.setItem(k,v);return true}catch{return false}}
const localeKey='studio.preview.locale'
function studioLang(){const l=readLocal(localeKey);return ['ar','en'].includes(l)?l:navigator.language.startsWith('ar')?'ar':'en'}
function hostCopy(b,a,getLang){
 const name=()=> 'studio.copy.v1.'+b.id+'.'+getLang()
 let current='',values={}
 const fields={...localCopy,title:[b.title,a.ar],...Object.fromEntries(b.keys.map((v,i)=>['cue'+i,[v,a.labels[i]]]))}
 if(b.id==='arabic')fields.cue0=['Baghdad','بغداد'],fields.cue1=['Basra','البصرة'],fields.cue2=['Mosul','الموصل']
 if(b.id==='code')Object.assign(fields,{before:['scene.fit(1)','scene.fit(1)'],after:['scene.fit(scale)','scene.fit(scale)'],taskText:['T-104 Fix failing tests','T-104 إصلاح الاختبارات']})
 fields.pollTitle=['Your pick?','شنو تختار؟']
 Object.assign(fields,roomText[b.id])
 {
 delete fields.subtitle
 Object.assign(fields,{BreakNote:['Back in five minutes','أرجع بعد خمس دقائق'],PrivacyNote:['Thanks for waiting','شكراً لانتظاركم'],EndingNote:['See you next time','نلتقي بالبث القادم']})
 }
 if(b.texts)Object.assign(fields,b.texts)
 function load(){if(name()!==current){current=name();try{values=JSON.parse(readLocal(current)||'{}')||{}}catch{values={}}}}
 const base=k=>fields[k][Number(getLang()==='ar')]
 const raw=k=>{if(window.prefs?.texts?.[getLang()]?.[k])return window.prefs.texts[getLang()][k];load();return typeof values[k]==='string'&&values[k].trim()?values[k]:base(k)}
 const html=k=>esc(raw(k))
 function mount(root,refresh){
 const panel=document.createElement('details');panel.className='textEdit';root.prepend(panel)
 function paint(){
 const ar=getLang()==='ar';load();panel.dir=ar?'rtl':'ltr'
 panel.innerHTML='<summary>'+(ar?'تعديل نصوص البث':'Edit stream text')+'</summary><div></div><button type="button">'+(ar?'حفظ':'Save')+'</button> <button type="button">'+(ar?'النصوص الأصلية':'Defaults')+'</button><output></output>'
 for(const k in fields){
 let label=document.createElement('label'),el=document.createElement('input')
 label.textContent=(k==='title'?localCopy.title[+ar]:base(k));el.dir='auto';el.maxLength=k==='Question'?42:k==='live'?10:22;el.value=raw(k);el.dataset.field=k;label.append(el);panel.querySelector('div').append(label)
 }
 panel.querySelectorAll('button').forEach((button,i)=>button.onclick=()=>{
 const next={}
 if(!i)for(const el of panel.querySelectorAll('input')){const v=el.value.trim(),k=el.dataset.field;if(v&&v!==base(k))next[k]=v}
 values=next
 const saved=writeLocal(current,JSON.stringify(next));paint();refresh()
 panel.querySelector('output').textContent=saved?(ar?'محفوظ محلياً':'Saved locally'):(ar?'لهذه الجلسة فقط':'Session only')
 })
 }
 paint();return paint
 }
 return {raw,html,mount,fields}
}

;
const brands={"y":["YouTube","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" fill=\"currentColor\" viewBox=\"0 0 24 24\"><title>YouTube</title><path d=\"M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z\"></path></svg>"],"w":["Twitch","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" fill=\"currentColor\" viewBox=\"0 0 24 24\"><title>Twitch</title><path d=\"M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z\"></path></svg>"],"k":["KICK","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" fill=\"currentColor\" viewBox=\"0 0 24 24\"><title>Kick</title><path d=\"M1.333 0h8v5.333H12V2.667h2.667V0h8v8H20v2.667h-2.667v2.666H20V16h2.667v8h-8v-2.667H12v-2.666H9.333V24h-8Z\"></path></svg>"],"f":["Facebook","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" fill=\"currentColor\" viewBox=\"0 0 24 24\"><title>Facebook</title><path d=\"M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z\"></path></svg>"],"i":["Instagram","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" fill=\"currentColor\" viewBox=\"0 0 24 24\"><title>Instagram</title><path d=\"M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077\"></path></svg>"],"t":["TikTok","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" fill=\"currentColor\" viewBox=\"0 0 24 24\"><title>TikTok</title><path d=\"M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z\"></path></svg>"]},boards=[{"id":"game-dev","title":"Game Developer","wide":"Build over profiler with inspector inset","portrait":"Build then one metric","tools":"frame time, version","channels":"ywkt","group":"Gaming"},{"id":"cyberpunk","title":"Night Circuit","wide":"Panorama with vertical telemetry left","portrait":"Thin top telemetry","tools":"ping, streak","channels":"ywt","group":"Gaming"},{"id":"esports","title":"Arena","wide":"Teams flanking match clock","portrait":"Compact score over action","tools":"rounds, team score","channels":"ywkt","group":"Gaming"},{"id":"pixel","title":"Pixel World","wide":"Side scroller above inventory","portrait":"Game above pixel map","tools":"lives, collectibles","channels":"ywt","group":"Gaming"},{"id":"speedrun","title":"Split Time","wide":"Tall split list beside game","portrait":"Current split only below feed","tools":"PB, timer, delta","channels":"ywk","group":"Gaming"},{"id":"retro","title":"Retro Desktop","wide":"Overlapping desktop windows","portrait":"One active window","tools":"taskbar, queue","channels":"yw","group":"Gaming"},{"id":"voxel","title":"Block Valley","wide":"Isometric build beside materials shelf","portrait":"Build over hotbar","tools":"material counts, objective","channels":"ywkt","group":"Gaming"},{"id":"code","title":"Code Studio","wide":"Editor with test panel below","portrait":"Diff hunk above result","tools":"pass count, task","channels":"yw","group":"Studio"},{"id":"terminal","title":"Terminal","wide":"Console and tiny prompt footer","portrait":"Reflow commands with safe wrap","tools":"command label, exit state","channels":"yw","group":"Studio"},{"id":"lab","title":"AI Laboratory","wide":"Input and result separated by draggable divider","portrait":"Input summary above result","tools":"run stage, comparison","channels":"yw","group":"Studio"},{"id":"pearl","title":"Pearl Minimal","wide":"Centered product on airy stage","portrait":"Single product and short caption","tools":"chapter, Q&A","channels":"yit","group":"Studio"},{"id":"modeling","title":"3D Workshop","wide":"Viewport beside material swatches","portrait":"Turntable over swatch wheel","tools":"poly count, render progress","channels":"yw","group":"Studio"},{"id":"startup","title":"Launch Day","wide":"Pitch deck with presenter cutaway","portrait":"One statistic per view","tools":"countdown, questions","channels":"yf","group":"Studio"},{"id":"breaking","title":"Breaking News","wide":"Full location with bottom bulletin","portrait":"Location under fixed time bar","tools":"verified source, time","channels":"yft","group":"News"},{"id":"arabic","title":"Arabic News","wide":"Right anchor and RTL story rail","portrait":"One RTL headline below anchor","tools":"RTL ticker, location","channels":"yft","group":"News"},{"id":"markets","title":"Market Desk","wide":"Main chart over quote band","portrait":"One instrument and timestamp","tools":"delay, source, change","channels":"yf","group":"News"},{"id":"weather","title":"Weather Studio","wide":"Map with city column","portrait":"Regional crop and forecast row","tools":"units, time, source","channels":"yft","group":"News"},{"id":"documentary","title":"Field Notes","wide":"Full footage with marginal notes","portrait":"Portrait footage with footnote","tools":"chapter, location","channels":"yf","group":"News"},{"id":"sports","title":"Sports TV","wide":"Wide action with upper score bug","portrait":"Two team rows above replay","tools":"score, replay flag","channels":"yfwt","group":"News"},{"id":"elections","title":"Results Desk","wide":"Map with seats arc at side","portrait":"Seats above district detail","tools":"source, reporting percentage","channels":"yf","group":"News"},{"id":"podcast","title":"Velvet Podcast","wide":"Two circular studio feeds on dark stage","portrait":"Active speaker above quote","tools":"speaker, chapter","channels":"ywfi","group":"Talk"},{"id":"coffee","title":"Coffee Talk","wide":"Host beside pinned letter","portrait":"Question card under host","tools":"question, queue","channels":"yit","group":"Talk"},{"id":"debate","title":"Debate","wide":"Equal opposing feeds around clock","portrait":"Stack equal speakers","tools":"speaking time, topic","channels":"yf","group":"Talk"},{"id":"late","title":"Late Night","wide":"Host foreground with guest window in skyline","portrait":"Guest replaces skyline","tools":"guest, segment","channels":"ywt","group":"Talk"},{"id":"whiteboard","title":"Whiteboard","wide":"Full canvas with tools gutter","portrait":"Zoom to active drawing","tools":"step, pointer","channels":"yf","group":"Learn"},{"id":"anime","title":"Anime Studio","wide":"Drawing and reference over timeline","portrait":"Artwork above exposure strip","tools":"frame, onion skin indicator","channels":"ywi","group":"Learn"},{"id":"art","title":"Atelier","wide":"Overhead canvas surrounded by palette","portrait":"Brush detail above palette","tools":"brush, swatch","channels":"ywti","group":"Learn"},{"id":"cooking","title":"Recipe Live","wide":"Overhead worktop beside ingredients","portrait":"Pan closeup over current step","tools":"quantity, timer, allergens","channels":"yfit","group":"Learn"},{"id":"course","title":"Online Course","wide":"Slides above progress ruler","portrait":"One diagram and quiz","tools":"quiz, lesson","channels":"yf","group":"Learn"},{"id":"kids","title":"Learning Garden","wide":"Large shapes around answer area","portrait":"One shape over choices","tools":"quiz, stars","channels":"yf","group":"Learn"},{"id":"lofi","title":"Lo-Fi Room","wide":"Wide rain scene with corner clock","portrait":"Tall window with task note","tools":"focus time, break","channels":"yw","group":"Lifestyle"},{"id":"fantasy","title":"Fantasy Office","wide":"Workspace over miniature transit route","portrait":"Tall lift beside desk","tools":"task stations, milestones","channels":"ywkt","group":"Lifestyle"},{"id":"travel","title":"Travel IRL","wide":"Wide view with delayed route inset","portrait":"Full portrait and city label","tools":"delayed location, chapter","channels":"yit","group":"Lifestyle"},{"id":"city","title":"City Live","wide":"Wide skyline with horizon clock","portrait":"Landmark crop over time","tools":"local time, weather source","channels":"yf","group":"Lifestyle"},{"id":"shopping","title":"Shop Live","wide":"Demo table beside item tray","portrait":"Single item above price","tools":"stock, disclosure, price","channels":"ift","group":"Lifestyle"},{"id":"fitness","title":"Training","wide":"Full body beside interval column","portrait":"Centered full body with top timer","tools":"reps, rest","channels":"yit","group":"Lifestyle"},{"id":"charity","title":"Giving Live","wide":"Event feed above goal meter","portrait":"Goal over supporter messages","tools":"verified total, goal","channels":"yfw","group":"Lifestyle"},{"id":"local-news","title":"City Bulletin","wide":"Map inset beside local feed","portrait":"Street feed above local update","tools":"district map, bulletin, weather, local time","channels":"yft","group":"News"},{"id":"chatting","title":"Open Mic","wide":"Full camera with floating conversation cards","portrait":"Portrait camera over pinned comment","tools":"question queue, topic spinner, icebreaker poll","channels":"ytwki","group":"Talk"},{"id":"paper-press","title":"Sunday Press","wide":"Lead photo beside newspaper columns","portrait":"Headline over front page photo","tools":"headline rail, date stamp, editorial quote","channels":"yf","group":"Paper"},{"id":"scraps","title":"Scrapbook Live","wide":"Instant photo and taped notes","portrait":"One stacked notebook page","tools":"pinned notes, stamp goal, topic tabs","channels":"yit","group":"Paper"}]
;
const extra=[
['shift','Shift','Gaming','ywtk','game-pack-01'],['button-club','Button Club','Gaming','wky','game-pack-02'],['pink-gaming','Pearl Arcade','Gaming','ytw'],['horror','Night Watch','Gaming','ywk'],['christmas','Snow Post','Seasonal','yift'],['ramadan','Lantern Hours','Seasonal','yfit'],['eid','Eid Courtyard','Seasonal','yfit'],['news','Field Report','News','yf'],
['nashra','News Desk','News','yf'],['warsha','Workshop','Studio','yw'],['sadu','Sadu','Talk','yf'],['stickers','Stickers','Gaming','ywk'],['cinema','Cinema','Talk','yt'],['radio','Radio FM','Talk','yi'],['comic','Comic Reaction','Gaming','wt'],['quiet','Quiet Glass','Studio','yw']]
extra.forEach(([id,title,group,channels,path],i)=>boards.push({id,title,group,channels,legacy:i>=8,src:i>=8?'../../demo/shots/'+id+'-wide.png':'../'+(path||id)+'.png'}))
// Normalized program windows in the original boards. These are static sample feeds.
const cues=`5 29 107 53|64f8db|Build|Compile,Physics,Playtest|16.7 ms,11.3 ms,8.2 ms
26 30 113 56|ff42a4|Speed|Gear 2,Gear 3,Boost|96 km/h,158 km/h,246 km/h
10 50 131 43|ff5145|Round|Blue scores,Red scores,Match point|01 – 00,01 – 01,02 – 01
6 34 134 50|ffc335|Loot|Coin,Heart,Power-up|× 12,× 03,× 04
55 41 86 43|bcff49|Split|Start,Bridge,Finish|00:12.41,01:08.24,03:24.63
13 25 134 67|d3b1ff|Window|Notes,Inbox,Desktop|5 tasks,3 new,Ready
44 35 74 52|a5db63|Gather|Wood,Stone,Glass|18 / 24,12 / 15,8 / 8
5 26 132 48|9bed97|Tests|Parse,Render,Snapshot|4 passed,8 passed,12 passed
6 25 136 52|20ff8a|Command|Build,Check,Run|Compiling…,Exit 0,Ready
7 37 108 49|99dbff|Compare|Input,Compare,Result|0%,50%,100%
8 29 96 58|f4ead7|Feature|Form,Finish,Sound|01 / 03,02 / 03,03 / 03
24 35 83 48|ffb575|Render|Clay,Material,Final|16%,58%,100%
10 46 100 48|ff8c77|Launch|Preview,Demo,Release|Phase 1,Phase 2,Phase 3
6 39 134 46|ff4c54|Bulletin|Station,Service,Update|11:30,11:45,12:00
6 46 102 43|f1c475|النشرة|بغداد,البصرة,الموصل|١٩:٠٠,١٩:٣٠,٢٠:٠٠
8 46 141 43|65efb0|Market|Open,Midday,Close|+1.2%,−0.5%,+0.9%
6 39 92 45|ffe644|Forecast|Today,Tomorrow,Friday|24° ☼,18° ☂,21° ☁
8 32 102 54|edd9a6|Chapter|Valley,Ridge,Summit|620 m,910 m,1480 m
5 37 141 48|cdff40|Score|Home goal,Away goal,Extra time|1 – 0,1 – 1,+3 min
10 36 83 51|e29bfe|Votes|North,South,Central|31%,68%,94%
5 24 142 69|e9b46b|Speaker|Host,Guest,Questions|Mic 01,Mic 02,Mic 03
7 27 123 67|ffd297|Letters|Open,Reply,Next|Amina,Noah,Yara
8 26 134 65|ffcf60|Floor|Blue,Gold,Closing|60 s,60 s,30 s
6 28 79 60|ffa36b|Segment|Opening,Guest,Encore|20:00,20:15,20:35
15 31 92 51|ffed69|Solve|Base,Height,Area|8 cm,4 cm,16 cm²
5 5 188 42|ffb6dd|Keyframe|Sketch,Light,Color|F 01,F 08,F 16
7 35 118 63|ffae81|Pigment|Ochre,Rose,Leaf|#D6A652,#BF606B,#728654
7 35 91 56|abdb64|Recipe|Pasta,Tomato,Basil|200 g,3 pcs,6 leaves
8 34 125 55|bfa3ff|Lesson|Hue,Tint,Shade|1 / 3,2 / 3,3 / 3
9 33 131 56|ffdf48|Count|Stars,Circles,Triangles|★ ★ ★,● ●,▲ ▲ ▲ ▲
8 28 129 54|e6acff|Focus|Study,Pause,Resume|25 min,5 min,25 min
40 34 64 46|ffd782|Dispatch|Desk,Transit,Archive|Packed,On route,Delivered
6 35 85 51|5ce4de|Route|Old town,Harbor,Market|0.2 km,1.4 km,2.1 km
6 31 139 48|ffc68d|Local time|Vienna,Baghdad,Tokyo|09:00,11:00,17:00
6 38 92 57|ffb78d|Catalog|Mini,Classic,Weekend|$79,$129,$189
18 38 79 41|d5ff3e|Interval|Warm up,Work,Rest|10 s,30 s,15 s
7 34 119 44|91eec2|Plant|Seed,Water,Plant|25 trees,50 trees,75 trees
7 37 87 49|ffcc51|City desk|Transit,Weather,Events|Bus 12,24°C,18:30
40 34 61 48|ff8667|Topic|Travel,Music,Movies|1 / 3,2 / 3,3 / 3
8 39 78 47|ffb92c|Edition|Local,World,Arts|Page 1,Page 2,Page 3
34 39 70 40|ffae88|Journal|Add note,Postcard,Stamp|01,02,03
9 34 120 45|d8ff3c|Lap|Start,Sector 2,Finish|0:00,0:42,1:18
8 28 126 36|ff9aaf|Combo|Jump,Dash,Action|Space,Shift,LMB
53 14 111 53|ffabd1|Hearts|Tap,Combo,Bonus|♥,♥ ♥,♥ ♥ ♥
54 17 51 30|ff6e4b|Camera|Hall,Basement,Gate|CAM 01,CAM 02,CAM 03
53 26 94 46|ff6a61|Gifts|Wrap,Deliver,Unbox|4 / 10,7 / 10,10 / 10
84 11 67 52|ebc374|Lantern|Sunset,Evening,Dawn|18:14,19:30,04:28
52 39 91 38|ffcf76|Greeting|Send,Receive,Open|Eid Mubarak,For you,Best wishes
6 33 133 43|8dbaff|Report|Port,Streets,Studio|Feed 1,Feed 2,Feed 3`.split('\n')
boards.forEach((b,i)=>{
 b.src??=b.id+'.png'
 if(b.legacy){b.tools='8 scenes · Arabic / English';return}
 const [crop,tone,label,keys,values]=cues[i].split('|')
 Object.assign(b,{crop:crop.split(' ').map(Number),tone:'#'+tone,label,keys:keys.split(','),values:values.split(',')})
 b.tools??=b.label+' · '+b.keys.join(' / ')
})

;
// Per-kit control surfaces and scene cuts.
const deck = {
 'game-dev':['Profiler','Timing','Compare','Output'],cyberpunk:['Drive','Ⅱ','Ⅲ','⚡'],esports:['Arena','BLUE','RED','MATCH'],
 pixel:['Items','●','♥','✦'],speedrun:['Splits','01','02','PB'],retro:['Window','▤ Notes','✉ Mail','▣ Home'],voxel:['Hotbar','▥','▦','◇'],
 code:['Pipeline','Parse','Render','Test'],terminal:['Shell','build','check','run'],lab:['Lens','Before','50 / 50','After'],
 pearl:['Product','01','02','03'],modeling:['Look','Clay','Material','Final'],startup:['Stage','Preview','Demo','Release'],
 breaking:['Updates','11:30','11:45','12:00'],arabic:['مباشر','بغداد','البصرة','الموصل'],markets:['Session','OPEN','MID','CLOSE'],
 weather:['Outlook','☀','☂','☁'],documentary:['Altitude','620','910','1480'],sports:['Replay','NTH','STH','+3'],
 elections:['Count','31%','68%','94%'],podcast:['Mixer','MIC 1','MIC 2','Q&A'],coffee:['Letters','01','02','03'],
 debate:['Floor','A','B','End'],late:['Rundown','Intro','Guest','Encore'],whiteboard:['Formula','b','h','A'],
 anime:['Frames','01','08','16'],art:['Palette','Ochre','Rose','Leaf'],cooking:['Ingredients','200 g','3 pcs','6 leaves'],
 course:['Progress','1','2','3'],kids:['Count','★','●','▲'],lofi:['Focus','25:00','05:00','Resume'],
 fantasy:['Delivery','Desk','Transit','Archive'],travel:['Route','0.2 km','1.4 km','2.1 km'],city:['World clock','VIE','BGW','TYO'],
 shopping:['Shelf','$79','$129','$189'],fitness:['Workout','10 s','30 s','15 s'],charity:['Trees','25','50','75'],
 'local-news':['City','Bus','24°','18:30'],chatting:['Wheel','Trip','Song','Film'],'paper-press':['Edition','Local','World','Arts'],
 scraps:['Tab','Note','Photo','Stamp'],shift:['Lap','S1','S2','Finish'],'button-club':['Combo','Space','Shift','LMB'],
 'pink-gaming':['Streak','♥','♥♥','♥♥♥'],horror:['CCTV','01','02','03'],christmas:['Presents','Wrap','Send','Open'],
 ramadan:['Lantern','18:14','19:30','04:28'],eid:['Cards','Send','Receive','Open'],news:['Remote','Port','Street','Desk']
}
const cuts={Gaming:'polygon(0 0,0 0,0 100%,0 100%)',Studio:'inset(0 50%)',News:'inset(0 100% 0 0)',Talk:'circle(0% at 50% 50%)',Learn:'inset(0 0 100% 0)',Lifestyle:'inset(50% 0)',Paper:'inset(0 0 0 100%)',Seasonal:'circle(0% at 50% 90%)'}
function applyTools(b,node,stage){
 const [caption,...options]=deck[b.id]
 node.innerHTML='<b>'+caption+'</b>'+options.map((x,i)=>'<button data-cmd="pick'+i+'" title="'+b.keys[i]+'">'+x+'</button>').join('')
 if(b.id==='arabic')node.dir='rtl'
 if(['weather','art','kids','pixel','voxel','pink-gaming'].includes(b.id))node.classList.add('swatch')
 if(['terminal','code','speedrun','travel','cooking','shopping','horror','city','local-news','news'].includes(b.id))node.classList.add('vertical')
 if(['paper-press','coffee','scraps','christmas','eid'].includes(b.id))node.classList.add('tabbed')
 if(['sports','esports','markets','breaking','debate','arabic'].includes(b.id))node.classList.add('scoreboard')
 if(['fitness','lofi','course','game-dev','late','fantasy'].includes(b.id))node.classList.add('steps')
 if(b.id==='art')node.querySelectorAll('button').forEach((el,i)=>el.style.background=b.values[i])
 if(['sports','esports','breaking','arabic','paper-press','horror','terminal'].includes(b.id))stage.querySelector('.goal').hidden=true
}
function revealFor(path){return path.startsWith('circle')?'circle(130% at 50% 50%)':path.startsWith('polygon')?'polygon(0 0,100% 0,100% 100%,0 100%)':'inset(0)'}

// Companion controls. Values are synthetic and reset with the preview.
const companion={
 'game-dev':['Build version','v0.9.4','v0.9.5','v1.0.0'],
 cyberpunk:['Streak +1','18 ms','24 ms','16 ms'],
 esports:['Round +1','Blue leads','Equal','Final'],
 pixel:['Life −1','12 coins','Health','Bonus'],
 speedrun:['Start timer','PB −0.21','PB +0.34','PB −1.12'],
 retro:['Queue +1','Notes','Inbox','Desktop'],
 voxel:['Objective','Timber','Foundation','Windows'],
 code:['Task +1','Syntax','Interface','Exports'],
 terminal:['Exit state','Running','Exit 0','Local port'],
 lab:['Move divider','Source','Split','Result'],
 pearl:['Question +1','Materials?','Colorways?','Audio?'],
 modeling:['Mesh density','18k tris','32k tris','80k tris'],
 startup:['Start timer','Pitch','Demo','Q&A'],
 breaking:['Source','Demo desk','Demo rail','Demo desk'],
 arabic:['الموقع','بغداد · الكرخ','البصرة · شط العرب','الموصل · دجلة'],
 markets:['Data delay','Sample · 15m','Sample · 5m','Sample · 1m'],
 weather:['°C / °F','24','18','21'],
 documentary:['Location','Alpine valley','North ridge','Peak trail'],
 sports:['Replay','Home','Away','Extra time'],
 elections:['Reporting','Demo · 31%','Demo · 68%','Demo · 94%'],
 podcast:['Chapter +1','Intro','Interview','Q&A'],
 coffee:['Next question','First roast?','Best blend?','Milk or black?'],
 debate:['Topic','Housing','Education','Transport'],
 late:['Guest','Lina','Ali','Maya'],
 whiteboard:['Pointer','Base','Height','Area'],
 anime:['Onion skin','Frame 01','Frame 08','Frame 16'],
 art:['Brush size','Ochre','Rose','Leaf'],
 cooking:['Start timer','Wheat · pasta','Tomato','Basil'],
 course:['Quiz','Primary?','Add white?','Add black?'],
 kids:['Answer','3 stars','2 circles','4 triangles'],
 lofi:['Break +1','Focus','Tea time','Focus'],
 fantasy:['Parcel +1','Waiting','On route','Delivered'],
 travel:['Location delay','10 min','20 min','30 min'],
 city:['Forecast','Sample 12°C','Sample 29°C','Sample 18°C'],
 shopping:['Sell one','Demo ad · XS','Demo ad · M','Demo ad · L'],
 fitness:['Rep +1','Stretch','Train','Recover'],
 charity:['Pledge +5','Demo · seed','Demo · care','Demo · grow'],
 'local-news':['District','West','Central','East'],
 chatting:['Queue +1','Next trip?','Favorite band?','Last film?'],
 'paper-press':['Date stamp','31 DEC','01 JAN','02 JAN'],
 scraps:['Stamp +1','Journal','Postcard','Album'],
 shift:['Lap +1','−0.52 s','+0.12 s','−0.31 s'],
 'button-club':['Combo +1','Jump','Dash','Action'],
 'pink-gaming':['Heart +1','Solo','Combo','Burst'],
 horror:['Scare +1','Hall','Basement','Gate'],
 christmas:['Gift +1','Parcel','Sleigh','Delivery'],
 ramadan:['Lantern +1','Sunset','Evening','Dawn'],
 eid:['Card +1','Greeting','Family','Friends'],
 news:['Local clock','12:00','13:00','14:00']
}

;
// Vector program feeds. The source board is only used on gallery cards.
function program(b,k,variant='Live'){
 if(b.sampleId)b=boards.find(x=>x.id===b.sampleId)
 const {id,tone:a,keys,values}=b, pi=Math.PI,cos=Math.cos,sin=Math.sin
 const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
 const R=(x,y,w,h,c,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>'
 const C=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
 const P=(d,c,s='none',w=1)=>'<path d="'+d+'" stroke="'+s+'" stroke-width="'+w+'" fill="'+c+'"/>'
 const L=(d,c,w=2)=>P(d,'none',c,w)
 const T=(x,y,t,size=24,c='#fff',align='middle',family='system-ui')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+c+'" font-family="'+family+'" font-weight="700" text-anchor="'+align+'">'+t+'</text>'
 const G=(content,x=0,y=0,rot=0)=>'<g transform="translate('+x+' '+y+') rotate('+rot+')">'+content+'</g>'
 const anim=(content,from,to,time=3,type='translate',loop=true)=>reduced?content:'<g><animateTransform attributeName="transform" type="'+type+'" from="'+from+'" to="'+to+'" dur="'+time+'s" repeatCount="'+(loop?'indefinite':'1')+'" fill="freeze"/>'+content+'</g>'
 const slide=(s,x,y,t)=>anim(s,'0 0',x+' '+y,t)
 const spin=(s,x,y,t)=>anim(s,'0 '+x+' '+y,'360 '+x+' '+y,t,'rotate')
 const bars=(x,y,n,w,h,c)=>many(n,i=>'<rect x="'+(x+i*w)+'" y="'+y+'" width="'+w*.65+'" height="'+h+'" fill="'+c+'" rx="2" transform="translate(0 '+y+') scale(1 -1) translate(0 '+(-y)+')">'+(reduced?'':'<animate attributeName="height" values="'+h*.2+';'+h+';'+h*.2+'" dur="'+(.48+i%7*.1)+'s" begin="-'+i*.07+'s" repeatCount="indefinite"/>')+'</rect>')
 let top='#101a31',bottom='#263b55',s=''
 const sky=(u,v)=>{top=u;bottom=v}
 const star=(x,y,r,c)=>G(P('M0 '+(-r)+' L'+r*.24+' '+(-r*.24)+' '+r+' 0 '+r*.24+' '+r*.24+' 0 '+r+' '+(-r*.24)+' '+r*.24+' '+(-r)+' 0 '+(-r*.24)+' '+(-r*.24)+'Z',c),x,y)
 const stars=many(74,i=>star(i*223%960,i*i*13%280,2+i%4,'#fff9'))
 const peaks=(y,c)=>P('M-80 540V'+y+many(14,i=>'L'+i*84+' '+(y+70*sin(i*4.4)))+'V540Z',c)
 const cloud=(x,y)=>G(C(0,0,26,'white')+C(38,-13,39,'white')+C(78,2,23,'white')+R(0,0,80,25,'white'),x,y)
 const house=(x,y,c)=>G(R(-42,0,84,86,c)+P('M-55 1L0 -47L55 1Z','#ad4c35')+R(-11,44,22,42,'#412f34')+R(-26,12,16,19,'#ffde81')+R(10,12,16,19,'#ffde81'),x,y)
 const tree=(x,y,h,c)=>G(R(-4,-h,8,h,'#603824')+P('M0 '+(-h-14)+'l'+h*.33+' '+h*.8+'h'+(-h*.66)+'Z',c),x,y)
 const city=(hue,base=355)=>many(34,i=>{let h=48+Math.abs(sin(i*13+k))*147;return R(i*30,base-h,29,h,hue)+many(6,j=>R(i*30+6+(j%2)*11,base-h+14+Math.floor(j/2)*12,5,5,(i+j)%3?'#ffc873':'#74b9ce'))})
 const waves=slide(many(10,i=>many(20,j=>R(j*60-120+sin(i)*33,368+i*18,16+18*sin(j)**2,3,'#fcda9d73',2))),60,0,3)
 const sun=(x,y,c='#ffe1a0')=>C(x,y,105,c+'29')+C(x,y,81,c+'50')+C(x,y,62,c)
 const radial=(x,y,r,c,n=48)=>many(n,i=>G(R(-2,-r,4,i%4?8:18,c),x,y,i*360/n))
 const label=(title,sub)=>T(480,237,title,48)+T(480,284,sub,24,a)
 const desk=R(0,380,960,160,'#713e32')+R(0,380,960,8,'#da9a68')
 const mic=(x,y,c)=>G(R(-9,55,18,85,c)+R(-59,132,118,10,c,5)+L('M-57 -6v36a57 57 0 0 0 114 0V-6',c,8)+R(-41,-70,82,140,'#151326',40)+many(9,i=>R(-29,i*11-47,58,4,c,2)),x,y)
 const steam=(x,y)=>many(3,i=>anim(L('M'+(x+i*23)+' '+y+'q-14 -14 0 -29t0 -29','#fff9',4),'0 16','0 -18',1.8+i*.5))
 const dialog=(x,y,w,h,name,inside)=>G(R(7,7,w,h,'#201e3677',5)+R(0,0,w,h,'#faf9ff',5)+R(4,4,w-8,34,a,3)+T(16,28,name,18,'#201d31','start')+C(w-20,21,6,'#332948')+inside,x,y)
 const road=(neon)=>{sky(neon?'#040319':'#a95b61',neon?'#052441':'#f7ad65');let glow=neon?'#11f7ff':'#ffb355'
 return sun(480,195)+peaks(219,'#483851')+peaks(255,'#27263c')+P('M443 238H517L965 540H-5Z','#151725')+L('M0 540L443 238M517 238L960 540',glow,6)+many(2,i=>'<path d="M'+(i?710:250)+' 540L480 238" fill="none" stroke="#fff9" stroke-width="6" stroke-dasharray="35 25">'+(reduced?'':'<animate attributeName="stroke-dashoffset" from="0" to="-60" dur="'+(.5-.12*k)+'s" repeatCount="indefinite"/>')+'</path>')+many(8,i=>{let v=1+i*i*.066;return L('M'+(480-110*v)+' '+(240+55*v)+'q'+(-40*v)+' '+(-145*v)+' '+110*v+' '+(-145*v)+'q'+150*v+' 0 '+110*v+' '+145*v,neon?(i%2?a:glow):'#ffdfac60',v*2)})}
 switch(id){
 case 'cyberpunk':case 'shift':case 'speedrun':
 s=road(id==='cyberpunk')
 if(id==='shift')s+=G(P('M-100 35L-95 -4L-61 -46H61L95 -4L100 35Z','#38404d')+P('M-62 -14L-43 -38H43L62 -14Z','#19101a')+R(-88,3,176,10,'#ff403c',5)+R(-27,18,54,10,'white'),480,340)
 if(id==='cyberpunk')s+=C(480,342,36,'#050410')+R(453,260,54,72,a,22)+R(465,317,30,58,'#151526',9)+R(460,299,40,9,'white',5)
 if(id==='speedrun')s+=many(3,i=>R(316+i*114,192,103,41,i===k?a:'#181926',5)+T(367+i*114,219,keys[i],18,i===k?'#101114':'white'))
 break
 case 'esports':
 s=stars+P('M0 100L480 290L960 100V540H0Z','#381923')+many(18,i=>L('M480 280L'+i*60+' 540','#a73843',2))+G(P('M0 0L130 -80L260 0L130 80Z','#101522','#ef5254',6),350,325)+many(2,i=>G(P('M-65 -50H65L53 38L0 77L-53 38Z',i?'#fb5146':'#157fee','#fff',4)+T(0,21,i?'R':'B',64),265+i*430,230))+T(480,218,values[k],54)+T(480,158,'ROUND 0'+(k+1),22,a)+bars(349,442,44,6,40,a);break
 case 'pixel':case 'button-club':case 'pink-gaming':case 'voxel':
 {let pink=id==='pink-gaming',block=id==='voxel',night=id==='pixel'
 sky(night?'#56279d':pink?'#e792c5':'#4aa3dd',night?'#ffbf6a':pink?'#ffdebd':'#c3fcfa')
 s=sun(597,181)+slide(many(6,i=>cloud(i*215,78+i%3*46)),-215,0,12)+peaks(278,pink?'#c986b8':night?'#7559ad':'#699a9b')+peaks(327,night?'#453577':'#51826d')
 if(block){for(let j=0;j<8;j++)for(let i=0;i<8;i++){let x=480+(i-j)*40,y=152+(i+j)*20-24*((i*j+1)%3);s+=G(P('M-40 0L0 20L40 0V60L0 80L-40 60Z','#794a2e')+P('M0 20L40 0V60L0 80Z','#543722')+P('M-40 0L0 -20L40 0L0 20Z',k===2?'#8acdd7':'#9bc455'),x,y)}s+=house(480,139,'#ffce87')+tree(310,229,126,'#286759')}
 else{s+=slide(many(13,i=>R(i*96-96,342,95,198,night?'#351c52':'#9e653c')+R(i*96-96,333,95,22,pink?'#ffacf0':'#91db52')),-96,0,1.8)+many(6,i=>C(236+i*96,259+cos(i)*31,17,'#ffcf35')+C(236+i*96,259+cos(i)*31,10,'#ed9522'))+anim(G(T(0,0,pink?'♥':k===2?'✦':'◆',73,pink?'#f34388':'#fff'),480,322),'0 0','0 -66',.45,'translate',false)}
 break}
 case 'game-dev':
 sky('#0c242c','#163c45');s=many(24,i=>L('M0 '+i*28+'H960M'+i*45+' 0V540','#a1fff017'))+peaks(343,'#2c6366')+C(480,350,112,'#35756b')+P('M425 327H535L514 147H446Z','#fff2c7')+P('M442 190H518L524 240H436Z','#ee7042')+R(432,124,96,31,a)+P('M415 125L480 83L545 125Z','#ff945f')+G(spin(P('M0 0L325 -24V24Z','#ffd45177'),0,0,8),480,139)+bars(660,310,30,7,90,a);break
 case 'retro':
 sky('#897fbb','#e1d8ff');s=many(3,j=>{let i=(k+j+1)%3;return dialog(151+j*118,85+j*51,394,218,keys[i],T(197,118,values[i],36,'#403566')+many(3,n=>R(55,144+18*n,250-55*n,6,'#d7cdef')))})+slide(P('M0 0V48L14 34L29 32Z','white','#281744',3),510,281,1.8);break
 case 'code':case 'terminal':
 sky('#070e16','#111c24');s=R(112,91,736,324,'#070d14',14)+many(3,i=>C(143+i*20,112,6,['#fc826a','#eec95e',a][i]))+many(6,i=>T(150,165+37*i,(id==='terminal'?['$ build --local','› resolving modules','✓ inputs clean','$ check --all','✓ tests passed','$ run preview']:['function render(scene) {','  const view = scene.frame','  view.layout = "wide"','  return view.draw()','}','✓ '+values[k]])[i],23,i<=k+3?a:'#93ada8','start','monospace'))+R(140,179+37*k,430,33,a+'22')+bars(634,327,16,10,75,a);break
 case 'lab':case 'art':
 sky(id==='lab'?'#9ddaff':'#f3d9b2','#fff7e6');s=many(8,i=>G('<ellipse cy="-74" rx="43" ry="92" fill="'+(id==='art'?values[k]:['#817fd6','#df94d0','#9663b5'][k])+'" stroke="white" stroke-width="2"/>'+L('M0 0Q15 -76 0 -146','#fff8',3),480,245,45*i))+C(480,245,43,'#ffc056')+many(3,i=>C(725,165+i*66,24,id==='art'?values[i]:['#9aa3eb','#d796d3','#965399'][i]));break
 case 'pearl':case 'modeling':case 'shopping':
 {let bag=id==='shopping',clay=id==='modeling',c=bag?['#c56833','#8d463b','#613c27'][k]:clay?['#c88158','#a45a36','#f6c184'][k]:['#8e949b','#ede1c7','#39435b'][k]
 sky(clay?'#5c3223':bag?'#ffcdaf':'#e5e8ec',clay?'#e6ac78':'#fffaf5');s='<ellipse cx="480" cy="381" rx="215" ry="19" fill="#38202522"/>'
 if(bag)s+=L('M403 231V170a77 77 0 0 1 154 0V231',c,16)+R(337,188,286,186,c,25)+R(345,198,270,92,'#ffcf9f44',22)+R(457,260,46,34,'#ffd57b',7)
 else if(clay)s+=P('M235 324L261 248L367 223L441 156H585L651 218L728 250L746 324Z',c,'#ffc38b',5)+P('M403 223L457 173H570L625 223Z','#62382b')+many(2,i=>G(C(0,0,55,'#301e1a')+spin(radial(0,0,39,a,16),0,0,3)+C(0,0,15,c),350+i*282,316))
 else s+=R(395,132,170,223,c,22)+C(480,249,67,'#232831')+spin(radial(480,249,55,'white'),480,249,8)+C(480,249,31,c)
 s+=many(3,i=>C(425+55*i,419,i===k?13:7,c));break}
 case 'startup':
 sky('#17214a','#602433');s=G(R(-112,-90,224,180,'#ff7461',35)+R(-92,-73,184,100,'#fdb49b',21)+C(70,57,15,'#312635'),660,247,-17+k*9)+T(140,221,'LAUNCH',68,'white','start')+T(140,295,keys[k].toUpperCase(),48,a,'start');break
 case 'travel':
 sky('#57bfbf','#ffecc7')
 s=sun(626,128)+peaks(321,'#327e79')+R(0,322,960,218,'#279da5')+waves
 for(let j=0;j<2;j++)s+=G(many(5,i=>{let x=i*68,y=48+i*51;return G(R(0,0,85,492,['#ffd691','#e27f5d','#fff3c9'][i%3])+R(-5,-9,92,14,'#98443e')+many(3,n=>R(14,n*105+31,34,58,'#296561',13))+many(8,n=>C(n*9,99+n%2*9,9,n%2?'#cc3766':'#487448')) ,x,y)}),0,0).replace('<g ',j?'<g transform="translate(960 0) scale(-1 1)"><g ':'<g><g ')+'</g>'
 s+=G(slide(P('M0 0H147L110 31H18Z','#714332')+P('M62 -10V-133L128 -10Z','#fff2c4'),84,0,10),379,402)
 break
 case 'breaking':
 sky('#8698ae','#ffbe82')
 s=peaks(207,'#465263')+R(0,240,960,300,'#555445')+many(17,i=>L('M480 250L'+(i*132-530)+' 540','#bcaa82',4))+P('M-80 440L723 232H806L215 540H0Z','#333641')+many(14,i=>G(R(0,0,44,19,i%2?'#d59d49':'#f4f4ec',4)+R(28,2,9,15,'#2c3457'),69+i*45,440-i*14,-18))+slide(P('M0 0H530V88H0Z','#eaeff5')+many(11,i=>R(14+i*46,15,37,39,'#192a41',6))+R(0,67,530,7,'#ba3535'),370,0,10)+R(0,90,960,14,'#222d38')
 break
 case 'local-news':
 sky('#9ac9de','#fff2dc')
 s=R(0,315,960,225,'#73805d')+many(12,i=>G(R(0,0,89,160,['#f8ce90','#df9972','#fff1d2'][i%3])+P('M-4 0L45 -39L92 0Z','#71352e')+many(6,n=>R(10+n%3*25,22+46*Math.floor(n/3),16,29,'#315a63')),i*87,166+i%3*14))+R(0,392,960,148,'#394d51')+many(10,i=>R(i*104,485,62,7,'#fffada'))+many(6,i=>G(R(-5,0,10,110,'#62462e')+C(0,-8,52,'#27644e')+C(-15,-19,30,'#438054'),i*180,265))+G(slide(R(0,0,342,132,'#edc657',20)+many(6,i=>R(15+i*53,15,46,54,'#193848',5))+C(54,130,27,'#122733')+C(280,130,27,'#122733'),333,0,13),64,288)
 break
 case 'news':
 sky('#2f74a4','#f0dbc2')
 s=peaks(252,'#466577')+R(0,275,960,265,'#17506b')+waves+many(4,i=>G(L('M0 0V-174H142L12 -146L72 0M120 -174V-73','#ffc670',9),58+i*199,291))+G(slide(P('M0 0H525L455 78H34Z','#202635')+R(25,50,451,8,'#de6351')+many(18,i=>R(44+i%6*70,-36-37*Math.floor(i/6),67,35,['#b74a3d','#448591','#cf8939'][i%3])),120,0,14),150,365)
 break
 case 'arabic':case 'city':case 'anime':case 'ramadan':case 'late':case 'lofi':case 'paper-press':
 {const night=['late','arabic','ramadan','lofi'].includes(id),paper=id==='paper-press'
 sky(...(paper?['#c8beaa','#fffbe7']:night?['#0b1130','#76487e']:id==='anime'?['#633e96','#ff995e']:['#408dd2','#ffdfb6']))
 s=(night?stars:'')+sun(665-140*k,150+38*k,night?'#ffe9b3':'#ffb067')+peaks(260,night?'#362758':'#827997')+city(paper?'#514d43':night?'#1e1937':'#39617b')+R(0,355,960,190,night?'#171c43':'#4379a2')+waves
 if(['arabic','ramadan','travel'].includes(id))s+=many(7,i=>L('M'+(i*150-56)+' 358a75 67 0 0 1 150 0','#eab580',14))+R(0,282,960,10,'#f8cb7c')+slide(P('M0 0H120L103 18H20Z','#392335')+R(59,-40,4,40,'#fff')+P('M65 -38V-6H98Z','#fff2d6'),600,0,18).replace('<g>','<g transform="translate(0 392)">')
 if(id==='ramadan')s+=many(4,i=>G(L('M0 0V94','#ffce7a',3)+P('M0 84L21 104V158L0 178L-21 158V104Z','#e7a544')+R(-11,106,22,47,'#fff5b4'),146+i*212,0))
 if(id==='breaking'||id==='anime'||id==='local-news')s+=R(0,320,960,44,'#314055')+G(slide(R(-510,-48,511,78,'#f8ece0',19)+many(10,i=>R(i*48-490,-32,37,29,'#142d4b',6))+R(-510,4,510,8,a),1550,0,6-k),0,313)
 if(id==='news')s+=G(slide(P('M0 0H230L182 54H25Z','#1b3044')+many(8,i=>R(i%4*42+12,-28-28*Math.floor(i/4),40,27,i%3?'#d35443':'#d78045')),720,0,18),0,367)
 if(id==='lofi')s+=slide(many(100,i=>L('M'+(i*31%990)+' '+(i*61%430-50)+'l-6 28','#e9d8fa99')),-18,84,1)+R(0,296,960,12,'#201e38')+R(257,0,15,400,'#201e38')+R(736,0,15,400,'#201e38')+desk+R(358,200,248,170,'#171430',14)+T(482,298,values[k],45,a)+steam(645,312)+R(626,322,83,60,'#fbdebd',12)
 if(id==='late')s+=desk+mic(481,237,a)+T(480,108,'✦  LATE NIGHT  ✦',35,'#ffd7af')
 if(paper)s=R(0,0,960,540,'#f3ead4')+T(480,116,'Sunday Press',66,'#271b14','middle','Georgia')+R(47,134,862,4,'#291d19')+G('<g transform="scale(.44)">'+s+'</g>',60,149)+T(518,200,keys[k].toUpperCase(),48,'#281d10','start','Georgia')+many(14,i=>R(521+i%2*190,220+Math.floor(i/2)*15,164-i%4*9,6,'#67564b'))
 break}
 case 'markets':
 sky('#051b18','#143929');s=many(9,i=>L('M70 '+(96+i*40)+'h820','#75bb9433'))+slide(many(56,i=>{let v=268+51*cos(i*.48)+23*sin(i*1.72)-i*(k===1?-2:2),c=sin(i*1.6)>0?'#29ed9a':'#ff6c65';return L('M'+(48+i*18)+' '+(v-22)+'v83',c)+R(42+i*18,v,12,22+16*sin(i),c)}),-104,0,6)+T(480,114,'INDEX   /   '+values[k],32,a);break
 case 'weather':case 'elections':
 sky(id==='weather'?'#216fb3':'#281434',id==='weather'?'#a1ebfd':'#643058')
 s=many(7,i=>many(5,j=>{let x=233+i*75+(j%2)*37,y=122+j*61;return (i+j===0||i-j>4||j-i>2)?'':G(P('M0 -42L36 -21V21L0 42L-36 21V-21Z',(i+j+k)%3===0?a:id==='weather'?'#5cbf77':'#a164cb','#fff9',2),x,y)}))
 if(id==='weather')s+=sun(352,186)+G(slide(cloud(402,215),120,0,8),0,0)+T(636,281,values[k],40,'#123349')
 else s+=many(36,i=>C(480+166*cos(pi+i*pi/35),338+166*sin(pi+i*pi/35),6,i<parseInt(values[k])*.36?a:'#543068'))+T(480,316,values[k],46)
 break
 case 'sports':
 sky('#267938','#0c4c32');s=many(12,i=>R(i*80,0,40,540,'#ffffff0d'))+L('M68 64H892V476H68Z M480 64V476 M68 166H186V374H68M892 166H774V374H892','#fff9',4)+C(480,270,82,'#fff9')+C(480,270,78,'#297b42')+many(20,i=>G(slide(C(0,0,10,i%2?'#ff6348':'#efefff'),i%2?54:-54,10*sin(i),2+i%4),128+(i*157)%705,122+i*71%263))+anim(C(480,270,9,'white'),'0 0',(k===1?-399:399)+' 18',1.8,'translate',false)+R(340,48,280,54,'#111923',8)+T(480,84,'NTH   '+values[k]+'   STH',26,a);break
 case 'documentary':case 'christmas':case 'charity':
 sky(id==='christmas'?'#31685e':'#64b9d1','#fff1d2');s=sun(570,168)+peaks(218,'#fbf8de')+peaks(271,'#49817b')+peaks(363,id==='christmas'?'#fffded':'#768f48')+many(id==='charity'?(k+1)*9:15,i=>tree(i*127%940,382+45*cos(i),77+48*sin(i*7),'#234633'))
 if(id==='christmas')s+=house(465,265,'#bf412c')+slide(many(190,i=>C(i*233%997,i*31%600-90,2+i%3,'#fff')),15,90,3)+G(R(0,0,76,62,'#cb3b22')+R(33,0,11,62,'#ffd455')+R(-4,0,84,10,'#ffb55d'),377+k*94,338)
 if(id==='documentary')s+=spin(radial(480,245,143,'#fff9'),480,245,38)+T(480,251,values[k],38)
 if(id==='charity')s+=G(anim(tree(0,0,193,'#0c593f'),'.1 .1','1 1',.8,'scale',false),448,374)
 break
 case 'coffee':case 'cooking':case 'eid':
 sky(id==='eid'?'#10746b':'#9e563b','#482624');s=many(14,i=>R(i*75,0,3,540,'#28180545'))+C(480,254,175,'#0003')+C(480,246,170,'#fff9df')+C(480,246,143,'#efd5ae')
 if(id==='cooking')s+=spin(many(30,i=>G(L('M0 -115Q90 -55 0 0T0 115','#e69731',5),480,246,12*i))+many(7,i=>G(C(0,-90,17,'#c64723')+P('M0 -62Q35 -100 43 -56Z','#549937'),480,246,51*i)),480,246,43)
 else s+=C(589,244,45,'#fffae4')+C(589,244,26,'#c5ad8f')+C(480,246,113,'#ffffe9')+C(480,246,96,id==='eid'?'#9b4611':'#67341d')+steam(458,194)+(id==='eid'?T(480,256,'عيد مبارك',32,'#ffeda1'):T(480,259,'♥',42,'#e1a97b'))
 s+=many(3,i=>C(729,176+72*i,i===k?31:22,['#e2af41','#ca4e32','#658f42'][i]));break
 case 'podcast':case 'debate':case 'chatting':
 sky(id==='podcast'?'#661a31':id==='debate'?'#102757':'#d85338','#180f21')
 s=many(36,i=>R(i*29,0,13,540,'#0002'))+desk
 if(id==='chatting')s+=G(spin(many(12,i=>G(P('M0 0L-39 -144H39Z',i%2?'#ffbc5a':'#ffebe0'),0,0,i*30)),0,0,10)+C(0,0,93,'#922b23')+T(0,10,keys[k],30),480,245)
 else s+=many(2,i=>C(267+i*426,218,122,i===k?a:'#fff3')+C(267+i*426,218,116,'#141623')+mic(267+i*426,208,i===k?a:'#ffffff77'))+(id==='debate'?T(480,232,keys[k],30):bars(407,275,26,6,93,a))
 break
 case 'whiteboard':case 'kids':case 'course':
 sky(id==='course'?'#382675':'#a8cdea','#3383cd');s=R(152,74,656,342,'#fffefa',21)+T(480,131,['Geometry','Count the shapes','Color theory'][['whiteboard','kids','course'].indexOf(id)],33,'#202354')
 if(id==='whiteboard')s+=P('M320 341L480 177L640 341Z',k===2?'#c3ead1':'#edf1ff','#1d4ea2',6)+L('M480 177V341','#e26036',4)+T(480,386,values[k],28,'#171939')
 else if(id==='kids')s+=many([3,2,4][k],i=>T(480+(i-[1,.5,1.5][k])*117,303,['★','●','▲'][k],101,['#ffb200','#1b8dec','#f16555'][k]))
 else s+=spin(many(18,i=>G(P('M0 0L-19 -100H19Z','hsl('+i*20+' 85% '+[50,72,30][k]+'%)'),480,270,i*20))+C(480,270,43,'white'),480,270,24)
 break
 case 'fantasy':
 sky('#153b3e','#29675b');s=stars+many(3,i=>house(170+i*305,206,'#eaae56'))+L('M170 332H780Q858 332 858 250V146H130V176','#cc9850',32)+L('M170 332H780Q858 332 858 250V146H130V176','#bfffea',13)+G(anim(R(-30,-28,60,56,'#ffb84c',7)+R(-5,-28,10,56,'#fcfff0'),'0 0',305*k+' 0',1,'translate',false),170,332);break
 case 'fitness':
 sky('#101412','#384338');s=radial(480,247,155,a,60)+spin(G(R(-8,-167,16,30,'white',5),480,247),480,247,5)+T(480,246,keys[k].toUpperCase(),39)+T(480,295,values[k],30,a);break
 case 'scraps':
 sky('#bfa488','#dfc9aa');s=many(3,i=>G(R(-110,-130,220,260,'#fffced')+R(-96,-115,192,161,['#87baa1','#f6b389','#8bb1ca'][i])+sun(20,-51)+T(0,92,keys[i],23,'#443531','middle','Georgia')+R(-43,-142,86,32,'#dfba73ba'),252+i*227,261-(i===k?40:0),i*9-9));break
 case 'horror':
 sky('#13221c','#030706');s=many(9,i=>{let d=i*43;return L('M'+d+' '+d*.55+'H'+(960-d)+'V'+(540-d*.55)+'H'+d+'Z','#98d5aa33',4)})+R(405,119,150,281,'#040708')+R(415+k*23,133,5,258,'#c0f6ca')+T(480,107,values[k],28,'#ceffcf','middle','monospace')+slide(R(0,0,960,10,'#a4ffbd29'),0,540,3)+many(135,i=>R(0,4*i,960,1,'#0007'));break
 default:throw Error(id)
 }
 if(variant==='Host'||variant==='Guest'){
 const duo=variant==='Guest';s=many(duo?2:1,i=>G(R(-181,-148,362,296,'#141822',28)+C(0,-28,101,a)+C(0,-28,96,'#212530')+bars(-67,5,23,6,65,a)+T(0,111,i?'Sara   /   Guest':'Mohamed   /   Host',23),duo?262+i*436:480,241))
 }
 return '<svg viewBox="0 0 960 540" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="'+top+'"/><stop offset="1" stop-color="'+bottom+'"/></linearGradient></defs>'+R(0,0,960,540,'url(#sky)')+s+'</svg>'
}

;
// Each line is a separate art direction. A repeat count after a row multiplies its height.
// F program, C camera, G guest, S priority slot, R rundown, M metric, H headline,
// T title, L bug, X clock, P progress, B crawl, D detail, K input, V secondary feed.
const atlas={}
const specifications=`game-dev|08262c 10383d 65f0cd|grid|LLTTTTTTTXXX/FFFFFFFFFCCC3/FFFFFFFFFRRR3/MMMMPPPPSSSS2|TTTTTLLL/FFFFFFFF4/CCCCRRRR3/MMMMPPPP/SSSSSSSS2|ورشة الألعاب|تجميع,فيزياء,اختبار|Inspector,المفتش
cyberpunk|100b25 21163d 45efff|slash|MMFFFFFFFFLL/RRFFFFFFFFCC3/RRFFFFFFFFSS3/BBBBBBBBBBBB|LLLTTTTT/FFFFFFFF5/MMMMRRRR2/CCCCSSSS3|سباق النيون|الثاني,الثالث,تسارع|Telemetry,القياسات
esports|1c090e 31151c ff685a|slash|LLLMMMMMMXXX/FFFFFFFFFCCC3/FFFFFFFFFSSS3/BBBBBBBBBBBB|LLMMMMXX/FFFFFFFF5/CCCCSSSS3/BBBBBBBB|الساحة|الأزرق,الأحمر,الحسم|Match point,نقطة الحسم
pixel|32144f 45226d ffc452|leaf|LLTTTTTTTMMM/FFFFFFFFFSSS4/FFFFFFFFFCCC2/RRRRRRRRRPPP|TTTTTLLL/FFFFFFFF4/RRRRRRRR2/SSSSSCCC3/MMMMPPPP|عالم البكسل|عملة,قلب,قوة|Inventory,المخزون
speedrun|130f19 241825 caff43|slash|TTTFFFFFFFLL/RRRFFFFFFFCC3/RRRFFFFFFFSS3/MMMFFFFFFFSS|TTTTTLLL/FFFFFFFF4/RRRRRCCC3/RRRRRMMM/SSSSSSSS2|ضد الوقت|انطلاق,الجسر,النهاية|Personal best,أفضل زمن
retro|b3a5db e3dcff 7451ad|os|TTTTTTTTTLLL/FFFFFFFRRRRR3/FFFFFFFCCSSS3/BBBBBBBBBBBB|TTTTTLLL/FFFFFFFF4/RRRRCCCC3/SSSSSSSS2/BBBBBBBB|سطح المكتب|مفكرة,بريد,المكتب|Queue,قائمة الانتظار
voxel|3a2819 574531 c8f68b|block|LLTTTTTTTXXX/RRRFFFFFFCCC3/RRRFFFFFFSSS3/MMMFFFFFFSSS|LLLLMMMM/FFFFFFFF4/RRRRCCCC3/RRRRSSSS3|وادي المكعبات|خشب,حجر,زجاج|Materials,المواد
code|08121e 102334 8ef2a2|grid|||مختبر الكود|تحليل,عرض,صورة|Tests,الفحوصات
terminal|021009 051c12 46ff92|matrix|TTTTTLLLXXXX/FFFFFFFFRRRR3/FFFFFFFFCCSS3/MMMMMMMMCCSS|TTTTTLLL/FFFFFFFF4/MMMMMMMM/CCCCRRRR3/SSSSSSSS2|الطرفية|بناء,فحص,تشغيل|Process,العملية
lab|c6e8fe f3faff 2375af|glass|LLTTTTTTTXXX/FFFFFFFFFRRR3/FFFFFFFFFCCC3/MMMMMMMMSSSS2|TTTTTXXX/FFFFFFFF5/MMMMMMMM/CCCCRRRR3/SSSSSSSS2|مختبر الصور|الأصل,مقارنة,النتيجة|Comparison,المقارنة
pearl|eae9e5 fffdfa 644e41|soft|LLFFFFFFFFTT/CCFFFFFFFFSS3/CCFFFFFFFFSS2/MMFFFFFFFFPP|LLTTTTXX/FFFFFFFF5/CCCSSSSS3/MMMMPPPP|لؤلؤ|الشكل,السطح,الصوت|Chapter,الفصل
modeling|572f20 73452e ffc494|clay|TTTTTTTTLLXX/CCFFFFFFFRRR3/SSFFFFFFFRRR3/SSFFFFFFFMMM|TTTTTTLL/FFFFFFFF4/RRRRRRRR2/CCCCSSSS3/MMMMMMMM|ورشة المجسّمات|طين,خامة,نتيجة|Materials,الخامات
startup|111239 212052 ff9877|slash|TTTTTTTLLXXX/FFFFFFFFCCCC4/FFFFFFFFSSSS2/PPPPMMMMSSSS|TTTTTLLL/HHHHHHHH/FFFFFFFF4/CCCCSSSS3/MMMMPPPP|يوم الإطلاق|عرض,تجربة,إطلاق|Pitch,العرض
breaking|b22327 ffffff ae1522|press|LLTTTTTTTXXX/FFFFFFFFFCCC3/FFFFFFFFFSSS3/HHHHHHHHHHHH/BBBBBBBBBBBB|LLLTTTXX/FFFFFFFF4/HHHHHHHH2/CCCSSSSS3/BBBBBBBB|خبر عاجل|المحطة,الخدمة,تحديث|Train service update,تحديث حركة القطارات
arabic|081938 112b53 ffd17d|arch|||الأخبار العربية|بغداد,البصرة,الموصل|City headlines,أخبار المدن
markets|031f19 0b3427 73f4bb|market|TTTTLLMMMMMM/FFFFFFFFFCCC2/FFFFFFFFFSSS4/BBBBBBBBBBBB|TTTTLLLL/MMMMMMMM/FFFFFFFF5/SSSSSCCC3/BBBBBBBB|الأسواق|افتتاح,منتصف,إغلاق|Sample exchange,سوق تجريبي
weather|1167a9 fff8eb 16539c|sky|TTTTTTTLLXXX/FFFFFFFFFRRR4/FFFFFFFFFCCC2/MMMMMMMMSSSS2|TTTTTLLL/FFFFFFFF4/RRRRRRRR2/CCCMMSSS3/BBBBBBBB|الطقس|اليوم,غداً,الجمعة|Forecast,التوقعات
documentary|d6c6a5 fff3d8 5a522f|journal|LLFFFFFHHHHH/CCFFFFFSSSSS3/MMFFFFFSSSSS2/BBBBBBBBBBBB|TTTTTLLL/FFFFFFFF5/MMMMCCCC2/SSSSSSSS2|دفتر الطبيعة|الوادي,الحافة,القمة|Field notes,ملاحظات ميدانية
sports|122414 142e1b cbff47|pitch|LLLMMMMMMXXX/FFFFFFFFFCCC3/FFFFFFFFFSSS3/RRRRRRBBBBBB|LLMMMMXX/FFFFFFFF5/RRRRRRRR/CCCSSSSS3|الرياضة|صاحب الأرض,الضيف,التمديد|Match center,المباراة
elections|200d30 371445 f29ace|district|TTTTTTTTLLXX/FFFFFFDDDDDD4/FFFFFFCCSSSS3/BBBBBBBBBBBB|TTTTTLLL/FFFFFFFF4/DDDDDDDD2/MMMCCSSS3/BBBBBBBB|النتائج|شمال,جنوب,وسط|Sample districts,دوائر افتراضية
podcast|260910 430e1d f3c779|velvet|||بودكاست المخمل|المضيف,الضيف,أسئلة|Chapters,الفصول
coffee|553020 fff1d6 814025|brew|TTTTTTTTTLLL/CCCCCCCSSSSS5/NNNNNNNRRRRR/BBBBBBBRRRRR|TTTTTLLL/CCCCCCCC4/NNNNNNNN/SSSSSSSS3/RRRRRRRR2|قهوة وسوالف|فتح,جواب,التالي|Letters,الرسائل
debate|081d40 122f52 ffce68|duel|LLTTTTTTTTXX/CCCCCMMGGGGG4/NNNNNSSJJJJJ/RRRRRSSHHHHH2|TTTTTLLL/CCCCCCCC3/NNNNMMMM/GGGGGGGG3/JJJJHHHH/SSSSSSSS2|المناظرة|الأزرق,الذهبي,الختام|The floor,وقت الكلام
late|200e26 3e2036 ffbd72|marquee|TTTTTTTTLLXX/FFFFCCCCC DDD3/FFFFGGGGGSSS3/BBBBBBBBBBBB|TTTTTLLL/CCCCCCCC3/GGGGDDDD3/SSSSSSSS2/BBBBBBBB|آخر الليل|مقدمة,ضيف,ختام|Tonight,الليلة
whiteboard|10386f f8f9ef 134c93|chalk|LLTTTTTTTXXX/RRFFFFFFFFCC3/RRFFFFFFFFSS4/BBBBBBBBBBBB|TTTTTLLL/FFFFFFFF4/RRRRRRRR2/CCCSSSSS3|السبورة|القاعدة,الارتفاع,المساحة|Steps,الخطوات
anime|382646 633b72 ffd3ec|film|TTTTTTTTTLLL/FFFFFFVVVCCC3/FFFFFFVVVSSS2/DDDDDDDDDSSS2|TTTTTLLL/FFFFFFFF4/VVVVCCCC3/DDDDDDDD/SSSSSSSS2|رسم الأنمي|رسم,ضوء,ألوان|Timeline,الخط الزمني
art|dcb894 fcf2dd 92432c|paint|TTTTTTTTLLXX/DDFFFFFFFRRR3/DDFFFFFFFCCC3/MMMMMMMSSSSS2|TTTTTLLL/FFFFFFFF5/DDDDRRRR2/CCCSSSSS3|المرسم|مغرة,وردي,ورق|Brushes,الفُرَش
cooking|30462a fdf2d8 38612e|basil|LLTTTTTTTXXX/FFFFFFFFFRRR4/FFFFFFFFFCCC2/MMMMMMMMSSSS2|TTTTTLLL/FFFFFFFF4/RRRRRMMM3/CCCCSSSS3|مطبخ مباشر|معكرونة,طماطم,ريحان|Ingredients,المقادير
course|120d34 251a52 c2a5ff|lesson|TTTTTTTTLLXX/RRRFFFFFFCCC3/RRRFFFFFFSSS3/PPPPPPPPPSSS|TTTTTLLL/FFFFFFFF4/RRRRRCCC3/PPPPPPPP/SSSSSSSS2|دورة مباشرة|درجة,تفتيح,تغميق|Lessons,الدروس
kids|188171 fff4ca 08568d|play|LLTTTTTTTTXX/FFFFFFFFCCCC3/FFFFFFFFSSSS2/DDDDDDDDSSSS2|TTTTTLLL/FFFFFFFF4/DDDDDDDD2/CCCSSSSS3|حديقة التعلّم|نجوم,دوائر,مثلثات|How many?,كم عددها؟
lofi|201936 402f5b ffcbb2|dusk|LLFFFFFFFXXX/MMFFFFFFFCCC3/MMFFFFFFFSSS2/PPFFFFFFFSSS|TTTTTLLL/FFFFFFFF5/MMMMCCCC3/SSSSSSSS2|غرفة هادئة|دراسة,راحة,متابعة|Focus,تركيز
fantasy|072b2d 113a3d ffcd84|brass|TTTTTTTTTLLL/CCCFFFFFFRRR3/SSSFFFFFFRRR3/SSSFFFFFFPPP|TTTTTLLL/FFFFFFFF5/RRRRRRRR2/CCCCSSSS3|مكتب الخيال|المكتب,الطريق,الأرشيف|Parcels,الطرود
travel|13595b fff0cd 106466|ticket|TTTTTTTLLXXX/FFFFFFFFDDDD4/FFFFFFFFCCSS3/HHHHHHHHCCSS|LLTTTTXX/FFFFFFFF4/DDDDCCCC3/SSSSSSSS2/HHHHHHHH|رحلة مباشرة|البلدة,الميناء,السوق|Delayed route,مسار مؤخر
city|0d2648 173458 ffb67b|city|TTTTTTLLXXXX/FFFFFFFFFCCC3/FFFFFFFFFSSS3/MMMMRRRRRSSS|TTTTTLLL/FFFFFFFF5/MMMMRRRR2/CCCSSSSS3|المدينة|فيينا,بغداد,طوكيو|World time,توقيت المدن
shopping|ffd4ac fff2de 8e401f|shop|LLTTTTTTTXXX/FFFFFFFVVCCC3/FFFFFFFVVSSS3/MMMMHHHHHSSS|TTTTTLLL/FFFFFFFF4/VVVVCCCC3/MMMMSSSS2/HHHHHHHH|تسوّق مباشر|صغير,كلاسيكي,كبير|Sample offer,عرض تجريبي
fitness|121714 242925 d2fc43|sport|TTTTTTTTTLLL/CCCCCCCCMMMM4/CCCCCCCCSSSS2/RRRRRRRRSSSS|LLTTTTXX/CCCCCCCC5/MMMMRRRR2/SSSSSSSS2|تمرين|إحماء,تمرين,راحة|Intervals,الجولات
charity|104537 fff8e9 0f5e47|garden|TTTTTTTTLLXX/FFFFFFFFFCCC3/FFFFFFFFFSSS3/PPPPPPPPPSSS|TTTTTLLL/FFFFFFFF4/PPPPPPPP/CCCSSSSS3|عطاء|بذرة,ري,غرس|Demo pledges,تعهدات تجريبية
local-news|083d4a 104960 ffdb59|transit|LLTTTTTTTXXX/FFFFFFDDDRRR3/FFFFFFCCCSSS3/BBBBBBBBBBBB|TTTTTLLL/FFFFFFFF4/DDDDRRRR2/CCCSSSSS3/BBBBBBBB|نشرة المدينة|النقل,الطقس,فعاليات|Districts,الأحياء
chatting|a53629 fff0d9 90382a|social|TTTTTTTTLLXX/SSSCCCCCCDDD5/SSSNNNNNNDDD/BBBBBBBBBBBB|TTTTTLLL/CCCCCCCC4/NNNNNNNN/SSSSSDDD3/BBBBBBBB|سوالف|سفر,موسيقى,أفلام|Topics,المواضيع
paper-press|d9c7a6 f6ead2 74331c|presskit|TTTTTTTTLLXX/FFFFFFFFFCCC3/FFFFFFFFFSSS3/BBBBBBBBBBBB|TTTTTLLL/FFFFFFFF5/CCCSSSSS3/BBBBBBBB|صحيفة الأحد|محلي,عالم,فنون|The edition,العدد
scraps|928565 fff2ce 355846|journal|LLTTTTTTTXXX/RRFFFFFFFFCC4/RRFFFFFFFFSS3/PPPPBBBBBBSS|TTTTTLLL/FFFFFFFF4/CCCCRRRR3/SSSSSSSS2/PPPPPPPP|قصاصات|ملاحظة,صورة,طابع|Journal,دفتر
shift|0e1016 20232d e0ff3d|race|||سباق|بداية,قطاع,نهاية|Lap,لفة
button-club|9fdeda fff9e7 963660|buttons|TTTTTTTTTLLL/FFFFFFFFFSSS4/CCCCKKKKDDDD3/BBBBBBBBBBBB|LLTTTTXX/FFFFFFFF4/KKKKDDDD2/CCCSSSSS3|نادي الأزرار|قفز,اندفاع,حركة|Input camera,عرض الإدخال
pink-gaming|f7d8ed fff0fa 8a396d|bow|LLTTTTTTTMMM/CCCFFFFFFSSS5/NNNFFFFFFSSS/PPPPPPPPBBBB|TTTTTLLL/FFFFFFFF4/CCCCSSSS3/MMMMPPPP2|ألعاب لؤلؤية|نقرة,تتابع,مكافأة|Streak,سلسلة
horror|050908 101a17 ef9369|tape|TTTTTTTTLLXX/FFFVVVMMMCCC3/QQQUUURRRSSS3/BBBBBBBBBBBB|LLTTTTXX/FFFFVVVV3/QQQQUUUU3/MMMCCSSS3|مراقبة الليل|الردهة,القبو,البوابة|Security,المراقبة
christmas|751d1b fff2d9 156045|post|TTTFFFFFFLLL/CCCFFFFFFSSS4/NNNFFFFFFSSS/PPPFFFFFFRRR2|TTTTTLLL/FFFFFFFF5/CCCCSSSS3/PPPPRRRR2|بريد الثلج|تغليف,توصيل,فتح|Gift list,قائمة الهدايا
ramadan|090d2c 161c40 ffd58b|night|||ساعات الفانوس|الغروب,المساء,الفجر|Next,التالي
eid|075847 fff3cf 14684d|courtyard|TTTTTTTTTLLL/CCCFFFFFFSSS3/GGGFFFFFFSSS3/BBBBBBBBBBBB|TTTTTLLL/FFFFFFFF4/CCCCGGGG3/SSSSSSSS2|ساحة العيد|إرسال,استلام,فتح|Greetings,التهاني
news|123881 ffffff 143b86|bulletin|LLTTTTTTTXXX/FFFFFFFFFCCC3/FFFFFFFFFSSS3/HHHHHHHHHHHH/BBBBBBBBBBBB|LLTTTTXX/FFFFFFFF4/VVVVQQQQ2/HHHHHHHH/CCCSSSSS3|تقرير مباشر|الميناء,الشوارع,الاستوديو|Field report,تقرير الميدان`
const roleNames={F:'screen',C:'camera',G:'guest',S:'slot',R:'list',M:'metric',H:'headline',T:'title',L:'live',X:'clock',P:'goal',B:'ticker',D:'detail',K:'keys',V:'second',Q:'third',U:'fourth',N:'name',J:'guestname'}
function unpack(spec,tall){
 const lines=spec.split('/').flatMap(line=>Array(+(line.match(/\d+$/)?.[0]||1)).fill(line.replace(/[\d ]/g,'')))
 const cols=lines[0].length,dx=(tall?976:1816)/cols,dy=(tall?1600:1000)/lines.length,out={}
 lines.forEach((row,y)=>{if(row.length!==cols)throw Error(row)
 ;[...row].forEach((key,x)=>{const a=out[roleNames[key]]??=[Math.round(64+x*dx),Math.round((tall?120:52)+y*dy)]
 a[2]=Math.round(40+(x+1)*dx)-a[0];a[3]=Math.round((tall?100:32)+(y+1)*dy)-a[1]})})
 return out
}
for(const line of specifications.split('\n')){
 const [id,colors,style,wide,tall,ar,labels,head]=line.split('|')
 atlas[id]={colors:colors.split(' ').map(v=>'#'+v),style,ar,labels:labels.split(','),head:head.split(','),...(LAYOUTS[id]||{dir:'ltr',wide:unpack(wide,false),tall:unpack(tall,true)})}
}

const transitions49={"game-dev":"compile sweep","cyberpunk":"trace","esports":"snap","pixel":"tile fill","speedrun":"split flash-free wipe","retro":"window roll","voxel":"block stack","code":"cursor slide","terminal":"line reveal","lab":"split glide","pearl":"soft lift","modeling":"turn","startup":"card lift","breaking":"hard cut","arabic":"right reveal","markets":"tick","weather":"cloud drift","documentary":"ink fade","sports":"sweep","elections":"bar rise","podcast":"crossfade","coffee":"steam","debate":"clock sweep","late":"curtain","whiteboard":"chalk draw","anime":"cel flip","art":"brush wipe","cooking":"page slide","course":"underline","kids":"gentle bounce","lofi":"rain","fantasy":"carriage ride","travel":"map fold","city":"sunrise","shopping":"drawer","fitness":"ring fill","charity":"meter rise","local-news":"map unfold","chatting":"card fan","paper-press":"page curl","scraps":"paper peel","shift":"diagonal wipe","button-club":"pixel wipe","pink-gaming":"bow bounce","horror":"quiet scan","christmas":"ribbon unfurl","ramadan":"lantern fade","eid":"paper fan","news":"cut"}

;
const codeGuest={
 wide:{live:[64,40,520,64],task:[972,40,884,64],screen:[64,120,1280,720],camera:[1368,120,488,280],name:[1368,412,488,64],guest:[1368,488,488,280],guestname:[1368,780,488,60],tests:[64,862,858,146],slot:[946,862,910,146]},
 tall:{live:[64,100,420,64],task:[504,100,512,64],screen:[64,184,952,882],tests:[64,1086,952,94],camera:[64,1200,464,268],guest:[552,1200,464,268],name:[64,1480,464,64],guestname:[552,1480,464,64],slot:[64,1558,952,142]}
}
function codeEditor(tall){
 const W=tall?680:900,H=tall?630:506
 const rows=['function build(frame) {','const scene = frame.stage','const scale = 2','scene.fit(scale)','scene.render()','return scene','}','build(preview)']
 const text=(x,y,s,color,size=32)=>`<text x="${x}" y="${y}" font-family="Menlo,monospace" font-size="${size}" fill="${color}" xml:space="preserve">${s}</text>`
 const step=tall?69:55,top=tall?77:56,Y=top+step*3
 let body=`<rect width="${W}" height="${H}" fill="#091723"/><path d="M75 0V${H}" stroke="#283e50" stroke-width="2"/>`
 rows.forEach((s,i)=>{
 const y=top+i*step
 if(i===3)body+=`<rect x="76" y="${y-36}" width="${W-76}" height="48" fill="#143a36"/>`

 body+=text(21,y,21+i,'#93a9be',29)+text(i>0&&i<6?132:92,y,s,i===3?'#98f7a9':i===0||i===6?'#b8afff':'#e0edf6')
 })
 return svg49(body,'0 0 '+W+' '+H)
}
function codeSlate(scene,title,heading,message,time,t){
 const [command,symbol,sub]={
 Starting:['await studio.start()','▶',t('Preparing workspace','تجهيز مساحة العمل')],
 Break:['await host.resume()','Ⅱ',t('Session paused','الجلسة متوقفة مؤقتاً')],
 Privacy:['stream.hideSources()','◈',t('Sources hidden','المصادر مخفية')],
 Ending:['studio.close()','✓',t('Session closed','انتهت الجلسة')]
 }[scene]
 return `<section class="terminalSlate mode${scene}"><header><b dir="ltr">&lt;/&gt;　${title}</b><i>● ● ●</i></header><div><aside-marker>${{Starting:"&lt;/&gt;",Break:"☕︎",Privacy:"⚿",Ending:"✓"}[scene]}</aside-marker><em>${sub}</em><strong>${heading}</strong><span>${scene==='Starting'?time:message}</span></div>${scene==="Starting"?'<pre dir="ltr"><code style="--chars:19">const app = build()</code><code style="--chars:15">await app.run()</code></pre>':""}<footer dir="ltr"><b>❯</b><code style="--chars:${command.length}">${command}</code></footer></section>`
}

;
const roomIds=['podcast','arabic','ramadan','shift']
const extraAR={podcast:'تبديل المايك',arabic:'الخبر التالي',shift:'نقطة إضافية',ramadan:'إضاءة فانوس'}
const podcastChapters=['00:00','04:28','12:17','24:50']
const roomText={
 podcast:{chapter0:['Opening','المقدمة'],chapter1:['The big idea','الفكرة الرئيسية'],chapter2:['Deep dive','التفاصيل'],chapter3:['Takeaways','الخلاصة'],quote:['A bigger idea starts with a simple question.','تبدأ الفكرة الكبيرة بسؤال بسيط.']},
 arabic:{story0:['Baghdad opens a riverside library','افتتاح مكتبة على ضفاف دجلة في بغداد'],story1:['Basra expands its ferry service','البصرة توسّع خدمة النقل النهري'],story2:['Mosul hosts a book fair','الموصل تستضيف معرض الكتاب']}
}
function brass(x,y,s){
 return `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cy="8" rx="68" ry="12" fill="#130406"/><path d="M-52 0V-10L-21 -20H21L52 -10V0Z" fill="url(#gold)"/><rect x="-9" y="-135" width="18" height="117" fill="url(#gold)"/><path d="M-44 -153V-112Q0 -72 44 -112V-153" stroke="url(#gold)" stroke-width="9" fill="none"/><rect x="-35" y="-232" width="70" height="134" rx="34" fill="url(#gold)" stroke="#ffdf90" stroke-width="2"/><rect x="-31" y="-228" width="62" height="95" rx="30" fill="url(#grille)"/><rect x="-34" y="-138" width="68" height="7" fill="#42210e"/><circle cy="-116" r="6" fill="#241007"/></g>`
}
function velvetRoom(tall,full){
 const W=tall?1080:1920,H=tall?1920:1080,X=tall?540:700,Y=tall?1100:900
 const defs=`<defs><linearGradient id="gold">${['#663012','#eba957','#fff0bc','#ac6525','#512004','#f6ca7d'].map((v,i)=>'<stop offset="'+i/5+'" stop-color="'+v+'"/>').join('')}</linearGradient><radialGradient id="light"><stop stop-color="#ffe3a2" stop-opacity=".85"/><stop offset="1" stop-color="#ff9139" stop-opacity="0"/></radialGradient><linearGradient id="chair" x2=".35" y2="1"><stop stop-color="#fa9593"/><stop offset=".08" stop-color="#851b37"/><stop offset=".6" stop-color="#2a0411"/><stop offset="1" stop-color="#680b20"/></linearGradient><pattern id="grille" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="2.6" fill="#311104"/></pattern></defs>`
 const lamp=`<g transform="translate(52 235)"><ellipse cy="140" rx="340" ry="450" fill="url(#light)"/><path d="M0 -240V-90" stroke="#eba056" stroke-width="8"/><path d="M-120 0A120 104 0 0 1 120 0Z" fill="url(#gold)"/><ellipse rx="120" ry="10" fill="#ffe89e"/></g>`
 const chair=`<path d="M40 435Q-4 170 0 90Q5 0 200 15T390 120L368 430Z" fill="url(#chair)" stroke="#b65b50" stroke-width="4"/><rect x="36" y="338" width="356" height="88" rx="42" fill="url(#chair)"/>`
 const chairs=tall?'':`<g transform="translate(12 510)">${chair}</g><g transform="translate(1360 510) scale(-1 1)">${chair}</g>`
 const table=`<g transform="translate(${X} ${Y})"><path d="M-473 -34V0C-400 50 400 50 473 0V-34Z" fill="url(#gold)"/><ellipse cy="-34" rx="473" ry="47" fill="#402320" stroke="#f8c580" stroke-width="4"/><ellipse cy="-39" rx="462" ry="39" fill="#211317"/><circle cy="-88" r="109" fill="url(#light)"/><rect x="-29" y="-132" width="58" height="94" rx="9" fill="url(#gold)"/><rect x="-26" y="-126" width="52" height="84" fill="url(#grille)"/><path d="M0 -130q-15 -15 3 -38q14 27 -3 38" fill="#fff5bb"/></g>`
 return defs+lamp+chairs+table+brass(tall?148:620,Y-35,tall?.83:.93)+brass(tall?932:780,Y-35,tall?.83:.93)
}
function cityRoom(old){
 const skyline=many49(25,i=>{let h=50+(i*113)%154;return `<g transform="translate(${i*42} ${405-h})"><rect width="52" height="${h}" fill="${i%2?'#211936':'#171a38'}"/>${many49(8,j=>'<rect x="'+(j%2*20+5)+'" y="'+(7+Math.floor(j/2)*14)+'" width="8" height="7" fill="'+((i+j)%3?'#ffc571':'#8779b8')+'"/>')}</g>`})
 const landmark=old?`<path d="M432 404V281H668V404Z M436 280Q423 220 550 145Q683 225 665 280Z" fill="url(#dome)" stroke="#ffc679" stroke-width="4"/><path d="M550 145V104" stroke="#ffd99b" stroke-width="6"/>${[362,740].map(x=>'<g transform="translate('+x+' 0)"><path d="M-19 400V137L0 61L19 137V400Z" fill="#805147"/><path d="M-26 144H26M-25 173H25M-22 212H22" stroke="#ffd48a" stroke-width="11"/></g>').join('')}`:`<path d="M0 400Q120 235 240 400Q360 235 480 400Q600 235 720 400Q840 235 960 400" stroke="#f5c177" stroke-width="11" fill="none"/><path d="M0 395H960" stroke="#fce2ab" stroke-width="16"/>`
 return svg49(`<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#091335"/><stop offset=".68" stop-color="${old?'#e78280':'#616ca1'}"/><stop offset=".7" stop-color="#181a3e"/><stop offset="1" stop-color="#122344"/></linearGradient><linearGradient id="dome"><stop stop-color="#f8af59"/><stop offset=".33" stop-color="#517e89"/><stop offset="1" stop-color="#0e1e3d"/></linearGradient></defs><rect width="960" height="600" fill="url(#sky)"/>${skyline+landmark}${many49(200,i=>'<rect x="'+(i%18*54+Math.sin(i)*10)+'" y="'+(416+i*43%180)+'" width="'+(7+i%27)+'" height="3" fill="'+(i%4?'#ebb375':'#929cda')+'" opacity="'+(.25+i%5*.14)+'"><animate attributeName="opacity" values=".4;.96;.4" dur="'+(2+i%4)+'s" repeatCount="indefinite"/></rect>')}`,'0 0 960 600')
}
function lantern(x,y){
 return `<g transform="translate(${x} ${y})"><path d="M0 -400V0" stroke="#ffcf7e" stroke-width="5"/><path d="M0 0L42 42L35 151L0 191L-35 151L-42 42Z" stroke="#d39941" stroke-width="8" fill="#35213c"/><path d="M0 20L27 51L18 144L0 168L-18 144L-27 51Z" fill="#ffe09b" style="filter:drop-shadow(0 0 18px #ffa737)"/><path d="M-40 54H40M-38 140H38M0 10V170" stroke="#8e5021" stroke-width="7"/></g>`
}
function roomMask(id,tall,full,rtl,W,H,scene){
 if(id==='podcast'&&scene==='Host')return brass(W*.52,H*.65,.82)
 if(id==='podcast')return '<g class="velvetRoom" transform="'+(rtl?'translate('+W+' 0) scale(-1 1)':'translate(0 0)')+'">'+velvetRoom(tall,full)+'</g>'
 if(id==='ramadan')return '<pattern id="tilesRoom" width="68" height="68" patternUnits="userSpaceOnUse"><path d="M0 34L34 0L68 34L34 68Z M10 10H58V58H10Z" fill="none" stroke="#d59945" stroke-width="2" opacity=".27"/></pattern><rect width="100%" height="100%" fill="url(#tilesRoom)"/>'+lantern(tall?123:285,12)+lantern(W-(tall?123:285),12)
 return ''
}
function guestRoom(id,tall){
 if(id==='arabic')return tall?{live:[64,120,420,64],clock:[600,120,416,64],guest:[64,228,460,650],camera:[556,228,460,650],guestname:[64,900,460,80],name:[556,900,460,80],headline:[64,1000,952,190],slot:[64,1210,952,340],ticker:[0,1580,1080,110]}:{live:[1480,50,376,70],clock:[64,50,420,70],camera:[1200,154,656,595],guest:[64,154,656,595],name:[1200,769,656,74],guestname:[64,769,656,74],slot:[750,154,420,689],headline:[64,862,1792,108],ticker:[0,992,1920,88]}
 if(id==='shift')return tall?{live:[64,120,420,64],score:[506,120,510,64],game:[0,204,1080,610],camera:[64,842,466,326],guest:[550,842,466,326],lap:[64,1190,952,120],slot:[64,1330,952,350]}:{game:[0,0,1312,736],camera:[1340,50,516,314],guest:[1340,392,516,314],score:[64,770,556,200],lap:[644,770,550,200],slot:[1218,770,638,200]}
 if(id==='ramadan')return tall?{live:[346,120,388,64],camera:[64,245,460,594],guest:[556,245,460,594],name:[64,860,460,72],guestname:[556,860,460,72],slot:[64,960,952,402],next:[64,1390,952,160],goal:[64,1570,952,100]}:{live:[760,36,400,64],camera:[64,205,590,567],guest:[1266,205,590,567],name:[64,795,590,80],guestname:[1266,795,590,80],slot:[680,205,560,438],next:[680,665,560,210],goal:[440,910,1040,88]}
}
function roomSlate(b,scene,heading,sub,title,tall,idx,t){
 const id=b.id,kind=atlas[id].style,velvet=id==='podcast'
 let art=id==='shift'&&scene==='Starting'?'<div class="gridLights">'+many49(5,i=>'<i style="--step:'+i+'"></i>')+'</div>':id==='ramadan'||id==='arabic'?cityRoom(id==='ramadan'):velvet?'':program(b,idx)
 const glyph={Starting:'◆',Break:'Ⅱ',Privacy:'▣',Ending:'✦'}[scene]
 if(scene==='Privacy'||id==='shift'&&scene!=='Starting')art=''
 if(id==='shift'&&scene!=='Privacy')art=svg49('<defs><linearGradient id="tarmac" x2="0" y2="1"><stop stop-color="#aa5744"/><stop offset=".5" stop-color="#242339"/><stop offset="1" stop-color="#10121f"/></linearGradient></defs><rect width="960" height="540" fill="url(#tarmac)"/><path d="M470 240L-180 540H1140L490 240Z" fill="#141620"/>'+many49(32,j=>'<path d="M480 250L'+(j*82-800)+' 600" stroke="'+(j%3?'#fff3':'#ecfe75')+'" stroke-width="4" stroke-dasharray="48 225"/>')+'<g transform="translate(480 415)"><path d="M-145 56L-131 -7L-79 -58H79L131 -7L145 56Z" fill="#070a15"/><path d="M-93 -12L-69 -46H69L93 -12Z" fill="#2c3040"/><path d="M-132 10H-42M42 10H132" stroke="#ff4844" stroke-width="10" style="filter:drop-shadow(0 0 11px red)"/></g>','0 0 960 540')+art
 if(tall&&id==='arabic')art=art.replace('M0 400Q120 235 240 400Q360 235 480 400Q600 235 720 400Q840 235 960 400','M240 384Q358 324 480 329T720 380M360 380V294M600 380V294M360 297Q480 370 600 297M432 339V390M526 338V390')
 if(art)art=art.replace('<svg ','<svg preserveAspectRatio="xMidYMid slice" ')
 return `<div class="roomSlate ${kind}Slate ${scene}"><div class="scenic">${art}</div><div class="slateText"><em>${title}</em><b>${glyph}</b><strong>${heading}</strong><span>${sub}</span></div>${velvet?'<i></i><i></i>':''}</div>`
}
// Each intermission follows the visual language of the program. No live sources on slates.
const identity={
 'game-dev':['split','{ }'],'cyberpunk':['slash','// 06'],esports:['arena','VS'],pixel:['tile','♥ ♥ ♥'],speedrun:['rail','00:01'],retro:['window','_ □ ×'],voxel:['tile','▦'],terminal:['console','>_'],lab:['split','A / B'],pearl:['disc','◯'],modeling:['disc','◈'],startup:['window','↗'],breaking:['flash','●'],markets:['rail','↗ %'],weather:['disc','☀'],documentary:['print','N · 48°'],sports:['arena','45′'],elections:['flash','✓'],coffee:['print','✉'],debate:['split','A · B'],late:['marquee','★'],whiteboard:['print','∆'],anime:['strip','24 fps'],art:['disc','✳'],cooking:['print','◷'],course:['rail','01 / 03'],kids:['tile','★ ✦ ★'],lofi:['window','♫'],fantasy:['disc','✧'],travel:['strip','✈'],city:['flash','◉'],shopping:['rail','✧'],fitness:['arena','+ 1'],charity:['disc','♡'],'local-news':['rail','12 →'],chatting:['window','…'],'paper-press':['print','¶'],scraps:['strip','✂'],'button-club':['tile','A + B'],'pink-gaming':['marquee','♡'],horror:['console','CAM 01'],christmas:['strip','❆'],eid:['marquee','☾'],news:['flash','●']
}
function studioCover(b,scene,heading,sub,title,idx){
 const [style,badge]=identity[b.id]
 const content=scene==='Privacy'?'':b.action?illustrated(b.id,idx,true,true):b.id==='lofi'?illustrated('tea',1,true,true):program(b,idx)
 return `<div class="roomSlate illustratedSlate ${scene} theme-${style}"><div class="scenic">${content}</div><div class="slateText"><em>${title}</em><b dir="ltr">${scene==='Privacy'?'▣':badge}</b><strong>${heading}</strong><span>${sub}</span></div></div>`
}
function uniqueGuest(b,a,tall){
 const w=tall?1080:1920,h=tall?1700:1020
 const plan=a[tall?'tall':'wide']
 const base=Object.fromEntries(Object.entries(plan).map(([k,v])=>[k,[...v]]))
 if(base.camera&&base.guest)return base
 if(base.screen&&base.camera){
 const first=base.screen,other=base.camera
 delete base.screen
 if(first[2]*first[3]>other[2]*other[3]){base.camera=first;base.guest=other}else base.guest=first
 return base
 }
 if(base.camera&&base.camera[2]>610){
 const [x,y,width,height]=base.camera
 if(tall){base.camera=[x,y,width,height/2-10];base.guest=[x,y+height/2+10,width,height/2-10]}
 else{base.camera=[x,y,width/2-10,height];base.guest=[x+width/2+10,y,width/2-10,height]}
 return base
 }
 return {camera:[64,100,(w-152)/2,h-450],guest:[w/2+12,100,(w-152)/2,h-450],slot:[64,h-320,w-128,300]}
}
function enrichFeed(b,svg,k,feature){
 const {id}=b,m=many49
 const p=(d,f,s='none',w=1)=>`<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`
 const g=(x,y,r,body)=>`<g transform="translate(${x} ${y}) rotate(${r})">${body}</g>`
 const c=(x,y,r,f)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`
 const rect=(x,y,w,h,f)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`
 const bloom=(x,y,s,color)=>`<g transform="translate(${x} ${y}) scale(${s})">${m(7,i=>g(0,0,i*51,p('M0 0Q-40 -58 0 -75Q45 -61 0 0',color,'#ffecdb',2)))}${c(0,0,15,'#f8cf69')}</g>`
 const plant=(x,y,color)=>g(x,y,0,p('M0 80Q-13 -2 14 -144','none',color,5)+m(8,i=>g(i,-i*15,i%2?34:-46,p('M0 0Q-29 -48 3 -77Q36 -53 0 0',color))))
 const trail=m(8,i=>g(i*145,320-i%3*19,0,p('M-42 32L0 -92L42 32Z','#1d3844')+p('M-35 -6L0 -108L35 -6Z','#27525a')))
 let f=''
 if(id==='shift'||id==='speedrun')f=m(2,i=>`<g transform="translate(${960*i} 0) scale(${i?-1:1} 1)">${m(9,j=>g(j*43,274,0,p('M-35 45L0 -'+(115-j*11)+'L34 45Z','#162437')))}${p('M0 365L422 243L0 396Z','#d4c7b1')}${m(8,j=>p('M'+j*52+' '+(367-j*16)+'v30','none','#605f68',6))}</g>`)
 if(id==='pixel'||id==='pink-gaming'||id==='button-club'){
 const candy=id==='pink-gaming',leaf=candy?'#ff88ac':'#318164'
 f=m(21,i=>rect(47*i,385+i*37%120,20,19,candy?'#ffcca9':'#e19d6a'))+m(2,i=>g(i*843+56,330,0,rect(-15,-150,32,150,'#60374e')+m(25,j=>rect(j*59%147-78,-220+j*71%114,33,38,[leaf,candy?'#ffcae5':'#67ac65',candy?'#ffddeb':'#95db69'][j%3]))+m(5,j=>bloom(j*32-60,-j%2*22,.23,candy?'#ff4a95':'#fff4b1'))))
 }
 if(id==='voxel')f=m(4,i=>g(310+i*109,168+(i%2)*37,0,rect(-7,-57,16,71,'#885431')+p('M-36 -14L-36 -91L0 -109L36 -91V-14L0 5Z','#347553')+p('M-36 -91L0 -109L36 -91L0 -71Z','#aad75e')+p('M0 -71L36 -91V-14L0 5Z','#275240')))
 if(id==='cyberpunk')f=m(2,i=>g(i*845,100,0,m(8,j=>rect(0,j*26,96-j*8,6,j%2?'#fe47ca':'#60ffff'))))
 if(id==='fantasy'||id==='lofi'||id==='coffee'){
 const cozy=id==='coffee'
 f=rect(0,0,32,540,'#492726')+rect(928,0,32,540,'#492726')+rect(0,510,960,30,'#562d22')+plant(65,480,'#27745e')+plant(890,450,'#4e8567')
 if(!cozy)f+=p('M0 24Q470 179 960 28','none','#533236',5)+m(14,i=>{let y=27+77*Math.sin(i/13*Math.PI);return c(70*i,y,27,'#fabb4222')+c(70*i,y,10,'#ffe295')})
 if(id==='fantasy')f+=rect(120,432,695,78,'#5b3325')+rect(120,432,695,12,'#e1ae5c')+m(8,i=>rect(135+i*22,364+i*7%30,19,68-i*7%30,['#a54643','#e4bf79','#257676'][i%3]))
 }
 if(id==='art')f=plant(365,411,'#4d7348')+bloom(371,240,1.3,'#b63d40')+bloom(509,335,.74,'#e39641')+bloom(647,211,.9,'#984948')
 if(id==='charity'||id==='documentary'||id==='christmas')f=trail+m(22,i=>g(i*49,513-i*43%87,0,p('M-32 48L0 -49L32 48Z',id==='christmas'?'#f0f9ff':'#173e32')))
 if(id==='anime'){
 const fox=g(490,295+k*10,k*3-4,p('M-77 -44L-128 -167L-14 -116Q12 -126 39 -110L146 -143L93 -27Q129 45 14 104Q-99 52 -77 -44Z',k===0?'#fff5e3':'#ec8150','#422248',8)+p('M-79 -5L-9 13L16 38L42 13L98 0Q71 77 14 99Q-53 61 -79 -5','#fff4d6')+p('M-44 -5q17 -20 36 0M38 -5q18 -20 34 0','none','#27172e',8)+p('M4 35L29 35L16 49Z','#29162e'))
 f=(feature?'<g opacity=".36" transform="translate(-60 0)">'+fox+'</g>':'')+fox+m(14,i=>bloom(i*99%950,47+i*87%401,.18,'#fcbfcd'))
 }
 if(id==='cooking')f=m(6,i=>g(i%2?840:112,120+Math.floor(i/2)*148,0,c(0,0,56,'#ede5d4')+m(6,j=>c(21*Math.sin(j),21*Math.cos(j),15,['#ac3629','#397c38','#e8bf60'][i%3]))))
 if(id==='city')f=g(475,272,0,[p('M-55 0L-18 -120L0 -268L22 -120L55 0Z','#45405f'),p('M-140 20Q-145 -116 0 -128Q142 -109 140 20Z','#377179'),p('M-60 0L-20 -144L0 -244L22 -144L65 0ZM-38 -84H45M-12 -160H14','none','#e76039',12)][k])
 if(id==='weather')f=m(4,i=>g(220+i*163,185+i%2*105,0,c(0,0,22,'#ffed97')+c(19,19,19,'#fff')+c(39,14,24,'#fff')+rect(6,23,53,14,'#fff')))
 if(id==='horror')f=p('M28 104V28H125M837 28H931V104M28 432V510H125M837 510H931V432','none','#d8ebdd',6)+c(885,68,13,'#ea5542')
 if(id==='eid')f=m(8,i=>g(75+i*116,112,0,p('M0 0L-38 -79H38Z',['#fff0aa','#b87046','#367960'][i%3])))
 if(id==='retro')f=m(3,i=>g(125,110+i*109,0,rect(0,0,55,47,'#ebc455')+rect(0,-12,28,12,'#ffda88')+rect(0,9,55,36,'#ffedaa')))
 if(f)svg.insertAdjacentHTML('beforeend',f)
}

;
// Each imprint is drawn on a 48-unit square. The same mark signs the camera, slates and guest rail.
const imprints={}
function sign(rows){
 for(const row of rows.trim().split('\n')){
 const [id,finish,path]=row.split('|')
 imprints[id]={finish,path}
 }
}
function stamp(id,size=52){
 return '<svg class="stamp" width="'+size+'" height="'+size+'" viewBox="0 0 48 48" aria-hidden="true"><path d="'+imprints[id].path+'" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
}
function trim65(id,n,x,y,w,h,d){
 if(!imprints[id])return ''
 const {finish,path}=imprints[id],cam=n==='camera'||n==='guest',r=Math.min(w,h)
 const detail={foil:'2 10',ribbon:'50 9 6 9',stitch:'10 6',neon:'100 7 28 7',sprocket:'9 14',print:'180 6 3 6',glass:'460 30'}[finish]
 return '<g transform="translate('+x+' '+y+')" pointer-events="none"><path d="'+d+'" stroke="var(--surface)" fill="none" stroke-width="12"/><path d="'+d+'" stroke="var(--glow)" fill="none" stroke-width="7" stroke-dasharray="'+detail+'"/>'+(cam?'<g transform="translate('+(w/2-24)+' '+(h-50)+')"><circle cx="24" cy="24" r="30" fill="var(--surface)" stroke="var(--glow)" stroke-width="3"/><path d="'+path+'" stroke="var(--glow)" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="3"/></g>':'')+'</g>'
}
function dress65(stage,id,scene){
 if(!imprints[id])return
 const {finish,path}=imprints[id]
 stage.dataset.finish=finish
 const ground=stage.querySelector('.surface49')
 ground.insertAdjacentHTML('beforeend','<svg width="100%" height="100%"><defs><pattern id="imprint" width="148" height="148" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)"><path d="'+path+'" transform="translate(30 30) scale(1.6)" stroke="var(--glow)" stroke-width="2" fill="none"/></pattern></defs><rect width="100%" height="100%" fill="url(#imprint)" opacity=".16"/></svg>')
 const slate=stage.querySelector('.slateText')
 if(slate){
 let mark=slate.querySelector('b')
 if(mark)mark.innerHTML=stamp(id,98)
 const scenic=stage.querySelector('.scenic svg')
 if(scenic)scenic.setAttribute('preserveAspectRatio','xMidYMid slice')
 if(scene==='Privacy')stage.querySelector('.scenic').innerHTML='<div class="seal">'+stamp(id,300)+'</div>'
 }
}
sign(`
coffee|print|M6 17H34V26Q34 38 20 38T6 26ZM34 19Q49 18 42 27L34 30M5 42H39M15 12Q10 9 16 4M23 12Q18 7 24 3
debate|ribbon|M4 8H31V27H15L9 34V27H4ZM36 16H44V36H39V42L31 36H20M10 15H24M10 21H18
late|foil|M35 6A20 20 0 1 0 43 31Q15 34 35 6ZM12 17L16 20L19 17M37 9V21M31 15H43
documentary|stitch|M5 35L18 10L32 35ZM24 21L31 13L44 35H32M12 22L17 24L21 19M6 41H42
markets|neon|M5 5V42H44M9 29L19 18L28 25L43 8H33M43 8V17M15 32V36M24 28V36M33 25V36
elections|glass|M9 21L25 4L39 18L29 29M14 18L19 24L29 14M15 29H35M4 41V24H11M38 24H44V41H4
`)
sign(`travel|stitch|M4 13L16 7L31 12L44 6V35L31 41L16 36L4 42ZM16 8V36M31 13V40M8 28Q24 11 38 25M36 19L40 25L33 27
city|glass|M4 41H45M7 39V21H18V40M18 18V11H28V40M23 11V4M28 21H40V39M12 27V30M34 25V31
local-news|ribbon|M8 37V12Q8 5 15 5H33Q40 5 40 12V37ZM9 24H39M10 13H38M14 30H18M30 30H34M14 38V43M34 38V43
news|glass|M5 8H43V34H5ZM13 42H35M24 35V41M12 15H21V25H12ZM27 15H36M27 21H36M27 27H32
breaking|ribbon|M4 19H17L38 7V39L17 27H4ZM12 29L15 41H22L19 30M44 16V31M30 13V34
weather|foil|M7 35A8 8 0 0 1 11 20A13 13 0 0 1 37 21A7 7 0 1 1 37 35ZM17 41L14 44M29 41L26 44M11 8L7 4M39 9L43 5`)
sign(`speedrun|neon|M18 4H30M24 5V11M35 14L40 9M24 12A16 16 0 1 1 23.9 12M24 28L33 19M5 18H14M3 25H11
cyberpunk|neon|M24 4L6 26H21L15 44L42 18H26L34 4ZM5 11H12M33 37H42
esports|ribbon|M12 5H36V18A12 12 0 0 1 12 18ZM12 10H4Q4 24 14 24M36 10H44Q44 24 34 24M24 31V39M14 42H34
sports|stitch|M24 4A20 20 0 1 1 23.9 4M24 14L34 21L30 32H18L14 21ZM24 14V4M14 21L6 17M34 21L42 17M18 32L13 40M30 32L35 40
game-dev|glass|M12 12L4 24L12 36M36 12L44 24L36 36M18 14L32 24L18 34Z
voxel|print|M4 13L24 4L44 13V34L24 44L4 34ZM4 13L24 23L44 13M24 23V44M14 18L34 9M4 24L24 34L44 24`)
sign(`pixel|sprocket|M6 38V28H12V18H20V12H32V6H42V23H36V31H26V37H12V43ZM14 34L34 16
retro|print|M4 6H44V40H4ZM4 15H44M9 10H11M17 10H19M16 21L31 28L24 30L22 37Z
button-club|ribbon|M12 12H36Q43 12 44 34Q44 44 32 32H16Q4 44 4 34Q5 12 12 12ZM11 22H21M16 17V27M30 24H31M36 19H37
pink-gaming|foil|M24 20Q1 0 5 24Q6 35 24 24Q42 35 43 24Q47 0 24 20ZM22 25L14 41M26 25L35 41M20 22H28
horror|neon|M3 24Q24 -2 45 24Q24 50 3 24ZM24 15A9 9 0 1 1 23.9 15M24 20V28M5 10V5H12M36 43H43V38
christmas|stitch|M4 12H44V39H4ZM4 13L24 29L44 13M5 38L17 24M43 38L31 24M18 7H30
eid|foil|M23 5Q5 15 7 28V42H41V28Q43 15 23 5ZM29 16Q17 28 34 31A12 12 0 1 1 29 16Z`)
sign(`terminal|neon|M4 6H44V42H4ZM12 17L20 24L12 31M26 31H37
lab|glass|M17 5H31M20 6V20L6 39Q5 43 12 43H36Q43 43 42 39L28 20V6M15 27H33M20 36H21M28 32H29
pearl|foil|M24 6A18 18 0 1 1 23.9 6M12 24Q13 13 24 12M31 34L34 31
modeling|stitch|M4 30L15 25L21 15H31L38 25L44 28V34H39M27 34H18M6 34H4V30M12 29A5 5 0 1 0 12.1 29M33 29A5 5 0 1 0 33.1 29M19 24H34
startup|ribbon|M12 28Q21 5 43 5Q43 27 20 36ZM12 28H4L13 16H20M20 36V44L32 35V28M12 35L5 42M30 14A4 4 0 1 1 29.9 14
shopping|print|M7 16H41L44 42H4ZM16 22V12A8 8 0 0 1 32 12V22M11 28H37`)
sign(`anime|sprocket|M4 10H44V38H4ZM12 10V38M36 10V38M20 17L30 24L20 31ZM8 15V18M8 28V31M40 15V18M40 28V31
art|print|M29 29L44 5L18 22ZM18 24Q7 24 6 36L3 42Q28 42 25 29M9 34L14 37
cooking|stitch|M5 22H43L36 39H12ZM4 17H44M20 16V11H28V16M12 12Q8 8 12 4M36 12Q32 8 36 4
course|glass|M4 7Q15 4 24 12Q33 4 44 7V38Q32 35 24 42Q16 35 4 38ZM24 12V42M10 15L18 17M10 22L18 24
kids|foil|M24 4L30 17L45 19L34 30L36 44L24 37L12 44L14 30L3 19L18 17ZM18 25L22 29L30 21
whiteboard|print|M6 38L11 26L33 4L43 14L21 36L6 38ZM11 26L21 36M26 11L36 21M5 44H43
fitness|ribbon|M4 18V30M10 11V37M16 16V32M16 24H32M32 16V32M38 11V37M44 18V30`)
sign(`lofi|glass|M6 30V23A18 18 0 0 1 42 23V30M6 25H15V40H9Q4 40 4 33ZM42 25H33V40H39Q44 40 44 33Z
fantasy|foil|M24 3L29 18L44 23L29 28L24 45L19 28L4 23L19 18ZM36 5V13M32 9H40M8 32V42M3 37H13
charity|stitch|M24 38L6 21C-1 6 18 2 24 14C30 2 49 6 42 21ZM8 36Q24 50 40 36
chatting|ribbon|M17 11A7 7 0 0 1 31 11V23A7 7 0 0 1 17 23ZM10 21A14 14 0 0 0 38 21M24 36V43M16 43H32
paper-press|print|M9 35V5H43V37Q43 43 37 43H8Q3 43 3 37V14M15 12H36M15 19H24V29H15ZM29 19H37M29 27H37M15 36H37
scraps|stitch|M10 5L44 11L38 44L4 38ZM14 12L37 16L33 33L10 29ZM12 25L22 20L33 30`)
sign(`abbey|foil|M6 42V23Q6 13 24 4Q42 13 42 23V42ZM24 15V37M15 24H33M24 15L33 24L24 33L15 24Z
berry|glass|M8 17Q24 10 40 17Q42 32 24 43Q6 32 8 17ZM24 14L16 5M24 14L30 4M16 23H17M29 25H30M23 32H24
petal|stitch|M24 19Q10 1 24 5Q38 1 24 19Q42 4 44 21Q42 30 29 25Q44 41 30 42L24 30Q17 49 9 38Q4 32 19 25Q1 28 5 15Q11 8 24 19Z
volt|neon|M5 33L16 13L22 32L32 5L35 25H44M9 41H40
lunar|foil|M32 6A19 19 0 1 0 43 31Q15 34 32 6ZM6 33Q-4 44 23 32T43 13
brut|ribbon|M6 5H42V43H6ZM6 26L42 11M6 37L42 22M14 10V16M20 10V13
tea|print|M5 17H32V35H5ZM32 21Q46 20 40 29L32 31M3 41H41M13 11L16 6M22 11L25 6
ridge|glass|M4 35L15 17L24 26L31 8L44 35ZM9 41H40M25 21L31 24L36 18`)
Object.assign(identity,{abbey:['arena','✣'],berry:['window','♡'],petal:['print','❀'],volt:['slash','ϟ'],lunar:['disc','◒'],brut:['flash','//'],tea:['split','♨'],ridge:['rail','△']})
sign(`nashra|ribbon|M4 12H44V36H4ZM9 18H20V30H9ZM25 18H39M25 25H39M25 31H34
warsha|print|M4 41L41 4V41ZM20 35L35 20V35ZM8 12H19M14 6V18
sadu|stitch|M4 24L24 4L44 24L24 44ZM14 24L24 14L34 24L24 34ZM21 24H27
stickers|glass|M8 6H40V26L23 43H8ZM24 42V27H40M15 14V17M27 14V17M15 22Q20 26 26 22
cinema|sprocket|M4 11H44V18Q33 24 44 31V38H4V31Q15 24 4 18ZM31 15V18M31 22V25M31 29V32
radio|foil|M6 17H42V40H6ZM9 17L36 4M18 22A6 6 0 1 0 18.1 22M29 24H37M29 30H37
comic|ribbon|M5 6H43V34H26L11 44L14 34H5ZM25 12L22 22M21 27V28
quiet|glass|M4 26Q8 19 14 26T24 26T34 26T44 26M12 34Q18 29 24 34T36 34M21 11L24 5L27 11L33 14L27 17L24 22L21 17L15 14Z`)
const heritage=`nashra|النشرة|0b2265 ffffff 0b2265|LLTTTTTTTXXX/FFFFFFFFCCCC4/FFFFFFFFSSSS2/HHHHHHHHHHHH/BBBBBBBBBBBB|TTTTTLLL/FFFFFFFF4/HHHHHHHH/CCCCSSSS4/BBBBBBBB|flash|Brief,Report,Recap|موجز,تقرير,ملخص|news
warsha|الورشة|e3ecf2 f9fcff 983100|TTTTTTTTMMMM/RRRFFFFFFFFF4/CCCFFFFFFFFF3/SSSSSSSSSLLL|LLTTTTTT/FFFFFFFF5/RRRRCCCC3/MMMMMMMM/SSSSSSSS2|window|Plan,Measure,Build|خطة,قياس,بناء|whiteboard
sadu|السدو|8d1a2f 211515 eeb03c|TTTTTTTTTLLL/CCCCCGGGGGSS5/NNNNNJJJJJSS/BBBBBBBBBBBB|LLTTTTTT/CCCCCCCC3/NNNNNNNN/GGGGGGGG3/JJJJJJJJ/SSSSSSSS2|rail|Thread,Pattern,Story|خيط,نقشة,قصة|coffee
stickers|ملصقات|5a2be0 fff7ec 5728ac|LLFFFFFFFFFF2/CCFFFFFFFFFF4/MMMMSSSSSSSS2|LLLMMMMM/CCCCCCCC3/FFFFFFFF5/SSSSSSSS2|tile|Combo,Heart,Star|سلسلة,قلب,نجمة|pixel
cinema|سينما|100e14 20131d ffbf58|LLLTTTTTTXXX/FFFFFFFFFCCC4/FFFFFFFFFSSS2/HHHHHHHHHSSS|TTTTTTLL/FFFFFFFF5/HHHHHHHH/SSSSSCCC4|strip|Opening,Act,Credits|افتتاح,فصل,ختام|documentary
radio|الإذاعة|221b19 372323 ffdeaa|TTTTTTTTLLXX/FFFFCCCCGGGG4/FFFFNNNNJJJJ/MMMMSSSSSSSS2|TTTTTLLL/FFFFFFFF3/CCCCGGGG4/MMMMMMMM/SSSSSSSS2|disc|On air,Interview,Recap|الهواء,حوار,ملخص|podcast
comic|كوميك|ffda24 fff9ed 13112a|TTTFFFFFFFFF2/CCCFFFFFFFFF3/SSSFFFFFFFFF2/SSSMMMMMMLLL|TTTTTLLL/CCCFFFFF5/MMMMMMMM/SSSSSSSS3|slash|Burst,Zoom,Impact|دفعة,تكبير,صدمة|esports
quiet|هدوء|edf5fa 162736 b3f3de|LLTTTTTTTTXX/FFFFFFFFFFCC4/FFFFFFFFFFSS3|LLTTTTTT/FFFFFFFF6/CCCSSSSS4|split|Focus,Notes,Pause|تركيز,ملاحظات,استراحة|terminal`
for(const row of heritage.split('\n')){
 const [id,ar,palette,w,t,design,en,labels,sampleId]=row.split('|'),colors=palette.split(' ').map(v=>'#'+v)
 const b=boards.find(item=>item.id===id)
 Object.assign(b,{sampleId,tone:colors[2],keys:en.split(','),values:['01','02','03'],label:'Chapter',tools:en})
 atlas[id]={ar,colors,style:id,labels:labels.split(','),dir:'ltr',head:['Chapter','الفصل'],wide:unpack(w,false),tall:unpack(t,true)}
 identity[id]=[design,'✧']
 companion[id]=['Next chapter']
 extraAR[id]='الفصل التالي'
 transitions49[id]=design
}
const painted65=["coffee", "esports", "voxel", "travel", "city", "local-news", "news", "breaking", "sports", "speedrun", "cyberpunk", "game-dev", "pixel", "weather", "documentary", "markets", "elections", "debate", "terminal", "lab", "pearl", "modeling", "startup", "art", "cooking", "course", "kids", "whiteboard", "lofi", "fantasy", "late", "chatting", "anime", "shopping", "fitness", "charity", "paper-press", "scraps", "button-club", "pink-gaming", "horror", "christmas", "eid", "retro", "abbey", "berry", "petal", "volt", "lunar", "brut", "tea", "ridge", "quiet", "nashra", "warsha", "sadu", "stickers", "cinema", "radio", "comic", "podcast", "shift", "ramadan", "arabic", "code"]
function set65(stage,id,scene){
 if(!painted65.includes(id))return
 const mode=stage.classList.contains('portrait49')?'tall':'wide'
 stage.dataset.paint=id
 stage.dataset.scene=scene
 stage.style.setProperty('--set','url("'+(window.prefs?.backdrop||window.setImages?.[mode]||'packs/'+id+'/'+mode+'.webp')+'")')
 for(const surface of stage.querySelectorAll('.surface49,.illustratedSlate')){
 surface.insertAdjacentHTML('afterbegin','<div class="air65"></div>')
 }
 stage.querySelectorAll('.illustratedSlate .scenic').forEach(el=>el.replaceChildren())
}

;
const feedNames=['screen','game','camera','guest','field','second','third','fourth']
const fmtTime=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const many49=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const svg49=(body,view='0 0 300 160')=>'<svg width="100%" height="100%" viewBox="'+view+'" aria-hidden="true">'+body+'</svg>'
function path49(w,h,style,role,shape){
 const camera=role==='camera'||role==='guest',x=w/2,y=h/2
 if(camera&&(shape==='Round'||shape==='Auto'&&['velvet','race','radio','stickers'].includes(style))){let r=Math.min(x,y)-5;return 'M'+(x-r)+' '+y+'a'+r+' '+r+' 0 1 1 '+r*2+' 0a'+r+' '+r+' 0 1 1 '+(-2*r)+' 0'}
 if(camera&&shape==='Auto'&&['arch','night','courtyard','brass','sadu'].includes(style))return 'M5 '+(h-5)+'V'+h*.35+' Q5 '+h*.17+' '+x+' 5 Q'+(w-5)+' '+h*.17+' '+(w-5)+' '+h*.35+'V'+(h-5)+'Z'
 let d=Math.min(36,w*.09,h*.12)
 if(['slash','grid','race','sport','pitch','transit'].includes(style))return 'M5 '+d+'L'+d+' 5H'+(w-5)+'V'+(h-d)+'L'+(w-d)+' '+(h-5)+'H5Z'
 if(['matrix','press','block','tape','os','market','presskit','bulletin'].includes(style))d=6
 return 'M5 '+d+'Q5 5 '+d+' 5H'+(w-d)+'Q'+(w-5)+' 5 '+(w-5)+' '+d+'V'+(h-d)+'Q'+(w-5)+' '+(h-5)+' '+(w-d)+' '+(h-5)+'H'+d+'Q5 '+(h-5)+' 5 '+(h-d)+'Z'
}
function demo(b){
 const id=b.id,a=atlas[id],style=a.style,[bg,panel,accent]=a.colors,game=b.group==='Gaming',light=parseInt(panel.slice(1,3),16)>180
 const vars='--base:'+bg+';--surface:'+panel+';--glow:'+accent+';--ink:'+(light?'#171621':'#ffffff')+';--a:'+b.tone
 let lang=window.format65.lang,tall=window.format65.mode==='tall',scene=window.format65.scene,shape='Auto',sample='Motion',camera=true,input=false,auto=!reduced,paused=false,tick=true,idx=0,elapsed=0,step=0,goal=id==='charity'?0:40,extra=0,feature=false,lens=false,divider=50,seconds=0,cps=0,lastKey='',alert='',question='',poll=false,votes=[2,3],time='',queue=[],feedUrls={},videos={},tickerTimer,noticeTimer,keyTimer,transition,animation,cycle,raf,muted=false,flashTimer
 const boxes={},hidden=new Set(),messages=[],ar=()=>lang==='ar',t=(en,arabic)=>ar()?arabic:en
 const copy=hostCopy(b,a,()=>lang),txt=copy.html,title=()=>txt('title'),keys=()=>[0,1,2].map(i=>txt('cue'+i)),topic=()=>a.head[ar()?1:0]
 const btn=(s,k=s)=>'<button data-cmd="'+k+'">'+s+'</button>'
 const scenes=b.scenes||['Live','Host','Guest','Game','Starting','Break','Privacy','Ending']
 const extraLabel=b.action||({code:'Diff lens',ramadan:'Light lantern',shift:'Score +1',podcast:'Switch mic',arabic:'Next story',lab:'Compare',whiteboard:'Pointer',anime:'Onion skin',art:'Brush size',late:'Spin wheel',chatting:'Spin wheel',elections:'Count seats',cooking:'Start timer',fitness:'Rep +1',horror:'Scare +1',charity:'Confirm demo +5',modeling:'Turntable',sports:'Replay',lofi:'Start focus',debate:'Start clock',weather:'°C / °F',kids:'Reveal answer'})[id]||companion[id][0]
 $('#space').innerHTML=`<div class="lab rev" style="${vars}"><div class="theater">
 <div class="controls">${btn('16:9','wide')+btn('9:16','tall')+btn('English','en')+btn('العربية','ar')+btn('Auto','auto')+btn(b.action?'Study':'Compare','compare')}</div>
 <div class="duo"><div class="proof board"><div class="casting ${style}"></div></div><div class="paperRef" hidden><img alt="Design reference" src="${b.src}"></div></div>
 <div class="controls">${btn('Motion','Motion')+btn('Light','Light')+btn('Dark','Dark')+btn('Transparent','Off')+btn('Pause feed','pause')+btn('Reset','reset')}</div>
 <div class="buttons">${['Program','Camera','Guest'].map((x,i)=>btn(x+' clip','load'+i)+'<input type="file" accept="video/*" hidden id="clip'+i+'">').join('')}${btn('Clear clips','clear')}</div>
 <p class="hint">Offline preview · muted local clips · sample events only. Camera and guest use stand-in feeds. Transparent shows the openings over a check pattern.</p>
 <a href="prior.html#${id}" target="_blank">Previous version ↗</a></div>
 <aside><h3>Scene</h3><div class="buttons">${scenes.map(s=>btn(s)).join('')}</div>
 <h3>${b.title}</h3><div class="buttons">${(id==='code'?'':b.keys.map((x,i)=>btn(x,'cue'+i)).join(''))+btn(extraLabel,'extra')+(id==='podcast'?btn('Next chapter','chapter'):'')}</div>
 ${['lab','game-dev'].includes(id)?'<label>Divider <input type="range" min="5" max="95" id="divider"></label>':''}
 ${id==='ramadan'?'<label>Host time <input type="time" id="hostTime"></label>':''}
 <h3>Frames & layers</h3><div class="buttons">${btn('Camera','cam')+btn('Shape · Auto','shape')+btn('Ticker','ticker')+btn('Chat','chat')+btn('Goal','goal')+btn('Re-enter','replay')}</div>
 ${game?'<h3>Simulated input</h3><div class="buttons">'+btn('Input off','input')+['W','A','S','D','LMB','RMB'].map((x,i)=>btn(x,'key'+i)).join('')+'</div>':''}
 <h3>Events</h3><div class="buttons">${['Follow','Subscribe','Tip','Goal +10','Question','Vote A','Vote B','Clear'].map(x=>btn(x)).join('')}</div>
 <form><input aria-label="Local message" maxlength="70" dir="auto" placeholder="Local chat"><button>Send</button></form>
 <p>Click a cue to pause the sequence. Alerts take priority over questions and polls.</p></aside></div>`
 let chapter=0
 const stage=$('.casting'),proof=$('.board'),lab=$('.rev'),ref=$('.paperRef'),control=k=>lab.querySelector('[data-cmd="'+k+'"]')
 const press=(k,on)=>{if(control(k))control(k).setAttribute('aria-pressed',String(on))}
 function state(){
 if(id==='podcast')stage.dataset.speaker=idx===1?'guest':'camera'
 if(id!=='code'){
 const plan=a[tall?'tall':'wide']
 control('ticker').hidden=!plan.ticker
 control('goal').hidden=!plan.goal
 }
 for(const x of scenes)press(x,scene===x)
 for(const x of ['Motion','Off','Light','Dark'])press(x,x===sample)
 for(const [k,v] of Object.entries({wide:!tall,tall,en:!ar(),ar:ar(),auto,cam:camera,input,goal:!hidden.has('goal'),chat:!hidden.has('chat'),compare:!ref.hidden,ticker:tick,pause:paused}))press(k,v)
 keys().forEach((_,i)=>press('cue'+i,i===idx))
 if(game){control('input').textContent=input?'Input on':'Input off';for(let i=0;i<6;i++)control('key'+i).disabled=!input}
 control('shape').textContent=ar()?'الإطار · '+({Auto:'تلقائي',Round:'دائري',Portrait:'طولي',Wide:'عرضي'})[shape]:'Shape · '+shape
 for(const el of lab.querySelectorAll('button[data-cmd]')){
 const k=el.dataset.cmd
 if(k.startsWith('cue')){el.textContent=copy.raw(k);continue}

 if(k==='chapter'){el.textContent=t('Next chapter','الفصل التالي');continue}
 if(k==='extra'){el.textContent=ar()?id==='code'?'عدسة التعديل':effectsAR[id]||extraAR[id]||extraLabel:extraLabel;continue}
 if(deckAR[k]){el.dataset.en??=el.textContent;el.textContent=ar()?deckAR[k]:el.dataset.en}
 }
 lab.querySelector('aside').dir=langDir()
 for(const el of lab.querySelectorAll('aside h3,aside p,.hint,.theater a,aside form button')){
 el.dataset.en??=el.textContent
 const tr={'Scene':'المشهد','Frames & layers':'الإطارات والطبقات','Events':'الأحداث','Simulated input':'إدخال تجريبي','Send':'إرسال','Previous version ↗':'النسخة السابقة ↗',[b.title]:a.ar}
 el.textContent=!ar()?el.dataset.en:el.matches('.hint')?'معاينة محلية بمقاطع صامتة وأحداث تجريبية. المربعات تبيّن الشفافية.':el.matches('aside p')?'اضغط لتوقيف التسلسل التلقائي. التنبيهات تظهر أولاً.':tr[el.dataset.en]||el.dataset.en
 }
 $('aside form input').placeholder=t('Local chat','دردشة محلية')
 }
 function fit(){
 const scale=proof.clientWidth/(tall?1080:1920)
 stage.style.transform='scale('+scale+')'
 }
 const observer=new ResizeObserver(fit);observer.observe(proof)
 function slotText(n,h,w){
 const normal=(x)=>'<bdi>'+esc(x)+'</bdi>'
 if(alert&&(n==='alert'||n==='slot'&&!boxes.alert))return '<strong>'+normal(alert)+'</strong>'
 if(n==='slot'&&id==='shift'&&boxes.chat)return '<b>'+unit(['−0.52 s','+0.12 s','−0.31 s'][idx])+'</b>'
 if(n==='alert')return t('Welcome','أهلاً بكم')
 const eventBox=n===(id==='shift'&&boxes.chat?'chat':'slot')
 if(eventBox&&question&&!alert)return '<em>'+t('? ','؟ ')+t('Viewer question','سؤال المشاهد')+'</em><strong>'+esc(question)+'</strong>'
 if(eventBox&&poll&&!alert){let pct=Math.round(votes[0]/(votes[0]+votes[1])*100);if(h>=190||w>=790)return '<div class="poll65 '+(w<480&&h>300?'vertical65':h>144&&h<260&&w>=480?'compact65':'')+'"><b>▥ '+txt('pollTitle')+'</b>'+[pct,100-pct].map((v,i)=>'<span style="--vote:'+v+'%">'+keys()[i]+' <bdi>'+v+'%</bdi></span>').join('')+'</div>';return '<b>▥ '+keys()[0]+' '+pct+'% · '+keys()[1]+' '+(100-pct)+'%</b>'+bar(pct)}
 if(hidden.has('chat'))return '<em>'+title()+'</em>'
 if(n==='slot'&&id==='podcast'&&h<190&&!messages.length)return txt('chat')
 if(n==='slot'&&id==='podcast'&&!messages.length)return '<em>❝</em>'+txt('quote')
 if(n==='slot'&&id==='arabic')return h<300?txt('story'+idx):'<em>'+t('Headlines','أهم الأخبار')+'</em>'+many49(3,i=>'<div class="story '+(idx===i?'active':'')+'">'+txt('story'+i)+'</div>')
 if(n==='slot'&&id==='coffee'&&!messages.length)return '<em>'+t('Letter of the day','رسالة اليوم')+'</em><strong>'+t('What makes a perfect cup?','شنو سر القهوة الطيبة؟')+'</strong>'
 let lines=[['Maya',t('Hello!','هلا')],['Ali',t('Love this!','عاشت إيدك')],['Lina',t('Ready!','جاهزين')],...messages]
 return (h>205?'<em>'+(id==='ramadan'?t('Questions','أسئلة المشاهدين'):txt('chat'))+'</em>':'')+lines.slice(-Math.max(1,Math.min(4,Math.floor((h-82)/(w<405?119:88))))).map(([nick,msg])=>'<div class="msg"><b>'+normal(nick)+'</b> '+normal(msg)+'</div>').join('')
 }
 const bar=p=>'<div class="bar49"><i style="width:'+Math.min(100,p)+'%"></i></div>'
 const unit=(s)=>'<bdi dir="ltr">'+esc(s)+'</bdi>'
 const arabicValues={
 retro:['٥ مهام','٣ جديدة','جاهز'],code:['٤ نجحت','٨ نجحت','١٢ نجحت'],terminal:['تجميع','نجح','جاهز'],startup:['١','٢','٣'],podcast:['صوت ١','صوت ٢','صوت ٣'],fantasy:['مجهز','بالطريق','وصل'],eid:['عيد مبارك','من أجلك','تهانينا'],charity:['٢٥ شجرة','٥٠ شجرة','٧٥ شجرة'],horror:['ممر','قبو','بوابة'],scraps:['١','٢','٣'],cooking:['٢٠٠ غ','٣ حبات','٦ أوراق'],cyberpunk:['٩٦ كم/س','١٥٨ كم/س','٢٤٦ كم/س'],news:['مصدر ١','مصدر ٢','مصدر ٣'],lofi:['٢٥ د','٥ د','٢٥ د'],fitness:['١٠ ث','٣٠ ث','١٥ ث'],debate:['٦٠ ث','٦٠ ث','٣٠ ث'],travel:['٠٫٢ كم','١٫٤ كم','٢٫١ كم'], 'local-news':['خط ١٢','٢٤°','١٨:٣٠']
 }
 function value(i){
 if(id==='ramadan')return time||'— —'
 if(id==='weather'&&feature)return [75,64,70][i]+' °F'
 if(ar()&&arabicValues[id])return arabicValues[id][i]
 return b.values[i]
 }
 function rail(){
 return '<em>'+topic()+'</em><div class="lines49">'+keys().map((key,i)=>'<div class="'+(idx===i?'now49':'')+'">'+(idx===i?'◆ ':'')+key+' '+unit(value(i))+'</div>').join('')+'</div>'
 }
 function detail(){
 if(id==='button-club'&&input)return svg49('<path d="M10 114 Q45 20 85 43 T166 85 T287 36" stroke="'+accent+'" stroke-width="5" fill="none"/><circle r="10" fill="'+accent+'" cx="'+(lastKey?287:12)+'" cy="'+(lastKey?36:114)+'"/>')+unit(cps+' CPS')
 if(id==='elections')return svg49(many49(3,j=>many49(14,i=>'<circle cx="'+(150+(84+22*j)*Math.cos(i*Math.PI/13))+'" cy="'+(144-(84+22*j)*Math.sin(i*Math.PI/13))+'" r="7" fill="'+(14*j+i<[13,28,40][idx]?accent:'#9368b2')+'"/>')))+unit(value(idx))
 if(['late','chatting'].includes(id))return svg49('<g transform="translate(150,80)">'+many49(10,i=>'<path transform="rotate('+i*36+')" d="M0 0L-24 -72H24Z" fill="'+(i%2?accent:'#fcde95')+'"/>')+'<circle r="39" fill="'+panel+'"/></g>')+'<b>'+keys()[idx]+'</b>'
 if(id==='travel'||id==='local-news')return svg49('<rect width="300" height="160" fill="#cee0cc"/><path d="M0 34L300 112M56 0L126 160M210 0L92 160M0 124L300 20" stroke="#fff" stroke-width="9"/><path d="M34 112L142 54L244 94" fill="none" stroke="#126269" stroke-width="6"/><circle cx="'+[34,142,244][idx]+'" cy="'+[112,54,94][idx]+'" r="14" fill="#b63a24"/>')+t(id==='travel'?'Delayed · demo':'Sample route',id==='travel'?'مسار مؤخر':'خط تجريبي')
 if(id==='anime')return '<div class="frames49">'+many49(8,i=>'<b class="'+([0,3,7][idx]===i?'now49':'')+'">'+(i+1)+'</b>')+'</div>'
 if(id==='kids')return '<div class="strip49">'+[2,3,4].map(v=>'<b class="answers49 '+(feature&&v===[3,2,4][idx]?'active49':'')+'">'+v+'</b>').join('')+'</div>'
 if(id==='art')return many49(3,i=>'<i class="paint49" style="background:'+b.values[i]+';width:'+(idx===i?94:60)+'px"></i>')+unit([4,8,16][extra%3]+' px')
 return input?'<strong>'+unit(lastKey||'●')+'</strong>'+unit(cps+' CPS'):t('Ready','جاهز')
 }
 function content(n,h,w){
 const key=keys()[idx],val=unit(value(idx)),m=unit(fmtTime(elapsed)),next=t('Next','التالي')
 switch(n){
 case 'live':return '<b>● '+txt('live')+(w>=480&&id==='code'?' · '+title():'')+'</b>'
 case 'slot':case 'alert':case 'chat':return slotText(n,h,w)
 case 'task':if(id==='code')return '<em>'+t('Task','المهمة')+'</em>'+txt('taskText')+' <bdi>2/4</bdi>';return t('Task','المهمة')+'　/　'+key
 case 'title':return '<strong>'+title()+'</strong>'
 case 'name':case 'guestname':return n==='name'?txt('host'):txt('guest')
 case 'clock':return id==='ramadan'?t('Local time','التوقيت المحلي')+' '+unit(new Date().toTimeString().slice(0,5)):m
 case 'next':return '<em>'+next+' · '+key+'</em><strong>'+unit(time||'— —')+'</strong>'
 case 'goal':return '<b>'+(id==='charity'?t('Demo total','مجموع تجريبي'):txt('goal'))+' '+unit(goal+' / 100')+'</b>'+(id==='ramadan'?'<div class="lights49">'+many49(10,i=>'<i class="'+(i*10<goal?'lit49':'')+'">◆</i>')+'</div>':bar(goal))
 case 'headline':if(id==='arabic')return '<strong>'+txt('story'+idx)+'</strong>';return '<strong>'+topic()+'　/　'+key+'</strong>'
 case 'ticker':if(id==='arabic')return '<div class="crawl49">'+txt('story'+(idx+1)%3)+'　◆　'+txt('story'+(idx+2)%3)+'</div>';return '<div class="crawl49"><bdi>'+title()+'</bdi>　◆　'+keys().join('　◆　')+'　◆　'+topic()+'</div>'
 case 'detail':return detail()
 case 'keys':
 if(id==='button-club'&&input&&h>190)return '<div class="strip49">'+['W','A','S','D'].map(v=>'<kbd class="'+(v===lastKey?'hit':'')+'">'+v+'</kbd>').join('')+'</div>'+unit(lastKey||'LMB · RMB')
 return input?'<b>'+unit(lastKey||'W A S D')+'</b>'+unit(cps+' CPS'):rail()
 case 'score':return '<strong>'+t('Score','النقاط')+'　'+unit(extra+' — 0')+'</strong>'
 case 'lap':return topic()+' · '+key+'　'+val
 case 'tests':if(id==='code')return '<div class="testSummary"><strong>'+t('Tests','الاختبارات')+'</strong><b>✓ '+t('31 passed','نجح ٣١')+'</b><i>✕ '+t('3 failed','فشل ٣')+'</i><bdi dir="ltr">31/34</bdi><b>91%</b><svg viewBox="0 0 100 48"><path d="M1 43L20 26L38 32L59 14L75 21L99 4" stroke="#99f5ac" stroke-width="5" fill="none"/></svg></div>';return '<strong>✓ '+topic()+'　'+val+'</strong>'
 case 'now':if(id==='podcast')return (tall?'':'<div class="wheels49">'+many49(27,j=>'<i style="height:'+(20+Math.abs(Math.cos(j+idx))*78)+'%"></i>')+'</div>')+'<b>'+txt(idx===1?'guest':'host')+'</b>　'+txt('chapter'+chapter)+(tall?'':unit(podcastChapters[chapter]+' / 28:36'))
 return (w>800?'<div class="wheels49">'+many49(22,j=>'<i style="height:'+(20+Math.abs(Math.cos(j+idx))*78)+'%"></i>')+'</div>':'')+t('Now speaking','يتحدث الآن')+'　◆　'+key
 case 'list':case 'chapters':
 if(id==='city')return '<em>'+topic()+'</em>'+[1,2].map(j=>{const i=(idx+j)%3;return '<b>'+keys()[i]+' '+unit(value(i))+'</b>'}).join(' ')
 if(id==='podcast')return tall?topic()+' · '+txt('chapter'+chapter):'<em>'+topic()+'</em>'+many49(4,i=>'<div class="roomRow '+(i===chapter?'active':'')+'"><b>'+(i===chapter?'▶ ':String(i+1).padStart(2,'0'))+'</b>'+txt('chapter'+i)+unit(podcastChapters[i])+'</div>')
 if(id==='speedrun'&&h>420)return '<em>'+topic()+'</em>'+[...keys(),t('Total','المجموع')].map((k,i)=>'<div class="roomRow">'+k+' '+unit(['00:24','01:16','02:02','03:42'][i])+'</div>').join('')
 if(id==='fitness')return '<strong>'+t('Reps','تكرار')+' · '+extra+'</strong>'
 if(id==='pixel')return '<div class="strip49"><b>♥ '+(3-extra%4)+'</b><b>● 12</b><b>✦ 04</b></div>'
 if(id==='local-news')return '<em>'+t('Arrivals','الوصول')+'</em>'+unit('12 · 03:00')+' '+unit('07 · 06:00')
 if(id==='weather'&&h<350)return '<div class="strip49">'+many49(3,i=>'<b>'+value(i)+'</b>')+'</div>'
 if(id==='cyberpunk')return '<b>'+unit(18+idx*3+' ms')+'</b><span>'+t('Streak','التتابع')+' '+extra+'</span>'+bar(40+idx*23)
 if(id==='button-club')return '<b>'+keys()[idx]+'　'+unit(value(idx))+'</b>'
 if(id==='voxel'&&h>420)return '<strong>'+t('Build a mill','بناء طاحونة')+'</strong>'+rail()+bar(58+idx*18)
 if(id==='weather'&&h>=350)return '<em>'+topic()+'</em>'+[t('Baghdad','بغداد'),t('Basra','البصرة'),t('Mosul','الموصل')].map((c,i)=>'<div class="roomRow">'+c+' '+unit(value(i))+'</div>').join('')
 if(id==='code')return rail()
 if(h<325||w<350)return '<b>'+topic()+'</b><span>'+key+'　'+val+'</span>'
 if(id==='modeling'&&h>420)return '<div class="frames49">'+many49(3,i=>'<i class="sphere49" style="background:radial-gradient(circle at 30% 25%,#fff,'+['#b8613f','#e99a61','#8a6158'][i]+',#311910)"></i>')+'</div>'+rail()
 return rail()
 case 'metric':
 if(id==='game-dev')return '<b>'+val+'</b>'+svg49('<path d="M0 90L38 75L81 112L128 60L171 85L220 39L270 68L300 32" stroke="'+accent+'" stroke-width="6" fill="none"/>')
 if(id==='weather'&&w>700)return keys().map((k,i)=>'<b>'+k+' '+unit(value(i))+'</b>').join(' ')
 if(id==='city')return '<b>'+key+'　'+val+'</b>'
 if(id==='pixel')return unit('◆ '+value(idx))
 if(id==='pink-gaming')return unit('♥ '+(idx+1+extra))
 if(id==='christmas')return unit('✦ '+extra)
 
 if(['fitness','lofi','debate'].includes(id))return '<em>'+key+'</em><strong>'+unit(fmtTime(seconds))+'</strong>'
 if(id==='cooking')return '<b>'+unit(fmtTime(seconds))+' · '+val+'</b>'
 if(id==='esports'||id==='sports')return '<strong>'+unit('NTH　'+value(idx)+'　STH')+'</strong>'
 if(id==='speedrun')return unit(fmtTime(seconds)+'　'+['−0.21','+0.34','−1.12'][idx])
 if(id==='horror')return '<strong>'+unit(extra)+'</strong>'+t('Scares','مفاجآت')
 return '<b>'+key+'　'+val+'</b>'
 default:return key
 }}

 function map(){
 const W=tall?1080:1920,H=tall?1920:1080
 let layout=structuredClone(a[tall?'tall':'wide'])
 if(['Guest','Host'].includes(scene)){
 layout=scene==='Guest'?structuredClone(atlas.podcast[tall?'tall':'wide']):tall?{live:[64,120,420,72],clock:[700,120,316,72],camera:[64,216,952,924],name:[64,1160,952,100],slot:[64,1280,952,420]}:{camera:[64,130,1230,742],name:[64,900,1230,116],slot:[1320,130,536,886],live:[64,40,400,70],clock:[1320,40,536,70]}
 }
 if(scene==='Guest'&&identity[id])layout=uniqueGuest(b,a,tall)
 if(scene==='Guest'&&guestRoom(id,tall))layout=guestRoom(id,tall)
 if(scene==='Guest'&&id==='code')layout=structuredClone(codeGuest[tall?'tall':'wide'])
 if(scene==='Guest'&&b.guestMaps)layout=structuredClone(b.guestMaps[tall?'tall':'wide'])
 if(scene==='Game')layout=structuredClone(atlas.shift[tall?'tall':'wide'])
 if(tall&&layout['name*']&&layout.game){layout.camera[3]=410;layout['name*']=[64,626,952,96]}
 if(!input&&layout.keys){
 const x=layout.keys
 if(layout.lap)layout.lap[2]=x[0]+x[2]-layout.lap[0]
 else if(id==='button-club'){layout.detail[0]=x[0];layout.detail[2]+=x[2]+24;layout.list=layout.detail;delete layout.detail}
 delete layout.keys
 }
 if(id==='podcast'&&camera&&tall&&idx===1&&layout.guest){[layout.camera,layout.guest]=[layout.guest,layout.camera];layout.guestname=layout.name;delete layout.name}
 if(!camera){
 if(layout['name*'])delete layout['name*']
 if(layout.camera){layout.alt=layout.camera;delete layout.camera}
 if(layout.name){layout.altname=layout.name;delete layout.name}
 }
 if(!tick)delete layout.ticker
 if(hidden.has('goal'))delete layout.goal
 if(input&&game&&!layout.keys&&!layout.lap){let dest=['metric','list','goal','altname','clock','title'].find(x=>layout[x]);if(dest){layout.keys=layout[dest];delete layout[dest]}}
 for(const [role,r]of Object.entries(layout)){
 const x=role.replace('*',''),cam=['camera','guest'].includes(x)
 if(cam&&shape!=='Auto'){
 let ratio={Round:1,Portrait:.75,Wide:16/9}[shape],w=Math.min(r[2],r[3]*ratio),h=w/ratio
 r[0]+=(r[2]-w)/2;r[1]+=(r[3]-h)/2;r[2]=w;r[3]=h
 }
 if(langDir()!==(scene==='Live'||scene==='Guest'&&id==='arabic'?a.dir:'ltr'))r[0]=W-r[0]-r[2]
 }
 if(!tall&&Object.values(window.prefs?.platforms||{}).some(v=>v.trim())){
 const bottom=Math.max(...Object.values(layout).map(r=>r[1]+r[3]))
 const factor=Math.min(1,(window.format65.manifest.platformStrip.wide[1]-8)/bottom)
 for(const r of Object.values(layout)){const end=Math.round((r[1]+r[3])*factor);r[1]=Math.round(r[1]*factor);r[3]=end-r[1]}
 }
 return layout
 }
 const langDir=()=>ar()?'rtl':'ltr'
 function digits(el){
 if(!ar())return
 const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
 while(walk.nextNode())walk.currentNode.nodeValue=walk.currentNode.nodeValue.replace(/[?？]/g,'؟').replace(/[0-9]/g,x=>'٠١٢٣٤٥٦٧٨٩'[x])
 }
 function fill(n,animate=false){
 const el=boxes[n];if(!el||feedNames.includes(n))return
 const w=el.offsetWidth,h=el.offsetHeight
 el.innerHTML=n==='alt'?'<strong>'+title()+'</strong>'+topic():n==='altname'?keys()[idx]:content(n,h,w)
 el.classList.toggle('notice49',(n===(id==='shift'&&boxes.chat?'chat':'slot')&&!!(question||poll)&&!alert)||(n==='slot'&&!!alert&&!boxes.alert)||n==='alert'&&!!alert)
 if(imprints[id]&&n==='title'&&w>535)el.insertAdjacentHTML('afterbegin',stamp(id,Math.min(50,h-18)))
 digits(el)
 const crawl=el.querySelector('.crawl49')
 if(crawl&&!reduced&&!paused&&style!=='arch')crawl.after(crawl.cloneNode(true))
 const line=h<=144||n==='ticker'
 el.classList.toggle('line49',line)
 let size=tall?40:34
 if(w>650&&h>135)size=42
 if(n==='title')size=tall?48:44
 if(n==='metric'&&h>=200)size=48
 if(el.classList.contains('notice49')&&h>215)size=Math.min(78,Math.round(w/8),Math.round(h/5))
 for(;size>=28;size-=2){el.style.fontSize=size+'px';if(n==='ticker'||(el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1))break}
 if(n==='title'&&window.prefs){
 const prefs=window.prefs
 el.style.color=prefs.ink
 el.style.textAlign=prefs.alignment
 el.style.justifyContent=prefs.alignment
 if(prefs.typeSize)el.style.fontSize=Math.min(parseFloat(el.style.fontSize)||44,Math.max(20,prefs.typeSize))+'px'
 }
 if(n==='title'||(n==='live'&&size<28)){
  el.style.lineHeight='1.06'
  el.style.overflowWrap='anywhere'
  const fits=()=>{
   const range=document.createRange();range.selectNodeContents(el)
   const area=el.getBoundingClientRect(),r=range.getBoundingClientRect()
   return el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1&&r.top>=area.top-.5&&r.bottom<=area.bottom+.5&&r.left>=area.left-.5&&r.right<=area.right+.5
  }
  let px=parseFloat(el.style.fontSize)||44
  while(px>10&&!fits())el.style.fontSize=(--px)+'px'
 }
 if(animate&&!reduced)entrance(el,n)
 }
 function entrance(node,n){
 const kind=style==='velvet'||style==='night'?'glow':['post','journal','brew','presskit'].includes(style)?'paper':b.group==='Gaming'?'snap':b.group==='News'?'wipe':'slide'
 const start={glow:{filter:'brightness(.5)',opacity:.15},paper:{translate:'0 18px',rotate:'-3deg',opacity:0},snap:{transform:'perspective(620px) rotateX(-76deg)',opacity:.2},wipe:{clipPath:ar()?'inset(0 0 0 95%)':'inset(0 95% 0 0)'},slide:{translate:(ar()?22:-22)+'px 0',opacity:0}}[kind]
 node.getAnimations().forEach(x=>x.cancel())
 node.animate([start,{opacity:1,filter:'brightness(1)',clipPath:'inset(0)',translate:'0 0',rotate:'0deg',transform:'none'}],{duration:kind==='snap'?310:460,easing:'cubic-bezier(.16,.83,.3,1)'})
 }
 function sampleFor(n){
 if(id==='lofi'&&n==='screen')return illustrated('tea',1,true,reduced||paused)
 if(id==='ramadan'&&n==='camera'&&scene==='Live')return cityRoom(true)
 if(id==='arabic'&&n==='field')return cityRoom(false)
 if(n==='camera'||n==='guest'){
 const alt=n==='guest'?2:1,base=['coffee','ramadan','fitness','christmas','documentary','chatting','arabic'].includes(id)&&n==='camera'?b:boards.find(x=>x.id===['studio','city','documentary'][alt])
 return program(base,idx)
 }
 if(id==='lunar'&&n==='second')return svg49('<rect width="960" height="540" fill="#141633"/>'+many49(80,i=>'<circle cx="'+i*139%950+'" cy="'+i*i*31%530+'" r="3" fill="#eddfff"/>')+'<g transform="rotate('+(idx*24-24)+' 480 270)"><path d="M323 356L450 174L551 267L655 130L593 360L323 356" fill="none" stroke="#ad9ed7" stroke-width="4"/>'+[[323,356],[450,174],[551,267],[655,130],[593,360]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="12" fill="#ffda91"/>').join('')+'</g>','0 0 960 540')
 if(b.action)return illustrated(id,n==='second'?(idx+1)%3:idx,feature,reduced||paused)
 const card=scene==='Game'&&!game?boards[3]:b
 if(id==='code'&&['Live','Guest'].includes(scene))return codeEditor(tall)
 let channel=['second','third','fourth'].indexOf(n)+1
 let data=program(channel&&id==='news'?boards[channel===1?32:37]:card,(idx+channel)%3)
 return data
 }
 function paintFeed(n){
 const node=boxes[n];if(!node)return
 try{renderSource(node,n)}finally{
 if(n==='screen'&&videos[0]&&sample==='Motion'){
 if(id==='lab'||id==='game-dev'||id==='anime'&&feature)node.insertAdjacentHTML('beforeend','<div class="division49" style="width:'+divider+'%"></div>')
 if(id==='whiteboard'&&feature)node.insertAdjacentHTML('beforeend','<i class="pointer49" style="left:'+([47,50,59][idx])+'%"></i>')
 if(id==='sports'&&feature)node.insertAdjacentHTML('beforeend','<b class="channel49">'+t('Replay','إعادة')+'</b>')
 }
 if(id==='code'&&n==='screen'&&lens)node.insertAdjacentHTML('beforeend','<section dir="ltr" class="diffCard">− '+txt('before')+'<b>+ '+txt('after')+'</b></section>')
 digits(node)
 }
 }
 function renderSource(node,n){
 const slot=n==='camera'?1:n==='guest'?2:0
 node.classList.toggle('speaking49',id==='podcast'&&((slot===1&&idx===0)||(slot===2&&idx===1)))
 if(sample!=='Motion'){node.innerHTML='';node.style.background=({Off:'transparent',Dark:'#090a0d',Light:'#fbfaf7'})[sample];return}
 node.style.background='var(--surface)'
 const photo=window.prefs?.[slot===1?'camera':slot===2?'guest':'program']
 if(photo&&(slot||['game','screen','field'].includes(n))){
 const image=new Image();image.src=photo;image.style.cssText='display:block;width:100%;height:100%;min-width:0;min-height:0;object-fit:cover';if(slot)image.onload=()=>{if(image.naturalHeight>=image.naturalWidth)image.style.objectPosition='50% 15%'};node.replaceChildren(image);return
 }
 if(videos[slot]&&(slot||['game','screen','field'].includes(n))){
 node.replaceChildren(videos[slot]);if(!paused)videos[slot].play().catch(()=>{});return
 }
 if(painted65.includes(id)&&id!=='code'&&(!slot||id==='coffee'&&scene==='Live')){
 node.innerHTML=svg49('<defs><linearGradient id="demoSky" x2="0" y2="1"><stop stop-color="#142437"/><stop offset="1" stop-color="#67899a"/></linearGradient></defs><rect width="960" height="540" fill="url(#demoSky)"/><circle cx="610" cy="170" r="80" fill="#e1edeb"/><path fill="#435a73" d="M0 350L390 134L590 309L770 190L960 350V540H0Z"/><path fill="#273f53" d="M0 200L520 395L960 235V540H0Z"/><path fill="#1b2b41" d="M0 379Q440 244 960 487V540H0Z"/><g class="birds65"><path stroke="#fef9dd" stroke-width="5" fill="none" d="M360 115q10 -4 19 6q6 -13 18 -14M418 86q7 -2 14 6q4 -9 12 -11"/></g>','0 0 960 540').replace('<svg ','<svg preserveAspectRatio="xMidYMid meet" ');return
 }
 if(slot&&(scene==='Guest'||scene==='Host'||!['coffee','ramadan','christmas','documentary','fitness'].includes(id)||slot===2)){
 node.innerHTML='<div class="opening49">'+svg49('<path fill="none" stroke="currentColor" stroke-width="5" d="M75 26H225Q237 26 237 40V119Q237 133 225 133H75Q63 133 63 119V40Q63 26 75 26ZM237 64L280 42V118L237 96"/><circle cx="150" cy="79" r="32" fill="none" stroke="currentColor" stroke-width="5"/>')+'</div>';return
 }
 node.innerHTML=sampleFor(n)
 const svg=node.querySelector('svg')
 if(!svg)return
 svg.setAttribute('preserveAspectRatio',['code','terminal','startup','whiteboard','kids','course','sports','paper-press','scraps','game-dev'].includes(id)?'xMidYMid meet':'xMidYMid slice')
 if(modeLetter(id))node.style.background=panel
 function modeLetter(id){return ['code','terminal','startup','whiteboard','kids','course','sports','paper-press','scraps','game-dev'].includes(id)}
 if(identity[id])enrichFeed(b,svg,idx,feature)
 if(id==='fitness')svg.querySelectorAll('text').forEach(x=>x.remove())
 if(id==='anime'&&n==='screen')svg.style.filter=['grayscale(1)','sepia(.4)','none'][idx]
 if(id==='speedrun')svg.querySelectorAll('text,rect[width="103"]').forEach(x=>x.remove())
 if(id==='sports'&&n==='screen'&&feature)svg.setCurrentTime(0)
 if(id==='horror'&&n==='camera')return
 if(id==='travel')node.insertAdjacentHTML('beforeend','<b class="mark49">'+t('Delayed sample','عرض مؤخر')+'</b>')
 if(id==='shopping'&&n==='screen')node.insertAdjacentHTML('beforeend','<b class="mark49">'+t('Ad · Stock ','إعلان · المتبقي ')+Math.max(0,12-extra)+'</b>')
 if(id==='markets'||id==='weather')node.insertAdjacentHTML('beforeend','<b class="mark49">'+t(id==='markets'?'GXR · sample':'Demo forecast',id==='markets'?'سوق تجريبي':'طقس تجريبي')+'</b>')
 if(id==='local-news'&&n==='screen')node.insertAdjacentHTML('beforeend','<b class="mark49">'+t('Bus 12 · 3 min','خط ١٢ · ٣ دقائق')+'</b>')
 
 if(id==='lofi')node.insertAdjacentHTML('beforeend','<b class="mark49">'+t('□ Read   ✓ Plan','□ قراءة   ✓ خطة')+'</b>')
 if(id==='art'||id==='cooking')svg.querySelectorAll('circle[cx="729"]').forEach(c=>c.remove())
 if(id==='horror'){svg.style.filter=['','hue-rotate(70deg)','grayscale(1)','sepia(.75)'][['screen','second','third','fourth'].indexOf(n)]||'';node.insertAdjacentHTML('beforeend','<b class="channel49">'+unit('0'+(['screen','second','third','fourth'].indexOf(n)+1))+'</b>')}
 if(id==='shopping'&&n==='second')svg.style.transform='scale(2.2)'
 if(id==='modeling'&&feature&&!reduced)svg.animate([{transform:'scaleX(1)'},{transform:'scaleX(.54)'},{transform:'scaleX(1)'}],950)
 if(id==='lab'||id==='game-dev'){node.insertAdjacentHTML('beforeend','<div class="division49" style="width:'+divider+'%"></div>')}
 if(id==='whiteboard'&&feature)node.insertAdjacentHTML('beforeend','<i class="pointer49" style="left:'+([47,50,59][idx])+'%"></i>')
 if(id==='anime'&&feature)node.insertAdjacentHTML('beforeend','<div class="division49" style="width:48%"></div>')
 if(id==='sports'&&feature)node.insertAdjacentHTML('beforeend','<b class="channel49">'+t('Replay','إعادة')+'</b>')
 if(id==='art')svg.style.filter='saturate('+(1+extra%3*.45)+')'
 if(id==='esports'||id==='sports'||id==='fitness'||id==='lofi'||id==='debate'||id==='elections'||id==='podcast'||id==='late'){
 svg.querySelectorAll('text').forEach(e=>{if(id!=='esports'||!['R','B'].includes(e.textContent))e.remove()})
 }
 if(id==='sports')svg.querySelectorAll('rect[width="280"]').forEach(x=>x.remove())
 if(id==='elections')svg.querySelectorAll('circle').forEach(x=>x.remove())
 if(ar()&&!b.action&&!['code','terminal'].includes(id)){
 svg.querySelectorAll('text').forEach(e=>{if(/[a-z]/i.test(e.textContent)){let v=b.keys.indexOf(e.textContent);e.textContent=v>=0?keys()[v]:/[0-9]/.test(e.textContent)?e.textContent.replace(/[a-z]+/ig,''):title()}})
 }
 if(paused||reduced)svg.pauseAnimations()
 else if(b.action)return
 else svg.querySelectorAll('animate,animateTransform').forEach(el=>{if(el.getAttribute('repeatCount')==='indefinite')el.setAttribute('repeatCount','1')})
 }
 function redraw(enter=false){
 Object.values(videos).forEach(v=>v.pause())
 Object.keys(boxes).forEach(k=>delete boxes[k]);stage.replaceChildren()
 const W=tall?1080:1920,H=tall?1920:1080
 stage.style.width=W+'px';stage.style.height=H+'px';stage.dir=langDir();stage.lang=lang;stage.dataset.art=b.action?id:'';stage.dataset.kit=id;stage.dataset.editor=id==='code'&&['Guest','Live'].includes(scene)
 stage.classList.toggle('portrait49',tall);stage.classList.toggle('still49',paused||reduced)
 proof.classList.toggle('phone49',tall);proof.classList.toggle('check49',sample==='Off')
 fit();state()
 const full=['Starting','Break','Privacy','Ending'].includes(scene)
 let mapData=full?{}:map(),holes='',lines=''
 for(const [key,[x,y,w,h]]of Object.entries(mapData)){
 let n=key.replace('*',''),isFeed=feedNames.includes(n),el=document.createElement('div')
 boxes[n]=el;el.dataset.part=n;el.className=isFeed?'source49':'tile49'
 el.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px'
 if(isFeed){
 const d=path49(w,h,style,n,shape),path='<path transform="translate('+x+' '+y+')" d="'+d+'"'
 el.style.clipPath='path("'+d+'")'
 const source=['game','field'].includes(n)?'screen':n
 // On air an example stays away, but a picture, world or avatar the person chose shows wherever OBS has no real source.
 const chosen=window.format65.broadcast&&!window.format65.feeds?.includes(source)&&!!window.prefs?.[n==='camera'?'camera':n==='guest'?'guest':source==='screen'?'program':'']
 el.classList.toggle('chosen49',chosen)
 if(!window.format65.broadcast||chosen||window.format65.feeds?.includes(source))holes+=path+' fill="black"/>'
 lines+=trim65(id,n,x,y,w,h,d)
 if(id==='podcast')lines+=path+' class="ring '+n+'" stroke="#ffe0a2" stroke-width="15" fill="none"/>'
 if(['ramadan','arabic'].includes(id)&&n!=='field')lines+='<g transform="translate('+x+' '+y+') scale(.972 .966) translate('+(w*.014)+' '+(h*.017)+')"><path d="'+d+'" stroke="#ffe098" stroke-width="3" fill="none"/></g>'
 lines+=path+' stroke="'+accent+'" stroke-width="'+(['press','matrix','soft'].includes(style)?3:7)+'" fill="none"/>'
 if(id==='pixel')lines+=many49(8,j=>'<path transform="translate('+(x+32+j*(w-72)/7)+' '+(y+6)+')" d="M0 0h25v12h-9v10H0Z" fill="#9ad66a"/>')
 if(!['guest','camera'].includes(n)&&['grid','slash','race','sport'].includes(style))lines+='<path d="M'+(x+w-128)+' '+(y+6)+'l-20 27h18l20 -27h12l-20 27h18l20 -27Z" fill="'+accent+'"/>'
 if(['leaf','night','courtyard','brass','bow','garden','post'].includes(style))lines+='<text x="'+(x+34)+'" y="'+(y+55)+'" font-size="54" fill="'+accent+'">'+(style==='bow'?'♥':style==='leaf'?'❧':'✦')+'</text>'
 }
 stage.append(el)
 }
 const holesSVG='<svg class="skin49" width="'+W+'" height="'+H+'"><defs><mask id="openings"><rect width="100%" height="100%" fill="white"/>'+holes+'</mask></defs><foreignObject mask="url(#openings)" width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" class="surface49"></div></foreignObject><g mask="url(#openings)">'+roomMask(id,tall,full,ar(),W,H,scene)+'</g>'+lines+'</svg>'
 stage.insertAdjacentHTML('afterbegin',holesSVG)
 if(full){
 if(b.action&&!identity[id]&&scene!=='Privacy')stage.insertAdjacentHTML('beforeend','<div class="artBackdrop">'+illustrated(id,idx,feature,paused||reduced)+'</div>')
 if(identity[id])stage.insertAdjacentHTML('beforeend',studioCover(b,scene,txt(scene),scene==='Starting'?fmtTime(seconds):txt(scene+'Note'),title(),idx))
 else if(roomIds.includes(id))stage.insertAdjacentHTML('beforeend',roomSlate(b,scene,txt(scene),scene==='Starting'?fmtTime(seconds):txt(scene+'Note'),title(),tall,idx,t))
 else if(id==='code')stage.insertAdjacentHTML('beforeend',codeSlate(scene,title(),txt(scene),scene==='Starting'?'':txt(scene+'Note'),fmtTime(seconds),t))
 else stage.insertAdjacentHTML('beforeend','<div class="full49"><em>'+title()+'</em><strong>'+txt(scene)+'</strong><span>'+(scene==='Starting'?fmtTime(seconds):txt(scene+'Note'))+'</span></div>')
 }
 const tags=Object.entries(window.prefs?.platforms||{}).filter(([,v])=>v.trim())
 if(tags.length&&scene!=='Privacy'){
 const badge=document.createElement('div')
 badge.dataset.part='platforms'
 const [x,y,w,h]=window.format65.manifest.platformStrip[tall?'tall':'wide']
 badge.style.cssText='position:absolute;z-index:45;display:flex;align-items:center;justify-content:center;gap:12px;box-sizing:border-box;overflow:hidden;white-space:nowrap;color:white;background:#10121eee;left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;border-radius:'+(/pixel|voxel/.test(id)?2:24)+'px;border:2px solid '+b.tone+';font:bold 34px system-ui'
 const paint=()=>{
 const [key,name]=tags[(paused||reduced?0:Math.floor(elapsed/5))%tags.length]
 const icon=brands[({youtube:'y',twitch:'w',kick:'k',instagram:'i',facebook:'f',tiktok:'t'})[key]]
 if(!icon)return
 badge.innerHTML=icon[1]
 if(key==='kick')badge.firstChild.style.cssText='color:#53fc18;background:#000;padding:2px;border-radius:4px'
 const label=document.createElement('bdi');label.textContent=name;badge.append(label)
 badge.style.fontSize='34px';label.style.whiteSpace='nowrap';label.style.flex='none';badge.firstChild.style.flex='none'
 if(badge.scrollWidth>w)badge.style.fontSize='28px'
 if(label.offsetWidth>w-76){const scale=(w-76)/label.offsetWidth;label.style.transform='scaleX('+scale+')';label.style.marginInline=(w-76-label.offsetWidth)/2+'px'}
 }
 stage.append(badge);paint();badge.rotateName=paint
 }
 dress65(stage,id,scene)
 set65(stage,id,scene)
 if(full)digits(stage)
 window.highlight?.(window.currentPart)
 if(!window.format65.thumb)notify('layout',{scene,parts:Object.keys(boxes),tools:[...document.querySelectorAll('aside [data-cmd]')].filter(e=>!e.disabled&&!e.hidden).map(e=>[e.dataset.cmd,e.textContent])})
 for(const [n,el] of Object.entries(boxes)){
 if(feedNames.includes(n))paintFeed(n);else fill(n,enter)
 }
 }

 function change(s){
 clearTimeout(transition);animation?.remove();scene=s;auto=false
 if(s==='Starting')seconds=10
 if(reduced||s==='Privacy'||['news','breaking'].includes(id)){redraw();return}
 animation=document.createElement('div');animation.className='curtain49';animation.textContent=copy.raw('title');proof.append(animation)
 const ms=drawCurtain(animation,b,false,ar())
 transition=setTimeout(()=>{redraw(true);const x=animation
 x.getAnimations().forEach(m=>m.cancel());const delay=drawCurtain(x,b,true,ar());setTimeout(()=>x.remove(),delay+10)},ms+12)
 }
 function updateSlots(){for(const n of ['slot','alert','chat'])fill(n,true)}
 function pop(){
 clearTimeout(noticeTimer);alert=queue.shift()||'';updateSlots()
 if(alert)noticeTimer=setTimeout(pop,2400)
 }
 function cue(i){
 idx=i;if(id==='podcast'&&tall&&['Guest','Live'].includes(scene)){redraw();return}divider=[24,50,78][i];if($('#divider'))$('#divider').value=divider
 if(id==='fitness'||id==='lofi'||id==='debate')seconds=parseInt(b.values[i])*(id==='lofi'?60:1)
 if(scene!=='Live'&&!(scene==='Guest'&&roomIds.includes(id))){change('Live');return}
 for(const n of Object.keys(boxes)){if(feedNames.includes(n))paintFeed(n);else if(!['live','clock','goal','ticker','name','guestname'].includes(n))fill(n,true)}
 state()
 }
 function message(k){
 if(k==='Clear'){clearTimeout(noticeTimer);queue=[];alert=question='';poll=false}
 else if(k==='Goal +10'){goal=goal>=100?0:Math.min(100,goal+10);fill('goal',true);queue.push('◎ '+copy.raw('goal')+' '+goal+'%');if(!alert)pop()}
 else if(k==='Question'){poll=false;question=copy.raw('Question')}
 else if(k.startsWith('Vote')){question='';poll=true;votes[k==='Vote A'?0:1]++}
 else{const name={Follow:'♥ '+copy.raw('Follow'),Subscribe:'★ '+copy.raw('Subscribe'),Tip:'◆ '+copy.raw('Tip')}[k];if(queue.length<4&&!queue.includes(name)&&alert!==name)queue.push(name);if(!alert)pop();return}
 updateSlots()
 }
 window.clearSource=i=>{
 if(videos[i]){videos[i].pause();videos[i].removeAttribute('src');videos[i].load();delete videos[i]}
 if(feedUrls[i]){URL.revokeObjectURL(feedUrls[i]);delete feedUrls[i]}
 redraw()
 }
 function clearMedia(){Object.values(videos).forEach(v=>{v.pause();v.removeAttribute('src');v.load()});Object.values(feedUrls).forEach(url=>URL.revokeObjectURL(url));videos={};feedUrls={}}
 for(let i=0;i<3;i++)$('#clip'+i).onchange=e=>{
 const file=e.target.files[0];if(!file)return
 videos[i]?.pause();if(feedUrls[i])URL.revokeObjectURL(feedUrls[i]);feedUrls[i]=URL.createObjectURL(file)
 let v=videos[i]=document.createElement('video');v.muted=v.loop=v.playsInline=true;v.src=feedUrls[i]
 v.onerror=()=>{if(v===videos[i]){notify('badVideo');window.clearSource(i)}}
 sample='Motion';paused=false;camera=true;auto=false;e.target.value=''
 if(i===2)change('Guest');else if(i===0&&!['screen','game','field'].some(n=>a[tall?'tall':'wide'][n]))change('Game');else change('Live')
 }
 if($('#divider'))$('#divider').oninput=e=>{divider=+e.target.value;auto=false;state();stage.querySelectorAll('.division49').forEach(el=>el.style.width=divider+'%')}
 if($('#hostTime'))$('#hostTime').oninput=e=>{time=e.target.value;auto=false;state();fill('next',true)}
 $('aside form').onsubmit=e=>{e.preventDefault();const f=e.target.querySelector('input');if(!f.value.trim())return
 messages.push([t('You','أنت'),f.value.trim()]);if(messages.length>4)messages.shift();f.value='';hidden.delete('chat');auto=false;message('Clear');state()}
 const paintEditor=copy.mount(lab.querySelector('aside'),()=>{auto=false;message('Clear');redraw()})
 lab.onclick=e=>{
 const k=e.target.dataset.cmd;if(!k)return
 if(k==='reset')return show(pos)
 if(k==='compare'){if(!b.src&&typeof notify==='function')notify('reference');ref.hidden=!ref.hidden;$('.duo').classList.toggle('paired',!ref.hidden);state();return}
 if(k.startsWith('load'))return $('#clip'+k.slice(-1)).click()
 if(k==='auto'){auto=!auto;state();return}
 auto=false;state()
 if(scenes.includes(k))return change(k)
 if(k.startsWith('cue'))return cue(+k.slice(-1))
 if(k==='chapter'){chapter=(chapter+1)%4;fill('chapters',true);fill('now',true);return}
 if(k==='extra'){
 if(scene!=='Live'&&!(['code',...roomIds].includes(id)&&scene==='Guest'))change('Live')
 extra++;feature=!feature
 if(b.action){press('extra',feature);return cue(idx)}
 if(id==='code'){lens=!lens;press('extra',lens)}
 if(id==='shift')return fill('score',true)
 if(['chatting','late'].includes(id)){cue((idx+1)%3);boxes.detail?.classList.remove('spin49');if(boxes.detail){void boxes.detail.offsetWidth;boxes.detail.classList.add('spin49')}return}
 if(id==='podcast')return cue(idx===0?1:0)
 if(id==='arabic')return cue((idx+1)%3)
 if(id==='ramadan')return message('Goal +10')
 if(id==='charity'){goal=Math.min(100,goal+5);return fill('goal',true)}
 if(['fitness','lofi','debate'].includes(id))seconds=parseInt(b.values[idx])*(id==='lofi'?60:1)
 if(!['code','cooking','weather','horror','modeling','art','anime','sports','whiteboard','kids','fitness','lofi','debate'].includes(id))return cue((idx+1)%3)
 redraw(true);return
 }
 if(k.startsWith('key')&&input){lastKey=e.target.textContent;if(+k.slice(-1)>3)cps++;fill('keys',true);if(id==='button-club')fill('detail',true);clearTimeout(keyTimer);keyTimer=setTimeout(()=>{lastKey='';fill('keys');if(id==='button-club')fill('detail')},460);return}
 if(k==='input'){input=!input;cps=0;lastKey=''}
 else if(k==='clear')clearMedia()
 else if(['en','ar'].includes(k)){lang=k;writeLocal(localeKey,lang);paintEditor();message('Clear')}
 else if(['wide','tall'].includes(k))tall=k==='tall'
 else if(['Motion','Off','Light','Dark'].includes(k))sample=k
 else if(k==='cam')camera=!camera
 else if(k==='shape'){camera=true;shape=({Auto:'Round',Round:'Portrait',Portrait:'Wide',Wide:'Auto'})[shape];}
 else if(k==='pause')paused=!paused
 else if(k==='ticker')tick=!tick
 else if(['goal','chat'].includes(k)){if(hidden.has(k))hidden.delete(k);else hidden.add(k)}
 else if(k!=='replay'){if(!boxes.slot)change('Live');message(k);return}
 redraw(k==='replay')
 }
 window.highlight=key=>{
 window.currentPart=key
 stage.querySelectorAll('.focusPart').forEach(el=>el.classList.remove('focusPart'))
 boxes[key]?.classList.add('focusPart')
 }
 stage.onclick=e=>notify('pick',{part:e.target.closest('[data-part]')?.dataset.part||'backdrop'})
 window.configure=next=>{
 window.prefs=next
 if(window.format65.broadcast&&next.startedAt)elapsed=Math.max(0,Math.floor((Date.now()-next.startedAt)/1000))
 camera=!next.hideCamera;tick=!next.hideTicker;shape=next.shape||'Auto'
 for(const key of ['chat','goal'])if(next.hidden.includes(key))hidden.add(key);else hidden.delete(key)
 if(scene!==next.scene)change(next.scene);else redraw()
 if(!next.ink){
  const titleNode=stage.querySelector('[data-part=title]')||boxes.live
  if(titleNode){
   const parts=getComputedStyle(titleNode.querySelector('strong,b')||titleNode).color.match(/\d+/g)
   if(parts)notify('ink',{value:'#'+parts.slice(0,3).map(n=>Number(n).toString(16).padStart(2,'0')).join('')})
  }
 }
 }
 seconds=['fitness','lofi','debate'].includes(id)?parseInt(b.values[0])*(id==='lofi'?60:1):0
 redraw(true)
 if(window.format65.thumb)return
 cycle=setInterval(()=>{
 if(paused)return
 elapsed=window.format65.broadcast&&window.prefs?.startedAt?Math.max(0,Math.floor((Date.now()-window.prefs.startedAt)/1000)):elapsed+1;if(elapsed%5===0)stage.querySelector('[data-part=platforms]')?.rotateName?.();cps=0;fill('clock');if(input&&id==='button-club')fill('detail');if(input)fill('keys')
 if(scene==='Starting'){seconds=Math.max(0,seconds-1);const el=$('.full49 span,.terminalSlate span,.slateText span');if(el){el.textContent=fmtTime(seconds);digits(el)};if(seconds<=0&&!window.format65.broadcast)change('Live');seconds=Math.max(0,seconds)}
 if(scene!=='Live')return
 if(['fitness','lofi','debate'].includes(id)&&seconds>0){seconds--;fill('metric')}
 if((id==='cooking'||id==='speedrun')&&feature){seconds++;fill('metric')}
 if(!window.format65.broadcast&&auto&&elapsed%4===0){
 const k=step++%6
 if(k===0){if(b.action)feature=!feature;cue((idx+1)%3)}
 if(k===1)message('Follow')
 if(k===2)message('Question')
 if(k===3){message('Clear');cue((idx+1)%3)}
 if(k===4)message('Vote A')
 if(k===5)message('Clear')
 }
 },1000)
 stop=()=>{[cycle,transition,noticeTimer,keyTimer].forEach(clearTimeout);observer.disconnect();clearMedia()}
}

// Cover the source before swapping, including interrupted reveals.
function drawCurtain(el,b,opening,rtl){
 const id=b.id,who=s=>s.split(' ').includes(id)
 let a={},z={},ms=300
 el.style.background=atlas[id].colors[1];el.style.color=atlas[id].colors[2]
 const clip=(start,end='inset(0)')=>{a.clipPath=start;z.clipPath=end}
 if(['tiles','scan'].includes(b.transition)||who('pixel voxel button-club elections markets lofi art horror terminal whiteboard cyberpunk')){
  const rows=b.transition==='tiles'?6:who('pixel voxel button-club')?6:who('lofi elections markets')?1:12,cols=rows===6?10:rows===1?18:1
  el.style.background='transparent';el.style.display='block';el.textContent=''
  el.innerHTML=many49(rows*cols,i=>'<i style="position:absolute;background:var(--surface);width:'+(100/cols+.2)+'%;height:'+(100/rows+.2)+'%;left:'+i%cols*100/cols+'%;top:'+Math.floor(i/cols)*100/rows+'%"></i>')
  Array.from(el.children).forEach((piece,i)=>{
   let from=rows===6?{transform:'scale(0)'}:cols===1?{translate:rtl?'100%':'-100%'}:{translate:who('lofi')?'0 -100%':'0 100%'}
   const sequence=[from,{transform:'none',translate:'0 0'}]
   piece.animate(opening?sequence.reverse():sequence,{duration:220,delay:who('voxel')?(5-Math.floor(i/10))*28:rows===6?(i*31%13)*11:i*8,fill:'both'})
  });return 380
 }
 if(who('podcast ramadan documentary')){a={opacity:0,filter:'brightness(.5)'};z={opacity:1,filter:'none'}}
 else if(who('coffee pearl startup charity course')){a={translate:'0 100%',opacity:.2};z={translate:'0 0',opacity:1}}
 else if(b.transition==='iris')clip('circle(0% at 50% 50%)','circle(100% at 50% 50%)')
 else if(b.transition==='window')clip('inset(48% 47% round 36px)')
 else if(who('retro anime modeling travel local-news paper-press scraps chatting')){el.style.transformOrigin=who('retro anime')?'top':'left bottom';a={transform:who('anime retro')?'perspective(900px) rotateX(-90deg)':who('modeling travel local-news')?'perspective(900px) rotateY(90deg)':'rotate(92deg)'};z={transform:'none'}}
 else if(who('lab speedrun late christmas'))clip(who('christmas')?'inset(50% 0)':'inset(0 50%)')
 else if(who('debate fitness kids pink-gaming eid city weather')){clip('circle(0% at 50% 100%)','circle(150% at 50% 100%)');if(who('kids pink-gaming')){a.translate='0 18%';z.translate='0 0'}}
 else if(b.transition==='slash'||who('shift sports esports')){clip('polygon(-20% 0,-20% 0,-40% 100%,-40% 100%)','polygon(-20% 0,130% 0,100% 100%,-40% 100%)');if(id==='esports')ms=160}
 else clip((rtl||id==='arabic')?'inset(0 0 0 100%)':'inset(0 100% 0 0)')
 el.animate(opening?[z,a]:[a,z],{duration:ms,easing:'cubic-bezier(.36,0,.24,1)',fill:'both'})
 return ms
}

;
// Original scene studies. Keep the existing board indices stable.
const collection8=[
['abbey','Vesper Abbey','دير الغسق','100e1a 292036 e9cb91','arch','LLTTTTTTTTTT/CCCFFFFFFFFF4/SSSFFFFFFFFF3/MMMFFFFFFFFF','LLLLTTTT/FFFFFFFF5/CCCCSSSS4/MMMMMMMM2','Bell toll|Rose window|Midnight','جرس|وردة|منتصف الليل','Light candles','iris'],
['berry','Berry Desktop','سطح التوت','f5b5cb fff3ed ac275c','soft','TTTTTTTTLLLL/FFFFFFFCCCCC4/FFFFFFFSSSSS3/MMMMPPPPPPPP','TTTTTLLL/CCCCMMMM3/FFFFFFFF5/SSSSSSSS3','Inbox|Notes|Hearts','البريد|ملاحظات|قلوب','Send heart','window'],
['petal','Petal Station','محطة الربيع','241637 482454 ffb8ce','block','FFFFFFFFFLLL/FFFFFFFFFCCC4/FFFFFFFFFMMM2/SSSSSSPPPPPP2','LLLLMMMM/FFFFFFFF6/PPPPPPPP/SSSSCCCC4','Dawn|Twilight|Night','فجر|غروب|ليل','Send train','tiles'],
['volt','Volt District','حي البرق','070826 181342 4afae2','slash','LLLFFFFFFFFF/MMMFFFFFFFFF2/CCCFFFFFFFFF4/SSSSSSSSSSSS2','TTTTTLLL/FFFFFFFF6/MMMMCCCC3/SSSSSSSS2','Alley|Skyline|Orbit','زقاق|أفق|مدار','Power surge','scan'],
['lunar','Lunar Atlas','أطلس القمر','0a122d 20264a e5d3ff','velvet','LLLTTTTTTMMM/FFFFCCCCVVVV6/SSSSSSPPPPPP2','LLLLTTTT/FFFFFFFF4/CCCCMMMM4/SSSSSSSS3','Crescent|Half moon|Full moon','هلال|تربيع|بدر','Meteor shower','iris'],
['brut','Offset 02','أوفست ٠٢','111211 e2fa42 991545','press','TTTFFFFFFFFF2/LLLFFFFFFFFF/CCCFFFFFFFFF4/MMMSSSSSSSSS2','TTTTTLLL/MMMMMMMM2/FFFFFFFF5/SSSSSCCC4','Cut|Paste|Print','قص|لصق|طباعة','Invert poster','slash'],
['tea','Chai Window','شباك الشاي','331c20 61342c ffc785','brew','TTTTTTTLLLLL/CCCCCCCFFFFF5/CCCCCCCSSSSS2/MMMMPPPPPPPP','LLLLTTTT/CCCCCCCC5/FFFFMMMM3/SSSSSSSS3','Morning|Rain|Sunset','صباح|مطر|غروب','Pour tea','window'],
['ridge','Contour White','خطوط القمم','dbe3e4 f9faf6 195960','matrix','LLTTTTTTMMMM/FFFFFFFFFFFF5/CCCCSSSSSPPP2','LLLTTTTT/FFFFFFFF5/MMMMCCCC3/SSSSSSSS2','Valley|Pass|Summit','وادي|ممر|قمة','Trace route','scan']
]
for(const [id,title,ar,colors,style,w,t,en,labels,action,transition] of collection8){
 const palette=colors.split(' ').map(x=>'#'+x)
 atlas[id]={colors:palette,style,ar,labels:labels.split('|'),head:['Scene','المشهد'],dir:'ltr',wide:unpack(w,false),tall:unpack(t,true)}
 transitions49[id]=transition
 boards.push({id,title,group:'Atelier',channels:'ywkt',tone:palette[2],label:'Scene',keys:en.split('|'),values:['01','02','03'],tools:action+' · '+en.split('|').join(' / '),action,transition,src:id+'-study.jpg',legacy:false})
}
function illustrated(id,k,on,still){
 const many=many49,c=(x,y,r,f)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`,r=(x,y,w,h,f,d=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${d}" fill="${f}"/>`,p=(d,f,s='none',w=1)=>`<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`,g=(tr,body)=>`<g transform="${tr}">${body}</g>`,move=(body,x,y,s=3,loop=false)=>still?body:`<g><animateTransform attributeName="transform" type="translate" values="0 0;${x} ${y};${loop?x+' '+y:'0 0'}" dur="${s}s" repeatCount="indefinite"/>${body}</g>`,stars=many(92,i=>c(i*157%960,i*i*7%530,i%3+0.6,'#fff9')),pink='#ffadcb',gold='#ffd995',ink='#21172e',white='#fff9ed'
 let art=''
 if(id==='abbey'){
 art=r(0,0,960,540,['#241829','#402238','#10101c'][k])+stars
 for(let x of [100,480,860])art+=g('translate('+x+' 220)',p('M-144 310V0 Q-144 -105 0 -207 Q144 -105 144 0V310Z','#161020','#c89962',8)+many(16,i=>g('rotate('+i*22.5+')',p('M0 0Q-42 -84 0 -139Q42 -84 0 0',i%2?'#a23c56':['#505483','#fc9153','#443460'][k],gold,3)))+c(0,0,36,gold)+many(5,i=>r(-120+i*58,148,5,220,'#ab7a59')))
 art+=r(0,454,960,86,'#110e18')+many(17,i=>g('translate('+i*60+' '+(415+i*27%62)+')',r(-8,0,16,130,'#e3ac78')+((on||i%3===k)?move(c(0,-14,31,'#ffb53724')+p('M0 -37Q20 0 0 0Q-12 0 0 -37',gold),3,-5,1+i*.04):'')))
 }else if(id==='berry'){
 art=r(0,0,960,540,'#f9c4d7')+many(20,i=>r(i*50,0,2,540,'#fff6')+r(0,i*50,960,2,'#fff6'))
 const heart=p('M0 20C-105 -45 -22 -74 0 -39C22 -74 105 -45 0 20','#ee5785')
 art+=many(3,i=>g('translate('+(120+i*104)+' '+(60+i*38)+')',r(6,9,516,310,'#bd5172',22)+r(0,0,516,310,white,22)+r(10,10,496,45,pink,16)+many(3,j=>c(458+j*17,32,5,white))))
 art+=g('translate(585 337)',[r(-100,-70,200,130,pink,12)+p('M-100 -70L0 5L100 -70',white,'#bd5172',5)+g('scale(.48)',heart),many(4,i=>r(-130,-76+i*40,250-i*22,13,pink,6)),g('scale(2)',heart)][k])
 if(on)art+=many(10,i=>move(g('translate('+i*102+' 520) scale(.6)',heart),28,-600,3+i*.2,true))
 }else if(id==='petal'||id==='volt'){
 const v=id==='volt',lit=v?'#51fce8':pink
 art=r(0,0,960,540,(v?['#200733','#40126c','#0b1033']:['#e78a97','#9c497a','#292251'])[k])+stars+c(685,155,94,v?'#fb478f':'#ffe6b7')
 for(let j=0;j<2;j++)art+=many(19,i=>{let h=50+(i*137+j*63)%(v?310:175);return g('translate('+i*56+' '+(465-h+j*43)+')',r(0,0,56,h,j?ink:'#422851')+r(0,-6,57,6,lit)+many(Math.floor(h/24),m=>r(6,m*24+8,m%2?25:10,6,(on||m%3===k)?lit:'#995b90')))})
 art+=r(0,480,960,60,ink)+r(0,480,960,6,lit)
 if(v)art+=many(8,i=>g('translate('+(i*135-25)+' '+(380-(i*33%95))+')',p('M0 0L45 -24L90 0L45 24Z','#cb50e9')+p('M0 0L45 24V165H0Z','#352269')+p('M45 24L90 0V165H45Z','#140f35')+many(5,j=>p('M52 '+(28+j*19)+'l30 -16','none',lit,on?6:2))))+many(12,i=>p('M480 452L'+(i*170-460)+' 540','none',lit,2))+move(r(10,180,118,16,lit)+r(74,164,45,16,white),950,-60,on?1.5:6,true)
 else art+=p('M55 510L74 245L5 94L131 235L350 89L156 272L111 510',ink)+many(74,i=>r(i*67%420-22,i*i*9%170-10,52,36,[pink,'#ffdee4','#c55687'][i%3]))+many(18,i=>move(r(i*41,80+i*79%280,11,8,pink),110,165,3+i*.2,true))+(on?move(r(-340,378,340,100,'#e86a66',14)+many(7,i=>r(i*46-330,395,36,39,gold)),1350,0,5,true):'')
 }else if(id==='lunar'){
 art=r(0,0,960,540,'#141633')+stars+many(5,i=>`<ellipse cx="480" cy="270" rx="${160+i*76}" ry="${148+i*35}" fill="none" stroke="#dac6ff88" stroke-width="2" transform="rotate(-23 480 270)"/>`)+c(480,270,140,'#d4b8ff22')+c(480,270,116,gold)+(k<2?c(426-k*55,248,112,'#141633'):'')+move(c(710,160,20,pink),-40,-34,6)
 if(on)art+=many(10,i=>move(p('M'+(i*111)+' 0l100 -85','none',white,3),-610,570,1.8+i*.23,true))
 }else if(id==='brut'){
 art=r(0,0,960,540,on?'#fa506e':'#d6fc35')+many(28,i=>r(i*36,30,i%5*4+2,80,ink))+g('rotate(-10 480 270)',r(-40,170,1040,237,ink)+`<text x="480" y="350" font-family="Arial" font-weight="1000" font-size="206" text-anchor="middle" fill="#fff">${['CUT','PASTE','PRINT'][k]}</text>`)+move(many(10,i=>p('M'+i*108+' 491l43 -30v60Z',ink)),62,0,2)
 }else if(id==='tea'){
 art=r(0,0,960,540,'#7d4133')+r(52,0,856,410,['#ffd596','#707191','#ef805d'][k])+c(707,110,66,'#fff1c4')+many(12,i=>c(i*90,359,78+i*17%56,'#975449'))+r(454,0,28,410,'#503030')+r(0,380,960,160,'#41242a')
 if(k===1)art+=many(60,i=>move(r(i*43%850+50,i*67%265,3,35,'#fff9'),-22,100,1+i*.02,true))
 art+=g('translate(361 335)',p('M-98 31Q-96 -116 -15 -92L12 -173L58 -112L115 -159L120 -47Q112 32 19 39Z',ink)+c(45,-51,6,gold)+c(88,-51,6,gold)+p('M-60 10Q-185 69 -205 -15','none',ink,29))+c(716,346,45,white)+c(716,346,28,'#67353a')+r(550,278,155,146,white,36)+r(550,277,155,29,on?'#a35731':'#efcba4',13)+many(on?4:1,i=>move(p('M'+(578+i*28)+' 256q-26 -34 0 -66t0 -61','none','#fffc',6),8,-22,2+i*.4))
 }else{
 art=r(0,0,960,540,'#edf2ec')+many(29,i=>p('M-20 '+(i*24-115)+'q228 '+(k*80+65)+' 465 0t550 0','none',i%5?'#91b3a9':'#41685e',i%5?2:4))+p('M-5 456L198 286L310 351L554 98L960 459V550H0Z','#203e41')+p('M395 263L554 98L698 226L535 166L502 205L490 185Z',white)
 const route='M86 489L321 412L252 367L485 294L438 267L576 182'
 art+=`<path d="${route}" fill="none" stroke="#ff8156" stroke-width="9" stroke-dasharray="14 8"/>`+c([86,321,576][k],[489,412,182][k],17,gold)+(on?`<circle r="13" fill="white">${still?'':`<animateMotion path="${route}" dur="4s" repeatCount="indefinite"/>`}</circle>`:'')
 }
 return svg49(art,'0 0 960 540')
}

// Preserve the whole game HUD and desktop. Keep the header and footer independent.
for(const {id,group} of boards){
 const w=atlas[id].wide
 if(!w.screen||!(['Gaming','Studio'].includes(group)||'whiteboard anime art course kids fantasy scraps breaking news cooking weather ridge christmas documentary eid shopping lofi'.split(' ').includes(id)))continue
 if(['game-dev','lab'].includes(id)){
 Object.assign(w,{screen:[64,163,1338,752],camera:[1426,163,430,230],list:[1426,413,430,244],slot:[1426,677,430,355],metric:[64,935,657,97],goal:[745,935,657,97]})
 }else if(id==='button-club'){
 Object.assign(w,{screen:[64,163,1120,630],camera:[1204,163,652,367],slot:[1204,550,652,371],keys:[64,813,550,108],detail:[634,813,550,108]})
 }else if(id==='horror'){
 Object.assign(w,{screen:[64,177,996,560],second:[64,757,312,150],third:[396,757,312,150],fourth:[728,757,332,150],metric:[1080,177,350,245],list:[1080,442,350,465],camera:[1450,177,406,245],slot:[1450,442,406,465]})
 }else if(['voxel','fantasy','course','pink-gaming','speedrun','modeling','pearl'].includes(id)){
 const [x,y,a,h]=w.screen
 for(const [role,r] of Object.entries(w)){
 if(r[0]+r[2]===x-24)r[2]=290
 if(r[0]===x+a+24){r[0]=1566;r[2]=290}
 }
 w.screen=[378,y+Math.round((h-655)/2),1164,655]
 }else{
 const s=w.screen, a=Math.min(s[2],Math.round(s[3]*16/9)),h=Math.round(a*9/16)
 w.screen=[s[0]+Math.round((s[2]-a)/2),s[1]+Math.round((s[3]-h)/2),a,h]
 }
}
Object.assign(atlas.shift.wide,{'live*':[64,852,248,164],score:[336,852,360,164],lap:[720,852,428,164]})
Object.assign(atlas.warsha.wide,{slot:[64,163,430,425],list:[64,941,1338,91]})

;const $=q=>document.querySelector(q);let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let active65,stop=()=>{},pos=0
function show(){stop();demo(active65.kit)}
function notify(type,more={}){parent.postMessage({channel:'live.v4',type,...more},'*')}
addEventListener('message',e=>{
 const m=e.data
 if(e.source!==parent||m?.channel!=='live.v4')return
 if(m.type==='init'&&!active65){
 const a=active65=m.manifest,id=a.id
 if(!atlas[id])return
 reduced=!!m.reduced||reduced;window.setImages=m.images
 document.body.classList.toggle('outputOnly',!!m.outputOnly)
 for(const [k,v] of Object.entries(m.saved||{}))sessionCopy.set(k,v)
 Object.assign(a.kit,{src:m.cover||'',id,title:a.names.en,group:a.group,tone:a.colors[2],texts:a.texts,guestMaps:a.layouts.guest,scenes:a.scenes})
 Object.assign(atlas[id],{ar:a.names.ar,colors:a.colors,style:a.style,labels:a.labels,dir:a.direction,head:a.head,wide:a.layouts.wide,tall:a.layouts.tall})
 if(a.imprint)imprints[id]=a.imprint
 if(a.slate)identity[id]=a.slate
 if(m.broadcast===true)document.body.classList.add("broadcast")
 window.format65=m;show();notify('ready',{id});return
 }
 if(!active65)return
 if(m.type==='reference'&&typeof m.src==='string'&&m.src.startsWith('data:image/')){active65.kit.src=m.src;$('.paperRef img').src=m.src}
 const cmd=k=>Array.from(document.querySelectorAll('[data-cmd]')).find(el=>el.dataset.cmd===k)?.click()
 if(m.type==='clearSource'&&[0,1,2].includes(m.slot))window.clearSource(m.slot)
 if(m.type==='highlight')window.highlight(m.value)
 if(m.type==='inspect')inspectStage(m)
 if(m.type==='design'){
  window.configure(m.value)
  if(window.format65.broadcast&&m.paint){
   const art=m.value.backdrop||window.setImages[window.format65.mode]
   const pictures=[...document.querySelectorAll('.chosen49 img')].map(i=>i.complete||new Promise(done=>{i.addEventListener('load',done);i.addEventListener('error',done)}))
   Promise.all([decodeBroadcastArt(art),document.fonts.ready,...pictures]).then(afterLayout).then(()=>{
     const stage=document.querySelector('.casting')
     if(stage?.offsetWidth&&stage.offsetHeight&&stage.childElementCount)notify('painted',{paint:m.paint})
   }).catch(()=>{})
  }
 }
 if(m.type==='cmd'&&typeof m.value==='string')cmd(m.value)
 if(m.type==='chat'){
 const form=$('aside form');form.querySelector('input').value=String(m.value).slice(0,70);form.dispatchEvent(new Event('submit',{cancelable:true}))
 }
 if(m.type==='option'&&['divider','hostTime'].includes(m.key)){const field=$('#'+m.key);if(field){field.value=m.value;field.dispatchEvent(new Event('input'))}}
 if(m.type==='scene'&&active65.scenes.includes(m.value))cmd(m.value)
 if(m.type==='event'&&Object.hasOwn(active65.events,m.value))cmd(active65.events[m.value])
 if(m.type==='format'&&['wide','tall','ar','en','Motion','Dark','Light','Off'].includes(m.value))cmd(m.value)
 if(m.type==='text'&&Object.hasOwn(active65.texts,m.key)&&typeof m.value==='string'){
 const field=Array.from(document.querySelectorAll('[data-field]')).find(el=>el.dataset.field===m.key)
 if(field){field.value=m.value.slice(0,field.maxLength);$('.textEdit button').click()}
 }
 if(m.type==='clip'&&[0,1,2].includes(m.slot)&&m.file instanceof File&&m.file.type.startsWith('video/')){
 const dt=new DataTransfer();dt.items.add(m.file);const field=$('#clip'+m.slot);field.files=dt.files;field.dispatchEvent(new Event('change'))
 }
})
addEventListener('keydown',e=>{if(!e.target.matches('input,select')&&['ArrowRight','ArrowLeft','Escape'].includes(e.key))notify('navigate',{key:e.key})})
notify('boot')

async function inspectStage({request,picture}){
 const stage=document.querySelector('.casting'),issues=[],parts=[...stage.querySelectorAll('[data-part]')]
 const result={kit:stage.dataset.kit,scope:'Rendered sample frame',issues}
 try{
 const badge=stage.querySelector('[data-part=platforms]')
 if(badge)result.stripSize=parseFloat(getComputedStyle(badge).fontSize)
 // Only score text with a known opaque backing. Artwork needs visual review.
 const luminance=rgb=>rgb.slice(0,3).reduce((sum,v,i)=>{
  const c=v/255
  return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
 },0)
 const rgb=value=>value.match(/[0-9.]+/g)?.map(Number)||[]
 const labels=[]
 for(const n of parts){
  if(!n.offsetWidth)continue
  if(n.innerText?.trim()){
   const css=getComputedStyle(n),fg=rgb(css.color),bg=rgb(css.backgroundColor)
   if(fg.length===3&&bg.length===3&&css.backgroundImage==='none'){
    const a=luminance(fg),b=luminance(bg)
    if((Math.max(a,b)+.05)/(Math.min(a,b)+.05)<(parseFloat(css.fontSize)>=24?3:4.5))issues.push('Low contrast '+n.dataset.part)
   }else (result.visualReview??=[]).push(n.dataset.part)
   const r=n.getBoundingClientRect()
   for(const [prev,q] of labels)if(!prev.contains(n)&&!n.contains(prev)&&Math.min(r.right,q.right)-Math.max(r.left,q.left)>2&&Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top)>2)issues.push('Check overlap '+prev.dataset.part+' / '+n.dataset.part)
   labels.push([n,r])
  }
  if(!n.querySelector('.crawl49')&&(n.scrollWidth>n.clientWidth+3||n.scrollHeight>n.clientHeight+3))issues.push('Overflow '+n.dataset.part)
  if(badge&&n!==badge&&n.offsetLeft<badge.offsetLeft+badge.offsetWidth&&badge.offsetLeft<n.offsetLeft+n.offsetWidth&&n.offsetTop<badge.offsetTop+badge.offsetHeight&&badge.offsetTop<n.offsetTop+n.offsetHeight)issues.push('Strip overlap '+n.dataset.part)
 }
 if(picture){
 const clone=stage.cloneNode(true),w=stage.offsetWidth,h=stage.offsetHeight
 const copy=[clone,...clone.querySelectorAll('*')]
 ;[stage,...stage.querySelectorAll('*')].forEach((el,i)=>{
 const dest=copy[i],css=getComputedStyle(el)
 for(const key of css)if(!key.startsWith('--')&&!key.startsWith('animation')&&!key.startsWith('transition'))dest.style.setProperty(key,css.getPropertyValue(key))
 if(el.tagName==='CANVAS'){const img=document.createElement('img');img.src=el.toDataURL();img.style.cssText=dest.style.cssText;dest.replaceWith(img)}
 if(el.tagName==='VIDEO')dest.remove()
 })
 clone.style.cssText+=';transform:none;position:relative;inset:auto;margin:0'
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><foreignObject width="100%" height="100%">'+new XMLSerializer().serializeToString(clone)+'</foreignObject></svg>'
 const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);await img.decode()
 const canvas=document.createElement('canvas');canvas.width=w/2;canvas.height=h/2
 canvas.getContext('2d').drawImage(img,0,0,w/2,h/2)
 result.picture=canvas.toDataURL('image/jpeg',.84)
 }
 }catch{issues.push('Frame inspection unavailable')}
 notify('report',{request,result})
}

// Off-air Chromium sources suspend animation frames, even after decoding.
function afterLayout(){
 return new Promise(resolve=>{
  let frame;
  function finish(){
   cancelAnimationFrame(frame);
   document.removeEventListener('visibilitychange',check);
   resolve();
  }
  function check(){if(document.hidden)finish()}
  if(document.hidden)return finish();
  document.addEventListener('visibilitychange',check);
  frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(finish)});
 });
}

// HTMLImageElement.decode can wait for a compositor frame in a hidden source.
// Decode the actual embedded bytes independently of the compositor.
async function decodeBroadcastArt(src){
 const [header,data]=src.split(',')
 if(!/^data:image\/(webp|png|jpeg);base64$/i.test(header))throw Error('Invalid broadcast art')
 const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
 const bitmap=await createImageBitmap(new Blob([bytes],{type:header.slice(5,-7)}))
 try{
  if(!bitmap.width||!bitmap.height)throw Error('Empty broadcast art')
 }finally{bitmap.close()}
}
