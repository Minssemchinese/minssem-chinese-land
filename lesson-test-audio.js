/* Audio controller wraps the site's existing speakChinese (rate 0.82). */
(function(root){'use strict';
function create({speak,stop,setTimer=setTimeout,clearTimer=clearTimeout,gap=450,maxPlays=2,onChange=()=>{},onSpeaker=()=>{}}){
 const counts=new Map();let token=0,timer=null,watchdog=null,busy=false;
 function cancel(){token++;clearTimer(timer);clearTimer(watchdog);timer=null;watchdog=null;busy=false;stop();onSpeaker(null);onChange();}
 function play(id,lines,note,onError=()=>{}){
  if(busy||!lines.length||(counts.get(id)||0)>=maxPlays)return false;
  cancel();counts.set(id,(counts.get(id)||0)+1);busy=true;const run=token;onChange();
  function next(i){if(run!==token)return;if(i===lines.length){busy=false;onSpeaker(null);onChange();return;}
   const speaker=lines[i].speaker||'';onSpeaker(speaker||null);
   let settled=false;const finish=ok=>{if(run!==token||settled)return;settled=true;clearTimer(watchdog);if(!ok){busy=false;stop();onSpeaker(null);onChange();onError();return;}timer=setTimer(()=>next(i+1),i+1<lines.length?gap:0);};
   watchdog=setTimer(()=>finish(false),45000);
   const label = speaker==='woman'?'女':speaker==='man'?'男':speaker;
   speak((label?label+'。':'')+lines[i].text,note,finish,{recording:lines[i].recording,assessment:true});
  }
  next(0);return true;
 }
 return Object.freeze({play,cancel,count:id=>counts.get(id)||0,isBusy:()=>busy});
}
root.MinssemTestAudio=Object.freeze({create});
})(window);
