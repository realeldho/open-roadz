import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game-canvas');
const loading = $('loading-message');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const clock = new THREE.Timer();
clock.connect(document);
const menuScene = new THREE.Scene();
menuScene.background = new THREE.Color(0x111b20);
menuScene.fog = new THREE.Fog(0x111b20, 35, 180);
const gameScene = new THREE.Scene();
gameScene.background = new THREE.Color(0x9eb7bd);
gameScene.fog = new THREE.Fog(0x9eb7bd, 450, 1600);
const garageScene = new THREE.Scene();
garageScene.background = new THREE.Color(0x17242a);
const menuCamera = new THREE.PerspectiveCamera(48, 1, .1, 500);
menuCamera.position.set(10, 7, 14);
const gameCamera = new THREE.PerspectiveCamera(65, 1, .1, 2400);
const garageCamera = new THREE.PerspectiveCamera(38, 1, .1, 100);
let currentView = 'menu';
let currentScreen = 'main-menu';
let chosenCarIndex = 0;
let browseCarIndex = 0;
let showcaseCar = null;
let playerCar = null;
let worldReady = false;
let isDriving = false;
let isPaused = false;
let speed = 0;
let heading = 0;
let steerInput = 0;
let throttleInput = 0;
let brakeInput = 0;
let handbrake = false;
let lastLocation = 'OPEN ROAD';
let cameraTarget = new THREE.Vector3();
let cameraLook = new THREE.Vector3();
const keysDown = new Set();
const touchActions = new Set();
let sessionPeer = null;
let sessionRole = 'none';
let sessionCode = '';
let sessionConnections = new Map();
let remotePlayers = new Map();
let allowNewPlayers = true;
let maxSessionPlayers = 4;
let networkTick = 0;
let sessionName = '';
let lastSessionFocus = null;
let worldColliders = [];
let roadZones = [];
let surfaceZones = [];
let mountainSpec = null;
let lateralSpeed = 0;
let manualGear = 1;
const MAX_FORWARD_GEAR = 6;

const vehicleData = [
  {name:'Nissan GT-R',type:'SPORTS COUPÉ',color:0x2c70bd,top:315,accel:82,handling:78,braking:83,grip:86,drive:'AWD',weight:'1,740 KG',desc:'A heavy-hitting all-wheel-drive performance coupé. Strong launch, confident grip and high-speed stability.',shape:'coupe'},
  {name:'Toyota Supra',type:'SPORTS COUPÉ',color:0xe2a22e,top:280,accel:76,handling:84,braking:78,grip:82,drive:'RWD',weight:'1,520 KG',desc:'A balanced rear-wheel-drive sports car with responsive steering and playful cornering.',shape:'coupe'},
  {name:'Porsche 911 Carrera',type:'SPORTS CAR',color:0xe8e4d8,top:293,accel:81,handling:91,braking:91,grip:92,drive:'RWD',weight:'1,505 KG',desc:'A precision-focused sports car with excellent braking and sharp road manners.',shape:'classic'},
  {name:'BMW M3',type:'SPORT SEDAN',color:0x397c60,top:290,accel:78,handling:82,braking:84,grip:85,drive:'RWD',weight:'1,730 KG',desc:'A practical performance sedan with a strong engine and composed handling.',shape:'sedan'},
  {name:'Ford Mustang GT',type:'MUSCLE CAR',color:0xb52f32,top:250,accel:80,handling:68,braking:73,grip:74,drive:'RWD',weight:'1,780 KG',desc:'A powerful front-engine muscle car. Big straight-line pace, with a heavier feel through tight bends.',shape:'muscle'},
  {name:'Lamborghini Huracán',type:'SUPERCAR',color:0xc9d72e,top:325,accel:94,handling:90,braking:90,grip:94,drive:'AWD',weight:'1,422 KG',desc:'A low, exotic supercar with explosive acceleration, high grip and serious circuit pace.',shape:'super'},
  {name:'Mercedes-AMG GT',type:'GRAND TOURER',color:0x6b8790,top:310,accel:86,handling:82,braking:88,grip:87,drive:'RWD',weight:'1,685 KG',desc:'A front-engine grand tourer combining strong power with stable high-speed handling.',shape:'coupe'},
  {name:'Jeep Wrangler',type:'OFF-ROAD SUV',color:0x8b9a66,top:180,accel:55,handling:58,braking:62,grip:89,drive:'4WD',weight:'2,050 KG',desc:'A rugged off-road 4x4 with a slower top speed but useful grip for dirt trails.',shape:'offroad'},
  {name:'Subaru WRX STI',type:'RALLY SEDAN',color:0x3159a2,top:255,accel:76,handling:82,braking:79,grip:91,drive:'AWD',weight:'1,545 KG',desc:'A rally-inspired all-wheel-drive sedan that feels at home on mixed surfaces.',shape:'sedan'},
  {name:'Mazda MX-5',type:'LIGHTWEIGHT ROADSTER',color:0xc94b32,top:215,accel:64,handling:93,braking:82,grip:79,drive:'RWD',weight:'1,060 KG',desc:'A lightweight roadster built around agility, balance and rewarding low-speed corners.',shape:'roadster'}
];
const defaultBindings = {accelerate:'W',brake:'S',left:'A',right:'D',handbrake:'SPACE',cameraLock:'CTRL'};
let bindings = {...defaultBindings};
let settings = {sensitivity:65,camera:70,cameraSensitivity:65,assist:true,auto:true,units:'kmh',minimap:true};
let waitingForBinding = null;
let settingsReturnScreen='main-menu';
// Third-person free-look camera state.
let cameraYaw=0,cameraPitch=-0.16,cameraRightMouseHeld=false,cameraPointerActive=false,cameraLastPointerX=0,cameraLastPointerY=0,cameraLocked=false;
const CAMERA_PITCH_MIN=-0.95,CAMERA_PITCH_MAX=0.52;
let pointerLockActive=false;
const cameraMouseSensitivity=()=>0.0007+(settings.cameraSensitivity/100)*0.006;

function mat(color, roughness=.8, metalness=0){return new THREE.MeshStandardMaterial({color,roughness,metalness});}
function box(parent, w,h,d, material, x,y,z, cast=true){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=true;parent.add(m);return m;}
function addLights(scene, ambient=0x9cabb0){scene.add(new THREE.HemisphereLight(0xddeaff,0x65704d,2.0));const sun=new THREE.DirectionalLight(0xffe8c5,2.2);sun.position.set(-350,650,-220);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-700;sun.shadow.camera.right=700;sun.shadow.camera.top=700;sun.shadow.camera.bottom=-700;scene.add(sun);}
addLights(menuScene);addLights(gameScene);addLights(garageScene);

