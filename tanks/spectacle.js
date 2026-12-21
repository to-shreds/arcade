// Renderer only. Every motion is sampled from the saved shot clock. No
// timers, ambient randomness or gameplay state are needed on either client.
const tau=Math.PI*2, {sin,cos}=Math;
const unit=x=>Math.max(0,Math.min(1,x));
const ease=x=>unit(x)**2*(3-2*unit(x));
function noise(n){
  let a=Math.imul(n|0,0x45d9f3b);
  a=Math.imul(a^(a>>>16),0x45d9f3b);
  return ((a^(a>>>16))>>>0)/4294967296;
}
const candy=['#ff5e8c','#ffca42','#80f6dc','#8dcaff','#d49bff','#fff4c1'];
const foam=['#edffff','#8ddffe','#ffbaff','#96f0e6'];
const ink='#302038';
function oval(c,x,y,rx,ry,fill,edge,angle=0){
  c.beginPath();c.ellipse(x,y,Math.max(.05,rx),Math.max(.05,ry),angle,0,tau);
  if(fill){c.fillStyle=fill;c.fill();}
  if(edge){c.strokeStyle=edge;c.stroke();}
}
function dot(c,x,y,r,col){oval(c,x,y,r,r,col);}
function line(c,x,y,X,Y,col,w=2){
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=w;c.strokeStyle=col;c.stroke();
}
function art(c,d,col,edge=ink,w=2){
  const p=new Path2D(d);
  if(col){c.fillStyle=col;c.fill(p);}
  if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke(p);}
}
function star(c,x,y,r,col,rot=0){
  c.beginPath();
  for(let j=0;j<10;j++){
    const a=rot+j*tau/10, l=j%2?r*.4:r;
    c.lineTo(x+cos(a)*l,y+sin(a)*l);
  }
  c.closePath();c.fillStyle=col;c.fill();
}

// Keep distinct themes even among weapons with identical flight physics.
const flights={
  clean:'pinpoint double-tap needle-line short-roll long-roll single-skip laser-pencil posthole pencil-drill stapler-double-tap hockey-puck-slider home-run-howitzer',
  tumble:'backpack-bonk pancake-plop lawn-gnome-drop brick-avalanche domino-disaster runaway-suitcase dirt-dumpling wall-drop bowling-ball-blitz soccer-ball-skip buried-clock',
  smoke:'cannonball crater-maker carpet-burst triple-thunder steamroller deep-drill deep-subway foundation-breaker ditch-digger road-grader wind-up-racer mountain-maker',
  comet:'big-bang pressure-core rubber-comet triple-skip pilot-light campfire fire-fan blowtorch dragon-breath ember-shower meatball-meteor',
  loops:'paper-plane-squadron yo-yo-laser five-alive jack-in-the-box runaway-marble',
  rainbow:'confetti-cannon six-pack wide-bouquet pinball ice-cream-mountain dodgeball-deluge',
  coil:'spiral-drill double-auger worm-trail tornado-in-a-jar vacuum-trench snot-rocket spaghetti-storm rapid-ripple',
  weave:'twin-moons triple-split stitcher double-skip twin-wheels underground-twins twin-timers pickle-ricochet rubber-duck-bounce tennis-ball-barrage',
  flutter:'pillow-puff leaf-blower-blast sock-avalanche marshmallow-meltdown soft-swell',
  sparks:'surface-slap tight-bouquet ripple-fire breadcrumb-bombs time-bomb minefield slow-bloom popcorn-mines sandbar hill-drop toaster-trouble',
  arc:'plasma-lance magnet-mayhem single-bolt forked-bolt storm-front chain-reaction thunder-grid ground-current ruler-zap robot-finger',
  pulse:'light-bar flashlight sun-column garden-hose-jet toothpaste-tsunami short-ripple rolling-thunder long-wave earthquake fault-line',
  blink:'cutting-ray razor-groove mole-run subway core-sampler eraser-sweep rake-ripper shallow-drill',
  bubbles:'bubble-ray bubble-bath-bombs soda-geyser cereal-shower sprinkler-spray',
  goo:'mud-pie-mortar burpquake stink-bomb rotten-egg-rain slime-slap earth-blanket canyon-cut basin-maker'
};
const styles=new Map();
for(const [kind,ids] of Object.entries(flights))for(const id of ids.split(' '))styles.set(id,kind);
export const flightStyle=id=>styles.get(id);

