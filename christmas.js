(() => {
'use strict';
const toggle=document.getElementById('themeToggle');
const panel=document.getElementById('holidayPanel');
const largeSwitch=document.getElementById('christmasSwitch');
const snow=document.getElementById('snow');
const ctx=snow.getContext('2d');
const lights=document.getElementById('christmasLights');
const songButton=document.getElementById('openHolidaySong');
const videoBox=document.getElementById('holidayYoutube');
const body=document.getElementById('holidayMusicBody');
const audioInput=document.getElementById('holidayAudioInput');
const audio=document.getElementById('holidayAudio');
const hint=document.getElementById('holidayMusicHint');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const androidLite=/Android/i.test(navigator.userAgent);
const snowLevel=document.getElementById('snowLevel'),snowHint=document.getElementById('snowHint');
const volume=document.getElementById('holidayVolume'),volumeValue=document.getElementById('holidayVolumeValue'),volumeHint=document.getElementById('volumeHint');
let youtubePlayer=null,youtubeAPI=null,playerGeneration=0;
function readSetting(key,fallback){try{return localStorage.getItem(key)||fallback;}catch{return fallback;}}
function saveSetting(key,value){try{localStorage.setItem(key,value);}catch{}}
const initialSnow=readSetting('onyx-christmas-snow-v1','medium');snowLevel.value=['off','light','medium','heavy'].includes(initialSnow)?initialSnow:'medium';
const savedVolume=Number(readSetting('onyx-christmas-volume-v1','80'));volume.value=Number.isFinite(savedVolume)?Math.max(0,Math.min(100,savedVolume)):80;volumeValue.textContent=volume.value+'%';
audio.volume=Number(volume.value)/100;
const greeting=document.getElementById('holidayGreeting');greeting.hidden=readSetting('onyx-christmas-greeting-v1','show')==='dismissed';
document.getElementById('dismissGreeting').addEventListener('click',()=>{greeting.hidden=true;saveSetting('onyx-christmas-greeting-v1','dismissed');});
let selected=false,flakes=[],frame=0,previous=0,audioUrl=null;
try{selected=localStorage.getItem('onyx-christmas-v1')==='on';}catch{}
for(let i=0;i<32;i++){const bulb=document.createElement('span');bulb.className='christmas-bulb';lights.append(bulb);}
function dimensions(){const d=androidLite?1:Math.min(devicePixelRatio||1,2);snow.width=Math.round(innerWidth*d);snow.height=Math.round(innerHeight*d);if(ctx)ctx.setTransform(d,0,0,d,0,0);}
function seed(){const base=Math.min(95,Math.max(35,Math.floor(innerWidth/16)));const factor={off:0,light:.45,medium:1,heavy:1.8}[snowLevel.value]??1;const count=Math.round(base*factor*(androidLite?.55:1));flakes=Array.from({length:count},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:.8+Math.random()*2.2,s:11+Math.random()*30,phase:Math.random()*6.28,drift:4+Math.random()*15,alpha:.38+Math.random()*.55}));}
function stopSnow(){if(frame)cancelAnimationFrame(frame);frame=0;previous=0;ctx?.clearRect(0,0,innerWidth,innerHeight);}
function tick(time){frame=0;if(!selected||reduce.matches||document.hidden||!ctx){stopSnow();return;}if(androidLite&&previous&&time-previous<30){frame=requestAnimationFrame(tick);return;}const dt=previous?Math.min((time-previous)/1000,.06):0;previous=time;ctx.clearRect(0,0,innerWidth,innerHeight);for(const f of flakes){f.y+=f.s*dt;f.x+=Math.sin(time*.0007+f.phase)*f.drift*dt;if(f.y>innerHeight+5){f.y=-5;f.x=Math.random()*innerWidth;}if(f.x<-10)f.x=innerWidth+5;if(f.x>innerWidth+10)f.x=-5;ctx.fillStyle=`rgba(255,255,255,${f.alpha})`;ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,Math.PI*2);ctx.fill();}frame=requestAnimationFrame(tick);}
function startSnow(){if(!selected||reduce.matches||snowLevel.value==='off'||document.hidden||!ctx)return;if(!frame){previous=0;frame=requestAnimationFrame(tick);}}
function stopMusic(){playerGeneration++;if(youtubePlayer){try{youtubePlayer.destroy();}catch{}youtubePlayer=null;}audio.pause();audio.hidden=true;audio.removeAttribute('src');audio.load();if(audioUrl){URL.revokeObjectURL(audioUrl);audioUrl=null;}videoBox.replaceChildren();body.hidden=true;songButton.textContent='▶  Play A Holly Jolly Christmas';}
function apply(){document.body.classList.toggle('christmas',selected);panel.hidden=!selected;toggle.setAttribute('aria-pressed',String(selected));toggle.title=selected?'Switch back to the original theme':'Switch to Christmas theme';toggle.querySelector('.theme-label').textContent=selected?'Switch to original':'Switch to Christmas';largeSwitch.setAttribute('aria-pressed',String(selected));document.getElementById('christmasSwitchLabel').textContent=selected?'Switch to original':'Switch to Christmas';document.getElementById('themeCardTitle').textContent=selected?'Christmas mode is on':'A little holiday magic';document.getElementById('themeCardHint').textContent=selected?'Snow, lights and music are ready.':'Snow, lights, music & a whole new look.';if(selected){dimensions();seed();startSnow();updateCountdown();refreshJobs();}else{stopSnow();stopMusic();}try{localStorage.setItem('onyx-christmas-v1',selected?'on':'off');}catch{}}
function switchTheme(){selected=!selected;apply();if(selected)openMusic(true);}
toggle.addEventListener('click',switchTheme);largeSwitch.addEventListener('click',switchTheme);
window.addEventListener('resize',()=>{if(selected){dimensions();seed();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopSnow();else startSnow();});
reduce.addEventListener?.('change',()=>{updateSnowHint();if(reduce.matches)stopSnow();else startSnow();});
function openMusic(autoplay){
 stopMusic();body.hidden=false;
 const video=document.createElement('iframe');video.src='https://www.youtube-nocookie.com/embed/e_AMTbO50vU?autoplay='+(autoplay?'1':'0')+'&playsinline=1&loop=1&playlist=e_AMTbO50vU&enablejsapi=1&origin='+encodeURIComponent(location.origin);video.title='Burl Ives — A Holly Jolly Christmas, official music video';video.allow='autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';video.referrerPolicy='strict-origin-when-cross-origin';video.allowFullscreen=true;videoBox.append(video);attachYoutubeVolume(video);
 hint.replaceChildren(document.createTextNode(autoplay?'Trying to play automatically. If your browser blocks audio, tap play in the video. The official video streams from YouTube. ':'The official video streams from YouTube. Press play in the player; availability depends on YouTube and your region. '));const link=document.createElement('a');link.href='https://www.youtube.com/watch?v=e_AMTbO50vU';link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open on YouTube ↗';hint.append(link);songButton.textContent='■  Close song player';
}
songButton.addEventListener('click',()=>{if(videoBox.querySelector('iframe'))stopMusic();else openMusic(false);});
audioInput.addEventListener('change',()=>{const file=audioInput.files?.[0];audioInput.value='';if(!file)return;if(file.type&&!file.type.startsWith('audio/')){hint.textContent='Choose a supported audio file.';body.hidden=false;return;}stopMusic();audioUrl=URL.createObjectURL(file);audio.src=audioUrl;audio.hidden=false;body.hidden=false;hint.textContent=`${file.name} · Choose a recording you have permission to use, then press play. The file remains on this device.`;});
function updateSnowHint(){snowHint.textContent=reduce.matches?'Snow is paused because your device requests reduced motion.':snowLevel.value==='off'?'Snowfall is off.':androidLite?'Snow is optimized for Android. Choose Light or Off for extra speed.':'Snow floats over the page without blocking taps.';}
snowLevel.addEventListener('change',()=>{saveSetting('onyx-christmas-snow-v1',snowLevel.value);stopSnow();seed();updateSnowHint();startSnow();});updateSnowHint();
function updateCountdown(){const now=new Date(),year=now.getFullYear(),today=now.getMonth()===11&&now.getDate()===25;const title=document.getElementById('countdownTitle'),out=document.getElementById('christmasCountdown');if(today){title.textContent='It’s Christmas Day!';out.textContent='Wishing you a wonderful Christmas. 🎁';return;}let target=new Date(year,11,25,0,0,0);if(target<=now)target=new Date(year+1,11,25,0,0,0);const seconds=Math.floor((target-now)/1000),days=Math.floor(seconds/86400),hours=Math.floor(seconds%86400/3600),minutes=Math.floor(seconds%3600/60),secs=seconds%60;title.textContent=`Counting down to Christmas ${target.getFullYear()}`;out.textContent=`${days}d  ${String(hours).padStart(2,'0')}h  ${String(minutes).padStart(2,'0')}m  ${String(secs).padStart(2,'0')}s`;}
setInterval(()=>{if(selected&&!document.hidden)updateCountdown();},1000);
for(const id of ['sparkleLight','sparkleGift']){const button=document.getElementById(id);button.addEventListener('click',()=>{button.classList.remove('sparkle-active');void button.offsetWidth;button.classList.add('sparkle-active');lights.classList.add('extra-twinkle');setTimeout(()=>{button.classList.remove('sparkle-active');lights.classList.remove('extra-twinkle');},1200);});}
function applyVolume(){volumeValue.textContent=volume.value+'%';audio.volume=Number(volume.value)/100;if(youtubePlayer&&typeof youtubePlayer.setVolume==='function'){try{youtubePlayer.setVolume(Number(volume.value));}catch{}}}
volume.addEventListener('input',()=>{saveSetting('onyx-christmas-volume-v1',volume.value);applyVolume();});
function getYoutubeAPI(){
 if(window.YT?.Player)return Promise.resolve(window.YT);if(youtubeAPI)return youtubeAPI;
 youtubeAPI=new Promise((resolve,reject)=>{let settled=false;const timer=setTimeout(()=>{if(!settled){settled=true;reject(Error('YouTube controls unavailable'));}},12000);const previous=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{try{previous?.();}catch{}if(!settled){settled=true;clearTimeout(timer);resolve(window.YT);}};const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.onerror=()=>{if(!settled){settled=true;clearTimeout(timer);reject(Error('YouTube controls unavailable'));}};document.head.append(script);}).catch(err=>{youtubeAPI=null;throw err;});return youtubeAPI;
}
function attachYoutubeVolume(iframe){const generation=playerGeneration;volumeHint.textContent='Connecting YouTube volume controls…';getYoutubeAPI().then(YT=>{if(generation!==playerGeneration||!iframe.isConnected)return;new YT.Player(iframe,{events:{onReady(event){if(generation!==playerGeneration)return;youtubePlayer=event.target;applyVolume();volumeHint.textContent='On iPhone, use your device buttons if the slider can’t control volume.';},onError(){volumeHint.textContent='YouTube may be unavailable. Use the player controls or open YouTube.';}}});}).catch(()=>{if(generation===playerGeneration)volumeHint.textContent='Volume controls unavailable. Use the YouTube player or your device volume buttons.';});}
function refreshJobs(){
 document.querySelectorAll('#resultList .result-item').forEach(item=>{
  let job=item.querySelector('.holiday-job');if(!job){job=document.createElement('div');job.className='holiday-job';const running=document.createElement('div');running.className='holiday-sleigh';running.innerHTML='<span class="sleigh-track" aria-hidden="true">✦ <span>🛷🎅</span> ✦</span><small>Delivering your app through the snow…</small>';const gift=document.createElement('button');gift.type='button';gift.className='gift-unwrapper';gift.hidden=true;gift.innerHTML='<span class="gift-box" aria-hidden="true">🎁</span> <span>Tap to unwrap your celebration</span>';gift.addEventListener('click',()=>{gift.classList.add('unwrapped');gift.querySelector('span:last-child').textContent='✨ Signed and ready to download!';});const message=document.createElement('small');message.className='holiday-failed';message.textContent='The delivery paused — see the error below.';message.hidden=true;job.append(running,gift,message);item.append(job);}
  const state=item.classList.contains('result-error')?'failed':item.querySelector('a[download]')?'success':'running';if(job.dataset.state!==state){job.dataset.state=state;job.querySelector('.holiday-sleigh').hidden=state!=='running';job.querySelector('.gift-unwrapper').hidden=state!=='success';job.querySelector('.holiday-failed').hidden=state!=='failed';}
 });
}
const resultObserver=new MutationObserver(refreshJobs);resultObserver.observe(document.getElementById('resultList'),{childList:true,subtree:true,attributes:true,attributeFilter:['class','href','download']});
apply();
})();