function makeLoft(parent, stations, material){
  const ringSize=8, vertices=[], indices=[];
  for(const st of stations){
    const w=st.w, bottom=st.bottom??.34, shoulder=st.shoulder??.72, top=st.top;
    const ring=[[-w*.82,bottom],[-w,bottom+.18],[-w,shoulder],[-w*.78,top],[w*.78,top],[w,shoulder],[w,bottom+.18],[w*.82,bottom]];
    for(const [x,y] of ring)vertices.push(x,y,st.z);
  }
  for(let r=0;r<stations.length-1;r++)for(let i=0;i<ringSize;i++){
    const a=r*ringSize+i,b=r*ringSize+(i+1)%ringSize,c=(r+1)*ringSize+(i+1)%ringSize,d=(r+1)*ringSize+i;
    indices.push(a,d,b,b,d,c);
  }
  const first=vertices.length/3;vertices.push(0,((stations[0].bottom??.34)+stations[0].top)/2,stations[0].z);
  const last=vertices.length/3;const finalStation=stations[stations.length-1];vertices.push(0,((finalStation.bottom??.34)+finalStation.top)/2,finalStation.z);
  for(let i=0;i<ringSize;i++){
    indices.push(first,(i+1)%ringSize,i);
    const base=(stations.length-1)*ringSize;indices.push(last,base+i,base+(i+1)%ringSize);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,material);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function makeQuad(parent, points, material){
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,material);mesh.material.side=THREE.DoubleSide;mesh.castShadow=true;parent.add(mesh);return mesh;
}
function makeCar(data, detailed=true){
  const g=new THREE.Group();
  const palette={
    paint:new THREE.MeshPhysicalMaterial({color:data.color,metalness:.62,roughness:.24,clearcoat:1,clearcoatRoughness:.16}),
    trim:mat(0x101619,.42,.25),glass:new THREE.MeshPhysicalMaterial({color:0x142d37,metalness:.18,roughness:.12,transparent:true,opacity:.94,clearcoat:1}),
    rubber:mat(0x111416,.95),rim:new THREE.MeshStandardMaterial({color:0xc3cbd0,metalness:.88,roughness:.23}),darkRim:mat(0x414a4f,.45,.75),lamp:new THREE.MeshStandardMaterial({color:0xfaf1d4,emissive:0x7d7048,emissiveIntensity:1.1}),tail:new THREE.MeshStandardMaterial({color:0xa91b1d,emissive:0x5f0808,emissiveIntensity:.7})
  };
  const offroad=data.shape==='offroad',roadster=data.shape==='roadster',supercar=data.shape==='super',sedan=data.shape==='sedan',classic=data.shape==='classic',muscle=data.shape==='muscle',coupe=data.shape==='coupe';
  const w=offroad?1.12:supercar?.96:muscle?1.16:classic?.98:roadster?.92:sedan?1.04:coupe?1.08:1.02, length=offroad?4.8:roadster?3.95:supercar?4.35:muscle?4.9:classic?4.45:sedan?4.7:coupe?4.55:4.55;
  const z=length/2;
  // Sculpted lower body with varying shoulders, bonnet and tail instead of a rectangular box.
  makeLoft(g,[
    {z:-z,w:w*.78,top:.65,shoulder:.63},{z:-z*.88,w:w*.94,top:.78,shoulder:.75},
    {z:-z*.52,w:w,top:.86,shoulder:.78},{z:0,w:w*.98,top:.82,shoulder:.78},
    {z:z*.55,w:w,top:.79,shoulder:.75},{z:z*.88,w:w*.91,top:.72,shoulder:.68},{z:z,w:w*.76,top:.63,shoulder:.60}
  ],palette.paint);
  // Undertray, bumpers and sculpted side skirts.
  box(g,1.72,.22,3.55,palette.trim,0,.37,0);
  box(g,1.92,.22,.22,palette.trim,0,.48,z+.03);box(g,1.9,.2,.22,palette.trim,0,.46,-z-.03);
  for(const side of [-1,1])box(g,.11,.2,2.75,palette.trim,side*.98,.47,0);
  // Roof/cabin silhouette: taller and more upright for the off-road class.
  const cabW=offroad?.88:roadster?.68:muscle?.78:sedan?.80:classic?.72:supercar?.70:coupe?.76:.76, cabTop=offroad?2.05:roadster?1.48:muscle?1.72:sedan?1.78:classic?1.68:supercar?1.58:1.82, cabBottom=offroad?1.02:1.04;
  makeLoft(g,[
    {z:-1.34,w:cabW*.83,bottom:cabBottom,shoulder:1.27,top:1.34},
    {z:-.96,w:cabW,bottom:cabBottom,shoulder:1.38,top:cabTop},
    {z:.38,w:cabW*.98,bottom:cabBottom,shoulder:1.38,top:cabTop},
    {z:1.12,w:cabW*.82,bottom:cabBottom,shoulder:1.22,top:offroad?1.8:1.36}
  ],palette.glass);
  // Painted roof panel and pillars give the windows a more convincing frame.
  box(g,cabW*1.78,.1,1.27,palette.paint,0,cabTop+.025,-.28);
  for(const side of [-1,1]){
    box(g,.085,.63,.10,palette.paint,side*.74,1.37,-.94);
    box(g,.085,.65,.10,palette.paint,side*.74,1.36,.49);
    box(g,.09,.42,.12,palette.paint,side*.69,1.28,1.03);
    // Split side glazing and door handles.
    makeQuad(g,[[side*.765,1.22,-.82],[side*.765,1.7,-.62],[side*.765,1.7,-.12],[side*.765,1.22,-.12]],palette.glass);
    makeQuad(g,[[side*.765,1.22,.03],[side*.765,1.7,.03],[side*.765,1.68,.38],[side*.765,1.22,.78]],palette.glass);
    box(g,.045,.035,.22,palette.trim,side*1.015,1.02,-.02,false);
    // Side mirrors.
    box(g,.23,.12,.18,palette.paint,side*.91,1.36,.86);
    box(g,.07,.18,.08,palette.trim,side*.83,1.28,.86);
  }
  // Angled windshield and rear glass.
  makeQuad(g,[[-.69,1.2,1.02],[.69,1.2,1.02],[.62,1.72,.42],[-.62,1.72,.42]],palette.glass);
  makeQuad(g,[[-.66,1.2,-1.08],[-.62,1.7,-.78],[.62,1.7,-.78],[.66,1.2,-1.08]],palette.glass);
  // Front fascia, broad grille, air intakes and high-output lamps.
  box(g,.94,.25,.045,palette.trim,0,.63,z+.035);
  box(g,.66,.16,.035,mat(0x080c0e,.5,.15),0,.65,z+.062);
  for(let i=-2;i<=2;i++)box(g,.012,.12,.02,palette.darkRim,i*.12,.65,z+.085,false);
  for(const side of [-1,1]){
    const head=box(g,.48,.16,.07,palette.lamp,side*.62,.79,z-.02,false);head.rotation.z=side*.08;
    box(g,.28,.1,.04,palette.trim,side*.63,.55,z+.07,false);
    box(g,.42,.13,.055,palette.tail,side*.59,.73,-z-.015,false);
    box(g,.11,.08,.05,palette.lamp,side*.59,.72,-z-.05,false);
    // Exhaust outlets.
    const exhaust=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.12,16),palette.darkRim);exhaust.rotation.x=Math.PI/2;exhaust.position.set(side*.56,.4,-z-.09);g.add(exhaust);
  }
  // Wheels with sidewalls, alloy faces, spokes and brake discs.
  const wheelGroups=[];
  const wheelX=offroad?1.06:1.02,wheelZ=length*.31,wheelRadius=offroad?.48:.42;
  for(const side of [-1,1])for(const axle of [-1,1]){
    const wg=new THREE.Group();wg.position.set(side*wheelX,.47,axle*wheelZ);g.add(wg);
    const tire=new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius,wheelRadius,.3,32),palette.rubber);tire.rotation.z=Math.PI/2;tire.castShadow=true;wg.add(tire);
    const rimX=side*.16;
    const disc=new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius*.69,wheelRadius*.69,.025,32),palette.darkRim);disc.rotation.z=Math.PI/2;disc.position.x=rimX*.78;wg.add(disc);
    const face=new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius*.55,wheelRadius*.55,.035,32),palette.rim);face.rotation.z=Math.PI/2;face.position.x=rimX;wg.add(face);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(wheelRadius*.59,.025,8,32),palette.darkRim);ring.rotation.y=Math.PI/2;ring.position.x=rimX+side*.025;wg.add(ring);
    for(let i=0;i<10;i++){const spoke=box(wg,.035,wheelRadius*.83,.055,palette.rim,rimX+side*.025,0,0,false);spoke.rotation.x=i*Math.PI/5;}
    const cap=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.045,16),palette.darkRim);cap.rotation.z=Math.PI/2;cap.position.x=rimX+side*.05;wg.add(cap);
    wheelGroups.push(wg);
  }
  // Class-specific aero details.
  if(supercar||data.shape==='coupe'||data.shape==='muscle'){
    box(g,1.85,.12,.35,palette.trim,0,1.12,-2.06);box(g,1.75,.07,.10,palette.paint,0,1.19,-2.05);
    for(const side of [-1,1])box(g,.08,.28,.08,palette.trim,side*.72,1.0,-2.0);
  }
  if(offroad){
    box(g,1.65,.1,.12,palette.trim,0,2.12,-.3);
    for(const side of [-1,1])box(g,.08,.1,2.9,palette.trim,side*.82,2.04,-.15);
    box(g,1.9,.12,.18,palette.trim,0,1.15,z+.18);
  }
  if(data.shape==='muscle'){for(const side of [-1,1])box(g,.12,.13,.65,palette.trim,side*.72,.92,.78);box(g,1.78,.18,.68,palette.paint,0,.95,z*.56);box(g,1.88,.12,.48,palette.trim,0,.52,-z-.15);}
  if(classic){box(g,1.68,.12,.62,palette.paint,0,.91,z*.57);for(const side of [-1,1]){const lamp=new THREE.Mesh(new THREE.SphereGeometry(.16,12,8),palette.lamp);lamp.position.set(side*.68,.8,z+.04);g.add(lamp);}}
  if(sedan){box(g,1.5,.12,.72,palette.paint,0,.92,z*.56);box(g,1.48,.12,.7,palette.paint,0,.91,-z*.57);}
  if(coupe){box(g,1.38,.1,.68,palette.paint,0,.94,z*.55);}
  if(supercar){box(g,1.88,.16,.5,palette.trim,0,.48,z+.12);for(const side of [-1,1])box(g,.12,.2,.8,palette.trim,side*.82,.65,.3);}
  if(roadster){box(g,1.1,.08,.3,palette.trim,0,1.23,-.96);for(const side of [-1,1])box(g,.08,.4,.08,palette.trim,side*.58,1.15,-.95);}
  if(data.shape==='roadster')box(g,1.1,.06,.25,palette.trim,0,1.22,-.96);
  g.userData.wheels=wheelGroups;g.userData.paint=palette.paint;g.userData.vehicleData=data;
  if(!detailed)g.scale.setScalar(1);
  return g;
}
function makeRoad(parent,x,z,w,d,rotation=0,surface='asphalt'){
  const colours={asphalt:0x30373a,dirt:0x806b4d,gravel:0x77776b};
  const road=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mat(colours[surface]??colours.asphalt,.98));
  road.rotation.x=-Math.PI/2;road.rotation.z=rotation;road.position.set(x,.035,z);road.receiveShadow=true;parent.add(road);
  roadZones.push({x,z,halfW:w/2+2.5,halfD:d/2+2.5,rotation,surface,mountain:false});
  return road;
}
function addRoadMark(parent,x,z,w,d,rotation=0){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mat(0xd8d0a3,.9));m.rotation.x=-Math.PI/2;m.rotation.z=rotation;m.position.set(x,.047,z);parent.add(m);}
function addBoxCollider(x,z,w,d,pad=2.2){worldColliders.push({x,z,halfW:w/2+pad,halfD:d/2+pad});}
function addCircleCollider(x,z,radius){worldColliders.push({x,z,radius});}
function zoneContains(zone,x,z){const dx=x-zone.x,dz=z-zone.z,c=Math.cos(zone.rotation||0),sn=Math.sin(zone.rotation||0);const lx=dx*c-dz*sn,lz=dx*sn+dz*c;return Math.abs(lx)<=zone.halfW&&Math.abs(lz)<=zone.halfD;}
function mountainHeightAt(x,z){if(!mountainSpec)return 0;const dx=x-mountainSpec.x,dz=z-mountainSpec.z,r=Math.hypot(dx,dz);if(r>=mountainSpec.radius)return 0;const t=1-r/mountainSpec.radius;const ridge=.965+.035*Math.sin(Math.atan2(dz,dx)*5+1.2)*Math.sin(t*8);return mountainSpec.height*Math.pow(t,1.48)*ridge;}
function terrainHeightAt(x,z){for(const zone of roadZones){if(zone.bridge&&zoneContains(zone,x,z))return 1.05;}const h=mountainHeightAt(x,z);if(h>0){for(const zone of roadZones){if(zone.mountain&&zoneContains(zone,x,z))return h+3.15;}return h+.18;}return .1;}
function getSurfaceInfo(x,z){
  for(const zone of roadZones){if(zoneContains(zone,x,z)){if(zone.surface==='dirt')return {name:'DIRT',speed:.84,accel:.78,grip:.67,drag:1.8};if(zone.surface==='gravel')return {name:'GRAVEL',speed:.78,accel:.70,grip:.58,drag:2.1};return {name:'ASPHALT',speed:1,accel:1,grip:.96,drag:.35};}}
  for(const zone of surfaceZones){if(zoneContains(zone,x,z)){if(zone.surface==='mud')return {name:'MUD',speed:.60,accel:.52,grip:.34,drag:3.4};if(zone.surface==='water-edge')return {name:'WET GROUND',speed:.72,accel:.68,grip:.48,drag:2.4};}}
  if(mountainSpec&&Math.hypot(x-mountainSpec.x,z-mountainSpec.z)<mountainSpec.radius)return {name:'ROCKY HILL',speed:.69,accel:.62,grip:.46,drag:2.5};
  if(x<-280&&z< -150)return {name:'FOREST FLOOR',speed:.72,accel:.68,grip:.52,drag:2.2};
  return {name:'GRASS',speed:.74,accel:.72,grip:.56,drag:2.0};
}
function pointBlocked(x,z,checkPlayers=true){
  for(const c of worldColliders){if(c.radius!=null){const r=c.radius+2.1,dx=x-c.x,dz=z-c.z;if(dx*dx+dz*dz<r*r)return true;}else if(Math.abs(x-c.x)<c.halfW+1.0&&Math.abs(z-c.z)<c.halfD+1.0)return true;}
  if(checkPlayers){for(const entry of remotePlayers.values()){const dx=x-entry.car.position.x,dz=z-entry.car.position.z;if(dx*dx+dz*dz<20.25)return true;}}
  return false;
}
function addLabel(parent,text,x,z,color='#f4f6ef'){
  const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='rgba(9,18,20,.55)';ctx.fillRect(0,0,512,128);ctx.font='bold 48px Arial';ctx.textAlign='center';ctx.fillStyle=color;ctx.fillText(text,256,82);const tex=new THREE.CanvasTexture(c);const m=new THREE.Mesh(new THREE.PlaneGeometry(105,26),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(x,2,z);parent.add(m);
}
function seeded(seed){let s=seed>>>0;return ()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
function createWorld(){
  worldColliders=[];roadZones=[];surfaceZones=[];
  mountainSpec={x:-710,z:-610,radius:232,height:166};
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(2000,2000),mat(0x607b50,1));ground.rotation.x=-Math.PI/2;ground.position.y=-.08;ground.receiveShadow=true;gameScene.add(ground);
  const water=new THREE.Mesh(new THREE.PlaneGeometry(2000,78),new THREE.MeshStandardMaterial({color:0x397f9a,roughness:.28,metalness:.12}));water.rotation.x=-Math.PI/2;water.position.set(0,.0,0);gameScene.add(water);
  // Main highway grid and river crossings.
  makeRoad(gameScene,0,180,1900,22);makeRoad(gameScene,160,0,22,1900);makeRoad(gameScene,-620,0,15,1500);makeRoad(gameScene,650,0,15,1500);makeRoad(gameScene,0,-650,15,1500);makeRoad(gameScene,-300,0,18,1800);
  addRoadMark(gameScene,0,180,1900,1);addRoadMark(gameScene,160,0,1,1900);addRoadMark(gameScene,-620,0,1,1500);addRoadMark(gameScene,650,0,1,1500);
  // Bridges across the river (river is an east-west band).
  for(const x of [160,-620,650,-300]){
    const deck=new THREE.Mesh(new THREE.BoxGeometry(18,.8,118),mat(0x555b5c,.86));deck.position.set(x,.55,0);deck.receiveShadow=true;deck.castShadow=true;gameScene.add(deck);
    // Treat each raised bridge deck as a drivable asphalt surface and raise the vehicle to its top.
    roadZones.push({x,z:0,halfW:8.35,halfD:58,rotation:0,surface:'asphalt',bridge:true,mountain:false});
    for(const side of [-1,1]){box(gameScene,.45,1.15,118,mat(0x929b9a),x+side*8.5,1.2,0,false);}
    for(let z=-48;z<=48;z+=16){box(gameScene,18,.11,1.2,mat(0xc4c4b5),x,1.02,z,false);}
    // Deep concrete piers, cross-bracing and continuous collision rails.
    for(const z of [-34,0,34])for(const side of [-1,1]){const pier=new THREE.Mesh(new THREE.CylinderGeometry(1.5,2.2,7,8),mat(0x777f7e));pier.position.set(x+side*5,-3.1,z);pier.castShadow=true;gameScene.add(pier);}
    addBoxCollider(x-8.7,0,.8,116,0);addBoxCollider(x+8.7,0,.8,116,0);
    for(const z of [-42,-14,14,42])for(const side of [-1,1]){const pole=box(gameScene,.22,4.8,.22,mat(0x303a3c),x+side*7.6,3,z,false);box(gameScene,1.2,.18,.45,mat(0xd7e0c8),x+side*7.6,5.3,z,false);}
  }
  // Rounded foothills at the back of the forest district.
  const hillGeo=new THREE.SphereGeometry(1,28,14,0,Math.PI*2,0,Math.PI/2);
  const hillMats=[mat(0x536f45,1),mat(0x657c4d,1),mat(0x4a6542,1)];
  for(const [x,z,rx,ry,rz,mi] of [[-930,-930,85,26,76,0],[-370,-900,75,22,82,1],[-940,-180,78,20,68,2],[-250,-900,68,18,72,0]]){const hill=new THREE.Mesh(hillGeo,hillMats[mi]);hill.scale.set(rx,ry,rz);hill.position.set(x,0,z);hill.receiveShadow=true;hill.castShadow=true;gameScene.add(hill);}
  // Forest trail and trees.
  const rnd=seeded(81023);const treeMat=mat(0x294b31),trunkMat=mat(0x594633),pineMat=mat(0x315e3b);
  const treeGeo=new THREE.ConeGeometry(3.3,11,7),trunkGeo=new THREE.CylinderGeometry(.5,.8,4,7);
  const treeCount=360;const trees=new THREE.InstancedMesh(treeGeo,pineMat,treeCount);const trunks=new THREE.InstancedMesh(trunkGeo,trunkMat,treeCount);const dummy=new THREE.Object3D();let placed=0;
  while(placed<treeCount){const x=-970+rnd()*650,z=-960+rnd()*760;if(Math.abs(z)<105||Math.hypot(x-mountainSpec.x,z-mountainSpec.z)<mountainSpec.radius+16)continue;const groundY=mountainHeightAt(x,z);dummy.position.set(x,groundY+6,z);const scale=.65+rnd()*.8;dummy.scale.set(scale,scale,scale);dummy.rotation.y=rnd()*Math.PI*2;dummy.updateMatrix();trees.setMatrixAt(placed,dummy.matrix);dummy.position.y=groundY+2;dummy.scale.setScalar(scale);dummy.updateMatrix();trunks.setMatrixAt(placed,dummy.matrix);if(placed%1===0)addCircleCollider(x,z,1.35);placed++;}
  trees.instanceMatrix.needsUpdate=true;trunks.instanceMatrix.needsUpdate=true;gameScene.add(trees,trunks);
  makeRoad(gameScene,-430,-440,11,560,.22,'dirt');makeRoad(gameScene,-370,-720,11,360,-.52,'dirt');addLabel(gameScene,'PINE RIDGE TRAILS',-620,-800,'#d0e7bd');
  // City district, NE.
  const cityRnd=seeded(2026);const buildingMats=[mat(0x899398),mat(0x9e9a8d),mat(0x687b83),mat(0xb1a18b),mat(0x6d7775)];
  // Thousands of repeated windows are batched into one instanced draw instead of individual meshes.
  const cityWindowMat=new THREE.MeshStandardMaterial({color:0x9fc4c7,emissive:0x263f46,roughness:.28,metalness:.12});
  const cityWindows=new THREE.InstancedMesh(new THREE.BoxGeometry(3.1,1.9,.1),cityWindowMat,5000),windowDummy=new THREE.Object3D();let cityWindowCount=0;
  function addCityWindow(x,y,z,rotationY=0){windowDummy.position.set(x,y,z);windowDummy.rotation.set(0,rotationY,0);windowDummy.scale.set(1,1,1);windowDummy.updateMatrix();cityWindows.setMatrixAt(cityWindowCount++,windowDummy.matrix);}
  for(let ix=0;ix<6;ix++)for(let iz=0;iz<5;iz++){
    const x=380+ix*62+(cityRnd()-.5)*10,z=-730+iz*65+(cityRnd()-.5)*10;if(Math.abs(x-160)<38||Math.abs(z)<30)continue;
    const w=25+cityRnd()*18,d=24+cityRnd()*18,h=14+cityRnd()*48;const b=box(gameScene,w,h,d,buildingMats[Math.floor(cityRnd()*buildingMats.length)],x,h/2,z);b.castShadow=true;
    worldColliders.push({x,z,halfW:w/2+2.6,halfD:d/2+2.6});
    const roof=box(gameScene,w*.94,.8,d*.94,mat(0x3b494c),x,h+.4,z,false);
    const rows=Math.max(1,Math.floor(h/5));
    for(let row=0;row<rows;row++)for(let col=-1;col<=1;col++){
      const wy=3.1+row*4.4;if(wy>h-1)continue;
      addCityWindow(x+col*w*.27,wy,z+d/2+.07,0);
      addCityWindow(x+col*w*.27,wy,z-d/2-.07,Math.PI);
      addCityWindow(x+w/2+.07,wy,z+col*d*.27,Math.PI/2);
      addCityWindow(x-w/2-.07,wy,z+col*d*.27,-Math.PI/2);
    }
    if(h>35){for(let fy=1;fy<h/4;fy++){const strip=box(gameScene,w+.05,.55,.35,mat(0xb9c5c1),x,h*.1+fy*4,z+d/2,false);}}
  }
  cityWindows.count=cityWindowCount;cityWindows.instanceMatrix.needsUpdate=true;cityWindows.castShadow=false;gameScene.add(cityWindows);
  makeRoad(gameScene,560,-520,430,13);makeRoad(gameScene,560,-650,13,420);makeRoad(gameScene,420,-520,13,420);makeRoad(gameScene,700,-520,13,420);makeRoad(gameScene,560,-390,430,13);
  for(const x of [420,560,700])for(const z of [-650,-520,-390])addRoadMark(gameScene,x,z,2.2,2.2);
  addLabel(gameScene,'DOWNTOWN',560,-800,'#f6e5c5');
  // Village and farm plots, SW.
  const houseMat=[mat(0xc6ac7d),mat(0xb3b4a1),mat(0x9e806c),mat(0xc2bda8)];
  for(let i=0;i<22;i++){
    const x=-850+(i%6)*82+(rnd()-.5)*20,z=300+Math.floor(i/6)*88+(rnd()-.5)*18;const h=7+rnd()*4,w=17+rnd()*8;
    box(gameScene,w,h,15,houseMat[i%houseMat.length],x,h/2,z);
    worldColliders.push({x,z,halfW:w/2+2.3,halfD:10});
    const roof= new THREE.Mesh(new THREE.ConeGeometry(w*.78,5,4),mat(0x79533e));roof.position.set(x,h+2,z);roof.rotation.y=Math.PI/4;roof.castShadow=true;gameScene.add(roof);
    box(gameScene,2.3,3,.12,mat(0x49382b),x-4,1.5,z+7.6,false);
    for(const wx of [x+3,x+8])box(gameScene,2.6,2,.1,mat(0x8baeb0),wx,3.5,z+7.58,false);
  }
  makeRoad(gameScene,-600,500,650,10);makeRoad(gameScene,-780,500,10,500);makeRoad(gameScene,-430,500,10,500);makeRoad(gameScene,-600,320,360,9);
  const farmMat=mat(0x8b9b4e);for(let i=0;i<6;i++){const fx=-820+i*115,fz=760;const field=new THREE.Mesh(new THREE.PlaneGeometry(100,65),farmMat);field.rotation.x=-Math.PI/2;field.position.set(fx,.01,fz);gameScene.add(field);surfaceZones.push({x:fx,z:fz,halfW:49,halfD:31,rotation:0,surface:'mud'});for(let row=0;row<7;row++)makeRoad(gameScene,fx,730+row*9,88,.4,0,'dirt');}
  addLabel(gameScene,'GREENFIELD VILLAGE',-600,850,'#fff0c7');
  // Racing circuit southeast, broad rectangular loop with inner infield.
  const cx=600,cz=600,halfW=265,halfD=190,roadW=22;
  makeRoad(gameScene,cx,cz-halfD,halfW*2,roadW);makeRoad(gameScene,cx,cz+halfD,halfW*2,roadW);makeRoad(gameScene,cx-halfW,cz,roadW,halfD*2);makeRoad(gameScene,cx+halfW,cz,roadW,halfD*2);
  const inner=new THREE.Mesh(new THREE.PlaneGeometry(halfW*2-roadW*2,halfD*2-roadW*2),mat(0x597348));inner.rotation.x=-Math.PI/2;inner.position.set(cx,.01,cz);gameScene.add(inner);
  // Circuit kerbs.
  for(let x=cx-halfW+20;x<cx+halfW-10;x+=22){box(gameScene,12,.18,2,mat((Math.floor(x/22)%2)?0xece7dc:0xc94b48),x,.15,cz-halfD+roadW/2,false);box(gameScene,12,.18,2,mat((Math.floor(x/22)%2)?0xc94b48:0xece7dc),x,.15,cz+halfD-roadW/2,false);}
  addLabel(gameScene,'ELDHO MOTOR CIRCUIT',cx,cz,'#ffffff');
  // Scattered rocks and roadside shrubs.
  const rockMat=mat(0x777a70);for(let i=0;i<70;i++){const x=-950+rnd()*1900,z=-950+rnd()*1900;if(Math.abs(z)<65|| (x>300&&z<-250&&x<850))continue;const r=1.5+rnd()*3;const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(r,0),rockMat);rock.position.set(x,r*.65,z);rock.rotation.set(rnd(),rnd(),rnd());rock.castShadow=true;gameScene.add(rock);addCircleCollider(x,z,r*.75);}
  // Region marker towers at map corners.
  const markerMat=new THREE.MeshStandardMaterial({color:0xa8f06a,emissive:0x254c17});
  for(const [x,z] of [[-960,-960],[960,-960],[-960,960],[960,960]]){const m=new THREE.Mesh(new THREE.CylinderGeometry(1.2,1.2,18,8),markerMat);m.position.set(x,9,z);gameScene.add(m);}
  createExpandedWorld();
}


