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
let selected=false,flakes=[],frame=0,previous=0,audioUrl=null;
try{selected=localStorage.getItem('onyx-christmas-v1')==='on';}catch{}
for(let i=0;i<32;i++){const bulb=document.createElement('span');bulb.className='christmas-bulb';lights.append(bulb);}
function dimensions(){const d=Math.min(devicePixelRatio||1,2);snow.width=Math.round(innerWidth*d);snow.height=Math.round(innerHeight*d);if(ctx)ctx.setTransform(d,0,0,d,0,0);}
function seed(){const count=Math.min(95,Math.max(35,Math.floor(innerWidth/16)));flakes=Array.from({length:count},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:.8+Math.random()*2.2,s:11+Math.random()*30,phase:Math.random()*6.28,drift:4+Math.random()*15,alpha:.38+Math.random()*.55}));}
function stopSnow(){if(frame)cancelAnimationFrame(frame);frame=0;previous=0;ctx?.clearRect(0,0,innerWidth,innerHeight);}
function tick(time){frame=0;if(!selected||reduce.matches||document.hidden||!ctx){stopSnow();return;}const dt=previous?Math.min((time-previous)/1000,.06):0;previous=time;ctx.clearRect(0,0,innerWidth,innerHeight);for(const f of flakes){f.y+=f.s*dt;f.x+=Math.sin(time*.0007+f.phase)*f.drift*dt;if(f.y>innerHeight+5){f.y=-5;f.x=Math.random()*innerWidth;}if(f.x<-10)f.x=innerWidth+5;if(f.x>innerWidth+10)f.x=-5;ctx.fillStyle=`rgba(255,255,255,${f.alpha})`;ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,Math.PI*2);ctx.fill();}frame=requestAnimationFrame(tick);}
function startSnow(){if(!selected||reduce.matches||document.hidden||!ctx)return;if(!frame){previous=0;frame=requestAnimationFrame(tick);}}
function stopMusic(){audio.pause();audio.hidden=true;audio.removeAttribute('src');audio.load();if(audioUrl){URL.revokeObjectURL(audioUrl);audioUrl=null;}videoBox.replaceChildren();body.hidden=true;songButton.textContent='▶  Play A Holly Jolly Christmas';}
function apply(){document.body.classList.toggle('christmas',selected);panel.hidden=!selected;toggle.setAttribute('aria-pressed',String(selected));toggle.title=selected?'Switch back to the original theme':'Switch to Christmas theme';toggle.querySelector('.theme-label').textContent=selected?'Switch to original':'Switch to Christmas';largeSwitch.setAttribute('aria-pressed',String(selected));document.getElementById('christmasSwitchLabel').textContent=selected?'Switch to original':'Switch to Christmas';document.getElementById('themeCardTitle').textContent=selected?'Christmas mode is on':'A little holiday magic';document.getElementById('themeCardHint').textContent=selected?'Snow, lights and music are ready.':'Snow, lights, music & a whole new look.';if(selected){dimensions();seed();startSnow();}else{stopSnow();stopMusic();}try{localStorage.setItem('onyx-christmas-v1',selected?'on':'off');}catch{}}
function switchTheme(){selected=!selected;apply();if(selected)openMusic(true);}
toggle.addEventListener('click',switchTheme);largeSwitch.addEventListener('click',switchTheme);
window.addEventListener('resize',()=>{if(selected){dimensions();seed();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopSnow();else startSnow();});
reduce.addEventListener?.('change',()=>{if(reduce.matches)stopSnow();else startSnow();});
function openMusic(autoplay){
 stopMusic();body.hidden=false;
 const video=document.createElement('iframe');video.src='https://www.youtube-nocookie.com/embed/e_AMTbO50vU?autoplay='+(autoplay?'1':'0')+'&playsinline=1&loop=1&playlist=e_AMTbO50vU';video.title='Burl Ives — A Holly Jolly Christmas, official music video';video.allow='autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';video.referrerPolicy='strict-origin-when-cross-origin';video.allowFullscreen=true;videoBox.append(video);
 hint.replaceChildren(document.createTextNode(autoplay?'Trying to play automatically. If your browser blocks audio, tap play in the video. The official video streams from YouTube. ':'The official video streams from YouTube. Press play in the player; availability depends on YouTube and your region. '));const link=document.createElement('a');link.href='https://www.youtube.com/watch?v=e_AMTbO50vU';link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open on YouTube ↗';hint.append(link);songButton.textContent='■  Close song player';
}
songButton.addEventListener('click',()=>{if(videoBox.querySelector('iframe'))stopMusic();else openMusic(false);});
audioInput.addEventListener('change',()=>{const file=audioInput.files?.[0];audioInput.value='';if(!file)return;if(file.type&&!file.type.startsWith('audio/')){hint.textContent='Choose a supported audio file.';body.hidden=false;return;}stopMusic();audioUrl=URL.createObjectURL(file);audio.src=audioUrl;audio.hidden=false;body.hidden=false;hint.textContent=`${file.name} · Choose a recording you have permission to use, then press play. The file remains on this device.`;});
apply();
})();