// Sample the polyline without changing where it launches, splits, bounces or
// hits. Motion envelopes shrink near terrain and at the ends of a segment.
function sample(points,t,style,i){
  let lo=0,hi=points.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(points[mid][2]<=t)lo=mid;else hi=mid;}
  const a=points[lo],b=points[hi],q=unit((t-a[2])/Math.max(1,b[2]-a[2]));
  const x=a[0]+(b[0]-a[0])*q,y=a[1]+(b[1]-a[1])*q;
  const first=points[0],last=points.at(-1),span=last[2]-first[2],s=t-first[2];
  const room=ease(Math.min(s,span-s)/7)*ease((Math.max(first[1],last[1])-y)/55);
  if(room===0)return [x,y];
  const dir=Math.sign(last[0]-first[0])||1;
  if(style==='loops'&&span>=24){
    // Move backwards through the middle of the circle for a real loop.
    const a=tau*unit((s-span*.51+8)/16),r=room*(i?20:30);
    return [x+dir*sin(a)*r,y-r*(1-cos(a))*.78];
  }
  if(style==='coil')return [x+room*6*cos(s*.49),y+room*15*sin(s*.49)];
  if(style==='weave')return [x,y+room*14*sin(s*.25+i*Math.PI)];
  if(style==='flutter')return [x+room*8*sin(s*.32+i),y+room*10*cos(s*.22+i)];
  return [x,y];
}

export function drawFlight(c,path,tick,index,weapon,displayScale){
  const p=path.points, start=p[0][2],end=p.at(-1)[2],t=Math.min(end,tick);
  const underground=['drill','tunnel','wave','roller'].includes(path.kind)&&start>0;
  const style=underground?'clean':flightStyle(weapon?.id) || 'comet';
  const at=sample(p,t,style,index),prev=sample(p,Math.max(start,t-.3),style,index);
  const next=sample(p,Math.min(end,t+.3),style,index),age=t-start;
  let heading=Math.atan2(next[1]-prev[1],next[0]-prev[0]);
  if(style==='tumble')heading+=age*.19;
  if(style==='flutter')heading+=sin(age*.32)*.5;
  const dense=(weapon?.count||1)>6;
  const stride=style==='loops'?.65:dense?2:1.25;
  const span=style==='loops'?22:style==='smoke'?26:dense?10:16;
  const col=path.color||'#ffcf52';
  if(style!=='clean'&&style!=='tumble'&&t>start){
    c.save();c.lineCap='round';c.lineJoin='round';c.lineWidth=1.5;
    let last=at;
    // Anchor particles to shot ticks, not frames or wall time.
    for(let n=Math.floor(t/stride);n*stride>=Math.max(start,t-span);n--){
      const stamp=n*stride,s=t-stamp,f=s/span,seed=index*983+n*31;
      const [x,y]=sample(p,stamp,style,index);
      c.globalAlpha=(1-f)*(dense?.68:.9);
      if(style==='smoke'){
        if(n%2===0){
          c.globalAlpha*=.62;
          dot(c,x+(noise(seed)-.5)*9*f,y-18*f,2+f*10,n%4?'#bdccd4':'#f6faf4');
        }
      }else if(style==='bubbles'){
        const r=2+noise(seed)*4;
        oval(c,x,y-f*15,r,r,'#87e1ff45',foam[n%4]);
        dot(c,x-r*.35,y-f*15-r*.38,r*.25,'white');
      }else if(style==='arc'){
        const Y=y+(noise(seed+Math.floor(t/3))*2-1)*6;
        line(c,...last,x,Y,col,4);
        line(c,...last,x,Y,'white',1.4);
        last=[x,Y];continue;
      }else if(style==='rainbow'){
        for(let k=0;k<4;k++)line(c,last[0],last[1]+(k-1.5)*2,x,y+(k-1.5)*2,candy[k],2.2);
      }else if(style==='sparks'||style==='flutter'){
        star(c,x+(noise(seed)-.5)*12,y+noise(seed+3)*13,1+3*(1-f),candy[n%6],s*.18);
      }else if(style==='goo'||style==='comet'){
        const Y=y+(style==='goo'?f*f*32:-noise(seed)*f*11);
        dot(c,x,Y,1+5*(1-f),style==='goo'?col:(f<.4?'#ffdd54':'#ff7624'));
        if(style==='comet')dot(c,x,Y,2*(1-f),'#fffacd');
      }else if(style==='pulse'){
        if(n%3===0)oval(c,x,y,4+s*.43,4+s*.43,null,col);
      }else if(style==='blink'){
        if(n%4===0)dot(c,x,y,3,col);
      }else{
        line(c,...last,x,y,style==='loops'?'#e0f6ff':col,style==='coil'?2.4:1.8);
        if(style==='coil')dot(c,x,y,1.2,'#fff');
      }
      last=[x,y];
    }
    c.restore();
  }
  if(style==='blink')c.globalAlpha=.32+.68*(.5+.5*cos(age*.7));
  let scale=Math.min(1.55,Math.max(1,.65/displayScale));
  if(style==='pulse'||style==='comet')scale*=.82+.58*unit(age/Math.max(1,end-start));
  return {at,heading,scale};
}

