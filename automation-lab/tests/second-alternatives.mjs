import {b,flow,v,prop,op,special} from '../content/kit.mjs';
import {walk,makeObject,makeVariable} from '../core/model.mjs';
import {onPress,show,assign,change,ask,branch,broadcast} from '../content/second-shared.mjs';

export function allBlocks(p){const found=[];for(const w of p.workflows)walk(w.blocks,b=>found.push(b));return found;}
function one(p,type,predicate=()=>true){const match=allBlocks(p).find(node=>node.type===type&&predicate(node));if(!match)throw new Error('Fixture missing '+type);return match;}
const pressed=(p,button)=>p.workflows.find(w=>w.trigger.type==='button'&&w.trigger.source===button);
function bridge(p,button,channel,value,body) {
  pressed(p,button).blocks=[broadcast(channel,value)];
  p.workflows.push(flow('receive-'+button,'Receive '+channel,{type:'custom',name:channel},body));
}
export const alternatives={
  26(p){p.workflows[0].blocks=[assign('current',2),b('while',{condition:op('le',v('current'),20)},[show('count',v('current')),change('current',2)])];},
  27(p){const n=prop('limit','value');pressed(p,'calculate').blocks=[show('total',op('div',op('mul',n,op('add',n,1)),2))];},
  28(p){pressed(p,'climb').blocks=[show('progress',0),b('repeat',{count:prop('target','value')},[show('progress',special('iteration'))])];},
  29(p){p.variables.push(makeVariable('Accumulator','number',0,'acc'));pressed(p,'make').blocks=[assign('acc',0),b('repeat',{count:5},[change('acc',prop('factor','value')),show('result',v('acc'))])];},
  30(p){
    const first=one(p,'repeat');first.body.splice(1,1,b('until',{condition:op('eq',op('length',v('row')),prop('width','value'))},[assign('row',op('join',v('row'),'*'))]));
    p.workflows.push(flow('oneRow','Print one row',{type:'manual'},first.body));first.body=[b('call',{workflow:'oneRow'})];
  },
  31(p){
    for(const [key,label,color] of [['sky','Sky','blue'],['leaf','Leaf','green'],['sun','Sun','amber']]){
      const body=pressed(p,key).blocks;bridge(p,key,'Apply '+label,color,body);
    }
  },
  32(p){for(const source of ['start','stop'])pressed(p,source).blocks=[broadcast('Power',source==='start')];
    p.workflows.push(flow('power','Set power',{type:'custom',name:'Power'},[b('light',{target:'machine',value:special('event')})]));},
  33(p){for(const [control,action] of [['start','start'],['stop','pause'],['reset','reset']]){
    bridge(p,control,'Watch '+action,true,[b('timer',{target:'watch',action})]);
  }},
  34(p){for(const wf of p.workflows){
    const {x,y}=wf.blocks[0].args;wf.blocks=[b('position',{target:'rover',x:op('add',prop('rover','x'),x),y:op('add',prop('rover','y'),y)})];
  }},
  35(p){p.variables=[];p.workflows.find(w=>w.trigger.type==='custom').blocks=[b('setValue',{target:'parcels',value:op('add',prop('parcels','value'),1)})];},
  36(p){pressed(p,'flip').blocks=[branch(op('eq',op('random',0,1),0),[show('coin','Heads')],[show('coin','Tails')])];},
  37(p){pressed(p,'roll').blocks=[show('die',op('pick',[1,2,3,4,5,6]))];},
  38(p){p.variables=[];pressed(p,'roll').blocks=[show('blue',op('random',1,6)),show('amber',op('random',1,6)),show('total',op('add',prop('blue','value'),prop('amber','value')))];},
  39(p){const choices=v('choices');pressed(p,'choose').blocks=[branch(op('gt',op('count',choices),0),[show('result',op('at',choices,op('random',1,op('count',choices))))],[show('result','Empty list')])];},
  40(p){one(p,'set',n=>n.args.variable==='secret').args.value=op('pick',[1,2,3,4,5,6,7,8,9,10]);
    const q=one(p,'if',n=>n.elseIf.length>0);q.elseIf[0].when=op('lt',v('secret'),v('attempt'));q.args.condition=op('gt',v('secret'),v('attempt'));
  },
  41(p){p.variables=[];
    for(const d of ['1','2','3'])pressed(p,'digit'+d).blocks=[b('append',{target:'entry',value:d})];
    pressed(p,'check').blocks=[b('light',{target:'lockLight',value:op('eq',prop('entry','text'),'213')}),b('clear',{target:'entry'})];
    pressed(p,'clear').blocks=[b('clear',{target:'entry'}),b('light',{target:'lockLight',value:false})];
  },
  42(p){
    const accept=pressed(p,'enter').blocks[0];
    p.workflows.push(flow('attempt','One attempt',{type:'manual'},accept.body));accept.body=[b('call',{workflow:'attempt'})];
    const original=accept.args.condition;accept.args.condition=op('NOT',op('OR',op('NOT',original.args[0]),op('NOT',original.args[1])));
  },
  43(p){p.workflows=[];p.variables=[];
    for(const [button,name,operator] of [['plus','Add','add'],['minus','Subtract','sub'],['times','Multiply','mul'],['divide','Divide','div']]){
      const a=button+'A',c=button+'B';p.variables.push(makeVariable(name+' first','number',0,a),makeVariable(name+' second','number',0,c));
      const showResult=[show('result',op(operator,v(a),v(c))),show('notice','')];
      p.workflows.push(onPress(button,name,[ask('number',a,'First?'),ask('number',c,'Second?'),
        ...(operator==='div'?[branch(op('eq',v(c),0),[show('notice','Cannot divide by zero')],showResult)]:showResult)
      ]));
    }
  },
  44(p){
    const blocks=pressed(p,'compare').blocks;blocks.splice(3,1,show('largest',v('a')),
      ...['b','c'].map(id=>branch(op('gt',v(id),prop('largest','value')),[show('largest',v(id))]))
    );
  },
  45(p){const body=one(p,'repeat');body.type='each';body.args={list:v('questions')};body.body[0].args.question=special('item');},
  46(p){
    p.objects.push(makeObject('Reaction clock','timer',5,'reactionClock'));
    const refs=allBlocks(p),at=refs.find(node=>node.type==='set'&&node.args.variable==='signalTime');
    Object.assign(at,b('timer',{target:'reactionClock',action:'start'}));
    const newRound=pressed(p,'newRound').blocks[0].body;newRound.unshift(b('timer',{target:'reactionClock',action:'reset'}));
    const out=one(p,'display',node=>node.args.target==='elapsed');out.args.value=op('round',op('mul',1000,prop('reactionClock','elapsed')));
  },
  47(p){
    for(const [team,buttons] of [['home',['homePlus','homeMinus']],['away',['awayPlus','awayMinus']]]){
      const id=team+'Score';p.variables.push(makeVariable(team,'number',0,id));
      for(const [i,button] of buttons.entries())pressed(p,button).blocks=[assign(id,op('max',0,op('add',v(id),i?-1:1))),b('setValue',{target:team,value:v(id)})];
      pressed(p,'reset').blocks.push(assign(id,0));
    }
  },
  48(p){const playback=one(p,'each');playback.type='repeat';playback.args={count:op('count',v('pattern'))};
    playback.body[0].args.value=op('at',v('pattern'),special('iteration'));
  },
  49(p){const refresh=p.workflows.find(w=>w.id==='refresh');refresh.blocks=[
    b('clear',{target:'listDisplay'}),b('each',{list:v('items')},[
      branch(op('gt',special('iteration'),1),[b('append',{target:'listDisplay',value:'\n'})]),
      b('append',{target:'listDisplay',value:special('item')})
    ]),show('count',op('count',v('items')))
  ];},
  50(p){
    const helper=p.workflows.find(w=>w.id==='question'),askIndex=helper.blocks.findIndex(b=>b.type==='ask');
    const askAndMark=helper.blocks.splice(askIndex);
    const repeated=one(p,'repeat');repeated.body.push(...askAndMark);
  }
};
export const incorrect={
  26(p){one(p,'change').args.amount=1;},
  27(p){pressed(p,'calculate').blocks=[show('total',55)];},
  28(p){one(p,'until').args.condition=op('gt',v('height'),prop('target','value'));},
  29(p){pressed(p,'make').blocks=[3,6,9,12,15].map(n=>show('result',n));},
  30(p){const nested=one(p,'repeat',b=>b.args.count.object==='width');
    Object.assign(nested,b('set',{variable:'row',value:op('slice','****',1,prop('width','value'))}));delete nested.body;
  },
  31(p){one(p,'color',node=>node.args.color==='green').args.color='red';},
  32(p){pressed(p,'start').blocks[0].args.value=op('NOT',prop('machine','on'));},
  33(p){one(p,'timer',node=>node.args.action==='pause').args.action='stop';},
  34(p){pressed(p,'left').blocks[0].args.x=1;},
  35(p){const sender=pressed(p,'send'),receiver=p.workflows.find(w=>w.trigger.type==='custom');sender.blocks.push(...receiver.blocks);receiver.blocks=[];},
  36(p){pressed(p,'flip').blocks=[branch(op('eq',prop('coin','text'),'Heads'),[show('coin','Tails')],[show('coin','Heads')])];},
  37(p){one(p,'display').args.value=op('random',1,5);},
  38(p){one(p,'set',b=>b.args.variable==='second').args.value=v('first');},
  39(p){one(p,'display',b=>b.args.value?.op==='pick').args.value=op('at',v('choices'),1);},
  40(p){const decision=one(p,'if',b=>b.elseIf.length>0);decision.elseIf[0].body=[
    branch(op('gt',v('attempt'),10),[show('clue','Lower')],[show('clue','Higher')])
  ];},
  41(p){one(p,'light',b=>b.args.value?.op==='eq').args.value=op('contains',v('digits'),'213');},
  42(p){one(p,'display',b=>b.args.target==='tries'&&b.args.value?.op==='sub').args.value=op('sub',prop('tries','value'),2);},
  43(p){one(p,'display',b=>b.args.value?.op==='sub').args.value=op('sub',v('right'),v('left'));},
  44(p){one(p,'display').args.value=op('max',0,op('max',v('a'),op('max',v('b'),v('c'))));},
  45(p){one(p,'if').args.condition=true;},
  46(p){one(p,'display',b=>b.args.target==='elapsed').args.value=op('round',op('mul',1000,special('clock')));},
  47(p){pressed(p,'reset').blocks.pop();},
  48(p){p.workflows.find(w=>w.id==='play').blocks.unshift(b('listClear',{variable:'pattern'}));},
  49(p){one(p,'listRemove').args.index=op('count',v('items'));},
  50(p){const question=p.workflows.find(w=>w.id==='question'),repeat=one(p,'repeat');repeat.body.push(...question.blocks);question.blocks=[];}
};
