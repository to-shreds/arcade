import {challenge,project,flow,b,v} from './kit.mjs';
import {scene,button,textDisplay,numberDisplay,onPress,show,change,broadcast} from './second-shared.mjs';

const scenes = [['sky','Sky','blue'],['leaf','Leaf','green'],['sun','Sun','amber']];
const sceneSwitch = challenge(31,'Three scene buttons',
  'Press Sky, Leaf, or Sun. Show that name on Scene and turn the lamp on in its matching color: Sky blue, Leaf green, Sun amber.',
  'A separate button trigger can start a different workflow for each scene.',
  ()=>project('Scene selector',[],[...scenes.map(([id,label])=>button(id,label)),textDisplay('scene','Scene'),['lamp','Scene lamp','light',{}]],
    scenes.map(([id,label,color])=>onPress(id,'Choose '+label,[
      show('scene',label),b('color',{target:'lamp',color}),b('light',{target:'lamp',value:true})
    ]))),[t=>{
    const s=scene(t);
    for(const i of [2,0,1,1,0,2]){
      const [id,label,color]=scenes[i];s.press(id);
      t.equal(s.read('scene','text'),label,'Pressing '+label+' should show its name.');
      t.equal(s.read('lamp','on'),true,'Turn on the scene lamp.');
      t.equal(s.read('lamp','color'),color,'Pressing '+label+' should make the lamp '+color+'.');
    }
  }]);

const controls = challenge(32,'Start and Stop controls',
  'Use Start to turn Machine on and Stop to turn it off. Pressing either button again keeps the same state.',
  'A Start button always means on, even if the machine is already on.',
  ()=>project('Machine controls',[],[button('start','Start'),button('stop','Stop'),['machine','Machine','light',{color:'green'}]],[
    onPress('start','Start machine',[b('light',{target:'machine',value:true})]),
    onPress('stop','Stop machine',[b('light',{target:'machine',value:false})])
  ]),[t=>{
    const s=scene(t);t.equal(s.read('machine','on'),false,'The machine should begin off.');
    for(const control of ['stop','start','start','stop','stop','start']){
      s.press(control);s.wait(90);t.equal(s.read('machine','on'),control==='start','Check the machine after pressing '+control+'.');
    }
  }]);

const watch = challenge(33,'A three-button stopwatch',
  'Start Watch to count seconds. Stop holds the time. Start continues from that time. Reset stops Watch and returns it to zero.',
  'Pausing a timer remembers its elapsed time for the next Start.',
  ()=>project('Stopwatch',[],[
    ['watch','Watch','timer',{}],button('start','Start'),button('stop','Stop'),button('reset','Reset')
  ],[
    onPress('start','Start watch',[b('timer',{target:'watch',action:'start'})]),
    onPress('stop','Hold time',[b('timer',{target:'watch',action:'pause'})]),
    onPress('reset','Reset watch',[b('timer',{target:'watch',action:'reset'})])
  ]),[t=>{
    const s=scene(t);
    function elapsed(seconds,why){t.ok(Math.abs(s.read('watch','elapsed')-seconds)<0.001,why+' Watch should show '+seconds+' seconds.');}
    s.wait(430);elapsed(0,'Before Start,');
    s.press('start');s.wait(1750);elapsed(1.75,'After starting,');
    s.press('start');s.wait(500);elapsed(2.25,'Pressing Start again should keep time.');
    s.press('stop');s.wait(1200);elapsed(2.25,'After Stop,');
    s.press('start');s.wait(625);elapsed(2.875,'Restarting a paused watch should continue it.');
    s.press('reset');s.wait(500);elapsed(0,'After Reset,');
    s.press('start');s.wait(375);s.press('stop');s.press('reset');elapsed(0,'Reset should also clear a stopped watch.');
  }]);

const directions=[['left','Left',-1,0],['right','Right',1,0],['up','Up',0,-1],['down','Down',0,1]];
const rover = challenge(34,'Drive the rover',
  'Use Left, Right, Up, and Down to move Rover one grid space per press. Keep Rover inside the playground.',
  'Edit each button on the Playground. Choose Move object under When pressed, select Rover and the direction. Or use Move by blocks; they keep Rover inside the grid.',
  ()=>project('Rover controller',[],[
    ...directions.map(([id,label],i)=>button(id,label,{x:i,y:0})),['rover','Rover','character',{x:1,y:3,image:'rover'}]
  ],directions.map(([id,label,x,y])=>onPress(id,'Move '+label.toLowerCase(),[b('move',{target:'rover',x,y})]))),[t=>{
    const s=scene(t);let x=s.read('rover','x'),y=s.read('rover','y');
    for(const name of ['up','left','left','down','right','right','down','right','right','up','up','up','up','up','up','down','left']){
      const [,,dx,dy]=directions.find(d=>d[0]===name);x=Math.min(3,Math.max(0,x+dx));y=Math.min(11,Math.max(0,y+dy));
      s.press(name);t.equal([s.read('rover','x'),s.read('rover','y')],[x,y],'Check the column and row after '+name+'.');
    }
  }],()=>project('Rover controller',[],[
    ...directions.map(([id,label],i)=>button(id,label,{x:i,y:0})),['rover','Rover','character',{x:1,y:3,image:'rover'}]
  ],[flow('rover-control','Rover controls',{type:'anyButton'},[])]));

const mail = challenge(35,'Send a delivery event',
  'Press Send to broadcast a custom event named Delivery. In another workflow, count each Delivery on Parcels. Start the count at zero.',
  'The sender announces an event. The receiver has a matching custom-event trigger.',
  ()=>project('Parcel counter',[['received','Received','number',0]],[button('send','Send'),numberDisplay('parcels','Parcels')],[
    onPress('send','Dispatch parcel',[broadcast('Delivery')]),
    flow('collect','Collect parcel',{type:'custom',name:'Delivery'},[change('received',1),show('parcels',v('received'))])
  ]),[t=>{
    const s=scene(t);t.equal(s.read('parcels','value'),0,'Start with zero parcels.');
    s.press('send');t.equal(s.read('parcels','value'),1,'One press should count one parcel.');
    const sent=s.events('broadcast').find(e=>e.name==='Delivery');
    t.ok(Boolean(sent),'Send the named Delivery event.');
    t.ok(s.events('start').some(e=>e.trigger==='custom'&&e.workflowId!==sent.workflowId),'Receive the event in a different workflow.');
    s.runtime.emit('custom','Delivery');s.wait(0);t.equal(s.read('parcels','value'),2,'The receiving workflow should also count a Delivery sent by another source.');
    s.press('send');s.press('send');t.equal(s.read('parcels','value'),4,'Count every Delivery, including repeated button presses.');
  }]);
export const eventChallenges=[sceneSwitch,controls,watch,rover,mail];