// A few projectiles get their own silhouettes in addition to the arsenal artwork.
export function customShell(c,id){
  if(id==='paper-plane-squadron'){
    art(c,'M17 0L-12 -9L-7 0L-12 9Z','#f8fdff','#2e4b76',1.3);
    art(c,'M-7 0L17 0L-9 5Z','#87caff','#3863af',1);
  }else if(id==='tennis-ball-barrage'){
    dot(c,0,0,7,'#d4fa47');
    art(c,'M-4 -6Q2 0 -4 6M4 -6Q-2 0 4 6',null,'white',1.4);
  }else if(id==='bowling-ball-blitz'){
    oval(c,0,0,11,11,'#6354b6','#d6baff');for(const [x,y] of [[-4,-4],[1,-6],[0,0]])dot(c,x,y,2,ink);
  }else if(id==='meatball-meteor'){
    oval(c,0,0,12,12,'#be4c22','#722419');
    for(let k=0;k<9;k++)dot(c,7*cos(k*4),7*sin(k*4),2,k%2?'#fa8439':'#802617');
  }else if(id==='sock-avalanche'){
    art(c,'M-6 -10H4V2H8Q14 8 5 10H-3Q-9 10 -6 1Z','#f6faff','#384365',1.4);
    line(c,-6,-6,4,-6,'#f55c7a',3);
  }else if(id==='popcorn-mines'){
    for(let n=0;n<5;n++)dot(c,cos(n*1.26)*5,sin(n*1.26)*5,6,'#fff5b5');
    dot(c,0,0,5,'#ffca45');
  }else return false;
  return true;
}

