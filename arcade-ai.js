/* Parent-initiated configuration, never automatic game actions. */
(function(){
  const safeId=/^(?:players?(?:Sel|Select|Count)?|numPlayers|playerCount|difficulty(?:Sel|Select)?|boardSize(?:Sel|Select)?|sizeSel|matchSel|rounds(?:Sel|Select)?|gameMode(?:Sel|Select)?|modeSel|timeLimit(?:Sel|Select)?|speed(?:Sel|Select)?)$/i;
  function attach(frame,folder){
    const doc=frame.contentDocument;
    if(!doc || folder==="memory" || doc.getElementById("arcade-parent-ai-setup"))return;
    const menus=Array.from(doc.querySelectorAll('#menuOverlay,#pauseOverlay,#startOverlay,#setupOverlay,#gameMenu,#pauseMenu,#settingsOverlay,[role="dialog"]'));
    const menu=menus.find(e=>/menu|pause/i.test(e.id))||menus[0];
    const host=menu?.querySelector(".panel,.menu-panel,.modal-content,.menu-buttons")||menu;
    if(!host)return;
    const button=doc.createElement("button");
    button.id="arcade-parent-ai-setup";button.type="button";button.textContent="AI SETUP";
    button.style.cssText="display:block;margin:8px auto;padding:10px 15px;border:1px solid currentColor;border-radius:8px;font:600 14px system-ui;cursor:pointer";
    host.append(button);
    button.addEventListener("click",()=>{
      const setup=doc.querySelector('#startOverlay,#setupOverlay,#settingsOverlay,#setupScreen,#gameSetup');
      const fields=setup?Array.from(setup.querySelectorAll("select[id]")).filter(e=>safeId.test(e.id)&&!e.disabled&&e.options.length>0&&e.options.length<=40):[];
      if(!fields.length){alert("This game does not yet have a supported AI setup adapter. Use its normal settings.");return;}
      const choices=fields.map(e=>({id:e.id,label:e.labels?.[0]?.textContent?.trim()||e.id,options:Array.from(e.options).filter(o=>!o.disabled).map(o=>({value:o.value,label:o.textContent.trim()})),current:e.value}));
      function validate(result){
        if(!result||!result.settings||typeof result.summary!=="string")return null;
        const settings=Object.entries(result.settings);
        if(!settings.length||!settings.every(([id,v])=>choices.some(c=>c.id===id&&c.options.some(o=>o.value===String(v)))))return null;
        return {summary:result.summary,settings:Object.fromEntries(settings.map(([k,v])=>[k,String(v)]))};
      }
      window.PersonalAI.open({task:"arcade-settings",parentOnly:true,title:"Game setup",note:"Adults only. Only your typed request and supported menu options are sent. This fills settings; it does not start a game or change an online room.",context:JSON.stringify({game:folder,choices}),validate,
        apply(v){if(frame.contentDocument!==doc||!validate(v))throw Error("The game changed; open setup again.");for(const [id,value] of Object.entries(v.settings)){const field=fields.find(e=>e.id===id);if(!field||!field.isConnected||field.disabled||!Array.from(field.options).some(o=>!o.disabled&&o.value===value))throw Error("The settings have changed.");}for(const [id,value] of Object.entries(v.settings)){const field=fields.find(e=>e.id===id);field.value=value;field.dispatchEvent(new frame.contentWindow.Event("change",{bubbles:true}));}},
        format:v=>v.summary+"\n"+Object.entries(v.settings).map(([k,val])=>k+": "+val).join("\n")});
    });
  }
  window.ArcadeAI=Object.freeze({attach});
})();
