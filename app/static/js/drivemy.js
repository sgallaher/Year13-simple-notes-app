const T=THREE,$=i=>document.getElementById(i),cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const M=(c,o)=>new T.MeshStandardMaterial(Object.assign({color:c,roughness:.55,metalness:.15},o));
const PAINT=M(0xb3262e,{metalness:.5,roughness:.35}),DARK=M(0x23262b),CHR=M(0xc9d1d9,{metalness:.9,roughness:.25}),SEAT=M(0x6e645a,{roughness:.9}),RED=M(0xd62828);
const GL=()=>M(0x9ad0ff,{transparent:true,opacity:.28,roughness:.1,depthWrite:false,side:T.DoubleSide});
const add=(p,o,x,y,z,rx,rz)=>{o.position.set(x||0,y||0,z||0);o.rotation.set(rx||0,0,rz||0);o.castShadow=true;p.add(o);return o};
const bx=(p,w,h,d,m,x,y,z,rx,rz)=>add(p,new T.Mesh(new T.BoxGeometry(w,h,d),m),x,y,z,rx,rz);
const cy=(p,r,h,m,x,y,z,rx,rz)=>add(p,new T.Mesh(new T.CylinderGeometry(r,r,h,20),m),x,y,z,rx,rz);
const say=m=>{$('msg').textContent=m;clearTimeout(say.t);say.t=setTimeout(()=>$('msg').textContent='',2500)};

const SF={road:[1,0],grass:[.5,.4],sand:[.08,1.6],snow:[.04,.25],water:[.03,1.1]},SCUFF=new T.Color(0x3a2e28),PC=new T.Color(0xb3262e),rnd=(a,b)=>a+Math.random()*(b-a);
const RM=c=>M(c,{roughness:1,side:T.DoubleSide});
const MAT={road:RM(0x3a3d42),line:RM(0xf2f2f2),sand:RM(0xdcc58a),snow:RM(0xf4f8ff),trunk:M(0x6b4a2b),leaf:M(0x2e7d32,{roughness:.9}),rock:M(0x80858c,{roughness:1}),tyre:M(0x16171a),cone:M(0xff7a00)};
const GEO={trunk:new T.CylinderGeometry(.3,.4,3,8),leaf:new T.ConeGeometry(1.8,5,8),rock:new T.DodecahedronGeometry(1,0),tyre:new T.CylinderGeometry(.55,.55,.4,12),cone:new T.ConeGeometry(.22,.7,8)};
const KD={tree:{r:.4,h:1.2},rock:{r:.9,h:1.6},tyre:{r:.55,h:.4},cone:{r:.22,h:.1,soft:1}};
const ribbon=(P,a,b,y,m,i0,c)=>{const pos=[],idx=[],L=P.length;
 for(let k=0;k<=c;k++){const p=P[(i0+k)%L];pos.push(p.x+p.nx*a,y,p.z+p.nz*a,p.x+p.nx*b,y,p.z+p.nz*b);if(k<c){const j=2*k;idx.push(j,j+1,j+2,j+1,j+3,j+2)}}
 const ge=new T.BufferGeometry();ge.setAttribute('position',new T.Float32BufferAttribute(pos,3));ge.setIndex(idx);ge.computeVertexNormals();
 const o=new T.Mesh(ge,m);o.receiveShadow=true;return o};

/* Random closed track with sand/snow pits beside the road, plus trees, rocks, tyre walls and cones */
class World{
 constructor(sc,car){this.sc=sc;this.build(car)}
 near(x,z){const P=this.P;let b=1e9,j=0;for(let i=0;i<P.length;i++){const d=(x-P[i].x)**2+(z-P[i].z)**2;if(d<b){b=d;j=i}}return[j,Math.sqrt(b)]}
 surf(x,z){if(this.tm)return this.tsurf(x,z);const P=this.P,i=this.near(x,z)[0],p=P[i],ld=(x-p.x)*p.nx+(z-p.z)*p.nz,a=Math.abs(ld);
  if(a<=6)return'road';
  for(const q of this.pits)if((i-q.i0+P.length)%P.length<=q.n&&Math.sign(ld)===q.sd&&a<=6+q.w)return q.type;
  return'grass'}
 coast(z){const b=-40+30*Math.sin(z*.011+.5)+15*Math.sin(z*.027),w=Math.max(0,Math.min(1,1-(Math.abs(z-120)-90)/100));return b+(-30-b)*w}
 tsurf(x,z){
  if(x>-30&&x<64&&z>45&&z<195)return'road';
  if(x<this.coast(z))return'water';
  if((x>=62&&x<=410&&z>=-208&&z<=140)||(x>410&&x<780&&Math.abs(z+10)<6))return'road';
  return'grass'}
 /* second world: a city grid, a container port on a large lake, and mountains all around */
 town(car){
  if(this.tg){this.sc.remove(this.tg);this.tg.traverse(q=>q.geometry&&q.geometry.dispose())}
  const tg=this.tg=new T.Group();this.sc.add(tg);this.g.visible=false;this.tm=true;
  const ob=this.ob=[],mt=this.mt=[],MT=(c,o)=>M(c,Object.assign({roughness:.9},o)),
   B=(w,h,d,m,x,y,z,hit)=>{const e=bx(tg,w,h,d,m,x,y,z);if(hit)ob.push({x,z,hw:w/2,hd:d/2,r:.01,hard:1.4,h:y+h/2});return e},
   sea=(off,c,y,o)=>{const s=new T.Shape();s.moveTo(-3000,-1500);for(let z=-1500;z<=1500;z+=25)s.lineTo(this.coast(z)+off,z);s.lineTo(-3000,1500);const e=new T.Mesh(new T.ShapeGeometry(s),MT(c,o));e.rotation.x=Math.PI/2;e.position.y=y;tg.add(e)};
  sea(14,0xe0cf9a,.03,{side:T.DoubleSide});sea(0,0x2a7fb8,.05,{roughness:.15,metalness:.2,side:T.DoubleSide});
  const asph=MT(0x3a3d42);B(348,.1,348,asph,236,.02,-34);B(370,.1,12,asph,595,.02,-10);B(94,.1,150,MT(0x9a9a96),17,.06,120);
  /* city: 7x7 blocks of windowed towers */
  const cv=document.createElement('canvas');cv.width=cv.height=64;const w2=cv.getContext('2d');w2.fillStyle='#d8d8d8';w2.fillRect(0,0,64,64);w2.fillStyle='#5b7a99';for(let i=0;i<2;i++)for(let j=0;j<2;j++)w2.fillRect(6+i*30,8+j*30,18,18);
  const WT=new T.CanvasTexture(cv),cols=[0xc9c4b8,0xaab6c4,0xb5a79a,0x9fb0a6,0xd6cfc2];WT.wrapS=WT.wrapT=T.RepeatWrapping;
  for(let i=0;i<7;i++)for(let j=0;j<7;j++){const x0=68+i*48+24,z0=-202+j*48+24,dc=Math.hypot(i-3,j-3),n=1+Math.floor(Math.random()*3);B(36,.15,36,MT(0x8a9a84),x0,.07,z0);
   for(let k=0;k<n;k++){const w=n===1?rnd(20,30):rnd(12,16),d=n===1?rnd(20,30):rnd(12,16),h=rnd(8,18)+Math.max(0,4-dc)*rnd(4,10),x=x0+(n===1?0:(k%2?9:-9)),z=z0+(n===1?0:(k>1?9:-9)),t=WT.clone();
    t.needsUpdate=true;t.repeat.set((w+d)/16,h/8);const e=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:cols[(i*7+j+k)%5],map:t,roughness:.8}));e.position.set(x,h/2,z);e.castShadow=true;tg.add(e);ob.push({x,z,hw:w/2,hd:d/2,r:.01,hard:1.5,h})}}
  /* port: container yard, two gantry cranes, two ships and some boats */
  const cm=[0xc0392b,0x2980b9,0x27ae60,0xf39c12,0x8e44ad,0xecf0f1].map(c=>MT(c,{roughness:.6}));
  for(const x of[8,14,30,36])for(let z=116;z<=186;z+=13){const n=1+Math.floor(Math.random()*3);for(let k=0;k<n;k++)bx(tg,2.4,2.6,12,cm[(x+z+k)%6],x,1.3+k*2.6,z);ob.push({x,z,hw:1.2,hd:6,r:.01,hard:1.2,h:2.6*n})}
  for(const zc of[125,170]){const cr=MT(0xd62828);[-6,6].forEach(s=>B(2,30,2,cr,-24,15,zc+s,1));B(2,2,16,cr,-24,30,zc);B(52,1.6,2,cr,-48,33,zc);B(4,3,4,MT(0x333333),-24,28,zc)}
  const ship=(x,z,len,col)=>{B(len,8,16,MT(0x25313f),x,4,z,1);B(len*.8,.4,14,MT(0x7a5230),x,8.2,z);B(12,10,12,MT(0xf2f2f2),x+len/2-9,13,z);cy(tg,2,6,MT(col),x+len/2-9,21,z);for(let k=0;k<6;k++)bx(tg,2.4,2.6,12,cm[k],x-len/2+10+k*3,9.7,z)};
  ship(-70,86,70,0xd62828);ship(-65,165,56,0x2980b9);
  for(let k=0,n=0;n<10&&k<200;k++){const x=rnd(-700,-100),z=rnd(-350,550);if(x>this.coast(z)-30||Math.hypot(x+70,z-86)<50||Math.hypot(x+65,z-165)<50)continue;B(6,1,2.4,MT(0xffffff),x,.5,z,1);B(2,1.2,1.8,MT(0xd62828),x-.5,1.5,z);n++}
  /* mountains (cones with snow caps) all round, then trees on the grass */
  const mk=(x,z,R,H)=>{mt.push({x,z,R,H});const a=new T.Mesh(new T.ConeGeometry(R,H,8),MT(0x77705f,{flatShading:true,roughness:1})),s=new T.Mesh(new T.ConeGeometry(R*.35,H*.35,8),MT(0xf4f8ff,{flatShading:true,roughness:.8}));
   a.position.set(x,H/2,z);s.position.set(x,H*.825,z);a.rotation.y=s.rotation.y=rnd(0,6);tg.add(a,s)};
  for(let i=0;i<8;i++)mk(-450+i*150+rnd(-40,40),rnd(-560,-420),rnd(90,150),rnd(70,150));
  for(let i=0;i<4;i++)mk(rnd(860,980),rnd(-260,200),rnd(100,150),rnd(90,170));
  for(let i=0;i<3;i++)mk(rnd(-760,-680),rnd(0,300),rnd(90,130),rnd(60,120));
  for(let i=0;i<3;i++)mk(rnd(-100,500),rnd(520,620),rnd(90,130),rnd(60,110));
  for(let t=0,n=0;n<140&&t<900;t++){const x=rnd(-640,900),z=rnd(-520,520);
   if(this.tsurf(x,z)!=='grass'||(x>400&&Math.abs(z+10)<12)||mt.some(m=>Math.hypot(x-m.x,z-m.z)<m.R+5))continue;
   const s=rnd(.8,1.5),g=new T.Group(),a=new T.Mesh(GEO.trunk,MAT.trunk),b=new T.Mesh(GEO.leaf,MAT.leaf);g.position.set(x,0,z);a.position.y=1.5*s;a.scale.setScalar(s);b.position.y=5.5*s;b.scale.setScalar(s);a.castShadow=b.castShadow=true;g.add(a,b);tg.add(g);ob.push({x,z,r:.4*s,hard:1.2,h:9*s});n++}
  sc.fog.near=300;sc.fog.far=2500;cam.far=5000;cam.updateProjectionMatrix();this.reset(car)}
 reset(c){if(this.tm){c.g.position.set(30,0,86);c.g.rotation.set(0,-Math.PI/2,0);c.v=[0,0,0];c.s=0;c.gear=1;c.as=0;c.pit=c.rol=0;o.cy=-Math.PI/2;return}const p=this.P[5],yw=Math.atan2(-p.tx,-p.tz);c.g.position.set(p.x,0,p.z);c.g.rotation.y=yw;c.v=[0,0,0];c.s=0;c.gear=1;c.as=0;c.pit=c.rol=0;c.g.rotation.x=c.g.rotation.z=0;o.cy=yw}
 build(car){if(this.tg){this.sc.remove(this.tg);this.tg=null}this.tm=false;this.mt=[];sc.fog.near=40;sc.fog.far=200;cam.far=500;cam.updateProjectionMatrix();
  if(this.g){this.sc.remove(this.g);this.g.traverse(q=>q.geometry&&q.geometry.dispose())}
  const g=this.g=new T.Group();this.sc.add(g);
  const pts=[];for(let i=0;i<11;i++){const a=(i+Math.random()*.5)/11*6.2832,r=rnd(63,117);pts.push(new T.Vector3(Math.cos(a)*r,0,Math.sin(a)*r))}
  const cv=new T.CatmullRomCurve3(pts,true,'centripetal').getSpacedPoints(420);cv.pop();
  const P=this.P=cv.map((p,i)=>{const q=cv[(i+1)%cv.length],tx=q.x-p.x,tz=q.z-p.z,l=Math.hypot(tx,tz);return{x:p.x,z:p.z,tx:tx/l,tz:tz/l,nx:tz/l,nz:-tx/l}});
  const n=P.length,rb=(a,b,y,m,i0,c)=>g.add(ribbon(P,a,b,y,m,i0||0,c||n));
  rb(-6,6,.02,MAT.road);rb(-6,-5.6,.035,MAT.line);rb(5.6,6,.035,MAT.line);
  const sl=bx(g,12,.03,.9,MAT.line,P[0].x,.04,P[0].z);sl.rotation.y=Math.atan2(-P[0].nz,P[0].nx);
  this.pits=[];
  for(let i=0;i<7;i++){const q={i0:Math.floor(rnd(30,n-80)),n:Math.floor(rnd(25,55)),sd:Math.random()<.5?-1:1,w:rnd(8,13),type:Math.random()<.5?'sand':'snow'};this.pits.push(q);
   rb(q.sd>0?6:-6-q.w,q.sd>0?6+q.w:-6,.03,MAT[q.type],q.i0,q.n)}
  const ob=this.ob=[],far=i=>Math.min(i,n-i)>25;
  const put=(x,z,kind,s=1)=>{const m=new T.Group(),d=KD[kind],part=(ge,ma,y,sc)=>{const e=new T.Mesh(ge,ma);e.position.y=y;e.scale.set(sc,sc,sc);e.castShadow=true;m.add(e)};
   m.position.set(x,0,z);g.add(m);
   if(kind==='tree'){part(GEO.trunk,MAT.trunk,1.5*s,s);part(GEO.leaf,MAT.leaf,5.5*s,s)}
   else if(kind==='rock')part(GEO.rock,MAT.rock,.5*s,s);
   else if(kind==='tyre')[.2,.6,1].forEach(y=>part(GEO.tyre,MAT.tyre,y,1));
   else part(GEO.cone,MAT.cone,.35,1);
   ob.push({x,z,m,r:d.r*s,hard:d.h,soft:d.soft})};
  for(let t=0,c=0;c<170&&t<1500;t++){const p=P[Math.floor(rnd(0,n))],off=(Math.random()<.5?-1:1)*rnd(9,45),x=p.x+p.nx*off,z=p.z+p.nz*off;
   if(this.near(x,z)[1]<9||this.surf(x,z)!=='grass')continue;put(x,z,Math.random()<.75?'tree':'rock',rnd(.7,1.4));c++}
  for(let c=0;c<22;c++){const i=Math.floor(rnd(0,n)),p=P[i],sd=Math.random()<.5?-1:1;if(far(i))put(p.x+p.nx*sd*6.9,p.z+p.nz*sd*6.9,'tyre')}
  for(let c=0;c<6;c++){const i0=Math.floor(rnd(40,n-80));for(let j=0;j<4;j++){const p=P[i0+j*7],off=j%2?3:-3;put(p.x+p.nx*off,p.z+p.nz*off,'cone')}}
  if(car)this.reset(car)}}