// Use small local effects for each kernel, spark and fragment. The larger
// characters below are staged just once, even if several tanks are hit.
const custom=new Set(('confetti-cannon bubble-bath-bombs bubble-ray meatball-meteor sock-avalanche pancake-plop pillow-puff paper-plane-squadron tennis-ball-barrage robot-finger vacuum-trench tornado-in-a-jar ice-cream-mountain dragon-breath bowling-ball-blitz burpquake popcorn-mines time-bomb twin-timers minefield slow-bloom buried-clock jack-in-the-box stink-bomb slime-slap snot-rocket rotten-egg-rain mud-pie-mortar soda-geyser toaster-trouble cereal-shower spaghetti-storm pickle-ricochet').split(' '));
const splats=new Map([
  ['meatball-meteor',['#ea4022','#a92016','#ffad43']],
  ['snot-rocket',['#d6ea22','#9cd748','#ddffa2']],
  ['mud-pie-mortar',['#734328','#b9764c','#f5bf80']],
  ['slime-slap',['#38d989','#77f788','#dfed34']],
  ['rotten-egg-rain',['#ffe143','#faffd0','#fffdf1']],
  ['pancake-plop',['#d06c17','#fab52f','#ffed9a']],
  ['spaghetti-storm',['#ed6f21','#ffca69','#ffc337']]
]);
export function drawImpact(c,e,tick,index,w,seed){
  const id=w?.id;
  if(!custom.has(id)||!['explosion','spark','wave','cut','earth','flame'].includes(e.kind)||e.height)return false;
  const f=unit((tick-e.tick)/24), r=e.radius,base=seed+index*527;
  const n=w.count>=7||e.kind==='cut'?6:16;
  c.save();c.translate(e.x,e.y);c.lineCap='round';c.shadowBlur=0;
  c.globalAlpha=(1-f)*.85;
  oval(c,0,0,r*ease(f*2.3),r*.32*ease(f*2.3),null,w.color);
  if(f<.23)star(c,0,0,r*.48*(1-f/.23),'#fff7cc',index);
  if(id==='burpquake'||id==='stink-bomb'){
    for(let j=0;j<5;j++){
      const s=unit(f*1.5-j*.1);c.globalAlpha=(1-s)*.8;c.lineWidth=5-4*s;
      c.beginPath();
      for(let i=0;i<=44;i++){
        const a=i*tau/44,d=s*r*(1.05+.12*sin(6*a+8*f+j));
        c.lineTo(cos(a)*d,sin(a)*d*.7-24*s);
      }
      c.fillStyle='#96e44822';c.fill();c.strokeStyle=j%2?'#d6ff67':'#75c94e';c.stroke();
    }
  }
  for(let j=0;j<n;j++){
    const key=base+j*31,k=noise(key),l=noise(key+1);
    const delay=.2*noise(key+2),s=unit((f-delay)/(1-delay));
    if(s<=0||s>=1)continue;
    const a=(k-.5)*Math.PI,d=r*(.45+.65*l);
    const x=sin(a)*d*s,y=-cos(a)*d*3.4*s*(1-s)-5*s;
    const col=candy[(index+j)%6];
    c.globalAlpha=unit((1-s)*3);
    if(id==='bubble-bath-bombs'||id==='bubble-ray'||id==='soda-geyser'){
      // Seeded points in a disk. Bubbles grow independently, then pop.
      const R=r*Math.sqrt(l)*.86, X=R*cos(tau*k),Y=R*sin(tau*k)-s*22;
      const size=(5+10*noise(key+3))*sin(s*Math.PI*.84);
      c.lineWidth=1.6;
      if(s<.83){
        oval(c,X,Y,size,size,'#81c8ff40',foam[j%4]);
        dot(c,X-size*.34,Y-size*.38,size*.23,'#fff');
      }else star(c,X,Y,size*.9,'white',k);
    }else if(splats.has(id)){
      const colors=splats.get(id);
      oval(c,x,y,3+6*l,3+9*l,colors[j%3],null,a);
      if(id==='meatball-meteor'&&j%3===0){
        dot(c,x,y,9,'#892718');dot(c,x-3,y-3,3,'#f68342');
      }
    }else if(id==='pillow-puff'){
      c.save();c.translate(x,y-20*s);c.rotate(k*5+sin(s*6));
      oval(c,0,0,4,11,'#fffaff','#b4dafc');
      line(c,0,-6,0,16,'#89bbe7',1.3);line(c,0,1,4,-3,'#89bbe7',1.3);c.restore();
    }else if(id==='popcorn-mines'){
      for(let m=0;m<3;m++)dot(c,x+cos(m*2.1)*3,y+sin(m*2.1)*3,4,'#fff4be');
      dot(c,x,y,2.5,'#ffb736');
    }else if(id==='slow-bloom'){
      const A=tau*j/n,S=sin(f*Math.PI),R=r*.54*S;
      oval(c,R*cos(A),R*sin(A),R*.52,R*.18,j%2?'#ff86c1':'#fff4be',null,A);
      dot(c,0,0,12*S,'#ffb137');
    }else if(id==='tennis-ball-barrage'){
      for(let z=0;z<3;z++)line(c,x+z*2,y,x+z*2+sin(a)*7,y-5,z?'#dcfa36':'#fcffcc',1.7);
    }else if(id==='stink-bomb'||id==='burpquake'){
      c.globalAlpha*=.45;dot(c,x,y-30*s,4+14*s,j%2?'#75c641':'#d1fc5d');
    }else if(id==='paper-plane-squadron'||id==='confetti-cannon'){
      c.save();c.translate(x,y);c.rotate(s*12+k);c.fillStyle=id==='paper-plane-squadron'?'#f4fbff':col;
      c.fillRect(-2,-5,4,10);c.restore();
    }else if(id==='cereal-shower'||id==='pickle-ricochet'){
      c.lineWidth=4;oval(c,x,y,6,5,null,id==='cereal-shower'?col:'#bcea55');
    }else if(id==='time-bomb'||id==='twin-timers'||id==='buried-clock'){
      const angle=tau*j/n,R=r*ease(s*2);
      line(c,cos(angle)*R*.65,sin(angle)*R*.65,cos(angle)*R,sin(angle)*R,j%2?'#ffeb9f':'#f9a8ff',3);
    }else if(id==='dragon-breath'){
      oval(c,x,y-20*s,5,14*(1-s),j%2?'#ff7924':'#ffe050',null,a);
    }else star(c,x,y,3+4*l,col,8*s+k);
  }
  c.restore();return true;
}