function addWorldSign(text,x,y,z,width=18,height=4,color='#f4f6ef'){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=192;const ctx=canvas.getContext('2d');ctx.fillStyle='rgba(8,17,20,.94)';ctx.fillRect(0,0,768,192);ctx.strokeStyle='#a8f06a';ctx.lineWidth=8;ctx.strokeRect(5,5,758,182);ctx.font='900 76px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(String(text).toUpperCase().slice(0,22),384,100);const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.DoubleSide}));mesh.position.set(x,y,z);gameScene.add(mesh);return mesh;
}
function addLandmark(name,x,z,w,d,h,wallColor,roofColor=0x39484a,kind='commercial'){
  const wall=mat(wallColor,.82),roof=mat(roofColor,.88),glass=new THREE.MeshStandardMaterial({color:0x8fb9c0,emissive:0x1b3035,roughness:.28,metalness:.08});
  box(gameScene,w,h,d,wall,x,h/2,z);box(gameScene,w+1,.8,d+1,roof,x,h+.4,z,false);
  // Layered facade trim and repeated recessed windows.
  for(let floor=1;floor<=Math.max(1,Math.floor(h/5));floor++){const y=Math.min(h-1.7,floor*4);for(const side of [-1,1]){for(let col=-1;col<=1;col++){box(gameScene,Math.max(2.2,w*.12),2.0,.12,glass,x+col*w*.27,y,z+side*(d/2+.08),false);}}}
  const doorW=kind==='school'?4.2:3.2;box(gameScene,doorW,4,.2,mat(0x263a3d,.45),x,2.0,z+d/2+.13,false);
  box(gameScene,w*.64,.65,2.2,mat(0x243336),x,h*.68,z+d/2+.75,false);
  for(const side of [-1,1])box(gameScene,.45,4,.45,mat(0xd2d0bd),x+side*(doorW*.8),2,z+d/2+.3,false);
  // Entrance steps, signage and roof equipment make the landmark readable at road level.
  box(gameScene,doorW+3,.25,2.2,mat(0x8b9188),x,.13,z+d/2+1.2,false);
  addWorldSign(name,x,h*.72,z+d/2+1.95,Math.min(w*.82,30),2.8);
  if(kind==='hospital'){box(gameScene,1.5,6,.18,mat(0xe8eee4),x-w*.34,h*.73,z+d/2+.2,false);box(gameScene,5,.9,.18,mat(0xb83737),x-w*.34,h*.73,z+d/2+.31,false);box(gameScene,.9,5,.18,mat(0xb83737),x-w*.34,h*.73,z+d/2+.32,false);}
  if(kind==='school'){for(let i=0;i<5;i++)box(gameScene,1.6,1.8,.15,mat(0x8bb5bd),x-w*.36+i*w*.18,4,z+d/2+.12,false);}
  if(kind==='police'){box(gameScene,3.8,.9,.2,mat(0x315d83),x,h*.54,z+d/2+.2,false);}
  addBoxCollider(x,z,w,d,2.2);return {x,z,w,d,h};
}
function addStreetLight(x,z){const poleMat=mat(0x343d3c,.58,.35),lampMat=new THREE.MeshStandardMaterial({color:0xf3e8bf,emissive:0x8c7844,emissiveIntensity:.65});const pole=new THREE.Mesh(new THREE.CylinderGeometry(.12,.18,6.5,7),poleMat);pole.position.set(x,3.25,z);pole.castShadow=true;gameScene.add(pole);box(gameScene,2.2,.14,.18,poleMat,x+1,6.35,z,false);const lamp=new THREE.Mesh(new THREE.BoxGeometry(.9,.25,.5),lampMat);lamp.position.set(x+1.8,6.2,z);gameScene.add(lamp);addCircleCollider(x,z,.45);}
function createWindingMountain(){
  const {x:cx,z:cz,radius,height}=mountainSpec,segments=84,span=radius*2.12,verts=[],colors=[],indices=[];
  const palette=[new THREE.Color(0x354a34),new THREE.Color(0x536b40),new THREE.Color(0x78805a),new THREE.Color(0x686b60)];
  for(let iz=0;iz<=segments;iz++){for(let ix=0;ix<=segments;ix++){const x=cx-span/2+span*ix/segments,z=cz-span/2+span*iz/segments,y=mountainHeightAt(x,z);verts.push(x,y,z);const t=Math.min(1,y/height);const col=t>.72?palette[3].clone().lerp(palette[2],(1-t)*3.57):palette[0].clone().lerp(palette[1],Math.min(1,t*1.5));colors.push(col.r,col.g,col.b);}}
  for(let iz=0;iz<segments;iz++)for(let ix=0;ix<segments;ix++){const a=iz*(segments+1)+ix,b=a+1,c=b+segments+1,d=a+segments+1;indices.push(a,d,b,b,d,c);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();const mountain=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide}));mountain.receiveShadow=true;mountain.castShadow=true;gameScene.add(mountain);
  // A 2.2-turn paved climb with hairpins, a summit turnaround and a guarded cliff edge.
  const points=[],count=430;for(let i=0;i<=count;i++){const t=i/count,angle=t*Math.PI*4.35,rad=radius*.91-t*radius*.82,px=cx+Math.cos(angle)*rad,pz=cz+Math.sin(angle)*rad,py=mountainHeightAt(px,pz)+3.15;points.push(new THREE.Vector3(px,py,pz));}
  // Finish the final loop with a short uphill spur that reaches the summit lookout.
  const lastPoint=points[points.length-1];for(let i=1;i<=9;i++){const t=i/9,px=THREE.MathUtils.lerp(lastPoint.x,cx,t),pz=THREE.MathUtils.lerp(lastPoint.z,cz,t);points.push(new THREE.Vector3(px,mountainHeightAt(px,pz)+3.15,pz));}
  const roadVerts=[],roadIndices=[];for(let i=0;i<points.length;i++){const prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)],dx=next.x-prev.x,dz=next.z-prev.z,len=Math.hypot(dx,dz)||1,sx=dz/len,sz=-dx/len,p=points[i];roadVerts.push(p.x+sx*8,p.y,p.z+sz*8,p.x-sx*8,p.y,p.z-sz*8);if(i<points.length-1){const a=i*2,b=a+1,c=a+3,d=a+2;roadIndices.push(a,d,b,b,d,c);}}
  const rgeo=new THREE.BufferGeometry();rgeo.setAttribute('position',new THREE.Float32BufferAttribute(roadVerts,3));rgeo.setIndex(roadIndices);rgeo.computeVertexNormals();const road=new THREE.Mesh(rgeo,new THREE.MeshStandardMaterial({color:0x343a3b,roughness:.96,side:THREE.DoubleSide}));road.receiveShadow=true;gameScene.add(road);
  for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz),angle=Math.atan2(dx,dz);roadZones.push({x:(a.x+b.x)/2,z:(a.z+b.z)/2,halfW:10.5,halfD:len/2+2.2,rotation:angle,surface:'asphalt',mountain:true});}
  const entryX=cx+radius*.91,entryY=mountainHeightAt(entryX,cz)+10;box(gameScene,.25,5,.25,mat(0x596460),entryX,entryY-2.5,cz,false);addWorldSign('CLOUDPEAK ROAD',entryX,entryY+1.4,cz+1.2,15,2.2);
  // Centre dashes and an outside guardrail trace.
  const dashMat=mat(0xd8d4bd,.8);for(let i=8;i<points.length-8;i+=16){const a=points[i],b=points[i+4],dash=box(gameScene,.22,.035,Math.hypot(b.x-a.x,b.z-a.z)*.72,dashMat,(a.x+b.x)/2,a.y+.045,(a.z+b.z)/2,false);dash.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);}
  const guardPoints=[];for(let i=0;i<points.length;i+=2){const p=points[i],dx=p.x-cx,dz=p.z-cz,r=Math.hypot(dx,dz)||1;guardPoints.push(new THREE.Vector3(p.x+dx/r*8.8,p.y+1.05,p.z+dz/r*8.8));}const curve=new THREE.CatmullRomCurve3(guardPoints);const rail=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(100,guardPoints.length*2),.22,6,false),mat(0x9da6a1,.48,.65));rail.castShadow=true;gameScene.add(rail);for(let i=0;i<guardPoints.length;i+=2){const p=guardPoints[i];const post=box(gameScene,.18,1.25,.18,mat(0x697572,.5,.4),p.x,p.y+.45,p.z,false);addCircleCollider(p.x,p.z,.34);}
  // Rocky outcrops and small summit viewpoint.
  const rockMat=mat(0x72756d,.96);const rnd=seeded(45091);for(let i=0;i<95;i++){const a=rnd()*Math.PI*2,r=radius*(.22+rnd()*.78),px=cx+Math.cos(a)*r,pz=cz+Math.sin(a)*r;if(mountainHeightAt(px,pz)<4||roadZones.some(zone=>zone.mountain&&zoneContains(zone,px,pz)))continue;const size=1.3+rnd()*4.2,rock=new THREE.Mesh(new THREE.DodecahedronGeometry(size,0),rockMat);rock.position.set(px,mountainHeightAt(px,pz)+size*.45,pz);rock.rotation.set(rnd(),rnd(),rnd());rock.castShadow=true;gameScene.add(rock);addCircleCollider(px,pz,size*.8);}
  const summitY=mountainHeightAt(cx,cz);const lookout=box(gameScene,24,.8,18,mat(0x665c4a),cx,summitY+2.75,cz,false);for(const side of [-1,1])box(gameScene,1,2.2,18,mat(0x929b96),cx+side*11.5,summitY+4.25,cz,false);addWorldSign('CLOUDPEAK VIEWPOINT',cx,summitY+9,cz+8,22,3);addLabel(gameScene,'CLOUDPEAK MOUNTAIN',cx,cz+radius+18,'#f3e6c5');
  
}
function createDenseNature(){
  const rnd=seeded(782341),broadCount=560,trunkGeo=new THREE.CylinderGeometry(.28,.52,6,6),canopyGeo=new THREE.IcosahedronGeometry(1,1),trunkMat=mat(0x594633),leafMat=new THREE.MeshStandardMaterial({color:0x426b3c,roughness:1}),trunks=new THREE.InstancedMesh(trunkGeo,trunkMat,broadCount),canopies=new THREE.InstancedMesh(canopyGeo,leafMat,broadCount),dummy=new THREE.Object3D();let placed=0,tries=0;
  while(placed<broadCount&&tries<broadCount*8){tries++;const x=-990+rnd()*700,z=-975+rnd()*790;if(Math.abs(z)<112||Math.hypot(x-mountainSpec.x,z-mountainSpec.z)<mountainSpec.radius+28)continue;if(roadZones.some(r=>zoneContains(r,x,z)))continue;const y=mountainHeightAt(x,z),scale=3.0+rnd()*3.2;dummy.position.set(x,y+3,z);dummy.scale.set(.65+rnd()*.35,1+rnd()*.8,.65+rnd()*.35);dummy.rotation.y=rnd()*Math.PI*2;dummy.updateMatrix();trunks.setMatrixAt(placed,dummy.matrix);dummy.position.y=y+7+scale*.48;dummy.scale.set(scale,scale*.9,scale);dummy.rotation.set(rnd()*.12,rnd()*Math.PI*2,rnd()*.12);dummy.updateMatrix();canopies.setMatrixAt(placed,dummy.matrix);addCircleCollider(x,z,.95);placed++;}
  trunks.count=placed;canopies.count=placed;trunks.instanceMatrix.needsUpdate=true;canopies.instanceMatrix.needsUpdate=true;trunks.castShadow=false;canopies.castShadow=false;gameScene.add(trunks,canopies);
  // Coconut palms around the village and field boundaries, using instancing to keep draw calls low.
  const palmCount=145,palmTrunk=new THREE.InstancedMesh(new THREE.CylinderGeometry(.24,.43,9,7),mat(0x725337),palmCount),frondGeo=new THREE.SphereGeometry(1,6,4),frondMat=new THREE.MeshStandardMaterial({color:0x39713b,roughness:1}),fronds=new THREE.InstancedMesh(frondGeo,frondMat,palmCount*7);let palms=0,leaf=0,attempt=0;
  while(palms<palmCount&&attempt<palmCount*10){attempt++;const x=-970+rnd()*610,z=250+rnd()*700;if(roadZones.some(r=>zoneContains(r,x,z)))continue;if(Math.abs(z-760)<48&&x>-890&&x<-250)continue;const y=mountainHeightAt(x,z),h=7.5+rnd()*3;dummy.position.set(x,y+h/2,z);dummy.scale.set(1,h/9,1);dummy.rotation.set(0,0,(rnd()-.5)*.08);dummy.updateMatrix();palmTrunk.setMatrixAt(palms,dummy.matrix);addCircleCollider(x,z,.8);for(let j=0;j<7;j++){const a=j*Math.PI*2/7+rnd()*.22;dummy.position.set(x+Math.cos(a)*1.55,y+h-.3,z+Math.sin(a)*1.55);dummy.scale.set(3.8,.18,.48);dummy.rotation.set(.12+Math.abs(Math.cos(a))*.13,a,Math.sin(a)*.15);dummy.updateMatrix();fronds.setMatrixAt(leaf++,dummy.matrix);}palms++;}
  palmTrunk.count=palms;fronds.count=leaf;palmTrunk.instanceMatrix.needsUpdate=true;fronds.instanceMatrix.needsUpdate=true;palmTrunk.castShadow=false;fronds.castShadow=false;gameScene.add(palmTrunk,fronds);
  // Low shrubs, ferns and forest-floor growth.
  const shrubCount=780,shrubGeo=new THREE.DodecahedronGeometry(1,0),shrubMats=[mat(0x36583a),mat(0x4c6b3e),mat(0x536f43)],shrubMeshes=shrubMats.map(m=>new THREE.InstancedMesh(shrubGeo,m,shrubCount));let n=0;for(let i=0;i<shrubCount*2&&n<shrubCount;i++){const x=-985+rnd()*700,z=-960+rnd()*760;if(Math.hypot(x-mountainSpec.x,z-mountainSpec.z)<mountainSpec.radius+15||roadZones.some(r=>zoneContains(r,x,z)))continue;const m=shrubMeshes[n%shrubMeshes.length];dummy.position.set(x,mountainHeightAt(x,z)+.7,z);dummy.scale.set(.65+rnd()*1.1,.35+rnd()*.75,.65+rnd()*1.1);dummy.rotation.set(rnd(),rnd(),rnd());dummy.updateMatrix();m.setMatrixAt(Math.floor(n/shrubMeshes.length),dummy.matrix);n++;}
  shrubMeshes.forEach((m,i)=>{m.count=Math.ceil(Math.max(0,n-i)/shrubMeshes.length);m.instanceMatrix.needsUpdate=true;m.castShadow=false;gameScene.add(m);});
}
function createVillageDetails(){

const rnd = seeded(58241);
const dummy = new THREE.Object3D();

const stone=mat(0x8d9289),wood=mat(0x59432e),roof=mat(0x784c34),water=new THREE.MeshStandardMaterial({color:0x427f89,roughness:.3,metalness:.12});
  // Four traditional open wells with stone rims, water, timber posts and tiled shades.
  for(const [x,z] of [[-790,420],[-590,625],[-430,405],[-835,810]]){const rim=new THREE.Mesh(new THREE.CylinderGeometry(2.3,2.5,1.05,16,1,true),stone);rim.position.set(x,.85,z);rim.castShadow=true;gameScene.add(rim);const pool=new THREE.Mesh(new THREE.CircleGeometry(1.95,16),water);pool.rotation.x=-Math.PI/2;pool.position.set(x,.5,z);gameScene.add(pool);for(const side of [-1,1])box(gameScene,.22,3.4,.22,wood,x+side*2.0,2.4,z,false);box(gameScene,5,.22,3.6,wood,x,4.2,z,false);const cap=new THREE.Mesh(new THREE.ConeGeometry(3.1,1.35,4),roof);cap.position.set(x,4.95,z);cap.rotation.y=Math.PI/4;gameScene.add(cap);addCircleCollider(x,z,2.65);}
  // Hand carts / bullock-cart style wooden carts.
  function cart(x,z,scale=1){const g=new THREE.Group();box(g,2.3*scale,.25,3.4*scale,wood,0,1.1,0);box(g,2.15*scale,.6,3.2*scale,mat(0x9a7148),0,1.48,0);for(const side of [-1,1]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.62*scale,.62*scale,.16*scale,14),mat(0x2c2924));wheel.rotation.z=Math.PI/2;wheel.position.set(side*1.35*scale,.75,0);g.add(wheel);box(g,.12*scale,.12*scale,3.8*scale,wood,side*.7,.55,1.9*scale,false);}box(g,.12*scale,.12*scale,2.4*scale,wood,0,.65,-1.8*scale,false);g.position.set(x,0,z);gameScene.add(g);addBoxCollider(x,z,3.3*scale,4.5*scale,1.2);}
  cart(-670,530,1);cart(-485,765,.82);
  // A parked farm tractor and trailer beside the outer paddy plots.
  const tractorX=-280,tractorZ=910,tractorPaint=mat(0x4c7b3c),tractorDark=mat(0x303832),tractorGlass=new THREE.MeshStandardMaterial({color:0x8ab6ba,roughness:.25,metalness:.08});
  box(gameScene,2.2,1.45,3.5,tractorPaint,tractorX,1.55,tractorZ+.2);box(gameScene,1.45,.65,1.8,tractorPaint,tractorX,2.45,tractorZ-.55);box(gameScene,1.3,.9,.1,tractorGlass,tractorX,2.42,tractorZ-1.48,false);
  for(const side of [-1,1]){for(const [z,r] of [[tractorZ-.95,.88],[tractorZ+1.05,.56]]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.38,16),tractorDark);wheel.rotation.z=Math.PI/2;wheel.position.set(tractorX+side*1.18,r,z);wheel.castShadow=true;gameScene.add(wheel);}box(gameScene,.12,1.5,.12,tractorDark,tractorX+side*.72,2.25,tractorZ-.6,false);}
  box(gameScene,2.5,.16,2.1,tractorDark,tractorX,3.35,tractorZ-.6,false);box(gameScene,.12,.7,.12,tractorDark,tractorX,2.95,tractorZ-1.3,false);
  box(gameScene,1.6,.25,2.7,tractorDark,tractorX,1.0,tractorZ-3.65);box(gameScene,2.3,1.1,3.7,mat(0x806340),tractorX,1.65,tractorZ-4.1);for(const side of [-1,1]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.25,12),tractorDark);wheel.rotation.z=Math.PI/2;wheel.position.set(tractorX+side*1.12,.55,tractorZ-4.0);gameScene.add(wheel);}
  addBoxCollider(tractorX,tractorZ-1,3.8,5.5,1.2);addBoxCollider(tractorX,tractorZ-4.1,3.4,4.2,1);
  // A few cattle grazing beyond the field bunds add scale and life to the rural district.
  function cow(x,z,coat=0xb8a78d,spots=0x4b3b30){const bodyMat=mat(coat),spotMat=mat(spots),legMat=mat(0x413b33),g=new THREE.Group();const body=new THREE.Mesh(new THREE.SphereGeometry(1,12,9),bodyMat);body.scale.set(1.35,.72,.62);body.position.set(0,1.25,0);g.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.48,10,8),bodyMat);head.scale.set(.82,1,.82);head.position.set(.1,1.45,1.05);g.add(head);const muzzle=new THREE.Mesh(new THREE.SphereGeometry(.25,8,6),mat(0x80645a));muzzle.position.set(.1,1.23,1.42);g.add(muzzle);for(const side of [-1,1]){const ear=box(g,.52,.16,.25,bodyMat,side*.48,1.68,.98,false);ear.rotation.z=side*.2;const horn=new THREE.Mesh(new THREE.ConeGeometry(.08,.36,6),mat(0xddd1b6));horn.position.set(side*.27,1.88,1.0);horn.rotation.z=side*-.22;g.add(horn);}
    for(const side of [-1,1])for(const zoff of [-.38,.42])box(g,.19,.8,.2,legMat,side*.78,.42,zoff,false);
    for(const [sx,sy,sz,scale] of [[-.72,1.48,-.12,.34],[.5,1.35,-.28,.29],[-.3,1.0,.42,.24]]){const patch=new THREE.Mesh(new THREE.SphereGeometry(1,8,6),spotMat);patch.scale.set(scale,.18,scale*1.3);patch.position.set(sx,sy,sz);g.add(patch);}
    const tail=box(g,.09,.8,.09,legMat,-.18,1.25,-.72,false);tail.rotation.x=-.45;g.position.set(x,0,z);gameScene.add(g);addCircleCollider(x,z,1.35);}
  cow(-245,850,0xd5cbb6,0x463d35);cow(-215,888,0x967052,0xeee4d1);cow(-325,865,0xc5b79b,0x665044);
  // Farm shed, pump and roadside tea stalls.
  function shed(x,z,w=18,d=14){box(gameScene,w,5,d,mat(0xa58d69),x,2.5,z);const roofMesh=new THREE.Mesh(new THREE.ConeGeometry(w*.78,4,4),roof);roofMesh.position.set(x,7,z);roofMesh.rotation.y=Math.PI/4;gameScene.add(roofMesh);box(gameScene,4,3,.12,wood,x,1.5,z+d/2+.08,false);addBoxCollider(x,z,w,d,1.8);}
  shed(-520,630,19,15);shed(-880,590,15,13);
  for(const [x,z] of [[-740,330],[-535,445],[-900,700]]){box(gameScene,10,4,8,mat(0xd0b98e),x,2,z);const roofMesh=new THREE.Mesh(new THREE.ConeGeometry(7,3,4),roof);roofMesh.position.set(x,5.3,z);roofMesh.rotation.y=Math.PI/4;gameScene.add(roofMesh);box(gameScene,10,.45,1.1,wood,x,3.4,z+4.6,false);addWorldSign('TEA • SHOP',x,4.1,z+4.95,8,1.5,'#f4d69b');addBoxCollider(x,z,10,9,1.5);}
  // Water channels, field bunds and two extra paddy clusters.
  const cropGeo=new THREE.ConeGeometry(.22,1.25,4),cropMat=mat(0x5a8038),crops=new THREE.InstancedMesh(cropGeo,cropMat,950);let cropIndex=0;const fieldWater=mat(0x557e70,.28,.08),bund=mat(0x766d48);
  for(let row=0;row<2;row++)for(let col=0;col<5;col++){const x=-900+col*118,z=675+row*122;const pond=new THREE.Mesh(new THREE.PlaneGeometry(94,76),fieldWater);pond.rotation.x=-Math.PI/2;pond.position.set(x,.018,z);gameScene.add(pond);surfaceZones.push({x,z,halfW:47,halfD:38,rotation:0,surface:'mud'});for(const edge of [-1,1]){box(gameScene,96,.45,1.8,bund,x,.22,z+edge*39,false);box(gameScene,1.8,.45,78,bund,x+edge*48,.22,z,false);}for(let r=0;r<10;r++)for(let c=0;c<8;c++){const px=x-39+c*11,pz=z-32+r*7.1;dummy.position.set(px,.58,pz);dummy.scale.set(.8,.85,.8);dummy.rotation.y=rnd()*Math.PI;dummy.updateMatrix();crops.setMatrixAt(cropIndex++,dummy.matrix);}}
  crops.count=cropIndex;crops.instanceMatrix.needsUpdate=true;crops.castShadow=false;gameScene.add(crops);
  const canal=new THREE.Mesh(new THREE.PlaneGeometry(900,7),water);canal.rotation.x=-Math.PI/2;canal.position.set(-650,.025,625);gameScene.add(canal);surfaceZones.push({x:-650,z:625,halfW:450,halfD:4,rotation:0,surface:'water-edge'});
  for(let x=-930;x<-250;x+=18){for(const side of [-1,1])box(gameScene,.22,1.15,.22,wood,x,.58,690+side*52,false);if(x<-920)continue;box(gameScene,18,.12,.13,wood,x,.95,638,false);box(gameScene,18,.12,.13,wood,x,.95,742,false);}
  // Rural road bridge over the irrigation canal.
  const footDeck=box(gameScene,13,.7,14,mat(0x77756b),-650,.6,625,false);addBoxCollider(-650,625,13,14,1.2);for(const side of [-1,1])box(gameScene,.28,1.2,14,stone,-650+side*6.2,1.4,625,false);
  addLabel(gameScene,'PADDY FIELDS',-650,905,'#f4edc7');
}
function createCityAndIndustry(){
  // New civic district on the east side of Downtown.
  makeRoad(gameScene,860,-500,14,600);for(const z of [-760,-620,-480,-340])makeRoad(gameScene,860,z,280,13);
  addLandmark('FIRST NATIONAL BANK',790,-690,48,42,25,0x9aabac,0x39464a,'commercial');
  addLandmark('DISTRICT HOSPITAL',930,-690,48,43,37,0xd7d7cf,0x647477,'hospital');
  addLandmark('GREENFIELD SCHOOL',790,-550,48,42,17,0xd4b77d,0x8b573c,'school');
  addLandmark('CITY MALL',930,-550,48,42,28,0x788f93,0x35464b,'commercial');
  addLandmark('POLICE STATION',790,-410,48,42,19,0xb5b8ae,0x48575a,'police');
  addLandmark('FIRE & RESCUE',930,-410,48,42,19,0xb57b62,0x66463c,'commercial');
  // Street lighting is placed on the sidewalks rather than in the driving lanes.
  for(const x of [850,870])for(const z of [-735,-595,-455,-315])addStreetLight(x,z);
  makeRoad(gameScene,860,-270,280,13);
  addLandmark('GREENFIELD POST OFFICE',790,-205,44,35,13,0xc6b99b,0x725b45,'commercial');
  addLandmark('CITY SUPERMARKET',930,-205,44,35,17,0xa7b6a5,0x48574b,'commercial');
  // Workshops, warehouses and a container yard north of the race circuit.
  makeRoad(gameScene,470,275,470,14);for(const [x,z] of [[355,235],[485,235],[615,235]]){const wh=box(gameScene,68,17,48,mat(0x858d88),x,8.5,z);box(gameScene,70,1,50,mat(0x3d4948),x,17.5,z,false);for(let bay=0;bay<3;bay++){box(gameScene,10,8,.16,mat(0x283d43),x-20+bay*20,4.2,z+24.2,false);box(gameScene,10,.5,.22,mat(0xc4b99b),x-20+bay*20,8.5,z+24.3,false);}addBoxCollider(x,z,70,50,2);}
  const containerColors=[0x566b79,0x8d5545,0x6c775e,0x9a8b69];for(let i=0;i<12;i++){const x=350+(i%4)*38,z=340+Math.floor(i/4)*25;const c=box(gameScene,34,7,12,mat(containerColors[i%4]),x,3.5,z);for(let rib=0;rib<9;rib++)box(gameScene,.16,6.8,.18,mat(0x303b3e),x-15+rib*3.7,3.5,z+6.12,false);addBoxCollider(x,z,34,12,1.5);}
  // Petrol station with canopy, pumps and service garage.
  makeRoad(gameScene,250,285,240,13);box(gameScene,40,.7,24,mat(0xe1ddd0),250,7,260);for(const [x,z] of [[234,251],[266,251],[234,269],[266,269]])box(gameScene,.6,7,.6,mat(0x9ca9a5),x,3.5,z,false);
  for(const x of [238,250,262]){box(gameScene,2.1,2.8,2.2,mat(0xd4d8d2),x,1.7,260);box(gameScene,1.8,.55,.14,mat(0x2e4243),x,2.5,261.15,false);addBoxCollider(x,260,2.1,2.2,.3);}
  addWorldSign('OPEN ROAD FUEL',250,8,273,28,3,'#f2e6b7');
  addLandmark('AUTO WORKS GARAGE',345,355,32,25,9,0x777e7b,0x444b4a,'commercial');
}
function createRailwayStation(){
  // A compact regional station with two platforms, rails, sleepers, signals and a parked local train.
  const ballast=box(gameScene,36,.45,850,mat(0x665f50),922,.05,420,false);
  const railMat=mat(0x8b9696,.32,.82),sleeperMat=mat(0x463f34);for(const x of [918,926]){const rail=box(gameScene,.22,.3,850,railMat,x,.42,420,false);addBoxCollider(x,420,.45,850,.05);}
  const sleepers=new THREE.InstancedMesh(new THREE.BoxGeometry(12,.2,1.1),sleeperMat,108);const dummy=new THREE.Object3D();for(let i=0;i<108;i++){dummy.position.set(922,.25,-5+i*8);dummy.rotation.y=0;dummy.updateMatrix();sleepers.setMatrixAt(i,dummy.matrix);}sleepers.castShadow=false;gameScene.add(sleepers);
  box(gameScene,15,1.1,215,mat(0x8c8c81),903,.65,295);box(gameScene,15,1.1,215,mat(0x8c8c81),941,.65,295);addBoxCollider(903,295,15,215,1);addBoxCollider(941,295,15,215,1);
  // Platform shelters and passenger seating.
  for(const x of [903,941]){box(gameScene,16,.45,55,mat(0x58666a),x,7,295,false);for(const z of [273,317])box(gameScene,.35,6,.35,mat(0x697777),x,3.8,z,false);for(const z of [250,285,330,365])box(gameScene,5,1.1,1.2,mat(0x765b3f),x,1.2,z,false);}
  addLandmark('GREENFIELD RAILWAY STATION',840,275,62,38,15,0xc8bca0,0x76583e,'commercial');
  // Parked local train, deliberately static in this release.
  const train=box(gameScene,7.2,3.8,118,mat(0x537a86),922,3.1,300);box(gameScene,7.4,.65,118,mat(0xd8d8ce),922,5.1,300,false);for(let z=246;z<=352;z+=13)box(gameScene,.12,1.55,.16,mat(0x19343d),925.7,3.7,z,false);for(const z of [255,275,295,315,335,355])for(const x of [919,925]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.72,.72,.3,10),mat(0x25282a));wheel.rotation.z=Math.PI/2;wheel.position.set(x,1,z);gameScene.add(wheel);}addBoxCollider(922,300,8,120,1.5);
  for(const x of [885,960]){const pole=box(gameScene,.35,8,.35,mat(0x374447),x,4,180,false);box(gameScene,3,.22,.4,mat(0x374447),x,7.8,180,false);addCircleCollider(x,180,.5);}
  addWorldSign('RAILWAY • PLATFORM 01',903,8.2,405,18,2.5);
}
function createExpandedWorld(){
  createWindingMountain();createDenseNature();createVillageDetails();createCityAndIndustry();createRailwayStation();
  // Roadside signs, bus shelters and a rural market junction.
  for(const [x,z,label] of [[-570,305,'VILLAGE CENTRE'],[-365,-395,'FOREST ROUTE'],[330,180,'DOWNTOWN'],[720,360,'RAILWAY STATION']]){const post=new THREE.Mesh(new THREE.CylinderGeometry(.12,.15,4,6),mat(0x606b68));post.position.set(x,2,z);gameScene.add(post);addWorldSign(label,x,4.1,z+1.2,11,1.8);addCircleCollider(x,z,.35);}
  // Bus stops with shelters along the village and city connectors.
  for(const [x,z] of [[-610,190],[300,180],[735,-480]]){box(gameScene,9,.35,3.2,mat(0x566b69),x,2.5,z);for(const side of [-1,1])box(gameScene,.2,4,.2,mat(0x89958c),x+side*4,2,z,false);box(gameScene,7,2.2,.15,mat(0x8ab7bb),x,2.8,z+1.45,false);box(gameScene,6,.4,1.4,mat(0x765a3d),x,1,z,false);addBoxCollider(x,z,9,3.2,1);}
}

