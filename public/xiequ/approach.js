'use strict';

// The preview and the live camera use the same site coordinates.
(function publish(root) {
  const plan = typeof module === 'object' && module.exports ? require('./plan.js') : root.gardenPlan;
  const duration = 6600;
  const aspect = 3 / 2;
  const [gx,gz] = plan.project(plan.gate.approach);
  const [ex,ez] = plan.project(plan.gate.lookAt);
  const gate = [gx,1.77,gz];
  const toGate = [ex,gate[1] + Math.tan(-.055) * Math.hypot(ex-gx,ez-gz),ez];
  const eye = [[-76.318,25.890,52.168],[-76,13.4,40],[-61.9,4.3,25.8],gate];
  const gaze = [[-14.273,1.5,11.230],[-22,1.5,20],[-31,2.5,24],toGate];
  const crop = {scale:.938,x:-.017,y:-.0305};

  function bezier(points,t) {
    const a = 1 - t;
    return points[0].map((v,i) => a ** 3 * v + 3 * a * a * t * points[1][i] +
      3 * a * t * t * points[2][i] + t ** 3 * points[3][i]);
  }

  function pose(progress) {
    const t = Math.min(1,Math.max(0,progress));
    const pace = t*t*(3-2*t);
    const match = 1-pace;
    return {
      eye:bezier(eye,pace),
      target:bezier(gaze,pace),
      fov:47.651+(62-47.651)*pace,
      crop:{scale:1-(1-crop.scale)*match,x:crop.x*match,y:crop.y*match},
    };
  }

  const [a,b] = plan.bridge.points.map(plan.project);
  const bridge = [(a[0]+b[0])/2,.78,(a[1]+b[1])/2];
  const subtract=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
  const normalize=v=>v.map(x=>x/Math.hypot(...v));

  function bridgePosition() {
    const start=pose(0);
    const forward=normalize(subtract(start.target,start.eye));
    const right=normalize(cross(forward,[0,1,0]));
    const up=cross(right,forward);
    const subject=subtract(bridge,start.eye);
    const depth=dot(subject,forward)*Math.tan(start.fov*Math.PI/360);
    return [
      50+(50*dot(subject,right)/(depth*aspect)-100*start.crop.x)/start.crop.scale,
      50+(-50*dot(subject,up)/depth-100*start.crop.y)/start.crop.scale,
    ];
  }

  const path={duration,aspect,pose,bridgePosition};
  if (typeof module === 'object' && module.exports) module.exports=path;
  else root.gardenApproach=path;
})(typeof window === 'object' ? window : null);