function dog(c,x,y,age,left,width){
  const mirror=x<500?1:-1,off=mirror===1?left-65:left+width+65;
  const lunge=ease((age+16)/16)*(1-ease((age-8)/15));
  c.translate(off+(x-off)*lunge,y-58*(1-lunge));c.scale(mirror,1);
  const open=1-ease((age+5)/6)+.48*ease((age-6)/5);
  c.rotate((1-lunge)*.22);
  // Floppy ears and collar trail the snout. The jaws close on the sock.
  art(c,'M-108 -24Q-152 -23 -170 23L-94 32L-58 4Z','#bb6d32');
  line(c,-102,-3,-119,24,'#e54848',13);dot(c,-107,24,8,'#ffdb58');
  oval(c,-70,-30,56,54,'#e89949',ink);
  art(c,'M-73 -72Q-112 -100 -150 -51Q-146 -17 -120 -10Q-99 -24 -97 -46Z','#7f4529');
  oval(c,-34,-46,17,22,'#fff9eb',ink,.14);
  dot(c,-27,-42,9,ink);dot(c,-23,-46,3,'white');
  art(c,'M-55 -70Q-37 -79 -24 -71',null,ink,5);
  c.save();c.translate(-60,-2);c.rotate(open*.43);
  art(c,'M-6 -17Q-10 21 22 23L69 24Q87 21 83 6L32 0Z','#ffdc9a');
  art(c,'M7 3Q42 25 59 9L29 3Z','#fd8692');
  art(c,'M49 8L54 -1L61 9M66 9L72 -4L77 9','white',ink,1.4);
  c.restore();
  c.save();c.translate(-56,-13);c.rotate(-.25*open);
  art(c,'M22 4L28 18L36 3M56 3L63 19L70 3','white',ink,1.5);
  art(c,'M-11 -6Q14 -34 58 -27Q93 -26 87 -5Q86 7 59 6L17 6Q-1 6 -11 -6Z','#ffe4b1');
  oval(c,73,-24,17,12,'#292438',ink);oval(c,79,-28,6,3,'#8a8ca0');
  for(const [X,Y] of [[29,-11],[40,-17],[45,-7]])dot(c,X,Y,2,'#6a453c');
  c.restore();
  if(age>=0){
    c.save();c.translate(5,3+open*15);c.rotate(.65);c.scale(1.65,1.65);customShell(c,'sock-avalanche');c.restore();
  }
}

function dragon(c,x,y,dir,age){
  const flap=sin(age*.52);
  c.translate(x,y-88-12*flap);
  c.scale(dir,1);
  c.rotate(.06*flap);
  art(c,'M-15 -5Q-87 -26 -123 -7Q-154 6 -168 -29Q-159 22 -94 8Q-48 21 -15 9Z','#28b58f');
  c.save();c.scale(1,.7+.32*flap);
  art(c,'M-61 -6Q-82 -66 -131 -67L-118 -44L-138 -34Q-92 -32 -91 -7Z','#1d927d');
  art(c,'M-67 -2Q-83 -28 -130 -35L-116 -49L-126 -63Q-79 -49 -67 -2','#feab59');
  c.restore();
  oval(c,-57,1,35,21,'#55cf88',ink,-.15);oval(c,-53,10,24,9,'#fcda71');
  art(c,'M-43 -11L-51 -44L-32 -28L-26 -51L-18 -23','#ffb347');
  art(c,'M-47 -1Q-59 -30 -31 -32Q-12 -36 -8 -17Q18 -18 15 3L-11 5L9 16Q-21 30 -47 -1Z','#63df96');
  oval(c,-18,-16,8,10,'#fff2bd',ink);dot(c,-15,-14,4,ink);dot(c,6,-9,3,ink);
  art(c,'M-3 3L0 11L4 3','#fff');
  if(age>=0&&age<21){
    const l=sin(Math.PI*unit(age/21))**.45;
    c.scale(1,l);
    art(c,'M5 6Q40 17 47 51L56 39L76 96L46 82L34 92Q28 37 5 6Z','#ff7623','#ed4021');
    art(c,'M7 11Q35 37 49 75L38 63L40 79Z','#fff591',null);
  }
}

