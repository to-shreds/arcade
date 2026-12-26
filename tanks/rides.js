// Reconstruct the path between authoritative resting positions without running
// any new collisions or making any random choices on the viewing device.
const unit=x=>Math.max(0,Math.min(1,x));
const smooth=x=>unit(x)**2*(3-2*unit(x));
const {sin,cos,PI,abs}=Math;
export function ridePose(e,tick){
 const {style,from,to}=e.ride,t=unit((tick-e.tick)/e.duration),dir=Math.sign(to-from)||1;
 if(t>=1)return {x:to,hop:0,tilt:0};
 const phase=PI*t,k=sin(phase);
 let u=smooth(t),hop=24*k,tilt=dir*.27*k,scale=1,alpha=1;
 switch(style){
  case 'Fetch':case 'Dino':
   u=smooth((t-.21)/.59);hop=sin(PI*unit((t-.1)/.88))*(style==='Fetch'?49:25);
   if(style==='Fetch'){tilt=.48*sin(phase*11)*k;hop+=6*sin(phase*8)*k;}
   else {scale=1-smooth((t-.12)/.16)+smooth((t-.74)/.18);tilt=dir*phase*2;hop+=26*sin(unit((t-.73)/.27)*PI);}
   break;
  case 'UFO':case 'Claw':
   u=smooth((t-.27)/.45);hop=(style==='Claw'?89:123)*(smooth(t/.3)-smooth((t-.7)/.3));
   tilt=.23*sin(phase*4)*k;
   if(style==='UFO')scale=1-.65*k;
   break;
  case 'Swap':case 'Portal':
   u=t<.5?0:1;scale=abs(cos(phase));alpha=unit((scale-.1)*2);tilt=dir*PI*2*t;hop=14*k;break;
  case 'Vortex':u=t<.37?-.25*smooth(t/.37):1.25*smooth((t-.37)/.63)-.25;
   scale=.45+.55*abs(cos(phase));hop=78*sin(unit((t-.37)/.63)*PI);tilt=dir*4*phase;break;
  case 'Swing':u=(1-cos(phase))/2;hop=105*k;tilt=-dir*1.25*k;break;
  case 'Rocket':u=t*t;hop=150*sin(PI*Math.sqrt(t));tilt=dir*phase*4;break;
  case 'Spin':u+=.1*k*sin(phase*6);tilt=dir*phase*6;hop=122*k;break;
  case 'Float':hop=78*k;tilt=.24*sin(phase*3);break;
  case 'Roll':hop=7*abs(sin(phase*4));tilt=dir*phase*4;break;
  case 'Bounce':case 'Ripple':hop=(style==='Bounce'?105:42)*abs(sin(phase*3))*(1-.82*t);tilt=.48*dir*sin(phase*6);break;
  case 'Launch':hop=135*4*t*(1-t);tilt=dir*phase*2;break;
  case 'Sink':case 'Slide':hop=0;tilt=.38*dir*k;break;
  case 'Pull':hop=8*k;tilt=-dir*.5*k;break;
  case 'Shove':hop=4*k;u=1-(1-t)**3;break;
  case 'Return':hop=38*k;u=1-cos(phase)*(.5+.5*cos(phase));break;
 }
 return {x:Math.max(45,Math.min(955,from+(to-from)*u)),hop,tilt,scale,alpha,style,t,dir,from,to};
}

