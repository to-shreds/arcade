// Read the activity’s controls and public status, never its answers or save data.
function referenceQuiz({see,t}, review) {
  if(!see('.reference-quiz'))return '';
  if(!see('.reference-quiz input:checked'))return 'Pick an answer, then tap Check answer.';
  if(!t('.reference-quiz .reference-status'))return ['Tap Check answer.','.reference-quiz button'];
  return review?'Tap Next word to keep practicing.':'Read the explanation or choose another topic.';
}

function music({see,t,enabled}) {
  // The second player’s controls come first in the DOM, even in solo mode.
  for(const player of ['.player-one ','.player-two ']){
    if(!see(player+'.voice-panel'))continue;
    if(t(player+'.record')==='Stop Recording')return 'Sing into the microphone, then tap Stop Recording.';
    if(t(player+'.live')==='Stop Live')return 'Try a voice effect. Tap Stop Live when you finish.';
    if(/permission/i.test(t(player+'.voice-status')))return 'Allow microphone access or choose another instrument.';
    if(enabled(player+'.loop'))return t(player+'.loop')==='Stop Loop'?
      'Try a voice effect or tap Stop Loop.':'Tap Play Loop to hear your recording.';
    return 'Choose a voice effect, then tap Live Voice or Record Loop.';
  }
  return 'Pick an instrument, then tap its pads to play.';
}

