// Server-authoritative, bounded Game Bot. No external AI calls in play.
const TYPES=["madlibs","words","math","trivia","guess","chain"];
const MODES=["race","turns","team","everyone","solo"];
const LEVELS=["little","grade2","older","adult"];
const MATH_CATEGORIES=["mixed","addition","subtraction","missing","patterns","multiplication","division","fractions","time","money","comparison","word-problems"];
const WORD_CATEGORIES=["mixed","scramble","missing","rhyme","opposites","synonyms"];
const LABELS={madlibs:"Mad Libs",words:"Word Puzzles",math:"Math Challenge",trivia:"Trivia",guess:"20 Questions",chain:"Word Chain"};
const WORDS=[
["cat","pet that purrs"],["dog","pet that barks"],["sun","bright star in the daytime sky"],["hat","something to wear on your head"],["cup","holds a drink"],["fish","animal that swims with fins"],["bird","animal with feathers"],["frog","green animal that jumps"],["cake","birthday dessert"],["milk","white drink from a cow"],["tree","plant with a trunk"],["moon","object in the night sky"],["apple","round fruit that grows on a tree"],["train","vehicle that runs on tracks"],["bread","food used for a sandwich"],["cloud","white or gray shape in the sky"],["house","place where people live"],["tiger","big striped cat"],["horse","animal you can ride"],["ocean","very large body of salt water"],["plane","vehicle that flies"],["pizza","round food with toppings"],["chair","something to sit on"],["clock","shows the time"],["snake","animal without legs"],["zebra","striped African animal"],["plant","living thing that grows leaves"],["robot","machine that can perform tasks"],["pencil","tool used for writing"],["rabbit","animal with long ears"],["planet","large object that orbits a star"],["garden","place to grow plants"],["monkey","animal that climbs trees"],["turtle","animal with a shell"],["yellow","color of a lemon"],["castle","large building with towers"],["rocket","vehicle launched into space"],["basket","container often made of woven material"],["button","fastener on a shirt"],["window","glass opening in a wall"],["puzzle","problem or game to solve"],["jungle","thick tropical forest"],["dolphin","ocean mammal"],["giraffe","animal with a very long neck"],["elephant","huge animal with a trunk"],["penguin","black-and-white bird that swims"],["octopus","sea animal with eight arms"],["rainbow","colorful arc after rain"],["bicycle","vehicle with two wheels"],["library","place to borrow books"],["dinosaur","prehistoric animal"],["mountain","very high landform"],["triangle","shape with three sides"],["sandwich","food between slices of bread"],["umbrella","keeps rain off your head"],["telescope","instrument for looking at distant objects"],["butterfly","insect with colorful wings"],["astronaut","person who travels into space"],["adventure","exciting journey"],["chocolate","sweet made from cocoa"],["dictionary","book that defines words"],["volcano","mountain that can erupt"],["continent","one of Earth's major land areas"],["photosynthesis","process plants use to make food from light"],["metamorphosis","major change in an animal's body as it grows"],["architecture","design of buildings"],["equilibrium","state of balance"],["constellation","named pattern of stars"],["archipelago","group of islands"],["symmetry","balanced matching arrangement"],["hypothesis","testable proposed explanation"],["thermometer","instrument that measures temperature"],["perimeter","distance around a shape"],["evaporation","change from liquid to gas"],["independent","able to act without another's control"],["miscellaneous","made up of different kinds of things"],["kaleidoscope","device producing changing patterns"],["onomatopoeia","word that imitates a sound"],["isthmus","narrow land connecting two larger areas"],["peninsula","land nearly surrounded by water"]
];
const RHYMES=[["cat","hat","dog","cup","pen"],["light","night","lake","leaf","lunch"],["cake","lake","book","fish","tree"],["moon","spoon","sun","shoe","rain"],["bear","chair","bird","bed","ball"],["blue","shoe","boat","bike","bee"],["train","rain","tree","truck","trail"],["goat","boat","gate","gold","goose"],["ring","sing","rock","rope","road"],["star","car","stick","stone","sky"],["fox","box","frog","fish","fan"],["deep","sleep","desk","duck","door"]];
const OPPOSITES=[["hot","cold","warm","dry","bright"],["up","down","over","high","near"],["big","small","tall","long","wide"],["fast","slow","quick","early","loud"],["open","closed","wide","empty","broken"],["happy","sad","kind","funny","silly"],["early","late","first","quick","soon"],["heavy","light","large","hard","strong"],["empty","full","round","deep","clean"],["noisy","quiet","busy","loud","fast"],["ancient","modern","old","historic","tiny"],["expand","shrink","extend","grow","move"]];
const SYNONYMS=[["happy","glad","sad","tall","rough"],["small","tiny","huge","fast","heavy"],["quick","fast","slow","dark","near"],["begin","start","stop","end","wait"],["smart","clever","sleepy","wet","cold"],["large","big","short","thin","weak"],["silent","quiet","loud","bright","quick"],["brave","courageous","afraid","careless","tiny"],["fragile","delicate","strong","noisy","rapid"],["enormous","huge","tiny","gentle","soft"]];
const TRIVIA=[
[0,"How many legs does a spider have?","8","6","4","10"],[0,"What color is grass usually?","Green","Blue","Pink","Purple"],[0,"Which animal says moo?","Cow","Cat","Dog","Duck"],[0,"Which shape has three sides?","Triangle","Square","Circle","Rectangle"],[0,"Which fruit is yellow and curved?","Banana","Apple","Grape","Cherry"],[0,"How many days are in a week?","7","5","10","8"],[0,"Which animal has a trunk?","Elephant","Zebra","Giraffe","Tiger"],[0,"What do bees make?","Honey","Milk","Bread","Cheese"],[0,"What do we use to see?","Eyes","Ears","Nose","Hands"],[0,"What is frozen water called?","Ice","Steam","Sand","Rain"],[0,"Which is a baby dog?","Puppy","Kitten","Foal","Calf"],[0,"Which vehicle runs on tracks?","Train","Boat","Car","Plane"],[0,"Which season usually comes after winter?","Spring","Fall","Winter","Summer"],[0,"How many wheels does a bicycle have?","2","1","3","4"],[1,"Which planet is closest to the Sun?","Mercury","Mars","Earth","Jupiter"],[1,"How many arms does an octopus have?","8","6","10","4"],[1,"Which animal is a mammal?","Dolphin","Shark","Trout","Octopus"],[1,"What gas do people need to breathe?","Oxygen","Helium","Neon","Hydrogen"],[1,"What is Earth's natural satellite?","Moon","Mars","Sun","Venus"],[1,"Which organ pumps blood?","Heart","Brain","Stomach","Lung"],[1,"What is the largest ocean?","Pacific","Atlantic","Indian","Arctic"],[1,"How many minutes are in an hour?","60","30","100","24"],[1,"Which insect makes silk cocoons?","Silkworm","Ant","Ladybug","Bee"],[1,"Which animal lays eggs?","Penguin","Dog","Horse","Whale"],[1,"What is a group of stars called when it forms a named pattern?","Constellation","Planet","Comet","Ocean"],[1,"Which tool shows temperature?","Thermometer","Ruler","Compass","Scale"],[1,"Which is a renewable energy source?","Sunlight","Coal","Oil","Natural gas"],[1,"Which continent is Egypt in?","Africa","Europe","Australia","Antarctica"],[1,"Which part of a plant absorbs most water?","Roots","Flowers","Fruit","Leaves"],[1,"Which is a solid?","Rock","Air","Water vapor","Helium"],[2,"Which planet has the most prominent ring system?","Saturn","Mars","Mercury","Earth"],[2,"What process changes liquid water to vapor?","Evaporation","Freezing","Condensation","Melting"],[2,"What is the largest living land animal?","African elephant","Giraffe","Hippopotamus","Rhinoceros"],[2,"Which organ controls most bodily functions?","Brain","Stomach","Kidney","Heart"],[2,"What type of animal is a salamander?","Amphibian","Reptile","Bird","Fish"],[2,"What is the hardest natural mineral on the Mohs scale?","Diamond","Quartz","Talc","Gypsum"],[2,"Which country contains the city of Kyoto?","Japan","China","India","Canada"],[2,"Which instrument measures air pressure?","Barometer","Thermometer","Hygrometer","Speedometer"],[2,"What is the chemical symbol for oxygen?","O","Ox","Og","Oz"],[2,"Which is a prime number?","17","21","27","33"],[2,"What is the name for molten rock underground?","Magma","Granite","Sand","Limestone"],[2,"What is the longest side of a right triangle called?","Hypotenuse","Radius","Diameter","Chord"],[3,"Which element has the symbol W?","Tungsten","Tin","Titanium","Zinc"],[3,"Which language family includes Spanish and French?","Romance","Germanic","Slavic","Celtic"],[3,"What unit measures electrical resistance?","Ohm","Volt","Watt","Ampere"],[3,"Which planet has the shortest year?","Mercury","Venus","Mars","Neptune"],[3,"What is the capital of New Zealand?","Wellington","Auckland","Christchurch","Dunedin"],[3,"What is a polygon with 12 sides?","Dodecagon","Decagon","Nonagon","Octagon"],[3,"Which scientist proposed continental drift?","Alfred Wegener","Isaac Newton","Marie Curie","Niels Bohr"],[3,"What is the SI unit of force?","Newton","Joule","Pascal","Watt"],[3,"Which is a noble gas?","Argon","Nitrogen","Oxygen","Chlorine"],[3,"What is the name for an animal active at twilight?","Crepuscular","Diurnal","Nocturnal","Aquatic"],[3,"Which ocean surrounds the North Pole?","Arctic","Indian","Pacific","Southern"],[3,"Which word describes a verb form functioning as a noun?","Gerund","Adjective","Preposition","Conjunction"]
];
const SLOTS={
 animal:["Animal",["penguin","llama","hippo","chicken","turtle","frog"]],
 adjective:["Describing word",["gigantic","sleepy","invisible","stinky","sparkly","wobbly"]],
 food:["Food",["pizza","pickles","pancakes","spaghetti","popcorn","waffles"]],
 action:["Action ending in -ing",["dancing","sneezing","jumping","singing","skating","hiccuping"]],
 place:["Place",["library","moon","beach","zoo","school","castle"]],
 object:["Thing",["sock","spoon","balloon","backpack","toaster","umbrella"]],
 plural:["Plural noun",["robots","bananas","dinosaurs","shoes","books","clouds"]],
 sound:["Funny sound",["boing","splat","moo","beep","whoosh","quack"]],
 name:["Made-up name",["Captain Noodle","Professor Pickle","Zippy","Bloop","Doctor Waffles","Sir Wiggles"]],
 number:["Number",["3","7","12","99","100","42"]]
};
const STORIES=[
["Talent show","animal,adjective,food,action,object","A {0} entered the talent show wearing a {1} hat. It threw {2} into the air and spent ten minutes {3} with a {4}. It won first prize!"],
["Space trip","name,animal,food,plural,sound","{0} flew a rocket with a {1} as copilot. They packed {2} and discovered a planet covered in {3}. The rocket shouted {4}!"],
["The mystery lunch","adjective,food,object,animal,place","I opened my {0} lunchbox and found {1}, a {2}, and a talking {3}. We immediately ran to the {4}."],
["The school bus","number,animal,action,adjective,plural","Our bus picked up {0} students and a {1}. The driver was {2} while wearing a {3} coat. All the {4} cheered."],
["Castle adventure","name,object,animal,adjective,food","{0} found a magical {1} in a castle. A {2} guarded the door and demanded a {3} plate of {4}."],
["A strange pet","animal,food,action,place,sound","My new pet {0} eats {1} and loves {2}. Yesterday it followed me to the {3} and said {4}."],
["The big game","adjective,animal,number,object,action","The {0} team hired a {1} as coach. We scored {2} points using a {3} and celebrated by {4}."],
["The weather report","plural,adjective,food,place,sound","Today's forecast: falling {0} with {1} winds. Expect showers of {2} near the {3}. Thunder may sound like {4}."],
["Robot helper","name,object,food,action,animal","I built a robot called {0}. It washed my {1}, cooked {2}, and started {3} with the neighbor's {4}."],
["The zoo escape","animal,number,place,adjective,object","A {0} escaped with {1} friends. They reached the {2} in a {3} car and bought a {4}."],
["The wizard","name,adjective,plural,food,action","The wizard {0} made a {1} spell. Suddenly {2} rained down, the floor smelled of {3}, and everyone began {4}."],
["The lost treasure","place,object,animal,number,sound","At the {0}, we dug up a {1}. A friendly {2} helped us find {3} gold coins. The chest opened with a loud {4}!"],
["The restaurant","name,animal,adjective,food,object,action","Chef {0} hired a {1}. Its {2} special was {3} served on a {4}. The customers left {5}."],
["The field trip","place,number,plural,adjective,animal,food","Our class visited the {0}. We found {1} {2}, a {3} {4}, and a machine that made {5}."],
["An unusual birthday","name,number,food,animal,object,sound","{0} turned {1} and had a cake made of {2}. A {3} brought a {4}. Everyone yelled {5}!"],
["The detective","name,adjective,object,place,animal,action","Detective {0} investigated a {1} missing {2}. The clues led to the {3}, where a {4} was {5}."],
["The magical school","animal,adjective,object,plural,food,action","At school a {0} taught a {1} class. We studied a {2}, wrote about {3}, and ate {4} before {5}."],
["The invention","name,object,animal,number,food,place","{0} invented a {1} that turns any {2} into {3} servings of {4}. It won a prize at the {5}."],
["A holiday surprise","adjective,plural,food,name,sound,action","The {0} holiday party had {1} everywhere. After eating {2}, {3} shouted {4} and started {5}."],
["The parade","number,animal,adjective,object,food,sound","The parade featured {0} people, a {1}, and a {2} float shaped like a {3}. They handed out {4} and yelled {5}."]
];
const OBJECTS=[
["cat","animal","pet,fur,legs,living"],["dog","animal","pet,fur,legs,living"],["elephant","animal","big,legs,living,wild"],["shark","animal","water,big,living,wild"],["penguin","animal","water,legs,living,wild"],["eagle","animal","fly,legs,living,wild"],["butterfly","animal","fly,legs,living,wild"],["turtle","animal","water,legs,living,pet"],["apple","food","edible,plant,small"],["banana","food","edible,plant,small"],["carrot","food","edible,plant,small"],["pizza","food","edible,made"],["bread","food","edible,made,small"],["cake","food","edible,made"],["chair","thing","made,legs,home"],["pencil","thing","made,small,school"],["book","thing","made,small,school"],["umbrella","thing","made,home"],["clock","thing","made,home"],["spoon","thing","made,small,home"],["bicycle","vehicle","made,wheels"],["train","vehicle","made,wheels,big"],["airplane","vehicle","made,fly,big,wheels"],["boat","vehicle","made,water"],["rocket","vehicle","made,fly,big"],["tree","plant","plant,living,big"],["flower","plant","plant,living,small"],["cactus","plant","plant,living"],["grass","plant","plant,living,small"],["mountain","nature","big"],["moon","nature","big,space"],["sun","nature","big,space"],["star","nature","big,space"],["rainbow","nature","big"],["cloud","nature","big,fly"]];
const ASK=[["living","Is it alive?"],["animal","Is it an animal?"],["plant","Is it a plant or from a plant?"],["food","Is it food?"],["made","Is it made by people?"],["big","Is it usually bigger than a person?"],["small","Can it usually fit in your hand?"],["legs","Does it normally have legs?"],["water","Does it live or travel in water?"],["fly","Can it fly or float in the sky?"],["wheels","Does it have wheels?"],["edible","Is it normally eaten?"],["pet","Is it sometimes kept as a pet?"],["fur","Does it have fur?"],["wild","Is it a wild animal?"],["home","Is it often found at home?"],["school","Is it often used in school?"],["space","Is it in outer space?"],["vehicle","Is it a vehicle?"],["nature","Is it a natural nonliving thing?"]];
const CHAIN=new Set((WORDS.map(w=>w[0]).join(" ")+" ant axe arm art ask age air ace all ape aunt bat bag bed bell ball barn bee bean bear boat bone book boot bowl box boy bug bus blue black brown bench beach bank bake bike broom brush beach cabin camel camp cap car card cart cave cereal cheese chick child city clam clay coat corn crab crown cube deer desk dish door dove duck dust day dark dream drum dog doll down draw ear earth east egg eight elk end engine eraser eye eagle easy elbow elf elk face fan farm feather fence fire flag floor flower fly foam foot fork fox fruit fun game gate gem gift goat gold goose grape grass green grin gum guy hair hall hand harp hawk head heart hen hill hive hole home honey hook hope horn hotel hour ice idea ink iron igloo island ivy jam jar jaw jet job joke joy juice jump kite key king knee knot koala lake lamp leaf leg lemon lion lip list log loop lunch map mare mask mat meal meat melon mess mint mop mouse mule music nail name nap nest net news night nose nut oak oat ocean oil olive onion orange owl ox pan park pea pear pen pet pie pig pin pipe plate plum pond pool pot prize queen quiz quack quilt rabbit rain rake rat ray red reef rice ring road rock roll roof rope rose rug run sack sail salt sand seal seed sheep shell ship shirt shoe shop silk sink skate sky sled slide snail snow sock soil soup star stone stove storm straw sugar swan swing table tail tape tea tent test thumb tick tile tin toast toe tool top toy track trail tray trip truck tub tuna twig twin van vase vest vine violin vote wall wand warm wasp water wave web whale wheat wheel wing wish wolf wood worm yarn yard year yell yoga yolk zoo zero zip zone zinc").split(/\s+/));
function err(status,message){throw Object.assign(new Error(message),{status})}
const choose=(arr,rng)=>arr[Math.floor(rng()*arr.length)];
function shuffle(arr,rng){const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function rand(rng,min,max){return min+Math.floor(rng()*(max-min+1))}
const norm=s=>String(s??"").trim().toLowerCase().replace(/\s+/g," ");
function clean(s,max=120){if(typeof s!=="string"||!s.trim()||s.length>max||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069<>]/.test(s))err(400,"Enter a short plain-text answer");return s.trim()}
function q(prompt,answer,options=[],extra={}){return {prompt,answer:String(answer),options,...extra}}
function multi(prompt,answer,distractors,rng){return q(prompt,answer,shuffle([...new Set([answer,...distractors])].map(String),rng).slice(0,4))}
function wordQuestion(level,rng,i,category="mixed"){
 if(category!=="mixed")i=WORD_CATEGORIES.indexOf(category)-1;
 const pool=WORDS.filter(([word])=>level===0?word.length<=5:level===1?word.length>=4&&word.length<=8:level===2?word.length>=6&&word.length<=12:word.length>=8);
 if(i%5===2){const [a,b,...d]=choose(level<2?RHYMES:RHYMES,rng);return multi("Which word rhymes with "+a.toUpperCase()+"?",b,d,rng)}
 if(i%5===3){const [a,b,...d]=choose(level<2?OPPOSITES.slice(0,10):OPPOSITES,rng);return multi("Which word means the opposite of "+a+"?",b,d,rng)}
 if(i%5===4){const [a,b,...d]=choose(level<2?SYNONYMS.slice(0,7):SYNONYMS,rng);return multi("Which word means almost the same as "+a+"?",b,d,rng)}
 const [word,clue]=choose(pool,rng);
 if(i%5===1){const at=rand(rng,0,word.length-1);const chars=[...word];const answer=chars[at];chars[at]="_";const others=shuffle("abcdefghijklmnopqrstuvwxyz".split("").filter(c=>c!==answer),rng).slice(0,3);return multi("Fill the missing letter: "+chars.join(" ").toUpperCase()+" ("+clue+")",answer,others,rng)}
 let mixed=shuffle([...word],rng).join("");if(mixed===word)mixed=word.slice(1)+word[0];return q("Unscramble: "+mixed.toUpperCase()+" • "+clue,word,level===0?shuffle([word,...shuffle(pool.filter(x=>x[0]!==word),rng).slice(0,3).map(x=>x[0])],rng):[])
}
function mathQuestion(level,rng,i,category="mixed"){
 const a=rand(rng,level===0?1:level===1?100:level===2?20:100,level===0?10:level===1?999:level===2?999:9999),b=rand(rng,1,level===0?10:level===1?999:level===2?999:9999);
 let p,answer;
 const kinds=level===0?[0,1,2,3,11,12]:level===1?[0,1,2,3,4,5,6,7,8,11,12]:[0,1,2,3,4,5,6,7,8,9,10,11,12];
 const kind=category==="mixed"?kinds[i%kinds.length]:({addition:0,subtraction:1,missing:2,patterns:3,multiplication:4,division:5,fractions:6,time:7,money:8,comparison:11,"word-problems":12})[category];
 if(kind===0){p=a+" + "+b+" = ?";answer=a+b}
 else if(kind===1){p=Math.max(a,b)+" − "+Math.min(a,b)+" = ?";answer=Math.abs(a-b)}
 else if(kind===2){p=a+" + ? = "+(a+b);answer=b}
 else if(kind===3){const x=rand(rng,1,level===0?8:12);const step=rand(rng,1,level===0?3:12);p="What comes next? "+[x,x+step,x+2*step,x+3*step].join(", ")+", ?";answer=x+4*step}
 else if(kind===4){const x=rand(rng,2,12),y=rand(rng,2,level===1?5:12);p=x+" × "+y+" = ?";answer=x*y}
 else if(kind===5){const x=rand(rng,2,12),y=rand(rng,2,12);p=(x*y)+" ÷ "+x+" = ?";answer=y}
 else if(kind===6){const d=choose([2,3,4,5,8,10],rng),n=rand(rng,2,10);p="What is 1/"+d+" of "+(n*d)+"?";answer=n}
 else if(kind===7){const h=rand(rng,1,12),m=choose([0,15,30,45],rng);p="How many minutes after "+h+":00 is "+h+":"+String(m).padStart(2,"0")+"?";answer=m}
 else if(kind===8){const pennies=rand(rng,1,9),dimes=rand(rng,1,9);p="How many cents are "+dimes+" dimes and "+pennies+" pennies?";answer=dimes*10+pennies}
 else if(kind===9){p="What is "+a+" × 10?";answer=a*10}
 else if(kind===11){const x=rand(rng,1,level===0?20:999),y=i%4===0?x:rand(rng,1,level===0?20:999);return q("Compare "+x+" and "+y+". The first number is…",x===y?"Equal":x>y?"Greater":"Less",shuffle(["Greater","Less","Equal"],rng))}
 else if(kind===12){const subtract=i%2===1;p=subtract?"A shop had "+(a+b)+" stickers and sold "+b+". How many are left?":"A box has "+a+" marbles. "+b+" more are added. How many are there?";answer=subtract?a:a+b}
 else {p="A box has "+a+" marbles. "+b+" more are added. How many are there?";answer=a+b}
 const ds=new Set();for(let tries=0;ds.size<3&&tries<30;tries++){const v=Math.max(0,answer+rand(rng,-Math.max(4,Math.ceil(answer/10)),Math.max(4,Math.ceil(answer/10))));if(v!==answer)ds.add(v)}for(let n=1;ds.size<3;n++)ds.add(answer+n);
 return i%2===0||level===0?multi(p,String(answer),[...ds].map(String),rng):q(p,answer)
}
function buildQuestions(type,level,count,rng,category="mixed"){const out=[],seen=new Set(),l=LEVELS.indexOf(level);let tries=0;while(out.length<count&&tries++<count*30){let question;if(type==="math")question=mathQuestion(l,rng,out.length,category);else if(type==="words")question=wordQuestion(l,rng,out.length,category);else{const exact=TRIVIA.filter(t=>t[0]===l);const t=choose(exact,rng);question=multi(t[1],t[2],t.slice(3),rng)}if(seen.has(question.prompt))continue;seen.add(question.prompt);out.push(question)}return out}
function members(room){return room.members.filter(m=>!m.leftAt)}
function eligible(room,bot){const live=new Set(members(room).map(m=>m.playerId));return bot.players.filter(id=>live.has(id))}
function currentTurn(room,b){const ids=eligible(room,b);return ids.length?ids[b.turn%ids.length]:null}
function organizer(room,b,member){return b.owner===member.playerId||room.hostPlayerId===member.playerId}
function canAct(room,b,member){const id=member.playerId;if(!eligible(room,b).includes(id))return false;if(b.phase!=="playing")return false;if(b.mode==="turns"||b.type==="madlibs"||b.type==="chain"||b.mode==="solo")return currentTurn(room,b)===id;if(b.mode==="everyone")return !Object.hasOwn(b.responses,id);return true}
function log(b,message){b.log.push(String(message).slice(0,300));b.log=b.log.slice(-6)}
function points(b,id,n=1){b.scores[id]=(b.scores[id]||0)+n}
function finish(b,summary){b.phase="finished";b.summary=summary;b.step++;return b}
function nextQuestion(room,b,answerLine){b.feedback=answerLine;b.responses={};b.index++;b.turn++;b.step++;if(b.index>=b.questions.length){finish(b,"Game complete!");return}b.phase="playing"}
function makeId(rng){return Date.now().toString(36)+"-"+Math.floor(rng()*0x100000000).toString(36)}
function checkPack(pack,type,level){
 // Only reviewed text packs are accepted; strict schema and bounds, never executable code.
 if(!pack||pack.type!==type||pack.level!==level)return null;
 if(type==="madlibs"){
  if(!Array.isArray(pack.stories)||pack.stories.length<1||pack.stories.length>20)return null;
  const out=[];for(const s of pack.stories){if(!s||typeof s.title!=="string"||typeof s.template!=="string"||!Array.isArray(s.slots)||s.slots.length<4||s.slots.length>10||!s.slots.every(k=>Object.hasOwn(SLOTS,k)))return null;
   const title=clean(s.title,80),template=clean(s.template,700);const tags=[...template.matchAll(/\{(\d+)\}/g)].map(m=>Number(m[1]));if(tags.length!==s.slots.length||tags.some((n,i)=>n!==i)||/[{}]/.test(template.replace(/\{\d+\}/g,"")))return null;out.push([title,s.slots.join(","),template])}
  return out
 }
 if(type!=="trivia"&&type!=="words")return null;
 if(!Array.isArray(pack.questions)||pack.questions.length<5||pack.questions.length>30)return null;
 const out=[];const seen=new Set();for(const x of pack.questions){if(!x||!Array.isArray(x.options)||x.options.length!==4)return null;const prompt=clean(x.prompt,200),answer=clean(x.answer,60),options=x.options.map(v=>clean(v,60));if(new Set(options.map(norm)).size!==4||!options.some(v=>norm(v)===norm(answer))||seen.has(norm(prompt)))return null;seen.add(norm(prompt));out.push(q(prompt,answer,options))}return out
}
export function validateGameBotPack(pack,type,level){try{return !!checkPack(pack,type,level)}catch{return false}}
export function publicGameBotSettings(room){return room.gameBotSettings||{games:TYPES.slice(),levels:LEVELS.slice(),defaultLevel:"grade2"}}
export function applyGameBot(room,member,action,connectedIds,rng=Math.random){
 if(room.game!=="chat"||room.chatFeatures!==2)err(400,"Game Bot requires an Internet chat room");
 const type=action.type,id=member.playerId;let b=room.gameBot;
 if(type==="chat-bot-config"){
  if(room.hostPlayerId!==id)err(403,"Only the room host can change Game Bot settings");
  const {games,levels,defaultLevel}=action;
  if(!Array.isArray(games)||!games.length||games.length>TYPES.length||!games.every(g=>TYPES.includes(g))||new Set(games).size!==games.length||!Array.isArray(levels)||!levels.length||levels.length>LEVELS.length||!levels.every(l=>LEVELS.includes(l))||new Set(levels).size!==levels.length||!levels.includes(defaultLevel))err(400,"Choose at least one game and level, including the default level");
  room.gameBotSettings={games:games.slice(),levels:levels.slice(),defaultLevel};return
 }
 if(type==="chat-bot-start"){
  if(b?.phase==="playing"||b?.phase==="reveal")err(409,"Finish or stop the current game first");
  const settings=publicGameBotSettings(room),game=action.game,level=action.level||settings.defaultLevel,mode=action.mode||"turns",category=action.category||"mixed";
  if(!settings.games.includes(game)||!settings.levels.includes(level))err(403,"That game or level is disabled by the room host");
  if(game==="math"&&(!MATH_CATEGORIES.includes(category)||(level==="little"&&["multiplication","division","fractions","time","money"].includes(category))))err(400,"Choose a math category for this level");
  if(game==="words"&&!WORD_CATEGORIES.includes(category))err(400,"Choose a word puzzle category");
  if(!TYPES.includes(game)||!LEVELS.includes(level)||!MODES.includes(mode))err(400,"Choose a game, difficulty and mode");
  if(["madlibs","guess","chain"].includes(game)&&!["turns","team","solo"].includes(mode))err(400,"Choose turns, teamwork or solo for this game");
  const present=connectedIds instanceof Set?connectedIds:new Set(connectedIds||[]);
  const all=members(room),players=mode==="solo"?[id]:[id,...all.filter(m=>m.playerId!==id&&present.has(m.playerId)).map(m=>m.playerId)].slice(0,24);
  const count=action.count===5?5:action.count===15?15:10;
  const pack=action.pack?checkPack(action.pack,game,level):null;if(action.pack&&!pack)err(400,"Invalid reviewed content pack");
  if(action.pack&&room.hostPlayerId!==id)err(403,"Only the room host can use reviewed custom packs");
  b={id:makeId(rng),step:1,type:game,level,mode,owner:id,players,turn:0,index:0,phase:"playing",scores:Object.fromEntries(players.map(id=>[id,0])),responses:{},log:[],feedback:"",summary:"",source:pack?"reviewed pack":"built-in"};
  if(game==="madlibs"){const s=choose(pack||STORIES,rng);b.story={title:s[0],slots:s[1].split(","),template:s[2],words:[]};}
  else if(game==="guess"){const pool=level==="little"?OBJECTS.slice(0,20):OBJECTS;const obj=choose(pool,rng);b.object={answer:obj[0],category:obj[1],attrs:obj[2].split(","),asked:[],attempts:0,choices:shuffle([obj[0],...shuffle(pool.filter(o=>o[0]!==obj[0]),rng).slice(0,5).map(o=>o[0])],rng)}}
  else if(game==="chain"){b.chain={words:[choose(["cat","dog","apple","sun","bird","fish","tree","book","ball","frog"],rng)],limit:count}}
  else {b.questions=pack?shuffle(pack,rng).slice(0,count):buildQuestions(game,level,count,rng,category);if(!b.questions.length)err(400,"No questions available")}
  room.gameBot=b;return
 }
 if(!b)err(409,"Start a game first");
 if(action.botId!==b.id||action.step!==b.step)err(409,"Game changed. Use the current question");
 if(type==="chat-bot-stop"){if(!organizer(room,b,member))err(403,"Only the game starter or host can stop the game");room.gameBot=null;return}
 if(b.phase==="finished")err(409,"This game has finished");
 if(type==="chat-bot-skip"){
  if(!organizer(room,b,member))err(403,"Only the game starter or host can skip");
  if(b.type==="madlibs"){const slot=SLOTS[b.story.slots[b.index]];b.story.words.push(choose(slot[1],rng));b.index++;b.turn++;b.step++;if(b.index===b.story.slots.length)finish(b,b.story.template.replace(/\{(\d+)\}/g,(_,i)=>b.story.words[Number(i)]));return}
  if(b.type==="guess"){finish(b,"The mystery object was "+b.object.answer+"!");return}
  if(b.type==="chain"){finish(b,"Chain complete: "+(b.chain.words.length-1)+" words added!");return}
  nextQuestion(room,b,"Answer: "+b.questions[b.index].answer);return
 }
 if(type==="chat-bot-next"){
  if(b.phase!=="reveal"||!eligible(room,b).includes(id))err(409,"There is no revealed question to advance");
  nextQuestion(room,b,b.feedback);return
 }
 if(!canAct(room,b,member))err(403,b.mode==="everyone"?"You have already answered or are not playing":"Wait for your turn");
 if(b.type==="guess"){
  if(type==="chat-bot-ask"){
   const prop=ASK.find(a=>a[0]===action.question);if(!prop||b.object.asked.includes(prop[0]))err(400,"Choose an unused question");
   b.object.asked.push(prop[0]);const yes=b.object.category===prop[0]||b.object.attrs.includes(prop[0]);log(b,prop[1]+" "+(yes?"Yes!":"No."));b.feedback=prop[1]+" "+(yes?"Yes!":"No.");b.turn++;b.step++;if(b.object.asked.length+b.object.attempts>=20)finish(b,"The mystery object was "+b.object.answer+"!");return
  }
  if(type!=="chat-bot-answer")err(400,"Choose a question or guess");
  const guess=norm(clean(action.answer,60));b.object.attempts++;if(guess===b.object.answer){points(b,id);finish(b,member.username+" guessed it: "+b.object.answer+"!");return}
  b.feedback="Not "+guess+". Try another question or guess.";log(b,b.feedback);b.turn++;b.step++;if(b.object.asked.length+b.object.attempts>=20)finish(b,"The mystery object was "+b.object.answer+"!");return
 }
 if(type!=="chat-bot-answer")err(400,"Choose an answer");
 const answer=clean(action.answer,b.type==="madlibs"?45:100);
 if(b.type==="madlibs"){b.story.words.push(answer);log(b,member.username+": "+answer);b.index++;b.turn++;b.step++;if(b.index===b.story.slots.length)finish(b,b.story.template.replace(/\{(\d+)\}/g,(_,i)=>b.story.words[Number(i)]));return}
 if(b.type==="chain"){
  const word=norm(answer),last=b.chain.words.at(-1),letter=last.at(-1);if(!/^[a-z]+$/.test(word)||!word.startsWith(letter))err(400,"Use a word starting with "+letter.toUpperCase());if(b.chain.words.includes(word))err(400,"That word was already used");if(!CHAIN.has(word))err(400,"That word is not in Game Bot's word list");b.chain.words.push(word);points(b,id);b.feedback=member.username+" added "+word+"!";b.turn++;b.step++;if(b.chain.words.length>b.chain.limit||![...CHAIN].some(w=>w.startsWith(word.at(-1))&&!b.chain.words.includes(w)))finish(b,"Chain complete: "+(b.chain.words.length-1)+" words added!");return
 }
 const question=b.questions[b.index];const correct=norm(answer)===norm(question.answer);if(question.options.length&&!question.options.some(o=>norm(o)===norm(answer)))err(400,"Choose one of the answers");
 if(b.mode==="everyone"){
  b.responses[id]=correct;
  if(eligible(room,b).every(p=>Object.hasOwn(b.responses,p))){for(const [p,ok] of Object.entries(b.responses))if(ok)points(b,p);b.feedback="Answer: "+question.answer;b.phase="reveal";b.step++}
  return
 }
 if(correct){points(b,id);b.feedback=member.username+" got it! "+question.answer;b.phase="reveal";b.step++}
 else if(b.mode==="turns"||b.mode==="solo"){b.feedback="Not quite. The answer is "+question.answer;b.phase="reveal";b.step++}
 else {b.feedback="Not quite. Try again!";b.step++}
}
export function publicGameBot(room,viewer){
 const b=room.gameBot;if(!b)return null;
 const ids=eligible(room,b),me=members(room).find(m=>m.playerId===viewer),isPlaying=b.phase==="playing";
 const v={id:b.id,step:b.step,type:b.type,title:LABELS[b.type],level:b.level,mode:b.mode,phase:b.phase,owner:b.owner,players:ids,turn:currentTurn(room,b),scores:Object.fromEntries(ids.map(id=>[id,b.scores[id]||0])),canAnswer:!!me&&canAct(room,b,me),canControl:!!me&&organizer(room,b,me),canNext:b.phase==="reveal"&&ids.includes(viewer),feedback:b.feedback,summary:b.summary,log:b.log,source:b.source};
 if(b.type==="madlibs"){v.title=b.story.title;v.total=b.story.slots.length;v.number=Math.min(b.index+1,v.total);if(isPlaying){const [prompt,options]=SLOTS[b.story.slots[b.index]];v.prompt="Give me "+(/^[aeiou]/i.test(prompt)?"an ":"a ")+prompt.toLowerCase()+"!";v.options=options.slice(0,4)}}
 else if(b.type==="chain"){const last=b.chain.words.at(-1),letter=last.at(-1);v.number=b.chain.words.length;v.total=b.chain.limit;v.prompt="Find a word starting with "+letter.toUpperCase();v.chain=b.chain.words;v.options=[...CHAIN].filter(w=>w.startsWith(letter)&&!b.chain.words.includes(w)).slice(0,4)}
 else if(b.type==="guess"){v.number=Math.min(20,b.object.asked.length+b.object.attempts+1);v.total=20;v.prompt="What is the mystery object?";v.ask=ASK.filter(a=>!b.object.asked.includes(a[0])).map(([id,label])=>({id,label}));v.options=b.object.choices}
 else {v.total=b.questions.length;v.number=Math.min(b.index+1,v.total);const question=b.questions[b.index];if(question){v.prompt=question.prompt;v.options=question.options;if(b.phase==="reveal")v.answer=question.answer}if(b.mode==="everyone")v.waiting=ids.filter(id=>!Object.hasOwn(b.responses,id)).length}
 return v
}
export const GAME_BOT_CONTENT_COUNTS=Object.freeze({words:WORDS.length,trivia:TRIVIA.length,stories:STORIES.length,objects:OBJECTS.length,chain:CHAIN.size});