function createMenuScene(){
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(500,500),mat(0x273338));floor.rotation.x=-Math.PI/2;floor.position.y=-.12;menuScene.add(floor);
  for(let i=-100;i<=100;i+=12){const line=new THREE.Mesh(new THREE.BoxGeometry(500,.02,.13),mat(0x536066));line.position.set(0,.01,i);menuScene.add(line);}
  const road=new THREE.Mesh(new THREE.PlaneGeometry(22,420),mat(0x171e22));road.rotation.x=-Math.PI/2;road.position.set(0,.03,0);menuScene.add(road);
  for(let z=-200;z<200;z+=16)box(menuScene,.25,.04,7,mat(0xd7d1ae),0,.07,z,false);
  for(let i=0;i<9;i++){const h=15+Math.random()*40,w=12+Math.random()*20,d=12+Math.random()*18;box(menuScene,w,h,d,mat([0x2d4046,0x3d4948,0x536064][i%3]),-35-i*8,h/2,-150+i*38);box(menuScene,w,h*.8,d,mat([0x303e45,0x445253,0x626967][i%3]),45+i*7,h*.4,120-i*33);}
  const carA=makeCar(vehicleData[0]);carA.position.set(0,.1,30);menuScene.add(carA);carA.rotation.y=-.35;menuScene.userData.heroCar=carA;
  const carB=makeCar(vehicleData[5]);carB.scale.setScalar(.72);carB.position.set(-6,.1,-85);menuScene.add(carB);menuScene.userData.secondCar=carB;
  menuCamera.lookAt(0,1,0);
}

