'use strict';

(function publish(root) {
 const units = [
  ['台基与临水石台','stone'], ['柱','red'], ['梁','green'],
  ['檩','green'], ['椽与飞椽','wood'], ['灰筒瓦与脊饰','tile'],
  ['隔扇与槛窗','red'], ['檐下旋子彩画','paint'],
 ];
 const floor = .80, eave = floor + 4.5, terrace = .205;
 const columnX = [-10,-6.45,-2.23,2.23,6.45,10];
 const roofHalfWidth = 11.12, roofHalfDepth = 6.12, breakAt = .62;
 const terraceHalfWidth = 2.15, terraceStart = 8.1, terraceEnd = 16.13;
 const porchSteps=5, porchStart=5.41, porchStride=.358;
 const size = 2048, padding = 2;
 const between = (a,b,t) => a+(b-a)*t;
 const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const sub = (a,b) => a.map((x,i)=>x-b[i]);
 const norm = a => a.map(x=>x/(Math.hypot(...a)||1));
 const length = (a,b) => Math.hypot(...sub(a,b));
 const loop = (n, callback) => Array.from({length:n},(_,i)=>callback(i));

 function makeGeometry() {
  const sections = units.map(([name])=>({name,positions:[],indices:[],uv:[]}));
  const charts = [], snowSurfaces = [];
  function patch(unit,finish,verts,index,uv,w,h) {
   const section = sections[unit], first = section.positions.length/3;
   section.positions.push(...verts.flat());
   section.indices.push(...index.map(i=>i+first));
   section.uv.length += uv.length*2;
   charts.push({unit,finish,first,uv,w,h});
  }
  function sheet(unit,finish,nu,nv,point,w,h,outward) {
   const verts=[], indices=[], uv=[];
   for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
    verts.push(point(i/nu,j/nv));uv.push([i/nu,j/nv]);
   }
   for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
    const k=j*(nu+1)+i,n=k+nu+1;
    indices.push(k,k+1,n,k+1,n+1,n);
   }
   const test=Math.floor(nv/2)*(nu+1)+Math.floor(nu/2);
   if(dot(cross(sub(verts[test+1],verts[test]),sub(verts[test+nu+1],verts[test])),outward)<0)
    for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
   patch(unit,finish,verts,indices,uv,w,h);
   if(finish==='roofPan')snowSurfaces.push({verts,indices});
  }
  function solid(unit, finish, a,b, wide, depth, top=[0,1,0], frontFinish=finish) {
   const vector=norm(sub(b,a)), right=norm(cross(vector,top)), up=cross(right,vector);
   const axes=[vector,up,right], dims=[length(a,b),wide,depth];
   const center=a.map((v,i)=>(v+b[i])/2);
   const point=(coords)=>center.map((v,i)=>v+coords.reduce((x,value,axis)=>x+value*axes[axis][i]*dims[axis],0));
   for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
    const u=(axis+1)%3,v=(axis+2)%3;
    const coords=loop(3,i=>i===axis?sign*.5:0);
    const normal=axes[axis].map(p=>p*sign);
    sheet(unit,axis===2?frontFinish:finish,1,1,(s,t)=>{
     coords[u]=s-.5;coords[v]=t-.5;
     return point(coords);
    },dims[u],dims[v],normal);
   }
  }
  function block(unit,finish,x,y,z,w,h,d,front) {
   solid(unit,finish,[x-w/2,y,z],[x+w/2,y,z],h,d,[0,1,0],front);
  }
  function strip(unit,finish,spine,radius,steps,radials,full=false,capFinish=finish) {
   const profile=(u,t)=>{
    const center=spine(t), direction=norm(sub(spine(Math.min(1,t+.001)),spine(Math.max(0,t-.001))));
    const ref=Math.abs(direction[1])>.85?[0,0,1]:[0,1,0];
    const right=norm(cross(direction,ref)), up=cross(right,direction);
    const angle=(u-(full?0:.5))*(full?2*Math.PI:Math.PI);
    const r=typeof radius==='function'?radius(t):radius;
    return center.map((x,i)=>x+r*(Math.sin(angle)*right[i]+Math.cos(angle)*up[i]));
   };
   const d=length(spine(0),spine(1));
   const widest=typeof radius==='function'?radius(.5):radius;
   const outward=sub(profile(.5,.5),spine(.5));
   sheet(unit,finish,radials,steps,profile,(full?2:1)*Math.PI*widest,d,outward);
   if(full)for(const t of [0,1]) {
    const c=spine(t), uv=[[.5,.5]], verts=[c], ix=[];
    const forward=norm(sub(spine(1),spine(0))).map(x=>t?x:-x);
    for(let i=0;i<radials;i++){
     const u=i/radials; verts.push(profile(u,t));uv.push([.5+.5*Math.sin(2*Math.PI*u),.5+.5*Math.cos(2*Math.PI*u)]);
    }
    for(let i=0;i<radials;i++){
     const a=1+i,b=1+(i+1)%radials;
     ix.push(...(dot(cross(sub(verts[a],c),sub(verts[b],c)),forward)>0?[0,a,b]:[0,b,a]));
    }
    patch(unit,capFinish,verts,ix,uv,2*widest,2*widest);
   }
  }
  const cylinder=(unit,finish,a,b,r,detail=10,face=finish)=>strip(unit,finish,t=>a.map((p,i)=>between(p,b[i],t)),r,1,detail,true,face);

  // Continuous foundations to below the water surface, with independent paving slabs.
  function masonry(x,z,w,d,top,bottom,paving=true) {
   const courses=Math.ceil((top-bottom)/.37), step=(top-bottom)/courses;
   const coreTop=top-(paving?.056:.089);
   block(0,'mortar',x,(coreTop+bottom)/2,z,w-.038,coreTop-bottom,d-.038);
   for(let row=0;row<courses;row++)for(const side of [1,-1]){
    for(const orientation of [0,1]){
     const span=orientation?d:w,size=orientation?w:d,n=Math.ceil(span/1.38);
     const divisions=[-span/2,...loop(n-1,i=>-span/2+(i+1+(row%2?.30:0))*span/n),span/2];
     for(let j=0;j<n;j++){
      const center=(divisions[j]+divisions[j+1])/2, run=divisions[j+1]-divisions[j]-.019;
      const y=bottom+(row+.5)*step;
      block(0,row===0?'dampStone':'stone',x+(orientation?side*(size/2-.039):center),y,
       z+(orientation?center:side*(size/2-.039)),orientation?.105:run,step-.012,orientation?run:.105);
     }
    }
   }
   if(!paving)return;
   const nx=Math.ceil(w/1.42),nz=Math.ceil(d/1.11);
   for(let row=0;row<nz;row++)for(let i=0;i<nx;i++)block(0,'paving',x+w*((i+.5)/nx-.5),top-.025,z+d*((row+.5)/nz-.5),w/nx-.009,.05,d/nz-.009);
  }
  masonry(0,0,20.88,10.82,floor,-.20);
  masonry(0,(terraceStart+terraceEnd)/2,2*terraceHalfWidth,terraceEnd-terraceStart,terrace,-.83);
  for(let i=0;i<porchSteps;i++){
   const y=floor-(i+1)*(floor-terrace)/porchSteps;
   const z=porchStart+(i+.5)*porchStride;
   block(0,'stone',0,(y-.19)/2-.054,z,4.14,y+.19,porchStride-.004);
   block(0,'paving',0,y-.026,z,4.19,.052,porchStride+.012);
  }
  for(const side of [-1,1]){
   const x=side*2.202;
   solid(0,'stone',[x,terrace+.02,porchStart+porchSteps*porchStride],[x,floor+.055,porchStart-.03],.15,.26);
  }
  for(let step=0;step<3;step++){
   const landing=terrace-(step+1)*.147;
   masonry(0,terraceEnd+.215+step*.36,2.44,.38,landing,-.77,false);
   block(0,'stone',0,landing-.042,terraceEnd+.215+step*.36,2.48,.084,.39);
  }
  masonry(0,7.13,4.3,1.98,terrace,-.66);
  function railing(a,b,bays) {
   const point=t=>a.map((p,i)=>between(p,b[i],t));
   for(let i=0;i<=bays;i++){
    const [x,_,z]=point(i/bays);
    block(0,'marble',x,terrace+.401,z,.185,.80,.185);
    block(0,'marble',x,terrace+.814,z,.235,.097,.235);
    cylinder(0,'marble',[x,terrace+.853,z],[x,terrace+.94,z],.065,8);
   }
   for(let i=0;i<bays;i++){
    const [x,_,z]=point(i/bays),[u,__,v]=point((i+1)/bays);
    const span=pointBetween([x,0,z],[u,0,v],.09);
    const end=pointBetween([u,0,v],[x,0,z],.09);
    const line=y=>[span.map((p,k)=>k===1?terrace+y:p),end.map((p,k)=>k===1?terrace+y:p)];
    for(const [y,h,d] of [[.095,.136,.15],[.62,.135,.166],[.505,.068,.112]])solid(0,'marble',...line(y),h,d);
    for(const [from,to,dz] of [[.06,.31,.04],[.31,.50,.27],[.50,.69,.27],[.69,.94,.04]]) {
     const t0=(i+from)/bays,t1=(i+to)/bays;
     const p0=point(t0),p1=point(t1);
     p0[1]=terrace+dz+.065;p1[1]=terrace+(dz===.27?.16:.335);
     solid(0,'marble',p0,p1,.084,.087);
    }
   }
  }
  const pointBetween=(a,b,t)=>a.map((p,i)=>between(p,b[i],t));
  const edge=terraceHalfWidth-.13;
  for(const side of [-1,1]){
   railing([side*edge,0,terraceStart+.20],[side*edge,0,terraceEnd-.13],6);
   railing([side*1.28,0,terraceEnd-.13],[side*(edge-.15),0,terraceEnd-.13],1);
  }

  // One outer eave row, an inner screen row, and the rear row form five bays.
  const eaveZ=[-5,2.14,5];
  for(const [j,z] of eaveZ.entries())for(const x of columnX){
   const rad=j===2?.215:.194;
   cylinder(0,'stone',[x,floor,z],[x,floor+.16,z],rad+.11,12);
   cylinder(1,'red',[x,floor+.13,z],[x,eave,z],rad,14);
   block(2,'green',x,eave-.18,z,.53,.23,.46);
  }
  for(const x of columnX){
   for(let j=0;j<2;j++){
    const a=eaveZ[j],b=eaveZ[j+1];
    solid(2,'red',[x,eave-.42,a],[x,eave-.42,b],.31,.32,[1,0,0]);
    block(2,'wood',x,eave+.09,(a+b)/2,.28,.27,b-a);
   }
   block(2,'wood',x,eave+.27,-1.24,.27,.26,6.40);
   block(2,'green',x,eave+.35,0,.31,.20,2.05);
  }
  for(const z of eaveZ){
   for(let i=0;i<5;i++){
    const l=columnX[i],r=columnX[i+1],w=r-l;
    block(2,'green',(l+r)/2,eave-.33,z,w,.42,.35);
    block(2,'red',(l+r)/2,eave-.60,z,w,.115,.245);
    block(7,'green',(l+r)/2,eave-.368,z+.183,w-.42,.365,.018,i%2?'xuanGreen':'xuanBlue');
    if(z===5)block(7,'green',(l+r)/2,eave-.08,z+.204,w-.17,.145,.039,'eaveBand');
    if(z===5)block(7,'green',(l+r)/2,eave-.355,z-.182,w-.42,.32,.019,i%2?'xuanGreen':'xuanBlue');
   }
  }
  const halfX=t=>t<breakAt?between(roofHalfWidth,8.02,t/breakAt):between(8.02,7.91,(t-breakAt)/(1-breakAt));
  const depthAt=t=>roofHalfDepth*(1-t);
  const roofY=(t,edgeWeight)=>eave+.16+2.73*t**1.42+.61*edgeWeight**8*(1-t)**2;
  // Keep the middle tile courses nearly parallel and fan toward the wing corners.
  const slope=(u,t,side)=>[
   roofHalfWidth*u-(roofHalfWidth-halfX(t))*u*Math.abs(u)**1.42,
   roofY(t,Math.abs(u)),
   side*depthAt(t),
  ];
  const hip=(u,t,side)=>[side*halfX(t),roofY(t,Math.abs(u)),depthAt(t)*u];
  for(const side of [-1,1]){
   for(const t of [.18,.38,.58,.78,.96]){
    const [x,y,z]=slope(.92,t,side);
    cylinder(3,'green',[-x,y-.32,z],[x,y-.32,z],.102,8);
   }
   for(const t of [.12,.35,.55]){
    const [x,y,z]=hip(.95,t,side);
    cylinder(3,'green',[x,y-.30,-z],[x,y-.30,z],.088,8);
   }
   for(const [isHip, count, end] of [[false,80,1],[true,38,breakAt]]){
    const point=isHip?hip:slope;
    const outer=isHip?[side,.55,0]:[0,1,side*.35];
    const span=isHip?roofHalfDepth*2:roofHalfWidth*2;
    const cover=(u,t)=>point(2*u-1,t*end,side);
    const underside=(u,t)=>cover(u,t).map((v,j)=>j===1?v-.155:v);
    sheet(5,'roofPan',count,11,cover,span,isHip?3.87:6.64,outer);
    // The underside is a physical surface with downward-facing normals.
    sheet(5,'roofBedding',20,8,underside,span,isHip?3.87:6.64,outer.map(v=>-v));
    sheet(5,'eaveEdge',count,1,(u,t)=>{
     const p=cover(u,0);p[1]-=.155*t;return p;
    },span,.155,isHip?[side,0,0]:[0,0,side]);
    for(let i=0;i<=count;i++){
     const u=2*i/count-1;
     const row=t=>point(u,t*end,side).map((p,j)=>j===1?p+.016:p);
     if(i<=count)strip(5,'tile',row,t=>.108*(1-.18*t),10,4);
     const mouth=point(u,0,side), behind=point(u,.026,side);
     const center=mouth.map((p,j)=>p+(p-behind[j])*1.00);
     cylinder(5,'endTile',center,mouth,.115,8,'tileFace');
     if(!isHip&&side===1){
      const [x,y,z]=mouth;
      block(7,'eaveEdge',x,y-.162,z+.004,.147,.146,.107,'flyingRafter');
      cylinder(7,'rafterEnd',[x,y-.318,z-.141],[x,y-.318,z-.071],.055,7);
      if(i<count){
       const p=point(u+1/count,.008,side),q=point(u+1/count,0,side);
       p[1]-=.055;q[1]-=.075;q[2]+=.089;
       solid(5,'dripTile',p,q,.117,.137);
      }
     }
     if(i%2===0){
      const lower=(t,offset)=>point(u,t,side).map((p,j)=>j===1?p-offset:p);
      solid(4,'wood',lower(0,.177),lower(Math.min(end,.74),.285),.102,.106);
      solid(4,'red',lower(0,.121),lower(.152,.184),.121,.122);
     }
     if(i<count&&i%4===0){
      const a=point(u,0,side),b=point(Math.min(1,u+8/count),0,side);
      a[1]-=.263;b[1]-=.263;
      solid(4,'red',a,b,.116,.133);
     }
    }
   }
   for(const position of [-1,1]){
    strip(5,'ridge',t=>slope(position,t*breakAt,side).map((p,i)=>i===1?p+.132:p),.129,10,7);
    strip(5,'ridge',t=>slope(position,between(breakAt,1,t),side).map((p,i)=>i===1?p+.145:p),.120,8,7);
   }
   const gable=(u,t)=>{
    return [side*(halfX(t)-.097),roofY(t,1)-.035,depthAt(t)*u];
   };
   sheet(4,'gable',12,8,(u,v)=>{
    const t=between(breakAt,.9997,v),base=gable(2*u-1,t);
    return base;
   },2*depthAt(breakAt),roofY(1,1)-roofY(breakAt,1),[side,0,0]);
   for(let i=-7;i<=7;i++){
    const z=i*.30, t=1-Math.abs(z)/roofHalfDepth;
    const top=slope(1,t,1);
    const y=roofY(breakAt,1)-.015;
    if(top[1]-y>.10)block(4,'wood',side*(halfX(breakAt)-.066),(y+top[1]-.04)/2,z,.082,top[1]-.04-y,.055);
   }
  }
  cylinder(3,'green',[-7.88,roofY(1,0)-.28,0],[7.88,roofY(1,0)-.28,0],.12,10);
  const ridgeY=floor+7.5-.10;
  block(5,'ridge',0,ridgeY-.105,0,15.73,.18,.245);
  cylinder(5,'ridge',[-7.88,ridgeY,0],[7.88,ridgeY,0],.102,12);
  for(const side of [-1,1]){
   // The grey ceramic chiwen pair turns back toward the main ridge.
   const x=t=>side*(7.77+.40*Math.sin(t*2.55)-.14*t);
   const figure=t=>[x(t),ridgeY-.08+.61*t,0];
   strip(5,'ridge',figure,t=>.174-.077*t+.038*Math.sin(t*Math.PI),11,12,true);
   strip(5,'ridge',t=>[side*(7.99-.41*t),ridgeY+.43-.23*t,.007],t=>.110-.035*t,8,9,true);
   strip(5,'endTile',t=>[side*(8.02-.24*t),ridgeY+.36-.085*t,0],.088,6,8,true);
   for(let j=0;j<5;j++){
    const t=.07+j*.135,p=figure(t),q=figure(t+.095);
    solid(5,'endTile',[p[0]+side*.107,p[1],-.09],[q[0]+side*.147,q[1],.09],.055,.112);
   }
  }

  // Five front bays. Three square transoms sit above each bay of tall sash.
  function frame(x,y,z,w,h,stroke=.074,finish='red') {
   const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
   const outer=corners.map(([u,v])=>[x+u*w/2,y+v*h/2,z+.036]);
   const inner=corners.map(([u,v])=>[x+u*(w/2-stroke),y+v*(h/2-stroke),z+.036]);
   const caps=[],framePoints=[...outer,...inner];
   for(let i=0;i<4;i++){
    const j=(i+1)%4;
    caps.push(i,j,j+4,i,j+4,i+4);
    for(const [loop,out] of [[outer,1],[inner,-1]]){
     const p=loop[i],q=loop[j],dx=q[0]-p[0],dy=q[1]-p[1];
     sheet(6,finish,1,1,(u,v)=>[p[0]+dx*u,p[1]+dy*u,p[2]-.072*v],
      Math.hypot(dx,dy),.072,[dy*out,-dx*out,0]);
    }
   }
   patch(6,finish,framePoints,caps,framePoints.map(p=>[(p[0]-x)/w+.5,(p[1]-y)/h+.5]),w,h);
  }
  const vector = typeof module==='object'&&module.exports ? require('./three.min.js') : root.THREE;
  // Coordinates read from the rectified reference. The polygons are the
  // openings between the bars, including the larger corner blocks.
  function rect(left,top,right,bottom) {
   return [[left,top],[right,top],[right,bottom],[left,bottom]];
  }
  function apertureLayout(kind) {
   const width=kind==='double'?320:160, height=360;
   const cells=[];
   const add=(left,top,right,bottom)=>cells.push(rect(left,top,right,bottom));
   const count=width/160;
   function upright(center,top,span,spokes) {
    const r=(l,y,h,b)=>add(center+l,top+y*span,center+h,top+b*span);
    const bend=[[-59,37],[-21,37],[-15,43],[-25,51],[-38,51],[-38,90],[-59,90]];
    const elbow=[[-59,103],[-37,103],[-37,153],[-43,170],[-49,171],[-59,158]];
    for(const side of [-1,1])for(const vertical of [-1,1]){
     for(const shape of [bend,elbow])cells.push(shape.map(([x,y])=>[center+x*side,top+(vertical===1?y:360-y)*span]));
    }
    for(const y of [68,101,238,271])r(-27,y,27,y+22);
    for(let j=0;j<spokes;j++){
     const pitch=54/spokes;
     r(-27+j*pitch,131,-27+(j+1)*pitch-6,229);
    }
    for(const x of [-48,0,48])for(const y of [6,333])r(x-9,y,x+9,y+19);
   }
   if(kind==='double'||kind==='sidelight'){
    for(const x of [12,width-12,...(count===2?[width/2]:[])]){
     const inset=x===width/2?9:8;
     const repetitions=kind==='sidelight'?2:1;
     for(let row=0;row<repetitions;row++)for(const [y,bottom] of [[6,26],[37,113],[140,226],[254,323],[333,352]]){
      add(x-inset,(y+360*row)/repetitions,x+inset,(bottom+360*row)/repetitions);
     }
    }
    if(kind==='double')for(const x of [80,240])upright(x,0,1,2);
    else for(const y of [0,180])upright(80,y,.5,3);
   }else{
    // The transoms have a wider rectangular frame and alternate the
    // direction of the center lights.
    for(const [y,bottom] of [[18,39],[47,117],[142,214],[240,311],[325,344]]){
     add(6,y,24,bottom);add(136,y,154,bottom);
    }
    for(const side of [-1,1])for(const vertical of [-1,1]){
     for(const shape of [
      [[-49,48],[-9,48],[-11,58],[-28,68],[-34,68],[-34,118],[-49,118]],
      [[-49,135],[-35,135],[-35,153],[-40,165],[-48,167],[-49,154]],
     ])cells.push(shape.map(([x,y])=>[80+x*side,vertical===1?y:360-y]));
    }
    for(const [y,bottom] of [[78,103],[112,135],[225,248],[257,282]])add(52,y,108,bottom);
    if(kind==='transomVertical')for(const x of [52,72,92])add(x,144,x+16,216);
    else for(const y of [144,170,197])add(52,y,108,y+19);
    for(const x of [37,72,107])for(const y of [18,325])add(x,y,x+16,y+19);
   }
   return {width,height,cells};
  }
  const aperturePatterns=Object.fromEntries(['double','transomHorizontal','transomVertical','sidelight'].map(name=>{
   const pattern=apertureLayout(name);
   const toUV=([u,v])=>[u/pattern.width,1-v/pattern.height];
   const outer=rect(0,0,pattern.width,pattern.height).map(toUV);
   const holes=pattern.cells.map(cell=>cell.map(toUV));
   const contour=outer.map(p=>new vector.Vector2(...p));
   const cuts=holes.map(hole=>hole.map(p=>new vector.Vector2(...p)));
   return [name,{outer,holes,index:vector.ShapeUtils.triangulateShape(contour,cuts).flat()}];
  }));
  function grille(x,y,z,w,h,backing,kind) {
   const wx=w-.105, hy=h-.106, depth=.031;
   block(6,backing,x,y,z-.057,wx,hy,.032);
   frame(x,y,z,w,h,.042,'goldTrim');
   frame(x,y,z-.017,w+.056,h+.052,.048);
   const {outer,holes,index}=aperturePatterns[kind];
   const uv=[...outer,...holes.flat()];
   const verts=uv.map(([u,v])=>[x+(u-.5)*wx,y+(v-.5)*hy,z]);
   const order=index.slice();
   for(let k=0;k<order.length;k+=3){
    const [a,b,c]=order.slice(k,k+3).map(i=>verts[i]);
    if(cross(sub(b,a),sub(c,a))[2]<0)[order[k+1],order[k+2]]=[order[k+2],order[k+1]];
   }
   patch(6,'lattice',verts,order,uv,wx,hy);
   for(const hole of holes){
    const area=hole.reduce((sum,p,j)=>{
     const q=hole[(j+1)%hole.length];
     return sum+p[0]*q[1]-p[1]*q[0];
    },0);
    // Give the larger lights modeled returns. The smaller slots retain their exact outline.
    if(Math.abs(area)*.5<.014)continue;
    const sign=Math.sign(area);
    for(const [j,p] of hole.entries()){
     const q=hole[(j+1)%hole.length], dx=(q[0]-p[0])*wx,dy=(q[1]-p[1])*hy;
     sheet(6,'lattice',1,1,(u,v)=>[
      x+(p[0]-.5)*wx+u*dx,y+(p[1]-.5)*hy+u*dy,z-v*depth,
     ],Math.hypot(dx,dy),depth,[-dy*sign,dx*sign,0]);
    }
   }
  }
  const front=2.14;
  for(let i=0;i<5;i++){
   const left=columnX[i],right=columnX[i+1],w=right-left-.416,x=(left+right)/2;

   block(6,'dampStone',x,floor+.29,-4.94,w,.58,.17);
   for(let j=0;j<3;j++){
    const panel=w/3, xj=x+panel*(j-1);
    block(6,'red',xj,floor+2.39,-4.966,panel-.026,3.69,.116,'rearPanel');
   }
   for(let j=0;j<3;j++){
    const panel=w/3, xj=x+panel*(j-1);
    grille(xj,floor+3.756,front+.067,panel-.033,.956,'transomPane',j===1&&i!==2?'transomVertical':'transomHorizontal');
   }
   if(i===2){
    const doorW=1.82, lightW=(w-doorW)/2-.073;
    block(6,'darkPortal',0,floor+1.045,front-.218,doorW,2.09,.115);
    frame(0,floor+1.045,front+.067,doorW,2.09,.096);
    block(6,'darkPortal',0,floor+.066,front+.13,doorW,.132,.34);
    for(const side of [-1,1]){
     const lightX=side*(doorW/2+lightW/2+.047);
     grille(lightX,floor+2.086,front+.061,lightW,2.273,'doorGlass','sidelight');
     block(6,'red',lightX,floor+.52,front+.061,lightW,.81,.115,'carvedPanel');
     frame(lightX,floor+.52,front+.119,lightW-.074,.75,.035,'darkRed');
     block(6,'red',side*(doorW/2-.045),floor+1.067,front-.083,.15,2.04,.33);
    }
    for(const [y,h,shade] of [[2.292,.41,'doorGlass'],[2.91,.576,'portalGlass']]){
     block(6,shade,0,floor+y,front+.007,doorW-.14,h-.04,.047);
     frame(0,floor+y,front+.058,doorW,h,.086);
    }
    block(6,'darkRed',0,floor+3.239,front+.042,w,.07,.142);
   }else{
    block(6,'dampStone',x,floor+.326,front,w,.652,.22);
    block(6,'stone',x,floor+.660,front+.043,w,.111,.31);
    for(let j=0;j<3;j++){
     const panel=w/3, xj=x+panel*(j-1);
     grille(xj,floor+1.290,front+.073,panel-.028,1.144,'lowerWindow','double');
     grille(xj,floor+2.557,front+.073,panel-.028,1.286,'upperWindow','double');
    }
    block(6,'red',x,floor+1.919,front+.092,w,.081,.151);
   }
   if(i!==2)block(6,'darkRed',x,floor+3.238,front+.042,w,.077,.125);
  }
  for(const side of [-1,1]){
   const x=side*10;
   block(6,'stone',x,floor+.31,-1.43,.21,.62,7.18);
   block(6,'gable',x,floor+2.25,-1.43,.16,3.31,7.02);
   block(6,'red',x,floor+3.79,-1.43,.20,.16,7.16);
  }
  block(7,'darkRed',0,eave-.574,5.246,1.85,.677,.153);
  block(7,'green',0,eave-.574,5.331,1.76,.621,.034,'plaque');
  for(const side of [-1,1]){
   const x=side*2.23,z=5.227;
   block(7,'darkRed',x,floor+2.157,z,.381,2.87,.095);
   block(7,'green',x,floor+2.157,z+.052,.337,2.813,.017,side<0?'coupletEast':'coupletWest');
   cylinder(7,'goldTrim',[x,floor+3.60,z],[x,floor+3.74,z],.055,8);
   block(7,'eaveEdge',x,floor+3.799,z,.19,.14,.13,'flyingRafter');
  }

  // Every chart has its own rectangle in the common material atlas.
  // Pixel padding avoids sibling charts bleeding during texture filtering.
  const finishRows = {
   xuanGreen:[298,39],xuanBlue:[298,39],plaque:[272,98],
   coupletEast:[63,292],coupletWest:[63,292],rearPanel:[46,106],carvedPanel:[47,52],
   flyingRafter:[18,18],eaveBand:[153,12],tileFace:[10,10],
  };
  function pack(scale) {
   const sorted=charts.map((chart,i)=>{
    const [width,height]=finishRows[chart.finish]??[Math.ceil(chart.w*scale),Math.ceil(chart.h*scale)];
    return {i,width:Math.max(3,width),height:Math.max(3,height)};
   }).sort((a,b)=>b.height-a.height||b.width-a.width);
   const shelves=[];
   let bottom=0;
   for(const item of sorted) {
    const pitchW=item.width+2*padding,pitchH=item.height+2*padding;
    let shelf=shelves.find(q=>q.height>=pitchH&&q.x+pitchW<=size);
    if(!shelf){
     if(bottom+pitchH>size||pitchW>size)return false;
     shelf={x:0,y:bottom,height:pitchH};shelves.push(shelf);bottom+=pitchH;
    }
    Object.assign(charts[item.i],{x:shelf.x+padding,y:shelf.y+padding,width:item.width,height:item.height});
    shelf.x+=pitchW;
   }
   return true;
  }
  let scale=94;
  while(!pack(scale)){
   scale-=4;
   if(scale<14)throw Error('Hanyuan material atlas exhausted');
  }
  for(const chart of charts)for(const [i,[u,v]] of chart.uv.entries()){
   const offset=2*(chart.first+i),uv=sections[chart.unit].uv;
   uv[offset]=(chart.x+.5+u*(chart.width-1))/size;
   uv[offset+1]=(chart.y+.5+v*(chart.height-1))/size;
  }
  return {sections,charts,snowSurfaces,triangles:sections.reduce((n,s)=>n+s.indices.length/3,0),scale,size};
 }

 function mount(T,{x,z,angle,loader,onTexture,snowMaterial}) {
  const model=makeGeometry(), root=new T.Group();
  root.name='涵远堂';root.position.set(x,0,z);root.rotation.y=angle;
  const materials = ({
   albedo:loader.load('./materials/hanyuan-albedo.webp?v=11',onTexture),
   roughness:loader.load('./materials/hanyuan-roughness.webp?v=11',onTexture),
   normal:loader.load('./materials/hanyuan-normal.webp?v=11',onTexture),
  });
  materials.albedo.colorSpace=T.SRGBColorSpace;
  for(const texture of Object.values(materials))texture.anisotropy=4;
  const material=new T.MeshStandardMaterial({map:materials.albedo,roughnessMap:materials.roughness,normalMap:materials.normal,roughness:1,metalness:0});
  material.userData.asset='./materials/hanyuan-albedo.webp';
  let snow;
  const roofMaterial=material.clone();
  roofMaterial.side=T.DoubleSide;
  roofMaterial.shadowSide=T.DoubleSide;
  for(const [index,section] of model.sections.entries()){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(section.positions,3));
   geo.setAttribute('uv',new T.Float32BufferAttribute(section.uv,2));
   geo.setIndex(section.indices);geo.computeVertexNormals();
   const mesh=new T.Mesh(geo,index===5?roofMaterial:material);mesh.name=section.name;
   mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
  }
  if(snowMaterial){
   const verts=[],indices=[];
   for(const patch of model.snowSurfaces){
    const first=verts.length/3;
    for(const [x,y,z] of patch.verts)verts.push(x*.993,y+.136,z*.981);
    for(const index of patch.indices)indices.push(first+index);
   }
   const blank=new T.BufferGeometry();
   blank.setAttribute('position',new T.Float32BufferAttribute(verts,3));
   blank.setIndex(indices);blank.computeVertexNormals();
   snow=new T.Mesh(blank,snowMaterial);snow.name='涵远堂檐上积雪';snow.receiveShadow=true;root.add(snow);
  }
  root.userData.triangles=model.triangles;
  return {root,snow};
 }
 function surface(x,z) {
  if(Math.abs(x)<10.44&&Math.abs(z)<5.41)return floor;
  if(Math.abs(x)<2.10&&z>=porchStart&&z<porchStart+porchStride*porchSteps)return floor-(Math.floor((z-porchStart)/porchStride)+1)*(floor-terrace)/porchSteps;
  if(Math.abs(x)<terraceHalfWidth&&z>=6.14&&z<=terraceEnd)return terrace;
  if(Math.abs(x)<1.20&&z>terraceEnd&&z<terraceEnd+1.10)return terrace-(Math.min(2,Math.floor((z-terraceEnd)/.36))+1)*.147;
  return undefined;
 }
 function railBlocked(x,z,r) {
  const ax=Math.abs(x);
  return (z>=terraceStart+.14-r&&z<=terraceEnd+.01&&Math.abs(ax-(terraceHalfWidth-.13))<r+.09)
    || (Math.abs(z-(terraceEnd-.13))<r+.09&&ax>=1.21-r&&ax<terraceHalfWidth+r);
 }
 const api={makeGeometry,mount,surface,railBlocked,terraceEnd,roofHalfWidth,roofHalfDepth};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.gardenHanyuan=api;
})(typeof window==='object'?window:null);
