// Unified aspect-preserving viewport scaling and Fullscreen API controller.
// Keeps the reference 1280x900 coordinate space consistent across PC, tablets,
// and smartphones while maintaining accurate pointer/touch hit coordinates.
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else {
  root.EcosystemViewport=api;
  const ctrl=api.mount(root,document);
  api.controller=ctrl;
  api.toggleFullscreen=()=>ctrl.toggleFullscreen();
  api.getState=()=>ctrl.getState();
 }
})(globalThis,function(){
 const REFERENCE=Object.freeze({width:1280,maxWidth:1600,height:900});
 const VIEW_MESSAGE_TYPE='ecosystem:view';
 const VIEWPORT_MESSAGE_TYPE='ecosystem:viewport';

 function layout(width,height,coarse=false,insets={}){
  const safeWidth=Math.max(1,Number(width)||REFERENCE.width);
  const safeHeight=Math.max(1,Number(height)||REFERENCE.height);
  const portrait=safeHeight>safeWidth&&(safeWidth<=700||(coarse&&Math.min(safeWidth,safeHeight)<=700));
  const mode=portrait?'portrait':'landscape';
  const left=Math.max(0,Number(insets.left)||0);
  const right=Math.max(0,Number(insets.right)||0);
  const top=Math.max(0,Number(insets.top)||0);
  const bottom=Math.max(0,Number(insets.bottom)||0);
  const availableWidth=Math.max(1,safeWidth-left-right);
  const availableHeight=Math.max(1,safeHeight-top-bottom);
  const logicalHeight=REFERENCE.height;
  // Fill standard landscape aspect ratios seamlessly up to native 16:9 (1600x900)
  // while keeping uniform 1:1 scaling and capping ultra-wide displays safely.
  const logicalWidth=Math.round(Math.min(REFERENCE.maxWidth,Math.max(REFERENCE.width,logicalHeight*(availableWidth/availableHeight))));
  const scale=Math.min(availableWidth/logicalWidth,availableHeight/logicalHeight);
  const scaledWidth=logicalWidth*scale;
  const scaledHeight=logicalHeight*scale;
  return {
   mode,
   logicalWidth,
   logicalHeight,
   scale,
   scaledWidth,
   scaledHeight,
   availableWidth,
   availableHeight,
   left:left+(availableWidth-scaledWidth)/2,
   top:top+(availableHeight-scaledHeight)/2,
   insets:{left,right,top,bottom}
  };
 }

 function getFullscreenElement(doc){
  if(!doc)return null;
  return doc.fullscreenElement||doc.webkitFullscreenElement||doc.mozFullScreenElement||doc.msFullscreenElement||null;
 }

 function isFullscreenSupported(doc){
  if(!doc||!doc.documentElement)return false;
  const el=doc.documentElement;
  const hasRequest=typeof el.requestFullscreen==='function'||typeof el.webkitRequestFullscreen==='function'||typeof el.mozRequestFullScreen==='function'||typeof el.msRequestFullscreen==='function';
  if(!hasRequest)return false;
  if(doc.fullscreenEnabled===false||doc.webkitFullscreenEnabled===false)return false;
  return true;
 }

 function isStandaloneDisplay(win){
  if(!win)return false;
  const standaloneQuery=win.matchMedia?.('(display-mode: standalone)')?.matches;
  const fullscreenQuery=win.matchMedia?.('(display-mode: fullscreen)')?.matches;
  const iosStandalone=Boolean(win.navigator&&win.navigator.standalone===true);
  return Boolean(standaloneQuery||fullscreenQuery||iosStandalone);
 }

 function isIosDevice(win){
  const nav=win&&win.navigator;
  if(!nav)return false;
  const ua=String(nav.userAgent||'');
  if(/iPhone|iPad|iPod/i.test(ua))return true;
  return /Macintosh/i.test(ua)&&Number(nav.maxTouchPoints||0)>1;
 }

 function requestDocumentFullscreen(doc){
  const el=doc&&doc.documentElement;
  if(!el)return Promise.reject(new Error('Fullscreen target unavailable'));
  try{
   if(typeof el.requestFullscreen==='function'){
    try{
     const result=el.requestFullscreen({navigationUI:'hide'});
     if(result&&typeof result.then==='function'){
      return result.catch(()=>{
       try{
        const retry=el.requestFullscreen();
        return retry&&typeof retry.then==='function'?retry:Promise.resolve();
       }catch(err){return Promise.reject(err);}
      });
     }
     return Promise.resolve();
    }catch(_){
     const retry=el.requestFullscreen();
     return retry&&typeof retry.then==='function'?retry:Promise.resolve();
    }
   }
   const fn=el.webkitRequestFullscreen||el.mozRequestFullScreen||el.msRequestFullscreen;
   if(typeof fn==='function'){
    const result=fn.call(el);
    return result&&typeof result.then==='function'?result:Promise.resolve();
   }
   return Promise.reject(new Error('Fullscreen API not supported'));
  }catch(err){
   return Promise.reject(err);
  }
 }

 function exitDocumentFullscreen(doc){
  if(!doc)return Promise.resolve();
  try{
   const fn=doc.exitFullscreen||doc.webkitExitFullscreen||doc.mozCancelFullScreen||doc.msExitFullscreen;
   if(typeof fn==='function'){
    const result=fn.call(doc);
    return result&&typeof result.then==='function'?result:Promise.resolve();
   }
   return Promise.resolve();
  }catch(err){
   return Promise.reject(err);
  }
 }

 function mount(win,doc){
  const viewport=doc.getElementById('gameViewport');
  const frame=doc.getElementById('gameScreen');
  const notice=doc.getElementById('orientationNotice');
  const fsBtn=doc.getElementById('fullscreenBtn');
  const fsLabel=doc.getElementById('fullscreenLabel');
  const fsEnterIcon=fsBtn?.querySelector?.('.fs-icon-enter');
  const fsExitIcon=fsBtn?.querySelector?.('.fs-icon-exit');
  const fsHint=doc.getElementById('fullscreenHint');
  const pointer=win.matchMedia('(pointer: coarse)');

  let scheduled=false;
  let currentView=doc.documentElement.dataset.gameView||'title';
  let lastLayout=null;
  let hintTimer=null;
  let settleTimers=[];

  function clearHint(){
   if(hintTimer){win.clearTimeout(hintTimer);hintTimer=null;}
   if(fsHint){fsHint.hidden=true;fsHint.textContent='';}
  }

  function showHint(text){
   if(!fsHint)return;
   if(hintTimer){win.clearTimeout(hintTimer);hintTimer=null;}
   fsHint.textContent=text;
   fsHint.hidden=false;
   hintTimer=win.setTimeout(()=>{clearHint();},6500);
  }

  function syncFullscreenButtonState(){
   const active=Boolean(getFullscreenElement(doc));
   const standalone=isStandaloneDisplay(win);
   const supported=isFullscreenSupported(doc);
   // When already launched as a Home Screen Web App on a browser without Fullscreen API,
   // hide the redundant toggle so the standalone screen stays clean.
   const hideToggle=standalone&&!supported&&!active;
   if(fsBtn){
    fsBtn.hidden=hideToggle;
    fsBtn.setAttribute('aria-pressed',String(active));
    fsBtn.setAttribute('aria-label',active?'全画面表示を解除 (EXIT FULLSCREEN)':'全画面表示に切り替え (FULLSCREEN)');
    fsBtn.title=active?'全画面表示を解除':'全画面表示に切り替え';
   }
   if(fsLabel)fsLabel.textContent=active?'EXIT FULLSCREEN':'FULLSCREEN';
   if(fsEnterIcon)fsEnterIcon.hidden=active;
   if(fsExitIcon)fsExitIcon.hidden=!active;
   doc.documentElement.dataset.fullscreen=active?'true':'false';
   return {active,hideToggle};
  }

  function sendViewportMeta(active,hideInGameFs){
   try{
    const childDoc=frame&&frame.contentDocument;
    if(childDoc&&childDoc.documentElement){
     childDoc.documentElement.dataset.fullscreen=active?'true':'false';
    }
   }catch(_){}
   try{
    if(frame&&frame.contentWindow){
     const targetOrigin=win.location&&win.location.origin&&win.location.origin!=='null'?win.location.origin:'*';
     frame.contentWindow.postMessage({type:VIEWPORT_MESSAGE_TYPE,fullscreen:active,hideInGameFs:Boolean(hideInGameFs)},targetOrigin);
    }
   }catch(_){}
  }

  function syncButtonPlacement(next,active,hideToggle){
   if(next.mode==='portrait'||currentView!=='title'||!fsBtn||fsBtn.hidden){
    if(fsBtn){fsBtn.style.top='';fsBtn.style.right='';}
    if(fsHint){
     if(currentView==='game'&&!fsHint.hidden&&next.mode!=='portrait'){
      const vpRect=viewport.getBoundingClientRect();
      const vpWidth=vpRect.width||next.availableWidth+next.insets.left+next.insets.right;
      const frameRight=next.left+next.scaledWidth;
      const rightEdge=Math.max(next.insets.right+14,Math.round(vpWidth-frameRight+16));
      fsHint.style.right=`${rightEdge}px`;
      fsHint.style.top=`${Math.round(Math.max(next.insets.top+54,next.top+56*next.scale))}px`;
     }else{
      fsHint.style.top='';
      fsHint.style.right='';
     }
    }
    sendViewportMeta(active,hideToggle);
    return;
   }
   fsBtn.style.top='';
   fsBtn.style.right='';
   const vpRect=viewport.getBoundingClientRect();
   const vpWidth=vpRect.width||next.availableWidth+next.insets.left+next.insets.right;
   const btnRect=fsBtn.getBoundingClientRect();
   const btnWidth=btnRect.width||156;
   const btnHeight=btnRect.height||44;
   const frameRight=next.left+next.scaledWidth;
   const safeRight=next.insets.right;
   const safeTop=next.insets.top;
   const rightGutter=Math.max(0,vpWidth-safeRight-frameRight);
   let targetRight=safeRight+24;

   // Align with the title card's right edge when there is vertical room above it;
   // on short mobile landscape screens, place snugly beside the frame in the right gutter.
   const titlePad=Math.max(28,Math.min(64,next.logicalWidth*0.056));
   const titleStageW=Math.min(next.logicalWidth-titlePad,(next.logicalHeight-titlePad)*1671/941,1160);
   const titleStageH=titleStageW*941/1671;
   const titleTopInVp=next.top+((next.logicalHeight-titleStageH)/2)*next.scale;
   const titleRightInVp=next.left+((next.logicalWidth+titleStageW)/2)*next.scale;
   const baseTop=safeTop+(vpRect.height<=430?8:12);
   if(titleTopInVp>=baseTop+btnHeight+12){
    const desiredRight=Math.round(vpWidth-titleRightInVp);
    targetRight=Math.max(safeRight+24,Math.min(vpWidth-next.insets.left-btnWidth-12,desiredRight));
   }else if(rightGutter>=btnWidth+20){
    const desiredLeft=Math.round(frameRight+12);
    targetRight=Math.max(safeRight+16,Math.round(vpWidth-(desiredLeft+btnWidth)));
   }else{
    targetRight=safeRight+16;
   }

   fsBtn.style.right=`${targetRight}px`;
   if(fsHint){
    fsHint.style.right=`${targetRight}px`;
    if(!fsHint.hidden){
     const updatedRect=fsBtn.getBoundingClientRect();
     fsHint.style.top=`${Math.round(updatedRect.bottom-vpRect.top+8)}px`;
    }
   }
   sendViewportMeta(active,hideToggle);
  }

  function update(){
   scheduled=false;
   const visual=win.visualViewport;
   const width=visual?.width||win.innerWidth||doc.documentElement.clientWidth;
   const height=visual?.height||win.innerHeight||doc.documentElement.clientHeight;
   const initial=layout(width,height,pointer.matches);
   doc.documentElement.dataset.viewportMode=initial.mode;
   doc.documentElement.dataset.gameView=currentView;
   Object.assign(viewport.style,{
    left:(visual?.offsetLeft||0)+'px',
    top:(visual?.offsetTop||0)+'px',
    width:width+'px',
    height:height+'px'
   });
   const style=win.getComputedStyle(viewport);
   const px=value=>parseFloat(value)||0;
   const next=layout(width,height,pointer.matches,{
    left:px(style.paddingLeft),
    right:px(style.paddingRight),
    top:px(style.paddingTop),
    bottom:px(style.paddingBottom)
   });
   lastLayout=next;
   Object.assign(frame.style,{
    width:next.logicalWidth+'px',
    height:next.logicalHeight+'px',
    left:next.left+'px',
    top:next.top+'px',
    transform:`scale(${next.scale})`
   });
   frame.dataset.scale=String(next.scale);
   frame.hidden=next.mode==='portrait';
   frame.inert=frame.hidden;
   notice.hidden=!frame.hidden;
   const {active,hideToggle}=syncFullscreenButtonState();
   syncButtonPlacement(next,active,hideToggle);
  }

  function schedule(){
   if(!scheduled){scheduled=true;win.requestAnimationFrame(update);}
  }

  function scheduleSettled(){
   schedule();
   settleTimers.forEach(id=>win.clearTimeout(id));
   settleTimers=[
    win.setTimeout(schedule,120),
    win.setTimeout(schedule,340)
   ];
  }

  async function toggleFullscreen(){
   clearHint();
   const active=Boolean(getFullscreenElement(doc));
   if(active){
    try{
     await exitDocumentFullscreen(doc);
    }catch(_){
     showHint('全画面表示の解除に失敗しました。Escキーまたはブラウザーの戻る操作で解除できます。');
    }finally{
     scheduleSettled();
    }
    return;
   }
   if(!isFullscreenSupported(doc)){
    if(isIosDevice(win)){
     showHint('iPhoneのSafariでは自動全画面に非対応です。共有ボタン（□↑）→「ホーム画面に追加」から起動すると全画面で遊べます。（このまま通常表示でもプレイできます）');
    }else{
     showHint('このブラウザーでは全画面表示を利用できませんでした。このまま通常表示でプレイできます。');
    }
    if(lastLayout)syncButtonPlacement(lastLayout,false,false);
    return;
   }
   try{
    await requestDocumentFullscreen(doc);
   }catch(_){
    if(isIosDevice(win)){
     showHint('全画面表示に切り替えられませんでした。共有ボタン（□↑）→「ホーム画面に追加」から起動すると全画面で遊べます。（このまま通常表示でもプレイできます）');
    }else{
     showHint('この環境では全画面表示に切り替えられませんでした。このまま通常表示でプレイできます。');
    }
   }finally{
    scheduleSettled();
   }
  }

  if(fsBtn)fsBtn.addEventListener('click',()=>{toggleFullscreen();});
  if(fsHint)fsHint.addEventListener('click',clearHint);
  doc.addEventListener('pointerdown',ev=>{
   if(fsHint&&!fsHint.hidden&&ev.target!==fsHint&&!fsBtn?.contains?.(ev.target))clearHint();
  });

  win.addEventListener('message',ev=>{
   if(ev.source!==frame.contentWindow)return;
   const data=ev.data;
   if(!data||data.type!==VIEW_MESSAGE_TYPE)return;
   if(data.view==='title'||data.view==='game'){
    currentView=data.view;
    doc.documentElement.dataset.gameView=currentView;
    schedule();
   }
  });

  frame.addEventListener('load',()=>{
   schedule();
  });

  update();
  // Load once. Rotation, address-bar changes and resizes never replace the game or its state.
  frame.src=frame.dataset.src;

  win.addEventListener('resize',scheduleSettled);
  win.addEventListener('orientationchange',scheduleSettled);
  win.visualViewport?.addEventListener('resize',schedule);
  win.visualViewport?.addEventListener('scroll',schedule);
  pointer.addEventListener?.('change',schedule);
  ['fullscreenchange','webkitfullscreenchange','mozfullscreenchange','MSFullscreenChange'].forEach(ev=>{
   doc.addEventListener(ev,()=>{clearHint();scheduleSettled();});
  });
  ['fullscreenerror','webkitfullscreenerror'].forEach(ev=>{
   doc.addEventListener(ev,()=>{
    showHint('全画面表示に切り替えられませんでした。このまま通常表示でプレイできます。');
    schedule();
   });
  });

  return {
   update,
   toggleFullscreen,
   getState:()=>{
    const active=Boolean(getFullscreenElement(doc));
    const hideInGameFs=isStandaloneDisplay(win)&&!isFullscreenSupported(doc)&&!active;
    return {view:currentView,fullscreen:active,hideInGameFs,layout:lastLayout};
   }
  };
 }

 return {REFERENCE,layout,getFullscreenElement,isFullscreenSupported,isStandaloneDisplay,isIosDevice,mount};
});