function rebuildShowcase(){
  if(showcaseCar)garageScene.remove(showcaseCar);
  showcaseCar=makeCar(vehicleData[browseCarIndex]);showcaseCar.position.set(0,0,0);showcaseCar.rotation.y=-.6;garageScene.add(showcaseCar);const bounds=new THREE.Box3().setFromObject(showcaseCar),center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());showcaseCar.position.sub(center);showcaseCar.position.y-=bounds.min.y-center.y;garageScene.userData.showcaseRadius=Math.max(size.x,size.y,size.z);garageScene.userData.showcaseTarget=new THREE.Vector3(0,size.y*.48,0);
  $('car-index').textContent=String(browseCarIndex+1).padStart(2,'0')+' / '+String(vehicleData.length).padStart(2,'0');
  const d=vehicleData[browseCarIndex];$('car-name').textContent=d.name;$('car-class').textContent=d.type;$('car-description').textContent=d.desc;$('car-drive').textContent=d.drive;$('car-weight').textContent=d.weight;$('car-top-speed').textContent=d.top+' KM/H';
  const statRoot=$('car-stats');statRoot.innerHTML='';for(const [label,key] of [['TOP SPEED','top'],['ACCELERATION','accel'],['HANDLING','handling'],['BRAKING','braking'],['GRIP','grip']]){const row=document.createElement('div');row.className='stat-row';const title=document.createElement('b');title.textContent=label;const track=document.createElement('div');track.className='stat-track';const fill=document.createElement('div');fill.className='stat-fill';fill.style.width=Math.min(100,d[key]/(key==='top'?3.5:1))+'%';track.append(fill);const val=document.createElement('span');val.className='stat-value';val.textContent=key==='top'?d.top:d[key];row.append(title,track,val);statRoot.append(row);}
  $('selected-note').textContent=browseCarIndex===chosenCarIndex?'✓ CURRENTLY SELECTED':' ';$('choose-car').textContent=browseCarIndex===chosenCarIndex?'✓ SELECTED — USE THIS CAR':'✓ CHOOSE THIS CAR';
}