class Part{constructor(p,x,y,z){this.g=new T.Group();this.g.position.set(x||0,y||0,z||0);p.add(this.g)}update(){}}

/* Doors, bonnet and boot share one latch model: open / soft (shut, handle pull opens) / locked (hard shut) */
class Closure extends Part{
 constructor(p,name,x,y,z,axis,sign,max){super(p,x,y,z);Object.assign(this,{name,axis,sign,max,st:'soft',a:0,tug:0,hs:[]});this.g.userData.c=this}
 handle(par,w,h,d,x,y,z){const g=new T.Group();g.position.set(x,y,z);par.add(g);bx(g,w,h,d,CHR);this.hs.push(g)}
 pull(){if(this.st==='soft'){this.st='open';this.tug=1}else if(this.st==='locked'){this.tug=1;say(this.name+' is locked')}}
 shut(){if(this.st==='open')this.st='soft'}
 toggle(){this.st==='open'?this.shut():this.pull()}
 lock(){if(this.st==='soft')this.st='locked';else if(this.st==='open')say('Shut the '+this.name+' first')}
 unlock(){if(this.st==='locked')this.st='soft'}
 update(dt){const t=this.st==='open'?this.max:0,e=t-this.a;this.a+=Math.sign(e)*Math.min(Math.abs(e),dt*1.8);
  this.tug=Math.max(0,this.tug-dt*3);this.g.rotation[this.axis]=this.a*this.sign;this.hs.forEach(h=>h.rotation.z=this.tug*.6);
  if(this.out)this.out.textContent=this.st+(this.win?' | win '+Math.round(this.win.lv*100)+'%':'')}}

class Win{constructor(p,d,f){const sh=new T.Shape();
  [[f?.03:.04,0],[.96,0],[.96,.5],[f?.27:.04,.5]].forEach((q,i)=>i?sh.lineTo(d*q[0],q[1]):sh.moveTo(d*q[0],q[1]));
  const ge=new T.ExtrudeGeometry(sh,{depth:.015,bevelEnabled:false});ge.rotateY(-Math.PI/2);ge.translate(.0075,0,0);
  this.m=add(p,new T.Mesh(ge,GL()),0,.9,0);this.m.castShadow=false;this.lv=this.t=1}
 update(dt){const e=this.t-this.lv;this.lv+=Math.sign(e)*Math.min(Math.abs(e),dt*.6);this.m.position.y=.4+.5*this.lv}}

class Door extends Closure{
 constructor(p,n,s,f){const d=f?1:-1;super(p,n,s*.92,0,f?-1.1:1,'y',f?s:-s,1.15);const g=this.g;
  const a=f?.3:0;bx(g,.08,.5,1,PAINT,0,.65,d*.5);bx(g,.06,.04,1-a,DARK,0,1.42,d*(a+1)/2);if(!f)bx(g,.06,.5,.05,DARK,0,1.15,d*.03);bx(g,.06,.5,.05,DARK,0,1.15,d*.97);
  this.win=new Win(g,d,f);Object.assign(this,{sd:s,fold:0,ft:0});this.handle(g,.03,.04,.18,s*.06,.85,d*.8);this.handle(g,.03,.04,.14,-s*.06,.85,d*.75);
  this.bm=M(0x2fbf4a);cy(g,.025,.05,this.bm,0,.93,d*.3)}
 pull(){if(!this.fold&&!this.ft)super.pull()}
 update(dt){this.win.update(dt);super.update(dt);this.bm.color.setHex(this.st==='locked'?0xff3b30:0x2fbf4a);
  if(this.fold||this.ft){const e=this.ft-this.fold,s=this.sd;this.fold=Math.abs(e)<.002?this.ft:this.fold+e*Math.min(1,dt*2.5);const f=this.fold,k=1+f;
   this.g.rotation.z=-s*f*1.5708;this.g.scale.setScalar(k);this.g.position.set(s*(.92-.4*f*k),.8*f,this.g.position.z)}}}

class Bonnet extends Closure{constructor(p){super(p,'Bonnet',0,.9,-1.1,'x',1,1.15);bx(this.g,1.6,.05,1.1,PAINT,0,0,-.55);this.handle(this.g,.2,.03,.05,0,.04,-1.05)}}
class Boot extends Closure{constructor(p){super(p,'Boot',0,.9,1.25,'x',-1,1.2);this.h=[-1,1].map(s=>{const h=new T.Group();this.g.add(h);bx(h,.8,.05,.95,PAINT,s*.4,0,.475);return h});Object.assign(this,{fold:0,ft:0});this.handle(this.g,.2,.03,.05,0,.04,.9)}
 pull(){if(!this.fold&&!this.ft)super.pull()}
 update(dt){super.update(dt);if(this.fold||this.ft){const e=this.ft-this.fold;this.fold=Math.abs(e)<.002?this.ft:this.fold+e*Math.min(1,dt*2.5);const f=this.fold;
  this.h.forEach((h,i)=>h.rotation.z=(i?1:-1)*f*.95);this.g.scale.setScalar(1+.5*f);this.g.position.set(0,.9+.15*f,1.25+.75*f)}}}

class Body extends Part{constructor(p){super(p);const g=this.g;this.lamps=[];this.top=[];
 bx(g,1.5,.06,4.4,DARK,0,.3,0);
 for(const s of[-1,1]){
  bx(g,.1,.1,2.3,DARK,s*.88,.36,0);
  bx(g,.14,.23,1.1,PAINT,s*.86,.785,-1.65);bx(g,.14,.23,1.2,PAINT,s*.86,.785,1.6);
  this.top.push(bx(g,.1,.5,.1,DARK,s*.9,1.15,-.05),bx(g,.1,.55,.1,DARK,s*.88,1.2,.98));
  bx(g,.07,.04,.63,DARK,s*.88,1.175,-.95,-1.07);
  bx(g,.06,.5,1.2,DARK,s*.74,.6,1.6);
  this.lamps.push(bx(g,.3,.14,.04,M(0xfff3b0,{emissive:0xffe680,emissiveIntensity:.6}),s*.6,.78,-2.2));
  bx(g,.3,.12,.04,M(0xd00000,{emissive:0x800000}),s*.65,.78,2.2)}
 this.fb=bx(g,1.8,.3,.14,PAINT,0,.5,-2.15);this.rb=bx(g,1.8,.22,.14,DARK,0,.42,2.15);
 bx(g,1.8,.55,.06,PAINT,0,.6,2.17);bx(g,1.5,.5,.05,DARK,0,.6,1.02);
 this.top.push(bx(g,1.9,.05,1.75,PAINT,0,1.45,.075));
 bx(g,1.62,.02,.63,GL(),0,1.175,-.95,-1.07).castShadow=false;
 this.top.push(bx(g,1.62,.02,.61,GL(),0,1.185,1.1,1.06))}}