function fireworks(c,events,tick,seed){
  // Rockets rise from the actual impact points, burst at different heights,
  // then fall back into the same volley. No second score event.
  for(let j=0;j<events.length;j+=3){
    const e=events[j],t=(tick-e.tick)/23;
    if(t<=0||t>=1)continue;
    const target=events[Math.min(j+2,events.length-1)];
    const h=75+noise(seed+j)*68, col=candy[(j*5+seed)%6];
    if(t<.36){
      const y=e.y-h*(t/.36);
      line(c,e.x,y,e.x,y+21,col,3);star(c,e.x,y,6,'white');
    }else{
      const f=(t-.36)/.64;
      for(let k=0;k<12;k++){
        const a=tau*k/12,R=sin(f*Math.PI)*45;
        const x=e.x+(target.x-e.x)*f+cos(a)*R,y=e.y-h+(target.y-e.y+h)*f*f+sin(a)*R;
        line(c,x,y,x-5*cos(a),y-8*sin(a)-f*10,k%2?col:candy[(k+j)%6],2.6);
        dot(c,x,y,2,'white');
      }
    }
  }
}

function vortex(c,x,y,f,seed){
  c.translate(x,y);
  for(let i=0;i<9;i++){
    const X=cos(i*5)*75*f,Y=-sin(f*Math.PI)*noise(seed+i)*79;
    art(c,'M'+X+' '+Y+'l5 -8l4 9Z','#b2ecff','#fff',1);
  }
  c.scale(1,Math.min(1,sin(f*Math.PI)*2.6));
  for(let j=0;j<15;j++){
    const a=j*.4+f*tau*2.2,R=9+2.9*j,X=sin(a*.8)*j,Y=-j*7;
    c.lineWidth=3;
    oval(c,X,Y,R,5+j*.39,'#71c5dd4a',j%2?'#e4fcff':'#8ebac9',sin(a)*.13);
    c.fillStyle=j%2?'#8b6847':'#c6e960';c.fillRect(X+R*cos(a),Y+9*sin(a),7,4);
  }
}

