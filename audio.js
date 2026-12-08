(() => {
  'use strict';
  const synth = window.speechSynthesis;
  let pending = null, active = null, timer = null, selected = null;
  let filePlayer = null, request = 0;
  const siteRoot = new URL('.', document.currentScript.src);
  const recordings = fetch(new URL('audio/google/vocabulary-index.json', siteRoot), {
    cache: 'no-cache',
    signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(5000) : undefined,
  })
    .then(response => response.ok ? response.json() : {})
    .catch(() => ({}));
  const msg = (ko,en) => localStorage.getItem('minssem-language') === 'en' ? en : ko;
  const completed = () => msg('발음을 들었어요','Playback finished');
  const ready = () => msg('발음 듣기','Listen');
  function voices() {
    const list = synth ? synth.getVoices() : [];
    return list.filter(v => /^zh[-_]cn$/i.test(v.lang));
  }
  function preferred() { return voices().find(v => /google/i.test(v.name)); }
  function setNote(note,text,state='ready') {
    if (!note) return;
    if (note.hasAttribute?.('data-study-audio')) note.dataset.studyAudio = state;
    note.textContent = text;
  }
  function finishNote(note) {
    setNote(note, note?.hasAttribute?.('data-study-audio') ? completed() : ready(), 'ended');
  }
  function stop() {
    request++;
    if (filePlayer) {
      const { media, note, timeout, release } = filePlayer;
      filePlayer = null;
      clearTimeout(timeout);
      media.pause();
      media.removeAttribute('src');
      release?.();
      setNote(note, ready());
    }
    clearTimeout(timer); timer=null;
    if(pending) setNote(pending.note,ready());
    if(active) setNote(active.note,ready());
    pending=null; active=null;
    if(synth) synth.cancel();
  }
  function play(voice) {
    if(!pending || !voice) return;
    clearTimeout(timer); timer=null;
    const job=pending; pending=null; selected=voice;
    const u=new SpeechSynthesisUtterance(job.text);
    u.voice=voice; u.lang=voice.lang; u.rate=0.82; u.pitch=1;
    active={...job,u};
    u.onstart=()=>{if(active?.u===u) setNote(job.note,msg('발음 재생 중...','Playing...'),'playing');};
    u.onend=()=>{if(active?.u===u){active=null;finishNote(job.note);job.onDone?.(true);}};
    u.onerror = event => {
      if (active?.u !== u) return;
      active = null;
      const canceled = ['canceled', 'interrupted'].includes(event.error);
      const text = msg('발음을 재생할 수 없어요. 다시 시도해 주세요.', 'Unable to play pronunciation. Try again.');
      setNote(job.note, canceled ? ready() : text, canceled ? 'ready' : 'error');
      job.onDone?.(false);
    };
    synth.speak(u);
  }
  function refresh(){const v=preferred();if(pending && v) play(v);}
  window.stopSpeech=stop;
  function speakWithBrowser(text,note,onDone) {
    if(!synth || !window.SpeechSynthesisUtterance){setNote(note,msg('음성을 지원하지 않는 브라우저예요.','Speech is not supported.'),'error');onDone?.(false);return;}
    pending={text,note,onDone};
    const v=selected || preferred();
    if(v){play(v);return;}
    setNote(note,msg('음성 준비 중...','Loading voice...'),'loading');
    timer=setTimeout(()=>{
      if(!pending)return;
      const fallback=preferred() || voices()[0];
      if(fallback){play(fallback);return;}
      const message=msg('중국어 음성이 준비되지 않았어요. 다시 눌러 주세요.','Chinese voice is not ready. Please try again.');
      if(pending.note)setNote(pending.note,message,'error');else window.alert(message);
      const failed=pending;pending=null;failed.onDone?.(false);
    },3500);
  }
  function playRecording(source, note, done, release) {
    const media = new Audio();
    const finish = ok => {
      if (filePlayer?.media !== media) return;
      clearTimeout(filePlayer.timeout);
      filePlayer = null;
      media.pause();
      media.removeAttribute('src');
      release?.();
      if (ok) finishNote(note);
      else if (!note?.hasAttribute?.('data-study-audio')) setNote(note, ready());
      done(ok);
    };
    media.onplaying = () => {
      if (filePlayer?.media === media) {
        clearTimeout(filePlayer.timeout);
        filePlayer.timeout = setTimeout(() => finish(false), 30000);
        setNote(note, msg('발음 재생 중...', 'Playing...'), 'playing');
      }
    };
    media.onended = () => finish(true);
    media.onerror = () => finish(false);
    filePlayer = { media, note, release, timeout: setTimeout(() => finish(false), 5000) };
    media.src = source;
    media.play().catch(() => finish(false));
  }
  window.speakChinese = (text, note, onDone, { pinyin, recording, assessment = false } = {}) => {
    stop();
    const run = request;
    const fallback = () => speakWithBrowser(text, note, onDone);
    const playFile = (source, release) => playRecording(source, note, ok => ok ? onDone?.(true) : fallback(), release);
    if (typeof recording === 'string' && /^data:audio\/mpeg;base64,[A-Za-z0-9+/]+=*$/.test(recording)) {
      playFile(recording);
      return;
    }
    if (assessment) {
      fallback();
      return;
    }
    setNote(note,msg('음성 준비 중...','Loading voice...'),'loading');
    recordings.then(async index => {
      if (run !== request) return;
      const key = String(text).trim().normalize('NFC');
      const pronunciation = String(pinyin || '').trim().normalize('NFC');
      const file = index?.[`${key}\n${pronunciation}`] || index?.[key];
      if (typeof file === 'string' && /^[a-f0-9]{24}\.mp3$/.test(file)) {
        playFile(new URL(`audio/google/${file}`, siteRoot).href);
        return;
      }
      if (Array.isArray(file) && file.length === 3) {
        const [bundle, offset, length] = file;
        if (/^batch-[a-f0-9]{16}\.bin$/.test(bundle) && Number.isSafeInteger(offset) && offset >= 0 &&
            Number.isSafeInteger(length) && length > 0 && offset + length <= 8_000_000) {
          const end = offset + length - 1;
          const response = await fetch(new URL(`audio/google/${bundle}`, siteRoot), {
            headers: {Range:`bytes=${offset}-${end}`},
            signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(8000) : undefined,
          });
          if (run !== request) return;
          if (!response.ok) throw new Error('Audio bundle unavailable');
          const bytes = await response.arrayBuffer();
          if (run !== request) return;
          if (response.status === 206 && !response.headers.get('Content-Range')?.startsWith(`bytes ${offset}-${end}/`)) {
            throw new Error('Unexpected audio range');
          }
          const audio = response.status === 206 ? bytes : bytes.slice(offset, end+1);
          if (audio.byteLength !== length) throw new Error('Incomplete audio');
          const source = URL.createObjectURL(new Blob([audio],{type:'audio/mpeg'}));
          playFile(source,()=>URL.revokeObjectURL(source));
          return;
        }
      }
      fallback();
    }).catch(()=>{
      if (run===request) fallback();
    });
  };
  if(synth){synth.addEventListener('voiceschanged',refresh);synth.getVoices();}
  window.addEventListener('pagehide',stop);
})();