class Engine extends Part{constructor(p){super(p,0,.5,-1.65);const g=this.g;
 bx(g,.7,.3,.5,M(0x6a7078,{metalness:.7,roughness:.4}));bx(g,.7,.08,.46,M(0x3b4046),0,.19,0);
 for(let i=0;i<4;i++)cy(g,.04,.14,CHR,-.26+i*.173,.3,0);
 bx(g,.62,.08,.14,M(0xd9a21b),0,.28,.3);bx(g,.26,.2,.16,M(0x2457a6),-.58,0,-.1);bx(g,1.1,.45,.05,DARK,0,.05,-.46);
 this.sh=cy(g,.05,.55,CHR,0,.05,-.67,Math.PI/2);this.sh.visible=false;this.fl=0;this.fan=new T.Group();this.fan.position.set(0,.05,-.4);g.add(this.fan);
 for(let i=0;i<3;i++)bx(this.fan,.38,.06,.01,CHR,0,0,0,0,i*Math.PI/3)}
 run(dt,t,p){this.fl+=(p-this.fl)*Math.min(1,dt*2.5);const f=this.fl;this.fan.position.z=-.4-.55*f;this.fan.scale.setScalar(1+2.2*f);this.sh.visible=f>.5;this.fan.rotation.z+=dt*(3+t*25+f*(10+t*60))}}