function featured(c,id,f,age,seed){
  const rise=sin(f*Math.PI);
  switch(id){
    case 'pillow-puff':
      c.translate(0,-18-95*(1-ease((age+10)/10)));
      c.rotate(-.24+.3*rise);c.scale(1+.22*rise,1-.46*rise);
      art(c,'M-59 -37Q-57 -51 -34 -32Q0 -40 33 -30Q67 -52 58 -22Q49 -2 56 18Q67 44 36 29Q-13 40 -36 30Q-70 49 -58 17Q-51 -9 -59 -37Z','#eafbff','#9ecbfa',3);
      art(c,'M-46 -25L-37 -17M43 -22L36 -13M-37 17Q12 27 38 15',null,'#b7d9fc',4);
      break;
    case 'pancake-plop':{
      c.translate(0,-9-130*(1-ease((age+10)/10)));
      c.scale(.74+.49*ease(f*4),1-.45*rise);
      oval(c,0,-1,60,17,'#b45219',ink);
      oval(c,0,-10,61,17,'#ffca67','#99431b');
      art(c,'M-28 -13Q-10 -25 22 -17T40 -6L41 12Q37 20 32 12L31 -2L12 0L11 19Q5 28 3 17L3 -3Q-42 4 -28 -13Z','#c25c17','#f2a02c');
      art(c,'M-11 -15L4 -22L17 -16L1 -9Z','#ffff97','#ffe35b');break;
    }
    case 'robot-finger':
      c.translate(0,-160*(1-ease((age+12)/12))-110*ease((age-5)/18));
      c.rotate(-.24+.65*rise);c.translate(0,-4);
      art(c,'M-24 -84V-152H21V-84Z','#7985ab');
      art(c,'M-32 -84L-40 -132H38L31 -84L24 -71H-25Z','#c4d1ed');
      for(const h of [-88,-52,-18]){
        c.lineWidth=2;
        oval(c,0,h,17,18,'#7594bf',ink);
        line(c,-8,h-6,-8,h+3,'#e7ffff',4);
        line(c,7,h-4,7,h+3,'#53f2ff',5);
        if(h!==-18)line(c,-1,h+14,-1,h+22,'#455276',23);
      }
      break;
    case 'vacuum-trench':
      for(let i=0;i<15;i++){
        const t=(f*2+noise(i+seed))%1;
        dot(c,(1-t)*(noise(i*13+seed)-.5)*160,6-41*t+6*sin(t*9),2+noise(i)*4,i%2?'#b57b51':'#d3d95e');
      }
      art(c,'M-8 -40C-8 -142 96 -82 127 -155',null,ink,27);
      art(c,'M-8 -40C-8 -142 96 -82 127 -155',null,'#6a91b2',21);
      c.setLineDash([2,6]);art(c,'M-8 -40C-8 -142 96 -82 127 -155',null,'#c6dbf1',20);c.setLineDash([]);
      art(c,'M-21 -51H5L35 -29V-19H-51V-29Z','#ff5450');
      line(c,-45,-23,29,-23,ink,6);break;
    case 'tornado-in-a-jar':vortex(c,0,0,f,seed);break;
    case 'ice-cream-mountain':
      for(let j=0;j<3;j++){
        const u=ease(f*5-j*.8),Y=-14-j*24-112*(1-u),R=48-j*8;
        if(!u)continue;
        const col=['#d99264','#a6f9db','#ffafd7'][j];
        oval(c,0,Y,R,27,col,'#874867');
        for(let k=0;k<6;k++){
          dot(c,(k/5-.5)*R*1.74,Y+12,10,col);
          const x=(noise(k*9+j)-.5)*R*1.4;
          line(c,x,Y-2*k,x+5,Y-2*k-4,candy[(j+k)%6],3);
        }
      }
      if(f>.42){
        const Y=-91-85*(1-ease((f-.42)*5));dot(c,0,Y,10,'#dd1f40');
        dot(c,-3,Y-3,3,'#ffadba');art(c,'M0 '+Y+'q0 -16 17 -18',null,'#73c657',3);
      }
      break;
    case 'bowling-ball-blitz':
      for(let j=0;j<7;j++){
        c.save();c.translate((j-3)*(9+f*31),-12-rise*(45+noise(seed+j)*65));
        c.rotate((j-3)*f*3);
        art(c,'M-7 13Q-11 5 -5 -4Q-2 -8 -5 -16Q-6 -24 0 -24Q7 -24 5 -16Q2 -8 5 -4Q11 5 7 13Z','#fffcf2','#627487',1.3);
        line(c,-4,-10,4,-10,'#f44349',4);c.restore();
      }
      break;
    case 'jack-in-the-box':
      c.fillStyle='#f63667';c.fillRect(-25,-26,50,32);c.fillStyle='#ffe948';c.fillRect(-5,-26,10,32);
      for(let i=0;i<9;i++)oval(c,0,-26-i*9*rise,14,4,null,'#9ec8e5',.2);
      c.translate(0,-32-78*rise);dot(c,0,0,24,'#ffe664');
      dot(c,-8,-5,4,ink);dot(c,8,-5,4,ink);art(c,'M-11 5Q0 19 11 5',null,ink,3);break;
    case 'buried-clock':case 'time-bomb':case 'twin-timers':
      c.translate(0,-30-28*rise);c.rotate(sin(f*19)*.16);
      c.lineWidth=4;oval(c,0,0,30,30,'#fff4cd','#b554ea');
      line(c,0,0,19*cos(f*16),19*sin(f*16),ink,4);line(c,0,0,0,-14,ink,4);
      c.lineWidth=2;for(const s of [-1,1])oval(c,s*23,-26,13,8,'#ff6984',ink,s*.68);
      break;
  }
}