function getKeyName(code){if(code==='CTRL'||code==='ControlLeft'||code==='ControlRight')return 'CTRL';if(code==='SPACE')return 'Space';if(code==='ArrowLeft')return '←';if(code==='ArrowRight')return '→';if(code==='ArrowUp')return '↑';if(code==='ArrowDown')return '↓';if(code.startsWith('Key'))return code.slice(3);if(code.startsWith('Digit'))return code.slice(5);return code;}
function buildKeybinds(){const root=$('keybind-list');root.innerHTML='';for(const [action,key] of Object.entries(bindings)){const row=document.createElement('div');row.className='keybind-row';const label=document.createElement('span');label.textContent=({accelerate:'Accelerate',brake:'Brake / reverse',left:'Steer left',right:'Steer right',handbrake:'Handbrake',cameraLock:'Toggle mouse pointer lock'})[action];const button=document.createElement('button');button.textContent=getKeyName(key);button.addEventListener('click',()=>{waitingForBinding=action;button.classList.add('listening');button.textContent='PRESS KEY';});row.append(label,button);root.append(row);}updateGuideControls();}
function updateGuideControls(){const map={accelerate:'guide-accelerate',brake:'guide-brake',left:'guide-left',right:'guide-right',handbrake:'guide-handbrake',cameraLock:'guide-camera-lock'};for(const [action,id] of Object.entries(map)){const el=$(id);if(el)el.textContent=getKeyName(bindings[action]||defaultBindings[action]);}}

function showScreen(id){currentScreen=id;document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));const el=$(id);if(el)el.classList.add('active');$('drive-hud').classList.remove('visible');updateTouchControls();if(id==='main-menu'){currentView='menu';isDriving=false;isPaused=false;}else if(id==='garage-screen'){currentView='garage';browseCarIndex=chosenCarIndex;rebuildShowcase();}else if(id==='settings-screen'){currentView='menu';}else if(id==='guide-screen'){currentView='menu';}else if(id==='pause-screen'){currentView='game';}}
function startGame(){if(!worldReady)return;requestGameFullscreen();showScreen('');document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));currentScreen='game';currentView='game';isDriving=true;isPaused=false;$('drive-hud').classList.add('visible');updateTouchControls();$('drive-user').textContent=$('username').value.trim()||'DRIVER';if(playerCar)gameScene.remove(playerCar);playerCar=makeCar(vehicleData[chosenCarIndex]);playerCar.position.set(160,terrainHeightAt(160,260),260);heading=0;speed=0;lateralSpeed=0;manualGear=1;gameScene.add(playerCar);cameraYaw=0;cameraPitch=-0.16;cameraRightMouseHeld=false;cameraPointerActive=false;cameraLocked=false;cameraTarget.set(0,6,276);cameraLook.set(0,1,250);}
function requestGameFullscreen(){const root=$('game-root');if(document.fullscreenElement||!root?.requestFullscreen)return;try{const p=root.requestFullscreen({navigationUI:'hide'});if(p?.catch)p.catch(()=>{});}catch(_){}}
function exitGameFullscreen(){if(document.fullscreenElement&&document.exitFullscreen){try{const p=document.exitFullscreen();if(p?.catch)p.catch(()=>{});}catch(_){}}}
function shiftGear(step){if(settings.auto||!isDriving||isPaused)return;manualGear=THREE.MathUtils.clamp(manualGear+step,1,MAX_FORWARD_GEAR);updateGearDisplay();}
function updateGearDisplay(){const el=$('gear-number');if(el)el.textContent=settings.auto?'AUTO':(speed<-.5?'R':String(manualGear));}
function pauseGame(){if(!isDriving)return;isPaused=true;cameraRightMouseHeld=false;if(document.pointerLockElement===renderer.domElement)document.exitPointerLock?.();showScreen('pause-screen');}
function resumeGame(){isPaused=false;document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));currentScreen='game';currentView='game';$('drive-hud').classList.add('visible');updateTouchControls();}
function toMenu(){isDriving=false;isPaused=false;speed=0;exitGameFullscreen();cameraRightMouseHeld=false;if(document.pointerLockElement===renderer.domElement)document.exitPointerLock?.();showScreen('main-menu');}

function readSettings(){try{const s=JSON.parse(localStorage.getItem('openroad-settings')||'null');if(s){settings={...settings,...s.settings};bindings={...bindings,...s.bindings};chosenCarIndex=Math.max(0,Math.min(vehicleData.length-1,s.chosenCarIndex??0));}}catch(e){} }
function saveSettings(){try{localStorage.setItem('openroad-settings',JSON.stringify({settings,bindings,chosenCarIndex}));}catch(e){}}
function syncSettingsUI(){ $('sensitivity').value=settings.sensitivity;$('sensitivity-value').textContent=settings.sensitivity+'%';$('camera-smoothing').value=settings.camera;$('camera-value').textContent=settings.camera+'%';$('camera-sensitivity').value=settings.cameraSensitivity;$('camera-sensitivity-value').textContent=settings.cameraSensitivity+'%';$('steering-assist').checked=settings.assist;$('transmission-mode').value=settings.auto?'auto':'manual';$('speed-units').value=settings.units;$('show-minimap').checked=settings.minimap;buildKeybinds(); }