/* audio: all sounds are synthesised, and start after your first click or key press */
let AC;const wake=()=>{AC=AC||new(window.AudioContext||window.webkitAudioContext)();AC.resume()};addEventListener('pointerdown',wake);addEventListener('keydown',wake);
const tone=(f0,f1,d,ty,v,t0)=>{if(!AC)return;const t=AC.currentTime+(t0||0),o=AC.createOscillator(),g=AC.createGain();o.type=ty||'sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+d)};
const noise=(d,v,f,t0)=>{if(!AC)return;const n=Math.ceil(AC.sampleRate*d),b=AC.createBuffer(1,n,AC.sampleRate),a=b.getChannelData(0),t=AC.currentTime+(t0||0);for(let i=0;i<n;i++)a[i]=Math.random()*2-1;const s=AC.createBufferSource(),fl=AC.createBiquadFilter(),g=AC.createGain();s.buffer=b;fl.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(fl);fl.connect(g);g.connect(AC.destination);s.start(t)};
const SN={meow:()=>{tone(900,500,.5,'sawtooth',.05);tone(1300,700,.5,'triangle',.05)},roar:()=>{noise(1.3,.5,600);tone(110,50,1.3,'sawtooth',.2)},yap:()=>{tone(700,350,.1,'square',.07);tone(750,380,.1,'square',.07,.18)},hiss:()=>noise(.9,.2,6000),snap:()=>{noise(.12,.6,3000);noise(.12,.6,3000,.25);noise(.12,.6,3000,.5)},jingle:()=>[0,1,2,3,4].forEach(i=>tone(2200+i*300,1900,.3,'sine',.06,i*.07)),woo:()=>tone(250,520,1.2,'sine',.15),beep:()=>{tone(880,880,.1,'square',.05);tone(1175,1175,.1,'square',.05,.15)},puff:()=>noise(.4,.08,1500),hoho:()=>[0,.35,.7].forEach(t=>tone(150,95,.3,'sawtooth',.1,t)),bell:()=>{const f=[1568,1976,2349,2637][Math.floor(Math.random()*4)];tone(f,f*.99,.9,'sine',.05);tone(f*2.4,f*2.3,.5,'sine',.025)},bellN:m=>{const f=440*2**((m-69)/12);tone(f,f*.995,.9,'sine',.07);tone(f*2.76,f*2.7,.4,'sine',.03)},cheer:()=>[0,.1,.2,.3].forEach((t,i)=>tone(500+i*160,520+i*160,.2,'triangle',.08,t)),drop:()=>tone(900,300,.25,'sine',.06),fire:()=>{noise(1,.35,900);tone(200,80,1,'sawtooth',.06)}};

/* seven boot residents; one is picked at random on each load. m: p = pounce at the viewer then run off, c = coin fountain, f = fire at the viewer */
const sp=(p,r,m,x,y,z,a,b,c)=>{const o=add(p,new T.Mesh(new T.SphereGeometry(r,12,8),m),x,y,z);o.scale.set(a||1,b||1,c||1);return o};
const BLK=M(0x111111),WHT=M(0xffffff),legs=(g,m,h,xs,zs,r)=>xs.forEach(x=>zs.forEach(z=>cy(g,r,h,m,x,h/2,z)));
const CR=[
{n:'Lion',s:'meow',w:'roar',m:'p',b:(g,c)=>{const t=M(0xc99a45),m=M(0x7a4a1c);
 sp(g,.5,t,0,.55,0,.6,.5,1.1);sp(g,.4,m,0,.8,.55,1,1,.8);sp(g,.28,t,0,.8,.78);sp(g,.05,BLK,-.1,.86,1.02);sp(g,.05,BLK,.1,.86,1.02);sp(g,.07,BLK,0,.76,1.04);
 legs(g,t,.45,[-.2,.2],[-.35,.4],.07);c.tl=new T.Group();c.tl.position.set(0,.65,-.55);g.add(c.tl);cy(c.tl,.03,.5,t,0,0,-.25,1.57);sp(c.tl,.08,m,0,0,-.5);
 c.an=(t,a)=>c.tl.rotation.y=Math.sin(t*(a?14:2))*.5}},
{n:'Puppy',s:'yap',w:'yap',m:'p',b:(g,c)=>{const t=M(0xe8d3a8),e=M(0x7b5230);
 sp(g,.4,t,0,.4,0,.7,.7,1);sp(g,.3,t,0,.68,.5);sp(g,.12,e,-.24,.7,.5,.6,1.3,.8);sp(g,.12,e,.24,.7,.5,.6,1.3,.8);sp(g,.05,BLK,0,.64,.78);sp(g,.04,BLK,-.1,.76,.72);sp(g,.04,BLK,.1,.76,.72);
 legs(g,t,.3,[-.15,.15],[-.3,.3],.06);c.tl=new T.Group();c.tl.position.set(0,.5,-.4);g.add(c.tl);cy(c.tl,.04,.3,t,0,.15,0,-.5);
 c.an=(t,a)=>c.tl.rotation.y=Math.sin(t*(a?25:6))*.7}},
{n:'Gold',s:'jingle',w:'jingle',m:'c',b:(g,c)=>{const br=M(0x6b3e1a),go=M(0xffc400,{metalness:1,roughness:.25,emissive:0x442a00});
 bx(g,1,.45,.7,br,0,.22,0);bx(g,1,.06,.7,br,0,.8,-.45,-1.3);sp(g,.5,go,0,.45,0,1,.35,.7);
 for(let i=0;i<7;i++)cy(g,.1,.03,go,rnd(-.4,.4),.62+i*.02,rnd(-.2,.2),rnd(-.4,.4),rnd(-.4,.4));
 sp(g,.07,M(0xe63946,{emissive:0x550000}),.2,.66,.1);sp(g,.07,M(0x2a9df4,{emissive:0x002255}),-.25,.64,-.1)}},
{n:'Croc',s:'hiss',w:'snap',m:'p',k:.32,b:(g,c)=>{const gr=M(0x3d7a3a),dk=M(0x2c5a2a);
 bx(g,.5,.28,1.2,gr,0,.3,0);bx(g,.4,.12,.6,gr,0,.38,.85);bx(g,.22,.22,1,dk,0,.25,-.95);
 c.jw=new T.Group();c.jw.position.set(0,.3,.6);g.add(c.jw);bx(c.jw,.38,.08,.6,dk,0,0,.3);for(const x of[-.15,.15])bx(c.jw,.04,.06,.04,WHT,x,.06,.55);
 sp(g,.07,M(0xffee00),-.14,.48,.6);sp(g,.07,M(0xffee00),.14,.48,.6);legs(g,gr,.2,[-.32,.32],[-.4,.4],.06);
 c.an=(t,a)=>c.jw.rotation.x=a?.35+.35*Math.sin(t*14):.05}},
{n:'Ghost',s:'woo',w:'woo',m:'p',fly:1,b:(g,c)=>{const gh=M(0xffffff,{transparent:true,opacity:.8,emissive:0x8899ff,emissiveIntensity:.5});
 sp(g,.4,gh,0,.75,0,1,1.3,1);cy(g,.4,.35,gh,0,.3,0);sp(g,.07,BLK,-.14,.95,.34,1,1.5);sp(g,.07,BLK,.14,.95,.34,1,1.5);sp(g,.08,BLK,0,.75,.36,1,1.4);
 sp(g,.1,gh,-.42,.7,.1,.6,1.8);sp(g,.1,gh,.42,.7,.1,.6,1.8);c.an=(t,a)=>g.children[0].position.y=.75+Math.sin(t*3)*.05}},
{n:'Robot',s:'beep',w:'beep',m:'p',b:(g,c)=>{const mt=M(0x9aa7b4,{metalness:.8,roughness:.3}),ey=M(0x33ff66,{emissive:0x22ff55});
 bx(g,.5,.5,.35,mt,0,.55,0);bx(g,.38,.3,.3,mt,0,.97,0);sp(g,.06,ey,-.1,1,.16);sp(g,.06,ey,.1,1,.16);cy(g,.015,.25,CHR,0,1.25,0);sp(g,.05,RED,0,1.4,0);legs(g,CHR,.3,[-.13,.13],[0],.07);
 c.ar=[-1,1].map(s=>{const a=new T.Group();a.position.set(s*.33,.7,0);g.add(a);bx(a,.09,.4,.09,CHR,0,-.18,0);return a});
 c.an=(t,a)=>c.ar.forEach((r,i)=>r.rotation.z=(i?1:-1)*(a?Math.sin(t*12)*1.2+1.2:.2))}},
{n:'Dragon',s:'puff',w:'fire',m:'f',b:(g,c)=>{const pu=M(0x7b3fb0),og=M(0xff8a30);
 sp(g,.36,pu,0,.4,0,.9,1,1.3);sp(g,.22,pu,0,.7,.5);sp(g,.12,pu,0,.64,.72,.9,.8,1.3);sp(g,.04,M(0xffee00),-.1,.78,.66);sp(g,.04,M(0xffee00),.1,.78,.66);sp(g,.05,og,-.1,.95,.45,.6,1.5);sp(g,.05,og,.1,.95,.45,.6,1.5);
 cy(g,.05,.6,pu,0,.25,-.55,1.2);legs(g,pu,.2,[-.2,.2],[-.2,.25],.07);
 c.w=[-1,1].map(s=>{const a=new T.Group();a.position.set(s*.25,.65,-.1);g.add(a);bx(a,.55,.02,.4,og,s*.28,0,0);return a});
 c.an=(t,a)=>c.w.forEach((r,i)=>r.rotation.z=(i?1:-1)*Math.sin(t*(a?14:4))*.5)}}];

const V1=new T.Vector3(),V2=new T.Vector3();
/* states: 0 asleep in boot, 1 pounce, 2 in your face, 3 run off, 4 gone (returns once the boot is shut), 5 emitting */
class Critter{
 constructor(car,d){this.car=car;this.d=d;this.g=new T.Group();this.p0=new T.Vector3();this.dir=new T.Vector3();this.t=0;d.b(this.g,this);this.home()}
 home(){const g=this.g;this.car.g.add(g);g.position.set(0,.33,1.65);g.rotation.set(0,0,0);g.scale.setScalar(this.d.k||.4);g.visible=true;this.st=0;this.nx=rnd(3,6)}
 update(dt){const d=this.d,g=this.g,car=this.car,S=d.k||.4,t=this.t+=dt,open=car.boot.a>.7;let act=0;if(this.st===0){g.visible=!car.santa;if(car.santa)return}
  if(this.st===0){
   g.scale.setScalar(S*(1+Math.sin(t*3)*.03));
   if((this.nx-=dt)<0){SN[d.s]();this.nx=rnd(4,9)}
   if(open){SN[d.w]();this.e=this.j=0;if(d.m==='p'){this.st=1;this.u=0;g.getWorldPosition(this.p0);sc.attach(g)}else this.st=5}
  }else if(this.st<3){
   cam.getWorldDirection(V1);V2.copy(cam.position).addScaledVector(V1,1.3);V2.y-=.3;act=1;
   if(this.st===1){const u=this.u=Math.min(1,this.u+dt),e=u*u*(3-2*u);g.position.lerpVectors(this.p0,V2,e);g.position.y+=Math.sin(u*Math.PI)*.8;g.scale.setScalar(S+.5*e);if(u>=1){this.st=2;this.h=1;SN[d.w]()}}
   else{g.position.copy(V2);g.position.x+=Math.sin(t*40)*.03;if((this.h-=dt)<0){this.st=3;this.r=0;this.dir.set(V1.z,0,-V1.x).multiplyScalar(Math.random()<.5?-1:1).normalize()}}
   g.lookAt(cam.position)
  }else if(this.st===3){act=1;this.r+=dt;g.position.addScaledVector(this.dir,(d.fly?2.5:7)*dt);
   g.position.y+=d.fly?1.5*dt:(Math.abs(Math.sin(t*15))*.15-g.position.y)*Math.min(1,dt*4);
   g.rotation.set(0,Math.atan2(this.dir.x,this.dir.z),0);g.scale.setScalar(g.scale.x+(S+.15-g.scale.x)*Math.min(1,dt*3));
   if(this.r>5){g.visible=false;this.st=4;this.z=0}
  }else if(this.st===4){if(car.boot.st!=='open'){if((this.z+=dt)>2)this.home()}else this.z=0}
  else if(!open){this.st=0;g.rotation.set(0,0,0)}
  else{act=1;g.getWorldPosition(V1);this.e-=dt;this.j-=dt;
   if(d.m==='c'){if(this.e<0){this.e=.05;emit('c',V2.set(V1.x,V1.y+.3,V1.z),new T.Vector3(rnd(-1.5,1.5),rnd(3,6),rnd(-1.5,2.5)),3.5)}if(this.j<0){this.j=.6;SN.jingle()}}
   else{g.lookAt(cam.position);if(this.e<0){this.e=.03;emit('f',V2.set(V1.x,V1.y+.3,V1.z),V1.clone().negate().add(cam.position).normalize().multiplyScalar(5).add(new T.Vector3(rnd(-.5,.5),rnd(0,.8),rnd(-.5,.5))),.9)}if(this.j<0){this.j=1.4;SN.fire()}}}
  if(this.an)this.an(t,act)}}

/* radio: an original 80s-style synth loop, repeated for as long as it is on */
const fq=m=>440*2**((m-69)/12),CH=[[50,3],[46,4],[53,4],[48,4]],PT=[[3,2,1,2,3,2,1,2],[2,1,0,1,2,3,2,1]],LY=['Keep on rolling, boot full of fun','Round and round we go','Press the pedal, feel the beat','Radio on, here we go again'];
const LY2=['Wings unfold, the ground falls away','Full throttle, chasing the sun','Roll it left, roll it right','Nothing up here slows us down','Pull the nose and climb the sky','Clouds are rushing past the glass','Engines scream, we own the air','Hold on tight, we are flying'],
 LY3=['Sleigh bells jingle through the night','Twelve reindeer lead the way','A glowing nose lights up the sky','Presents tumbling from above','Ho ho ho, the magic is here','Frosty roofs and chimney smoke','Sparkles drifting in our wake','Merry Christmas, everyone'];
/* three original tracks: driving synth-pop, flying rock, and a sleigh-bell Christmas tune */
const ST=[{e:.26,ch:CH,pt:PT,bw:'sawtooth',lw:'square',ly:LY},
 {e:.2,ch:[[45,3],[41,4],[43,4],[40,3]],pt:[[3,3,2,3,1,2,3,1],[2,3,2,1,3,2,1,0]],bw:'sawtooth',lw:'sawtooth',ly:LY2,r:1},
 {e:.24,ch:[[48,4],[45,3],[41,4],[43,4]],pt:[[3,2,3,1,3,2,1,2],[1,2,3,2,3,2,1,0]],bw:'triangle',lw:'sine',ly:LY3,x:1}];
class Radio extends Part{
 constructor(p){super(p,0,.86,-.79);const g=this.g;g.userData.c=this;this.on=false;this.line='';
  bx(g,.42,.13,.05,DARK);this.cv=document.createElement('canvas');this.cv.width=256;this.cv.height=64;this.cx=this.cv.getContext('2d');this.tx=new T.CanvasTexture(this.cv);this.dm=new T.MeshBasicMaterial({map:this.tx});bx(g,.2,.05,.01,this.dm,-.08,.01,.03);this.show('');cy(g,.028,.03,CHR,.13,0,.03,Math.PI/2);bx(g,.06,.012,.01,RED,.13,.03,.03)}
 show(s){const c=this.cx;c.fillStyle=this.on?'#0b3a22':'#071a10';c.fillRect(0,0,256,64);c.fillStyle='#5dff9c';c.font='bold 20px monospace';c.textAlign='center';const w=(s||'').split(' '),h=Math.ceil(w.length/2);c.fillText(w.slice(0,h).join(' '),128,26);c.fillText(w.slice(h).join(' '),128,52);this.tx.needsUpdate=true}
 toggle(){wake();this.on=!this.on;this.show(this.on?'Radio on':'');clearTimeout(this.tm);if(this.on)this.bar(0);say('Radio '+(this.on?'on':'off'))}
 bar(i){const S=ST[car.santa?2:car.air?1:0],c=S.ch[i%4],pt=S.pt[(i>>2)%2],e=S.e;
  for(let s=0;s<8;s++){const t=s*e,b=fq(c[0]-12+(s%2?12:0)),l=fq(c[0]+12+[0,c[1],7,12][pt[s]]);
   tone(b,b,.22,S.bw,.09,t);tone(l,l,.22,S.lw,.04,t);
   if(S.x){noise(.06,.05,8000,t);if(s%2<1)tone(b*2,b*2,.15,'triangle',.05,t)}else{noise(.03,.03,9000,t);if(s%2<1)tone(150,40,.18,'sine',.3,t);if(s%4===2)noise(.12,.12,2500,t);if(S.r&&(s===0||s===3||s===6))[0,7,12].forEach(n=>{const f=fq(c[0]+n);tone(f,f,.3,'sawtooth',.04,t)})}}
  this.line=S.ly[i%S.ly.length];this.show(this.line);this.tm=setTimeout(()=>this.on&&this.bar(i+1),e*8000)}}

/* fighter-style HUD drawn on a canvas and fixed to the windscreen glass (best seen in cockpit view, key K) */
class HUD{
 constructor(p){this.c=document.createElement('canvas');this.c.width=512;this.c.height=256;this.x=this.c.getContext('2d');this.t=new T.CanvasTexture(this.c);
  const m=new T.Mesh(new T.PlaneGeometry(.8,.4),new T.MeshBasicMaterial({map:this.t,transparent:true,depthWrite:false,side:T.DoubleSide}));m.rotation.x=.5;m.position.set(.4,1.16,-.92);p.add(m)}
 draw(car){const c=this.x,air=car.air,sp=Math.round(Math.hypot(car.v[0],car.v[1])*3.6),al=Math.round(car.g.position.y),hd=Math.round(((-car.g.rotation.y*57.3)%360+360)%360);
  c.clearRect(0,0,512,256);c.strokeStyle=c.fillStyle='#5dff9c';c.lineWidth=2;c.font='bold 20px monospace';c.textAlign='center';
  if(air){c.save();c.translate(256,128);c.rotate(car.rol);c.translate(0,car.pit*57.3*3);c.beginPath();c.moveTo(-190,0);c.lineTo(-30,0);c.moveTo(30,0);c.lineTo(190,0);
   for(const d of[-20,-10,10,20]){const y=-d*3;c.moveTo(-50,y);c.lineTo(-20,y);c.moveTo(20,y);c.lineTo(50,y);c.fillText(String(Math.abs(d)),-72,y+6);c.fillText(String(Math.abs(d)),72,y+6)}c.stroke();c.restore()}
  c.beginPath();c.arc(256,128,7,0,6.3);c.moveTo(236,128);c.lineTo(249,128);c.moveTo(263,128);c.lineTo(276,128);c.moveTo(256,121);c.lineTo(256,112);c.stroke();
  c.strokeRect(14,112,88,32);c.strokeRect(410,112,88,32);c.strokeRect(206,6,100,30);
  c.fillText(String(sp),58,136);c.fillText(air?String(al):'--',454,136);c.fillText(hd+'\u00B0',256,28);
  c.font='bold 14px monospace';c.fillText('KM/H',58,104);c.fillText('ALT M',454,104);c.fillText('HDG',256,52);
  c.textAlign='left';c.fillText('THR '+Math.round(car.thr*100)+'%',14,232);c.fillText('HP '+Math.round(car.hp)+'%',14,250);
  c.textAlign='right';c.fillText((air?'AIR':'GND')+(car.ski?' SKI':'')+(car.santa?' XMAS':'')+' G'+'RPD'[car.gear],498,250);
  c.textAlign='center';c.font='bold 26px monospace';
  if(air&&car.as<12)c.fillText('STALL',256,200);else if(air&&al<10&&car.pit<-.15)c.fillText('PULL UP',256,200);
  if(quest.on){c.font='bold 16px monospace';c.fillText('KIDS '+quest.n+'/'+quest.kids.length+'  '+quest.near(),256,232)}this.t.needsUpdate=true}}

/* Santa mode: convertible with presents, Santa at the wheel, and a team of 12 reindeer (six pairs, red-nosed leader) */
const RN=M(0xff1a1a,{emissive:0xff0000,emissiveIntensity:2}),ANT=M(0xd9c7a0);
class Reindeer extends Part{
 constructor(p,x,z,lead){super(p,x,0,z);const g=this.g,br=M(0x8b5a2b);
  sp(g,.3,br,0,.82,0,.75,.75,1.4);cy(g,.07,.42,br,0,1.05,-.42,-.9);sp(g,.14,br,0,1.25,-.62,.9,.9,1.3);sp(g,.06,lead?RN:BLK,0,1.2,-.8);
  sp(g,.025,BLK,-.09,1.3,-.7);sp(g,.025,BLK,.09,1.3,-.7);sp(g,.07,WHT,0,.95,.55,1,1,1.4);
  for(const s of[-1,1]){cy(g,.015,.36,ANT,s*.09,1.5,-.6,.2,s*.35);cy(g,.012,.2,ANT,s*.18,1.58,-.66,.5,s*.9)}
  this.lg=[[-.13,-.38],[.13,-.38],[-.13,.38],[.13,.38]].map(q=>{const l=new T.Group();l.position.set(q[0],.55,q[1]);g.add(l);cy(l,.035,.55,br,0,-.27,0);return l})}}
class Team extends Part{
 constructor(p){super(p);this.g.visible=false;this.r=[];this.ph=0;
  for(let i=0;i<6;i++)for(const s of[-1,1])this.r.push(new Reindeer(this.g,s*.55,-3.6-i*1.7,i===5&&s<0));
  bx(this.g,.05,.05,10,M(0x5a3a1a),0,.62,-7.15);for(let i=0;i<6;i++)bx(this.g,1.2,.04,.04,M(0xc9a227),0,.66,-3.6-i*1.7);
  this.lt=new T.PointLight(0xff2222,0,7);this.r[10].g.add(this.lt);this.lt.position.set(0,1.2,-1)}
 update(dt,car){const on=car.santa;this.g.visible=on;this.lt.intensity=on?1.5+Math.sin(this.ph*3):0;if(!on)return;
  const sp=Math.hypot(car.v[0],car.v[1]);this.ph+=(sp*.9+.5)*dt;
  this.r.forEach((d,i)=>{const w=this.ph+(i>>1)*.6+(i&1)*.4;d.lg.forEach((l,j)=>l.rotation.x=Math.sin(w+(j%2?0:2.2)+(j>1?1.1:0))*.8*Math.min(1,.15+sp/6));d.g.position.y=Math.abs(Math.sin(w))*.08*Math.min(1,sp/5)})}}
class Presents extends Part{
 constructor(p){super(p);this.g.visible=false;const cs=[0xe63946,0x2a9d8f,0xf4a261,0x457b9d,0x9b5de5,0xffd166].map(c=>M(c)),au=M(0xffd700,{metalness:.6,roughness:.3});
  for(let i=0;i<44;i++){const r=i%2,s=rnd(.18,.3),h=new T.Group(),hi=i>21;h.position.set(rnd(-.6,.6),(r?.49:.33)+(hi?.24:0),r?rnd(.25,.95):rnd(1.15,2.05));h.rotation.y=rnd(0,3);this.g.add(h);
   bx(h,s,s*.8,s*.9,cs[i%6],0,s*.4,0);bx(h,s*1.03,s*.83,s*.12,au,0,s*.4,0);bx(h,s*.12,s*.83,s*.93,au,0,s*.4,0);sp(h,s*.12,au,0,s*.84,0)}}}
class Santa extends Part{
 constructor(p){super(p);const g=this.g,rd=M(0xd62828),wh=M(0xffffff),sk=M(0xf2c6a0);g.visible=false;
  sp(g,.2,rd,.4,.8,-.3,1.1,1.5,1);bx(g,.42,.07,.28,BLK,.4,.74,-.3);bx(g,.1,.075,.29,M(0xffd700),.4,.74,-.3);
  sp(g,.12,sk,.4,1.12,-.3);sp(g,.13,wh,.4,1.04,-.37,1.1,1.1,.8);sp(g,.015,BLK,.36,1.15,-.41);sp(g,.015,BLK,.44,1.15,-.41);
  add(g,new T.Mesh(new T.ConeGeometry(.13,.3,12),rd),.4,1.38,-.3,.3);cy(g,.14,.04,wh,.4,1.25,-.3);sp(g,.05,wh,.4,1.5,-.21);
  for(const s of[-1,1]){cy(g,.045,.36,rd,.4+s*.22,.9,-.46,1.1);sp(g,.05,wh,.4+s*.17,.96,-.62);cy(g,.07,.42,rd,.4+s*.1,.55,-.5,1.5708);cy(g,.075,.12,BLK,.4+s*.1,.5,-.74,1.5708)}}}

class Seat extends Part{constructor(p,x,z){super(p,x,.42,z);const g=this.g;bx(g,.46,.12,.5,SEAT);bx(g,.46,.55,.1,SEAT,0,.33,.27);bx(g,.24,.12,.07,SEAT,0,.68,.27)}}
class Dash extends Part{constructor(p){super(p);bx(this.g,1.6,.28,.25,DARK,0,.84,-.93);bx(this.g,.2,.22,.8,DARK,0,.45,-.1)}}
class Pedal extends Part{constructor(p,x){super(p,x,.55,-.8);bx(this.g,.1,.14,.02,DARK,0,-.1,0);bx(this.g,.03,.1,.02,CHR,0,-.02,0)}}

/* Steering wheel, column and the twist gear selector on its stalk */
class Steering extends Part{constructor(p){super(p,.4,.98,-.62);const g=this.g;g.rotation.x=-.4;
 this.w=new T.Group();g.add(this.w);add(this.w,new T.Mesh(new T.TorusGeometry(.17,.018,8,28),DARK));
 for(let i=0;i<3;i++)bx(this.w,.34,.025,.02,DARK,0,0,0,0,i*Math.PI/3);
 cy(g,.035,.05,DARK,0,0,0,Math.PI/2);cy(g,.03,.4,DARK,0,0,-.2,Math.PI/2);cy(g,.012,.2,DARK,-.12,-.02,-.12,0,Math.PI/2);
 this.tw=new T.Group();this.tw.position.set(-.24,-.02,-.12);g.add(this.tw);
 cy(this.tw,.026,.06,CHR,0,0,0,0,Math.PI/2);bx(this.tw,.05,.01,.01,RED,0,.028,0)}}

class Bag extends Part{constructor(p,x,z,c,r){super(p,x,.33,z);this.g.rotation.y=r;const g=this.g;
 bx(g,.3,.32,.18,M(c,{roughness:.9}),0,.16,0);
 for(const s of[-1,1])add(g,new T.Mesh(new T.TorusGeometry(.06,.008,6,12,Math.PI),DARK),s*.07,.32,0);
 cy(g,.035,.18,M(0x2a9d4a),.06,.4,.02)}}

/* Wheel: steer 0-180 deg (90 = straight), independent drive, tyre tread wears and shrinks the tyre */
class Wheel extends Part{
 constructor(p,n,x,z,f){super(p,x,.33,z);Object.assign(this,{name:n,gain:f,ang:90,base:90,tgt:90,wear:0,pow:1,R:.33,sp:0,on:0});
  this.rm=M(0xb8c0c8,{metalness:.8,roughness:.3});this.sg=new T.Group();this.g.add(this.sg);
  cy(this.sg,.2,.24,this.rm,0,0,0,0,Math.PI/2);
  for(const s of[-1,1]){for(let i=0;i<3;i++)bx(this.sg,.02,.38,.05,DARK,s*.125,0,0,i*Math.PI/3);bx(this.sg,.03,.05,.05,RED,s*.125,.16,0)}
  this.ty=new T.Group();this.ty.rotation.z=Math.PI/2;this.sg.add(this.ty);
  this.tm=new T.Mesh(new T.CylinderGeometry(1,1,1,28),M(0x141518,{roughness:.95}));this.tm.castShadow=true;this.ty.add(this.tm);const sk=this.sk=new T.Group();sk.visible=false;this.g.add(sk);cy(sk,.035,.35,DARK,0,-.12,0);
  if(f>0){bx(sk,.2,.05,1.3,PAINT,0,-.3,0);bx(sk,.2,.05,.35,PAINT,0,-.2,-.78,.5)}
  else{bx(sk,.28,.2,1.1,DARK,0,-.2,0);this.cl=[];for(let i=0;i<8;i++)this.cl.push(bx(sk,.3,.04,.06,CHR,0,-.31,0))}
  this.sync()}
 setSki(v){this.sg.visible=!v;this.sk.visible=v}
 dir(){const t=(this.ang-90)*Math.PI/180;return[Math.sin(t),-Math.cos(t)]}
 roll(s,l,dt){this.sp-=s*dt/this.R;this.wear=Math.min(1,this.wear+(Math.abs(s)+2*l)*dt*8e-4);this.R=.23+.1*(1-this.wear);this.sync()}
 sync(){this.g.rotation.y=-(this.ang-90)*Math.PI/180;this.tm.scale.set(this.R,.22,this.R);this.sg.rotation.x=this.sp;if(this.cl)this.cl.forEach((m,i)=>m.position.z=((((i/8-this.sp*this.R)%1)+1)%1-.5)*1.1);this.rm.emissive.setHex(this.on?0x664400:0)}}

class Car{
 constructor(sc){const g=this.g=new T.Group();sc.add(g);
  this.body=new Body(g);this.eng=new Engine(g);
  this.doors=[new Door(g,'Driver',1,1),new Door(g,'Rear R',1,0),new Door(g,'Front L',-1,1),new Door(g,'Rear L',-1,0)];
  this.bonnet=new Bonnet(g);this.boot=new Boot(g);this.cl=[...this.doors,this.bonnet,this.boot];
  this.seats=[[-.4,-.45],[.4,-.45],[-.55,.45],[0,.45],[.55,.45]].map(a=>new Seat(g,...a));
  new Dash(g);this.sw=new Steering(g);this.pA=new Pedal(g,.52);this.pB=new Pedal(g,.32);this.pres=new Presents(g);this.fig=new Santa(g);this.team=new Team(g);
  this.bags=[[-.5,1.3,0xe63946,.3],[.5,1.35,0x2a9d8f,-.2],[-.5,1.95,0xf4a261,.5],[.5,2,0xf6bd60,-.4]].map(a=>new Bag(g,...a));
  this.wh=[['FL',-.9,-1.5,1],['FR',.9,-1.5,1],['RL',-.9,1.5,-.7],['RR',.9,1.5,-.7]].map(a=>new Wheel(g,...a));
  Object.assign(this,{v:[0,0,0],gear:1,thr:0,brk:0,steer:0,sel:0,s:0,hp:100,sf:'road',cd:0,pit:0,rol:0,as:0,air:false,santa:false})}
 central(l){let n=0,o=0;[...this.doors,this.boot].forEach(c=>{if(l){if(c.st==='soft'){c.lock();n++}else if(c.st==='open')o++}else if(c.st==='locked'){c.unlock();n++}});
  say((l?'Locked ':'Unlocked ')+n+(o?' (open ones skipped)':''))}
 wins(v){this.doors.forEach(d=>d.win.t=v)}
 preset(a){this.wh.forEach(w=>w.base=a)}
 /* least squares: each wheel rolls along its heading and may not slip sideways, so steering, crabbing and spinning emerge */
 solve(){const A=[[1e-3,0,0,0],[0,1e-3,0,0],[0,0,1e-3,0]];
  for(const w of this.wh){const[dx,dz]=w.dir(),r=w.g.position;
   for(const[a,t,k]of[[[dx,dz,dx*r.z-dz*r.x],1,w.pow?1:.25],[[-dz,dx,-dz*r.z-dx*r.x],0,3]])
    for(let i=0;i<3;i++){for(let j=0;j<3;j++)A[i][j]+=k*a[i]*a[j];A[i][3]+=k*a[i]*t}}
  for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){const f=A[j][i]/A[i][i];for(let q=i;q<4;q++)A[j][q]-=f*A[i][q]}
  const x=[0,0,0];for(let i=2;i>=0;i--){let t=A[i][3];for(let j=i+1;j<3;j++)t-=A[i][j]*x[j];x[i]=t/A[i][i]}return x}
 collide(W){const g=this.g,yw=g.rotation.y,co=Math.cos(yw),si=Math.sin(yw);
  for(const lz of[-1.35,0,1.35])for(const b of W.ob){if(!b.r||g.position.y>(b.h||8))continue;
   const cx=g.position.x+lz*si,cz=g.position.z+lz*co;let dx=cx-(b.hw?cl(cx,b.x-b.hw,b.x+b.hw):b.x),dz=cz-(b.hw?cl(cz,b.z-b.hd,b.z+b.hd):b.z);const d=Math.hypot(dx,dz),m=.95+b.r;if(d>=m||d<1e-3)continue;
   dx/=d;dz/=d;g.position.x+=dx*(m-d);g.position.z+=dz*(m-d);
   const wx=this.v[0]*co+this.v[1]*si,wz=-this.v[0]*si+this.v[1]*co,vn=wx*dx+wz*dz;
   if(vn<0){const ax=wx-dx*vn*1.3,az=wz-dz*vn*1.3,f=-vn*b.hard;this.v[0]=ax*co-az*si;this.v[1]=ax*si+az*co;this.s*=.2;if(this.air)this.as*=.3;
    if(b.soft){b.r=0;b.m.rotation.z=1.4}
    if(f>.8&&this.cd<=0){this.cd=.4;this.hit(lz,-(dx*co-dz*si),f)}}}
  for(const m of W.mt||[]){const dx=g.position.x-m.x,dz=g.position.z-m.z,d=Math.hypot(dx,dz),y=g.position.y+1;if(d>=m.R||d<1e-3||y>m.H*(1-d/m.R))continue;
   const rr=m.R*(1-y/m.H)+.05;g.position.x=m.x+dx/d*rr;g.position.z=m.z+dz/d*rr;this.s*=.3;if(this.air)this.as*=.3;if(this.cd<=0){this.cd=.5;this.hit(-1.35,0,(this.air?this.as:Math.abs(this.s)+4)*.4+1)}}}
 /* damage: dented bumpers, scuffed paint, broken lamps, popped bonnet/boot/doors, knocked-out steering, lost power */
 hit(lz,sd,f){this.hp=Math.max(0,this.hp-f*1.5);const b=this.body,j=Math.random()-.5;
  PAINT.color.lerp(SCUFF,Math.min(.3,f*.02));
  if(lz<0){b.fb.position.z=Math.min(-2.02,b.fb.position.z+.03*f);b.fb.rotation.y+=j*.08*f;if(f>2){b.lamps[j>0?0:1].visible=false;this.wh[j>0?0:1].base+=j*40}if(f>3)this.bonnet.st='open'}
  else if(lz>0){b.rb.position.z=Math.max(1.98,b.rb.position.z-.03*f);b.rb.rotation.y+=j*.08*f;if(f>3)this.boot.st='open'}
  else{const d=this.doors[(sd>0?0:2)+(j>0?0:1)];d.g.position.x-=Math.sign(sd)*Math.min(.03,.004*f);if(f>3){d.st='open';d.win.m.visible=false}}
  say(this.hp>0?'Crash! health '+Math.round(this.hp)+'%':'Wrecked - press R to repair')}
 repair(W){this.hp=100;PAINT.color.copy(PC);const b=this.body;b.fb.position.z=-2.15;b.fb.rotation.set(0,0,0);b.rb.position.z=2.15;b.rb.rotation.set(0,0,0);
  b.lamps.forEach(l=>l.visible=true);this.wh.forEach(w=>w.base=90);this.doors.forEach((d,i)=>{d.g.position.x=(i<2?1:-1)*.92;d.win.m.visible=true});W.reset(this)}
 setSki(v){this.ski=v;this.wh.forEach(w=>w.setSki(v))}
 setSanta(v){this.santa=v;this.body.top.forEach(m=>m.visible=!v);this.bags.forEach(b=>b.g.visible=!v);this.pres.g.visible=v;
  this.doors.forEach((d,i)=>{if(!(this.air&&i%2===0))d.win.t=v?0:1});if(!this.air)this.boot.st=v?'open':'soft';
  if(v){SN.hoho();SN.jingle();o.d=Math.max(o.d,16)}if(v)quest.start();else quest.stop();say(v?'Ho ho ho! Quest: find the 5 unhappy children (rain clouds and blue beams) and drop presents on them. F to fly, Space to drop':'Santa mode off')}
 /* aeroplane mode: front doors fold out as wings, boot splits into a V tail, the fan becomes a propeller */
 setAir(v){if(!v&&this.g.position.y>.5){say('Land first');return}
  const g=this.g;this.air=v;this.doors[0].ft=this.doors[2].ft=this.boot.ft=v?1:0;
  if(v){[this.doors[0],this.doors[2],this.boot].forEach(c=>{c.st='soft'});this.doors[0].win.t=this.doors[2].win.t=1;this.as=Math.hypot(this.v[0],this.v[1]);g.rotation.order='YXZ'}
  else{g.rotation.set(0,g.rotation.y,0,'XYZ');this.pit=this.rol=0;this.s=Math.min(this.as,14);this.v=[0,-this.s,0]}
  say(v?'Aeroplane mode: W thrust, B/Y pitch up/down, G/J roll, A/D rudder, K cockpit view':'Back on the road')}
 fly(dt,k){const g=this.g,l0=cl(this.as/16,0,1),r=(k.KeyG?1:0)-(k.KeyJ?1:0),p=(k.KeyB?1:0)-(k.KeyY?1:0),ru=(k.KeyA?1:0)-(k.KeyD?1:0);
  this.rol=cl(this.rol+r*1.8*dt,-1.3,1.3);if(!r)this.rol*=Math.exp(-dt*.7);
  this.pit=cl(this.pit+p*(.3+.7*l0)*dt,-1.2,1.2);if(!p)this.pit*=Math.exp(-dt*.12);
  this.as=cl(this.as+((this.hp>0?this.thr*10:0)-this.brk*12-.12*this.as-7*Math.sin(this.pit)-(g.position.y<=0?.15*this.as:0))*dt,0,40);
  const lf=cl(this.as/16,0,1),ya=g.rotation.y+(Math.sin(this.rol)*1.1*lf+ru*.5*Math.min(1,this.as/6))*dt,cp=Math.cos(this.pit),up=g.position.y>.3,vy=Math.sin(this.pit)*this.as-(1-lf)*9*cl(g.position.y/.5,0,1);
  g.position.x+=-cp*Math.sin(ya)*this.as*dt;g.position.z+=-cp*Math.cos(ya)*this.as*dt;g.position.y+=vy*dt;
  if(g.position.y<=0){if(up&&vy<-7.5)this.hit(0,1,(-vy-6)*.4);g.position.y=0;if(this.pit<0)this.pit=0}
  g.rotation.set(this.pit,ya,this.rol);this.v=[0,-this.as,0]}
 update(dt,k,world){
  const e=Math.min(1,dt*8),inp=(k.KeyD?1:0)-(k.KeyA?1:0);
  this.thr+=((k.KeyW?1:0)-this.thr)*e;this.brk+=((k.KeyS?1:0)-this.brk)*e;this.steer+=(inp-this.steer)*Math.min(1,dt*(inp?3:5));
  this.wh.forEach((w,i)=>{w.on=i===this.sel;w.tgt=cl(w.base+this.steer*40*w.gain/(1+Math.abs(this.s)/14),0,180);w.ang+=(w.tgt-w.ang)*Math.min(1,dt*6)});
  if(this.air)this.fly(dt,k);else{const gd=[-1,0,1][this.gear],pw=this.wh.reduce((a,w)=>a+w.pow,0)/4*Math.max(.25,this.hp/100)*(this.hp>0?1:0),yw=this.g.rotation.y,co=Math.cos(yw),si=Math.sin(yw);let mu=0,dr=0,wo=1;this.sf='road';this.cd-=dt;for(const w of this.wh){const q=w.g.position,r=world.surf(this.g.position.x+q.x*co+q.z*si,this.g.position.z-q.x*si+q.z*co),f=SF[r];let m0=f[0],d0=f[1];if(this.ski){const sn=r==='snow'||(r==='grass'&&winter);m0=sn?Math.min(1,m0*5):m0*.4;d0+=sn?0:1.2}mu+=m0/4;dr+=d0/4;if(m0<wo){wo=m0;this.sf=r}}
  this.s+=(this.thr*gd*14*pw-this.s)*Math.min(1,dt*(this.thr>.05&&gd?1.6:.6));this.s*=Math.exp(-dt*(this.brk*6+(gd?0:8)+dr));
  const tv=this.solve();for(let i=0;i<3;i++){this.v[i]+=(tv[i]*this.s-this.v[i])*Math.min(1,dt*12*mu);this.v[i]*=Math.exp(-dt*dr)}
  const[vx,vz,om]=this.v,g=this.g,yaw=g.rotation.y;
  g.rotation.y+=om*dt;g.position.x+=(vx*Math.cos(yaw)+vz*Math.sin(yaw))*dt;g.position.z+=(-vx*Math.sin(yaw)+vz*Math.cos(yaw))*dt;this.collide(world);
  let R=0;
  for(const w of this.wh){const[dx,dz]=w.dir(),p=w.g.position,ux=vx+om*p.z,uz=vz-om*p.x;w.roll(dx*ux+dz*uz,Math.abs(-dz*ux+dx*uz),dt);R+=w.R/4}
  g.position.y=this.ski?0:R-.33}
  this.pA.g.rotation.x=this.thr*.4;this.pB.g.rotation.x=this.brk*.4;
  this.sw.w.rotation.z=-this.steer*2.4;this.sw.tw.rotation.x=(this.gear-1)*.7;
  this.eng.run(dt,this.thr,this.air&&!this.santa?1:0);this.cl.forEach(c=>c.update(dt))}}