export function drawRide(c,b,ground,top){
 const {style,t,dir:d,x,y,from,to}=b;if(!style)return;
 const a=PI*t,k=sin(a),fade=unit(Math.min(t*10,(1-t)*9));
 c.save();c.translate(x,y);c.scale(d,1);c.globalAlpha=fade;
 c.lineWidth=2;c.lineJoin='round';c.lineCap='round';
 const ink='#08172c',white='#fffcde',gold='#ffd65e';
 function oval(x,y,w,h,col,border=ink,angle=0){
   c.beginPath();c.ellipse(x,y,w,h,angle,0,PI*2);c.fillStyle=col;c.fill();if(border){c.strokeStyle=border;c.stroke();}
 }
 function path(color,points,fill,width=2){
   c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);
   if(fill){c.closePath();c.fillStyle=fill;c.fill();}
   c.strokeStyle=color;c.lineWidth=width;c.stroke();c.lineWidth=2;
 }
 function eye(x,y){oval(x,y,6,7,white);oval(x+2,y,2.5,4,ink,null);oval(x+3,y-2,1,1,white,null);}
 if(style==='Dino'||style==='Fetch'){
   const rex=style==='Dino',col=rex?'#78cd52':'#f1a444',dark=rex?'#439755':'#874239';
   const walk=sin(10*a),offset=-105*(1-smooth(t/.19))+112*smooth((t-.65)/.35);
   c.translate(offset,ground(x)-y-abs(walk)*5);
   if(rex){
     path(ink,[[-16,-19],[-60,-12],[-87,-42],[-64,-31],[-46,-49],[-22,-52]],col);
     for(let i=0;i<5;i++)path(ink,[[-56+i*9,-42-i*4],[-59+i*9,-57-i*4],[-42+i*9,-51-i*4]],'#ffa742');
   }else path(dark,[[-50,-24],[-68,-38],[-62,-53+10*walk]],null,8);
   for(const side of [-1,1]){
     const dx=side*walk*10,base=-32+side*15;
     path(ink,[[base,-23],[base+dx,-5],[base+dx+9,-2]],null,13);
     path(col,[[base,-23],[base+dx,-5],[base+dx+9,-2]],null,9);
   }
   oval(-30,-34,31,rex?26:18,col);oval(-20,-30,17,14,'#ffeab0',null);
   if(rex){
     oval(-14,-50,18,24,col,ink,.4);
     path(ink,[[-18,-38],[-6,-29],[0,-33]],null,5);
     const open=(1-smooth((t-.14)/.11))*18+3;
     c.translate(1,-41+12*open/21);
     oval(6,open,24,7,col);oval(6,-7,27,15,col);oval(-5,-18,18,13,col);
     for(let j=-9;j<29;j+=9)path(ink,[[j,3],[j+4,11],[j+8,3]],white,1);
     eye(-3,-18);oval(25,-9,2,2,ink,null);
     if(t>.68){c.translate(-offset-4,29-12*open/21);for(let j=0;j<5;j++)oval(j*6-13,-5-24*sin((t-.68)*9)-j%2*9,4,4,'#875238');}
   }else{
     c.translate(-2,-45+8*sin(11*a)*k);
     path('#ef4a57',[[-24,2],[4,6]],null,7);
     oval(0,-10,21,19,col);oval(-17,-9,9,17,dark,ink,walk*.45);
     oval(14,0,15,10,white);oval(25,-5,6,4,ink);eye(6,-14);
     path(ink,[[4,3],[12,6],[19,3]],null,2);
   }
 }else if(style==='UFO'){
   c.translate(0,Math.max(top-y+18,-87+48*k));
   path('#7fffeeb0',[[-12,6],[-34,84-42*k],[34,84-42*k],[12,6]],'#72ffe84d');
   oval(0,-6,19,16,'#63c5fb');oval(0,-10,9,9,'#a6ec68');oval(-4,-11,2,4,ink);oval(4,-11,2,4,ink);
   oval(0,1,36,10,'#b9a4ff');for(let j=-2;j<=2;j++)oval(j*13,1,3,3,(Math.floor(14*t)+j)%2?white:'#fd6582');
 }else if(style==='Claw'||style==='Swing'){
   const dx=style==='Swing'?(to-x)*d:0;
   path('#273b56',[[dx,top-y-10],[0,-33]],null,6);path('#abbcdb',[[dx,top-y-10],[0,-33]],null,2);
   if(style==='Claw'){
     for(const side of [-1,1])path(gold,[[0,-34],[side*(30-9*k),-17],[side*(25-13*k),0]],null,5);
     oval(0,-33,9,8,'#ff9856');
   }else oval(-32,-23,20,20,'#4b6077','#b8d1e5');
 }else if(style==='Portal'||style==='Swap'||style==='Vortex'){
   for(const xx of [from,to]){
     const dx=(xx-x)*d,dy=ground(xx)-y;
     oval(dx,dy,29*k,9*k,'#131134',xx===from?'#4ae8ff':'#ff9a45');
     for(let i=0;i<12;i++)oval(dx+cos(i+8*a)*30*k,dy-abs(sin(i+7*a))*26*k,2,2,white,null);
   }
 }else if(style==='Rocket'){
   for(const z of [-11,11])path('#ff7555',[[z-5,0],[z+6,0],[z,30+8*sin(17*a)]],gold);
 }else if(style==='Spin'||style==='Float'){
   for(let j=0;j<5;j++)oval(sin(j+a*9)*6,j*8-21,32-j*3,6,'#e3fcff19','#bcf7ffbc');
 }else{
   for(let j=0;j<5;j++)oval(-18-5*j,-4+sin(j*4+a*9)*8,3,2,'#ffe3a5aa',null);
 }
 c.restore();
}