export const brief = {
  adventure:({see,enabled})=>{
    if(see('#restartDialog'))return 'Keep this story or tap Start New to start over.';
    if(see('#resumeDialog'))return 'Tap Continue to pick up where you left off.';
    if(see('#readButton.stop'))return 'Listen to the story. Tap Stop to pause the reading.';
    const next=enabled('#nextPageButton');
    if(!next&&see('#choices .ending-choice'))return 'The end! Tap Play another adventure to start again.';
    return (enabled('#readButton')?'Tap Read to listen. ':'')+
      (next?'Tap Next for the next page.':'Choose what happens next.');
  },
  'bounce-boxes':({see,enabled})=>{
    if(see('#overlay'))return enabled('#resumeBtn')?'Tap Resume to keep playing.':['Game over. Tap Restart to try again.','#restartBtn'];
    return 'Drag until you see a wall. Lift to build it between the balls.';
  },
  'bug-squish':({see,t})=>{
    if(!see('#heistControls'))return 'Tap or swipe the bugs. Each dot needs one hit.';
    if(see('#heistAgain'))return ['Caught! Tap Try Again.','#heistAgain'];
    if(/filled the burrow/i.test(t('#heistStatus')))return 'Burrow full! Get ready for the next picnic.';
    if(/3\/3/.test(t('#heistStatus')))return 'Bag full! Drag your bug home to drop off crumbs.';
    return 'Drag your bug to crumbs, then home. Dodge red circles.';
  },
  'build-my-joke':({see})=>{
    if(see('#favOverlay'))return see('#favList .fav')?'Tap a speaker to hear a joke, or Done to go back.':'Tap Done. Reveal a joke and tap Favorite to save it.';
    if(see('#result'))return 'Tap Speak to hear your joke or Again for a new one.';
    return 'Pick a phrase in each group, then tap Reveal My Joke!';
  },
  dictionary:ctx=>{
    const {see,t}=ctx;
    if(t('#reference-view h2')==='Talk to a trusted grown-up')return 'Ask a trusted grown-up for help with this question.';
    if(see('.definition-entry'))return 'Tap Read definition to hear what the word means.';
    if(t('#reference-view h2')==='Review my words')return referenceQuiz(ctx,true)||
      (see('#reference-view details[open]')?'Tap Next word.':'Guess the meaning, then tap Show definition.');
    if(see('.reference-card'))return 'Tap a word to read its meaning, or look up another word.';
    return 'Type a word and tap Look up, or browse by letter.';
  },
  encyclopedia:ctx=>{
    const {see,t}=ctx;
    if([t('#definition-title'),t('#reference-view h2')].includes('Talk to a trusted grown-up'))return 'Ask a trusted grown-up for help with this question.';
    if(see('#reference-definition[open]'))return see('#reference-definition .definition-entry')?
      'Tap Read definition or Close to go back.':'Type a word and tap Look up, or tap Close.';
    if(see('.reference-article'))return referenceQuiz(ctx,false)||'Tap Read aloud to listen or Topics to explore more.';
    if(see('.reference-card'))return 'Tap an article to read it.';
    return 'Search for a topic or tap Surprise me.';
  },
  'firefighter-frenzy':({t})=>{
    const stage=t('#countPill');
    if(/^SMOKE/.test(stage))return 'Hold and drag to spray the moving smoke.';
    if(/^ROOF|^TEAM \d/.test(stage))return 'Keep spraying the big fire on the roof.';
    if(/^EVERYONE SAFE/.test(stage))return 'Everyone is safe! Get ready for the next rescue.';
    return 'Hold your finger on a flame to put it out.';
  },
  hangman:({see})=>{
    if(see('#custom-overlay'))return 'Enter a secret word with 2 to 8 letters. Tap Start and pass the device.';
    if(see('#msg-overlay'))return 'Tap Play Again for another word.';
    if(see('#risk-btn.active-state'))return 'Choose a letter carefully. A miss costs two hearts.';
    return 'Tap a letter to see if it belongs in the word.';
  },
  insultinator:({see})=>{
    if(see('#front.show'))return 'Pick Nice Mode for compliments or Mean Mode for silly insults.';
    if(see('#targetBackdrop'))return see('#nameInput')?'Enter a name, tap Save, then Done.':'Choose who it’s about, then tap Done.';
    if(see('#historyBackdrop'))return see('#historyList [data-act="say"]')?'Tap Speak to hear one or Done to go back.':'Tap Done, then Generate to make one.';
    return 'Tap Generate. Tap Speak to hear it.';
  },
  jigsaw:({q,t})=>{
    if(t('#statusPill')==='Finished!')return 'Puzzle complete!';
    return /rotate/i.test(q('#hint')?.textContent)?'Tap a piece to rotate it. Drag it into the dashed box.':'Drag a piece from the drawer into the dashed box.';
  },
  maze:({see})=>see('#mz-win')?'You escaped! Tap Next Maze or Change Level.':'Swipe or use the arrows to move the green dot to the gold star.',
  'mini-golf':({see,t})=>{
    if(see('#mg-round-overlay'))return 'Round complete! Tap Play Again or Back to Menu.';
    if(see('#mg-hole-overlay'))return 'Tap Next Hole to continue or Replay Hole to try again.';
    if(see('#mg-menu'))return 'Pick an aim assist level and tap '+(t('#mg-play-main')==='KEEP PLAYING'?'Keep Playing.':'Start Game.');
    return 'Tap the course to aim. Set power and tap Shoot.';
  },
  'music-maker':music,
  'orb-slicer':({see,t})=>see('#orb-overlay')?(/retry/i.test(t('#orb-ov-btn'))?'Tap Retry to slice again.':'Choose a difficulty and tap Start Game.'):'Swipe across the orbs. Avoid the bombs.',
  'paint-lab':()=> 'Tap a color, then drag on the paper to paint.',
  'silly-face-lab':({see,t})=>{
    if(see('#sec-presets'))return 'Pick a template. Tap Face to change its features.';
    if(see('#sec-name'))return 'Tap New Name to name your face or Save Picture to keep it.';
    if(see('#sec-stickers'))return 'Tap a sticker to add it, then drag it into place.';
    if(/color|skin|backdrop/i.test(t('#panelTitle')))return 'Tap a color to try it on your picture.';
    return 'Choose a face part. Drag to move it or pinch to resize.';
  },
  spelling:({see})=>{
    if(see('#message.good'))return 'You got it! Get ready for the next picture.';
    if(see('#message.bad'))return 'Tap backspace to change a letter or Hint for help.';
    if(see('#slots .hint'))return 'Type the gold letters too. Tap Check when you finish.';
    if(!see('#slots .slot:empty'))return ['Tap Check to try your word.','#keyboard [data-key="submit"]'];
    return 'Tap letters to spell the picture, then tap Check.';
  },
  trail:({see,q,t})=>{
    if(see('#trail-confirm'))return t('#trail-confirm-title')+' Tap '+t('#trail-confirm-yes')+' or Cancel.';
    const mode=q('.trail-mode.trail-active')?.dataset.trailMode;
    if(mode==='custom'){
      const hint=q('.trail-sub')?.textContent||'';
      if(/one spot/.test(hint))return 'Tap a spot to start your mirror line.';
      if(/second spot/.test(hint))return 'Tap another spot to finish your mirror line.';
      return 'Drag to draw. Tap New Line to change the mirror.';
    }
    if(mode==='stencil')return 'Trace and color the shape. Tap Next for a new one.';
    if(mode==='pop')return 'Drag to draw, then lift to make confetti.';
    return 'Drag a finger to paint a trail. Tap Tools to change it.';
  },
  trivia:({see,enabled})=>{
    if(enabled('#kid-next'))return ['Tap the arrow for the next question.','#kid-next'];
    if(see('#kid-listen'))return 'Listen and tap the matching picture. Tap the speaker to hear it again.';
    return see('#ans-grid .correct')?'Get ready for the next question.':'Read the question and tap your answer.';
  },
  'two-truths':({see})=>see('#explain')?['Tap Next for three new statements.','#next']:'Tap the statement you think is false.',
  typing:({see})=>see('#emojiGrid')?'Pick an emoji or tap Back to keyboard.':'Tap the keys to type. Tap space between words.'
};