/* scene */
const dark=matchMedia('(prefers-color-scheme:dark)').matches,sc=new T.Scene();
sc.background=new T.Color(dark?0x151c25:0xcfd9e4);sc.fog=new T.Fog(sc.background,40,200);
const cam=new T.PerspectiveCamera(45,1,.1,500),ren=new T.WebGLRenderer({antialias:true}),cv=ren.domElement;
ren.shadowMap.enabled=true;ren.setPixelRatio(Math.min(devicePixelRatio,2));document.body.append(cv);
sc.add(new T.HemisphereLight(0xffffff,0x556677,.8));
const sun=new T.DirectionalLight(0xffffff,.9);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:1,far:30});sc.add(sun,sun.target);
const gr=new T.Mesh(new T.PlaneGeometry(4000,4000),M(dark?0x24402a:0x5d8a3e,{roughness:1}));gr.rotation.x=-Math.PI/2;gr.receiveShadow=true;sc.add(gr);

const car=new Car(sc),o={th:2.4,ph:.4,d:8.5,cy:0,f:1,cp:0},k={},world=new World(sc,car);
const gameTracker=window.GameTracker.start('drivemy');let distanceMeters=0;
const PL={c:[],f:[],d:[]},CG=new T.CylinderGeometry(.07,.07,.015,10),FG=new T.SphereGeometry(.09,6,6),CM=M(0xffc400,{metalness:1,roughness:.25,emissive:0x553300}),FM=new T.MeshBasicMaterial({color:0xff7a18});
for(let i=0;i<50;i++)[['c',CG,CM],['f',FG,FM]].forEach(([q,ge,m])=>{const o=new T.Mesh(ge,m);o.visible=false;sc.add(o);PL[q].push(o)});
const emit=(q,p,v,l)=>{const o=PL[q].find(x=>!x.visible);if(o){o.visible=true;o.position.copy(p);o.scale.setScalar(1);o.userData={v,l,L:l}}};
const pStep=dt=>{for(const q in PL)for(const o of PL[q])if(o.visible){const u=o.userData;u.l-=dt;
 if(q==='c'){u.v.y-=9.8*dt;o.rotation.x+=dt*9;if(o.position.y<.05&&u.v.y<0){o.position.y=.05;u.v.y*=-.4;u.v.x*=.7;u.v.z*=.7}}else{if(q==='d')u.v.y-=1.5*dt;o.scale.setScalar(Math.max(.05,u.l/u.L))}
 o.position.addScaledVector(u.v,dt);if(u.l<=0)o.visible=false}};
