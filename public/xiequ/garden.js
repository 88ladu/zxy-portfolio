'use strict';
(() => {
const T=window.THREE, $=id=>document.getElementById(id), world=$('garden-canvas');
const prologue=window.gardenPrologue, rail=window.gardenApproach, daylight=window.gardenDaylight, plan=window.gardenPlan;
const hanyuan=window.gardenHanyuan, treeAssets=window.gardenTrees;
if (prologue.fallback) return;
try { buildGarden(); }
catch (error) { console.warn('Garden could not start.', error); prologue.useStill(); }

function buildGarden(){
const renderer=new T.WebGLRenderer({canvas:world,antialias:true});
renderer.debug.onShaderError=(gl,program)=>{
 throw new Error(gl.getProgramInfoLog(program)||'Garden shader failed to compile.');
};
const touchScreen=matchMedia('(pointer: coarse)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio,touchScreen?1.10:1.35));
renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.PCFShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=1.15;
const scene=new T.Scene();
scene.background=new T.Color(0xc8dbd9); scene.fog=new T.FogExp2(0xc8dbd9,.006);
const camera=new T.PerspectiveCamera(62,innerWidth/innerHeight,.07,320);
camera.rotation.order='YXZ';
const hemi=new T.HemisphereLight(0xfff1df,0x829277,1.78);scene.add(hemi);
const sun=new T.DirectionalLight(0xffe2b7,2.45); sun.position.set(-45,70,25);
sun.castShadow=true; Object.assign(sun.shadow.camera,{left:-64,right:64,top:64,bottom:-64,near:2,far:160});
const shadowSize=touchScreen?1024:1536;
sun.shadow.mapSize.set(shadowSize,shadowSize); sun.shadow.normalBias=.028; sun.shadow.bias=-.00012; sun.shadow.radius=2.4; scene.add(sun);
let seed=77201; function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const paint=(color,roughness=.86)=>new T.MeshStandardMaterial({color,roughness});
const photograph=new T.TextureLoader();
let reflectionDirty=true;
function paintedMaterial(asset,side){
 const map=photograph.load(asset,()=>{reflectionDirty=true;prologue.invalidate();});
 map.colorSpace=T.SRGBColorSpace;
 map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
 const mat=new T.MeshStandardMaterial({map,roughness:.91,side});
 mat.userData.asset=asset;
 return mat;
}
const stories=['inkstone','zhongkui'].map(name=>paintedMaterial('./materials/'+name+'.webp',T.DoubleSide));
const frieze=paintedMaterial('./materials/corridor-frieze.webp',T.FrontSide);
const friezePanels=[[0,540],[540,1478],[1478,1904]].map(([start,end])=>{
 const geometry=new T.PlaneGeometry(1,1);
 const uv=geometry.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setX(i,(start+.5+uv.getX(i)*(end-start-1))/1904);
 return {geometry,aspect:(end-start)/78};
});
const red=paint(0x8a3026), trim=paint(0x39594d), gold=paint(0xb39256), dark=paint(0x372a22), tiles=paint(0x39464b), tilesLight=paint(0x536063), stone=paint(0xb5ac95), white=paint(0xe0d4b9), rock=paint(0x888b83), earth=paint(0x6d7950);
// Small repeating surface maps, generated locally for offline use.
function surface(kind){
 const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#a4a4a4';ctx.fillRect(0,0,256,256);
 for(let i=0;i<9000;i++){const v=112+Math.floor(rnd()*98);ctx.fillStyle='rgb('+v+','+v+','+v+')';ctx.globalAlpha=.32;ctx.fillRect(rnd()*256,rnd()*256,1+rnd()*5,1+rnd()*4);}
 ctx.globalAlpha=1;
 if(kind==='roof'){
  for(let x=0;x<256;x+=32){
   const rib=ctx.createLinearGradient(x,0,x+32,0);rib.addColorStop(0,'#363b40');rib.addColorStop(.26,'#a5aab0');rib.addColorStop(.55,'#858b91');rib.addColorStop(1,'#444950');
   ctx.globalAlpha=.78;ctx.fillStyle=rib;ctx.fillRect(x,0,32,256);
  }
  ctx.globalAlpha=.60;ctx.fillStyle='#373b41';for(let y=0;y<256;y+=64)ctx.fillRect(0,y,256,3);
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return tex;
}
const roofTexture=surface('roof'), stoneTexture=surface('stone');
tiles.map=roofTexture;tiles.bumpMap=roofTexture;tiles.bumpScale=.08;
for(const mat of [stone,white,rock]){mat.map=stoneTexture;mat.bumpMap=stoneTexture;mat.bumpScale=.05;}
// Materials sampled visually from the reference photographs.
trim.color.setHex(0x174d42);
tilesLight.color.setHex(0x6b6b60);
const blue=paint(0x274d71), windowRed=paint(0x71382d), brick=paint(0xb6b3a7);
const roofSnow=paint(0xe8eff5), snowRoofs=[];
const masonry=document.createElement('canvas');
masonry.width=masonry.height=256;
const mc=masonry.getContext('2d');
mc.fillStyle='#525353';mc.fillRect(0,0,256,256);
for(let row=0;row<8;row++)for(let j=-1;j<4;j++){
 const shade=143+Math.floor(rnd()*47);
 mc.fillStyle=`rgb(${shade},${shade},${shade-4})`;
 mc.fillRect(j*64+(row%2)*32+1,row*32+1,62,29);
}
brick.map=new T.CanvasTexture(masonry);brick.map.colorSpace=T.SRGBColorSpace;
brick.bumpMap=brick.map;brick.bumpScale=.025;
const boxGeo=new T.BoxGeometry(1,1,1), colGeo=new T.CylinderGeometry(.5,.5,1,10), leafGeo=new T.IcosahedronGeometry(1,1), rockGeo=new T.IcosahedronGeometry(1,2), artGeo=new T.PlaneGeometry(1,1);
const batches=new Map(), temp=new T.Object3D();
temp.rotation.order='YXZ';
function part(geo,mat,x,y,z,sx,sy,sz,ry=0,rx=0,rz=0,color){
 const id=geo.uuid+mat.uuid;
 if(!batches.has(id)) batches.set(id,{geo,mat,items:[]});
 temp.position.set(x,y,z);temp.scale.set(sx,sy,sz);temp.rotation.set(rx,ry,rz);temp.updateMatrix();
 batches.get(id).items.push([temp.matrix.clone(),color]);
}
const box=(m,x,y,z,w,h,d,a=0)=>part(boxGeo,m,x,y,z,w,h,d,a);
const col=(m,x,y,z,d,h)=>part(colGeo,m,x,y,z,d,h,d);
const P=plan.project;
const waterBodies=plan.water.map(polygon=>polygon.map(P));
const bank=waterBodies[0];
const metres=plan.metresPerPixel;
const paths=plan.paths.map(path=>({...path,width:path.width*metres,points:path.points.map(P)}));
const bridge=plan.bridge.points.map(P), bridgeWidth=plan.bridge.width*metres;
const routes=[...paths,{points:bridge,width:bridgeWidth}];
const terraces=plan.terraces.filter((_,i)=>i!==1).map(polygon=>polygon.map(P));
function inside(x,z,poly){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=poly[i],[c,d]=poly[j];if((b>z)!=(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit;}return hit;}
function distance(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1];const t=T.MathUtils.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);}
function distRoute(x,z,line){let d=Infinity;for(let i=1;i<line.length;i++)d=Math.min(d,distance(x,z,line[i-1],line[i]));return d;}
function isWater(x,z){return waterBodies.some(polygon=>inside(x,z,polygon));}
function nearPath(x,z,margin){
 return routes.some(route=>distRoute(x,z,route.points)<route.width/2+margin);
}
function shape(points,path=new T.Shape()){points.forEach(([x,z],i)=>i?path.lineTo(x,-z):path.moveTo(x,-z));path.closePath();return path;}
const grassCanvas=document.createElement('canvas');grassCanvas.width=grassCanvas.height=128;const gc=grassCanvas.getContext('2d');
for(let y=0;y<128;y++)for(let x=0;x<128;x++){const n=rnd()*34;gc.fillStyle=`rgb(${91+n},${109+n},${67+n*.62})`;gc.fillRect(x,y,1,1);}
for(let i=0;i<420;i++){
 const tones=['#506440','#727452','#a5a17b','#435a42'];gc.globalAlpha=.13;gc.fillStyle=tones[i%4];gc.beginPath();gc.ellipse(rnd()*128,rnd()*128,2+rnd()*8,1+rnd()*4,rnd()*6,0,6.283);gc.fill();
}
const grassTex=new T.CanvasTexture(grassCanvas);grassTex.colorSpace=T.SRGBColorSpace;grassTex.wrapS=grassTex.wrapT=T.RepeatWrapping;grassTex.repeat.set(.22,.22);
const groundShape=shape([[-235,-235],[235,-235],[235,235],[-235,235]]);
for(const polygon of waterBodies)groundShape.holes.push(shape([...polygon].reverse(),new T.Path()));
function horizontal(s,mat,y){const mesh=new T.Mesh(new T.ShapeGeometry(s),mat);mesh.rotation.x=-Math.PI/2;mesh.position.y=y;mesh.receiveShadow=true;scene.add(mesh);return mesh;}
const groundMat=new T.MeshStandardMaterial({map:grassTex});horizontal(groundShape,groundMat,-.2);
const water=horizontal(shape(bank),new T.ShaderMaterial({
 uniforms:{time:{value:0}, reflection:{value:null}, tint:{value:new T.Color(.13,.26,.20)}, ice:{value:0}, mirrorMatrix:{value:new T.Matrix4()}, sunDirection:{value:new T.Vector3()}, sunlight:{value:new T.Color()}},
 vertexShader:`uniform mat4 mirrorMatrix; varying vec2 p; varying vec4 reflected; void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xz;reflected=mirrorMatrix*w;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`uniform float time;uniform float ice;uniform vec3 tint,sunDirection,sunlight;uniform sampler2D reflection;varying vec2 p;varying vec4 reflected;
 void main(){vec2 st=reflected.xy/reflected.w; vec2 wave=vec2(sin(p.y*2.1+p.x*.33-time*1.7),cos(p.x*1.8+p.y*.43+time*1.4));vec3 r=texture2D(reflection,clamp(st+wave*.0028,.001,.999)).rgb;float rip=.016*sin(p.x*3.+p.y*5.+time*2.)+.013*cos(p.x*8.-p.y*2.-time*2.);float cracks=pow(max(0.,sin(p.x*.77+p.y*.52+sin(p.y*.7))),45.)*.07;
 vec3 viewDir=normalize(cameraPosition-vec3(p.x,-.43,p.y));
 vec3 normal=normalize(vec3(.055*wave.x+.038*cos(p.x*3.2+p.y*6.-time*1.4),1.,.052*wave.y));
 vec3 halfway=normalize(sunDirection+viewDir);
 float glint=pow(max(dot(halfway,normal),0.),165.)*.46+pow(max(dot(halfway,normal),0.),29.)*.043;
 float fresnel=.38+.34*pow(1.-max(viewDir.y,0.),3.);
 gl_FragColor=vec4(mix(mix(tint,r,fresnel)+rip*.50+sunlight*glint,tint+cracks+r*.14,ice),1.);
 #include <colorspace_fragment>
 }`,
}),-.43);
const waterMeshes=[water,...waterBodies.slice(1).map(polygon=>horizontal(shape(polygon),water.material,-.43))];
const reflectTarget=new T.WebGLRenderTarget(touchScreen?384:640,touchScreen?216:360);water.material.uniforms.reflection.value=reflectTarget.texture;
const mirror=new T.PerspectiveCamera(), aim=new T.Vector3(), mirrorPos=new T.Vector3();
const bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
const clip=new T.Plane(new T.Vector3(0,1,0),.43);
function reflect(){
 camera.getWorldDirection(aim);mirrorPos.copy(camera.position);mirrorPos.y=-.86-mirrorPos.y;
 aim.y*=-1;mirror.position.copy(mirrorPos);mirror.lookAt(mirrorPos.clone().add(aim));mirror.updateMatrixWorld();
 mirror.projectionMatrix.copy(camera.projectionMatrix);
 water.material.uniforms.mirrorMatrix.value.copy(bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
 for(const body of waterMeshes)body.visible=false;renderer.clippingPlanes=[clip];renderer.shadowMap.autoUpdate=false;
 const updateShadows=renderer.shadowMap.needsUpdate;
 renderer.shadowMap.needsUpdate=false;
 renderer.setRenderTarget(reflectTarget);renderer.render(scene,mirror);renderer.setRenderTarget(null);
 renderer.shadowMap.needsUpdate=updateShadows;
 renderer.clippingPlanes=[];for(const body of waterMeshes)body.visible=true;
}
function axis(x,z,a,u,v){return [x+Math.cos(a)*u+Math.sin(a)*v,z-Math.sin(a)*u+Math.cos(a)*v];}
function local(m,x,y,z,a,u,v,w,h,d){const [xx,zz]=axis(x,z,a,u,v);box(m,xx,y,zz,w,h,d,a);}
function segment(m,a,b,w,y,h){const len=Math.hypot(b[0]-a[0],b[1]-a[1]);const rot=Math.atan2(-(b[1]-a[1]),b[0]-a[0]);box(m,(a[0]+b[0])/2,y,(a[1]+b[1])/2,len,h,w,rot);}
function roof(x,z,angle,y,w,d,rise,pyramid=false,hip=.24){

 const verts=[], tris=[], uv=[], bands=7, divisions=Math.ceil(w/.32);
 for(let j=0;j<=bands;j++){
  const t=j/bands, width=w*(pyramid?1-t*.992:1-t*hip), depth=d*(1-t*.997);
  for(let side of [-1,1]){
   for(let i=0;i<=divisions;i++){
    const f=i/divisions*2-1, lift=Math.pow(Math.abs(f),6)*.33*(1-t);
    verts.push(f*width/2,y+rise*t*t+lift,side*depth/2);uv.push(i/8,(side<0?t:1-t)*d*.47);
   }
  }
 }
 const stride=2*(divisions+1);
 for(let j=0;j<bands;j++) for(let side=0;side<2;side++)for(let i=0;i<divisions;i++){
   const k=j*stride+side*(divisions+1)+i;
   if(side) tris.push(k,k+1,k+stride,k+1,k+stride+1,k+stride);
   else tris.push(k,k+stride,k+1,k+1,k+stride,k+stride+1);
 }
 for(let j=0;j<bands;j++)for(let end of [0,divisions]){
  const a=j*stride+end,b=a+divisions+1,c=a+stride,e=b+stride;
  if(end) tris.push(a,b,c,b,e,c);else tris.push(a,c,b,b,c,e);
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(tris);geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,tiles);mesh.material.side=T.DoubleSide;mesh.position.set(x,0,z);mesh.rotation.y=angle;mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
 if(roofSnow.side!==T.DoubleSide)roofSnow.side=T.DoubleSide;
 const snowGeo=geo.clone(), snowPos=snowGeo.attributes.position;
 for(let i=0;i<snowPos.count;i++){
  const depth=Math.abs(snowPos.getZ(i));
  snowPos.setXYZ(i,snowPos.getX(i)*.988,snowPos.getY(i)+.048+.023*Math.cos(i*1.7),snowPos.getZ(i)*(depth>d*.43?.947:.988));
 }
 snowGeo.computeVertexNormals();
 const snowCap=new T.Mesh(snowGeo,roofSnow);
 snowCap.position.copy(mesh.position);snowCap.rotation.y=angle;snowCap.receiveShadow=true;
 snowRoofs.push(snowCap);scene.add(snowCap);
 for(let side of [-1,1]) for(let i=0;i<=divisions;i++){
  const f=i/divisions*2-1; const [xx,zz]=axis(x,z,angle,f*w/2,side*d/2);
  const eave=y+.33*Math.pow(Math.abs(f),6);
  part(colGeo,tilesLight,xx,eave+.014,zz,.16,.135,.16,angle,Math.PI/2);
  local(red,x,eave-.09,z,angle,f*w/2,side*(d/2-.096),w/divisions+.008,.115,.2);
  local(i%2?blue:gold,x,eave-.18,z,angle,f*w/2,side*(d/2-.135),.082,.075,.14);
 }
 if(!pyramid) local(tilesLight,x,y+rise+.07,z,angle,0,0,w*(1-hip),.19,.21);
 else col(gold,x,y+rise+.21,z,.23,.5);
}
function roundRoof(x,z,y,rx,rz,rise,inner=0){
 const profile=[],layers=14;
 for(let i=0;i<=layers;i++){
  const t=i/layers;
  profile.push(new T.Vector2(T.MathUtils.lerp(1,inner,t),rise*t*t));
 }
 const geometry=new T.LatheGeometry(profile,72);
 const canopy=new T.Mesh(geometry,tiles);
 canopy.position.set(x,y,z);canopy.scale.set(rx,1,rz);canopy.castShadow=true;canopy.receiveShadow=true;scene.add(canopy);
 const mantle=new T.Mesh(geometry,roofSnow);
 mantle.position.set(x,y+.058,z);mantle.scale.set(rx*.96,1,rz*.96);
 mantle.receiveShadow=true;snowRoofs.push(mantle);scene.add(mantle);
 for(let i=0;i<72;i++){
  const a=i*Math.PI/36,xx=x+rx*Math.sin(a),zz=z+rz*Math.cos(a);
  part(colGeo,tilesLight,xx,y+.019,zz,.14,.16,.14,a,Math.PI/2);
  box(i%2?blue:gold,xx,y-.09,zz,.071,.065,.112,a);
 }
}
function outlinedOpening(outline,width,height,depth,mat,x,y,z,angle){
 const outer=new T.Shape();
 outer.moveTo(-width/2,-height/2);outer.lineTo(width/2,-height/2);
 outer.lineTo(width/2,height/2);outer.lineTo(-width/2,height/2);outer.closePath();
 const cut=new T.Path();
 outline.forEach(([u,v],i)=>i?cut.lineTo(u,v):cut.moveTo(u,v));cut.closePath();
 outer.holes.push(cut);
 const mesh=new T.Mesh(new T.ExtrudeGeometry(outer,{depth,bevelEnabled:false}),mat);
 mesh.position.set(x,y,z);mesh.rotation.y=angle;mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
}
const blockers=[], groundObstacles=[], buildingDecks=[], walkSteps=[];
const [hallX,hallZ]=P(plan.buildings.find(b=>b[5]==='hanyuan')[1]);
const hanyuanSurface=(x,z)=>hanyuan.surface(x-hallX,z-hallZ);
const flagstone=paint(0xc5beae), pebblePaving=paint(0xc6bfb2);
const pavingCanvas=document.createElement('canvas');
pavingCanvas.width=pavingCanvas.height=256;
const pc=pavingCanvas.getContext('2d'), pavingNodes=[];
pc.fillStyle='#67645c';pc.fillRect(0,0,256,256);
for(let j=-1;j<6;j++)for(let i=-1;i<6;i++)pavingNodes.push([i*56+rnd()*30,j*54+rnd()*31]);
// Clip each flagstone against the neighboring stone centers.
for(const [x,z] of pavingNodes){
 let polygon=[[-5,-5],[261,-5],[261,261],[-5,261]];
 for(const [nx,nz] of pavingNodes){
  const dx=nx-x,dz=nz-z;
  if((dx===0&&dz===0)||Math.hypot(dx,dz)>116)continue;
  const signed=([px,pz])=>(px-x)*dx+(pz-z)*dz-(dx*dx+dz*dz)/2+72;
  const clipped=[];
  for(let i=0;i<polygon.length;i++){
   const a=polygon[i],b=polygon[(i+1)%polygon.length],av=signed(a),bv=signed(b);
   if(av<=0)clipped.push(a);
   if((av<=0)!==(bv<=0)){const t=av/(av-bv);clipped.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
  }
  polygon=clipped;
 }
 const tone=130+Math.floor(rnd()*71);
 pc.fillStyle=`rgb(${tone},${tone-3},${tone-8})`;
 pc.beginPath();polygon.forEach(([px,pz],i)=>i?pc.lineTo(px,pz):pc.moveTo(px,pz));pc.closePath();pc.fill();
}
flagstone.map=new T.CanvasTexture(pavingCanvas);flagstone.map.colorSpace=T.SRGBColorSpace;
flagstone.bumpMap=flagstone.map;flagstone.bumpScale=.023;
const pebbleCanvas=document.createElement('canvas');pebbleCanvas.width=pebbleCanvas.height=128;
const pebble=pebbleCanvas.getContext('2d');
pebble.fillStyle='#55514a';pebble.fillRect(0,0,128,128);
for(let i=0;i<2600;i++){
 const tone=90+Math.floor(rnd()*129);
 pebble.fillStyle=`rgb(${tone},${tone-4},${tone-9})`;
 pebble.beginPath();pebble.ellipse(rnd()*128,rnd()*128,1+rnd()*2,.7+rnd()*1.5,rnd()*Math.PI,0,Math.PI*2);pebble.fill();
}
pebblePaving.map=new T.CanvasTexture(pebbleCanvas);pebblePaving.map.colorSpace=T.SRGBColorSpace;
pebblePaving.bumpMap=pebblePaving.map;pebblePaving.bumpScale=.023;
const pavingMat=paint(0xb4ae9d), darkPaving=paint(0x9e998b);
pavingMat.map=stoneTexture;darkPaving.map=stoneTexture;
function lattice(x,z,a,u,v,y,w,h,color=trim,frame=windowRed){
 for(const edge of [-1,1]){
  local(frame,x,y+edge*h/2,z,a,u,v,w+.09,.072,.09);
  local(frame,x,y,z,a,u+edge*w/2,v,.072,h,.09);
 }
 for(const scale of [.33,.63,.88])for(const edge of [-1,1]){
  local(color,x,y+edge*h*scale/2,z,a,u,v,w*scale,.027,.047);
  local(color,x,y,z,a,u+edge*w*scale/2,v,.026,h*scale,.047);
 }
 for(const edge of [-1,1]){
  local(color,x,y,z,a,u+edge*w*.318,v,.026,h,.047);
  local(color,x,y+edge*h*.318,z,a,u,v,w,.027,.047);
 }
}
function beamDecoration(x,z,a,u,v,y,w){
 local(blue,x,y,z,a,u,v,w,.26,.082);
 local(gold,x,y+.102,z,a,u,v+Math.sign(v)*.043,w,.019,.017);
 local(gold,x,y-.102,z,a,u,v+Math.sign(v)*.043,w,.019,.017);
 lattice(x,z,a,u,v+Math.sign(v)*.058,y,w*.49,.135,gold,trim);
 for(const side of [-1,1])lattice(x,z,a,u+w*.36*side,v+Math.sign(v)*.058,y,w*.16,.15,trim,blue);
}
function sign(label,x,y,z,a,width){
 const c=document.createElement('canvas');c.width=512;c.height=128;const q=c.getContext('2d');q.fillStyle='#151c1c';q.fillRect(0,0,512,128);q.strokeStyle='#c3a56e';q.lineWidth=8;q.strokeRect(8,8,496,112);q.fillStyle='#eed7a0';q.textAlign='center';q.textBaseline='middle';q.font='65px serif';q.fillText(label,256,68);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 const m=new T.Mesh(new T.PlaneGeometry(width,width/4),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));m.position.set(x,y,z);m.rotation.y=a;scene.add(m);
}
function hall(name,px,w,d,angle,type='hall'){
 const [x,z]=P(px), open=['亭','round','pyramid'].includes(type), floors=type==='楼'?2:1, h=open?2.75:3.3, bays=w>10?5:w>6?3:2;
 local(stone,x,.01,z,angle,0,0,w+.55,.36,d+.65);local(white,x,.19,z,angle,0,0,w+.65,.15,d+.73);
 for(let f=0;f<floors;f++){
  const base=.27+f*2.57, ceiling=base+h;
  for(let side of [-1,1]) for(let i=0;i<=bays;i++){
   const u=w*(i/bays-.5); const [xx,zz]=axis(x,z,angle,u,side*d*.42);
   col(stone,xx,base+.12,zz,.5,.24);col(open?trim:red,xx,base+h/2,zz,.27,h);col(trim,xx,ceiling-.28,zz,.39,.41);
  }
  for(let side of [-1,1]){
   local(red,x,ceiling-.52,z,angle,0,side*d*.42,w+.18,.22,.23);
   local(trim,x,ceiling-.24,z,angle,0,side*d*.42,w+.24,.38,.24);
   for(let i=0;i<bays;i++){
    const u=w*((i+.5)/bays-.5), span=w/bays;
    beamDecoration(x,z,angle,u,side*d*.46,ceiling-.25,span*.91);
    if(open){
     lattice(x,z,angle,u,side*d*.425,ceiling-.65,span*.86,.25,blue);
     if(name!=='园门')lattice(x,z,angle,u,side*d*.425,base+.29,span*.86,.38,red,trim);
    }
   }
  }
  if(!open){
   local(white,x,base+1.38,z,angle,0,-d*.35,w*.94,2.7,.23);
   for(let side of [-1,1])local(brick,x,base+1.38,z,angle,side*w*.47,0,.25,2.7,d*.75);
   for(let i=0;i<bays;i++){
    const u=w*((i+.5)/bays-.5), span=w/bays*.86;
    const door=bays%2===1&&i===Math.floor(bays/2);
    local(dark,x,base+1.38,z,angle,u,d*.24,span,2.72,.10);
    local(door?red:brick,x,base+.28,z,angle,u,d*.31,span,.55,.12);
    for(const side of [-1,1]){
     const panel=u+side*span*.245;
     lattice(x,z,angle,panel,d*.33,base+1.47,span*.44,1.47,trim);
     lattice(x,z,angle,panel,d*.33,base+2.48,span*.44,.36,trim);
     local(gold,x,base+.62,z,angle,panel,d*.349,span*.43,.023,.025);
    }
    if(door)for(let k=0;k<3;k++)local(stone,x,.04-k*.075,z,angle,u,d*.53+k*.25,span+.48,.28,.45);
   }
  }
  if(type==='round')roundRoof(x,z,ceiling,(w+1.15)/2,(d+1.1)/2,.71,.57);
  else roof(x,z,angle,ceiling,w+1.15,d+1.1,type==='楼'?1.25:open?1.35:1.65,type==='pyramid',open?.29:.045);
  if(!f&&name){const [xx,zz]=axis(x,z,angle,0,d*.52+.18);sign(name,xx,ceiling-.51,zz,angle,Math.min(2.45,w*.4));}
 }
 if(type==='round'){
  const drumY=h+1.16;
  part(colGeo,red,x,drumY,z,w*.63,.46,d*.63);
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;
   lattice(x,z,a,0,d*.302,drumY,w*.17,.26);
  }
  roundRoof(x,z,drumY+.30,w*.43,d*.43,.92);
  col(stone,x,drumY+1.35,z,.34,.28);
  part(leafGeo,tilesLight,x,drumY+1.57,z,.21,.23,.21);
 }
 buildingDecks.push({x,z,a:angle,w:(w+.64)/2,d:(d+.72)/2});
 if(!open) blockers.push({x,z,a:angle,w:w*.47,d:d*.31,offset:-d*.055});
}
const buildings=plan.buildings.map(([name,point,width,depth,angle,type])=>
 [name,point,width*metres-1.15,depth*metres-1.1,angle,type]);
for(const b of buildings)if(b[5]!=='hanyuan')hall(...b);
const detailedHall=hanyuan.mount(T,{x:hallX,z:hallZ,angle:0,loader:photograph,onTexture:()=>{reflectionDirty=true;prologue.invalidate();},snowMaterial:roofSnow});
scene.add(detailedHall.root);snowRoofs.push(detailedHall.snow);
blockers.push({x:hallX,z:hallZ-.73,a:0,w:10.04,d:2.95});
for(const x of [-10,-6.45,-2.23,2.23,6.45,10])groundObstacles.push([hallX+x,hallZ+5,.22]);
for(const polygon of terraces)horizontal(shape(polygon),pavingMat,.204);

function stepFlight(start,end,width){
 const a=P(start),b=P(end),n=Math.max(3,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/.39));
 for(let i=0;i<n;i++){
  const p=a.map((v,j)=>T.MathUtils.lerp(v,b[j],i/n));
  const q=a.map((v,j)=>T.MathUtils.lerp(v,b[j],(i+1)/n));
  segment(stone,p,q,width*metres,.04+.01*i,.32+.02*i);
  walkSteps.push({a:p,b:q,width:width*metres/2,height:.20+.02*i});
 }
}
for(const [start,end,width] of plan.stairs)stepFlight(start,end,width);
function corridor(a,b,width,covered=false,bridgeDeck=false,story){
 const len=Math.hypot(b[0]-a[0],b[1]-a[1]), angle=Math.atan2(-(b[1]-a[1]),b[0]-a[0]); const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
 const lateral=width/2.85;
 segment(stone,a,b,width,.01,.31);
 local(stone,x,.18,z,angle,0,0,len+.06,.034,width-.045);
 const pavingRows=Math.max(1,Math.ceil(len/.51)), spacing=len/pavingRows;
 for(let j=0;j<pavingRows;j++)for(let k=-1;k<=1;k++){
  const u=-len/2+(j+.5)*spacing;
  const stagger=covered&&k!==0?.15*k:0;
  const start=Math.max(-len/2,u-spacing*.5+stagger),end=Math.min(len/2,u+spacing*.5+stagger);
  if(stagger<0&&j===pavingRows-1)local(pavingMat,x,.199,z,angle,len/2+stagger*.5,k*.91*lateral,-stagger-.011,.009,.895*lateral);
  if(stagger>0&&j===0)local(pavingMat,x,.199,z,angle,-len/2+stagger*.5,k*.91*lateral,stagger-.011,.009,.895*lateral);
  const mat=covered||bridgeDeck?((j+k+60)%7===0?darkPaving:pavingMat):k===0?pebblePaving:flagstone;
  local(mat,x,.199,z,angle,(start+end)/2,k*.91*lateral,end-start-.012,.009,.895*lateral);
  if(!covered&&!bridgeDeck&&k===0&&j%2===0)local(pavingMat,x,.211,z,angle,u,0,spacing*.96,.016,.61*lateral);
 }
 const count=Math.ceil(len/2.2);
 for(let i=0;i<=count;i++){
  const u=len*(i/count-.5);
  local(stone,x,.201,z,angle,u,0,.027,.008,width-.045);
  for(const side of [-1,1])if(covered){
   const [xx,zz]=axis(x,z,angle,u,side*1.24*lateral);
   col(stone,xx,.28,zz,.36,.25);col(trim,xx,1.55,zz,.16,2.55);
  }
 }
 if(covered){
  for(const side of [-1,1]) {
   local(trim,x,2.72,z,angle,0,side*1.24*lateral,len+.10,.24,.19);
   local(gold,x,2.62,z,angle,0,side*1.27*lateral,len+.10,.046,.17);
  }
  const pondSide=Math.hypot(...axis(x,z,angle,0,1))<Math.hypot(...axis(x,z,angle,0,-1))?1:-1;
  for(let i=0;i<count;i++){
   const u=len*((i+.5)/count-.5),span=len/count;
   const panel=friezePanels[(i+count-1)%friezePanels.length];
   const paintedWidth=Math.min(span*.96,panel.aspect*.26);
   for(const side of [-1,1]){
    const [outerX,outerZ]=axis(x,z,angle,u,side*(1.24*lateral+.098));
    const [innerX,innerZ]=axis(x,z,angle,u,side*(1.24*lateral-.098));
    part(panel.geometry,frieze,outerX,2.72,outerZ,paintedWidth,.224,1,angle+(side<0?Math.PI:0));
    part(panel.geometry,frieze,innerX,2.72,innerZ,paintedWidth,.224,1,angle+(side>0?Math.PI:0));
    if(story&&i===Math.floor(count/2)&&side===pondSide){
     const [ax,az]=axis(x,z,angle,u,side*(1.24*lateral-.129));
     const aspect=story===stories[0]?1.56:1.27;
     local(dark,x,2.65,z,angle,u,side*(1.24*lateral-.109),.565,.39,.025);
     part(artGeo,story,ax,2.65,az,.351*aspect,.351,1,angle+(side===1?Math.PI:0));
    }
    lattice(x,z,angle,u,side*1.24*lateral,2.44,span*.89,.24,blue);
   }
   lattice(x,z,angle,u,pondSide*1.24*lateral,.47,span*.89,.37,red);
   local(trim,x,.704,z,angle,u,pondSide*1.24*lateral,span,.10,.18);
  }
  roof(x,z,angle,2.89,len+.22,width+.67,.61,false,.025);
 }
}
for(const path of paths)if(!path.navOnly)for(let i=1;i<path.points.length;i++){
 const story=path.art===0?stories[i-1]:undefined;
 corridor(path.points[i-1],path.points[i],path.width,Boolean(path.roof),false,story);
}
const [bridgeStart,bridgeEnd]=bridge;
corridor(bridgeStart,bridgeEnd,bridgeWidth,false,true);
{
 const a=bridgeStart,b=bridgeEnd;
 const len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(len/1.46));
 const ang=Math.atan2(a[1]-b[1],b[0]-a[0]),x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
 const edge=bridgeWidth/2-.13;
 for(const side of [-1,1]){
  local(stone,x,.63,z,ang,0,side*edge,len+.08,.14,.14);
  for(let j=0;j<=n;j++){
   const u=len*(j/n-.5);
   local(stone,x,.54,z,ang,u,side*edge,.16,.72,.16);
   local(stone,x,.93,z,ang,u,side*edge,.195,.13,.191);
  }
  for(let j=0;j<n;j++){
   const span=len/n,[xx,zz]=axis(x,z,ang,span*(j+.5)-len/2,side*edge-.048);
   const hole=[[-.22,-.09],[.22,-.09],[.28,-.045],[.28,.045],[.22,.09],[-.22,.09],[-.28,.045],[-.28,-.045]].map(([u,v])=>[u*span,v]);
   outlinedOpening(hole,span-.13,.45,.095,stone,xx,.50,zz,ang);
  }
 }
}
function gateway(pos,a,scale=.74){
 const [x,z]=pos;
 for(const u of [-1.17*scale,1.17*scale]){
  local(stone,x,1.53,z,a,u,0,.28,2.75,.29);
  local(white,x,.27,z,a,u,0,.48,.34,.5);
 }
 local(stone,x,2.8,z,a,0,0,2.91*scale,.55,.39);
 local(stone,x,3.12,z,a,0,0,3.1*scale,.13,.64);
 for(let j=-5;j<=5;j++)local(j%2?stone:brick,x,3.24,z,a,j*.247*scale,0,.17*scale,.23,.68);
 local(stone,x,3.37,z,a,0,0,3.13*scale,.13,.8);
 roof(x,z,a,3.43,3.68*scale,1.45,.46,false,.085);
 for(const u of [-1.17*scale,1.17*scale])for(const side of [-1,1]){
  local(stone,x,.45,z,a,u,side*.19,.54,.18,.66);
  const [xx,zz]=axis(x,z,a,u,side*.315);
  part(colGeo,stone,xx,.72,zz,.40,.20,.40,a,Math.PI/2);
 }
 const c=document.createElement('canvas');c.width=384;c.height=72;
 const ink=c.getContext('2d');ink.fillStyle='#775049';ink.font='47px serif';
 ink.textAlign='center';ink.textBaseline='middle';ink.fillText('橋　魚　知',192,36);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 for(const side of [-1,1]){
  const [xx,zz]=axis(x,z,a,0,side*.199);
  const plaque=new T.Mesh(new T.PlaneGeometry(2.24*scale,.42),new T.MeshBasicMaterial({map:tex,transparent:true}));
  plaque.position.set(xx,2.8,zz);plaque.rotation.y=a+(side<0?Math.PI:0);scene.add(plaque);
 }
}
const bridgeBearing=Math.atan2(bridgeStart[1]-bridgeEnd[1],bridgeEnd[0]-bridgeStart[0]);
gateway(bridgeStart,bridgeBearing-Math.PI/2);
gateway(bridgeEnd,bridgeBearing-Math.PI/2);
const rockPositions=rockGeo.attributes.position;
for(let i=0;i<rockPositions.count;i++){
 const x=rockPositions.getX(i),y=rockPositions.getY(i),z=rockPositions.getZ(i);
 const fold=Math.sin(x*6.8+z*5.1+y*3.4)*Math.cos(y*8-z*2.9);
 const f=1+.22*fold+.09*Math.cos(y*22+z*7)+.07*Math.sin(z*12-x*7);
 rockPositions.setXYZ(i,x*f+.17*y,y*f+.11*Math.sin(x*3+z*4),z*f+.09*y);
}
rockGeo.computeVertexNormals();
const porousRock=new T.TorusGeometry(.65,.35,8,18), pores=porousRock.attributes.position;
for(let i=0;i<pores.count;i++){
 const x=pores.getX(i),y=pores.getY(i),z=pores.getZ(i), wave=1+.22*Math.sin(17*x+6*z)*Math.cos(13*y-5*z);
 pores.setXYZ(i,x*wave+.17*y,y*wave+.09*Math.sin(x*7),z*wave);
}
porousRock.computeVertexNormals();
const limestone=paint(0xb6ac96);
limestone.map=stoneTexture;limestone.bumpMap=stoneTexture;limestone.bumpScale=.13;
const bankSnow=paint(0xe5ebee);
function rockAt(x,z,s,y=-.09){
 part(rockGeo,limestone,x,y+s*.35,z,s*(.62+rnd()*.58),s*(.42+rnd()*.72),s*(.35+rnd()*.47),rnd()*6,rnd()*.7,rnd()*.7,new T.Color().setHSL(.08+rnd()*.07,.14,.55+rnd()*.30));
 if(s>.72){
  part(porousRock,limestone,x+s*.15,y+s*.69,z+s*.19,s*.65,s*.49,s*.44,rnd()*6,.28+rnd()*.54,rnd()*.66);
  part(rockGeo,limestone,x-s*.18,y+s*.98,z,s*.66,s*.15,s*.42,rnd()*6,.14,.07);
  part(rockGeo,bankSnow,x-s*.16,y+s*1.07,z,s*.41,s*.066,s*.26,rnd()*6);
 }
}
for(const polygon of waterBodies)for(let i=0;i<polygon.length;i++){
 const a=polygon[i],b=polygon[(i+1)%polygon.length];
 const count=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*(polygon===bank?1.42:1.08));
 for(let j=0;j<count;j++){
  const t=j/count,x=T.MathUtils.lerp(a[0],b[0],t),z=T.MathUtils.lerp(a[1],b[1],t);
  if(distRoute(x,z,bridge)<bridgeWidth*.57||terraces.some(p=>inside(x,z,p))||hanyuanSurface(x,z)!==undefined)continue;
  rockAt(x,z,.23+rnd()*.43,-.33);
 }
}
// Ground levels are illustrative; the ridge extents come from the supplied plan.
const distantHills=[[-71,-73,45,29,15],[-24,-93,45,37,23],[36,-84,38,40,12],[-118,-28,50,48,15],[-109,46,38,35,6],[77,-106,46,33,16]];
const tracedHills=plan.hills.map(([x,z,rx,rz,h])=>[...P([x,z]),rx*metres,rz*metres,h]);
function sceneryHeight(x,z){
 const boundary=Math.max(Math.abs(x)/65,-z/74,z/66);
 const shoulder=T.MathUtils.smoothstep(boundary,1,1.62);
 let height=0;
 for(const [cx,cz,rx,rz,h] of distantHills)height+=h*Math.exp(-(((x-cx)/rx)**2+((z-cz)/rz)**2));
 let localRelief=0;
 for(const [cx,cz,rx,rz,h] of tracedHills){
  const falloff=1-((x-cx)/rx)**2-((z-cz)/rz)**2;
  localRelief+=h*Math.max(0,falloff)**2;
 }
 if(localRelief>.02&&(isWater(x,z)||nearPath(x,z,1.5)))localRelief=0;
 return -.2+localRelief+shoulder*(height+.52*Math.sin(x*.22+z*.12)*Math.cos(z*.18));
}
const hillside=new T.PlaneGeometry(360,360,144,144);
hillside.rotateX(-Math.PI/2);
const terrainPoints=hillside.attributes.position;
for(let i=0;i<terrainPoints.count;i++){
 const x=terrainPoints.getX(i),z=terrainPoints.getZ(i);
 const waterEdge=waterBodies.some(polygon=>inside(x,z,polygon)||distRoute(x,z,[...polygon,polygon[0]])<2.8);
 terrainPoints.setY(i,waterEdge?-.76:sceneryHeight(x,z)-.035);
 hillside.attributes.uv.setXY(i,x,z);
}
hillside.computeVertexNormals();
const backdrop=new T.Mesh(hillside,groundMat);
backdrop.receiveShadow=true;scene.add(backdrop);
for(const [px,pz,rx,rz,size] of plan.rockGroups){
 const [cx,cz]=P([px,pz]);
 for(let i=0;i<28;i++){
  const a=i*2.4,r=Math.sqrt(rnd()),x=cx+Math.cos(a)*r*rx*metres,z=cz+Math.sin(a)*r*rz*metres;
  if(nearPath(x,z,.68)||isWater(x,z))continue;
  const scale=.44+rnd()*size;
  rockAt(x,z,scale,sceneryHeight(x,z)-.11);
  if(scale>.70)groundObstacles.push([x,z,scale*.44]);
 }
}

// Place solid-backed bays on the outer side of the covered walk.
function windowWall(a,b,firstPattern=0){
 const len=Math.hypot(b[0]-a[0],b[1]-a[1]),rot=Math.atan2(a[1]-b[1],b[0]-a[0]);
 const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
 local(brick,x,.49,z,rot,0,0,len,.61,.21);
 blockers.push({x,z,a:rot,w:len/2,d:.105});
 const oct=Array.from({length:8},(_,i)=>[Math.cos((i+.5)*Math.PI/4)*.56,Math.sin((i+.5)*Math.PI/4)*.51]);
 const patterns=[
  [[-.25,-.48],[.25,-.48],[.32,-.4],[.32,.4],[.25,.48],[-.25,.48],[-.32,.4],[-.32,-.4]],
  [[-.32,-.34],[0,-.23],[.32,-.34],[.57,.30],[.32,.42],[0,.47],[-.32,.42],[-.57,.30]],
  oct,
  [[-.43,-.46],[.43,-.46],[.50,-.39],[.50,.39],[.43,.46],[-.43,.46],[-.50,.39],[-.50,-.39]],
  Array.from({length:24},(_,i)=>[.49*Math.cos(i*Math.PI/12),.49*Math.sin(i*Math.PI/12)]),
  Array.from({length:28},(_,i)=>{const a=i*Math.PI/14,r=.45+.08*Math.cos(4*a);return [r*Math.cos(a),r*Math.sin(a)];})
 ];
 const n=Math.max(1,Math.round(len/2.25)),bay=len/n;
 for(let i=0;i<n;i++){
  const u=(i+.5)*bay-len/2,[xx,zz]=axis(x,z,rot,u,-.102);
  const outline=patterns[(firstPattern+i)%patterns.length].map(([px,py])=>[px*Math.min(1,bay/1.45),py]);
  outlinedOpening(outline,bay+.008,1.74,.203,white,xx,1.666,zz,rot);
  outline.forEach(([px,py],j)=>{
   const [nx,ny]=outline[(j+1)%outline.length];
   const [fx,fz]=axis(x,z,rot,u+(px+nx)/2,0);
   part(boxGeo,windowRed,fx,1.666+(py+ny)/2,fz,Math.hypot(nx-px,ny-py)+.045,.063,.253,rot,0,Math.atan2(ny-py,nx-px));
  });
 }
}
let windowPattern=0;
for(const path of paths)if(path.wall)for(let i=1;i<path.points.length;i++){
 const a=path.points[i-1],b=path.points[i];
 const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
 if(len<1.2)continue;
 const rot=Math.atan2(a[1]-b[1],b[0]-a[0]);
 const offset=path.width*.46*path.wall;
 const start=axis(...a,rot,.12,offset),end=axis(...b,rot,-.12,offset);
 windowWall(start,end,windowPattern);
 windowPattern+=Math.max(1,Math.round(len/2.25));
}
const bark=paint(0x695443), leaf=paint(0xffffff), distantLeaf=paint(0xffffff);
const distantBark=paint(0x6f5c49);
leaf.side=T.DoubleSide;
distantLeaf.side=T.DoubleSide;
const leafDetail=new T.IcosahedronGeometry(1,0), winterSnow=paint(0xe4e9e8), rush=paint(0x738556);
const springPads=paint(0x78934d), floatingPads=paint(0x88994f);
const padGeo=new T.CircleGeometry(1,21,.22,Math.PI*2-.44);padGeo.rotateX(-Math.PI/2);
const lotusLeaf=new T.BufferGeometry(), lotusVerts=[0,0,0], lotusTris=[];
const veins=28,rings=4;
for(let j=1;j<=rings;j++)for(let i=0;i<veins;i++){
 const a=i/veins*Math.PI*2,t=j/rings,r=t*(1+.055*Math.cos(a*7)+.034*Math.sin(a*11));
 lotusVerts.push(Math.cos(a)*r,t*t*(.24+.12*Math.cos(a*7)) - .06*t,Math.sin(a)*r);
}
for(let i=0;i<veins;i++){
 const n=(i+1)%veins;lotusTris.push(0,1+n,1+i);
 for(let j=0;j<rings-1;j++){const a=1+j*veins+i,b=1+j*veins+n;lotusTris.push(a,b,a+veins,b,b+veins,a+veins);}
}
lotusLeaf.setAttribute('position',new T.Float32BufferAttribute(lotusVerts,3));
lotusLeaf.setIndex(lotusTris);lotusLeaf.computeVertexNormals();
function branch(a,b,width,mat=bark){
 const start=new T.Vector3(...a),end=new T.Vector3(...b);
 const midpoint=start.clone().add(end).multiplyScalar(.5);
 temp.position.copy(midpoint);temp.scale.set(width,start.distanceTo(end),width);
 temp.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize());temp.updateMatrix();
 const id=colGeo.uuid+mat.uuid;
 if(!batches.has(id))batches.set(id,{geo:colGeo,mat,items:[]});
 batches.get(id).items.push([temp.matrix.clone(),null]);
}
function treeGeometry([positionData,indexData]){
 const bytes=data=>Uint8Array.from(atob(data),value=>value.charCodeAt(0)).buffer;
 const values=new Int16Array(bytes(positionData));
 const indices=new Uint16Array(bytes(indexData));
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(Float32Array.from(values,v=>v/24000),3));
 geometry.setIndex(new T.BufferAttribute(indices,1));
 geometry.computeVertexNormals();
 geometry.computeBoundingSphere();
 geometry.userData.treeSource='OBJ.obj';
 return geometry;
}
const treeModels=treeAssets.models.map(model=>({
 near:model.near.map(treeGeometry),far:model.far.map(treeGeometry),
}));
function placeTree(x,z,h,tier,id){
 const model=treeModels[id%treeModels.length][tier];
 const y=sceneryHeight(x,z), detail=tier==='near';
 const rotation=id*2.39996323;
 const tint=new T.Color().setScalar(.76+(id%5)*.055);
 part(model[0],detail?bark:distantBark,x,y,z,h,h,h,rotation);
 part(model[1],detail?leaf:distantLeaf,x,y,z,h,h,h,rotation,0,0,tint);
 if(detail||Math.hypot(x,z)<122)groundObstacles.push([x,z,detail?.115+h*.018:h*.017]);
}
for(let i=0;i<treeAssets.forest.length;i+=3){
 const [x,z,height]=treeAssets.forest.slice(i,i+3);
 placeTree(x,z,height,'far',i/3);
}
plan.trees.forEach(([px,pz,height],i)=>{
 const [x,z]=P([px,pz]);
 if(!isWater(x,z)&&!nearPath(x,z,-.12)&&hanyuanSurface(x,z)===undefined)placeTree(x,z,height,'near',i);
});
// Keep the other plants on their existing deterministic layout.
seed=treeAssets.groundCoverSeed;
const lotus=paint(0x83ae6a),pink=paint(0xd48a9b),petal=new T.SphereGeometry(1,8,5),spentLotus=paint(0x796744), lotusCenter=paint(0xc3a45d);
lotus.side=T.DoubleSide;
for(let i=0;i<920;i++){
 const patches=plan.lotusBeds;
 const [cx,cz,sx,sz]=patches[i%patches.length], a=rnd()*6.283,r=Math.sqrt(rnd());
 const [x,z]=P([cx+Math.cos(a)*r*sx,cz+Math.sin(a)*r*sz]);
 if(!inside(x,z,bank)||distRoute(x,z,bridge)<bridgeWidth*.64||terraces.some(p=>inside(x,z,p))||hanyuanSurface(x,z)!==undefined)continue;
 if(i%8===0)part(padGeo,springPads,x,-.411,z,.17+rnd()*.22,1,.17+rnd()*.22,rnd()*6.28);
 if(i%3===0){
  part(padGeo,floatingPads,x,-.415,z,.22+rnd()*.32,1,.22+rnd()*.32,rnd()*6.28);
  continue;
 }
 if(i%3===1){
  const height=.18+rnd()*.67;branch([x,-.43,z],[x+.12,height-.43,z-.08],.017,spentLotus);
  part(leafDetail,spentLotus,x+.12,height-.43,z-.08,.10,.054,.085,rnd()*6,.32);
 }
 const s=.24+rnd()*.40,y=-.28+rnd()*.71;
 const tint=new T.Color().setHSL(.19+rnd()*.12,.41,.39+rnd()*.20);
 part(lotusLeaf,lotus,x,y,z,s,s,s*.93,rnd()*6,(rnd()-.5)*.85,(rnd()-.5)*.52,tint);
 if(y>-.39)col(lotus,x,(y-.43)/2,z,.026,y+.43);
 if(rnd()<.043){
  for(let j=0;j<6;j++){const t=j*Math.PI/3;part(petal,pink,x+Math.cos(t)*.075,y+.16,z+Math.sin(t)*.075,.081,.102,.05,-t,0,-.64);}
  part(petal,lotusCenter,x,y+.2,z,.045,.045,.045);
 }
}
for(let i=0;i<1650;i++){
 const [bx,bz]=bank[i%bank.length],x=bx+(rnd()-.5)*8,z=bz+(rnd()-.5)*8;
 if(isWater(x,z)||nearPath(x,z,.25))continue;
 const t=.12+rnd()*.35;
 part(leafDetail,rush,x,-.09,z,t,.16+t*.54,t*.55,rnd()*6,.2,.2);
 if(i%3===0)part(leafDetail,winterSnow,x,-.16,z,t*1.7,.065,t*1.4,rnd()*6);
}
const meshesByMaterial=new Map();
for(const {geo,mat,items} of batches.values()){
 const mesh=new T.InstancedMesh(geo,mat,items.length);
 items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);if(color)mesh.setColorAt(i,color);});
 mesh.castShadow=![lotus,floatingPads,springPads,winterSnow,bankSnow,rush,distantLeaf,distantBark,frieze].includes(mat);mesh.receiveShadow=true;scene.add(mesh);
 if(!meshesByMaterial.has(mat))meshesByMaterial.set(mat,[]);meshesByMaterial.get(mat).push(mesh);
}
const seasons=[
 {name:'春 · 新叶初绽',sky:0xd4dfd9,ground:0xb3be91,canopy:0xb2cb80,far:0xafd189,water:[.18,.30,.25]},
 {name:'夏 · 荷塘浓荫',sky:0xb9cbc6,ground:0xb6c198,canopy:0x77945f,far:0x8d9a74,water:[.12,.24,.19]},
 {name:'秋 · 疏叶斜照',sky:0xdcd4c3,ground:0xcbb080,canopy:0xe3a869,far:0xd5a173,water:[.20,.25,.19]},
 {name:'冬 · 雪覆廊檐',sky:0xc8d0d3,ground:0xdbe5e9,canopy:0xabb0a2,far:0xa5a591,water:[.37,.47,.51]}
];
let currentSeason=1,lightTime=0,shadowTime=-1;
const canMoveLight=!matchMedia('(prefers-reduced-motion: reduce)').matches;
function illuminate(){
 const next=daylight.sample(canMoveLight?lightTime:0,currentSeason);
 sun.color.setHex(next.color);sun.position.set(...next.position);sun.intensity=next.power;
 water.material.uniforms.sunDirection.value.copy(sun.position).normalize();
 water.material.uniforms.sunlight.value.copy(sun.color).multiplyScalar(next.power/2.4);
}

const seasonButtons=[...document.querySelectorAll('[data-season]')];
function showMaterial(mat,visible){for(const mesh of meshesByMaterial.get(mat)??[])mesh.visible=visible;}
function applySeason(index){
 const s=seasons[index],winter=index===3;
 scene.background.setHex(s.sky);scene.fog.color.copy(scene.background);
 currentSeason=index;illuminate();
 distantLeaf.color.setHex(s.far);
 showMaterial(distantLeaf,!winter);
 hemi.color.setHex(winter?0xddebff:0xfff1df);
 leaf.color.setHex(s.canopy);
 groundMat.color.setHex(s.ground);groundMat.map=winter?null:grassTex;groundMat.needsUpdate=true;
 tiles.color.setHex(0x817e72);
 for(const cap of snowRoofs)cap.visible=winter;
 stone.color.setHex(0xb5ac95);earth.color.setHex(winter?0xb8c8ca:0x6d7950);
 rush.color.setHex(index===2?0xa78f58:0x738556);
 showMaterial(leaf,!winter);showMaterial(rush,!winter);
 for(const mat of [lotus,pink,lotusCenter])showMaterial(mat,index===1);
 showMaterial(floatingPads,index===1);showMaterial(springPads,index===0);
 showMaterial(bankSnow,winter);showMaterial(spentLotus,index===2);showMaterial(winterSnow,winter);
 water.material.uniforms.tint.value.setRGB(...s.water);water.material.uniforms.ice.value=winter?.83:0;
 $('season-note').textContent=s.name;document.documentElement.dataset.season=index;
 seasonButtons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
 renderer.shadowMap.needsUpdate=true;reflectionDirty=true;
}
seasonButtons.forEach((button,i)=>button.addEventListener('click',()=>applySeason(i)));
applySeason(1);
const stops=plan.stops;
stops.forEach(o=>{$('spots').add(new Option(o.n,o.n));});
const state={x:0,y:1.77,z:0,yaw:0,pitch:0,overview:false,drag:false,focused:''}, keys=new Set();
function aimAt(x,z){state.yaw=Math.atan2(state.x-x,state.z-z);state.pitch=-.055;}
function jump(index){
 const stop=stops[index];[state.x,state.z]=P(stop.p);aimAt(...P(stop.to));state.pitch=stop.pitch??state.pitch;state.overview=false;
 state.y=(floorAt(state.x,state.z)??-.2)+1.565;
 $('overview').setAttribute('aria-pressed','false');$('spots').selectedIndex=index;manualCamera();
}
function manualCamera(){
 camera.position.set(state.x,state.y,state.z);camera.rotation.set(state.pitch,state.yaw,0,'YXZ');
}
function inBox(x,z,b,margin=0){
 const dx=x-b.x,dz=z-b.z,c=Math.cos(b.a),s=Math.sin(b.a);
 return Math.abs(dx*c-dz*s)<b.w+margin&&Math.abs(dx*s+dz*c-(b.offset??0))<b.d+margin;
}
function terrainFloor(x,z){
 if(Math.abs(x)>=180||Math.abs(z)>=180)return -.2;
 const ix=(x+180)/2.5,iz=(z+180)/2.5,column=Math.floor(ix),row=Math.floor(iz);
 const u=ix-column,v=iz-row,k=row*145+column;
 const a=terrainPoints.getY(k),b=terrainPoints.getY(k+145),d=terrainPoints.getY(k+1);
 const y=u+v<=1?a+(d-a)*u+(b-a)*v:
  terrainPoints.getY(k+146)*(u+v-1)+d*(1-v)+b*(1-u);
 return Math.max(-.2,y);
}
const playerRadius=.18;
function floorAt(x,z){
 if(Math.abs(x)>=235-playerRadius||Math.abs(z)>=235-playerRadius)return null;
 const hall=hanyuanSurface(x,z);
 if(hall!==undefined)return hall;
 if(distRoute(x,z,bridge)<bridgeWidth*.50-playerRadius)return .205;
 if(terraces.some(p=>inside(x,z,p)))return .205;
 if(isWater(x,z))return null;
 let result=terrainFloor(x,z);
 for(const step of walkSteps)if(distance(x,z,step.a,step.b)<step.width-.04)result=Math.max(result,step.height);
 if(nearPath(x,z,0))result=Math.max(result,.205);
 if(buildingDecks.some(deck=>inBox(x,z,deck)))result=Math.max(result,.265);
 return result;
}
function walkable(x,z,previousHeight){
 const floor=floorAt(x,z);
 if(floor===null||(previousHeight!==undefined&&Math.abs(floor-previousHeight)>.50))return false;
 if(hanyuan.railBlocked(x-hallX,z-hallZ,playerRadius))return false;
 if(blockers.some(b=>inBox(x,z,b,playerRadius)))return false;
 return !groundObstacles.some(([u,v,r])=>(x-u)**2+(z-v)**2<(r+playerRadius)**2);
}
function walk(dx,dz){
 const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.16));
 for(let i=0;i<count;i++){
  let height=floorAt(state.x,state.z);
  if(walkable(state.x+dx/count,state.z,height))state.x+=dx/count;
  height=floorAt(state.x,state.z);
  if(walkable(state.x,state.z+dz/count,height))state.z+=dz/count;
 }
}
function look(dx,dy){state.yaw-=dx*.003;state.pitch=T.MathUtils.clamp(state.pitch-dy*.003,-1.35,1.35);}
let dragPoint=null;
world.addEventListener('pointerdown',e=>{
 if(e.button!==0||state.overview||prologue.active||dragPoint)return;
 state.drag=true;dragPoint={id:e.pointerId,x:e.clientX,y:e.clientY};world.setPointerCapture(e.pointerId);
});
world.addEventListener('pointermove',e=>{
 if(!state.drag||e.pointerId!==dragPoint?.id||document.pointerLockElement===world||prologue.active)return;
 look(e.clientX-dragPoint.x,e.clientY-dragPoint.y);
 dragPoint.x=e.clientX;dragPoint.y=e.clientY;
});
const endDrag=()=>{state.drag=false;dragPoint=null;};
world.addEventListener('lostpointercapture',endDrag);
document.addEventListener('mousemove',e=>{if(!state.overview&&!prologue.active&&document.pointerLockElement===world)look(e.movementX,e.movementY);});
for(const button of document.querySelectorAll('[data-walk]')){
 button.addEventListener('pointerdown',e=>{
  if(prologue.active||state.overview)return;
  button.setPointerCapture(e.pointerId);keys.add(button.dataset.walk);
 });
 button.addEventListener('lostpointercapture',()=>keys.delete(button.dataset.walk));
}
$('lock').onclick=async()=>{if(state.overview){state.overview=false;$('overview').setAttribute('aria-pressed','false');}try{if(document.pointerLockElement===world)document.exitPointerLock();else await world.requestPointerLock();}catch{$('error').textContent='当前浏览器环境限制鼠标锁定，可按住画面拖动转向。';setTimeout(()=>$('error').textContent='',4200);}};
document.addEventListener('pointerlockchange',()=>{const locked=document.pointerLockElement===world;document.body.classList.toggle('locked',locked);$('lock').textContent=locked?'释放鼠标':'鼠标漫游';keys.clear();});
$('overview').onclick=()=>{if(document.pointerLockElement)document.exitPointerLock();state.overview=!state.overview;keys.clear();$('overview').setAttribute('aria-pressed',String(state.overview));};
$('reset').onclick=()=>jump(1);$('spots').onchange=e=>{jump(e.target.selectedIndex);e.target.blur();};
$('info').onclick=()=>{$('help').hidden=false;keys.clear();$('close').focus();};
$('close').onclick=()=>{$('help').hidden=true;$('info').focus();};
const shuquNear=$('shuqu-near'), shuquIndex=stops.findIndex(stop=>stop.n==='湛清轩');
const [shuquX,shuquZ]=P(stops[shuquIndex].p);
function byShuqu(){return !state.overview&&Math.hypot(state.x-shuquX,state.z-shuquZ)<7;}
$('shuqu').addEventListener('garden:open-dialog',e=>{
 if(e.detail?.travel)jump(shuquIndex);
});
const gardenDialogs=['paintings','plan-comparison','lattice-reference','shuqu'].map($);
for(const dialog of gardenDialogs){
 dialog.addEventListener('close',()=>keys.clear());
 dialog.addEventListener('garden:open-dialog',()=>{
  keys.clear();endDrag();if(document.pointerLockElement)document.exitPointerLock();
 });
}
document.addEventListener('keydown',e=>{
 if(e.code==='Escape'&&!$('help').hidden){$('close').click();return;}
 if(prologue.active||!$('help').hidden||gardenDialogs.some(dialog=>dialog.open)||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
 if(e.code==='KeyE'&&!e.repeat&&byShuqu()){e.preventDefault();shuquNear.click();return;}
 if(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight'].includes(e.code)){e.preventDefault();keys.add(e.code);}
});
document.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();endDrag();});
const map=$('map'),m=map.getContext('2d');
const [mapX,mapZ]=P([59,-20]), mapScale=(map.height-20)/(765*metres);
const mx=x=>(x-mapX)*mapScale+31,my=z=>(z-mapZ)*mapScale;
function line(points){m.beginPath();points.forEach(([x,z],i)=>i?m.lineTo(mx(x),my(z)):m.moveTo(mx(x),my(z)));}
function drawMap(){
 m.clearRect(0,0,map.width,map.height);
 for(const polygon of waterBodies){
  line(polygon);m.closePath();m.fillStyle='#3c665c';m.fill();m.strokeStyle='#70968a';m.lineWidth=1.2;m.stroke();
 }
 for(const path of paths){
  m.strokeStyle=path.roof?'#dfc79be0':'#e0c9a17d';m.lineWidth=path.roof?2.5:1.8;
  line(path.points);m.stroke();
 }
 m.strokeStyle='#eee2c8';m.lineWidth=3.2;line(bridge);m.stroke();
 for(const [,point,w,d,angle] of plan.buildings){
  const [x,z]=P(point);m.save();m.translate(mx(x),my(z));m.rotate(-angle);m.fillStyle='#c9ad7b';
  const width=w*metres*mapScale,depth=d*metres*mapScale;
  m.fillRect(-width/2,-depth/2,width,depth);m.restore();
 }
 m.fillStyle='#d4e0d0';m.font='18px sans-serif';m.fillText('↑ 北',352,25);
 const [sx,sz]=P([643,720]);m.lineWidth=1.4;m.beginPath();m.moveTo(mx(sx),my(sz));m.lineTo(mx(sx+20),my(sz));m.stroke();
 m.font='13px sans-serif';m.fillText('20 m',mx(sx),my(sz)-5);
 for(const stop of stops){const [x,z]=P(stop.p);m.beginPath();m.arc(mx(x),my(z),2.8,0,6.28);m.fillStyle='#efe2c2';m.fill();}
 const x=mx(state.x),y=my(state.z);m.save();m.translate(x,y);m.rotate(-state.yaw);m.fillStyle='#f7c47a';m.beginPath();m.moveTo(0,-14);m.lineTo(6,5);m.lineTo(-6,5);m.closePath();m.fill();m.restore();
}
let viewportWidth=0, viewportHeight=0;
function resize(){
 const width=world.clientWidth,height=world.clientHeight;
 if(width===viewportWidth&&height===viewportHeight)return;
 viewportWidth=width;viewportHeight=height;
 camera.aspect=width/Math.max(1,height);
 camera.updateProjectionMatrix();
 renderer.setSize(width,height,false);
 reflectionDirty=true;
}
function fieldOfView(value){
 if(camera.fov===value)return;
 camera.fov=value;camera.updateProjectionMatrix();
}
function entryFraming(crop){
 if(!crop||crop.scale===1){
  if(camera.view?.enabled)camera.clearViewOffset();
  return;
 }
 const w=Math.max(1,viewportWidth),h=Math.max(1,viewportHeight);
 const inset=(1-crop.scale)/2;
 camera.setViewOffset(w,h,w*(inset+crop.x),h*(inset+crop.y),w*crop.scale,h*crop.scale);
}
resize();jump(1);
$('replay-scroll').onclick=()=>{
 if(document.pointerLockElement===world)document.exitPointerLock();
 keys.clear();endDrag();jump(1);reflectionDirty=true;prologue.replay();
};
let prev=0,lastMap=0,lastReflection=0,frame=0;
function animate(ms){
 if(prologue.fallback)return;
 try {renderFrame(ms);}
 catch(error){console.warn('Garden frame could not render.',error);prologue.useStill();return;}
 requestAnimationFrame(animate);
}
function renderFrame(ms){
 const dt=Math.min(.10,(ms-(prev||ms))/1000);prev=ms;
 if(prologue.active&&!prologue.needsFrame&&!prologue.moving)return;
 resize();
 const walkFov=camera.aspect<.8?68:62;
 if(prologue.active){
  const shot=rail.pose(prologue.progress);
  fieldOfView(shot.fov +(walkFov-62)*prologue.expansion);
  entryFraming(shot.crop);
  camera.position.set(...shot.eye);camera.lookAt(...shot.target);
  scene.fog.density=.00168+prologue.progress*.00332;
 }else if(state.overview){
  entryFraming();
  fieldOfView(walkFov);
  scene.fog.density=.0017;
  camera.position.set(-73,94,84);camera.lookAt(1,0,-4);
 }else{
  entryFraming();
  fieldOfView(walkFov);
  scene.fog.density=.005;
  const forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS')), right=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  if(!prologue.active&&(forward||right)){
   const speed=(keys.has('ShiftLeft')||keys.has('ShiftRight')?5.7:3.05)*dt/Math.hypot(forward,right);
   const dx=(right*Math.cos(state.yaw)-forward*Math.sin(state.yaw))*speed,dz=(-right*Math.sin(state.yaw)-forward*Math.cos(state.yaw))*speed;
   walk(dx,dz);
  }
  const eye=(floorAt(state.x,state.z)??-.2)+1.565;
  state.y=T.MathUtils.lerp(state.y,eye,1-Math.exp(-dt*15));
  manualCamera();
 }
 if(!prologue.active&&(ms-lastMap>72||frame===0)){
  drawMap();lastMap=ms;shuquNear.hidden=!byShuqu();
  const near=stops.map(o=>{const [x,z]=P(o.p);return [o,Math.hypot(x-state.x,z-state.z)];}).sort((a,b)=>a[1]-b[1])[0][0];
  if(state.focused!==near.n){state.focused=near.n;$('place').textContent=near.n;$('desc').textContent=near.d;$('spots').value=near.n;}
 }
 if(frame===0){renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;}
 lightTime=prologue.active?prologue.progress*rail.duration/1000:lightTime+dt;
 if(canMoveLight&&Math.abs(lightTime-shadowTime)>.32){
  illuminate();renderer.shadowMap.needsUpdate=true;reflectionDirty=true;shadowTime=lightTime;
 }
 water.material.uniforms.time.value=prologue.active?prologue.progress*rail.duration/1000:ms/1000;
 if(reflectionDirty||frame===0||ms-lastReflection>(touchScreen?150:95)){reflect();lastReflection=ms;reflectionDirty=false;}
 renderer.render(scene,camera);frame++;
 if(prologue.needsFrame)prologue.frameReady();
 document.documentElement.dataset.ready='true';
 document.documentElement.dataset.player=[state.x.toFixed(3),state.z.toFixed(3),state.yaw.toFixed(3)].join(',');
}
requestAnimationFrame(animate);
}
})();