const sceneIds=new Set(('sock-avalanche confetti-cannon dragon-breath pancake-plop robot-finger vacuum-trench pillow-puff tornado-in-a-jar ice-cream-mountain bowling-ball-blitz jack-in-the-box time-bomb twin-timers buried-clock').split(' '));
export function drawScene(c,shot,tick,tanks,left,width){
  const id=shot.weaponId;
  if(!sceneIds.has(id))return;
  const events=shot.effects.filter(e=>['explosion','spark','wave','cut','earth','flame'].includes(e.kind)&&!e.height);
  if(!events.length)return;
  const seed=shot.sequence*83+Math.round(shot.power*13+shot.angle);
  c.save();c.lineWidth=2;c.lineJoin='round';c.lineCap='round';c.shadowBlur=0;
  if(id==='confetti-cannon'){fireworks(c,events,tick,seed);c.restore();return;}
  const first=events[0],last=events.at(-1);
  const moving=['vacuum-trench','tornado-in-a-jar','dragon-breath'].includes(id);
  const anchor=moving?first:events.find(e=>e.damageHits?.length)||events[Math.floor(events.length/2)];
  const age=tick-anchor.tick, duration=(moving?last.tick:anchor.tick)+23-anchor.tick;
  if(age < -16 || age>duration){c.restore();return;}
  const u=unit(age/duration),dir=shot.angle<=90?1:-1;
  const seat=anchor.damageHits?.[0]?.[0];
  let {x,y}=anchor;
  if(moving){
    const i=events.findIndex(e=>e.tick>tick);
    const a=i>0?events[i-1]:i===0?first:last, b=events[i]||a;
    const t=unit((tick-a.tick)/Math.max(1,b.tick-a.tick));
    x=a.x+(b.x-a.x)*t;y=a.y+(b.y-a.y)*t;
  }else if(seat!==undefined && ['sock-avalanche','pancake-plop','pillow-puff','robot-finger'].includes(id)){
    // A miss bites the ground. Only an actual scoring hit follows a tank.
    x=tanks[seat].x;y=tanks[seat].y-9;
  }
  c.globalAlpha=unit((duration-age)/6);
  if(id==='sock-avalanche')dog(c,x,y,age,left,width);
  else if(id==='dragon-breath'){
    const enter=(1-ease((age+15)/15))*240;
    c.globalAlpha*=ease((age+15)/7);
    dragon(c,x-dir*(46+enter),y,dir,age);
  }else{
    const drop=['pancake-plop','pillow-puff','robot-finger'].includes(id);
    c.globalAlpha*=drop?ease((age+11)/5):ease((age+1)/3);
    c.translate(x,y);featured(c,id,u,age,seed);
  }
  c.restore();
}

// Tank poses are ephemeral. Gameplay x/y, the label and subsequent aim
// always come from the resolved terrain and the authoritative push record.
export function react(c,shot,seat,tank,tick,overlay){
  if(!shot)return;
  const e=shot.effects.findLast(a=>a.tick<=tick&&tick-a.tick<21&&a.damageHits?.some(([i])=>i===seat));
  if(!e)return;
  const id=shot.weaponId, f=(tick-e.tick)/21, k=sin(Math.PI*f);
  const amount=e.damageHits.find(([i])=>i===seat)[1];
  const squash=id==='pancake-plop'||id==='pillow-puff'||id==='robot-finger';
  const spin=['bowling-ball-blitz','tornado-in-a-jar','home-run-howitzer','soccer-ball-skip'].includes(id);
  const x=tank.x,y=tank.y-10;
  if(!overlay){
    c.translate(x,y);
    if(squash)c.scale(1+.38*k,1-.72*k);
    else if(spin)c.rotate(tau*ease(f));
    else c.rotate(.28*sin(5*Math.PI*f)*(1-f));
    c.translate(-x,-y);
    return;
  }
  c.save();c.translate(x,y);
  c.globalAlpha=unit(4*f)*unit((1-f)*4);
  const stain=splats.get(id);
  if(stain||amount>=65){
    c.globalAlpha*=.76;
    for(let j=0;j<6;j++)dot(c,(j-2.5)*4,5*sin(j*3.7),3+j%3,stain?stain[j%3]:'#303644');
  }
  if(amount>=35||spin||squash){
    for(let j=0;j<3;j++){
      const a=f*tau+j*tau/3;
      star(c,cos(a)*24,-35+sin(a)*7,6,'#ffe663',a);
    }
  }
  if(amount>=55 && (shot.sequence+seat+Math.floor(shot.power))%11===0){
    line(c,13,6,13,-31,'#674331',2);
    art(c,'M13 -31Q26 -36 36 -29V-15Q24 -20 13 -17Z','white','#8193af',1.2);
  }
  c.restore();
}