/* Santa flight extras: sleigh bells, a falling magic-dust trail, and presents dropped with Space */
const DG=new T.SphereGeometry(.05,5,5),DM=[0xffe27a,0xff9bf0,0x9bf0ff].map(c=>new T.MeshBasicMaterial({color:c}));
for(let i=0;i<260;i++){const o=new T.Mesh(DG,DM[i%3]);o.visible=false;sc.add(o);PL.d.push(o)}
const DR=[],PGM=[0xe63946,0x2a9d8f,0xf4a261,0x457b9d,0x9b5de5,0xffd166].map(c=>M(c)),PGD=M(0xffd700,{metalness:.6,roughness:.3});
for(let i=0;i<30;i++){const g=new T.Group();bx(g,.3,.25,.28,PGM[i%6],0,.12,0);bx(g,.31,.26,.04,PGD,0,.12,0);bx(g,.04,.26,.3,PGD,0,.12,0);g.visible=false;g.userData={v:new T.Vector3(),l:0,on:0};sc.add(g);DR.push(g)}
/* public-domain tunes rung out on sleigh bells: Jingle Bells (chorus) and We Wish You a Merry Christmas. Notes are [MIDI pitch, beats] */
const JB=[[64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,.5],[64,4],[65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],[64,1],[62,1],[62,1],[64,1],[62,2],[67,2]],
 WW=[[62,1],[67,1],[67,.5],[69,.5],[67,.5],[66,.5],[64,1],[64,1],[64,1],[69,1],[69,.5],[71,.5],[69,.5],[67,.5],[66,1],[62,1],[62,1],[71,1],[71,.5],[72,.5],[71,.5],[69,.5],[67,1],[64,1],[62,.5],[62,.5],[64,1],[69,1],[66,1],[67,3]];