function setupEvents(){
  document.querySelectorAll('[data-screen]').forEach(btn=>btn.addEventListener('click',()=>{const target=btn.dataset.screen;if(target==='play')startGame();else if(target==='garage')showScreen('garage-screen');else if(target==='guide')showScreen('guide-screen');else if(target==='settings'){settingsReturnScreen='main-menu';showScreen('settings-screen');}}));
  document.querySelectorAll('[data-back]').forEach(btn=>btn.addEventListener('click',()=>showScreen(btn.closest('#settings-screen')?settingsReturnScreen:'main-menu')));
  document.querySelectorAll('[data-action="open-session"]').forEach(btn=>btn.addEventListener('click',openSessionPanel));
  $('prev-car').addEventListener('click',()=>{browseCarIndex=(browseCarIndex-1+vehicleData.length)%vehicleData.length;rebuildShowcase();});$('next-car').addEventListener('click',()=>{browseCarIndex=(browseCarIndex+1)%vehicleData.length;rebuildShowcase();});
  $('choose-car').addEventListener('click',()=>{chosenCarIndex=browseCarIndex;saveSettings();rebuildShowcase();});
  $('resume-game').addEventListener('click',()=>{resumeGame();requestGameFullscreen();});$('pause-settings').addEventListener('click',()=>{settingsReturnScreen='pause-screen';showScreen('settings-screen');});$('pause-menu').addEventListener('click',toMenu);$('pause-session').addEventListener('click',openSessionPanel);$('hud-session').addEventListener('click',openSessionPanel);
  $('close-session').addEventListener('click',closeSessionPanel);$('session-overlay').addEventListener('click',e=>{if(e.target===$('session-overlay'))closeSessionPanel();});
  $('host-session').addEventListener('click',hostSession);$('join-session').addEventListener('click',joinSession);
  $('join-code').addEventListener('input',e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g,'').slice(0,6);});
  $('copy-room-code').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(sessionCode);$('copy-room-code').textContent='COPIED';}catch(e){$('copy-room-code').textContent='SELECT CODE ABOVE';}});
  $('allow-joins').addEventListener('change',e=>{allowNewPlayers=e.target.checked;updateSessionUI();});$('active-player-limit').addEventListener('change',e=>{maxSessionPlayers=Number(e.target.value)||4;updateSessionUI();});$('leave-session').addEventListener('click',()=>leaveSession());
  $('sensitivity').addEventListener('input',e=>{settings.sensitivity=+e.target.value;$('sensitivity-value').textContent=settings.sensitivity+'%';saveSettings();});
  $('camera-smoothing').addEventListener('input',e=>{settings.camera=+e.target.value;$('camera-value').textContent=settings.camera+'%';saveSettings();});
  $('camera-sensitivity').addEventListener('input',e=>{settings.cameraSensitivity=+e.target.value;$('camera-sensitivity-value').textContent=settings.cameraSensitivity+'%';saveSettings();});
  $('steering-assist').addEventListener('change',e=>{settings.assist=e.target.checked;saveSettings();});$('transmission-mode').addEventListener('change',e=>{settings.auto=e.target.value==='auto';manualGear=1;updateGearDisplay();updateTouchControls();saveSettings();});$('speed-units').addEventListener('change',e=>{settings.units=e.target.value;saveSettings();});$('show-minimap').addEventListener('change',e=>{settings.minimap=e.target.checked;$('minimap').style.display=settings.minimap?'block':'none';saveSettings();});
  $('reset-keys').addEventListener('click',()=>{bindings={...defaultBindings};buildKeybinds();saveSettings();});
  $('gear-down').addEventListener('pointerdown',e=>{e.preventDefault();shiftGear(-1);});$('gear-up').addEventListener('pointerdown',e=>{e.preventDefault();shiftGear(1);});
  window.addEventListener('keydown',e=>{
    if(waitingForBinding){e.preventDefault();const key=e.code==='Space'?'SPACE':e.code;if(!['Escape','Tab'].includes(e.code)){bindings[waitingForBinding]=key;waitingForBinding=null;buildKeybinds();saveSettings();}return;}
    if(e.code==='Escape'){if($('session-overlay').classList.contains('visible'))closeSessionPanel();else if(isDriving&&!isPaused)pauseGame();else if(isPaused){resumeGame();requestGameFullscreen();}return;}
    if(!settings.auto&&isDriving&&!isPaused&&(e.code==='KeyQ'||e.code==='KeyE')){e.preventDefault();shiftGear(e.code==='KeyQ'?-1:1);return;}
    const cameraToggle=bindings.cameraLock||'CTRL';
    const togglePressed=(cameraToggle==='CTRL'&&(e.code==='ControlLeft'||e.code==='ControlRight'))||e.code===cameraToggle;
    if(togglePressed&&!e.repeat&&isDriving&&!isPaused){if(!cameraLocked){cameraLocked=true;cameraRightMouseHeld=false;try{const result=renderer.domElement.requestPointerLock?.();if(result?.catch)result.catch(err=>{cameraLocked=false;console.warn('Pointer lock unavailable:',err);});}catch(err){cameraLocked=false;console.warn('Pointer lock unavailable:',err);}}else{cameraLocked=false;if(document.pointerLockElement===renderer.domElement)document.exitPointerLock?.();}return;}
    handleMenuDpad(e);
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)&&isDriving)e.preventDefault();
    keysDown.add(e.code);
  });
  window.addEventListener('keyup',e=>keysDown.delete(e.code));
  window.addEventListener('blur',()=>{keysDown.clear();touchActions.clear();cameraRightMouseHeld=false;cameraPointerActive=false;if(document.pointerLockElement===renderer.domElement)document.exitPointerLock?.();});
  document.addEventListener('pointerlockchange',()=>{pointerLockActive=document.pointerLockElement===renderer.domElement;cameraLocked=pointerLockActive;cameraPointerActive=false;});
  renderer.domElement.addEventListener('contextmenu',e=>{if(isDriving)e.preventDefault();});
  renderer.domElement.addEventListener('pointerdown',e=>{
    if(!isDriving||isPaused)return;
    if(e.pointerType==='touch'){if(e.target.closest('#touch-controls'))return;cameraRightMouseHeld=true;cameraPointerActive=true;cameraLastPointerX=e.clientX;cameraLastPointerY=e.clientY;return;}
    if(e.button!==2)return;
    e.preventDefault();cameraRightMouseHeld=true;cameraPointerActive=true;
    cameraLastPointerX=e.clientX;cameraLastPointerY=e.clientY;
    renderer.domElement.setPointerCapture?.(e.pointerId);
  });
  renderer.domElement.addEventListener('pointermove',e=>{
    if(!isDriving||isPaused||(!pointerLockActive&&!cameraRightMouseHeld))return;
    const dx=pointerLockActive?(e.movementX||0):e.clientX-cameraLastPointerX;
    const dy=pointerLockActive?(e.movementY||0):e.clientY-cameraLastPointerY;
    cameraLastPointerX=e.clientX;cameraLastPointerY=e.clientY;
    cameraYaw-=dx*cameraMouseSensitivity();
    cameraPitch=THREE.MathUtils.clamp(cameraPitch-dy*cameraMouseSensitivity(),CAMERA_PITCH_MIN,CAMERA_PITCH_MAX);
  });
  const stopCameraPointer=()=>{cameraRightMouseHeld=false;cameraPointerActive=false;};
  renderer.domElement.addEventListener('pointerup',e=>{if(e.button===2||e.pointerType==='touch')stopCameraPointer();});
  renderer.domElement.addEventListener('pointercancel',stopCameraPointer);
  renderer.domElement.addEventListener('lostpointercapture',stopCameraPointer);
  document.querySelectorAll('[data-touch]').forEach(btn=>{
    const action=btn.dataset.touch;btn.addEventListener('pointerdown',e=>{e.preventDefault();touchActions.add(action);btn.classList.add('pressed');btn.setPointerCapture?.(e.pointerId);});
    const release=e=>{e.preventDefault?.();touchActions.delete(action);btn.classList.remove('pressed');};
    btn.addEventListener('pointerup',release);btn.addEventListener('pointercancel',release);btn.addEventListener('lostpointercapture',release);
  });
  window.addEventListener('resize',onResize);window.addEventListener('gamepadconnected',()=>sessionStatus('Controller connected.'));window.addEventListener('gamepaddisconnected',()=>sessionStatus('Controller disconnected.'));
}
function getGamepadInput(){
  const pads=navigator.getGamepads?.()||[];
  for(const pad of pads){if(!pad)continue;return {steer:Math.abs(pad.axes?.[0]||0)>.14?(pad.axes[0]>0?1:-1):0,throttle:(pad.buttons?.[7]?.value||0)>.18||!!pad.buttons?.[0]?.pressed,brake:(pad.buttons?.[6]?.value||0)>.18};}
  return {steer:0,throttle:false,brake:false};
}
function updateTouchControls(){const root=$('touch-controls');if(root){root.classList.toggle('visible',isDriving&&!isPaused&&('ontouchstart'in window||navigator.maxTouchPoints>0));root.classList.toggle('manual-mode',!settings.auto);}}
function sessionStatus(message){$('session-status').textContent=message;}
function openSessionPanel(){lastSessionFocus=document.activeElement;$('session-overlay').classList.add('visible');$('session-overlay').setAttribute('aria-hidden','false');updateSessionUI();$('close-session').focus();}
function closeSessionPanel(){ $('session-overlay').classList.remove('visible');$('session-overlay').setAttribute('aria-hidden','true');if(lastSessionFocus?.focus)lastSessionFocus.focus();}
function updateSessionUI(){
  const active=sessionRole!=='none';$('session-setup').hidden=active;$('session-active').hidden=!active;
  $('room-code-display').textContent=sessionCode||'------';$('allow-joins').checked=allowNewPlayers;$('active-player-limit').value=String(maxSessionPlayers);
  const list=$('session-player-list');list.innerHTML='';
  if(sessionRole==='host'){const title=document.createElement('div');title.textContent=`${sessionConnections.size+1} / ${maxSessionPlayers} drivers connected`;list.append(title);
    for(const [id,item] of sessionConnections){const row=document.createElement('div');row.className='session-player-row';const name=document.createElement('span');name.textContent=item.name||item.state?.name||'DRIVER';const kick=document.createElement('button');kick.type='button';kick.textContent='KICK';kick.addEventListener('click',()=>kickPlayer(id));row.append(name,kick);list.append(row);}
  }else list.textContent='Connected to host';
  $('leave-session').textContent=sessionRole==='host'?'END HOST SESSION':'DISCONNECT';
  if(sessionRole==='guest'){$('allow-joins').disabled=true;$('active-player-limit').disabled=true;}else{$('allow-joins').disabled=false;$('active-player-limit').disabled=false;}
}
function kickPlayer(peerId){if(sessionRole!=='host')return;const item=sessionConnections.get(peerId);if(!item)return;const conn=item.conn||item;try{if(conn.open)conn.send({type:'kicked',message:'The host removed you from this session.'});}catch(e){}setTimeout(()=>{try{conn.close();}catch(e){}},120);sessionConnections.delete(peerId);removeRemotePlayer(peerId);updateSessionUI();broadcastWorld();}

function randomRoomCode(){const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let out='';const bytes=new Uint8Array(6);crypto.getRandomValues(bytes);for(const b of bytes)out+=alphabet[b%alphabet.length];return out;}
function getPeerConstructor(){return window.Peer||null;}
function sessionPeerError(err){console.error('OPEN ROAD session error:',err);const message=err?.type==='unavailable-id'?'That room code is already in use. End it and create a new room.':err?.type==='peer-unavailable'?'Room not found. Check the code and make sure the host is online.':`Network connection failed (${err?.type||'unknown'}). Check your connection and try again.`;sessionStatus(message);}
function makePlayerState(id){return {id,name:sessionName||$('username').value.trim()||'DRIVER',car:chosenCarIndex,x:playerCar?.position.x||0,z:playerCar?.position.z||260,heading,speed};}
function attachRemotePlayer(state){
  if(!state||state.id==='local')return;
  let entry=remotePlayers.get(state.id);
  if(!entry){const index=Math.max(0,Math.min(vehicleData.length-1,Number(state.car)||0));const car=makeCar(vehicleData[index]);const labelCanvas=document.createElement('canvas');labelCanvas.width=512;labelCanvas.height=96;const c=labelCanvas.getContext('2d');c.fillStyle='rgba(4,12,14,.78)';c.fillRect(0,0,512,96);c.font='bold 42px Arial';c.textAlign='center';c.fillStyle='#d8ffc2';c.fillText(String(state.name||'DRIVER').slice(0,18),256,64);const texture=new THREE.CanvasTexture(labelCanvas);const label=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false}));label.scale.set(5,1,1);label.position.y=3.3;car.add(label);gameScene.add(car);entry={car,texture};remotePlayers.set(state.id,entry);}
  const carIndex=Math.max(0,Math.min(vehicleData.length-1,Number(state.car)||0));
  if(entry.car.userData.vehicleData!==vehicleData[carIndex]){gameScene.remove(entry.car);entry.texture?.dispose();remotePlayers.delete(state.id);return attachRemotePlayer(state);}
  const rx=Number(state.x)||0,rz=Number(state.z)||0;entry.car.position.set(rx,terrainHeightAt(rx,rz),rz);entry.car.rotation.y=Number(state.heading)||0;
}
function removeRemotePlayer(id){const entry=remotePlayers.get(id);if(entry){gameScene.remove(entry.car);entry.texture?.dispose();remotePlayers.delete(id);}}
function broadcastWorld(){
  if(sessionRole!=='host'||!sessionPeer)return;
  const players=[makePlayerState('host'),...Array.from(sessionConnections.keys()).map(id=>({id,...(sessionConnections.get(id).state||{})}))];
  const packet={type:'world',players};for(const item of sessionConnections.values()){const conn=item.conn||item;if(conn.open)conn.send(packet);}
}
function handleHostPacket(conn,msg){
  if(!msg||typeof msg!=='object')return;
  if(msg.type==='hello'){const item=sessionConnections.get(conn.peer);if(item)item.name=String(msg.name||'DRIVER').slice(0,18);conn.send({type:'welcome',code:sessionCode});broadcastWorld();}
  if(msg.type==='state'){
    const item=sessionConnections.get(conn.peer);if(item)item.state={name:String(msg.state?.name||'DRIVER').slice(0,18),car:Number(msg.state?.car)||0,x:Number(msg.state?.x)||0,z:Number(msg.state?.z)||0,heading:Number(msg.state?.heading)||0,speed:Number(msg.state?.speed)||0};
    const state=item?.state;if(state)attachRemotePlayer({id:conn.peer,...state});broadcastWorld();
  }
}
async function hostSession(){
  if(sessionRole!=='none')return;
  const PeerCtor=getPeerConstructor();if(!PeerCtor){sessionStatus('Multiplayer library could not load. Refresh while online and try again.');return;}
  sessionName=$('username').value.trim()||'DRIVER';maxSessionPlayers=Number($('host-player-limit').value)||4;allowNewPlayers=true;sessionCode=randomRoomCode();sessionStatus('Starting host session…');
  const peerId='or'+sessionCode.toLowerCase();
  try{sessionPeer=new PeerCtor(peerId);sessionPeer.on('open',()=>{sessionRole='host';sessionStatus('You are hosting. Share the code with friends. Keep this tab open.');updateSessionUI();});
    sessionPeer.on('connection',conn=>{
      if(!allowNewPlayers||sessionConnections.size+1>=maxSessionPlayers){conn.on('open',()=>{conn.send({type:'full'});conn.close();});return;}
      conn.on('open',()=>{sessionConnections.set(conn.peer,{conn,state:null,name:'DRIVER'});updateSessionUI();conn.send({type:'welcome',code:sessionCode});broadcastWorld();});
      conn.on('data',msg=>handleHostPacket(conn,msg));conn.on('close',()=>{sessionConnections.delete(conn.peer);removeRemotePlayer(conn.peer);updateSessionUI();broadcastWorld();});
      conn.on('error',err=>sessionPeerError(err));
    });sessionPeer.on('error',sessionPeerError);
  }catch(err){sessionPeerError(err);}
}
async function joinSession(){
  if(sessionRole!=='none')return;
  const code=$('join-code').value.trim().toUpperCase();if(!/^[A-HJ-NP-Z2-9]{6}$/.test(code)){sessionStatus('Enter a valid six-character room code.');return;}
  const PeerCtor=getPeerConstructor();if(!PeerCtor){sessionStatus('Multiplayer library could not load. Refresh while online and try again.');return;}
  sessionStatus('Connecting to host…');sessionName=$('username').value.trim()||'DRIVER';sessionCode=code;
  try{sessionPeer=new PeerCtor();sessionPeer.on('open',()=>{const conn=sessionPeer.connect('or'+code.toLowerCase(),{reliable:false});sessionConnections.set('host',{conn,state:null});
      conn.on('open',()=>{sessionRole='guest';conn.send({type:'hello',name:sessionName});sessionStatus('Connected. Joining the host world…');updateSessionUI();if(!isDriving)startGame();});
      conn.on('data',msg=>{if(msg?.type==='full'){sessionStatus('This session is full.');leaveSession(false);return;}if(msg?.type==='kicked'){sessionStatus(msg.message||'The host removed you from this session.');leaveSession(false);return;}if(msg?.type==='welcome'){sessionRole='guest';sessionCode=code;sessionStatus('Connected to host.');updateSessionUI();}
        if(msg?.type==='world'&&Array.isArray(msg.players)){const alive=new Set();for(const state of msg.players){if((sessionRole==='host'&&state.id==='host')||state.id===sessionPeer.id)continue;alive.add(state.id);attachRemotePlayer(state);}for(const id of remotePlayers.keys())if(!alive.has(id))removeRemotePlayer(id);}
      });conn.on('close',()=>{sessionStatus('Host disconnected.');leaveSession(false);});conn.on('error',sessionPeerError);
    });sessionPeer.on('error',err=>{sessionPeerError(err);});
  }catch(err){sessionPeerError(err);}
}
function leaveSession(showMessage=true){
  for(const item of sessionConnections.values()){const conn=item.conn||item;if(conn?.close)try{conn.close();}catch(e){}}
  sessionConnections.clear();for(const id of [...remotePlayers.keys()])removeRemotePlayer(id);
  if(sessionPeer){try{sessionPeer.destroy();}catch(e){}sessionPeer=null;}
  sessionRole='none';sessionCode='';if(showMessage)sessionStatus('Session ended. You can create another room or join a friend.');updateSessionUI();
}
function updateNetwork(dt){
  if(sessionRole==='none'||!sessionPeer||!playerCar)return;
  networkTick+=dt;if(networkTick<.1)return;networkTick=0;
  if(sessionRole==='host'){broadcastWorld();return;}
  const host=sessionConnections.get('host')?.conn;if(host?.open)host.send({type:'state',state:makePlayerState(sessionPeer.id)});
}
function handleMenuDpad(e){
  if(isDriving||$('session-overlay').classList.contains('visible'))return;
  const active=document.activeElement;if(active&&(active.tagName==='INPUT'||active.tagName==='SELECT'||active.isContentEditable))return;
  const keys=['ArrowDown','ArrowRight','ArrowUp','ArrowLeft'];if(!keys.includes(e.code))return;
  const focusables=[...document.querySelectorAll('.screen.active button:not([disabled]),.screen.active input:not([disabled]),.screen.active select:not([disabled])')].filter(el=>el.getClientRects().length);
  if(!focusables.length)return;e.preventDefault();const current=focusables.indexOf(active);const next=(current+(e.code==='ArrowUp'||e.code==='ArrowLeft'?-1:1)+focusables.length)%focusables.length;focusables[next].focus();
}
function bindingPressed(name){const k=bindings[name];let pressed=k==='SPACE'?keysDown.has('Space'):k.length===1?(keysDown.has('Key'+k.toUpperCase())||keysDown.has(k)):keysDown.has(k);if(name==='accelerate')pressed||=keysDown.has('ArrowUp');if(name==='brake')pressed||=keysDown.has('ArrowDown');if(name==='left')pressed||=keysDown.has('ArrowLeft');if(name==='right')pressed||=keysDown.has('ArrowRight');return pressed;}

