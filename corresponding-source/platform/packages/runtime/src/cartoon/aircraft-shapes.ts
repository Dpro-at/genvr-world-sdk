// @ts-nocheck
/** The shapes of the Simple style aircraft, nose along -X, built from parts. `aircraft.ts` turns them into game meshes. */
import * as T from 'three/webgpu'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
const V=(...a)=>new T.Vector3(...a),pi=Math.PI, W=0xfff0d7,R=0xeb3421,B=0x165bd0,Y=0xffba24,D=0x5b4a4e,K=0x301b31,G=0x207ed8,S=0xa7b0cc
const sides=[-1,1]
export function make(id,lod=0){
 if(!Number.isInteger(id)||id<1||id>9||![0,1,2].includes(lod))throw RangeError('Aircraft or detail level out of range')
 const segments=n=>Math.max(6,Math.round(n*[1,.6,.33][lod]))
 const root=new T.Group(),motion=[]
 function put(p,o,pos){p.add(o);o.position.set(...pos);return o}
 function group(p,...a){return put(p,new T.Group(),a)}
 function mesh(p,g,c,pos=[0,0,0],edge=.013){
  const m=put(p,new T.Mesh(g,new T.MeshPhongMaterial({color:c||0xffffff,vertexColors:!c,shininess:c===G?55:22,specular:c===G?0xb7e6ff:0x49332d})),pos)
  if(edge&&lod<2){
   edge*=2.02;const outline=g.clone(),v=outline.attributes.position,n=g.attributes.normal
   for(let i=0;i<v.count;i++)v.setXYZ(i,v.getX(i)+edge*n.getX(i),v.getY(i)+edge*n.getY(i),v.getZ(i)+edge*n.getZ(i))
   m.add(new T.Mesh(outline,new T.MeshBasicMaterial({side:T.BackSide,color:K})))
  }
  return m
 }
 const orb=(p,c,pos,x,y=x,z=x,e)=>{let o=mesh(p,new T.SphereGeometry(1,segments(x<.13?10:16),segments(x<.13?7:12)).scale(x,y,z),c,pos,e);return o}
 const box=(p,c,pos,x,y,z,r=.04)=>mesh(p,new RoundedBoxGeometry(x,y,z,1,r),c,pos)
 function rod(p,c,a,b,r,t=r,edge=.008){
  const l=V(...b).sub(V(...a)),o=mesh(p,new T.CylinderGeometry(t,r,l.length(),segments(16)),c,V(...a).lerp(V(...b),.5).toArray(),edge)
  o.quaternion.setFromUnitVectors(V(0,1,0),l.normalize());return o
 }
 // Sections: station, elevation, vertical radius, transverse radius, lateral offset.
 function shell(p,rows,paint,edge=.016,N=40){
  N=segments(N);const g=new T.BufferGeometry(),pts=[],idx=[],colors=[]
  rows.forEach(([x,y,h,w,z=0],i)=>{
   for(let j=0;j<N;j++){
    const a=2*pi*j/N,k=i*N+j,l=i*N+(j+1)%N
    pts.push(x,y+h*Math.cos(a),z+w*Math.sin(a))
    if(i){idx.push(k-N,l-N,k,l-N,l,k)}
   }
  })
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(idx);g.computeVertexNormals()
  const geo=g.toNonIndexed()
  for(let i=1;i<rows.length;i++)for(let j=0;j<N;j++){
   const a=2*pi*(j+.5)/N,c=new T.Color(typeof paint==='function'?paint(i,Math.cos(a),Math.sin(a)):paint)
   for(let t=0;t<6;t++)colors.push(c.r,c.g,c.b)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.dispose()
  return mesh(p,geo,null,[0,0,0],edge)
 }
 function wing(p,x,y,span,chord,sweep,tip,base=W,accent=R,rise=.08,round=.95){
  for(const s of sides){
   const rows=[0,.55,.81,.9,.96,.99,1].map((t,i)=>{
    const f=[1,1,1,1,.91,.64,.001][i]*(1+(tip-1)*t)
    return [t*span,y+rise*t,.105*f*round,chord*.5*f,-s*(x+sweep*t)]
   })
   shell(p,rows,i=>i>=3?accent:base,.015,20).rotation.y=-s*pi/2
  }
 }
 function fin(x,y,h,w,c,tip,offset=0){
  const f=shell(root,[[0,0,.07,w*.6],[h*.18,0,.075,w*.49,-.13],[h*.78,0,.055,w*.31,-.42],[h*.96,0,.052,w*.26,-.47],[h,0,.005,.01,-.48]],i=>i>=3?tip:c)
  f.rotation.order='YXZ';f.rotation.y=-pi/2;f.rotation.z=pi/2;f.position.set(x,y,offset)
 }
 function wheel(x,y,z,X,Y0,Z,r){
  rod(root,D,[X,Y0,Z],[x,y,z],.05,.036)
  const w=group(root,x,y,z);w.userData.radius=r;w.name='Wheel';w.userData.axis='z'
  rod(w,D,[0,0,-.078],[0,0,.078],r*.95)
  for(const s of sides){
   mesh(w,new T.TorusGeometry(r*.71,r*.28,6,segments(22)),D,[0,0,s*.044],0)
   rod(w,S,[0,0,s*.075],[0,0,s*.1],r*.52)
   orb(w,Y,[0,0,s*.105],r*.23,r*.23,.017,.004)
  }
 }
 function prop(p,x,y,r,n=2,c=D){
  const hub=group(p,x,y,0);hub.userData.axis='x';hub.name='Propeller'
  for(let i=0;i<n;i++){
   const a=group(hub,0,0,0);a.rotation.x=i*2*pi/n
   const blade=shell(a,[[0,0,.02,.04],[r*.3,0,.036,.089],[r*.79,0,.04,.113],[r*.94,0,.03,.075],[r,0,.004,.008]],i=>i>=3?Y:c,.012,12)
   blade.rotation.z=pi/2
  }
  rod(hub,0xffbb56,[-.236,0,0],[.005,0,0],.021,.151)
  motion.push(t=>hub.rotation.x=.6+t*7)
 }
 function panel(rows,a,b,lo,hi,s){
  function pt(x,angle,depth){
   const i=rows.findIndex(k=>k[0]>=x),u=rows[i-1],v=rows[i],f=(x-u[0])/(v[0]-u[0]),mix=j=>u[j]+(v[j]-u[j])*f
   return [x,mix(1)+(mix(2)+depth)*Math.cos(angle),s*(mix(3)+depth)*Math.sin(angle)]
  }
  const points=[],indices=[],cols=[]
  for(let i=0;i<=14;i++)for(let j=0;j<=12;j++){
   const x=a+(b-a)*i/14,k=i*13+j
   points.push(...pt(x,lo+(hi-lo)*j/12,.029))
   if(i&&j){
    const tri=[k-14,k-13,k,k-14,k,k-1]
    indices.push(...(s>0?tri:tri.reverse()))
    for(const vertex of tri){
     const f=Math.floor(vertex/13)+vertex%13*.47
     const c=new T.Color(i===1||i===14||j===1||j===12?(id===5?W:D):j>9?0x163f80:G)
     if(i>1&&i<14&&j>1&&j<11)c.lerp(new T.Color(0xe4ffff),Math.max(0,1-Math.abs(f-6.3)*.65,.68-Math.abs(f-9.2)*.7))
     cols.push(...c.toArray())
    }
   }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(indices);geo.computeVertexNormals()
  const g=geo.toNonIndexed();g.setAttribute('color',new T.Float32BufferAttribute(cols,3));mesh(root,g,null,[0,0,0],0)
 }
 if(id===1){
  const rows=[[-1.69,0,.02,.02],[-1.63,0,.22,.24],[-1.47,.01,.315,.32],[-1.07,.04,.37,.38],[-.91,.068,.398,.401],[-.53,.196,.53,.44],[-.32,.206,.542,.442],[.16,.205,.515,.414],[.57,.14,.408,.339],[1.35,.116,.22,.19],[2,.14,.125,.11],[2.15,.15,.02,.02]]
  shell(root,rows,(i,v)=>i===3&&v>-.27||v<.01&&v>-.27?R:W)
  for(const s of sides){
   panel(rows,-.9,-.368,.045,1.32,s);panel(rows,-.29,.125,.48,1.32,s);panel(rows,.19,.503,.54,1.28,s)
   rod(root,D,[-.39,-.08,s*.28],[-.04,.68,1.49*s],.025);wheel(-.23,-.507,s*.596,-.39,-.18,s*.21,.208)
  }
  wheel(-1.28,-.561,0,-1.23,-.23,0,.155)
  wing(root,.045,.707,2.68,.78,.07,.87,W,R,.025)
  wing(root,1.78,.17,1.03,.54,.11,.73,W,R,.03,.54)
  fin(1.59,.18,.91,.85,W,R)
  for(const s of sides)rod(root,R,[1.926,.19,s*.05],[2.21,1.008,s*.037],.055,.043,0)
  rod(root,D,[-1.71,0,0],[-1.61,0,0],.18,.219);prop(root,-1.76,0,.798)
 }
 // aircraft variants
 function engine(x,y,z,r){
  const p=group(root,x,y,z)
  shell(p,[[-r*1.23,0,r*.811,r*.811],[-r*1.12,0,r*.932,r*.932],[-r*.67,0,r,r],[r*.44,0,r*.897,r*.897],[r*1.126,0,r*.582,r*.582]],i=>i===1?S:W)
  rod(p,D,[-r*1.203,0,0],[r*1.2,0,0],.827*r,.482*r)
  mesh(p,new T.TorusGeometry(.826*r,.039,6,segments(24)),S,[-1.222*r,0,0],.005).rotation.y=pi/2
  const fan=group(p,-r*1.24,0,0);fan.name='Fan';fan.userData.axis='x'
  for(let i=0;i<8;i++){const a=group(fan,0,0,0);a.rotation.x=i*pi/4;orb(a,0x646781,[0,r*.51,0],.012,r*.34,r*.085,0)}
  orb(p,B,[-r*1.28,0,0],.062,r*.28,r*.28,.004)
  motion.push(t=>fan.rotation.x=t*10)
 }
 if(id===2){
  const rows=[[-2.65,-.075,.005,.005],[-2.56,-.07,.15,.21],[-2.23,-.025,.322,.371],[-1.85,.055,.478,.46],[-1.53,.08,.54,.5],[1.08,.08,.537,.5],[1.69,.13,.432,.397],[2.25,.25,.25,.227],[2.75,.33,.041,.04]]
  shell(root,rows,(i,v)=>v<-.48?0x153b87:v<-.15?B:W)
  for(const s of sides){
   panel(rows,-2.246,-1.908,.05,1.08,s)
   panel(rows,-1.874,-1.68,.59,1.115,s)
   for(let j=0;j<7;j++){
    const x=-1.074+j*.341
    orb(root,D,[x,.211,s*.482],.106,.133,.029,0)
    orb(root,G,[x,.212,s*.502],.086,.11,.015,0)
   }
   const door=group(root,-1.52,.104,s*.49)
   door.name='Passenger door';door.userData.axis='y';door.userData.openAngle=-s*1.18
   box(door,0xc59880,[.15,0,s*.006],.29,.53,.019,.009)
   box(door,W,[.15,0,s*.019],.266,.506,.016,.008)
   engine(-.54,-.445,s*1.203,.374)
   box(root,S,[-.42,-.22,s*1.203],.31,.38,.098)
   wheel(-1.68,-.669,s*.103,-1.62,-.23,0,.129)
   wheel(.52,-.65,s*.67,.51,-.06,s*.42,.15)
   const tip=shell(root,[[0,0,.066,.207],[.124,0,.065,.201,-s*.058],[.261,0,.05,.164,-s*.163],[.383,0,.02,.094,-s*.228]],B,.011,14)
   tip.rotation.order="YXZ";tip.rotation.y=-s*pi/2;tip.rotation.z=.874;tip.position.set(.965,.054,s*2.868)
  }
  wing(root,.037,-.126,3.012,1.23,.99,.32,W,W,.202)
  wing(root,2.01,.26,1.21,.56,.45,.53,W,W,.076,.67)
  fin(1.94,.39,1.29,1.16,B,0x206bdb)
  for(const s of sides)for(const d of [0,.253]){
   const band=box(root,W,[2.212+d*.595,.866+d,s*.071],.82,.122,.018,.008)
   band.rotation.z=.462
  }
 }
 if(id===3){
  const steel=0x9ca6c3
  shell(root,[[-2.607,-.09,.006,.005],[-2.12,-.044,.23,.242],[-1.13,.028,.35,.397],[.51,.072,.32,.54],[1.81,.128,.26,.45],[2.35,.124,.198,.39],[2.36,.124,.001,.001]],(i,v)=>i===1?0x63627b:v<-.43?0x59607c:steel)
  orb(root,D,[-1.23,.24,0],.818,.308,.28)
  orb(root,G,[-1.26,.276,0],.773,.298,.263)
  for(const x of [-1.485,-.93])mesh(root,new T.TorusGeometry(.255,.017,6,24),D,[x,.286,0],0).rotation.y=pi/2
  wing(root,.25,.092,2.31,2.48,1.11,.145,steel,0x828eae,.02,.72)
  wing(root,1.95,.095,1.36,.91,.404,.34,steel,steel,-.04,.47)
  for(const s of sides){
   fin(1.547,.18,1.399,.97,0x7882a0,steel,s*.43)
   rod(root,0x72788f,[.14,.167,s*.714],[1.339,.115,s*2.176],.012,.011,0)
   rod(root,0x73788e,[1.477,.165,s*.568],[1.539,.129,s*1.988],.011,.009,0)
   box(root,0x676f8a,[.73,-.054,s*.456],2.65,.43,.41,.097)
   box(root,D,[-.604,-.043,s*.487],.137,.346,.379,.036);box(root,K,[-.68,-.043,s*.487],.031,.252,.31,.019)
   rod(root,D,[1.92,.025,s*.293],[2.474,.025,s*.293],.274,.203)
   box(root,0x67708e,[.87,-.022,s*1.29],.59,.204,.059)
   orb(root,S,[.8,-.157,s*1.29],.71,.112,.12)
   rod(root,S,[.823,.113,s*2.293],[1.781,.113,s*2.293],.058,.064)
  }
  const flap=group(root,1.14,.36,0);flap.name='Air brake';flap.userData.axis='z'
  box(flap,steel,[.41,0,0],.82,.044,.51)
  motion.push(t=>{const a=.18*(1-Math.cos(t*2));flap.rotation.z=a})
 }
 if(id===4){
  shell(root,[[-1.59,0,.38,.38],[-1.35,0,.5,.5],[-.56,.017,.493,.494],[.42,.022,.378,.373],[1.87,.134,.119,.118],[2.12,.155,.018,.018]],(i,v)=>i===1?0x948482:v<0?R:Y)
  rod(root,D,[-1.593,0,0],[-1.56,0,0],.385)
  orb(root,D,[-.04,.439,0],.45,.107,.296)
  orb(root,G,[-.37,.478,0],.159,.254,.263)
  for(const s of sides)for(const y of [-.29,.962])for(const w of [.89,1.54,2.025]){
   const h=y+.111
   for(let m=0;m<8;m++){
    const pt=t=>[-.456+.484*Math.sin(t),h-.109+.109*Math.cos(t),s*w]
    rod(root,0xffd24b,pt(-1.4+.35*m),pt(-1.4+.35*(m+1)),.013,.013,0)
   }
   
  }
  for(const y of [-.29,.962])wing(root,-.46,y,y>0?2.7:2.41,1.01,0,.97,Y,0xffa51b,.013)
  for(const s of sides){
   for(const x of [-.79,-.172]){
    rod(root,0x88502e,[x,-.29,1.872*s],[x,.97,2.012*s],.05)
    rod(root,D,[x,.235,.284*s],[x,.979,.622*s],.041)
   }
   wheel(-.829,-.917,s*.658,-.92,-.27,s*.233,.265)
   rod(root,R,[.12,-.227,s*.23],[-.83,-.92,s*.658],.055)
  }
  orb(root,R,[1.752,.541,0],.38,.51,.074).rotation.z=-.39;wing(root,1.687,.14,1.147,.65,.14,.72,Y,Y,.004,.73)
  for(let j=0;j<9;j++){
   const a=j*2*pi/9
   rod(root,0x887260,[-1.616,.124*Math.cos(a),.124*Math.sin(a)],[-1.616,.339*Math.cos(a),.339*Math.sin(a)],.047,.062)
  }
  prop(root,-1.721,0,1.009,2,0xf49326)
 }
 if(id===7){
  shell(root,[[-2.35,-.056,.002,.002],[-2.31,-.055,.061,.061],[-2.135,-.039,.141,.144],[-1.882,0,.211,.214],[-1.271,.029,.302,.277],[-.49,.032,.279,.265],[.498,.061,.16,.157],[2.29,.178,.085,.081],[2.47,.177,.02,.018]],W)
  orb(root,D,[-1.269,.212,0],.805,.146,.231).rotation.z=.121
  const cap=orb(root,G,[-1.271,.233,0],.803,.147,.234)
  cap.rotation.z=.121
  wing(root,-.165,.161,3.589,1.086,.27,.54,W,R,.105,.63)
  fin(1.96,.163,.933,.696,W,R)
  for(const s of sides)rod(root,R,[2.266,.203,s*.043],[2.566,1.023,s*.034],.056,.045,0)
  wing(root,2.361,1.068,.92,.424,.07,.698,W,R,.02,.43)
  motion.push(t=>{root.rotation.x=.126*Math.sin(t*1.8);root.rotation.z=.041*Math.sin(t*1.4)})
 }
 function rotor(x,y,z,r,n){
  const rotor=group(root,x,y,z);rotor.name='Rotor';rotor.userData.axis='y'
  for(let i=0;i<n;i++){
   const h=group(rotor,0,0,0);h.rotation.y=2*pi*i/n
   shell(h,[[0,0,.033,.036],[r*.24,0,.03,.095],[r*.87,0,.024,.145],[r*.977,0,.022,.129],[r,0,.001,.076]],i=>i>=3?Y:D,.01,12)
  }
  orb(rotor,D,[0,.034,0],.14,.085,.14)
  motion.push(t=>rotor.rotation.y=.27+7*t)
 }
 if(id===5){
  const rows=[[-1.714,-.162,.014,.014],[-1.619,-.116,.271,.394],[-1.38,-.013,.55,.615],[-.93,.077,.704,.712],[-.52,.083,.752,.752],[.001,.074,.716,.683],[.45,.125,.506,.49],[.67,.218,.268,.261],[1.14,.288,.218,.204],[2.12,.364,.182,.151],[2.375,.39,.093,.074]]
  shell(root,rows,(i,v)=>i<=6&&v>-.53&&v<-.157?W:R)
  for(const s of sides){
   panel(rows,-1.615,-.865,.048,1.619,s);panel(rows,-.783,-.268,.705,1.66,s);panel(rows,-.181,.242,.75,1.59,s)
   for(const x of [-1,.09])rod(root,D,[x,-.336,.32*s],[x+.164,-.918,.609*s],.047)
   rod(root,D,[-1.41,-.918,.61*s],[.722,-.918,.61*s],.061)
   rod(root,D,[-1.41,-.918,.61*s],[-1.615,-.761,.61*s],.062)
  }
  for(const side of sides){
   rod(root,0xffcb69,[-1.60,-.112,side*.393],[-1.39,-.116,side*.62],.018,.018,0)
   rod(root,0x972719,[-.24,-.26,side*.676],[-.24,.434,side*.594],.012,.012,0)
  }
  rod(root,D,[-.39,.742,0],[-.39,1.06,0],.155,.069)
  rotor(-.39,1.088,0,2.273,4)
  fin(1.954,.366,.766,.622,R,R)
  mesh(root,new T.TorusGeometry(.333,.092,8,segments(32)),R,[2.32,.411,.04])
  const tail=group(root,2.32,.411,.141);tail.name='Tail rotor';tail.userData.axis='z'
  box(tail,D,[0,0,0],.605,.081,.05)
  orb(tail,Y,[0,0,.042],.087)
  motion.push(t=>tail.rotation.z=t*9)
 }
 if(id===6){
  orb(root,W,[0,.089,0],.789,.419,.709)
  orb(root,D,[0,-.214,0],.799,.3,.728)
  for(const a of sides)for(const b of sides){
   const x=a*1.164,z=b*1.294
   orb(root,D,[a*.713,0,b*.779],.174);rod(root,S,[a*.344,0,b*.285],[x,0,z],.172,.119)
   rod(root,D,[x,-.23,z],[x,.223,z],.179);rod(root,R,[x,.053,z],[x,.131,z],.196)
   mesh(root,new T.TorusGeometry(.749,.049,6,segments(28)),Y,[x,.157,z]).rotation.x=pi/2
   for(let j=0;j<1;j++){
    const a=Math.atan2(-z,-x)
    rod(root,D,[x,-.025,z],[x+.75*Math.cos(a),.138,z+.75*Math.sin(a)],.028,.02,.004)
   }
   rotor(x,.199,z,.65,2)
  }
  rod(root,D,[-.494,-.245,0],[-.494,-.682,0],.121)
  const cam=group(root,-.535,-.66,0);cam.name='Gimbal';cam.userData.axis='y'
  orb(cam,D,[0,0,0],.353,.348,.365);mesh(cam,new T.TorusGeometry(.183,.037,6,18),S,[-.349,0,0]).rotation.y=pi/2
  rod(cam,S,[-.228,0,0],[-.346,0,0],.219)
  orb(cam,G,[-.352,0,0],.074,.167,.167)
  motion.push(t=>cam.rotation.y=.35*Math.sin(t*1.54))
 }
 if(id===8){
  const rows=Array.from({length:25},(_,i)=>{const a=i*pi/24;return [-2.32*Math.cos(a),.395,1.152*Math.sin(a),1.136*Math.sin(a)]})
  for(let j=0;j<10;j++){
   const b=2*pi*j/10
   const line=new T.CatmullRomCurve3(rows.map(([x,y,h,w])=>V(x,y+h*1.014*Math.cos(b),w*1.014*Math.sin(b))))
   mesh(root,new T.TubeGeometry(line,segments(24),.012,4,false),0xd6ac87,[0,0,0],0)
  }
  shell(root,rows,(i,v)=>i===8||i===18?R:i<3?Y:v<-.53?0xf0cdac:W)
  for(const s of sides){
   for(const x of [-1,1])rod(root,Y,[x,-.362,.748*s],[x*.683,-1.139,.34*s],.028)
   for(const x of [-.58,.58])rod(root,Y,[x,-.74,.248*s],[x*.75,-1.25,.408*s],.021)
   for(const x of [-.426,0,.426])box(root,G,[x,-1.036,s*.371],.341,.251,.04)
   for(const i of [7.5,17.5]){
    const a=pi*i/24
    for(const b of [-.67,.01,.68])orb(root,Y,[-2.32*Math.cos(a),.395+1.15*Math.sin(a)*Math.sin(b),s*1.14*Math.sin(a)*Math.cos(b)],.064)
   }
  }
  for(const s of sides){
   for(const x of [-.556,0,.556]){orb(root,G,[x,-1.396,.511*s],.091,.091,.022);mesh(root,new T.TorusGeometry(.098,.019,6,16),Y,[x,-1.396,.519*s],0)}
   for(const y of [-1.311,-1.517])rod(root,0x642e1c,[-.982,y,.51*s],[.982,y,.51*s],.016,.016,0)
  }
  box(root,0xad5720,[0,-1.371,0],2.062,.518,1.021,.165)
  box(root,Y,[0,-1.231,0],2.148,.126,1.065)
  box(root,Y,[0,-1.026,0],1.432,.519,.698)
  fin(1.495,.658,.987,1.018,R,R)
  const lower=group(root,0,.53,0);lower.rotation.x=pi
  const flap=root.children.at(-2);
  const aft=flap.clone();aft.position.y=.268;lower.add(aft)
  wing(root,1.891,.39,1.448,.93,.143,.62,Y,Y,0,.895)
  motion.push(t=>{root.position.y=.079*Math.sin(t*1.45);root.rotation.z=.035*Math.sin(t)})
 }
 if(id===9){
  const hull=shell(root,[[-1.42,0,.491,.491],[-1.222,0,.682,.682],[-.993,0,.691,.691],[-.524,0,.776,.776],[-.058,0,.831,.831],[.318,0,.84,.84],[.671,0,.807,.807],[1.028,0,.713,.713],[1.285,0,.606,.606],[1.729,0,.349,.349],[2.094,0,.063,.063],[2.154,0,.006,.006]],i=>i===1?D:i>=9?R:W)
  hull.rotation.z=pi/2
  for(let i=0;i<3;i++){
   const pivot=group(root,0,0,0);pivot.rotation.y=i*2*pi/3-pi/2
   shell(pivot,[[.53,-.644,.522,.117],[.824,-.842,.721,.13],[1.099,-1.159,.591,.11],[1.272,-1.611,.319,.07],[1.49,-1.904,.013,.01]],R)
  }
  rod(root,D,[0,-1.609,0],[0,-1.416,0],.528,.405)
  rod(root,Y,[0,-1.769,0],[0,-1.612,0],.445,.383)
  mesh(root,new T.TorusGeometry(.354,.099,8,segments(32)),Y,[0,.413,.812])
  orb(root,G,[0,.413,.817],.328,.327,.122)
  orb(root,0xaeeeff,[-.087,.528,.925],.068,.043,.012,0)
  for(let i=0;i<8;i++){
   const a=i*pi/4
   orb(root,0xa96117,[.354*Math.cos(a),.413+.354*Math.sin(a),.912],.017,.017,.013,0)
  }
  mesh(root,new T.TorusGeometry(.608,.021,6,32),D,[0,1.284,0],0).rotation.x=pi/2
  for(let j=0;j<12;j++)orb(root,S,[.62*Math.cos(j*pi/6),1.25,.62*Math.sin(j*pi/6)],.027,.027,.027,0)
  for(const y of [-1.57,-1.75])mesh(root,new T.TorusGeometry(.45,.057,6,22),Y,[0,y,0]).rotation.x=pi/2
  const flame=orb(root,0xff8422,[0,-1.778,0],.263,.367,.273,0)
  flame.name="Exhaust";motion.push(t=>{flame.scale.y=1+.168*Math.sin(t*15);root.position.y=.037*Math.sin(t*3)})
 }
 // Authoring convention: -X nose, +Y up, +Z starboard. Dimensions in metres.
 const [axis,length]=[['z',10.8],['x',35],['x',15],['z',8.4],['x',10.5],['z',.52],['z',15],['x',46],['y',12]][id-1]
 root.name='Aircraft '+id
 const parts=[]
 // Fix scale across all levels and rotor phases.
 const scale=length/[5.54,5.4,5.314,5.4,5.124,4.18,7.178,4.64,3.91][id-1]
 root.scale.set(scale,scale*([1,1.258,1.21,1.06,1.04,1.09][id]||1),scale)
 root.updateMatrixWorld(true)
 const bounds=new T.Box3().setFromObject(root,true)
 root.userData.dimensions=bounds.getSize(V()).toArray()
 root.userData.target={axis,length}
 const hull=(x,y,z,l,h,w)=>({center:[x*scale,y*scale,z*scale],size:[l*scale,h*scale,w*scale]})
 root.userData.colliders=[
 [hull(0,.01,0,3.59,1.23,.84),hull(0,.7,0,.81,.19,5.42)],
 [hull(0,0,0,5.26,1.1,1),hull(.53,0,0,1,.26,6)],
 [hull(-.1,.13,0,5.16,.83,1.2),hull(.68,.1,0,1.57,.18,4.57)],
 [hull(.1,0,0,3.75,1,1),hull(-.46,.96,0,1,.2,5.4),hull(-.46,-.29,0,1,.2,4.82)],
 [hull(-.51,0,0,2.41,1.67,1.45),hull(1.5,.4,0,2.27,.55,.31),hull(-.39,1.09,0,4.55,.14,4.55)],
 [hull(0,-.17,0,1.69,1.26,1.49),hull(0,.15,0,3.82,.23,4.18)],
 [hull(0,.1,0,4.75,.6,.53),hull(0,.18,0,.68,.12,7.18)],
 [hull(0,.4,0,4.47,2.29,2.24),hull(0,-1.32,0,1.88,.59,.88)],
 [hull(0,.21,0,1.59,3.6,1.59),hull(0,-1.36,0,2.29,1.03,2.29)]
 ][id-1]
 root.traverse(m=>{if(m.userData.axis)parts.push(m)})
 return {root,parts,update:(t,travel=0,open=0)=>{
  motion.forEach(f=>f(t))
  for(const m of parts){
   if(m.name==='Wheel')m.rotation.z=travel/(scale*m.userData.radius)
   if(m.userData.openAngle)m.rotation.y=m.userData.openAngle*open
  }
 }}
}