let sd=0,bt=0,mi=0,ni=0;
const dropP=()=>{if(!(car.santa&&car.air))return;const g=DR.find(x=>!x.visible);if(!g)return;car.g.updateMatrixWorld();car.g.localToWorld(g.position.set(rnd(-.5,.5),.7,rnd(1.2,2)));
 g.userData.v.set(0,0,-car.as).applyQuaternion(car.g.quaternion);g.userData.v.y-=1;g.userData.l=25;g.userData.on=0;g.rotation.set(rnd(0,3),rnd(0,3),0);g.visible=true;SN.drop()};
const dropStep=dt=>{for(const g of DR)if(g.visible){const u=g.userData;
 if(!u.on){u.v.y-=9.8*dt;g.position.addScaledVector(u.v,dt);g.rotation.x+=dt*3;
  if(g.position.y<=0){g.position.y=0;g.rotation.x=0;u.on=1;quest.check(g.position);for(let i=0;i<8;i++)emit('d',g.position,new T.Vector3(rnd(-1,1),rnd(1,2.5),rnd(-1,1)),1.2);SN.bell()}}
 if((u.l-=dt)<0)g.visible=false}};
const magic=dt=>{if(!(car.santa&&car.air))return;car.g.updateMatrixWorld();
 for(let i=0;i<2;i++)emit('d',car.g.localToWorld(i?V2.set(rnd(-.7,.7),rnd(.5,1.3),rnd(-12,-3)):V2.set(rnd(-.6,.6),rnd(.6,1),rnd(2.2,2.8))),new T.Vector3(rnd(-.4,.4),rnd(-.6,.2),rnd(-.4,.4)),1.8);
 if((bt-=dt)<0){const S=mi?WW:JB,n=S[ni++];SN.bellN(n[0]+12);bt=n[1]*(mi?.36:.3);if(ni>=S.length){ni=0;mi^=1;bt+=1.6}}};
/* Santa quest: five unhappy children (grey rain cloud and blue beam over each); drop a present near one to cheer them up */
class Child extends Part{
 constructor(p,x,z,i){super(p,x,0,z);const g=this.g,b=this.bd=new T.Group(),jk=M([0x3b6fd1,0xd1523b,0x3bd17a,0xd1c13b,0x9b5de5][i]),sk=M(0xf2c6a0);
  g.rotation.y=rnd(0,6.28);g.add(b);this.happy=false;this.t=rnd(0,6);
  cy(b,.2,.55,jk,0,.62,0);sp(b,.17,sk,0,1.05,0);sp(b,.18,M(0x5a3a1a),0,1.1,-.04,1,.8,1);sp(b,.025,BLK,-.06,1.07,.15);sp(b,.025,BLK,.06,1.07,.15);
  for(const s of[-.08,.08])cy(b,.06,.4,M(0x2a3a5a),s,.2,0);
  this.fr=[bx(b,.04,.012,.01,BLK,-.025,.98,.17,0,.5),bx(b,.04,.012,.01,BLK,.025,.98,.17,0,-.5)];
  this.sm=[bx(b,.04,.012,.01,BLK,-.025,.98,.17,0,-.5),bx(b,.04,.012,.01,BLK,.025,.98,.17,0,.5)];this.sm.forEach(m=>m.visible=false);
  this.ar=[-1,1].map(s=>{const a=new T.Group();a.position.set(s*.23,.85,0);b.add(a);cy(a,.045,.35,jk,0,-.15,0);return a});
  this.tr=sp(b,.022,M(0x66aaff),.07,1,.16);
  this.cl=new T.Group();this.cl.position.y=4.5;g.add(this.cl);const gy=M(0x555a63);[[0,0,0,1.2],[.9,-.1,.2,.9],[-.9,-.1,-.1,.9],[.3,.35,0,.8]].forEach(q=>sp(this.cl,q[3],gy,q[0],q[1],q[2]));
  this.rn=[0,1,2,3].map(k=>sp(g,.05,M(0x66aaff),rnd(-.8,.8),4-k,rnd(-.8,.8)));
  this.bm=new T.Mesh(new T.CylinderGeometry(.3,.3,40,8),new T.MeshBasicMaterial({color:0x66aaff,transparent:true,opacity:.28,depthWrite:false}));this.bm.position.y=20;g.add(this.bm)}
 cheer(){this.happy=true;this.cl.visible=this.bm.visible=this.tr.visible=false;this.rn.forEach(m=>m.visible=false);this.fr.forEach(m=>m.visible=false);this.sm.forEach(m=>m.visible=true)}
 update(dt){const t=this.t+=dt,b=this.bd;
  if(this.happy){b.position.y=Math.abs(Math.sin(t*7))*.25;this.ar.forEach((a,i)=>a.rotation.z=(i?1:-1)*(2.4+Math.sin(t*12)*.4))}
  else{b.rotation.z=Math.sin(t*14)*.03;this.cl.position.y=4.5+Math.sin(t*2)*.15;this.tr.position.y=1-((t*.8)%1)*.3;this.rn.forEach((m,k)=>m.position.y=4-((t*3+k)%4))}}}
const quest={on:false,n:0,kids:[],g:new T.Group(),
 start(){this.stop();sc.add(this.g);this.on=true;this.n=0;const W=world,pts=[],
   ok=(x,z)=>{if(W.surf(x,z)==='water')return false;for(const b of W.ob)if(b.hw?(Math.abs(x-b.x)<b.hw+3&&Math.abs(z-b.z)<b.hd+3):Math.hypot(x-b.x,z-b.z)<(b.r||0)+3)return false;for(const m of W.mt||[])if(Math.hypot(x-m.x,z-m.z)<m.R)return false;return pts.every(q=>Math.hypot(x-q[0],z-q[1])>70)};
  for(let t=0;pts.length<5&&t<3000;t++){let x,z;
   if(W.tm){const r=Math.random();if(r<.55){x=68+48*Math.floor(rnd(0,8))+rnd(-4,4);z=rnd(-200,132)}else if(r<.8){z=-202+48*Math.floor(rnd(0,8))+rnd(-4,4);x=rnd(70,404)}else if(r<.9){x=rnd(-20,60);z=rnd(50,190)}else{x=rnd(120,700);z=rnd(-300,300)}}
   else{const p=W.P[Math.floor(rnd(30,W.P.length-30))],s=Math.random()<.5?-1:1,d=rnd(8,12);x=p.x+p.nx*s*d;z=p.z+p.nz*s*d}
   if(ok(x,z))pts.push([x,z])}
  this.kids=pts.map((q,i)=>new Child(this.g,q[0],q[1],i))},
 stop(){this.on=false;while(this.g.children.length)this.g.remove(this.g.children[0]);this.kids=[];sc.remove(this.g)},
 near(){if(this.n>=this.kids.length)return'all happy!';const p=car.g.position;let b=1e9,k0;for(const k of this.kids)if(!k.happy){const d=Math.hypot(k.g.position.x-p.x,k.g.position.z-p.z);if(d<b){b=d;k0=k}}
  const a=Math.atan2(k0.g.position.x-p.x,-(k0.g.position.z-p.z))*57.3;return Math.round(b)+'m '+['N','NE','E','SE','S','SW','W','NW'][Math.round((((a%360)+360)%360)/45)%8]},
 check(p){if(!this.on)return;for(const k of this.kids)if(!k.happy&&Math.hypot(p.x-k.g.position.x,p.z-k.g.position.z)<8){k.cheer();this.n++;SN.cheer();
   for(let i=0;i<24;i++)emit('d',V2.set(k.g.position.x,.8,k.g.position.z),new T.Vector3(rnd(-2,2),rnd(2,5),rnd(-2,2)),1.5);
   if(this.n===this.kids.length){SN.hoho();say('Quest complete! All '+this.n+' children are happy. Merry Christmas!');for(let i=0;i<80;i++)emit('d',V2.set(car.g.position.x,car.g.position.y+8,car.g.position.z),new T.Vector3(rnd(-7,7),rnd(1,9),rnd(-7,7)),2.4)}
   else say('Child '+this.n+' of '+this.kids.length+' is happy!')}},
 update(dt){for(const k of this.kids)k.update(dt)}};