function updateDriving(dt){
  if(!isDriving||isPaused||!playerCar)return;
  if($('session-overlay').classList.contains('visible')){updateNetwork(dt);return;}
  const d=vehicleData[chosenCarIndex],forward=bindingPressed('accelerate'),brake=bindingPressed('brake'),left=bindingPressed('left'),right=bindingPressed('right');
  handbrake=bindingPressed('handbrake')||touchActions.has('handbrake');
  const pad=getGamepadInput();
  throttleInput=(forward||touchActions.has('accelerate')||pad.throttle)?1:0;
  brakeInput=(brake||touchActions.has('brake')||pad.brake)?1:0;
  const steerLeft=left||touchActions.has('left'),steerRight=right||touchActions.has('right');
  steerInput=(steerLeft?1:0)-(steerRight?1:0)-pad.steer;
  steerInput=THREE.MathUtils.clamp(steerInput,-1,1);if(Math.abs(steerInput)<.08)steerInput=0;
  const px=playerCar.position.x,pz=playerCar.position.z,surface=getSurfaceInfo(px,pz);
  const baseMaxSpeed=d.top/3.6*1.08;
  const gearSpeedCaps=[0.28,0.43,0.60,0.76,0.90,1.08];
  const gearRatio=settings.auto?1:gearSpeedCaps[manualGear-1];
  const maxSpeed=baseMaxSpeed,allowedSpeed=maxSpeed*surface.speed*gearRatio;
  const speedRatio=Math.min(1,Math.abs(speed)/(maxSpeed||1));
  const steeringLoad=Math.abs(steerInput)*speedRatio;
  const steeringAcceleration=1-.17*steeringLoad; // heavy steering uses a little engine power and tyre grip
  const accel=(2.2+d.accel/34)*surface.accel*steeringAcceleration*(settings.auto?1:(1.2-manualGear*.075));
  if(throttleInput){if(speed<allowedSpeed)speed+=accel*dt;else speed-=surface.drag*.8*dt;}
  else speed*=Math.pow(.985,dt*60);
  if(brakeInput){if(speed>0)speed=Math.max(0,speed-(5+d.braking/13)*dt);else speed=Math.max(-12,speed-2.4*dt);}
  if(handbrake)speed*=Math.pow(.975,dt*60);
  // Surface-specific rolling resistance gradually pulls the car toward each terrain's speed ceiling.
  if(Math.abs(speed)>allowedSpeed){const excess=Math.abs(speed)-allowedSpeed;speed-=Math.sign(speed)*Math.min(excess,(surface.drag+excess*.55)*dt);}
  speed=THREE.MathUtils.clamp(speed,-(12*surface.speed),settings.auto?maxSpeed:Math.min(maxSpeed,allowedSpeed));
  const grip=surface.grip*(handbrake?.34:1);
  const turnScale=(.35+speedRatio*.95)*(d.handling/80)*(settings.sensitivity/65)*(.72+surface.grip*.28)*(handbrake?1.16:1);
  heading+=steerInput*turnScale*dt*(speed>=0?1:-1);
  // Lateral velocity produces controlled slip on grass, dirt and especially with the handbrake.
  lateralSpeed+=steerInput*Math.abs(speed)*(1-grip)*.55*dt;
  lateralSpeed*=Math.exp(-(handbrake?0.92:1.1+surface.grip*.55)*dt);
  const lateralLimit=Math.max(0.4,Math.abs(speed)*(surface.grip<.7?.34:.19));
  lateralSpeed=THREE.MathUtils.clamp(lateralSpeed,-lateralLimit,lateralLimit);
  const moveX=(Math.sin(heading)*speed+Math.cos(heading)*lateralSpeed)*dt;
  const moveZ=(Math.cos(heading)*speed-Math.sin(heading)*lateralSpeed)*dt;
  const nextX=THREE.MathUtils.clamp(px+moveX,-990,990),nextZ=THREE.MathUtils.clamp(pz+moveZ,-990,990);
  const oldMountainY=mountainHeightAt(px,pz),newMountainY=mountainHeightAt(nextX,nextZ),distance=Math.max(.05,Math.hypot(nextX-px,nextZ-pz));
  const grade=(newMountainY-oldMountainY)/distance;
  if(grade>0)speed=Math.max(0,speed-9.81*grade*dt*.34);else if(grade<-.035)speed=Math.min(settings.auto?maxSpeed:allowedSpeed,speed+Math.min(1.6,-grade*9.81)*dt*.12);
  if(pointBlocked(nextX,nextZ)){
    // Separate axis tests let the car scrape along an obstacle instead of sticking to it.
    const blockX=pointBlocked(nextX,pz),blockZ=pointBlocked(px,nextZ);
    if(!blockX){playerCar.position.x=nextX;}
    if(!blockZ){playerCar.position.z=nextZ;}
    speed*=-.12;lateralSpeed*=-.22;
  }else{playerCar.position.x=nextX;playerCar.position.z=nextZ;}
  playerCar.position.y=terrainHeightAt(playerCar.position.x,playerCar.position.z);
  playerCar.rotation.y=heading;playerCar.rotation.z=THREE.MathUtils.damp(playerCar.rotation.z,-steerInput*speedRatio*.045-lateralSpeed*.004,5,dt);
  playerCar.userData.wheels.forEach(w=>{w.rotation.x+=(speed+lateralSpeed*.2)*dt*1.8;w.rotation.y=steerInput*.12;});
  const followYaw=heading+cameraYaw;
  const horizontal=Math.cos(cameraPitch)*13;
  const desired=playerCar.position.clone().add(new THREE.Vector3(-Math.sin(followYaw)*horizontal,7.2-Math.sin(cameraPitch)*13,-Math.cos(followYaw)*horizontal));
  desired.y+=Math.min(4,Math.abs(speed)*.025);
  const lookDirection=new THREE.Vector3(Math.sin(followYaw)*Math.cos(cameraPitch),Math.sin(cameraPitch),Math.cos(followYaw)*Math.cos(cameraPitch));
  const targetLook=playerCar.position.clone().add(new THREE.Vector3(0,1.15,0)).add(lookDirection.multiplyScalar(4));
  const lerp=1-(1-settings.camera/100)*.85;
  gameCamera.position.lerp(desired,Math.min(1,dt*(2+lerp*8)));
  cameraLook.lerp(targetLook,Math.min(1,dt*8));
  gameCamera.lookAt(cameraLook);
  const kmh=Math.hypot(speed,lateralSpeed)*3.6,value=settings.units==='kmh'?kmh:kmh*.621371;$('speed-number').textContent=Math.round(value);$('speed-unit').textContent=settings.units.toUpperCase();updateGearDisplay();
  const x=playerCar.position.x,z=playerCar.position.z;
  lastLocation=Math.hypot(x-mountainSpec.x,z-mountainSpec.z)<mountainSpec.radius+35?'CLOUDPEAK MOUNTAIN':x>760&&z>20&&z<600?'GREENFIELD RAILWAY':x>330&&z< -130?'DOWNTOWN':x<-300&&z>240?'GREENFIELD VILLAGE':x<-300&&z< -250?'PINE RIDGE TRAILS':x>300&&z>350?'ELDHO MOTOR CIRCUIT':Math.abs(z)<75?'RIVER CROSSING':'OPEN HIGHWAY';
  $('location-name').textContent=lastLocation;updateMinimap(x,z);updateNetwork(dt);
}
function updateMinimap(x,z){const c=$('minimap');if(!settings.minimap||!c)return;const ctx=c.getContext('2d'),w=c.width,h=c.height;ctx.clearRect(0,0,w,h);ctx.fillStyle='rgba(15,27,26,.92)';ctx.fillRect(0,0,w,h);const scale=w/2000;ctx.save();ctx.translate(w/2,h/2);ctx.scale(1,-1);ctx.fillStyle='#34798e';ctx.fillRect(-w/2,-39*scale,w,78*scale);ctx.fillStyle='#3e4848';ctx.fillRect(-w/2,180*scale,w,22*scale);ctx.fillRect(160*scale,-h/2,22*scale,h);ctx.fillRect(-620*scale,-h/2,15*scale,h);ctx.fillStyle='#687c58';ctx.fillRect(-950*scale,-950*scale,570*scale,650*scale);ctx.fillStyle='#68777c';ctx.fillRect(330*scale,-850*scale,440*scale,400*scale);ctx.fillRect(720*scale,-800*scale,280*scale,600*scale);ctx.strokeStyle='#bbb89a';ctx.lineWidth=2;ctx.strokeRect((600-265)*scale,(600-190)*scale,530*scale,380*scale);ctx.strokeStyle='#a1b77d';ctx.beginPath();ctx.arc(-710*scale,610*scale,232*scale,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#b8c4ac';ctx.beginPath();ctx.moveTo(922*scale,-5*scale);ctx.lineTo(922*scale,-845*scale);ctx.stroke();ctx.fillStyle='#b2f574';ctx.beginPath();ctx.arc(x*scale,-z*scale,4.5,0,Math.PI*2);ctx.fill();ctx.restore();}

function onResize(){const w=window.innerWidth,h=window.innerHeight;renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,window.innerWidth<820?1.15:1.4));renderer.setSize(w,h);for(const c of [menuCamera,gameCamera]){c.aspect=w/h;c.updateProjectionMatrix();}const stage=$('garage-stage');if(stage){const r=stage.getBoundingClientRect();if(r.width>0&&r.height>0){garageCamera.aspect=r.width/r.height;garageCamera.updateProjectionMatrix();}}updateTouchControls();}
function renderGarage(){const rect=$('garage-stage').getBoundingClientRect();const dpr=renderer.getPixelRatio();const x=Math.max(0,Math.floor(rect.left*dpr)),y=Math.max(0,Math.floor((window.innerHeight-rect.bottom)*dpr)),w=Math.max(1,Math.floor(rect.width*dpr)),h=Math.max(1,Math.floor(rect.height*dpr));garageCamera.aspect=rect.width/Math.max(1,rect.height);garageCamera.updateProjectionMatrix();renderer.clear();renderer.setScissorTest(true);renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h);renderer.render(garageScene,garageCamera);renderer.setScissorTest(false);renderer.setViewport(0,0,window.innerWidth*dpr,window.innerHeight*dpr);}
function animate(timestamp){requestAnimationFrame(animate);clock.update(timestamp);const dt=Math.min(clock.getDelta(),.05),t=clock.getElapsed();updateDriving(dt);
  if(currentView==='menu'){
    const hero=menuScene.userData.heroCar,second=menuScene.userData.secondCar;if(hero){hero.position.z=24+Math.sin(t*.35)*10;hero.rotation.y=-.35+Math.sin(t*.23)*.08;}if(second){second.position.x=-7+Math.sin(t*.4)*2;second.rotation.y=.2+Math.sin(t*.3)*.1;}
    menuCamera.position.x=10+Math.sin(t*.13)*2;menuCamera.position.y=7+Math.sin(t*.2)*.5;menuCamera.lookAt(0,1,0);renderer.render(menuScene,menuCamera);
  }else if(currentView==='garage'){
    if(showcaseCar){showcaseCar.rotation.y=t*.28;const target=garageScene.userData.showcaseTarget||new THREE.Vector3(0,1,0),radius=garageScene.userData.showcaseRadius||5;garageCamera.position.set(radius*1.55,radius*.72,radius*2.05);garageCamera.lookAt(target);}renderGarage();
  }else if(currentView==='game'){
    renderer.render(gameScene,gameCamera);
  }else{renderer.render(menuScene,menuCamera);}
}

async function init(){readSettings();syncSettingsUI();setupEvents();createMenuScene();createWorld();rebuildShowcase();onResize();updateSessionUI();worldReady=true;loading.classList.add('hidden');animate();if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(err=>console.warn('PWA offline cache unavailable:',err));}
init().catch(err=>{console.error(err);loading.textContent='COULD NOT LOAD 3D ENGINE — CHECK YOUR INTERNET CONNECTION';});