const crit=new Critter(car,CR[Math.floor(Math.random()*CR.length)]),radio=new Radio(car.g);
/* seasons: winter turns the car into a snowmobile (skis front, track rear) and the landscape snowy */
const hud=new HUD(car.g);let winter=false;
const SKY={s:{sky:0x9ccbf0,skyD:0x16283a,gr:0x5d8a3e,grD:0x24402a,leaf:0x2e7d32,road:0x3a3d42,ice:0xf4f8ff},w:{sky:0xdde6ee,skyD:0x2a323c,gr:0xf2f6fa,grD:0x8a95a3,leaf:0xe8f0f6,road:0x4a5058,ice:0xa9d6f5}};
const SFG=new T.BufferGeometry(),SPS=new Float32Array(1800);for(let i=0;i<1800;i+=3){SPS[i]=rnd(-30,30);SPS[i+1]=rnd(0,18);SPS[i+2]=rnd(-30,30)}
SFG.setAttribute('position',new T.BufferAttribute(SPS,3));
const snow=new T.Points(SFG,new T.PointsMaterial({color:0xffffff,size:.12,transparent:true,opacity:.85}));snow.frustumCulled=false;sc.add(snow);
const flakes=dt=>{if(!snow.visible)return;const p=car.g.position;for(let i=0;i<1800;i+=3){SPS[i+1]-=dt*2.2;if(SPS[i+1]<0)SPS[i+1]+=18;SPS[i]+=Math.sin(SPS[i+1]+i)*dt*.3;
 for(const j of[0,2]){const q=j?p.z:p.x;SPS[i+j]=q+(((SPS[i+j]-q+30)%60)+60)%60-30}}SFG.attributes.position.needsUpdate=true};
function setSeason(w){winter=w;const c=SKY[w?'w':'s'];sc.background.setHex(dark?c.skyD:c.sky);sc.fog.color.copy(sc.background);gr.material.color.setHex(dark?c.grD:c.gr);
 MAT.leaf.color.setHex(c.leaf);MAT.road.color.setHex(c.road);MAT.snow.color.setHex(c.ice);SF.grass=w?[.15,.3]:[.5,.4];SF.road=w?[.65,0]:[1,0];snow.visible=w;car.setSki(w);say(w?'Winter: snowmobile mode':'Summer: wheels back on')}
setSeason(false);
const rs=()=>{ren.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};addEventListener('resize',rs);rs();

/* HUD */
const btn=(t,f)=>{const b=document.createElement('button');b.textContent=t;b.onclick=f;return b};
const row=(l,...e)=>{const r=document.createElement('div'),b=document.createElement('b');r.className='r';b.textContent=l;r.append(b,...e);$('ctl').append(r)};
car.cl.forEach(c=>{c.out=document.createElement('span');
 row(c.name,btn('pull/shut',()=>c.toggle()),btn('lock',()=>c.st==='locked'?c.unlock():c.lock()),...(c.win?[btn('\u25B2',()=>c.win.t=1),btn('\u25BC',()=>c.win.t=0)]:[]),c.out)});
row('Fob',btn('lock all',()=>car.central(1)),btn('unlock all',()=>car.central(0)));
row('Windows',btn('all \u25B2',()=>car.wins(1)),btn('all \u25BC',()=>car.wins(0)));
row('Wheels',btn('left',()=>car.preset(0)),btn('straight',()=>car.preset(90)),btn('right',()=>car.preset(180)));
row('Gear',btn('R',()=>car.gear=0),btn('P',()=>car.gear=1),btn('D',()=>car.gear=2));
row('World',btn('new track',()=>A.KeyN()),btn('repair',()=>A.KeyR()),btn('chase cam',()=>A.KeyV()),btn('Island town',()=>A.KeyI()));
row('Season',btn('Summer',()=>setSeason(false)),btn('Winter',()=>setSeason(true)));
row('Flight',btn('Aeroplane mode',()=>car.setAir(!car.air)),btn('Cockpit view',()=>o.cp^=1));
row('Santa',btn('Santa mode',()=>car.setSanta(!car.santa)),btn('Drop present',()=>dropP()),btn('New quest',()=>car.santa&&quest.start()));
const colIn=(v,f)=>{const i=document.createElement('input');i.type='color';i.value=v;i.oninput=()=>f(i.value);return i};
row('Paint',colIn('#b3262e',v=>{PC.set(v);PAINT.color.copy(PC).lerp(SCUFF,(100-car.hp)*.003)}));
row('Rims',colIn('#b8c0c8',v=>car.wh.forEach(w=>w.rm.color.set(v))));
row('Radio',btn('on/off',()=>radio.toggle()));

/* input */
const ray=new T.Raycaster(),mv=new T.Vector2();let dn=null;
function pick(e){mv.set(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);ray.setFromCamera(mv,cam);
 let n=(ray.intersectObjects(car.g.children,true).find(h=>!h.object.material.transparent||h.object.parent.userData.c)||{}).object;while(n&&!(n.userData&&n.userData.c))n=n.parent;if(n)n.userData.c.toggle()}
cv.addEventListener('pointerdown',e=>{dn={x:e.clientX,y:e.clientY,m:0};cv.setPointerCapture(e.pointerId)});
cv.addEventListener('pointermove',e=>{if(!dn)return;const dx=e.clientX-dn.x,dy=e.clientY-dn.y;dn.m+=Math.abs(dx)+Math.abs(dy);dn.x=e.clientX;dn.y=e.clientY;o.th-=dx*.008;o.ph=cl(o.ph+dy*.006,.03,1.45)});
cv.addEventListener('pointerup',e=>{if(dn&&dn.m<5)pick(e);dn=null});
cv.addEventListener('wheel',e=>{e.preventDefault();o.d=cl(o.d*(1+e.deltaY*.001),2.5,30)},{passive:false});
const A={KeyQ:()=>car.gear=Math.max(0,car.gear-1),KeyE:()=>car.gear=Math.min(2,car.gear+1),
 KeyL:()=>car.central(!car.doors.some(d=>d.st==='locked')),KeyU:()=>car.wins(1),KeyJ:()=>car.air||car.wins(0),
 KeyB:()=>car.air||car.boot.toggle(),KeyH:()=>car.bonnet.toggle(),KeyP:()=>car.wh[car.sel].pow^=1,
 KeyT:()=>car.wh.forEach(w=>w.wear=0),KeyZ:()=>car.preset(0),KeyX:()=>car.preset(90),KeyC:()=>car.preset(180)};
[1,2,3,4].forEach(n=>A['Digit'+n]=()=>car.sel=n-1);
A.KeyR=()=>car.repair(world);A.KeyN=()=>{world.build(car);car.repair(world);if(car.santa)quest.start()};A.KeyV=()=>{if(o.f)o.th+=o.cy;else o.th=0;o.f^=1};A.KeyM=()=>radio.toggle();A.KeyY=()=>car.air||setSeason(!winter);A.KeyF=()=>car.setAir(!car.air);A.KeyK=()=>o.cp^=1;A.KeyO=()=>car.setSanta(!car.santa);A.KeyI=()=>{world.town(car);car.repair(world);if(car.santa)quest.start()};A.Digit5=()=>car.santa&&quest.start();
addEventListener('keydown',e=>{if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault();k[e.code]=1;if(!e.repeat&&A[e.code])A[e.code]()});
addEventListener('keyup',e=>k[e.code]=0);

/* loop */
let t0=0;
ren.setAnimationLoop(t=>{const dt=Math.min(.05,(t-t0)/1e3);t0=t;
 const w=car.wh[car.sel];if(k.Comma)w.base=cl(w.base-70*dt,0,180);if(k.Period)w.base=cl(w.base+70*dt,0,180);
 o.th+=((k.ArrowLeft?1:0)-(k.ArrowRight?1:0))*dt*1.5;o.ph=cl(o.ph+((k.ArrowUp?1:0)-(k.ArrowDown?1:0))*dt,.03,1.45);
 o.d=cl(o.d*(1+((k.Minus||k.NumpadSubtract?1:0)-(k.Equal||k.NumpadAdd?1:0))*dt),2.5,30);
 car.update(dt,k,world);distanceMeters+=Math.hypot(car.v[0],car.v[1])*dt;gameTracker.setScore(distanceMeters);crit.update(dt);pStep(dt);flakes(dt);hud.draw(car);car.team.update(dt,car);car.fig.g.visible=car.santa&&!o.cp;car.seats[1].g.visible=!o.cp;magic(dt);dropStep(dt);quest.update(dt);if(k.Space&&car.santa&&car.air&&(sd-=dt)<0){sd=.3;dropP()}o.cy+=(car.g.rotation.y-o.cy)*Math.min(1,dt*3);
 const p=car.g.position;
 const th=o.th+(o.f?o.cy:0);cam.position.set(p.x+o.d*Math.cos(o.ph)*Math.sin(th),.9+p.y+o.d*Math.sin(o.ph),p.z+o.d*Math.cos(o.ph)*Math.cos(th));cam.lookAt(p.x,.8+p.y,p.z);if(o.cp){car.g.updateMatrixWorld();cam.position.copy(car.g.localToWorld(V1.set(.4,1.12,-.3)));cam.quaternion.copy(car.g.quaternion)}if(cam.fov!==(o.cp?62:45)){cam.fov=o.cp?62:45;cam.updateProjectionMatrix()}
 sun.position.set(p.x+5,9,p.z+4);sun.target.position.set(p.x,0,p.z);
 $('stat').textContent='Gear '+'RPD'[car.gear]+'   speed '+(Math.hypot(car.v[0],car.v[1])*3.6).toFixed(0)+' km/h  score '+Math.floor(distanceMeters)+'m  '+(car.sf==='grass'&&winter?'snow field':car.sf)+(car.air?'  FLYING alt '+Math.round(car.g.position.y)+'m':'')+'  health '+Math.round(car.hp)+'%  radio '+(radio.on?radio.line:'off')+(quest.on?'  KIDS '+quest.n+'/'+quest.kids.length+' '+quest.near():'')+'\n'+
  car.wh.map((w,i)=>(i===car.sel?'>':' ')+(i+1)+' '+w.name+' '+w.ang.toFixed(0).padStart(3)+'\u00B0 wear '+(w.wear*100).toFixed(0).padStart(2)+'% '+(w.pow?'drive':'free')).join('\n');
 ren.render(sc,cam)});
