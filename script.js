'use strict';
(() => {
  const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const $ = id => document.getElementById(id);
  const ui = {score:$('score'),health:$('health'),level:$('level'),overlay:$('overlay'),title:$('overlayTitle'),text:$('overlayText'),action:$('overlayButton'),start:$('start'),pause:$('pause'),restart:$('restart'),mute:$('mute')};
  const keys = {left:false,right:false,fire:false};
  let state='ready', player, bullets=[], enemies=[], particles=[], stars=[], score=0, elapsed=0, spawnTimer=0, fireTimer=0, lastTime=0, muted=false, audio=null;
  const rand=(a,b)=>a+Math.random()*(b-a), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function initStars(){stars=Array.from({length:95},()=>({x:rand(0,W),y:rand(0,H),r:rand(.5,2),speed:rand(15,65)}));}
  function reset(){player={x:W/2,y:H-60,w:34,h:38,hp:3,inv:0,flash:0};bullets=[];enemies=[];particles=[];score=0;elapsed=0;spawnTimer=.65;fireTimer=0;initStars();updateHud();}
  function level(){return Math.min(10,1+Math.floor(elapsed/20));}
  function updateHud(){ui.score.textContent=score;ui.level.textContent=level();ui.health.textContent='♥ '.repeat(player.hp)+'♡ '.repeat(3-player.hp);ui.health.setAttribute('aria-label',`${player.hp} of 3 health`);}
  function showOverlay(title,text,label){ui.title.textContent=title;ui.text.textContent=text;ui.action.textContent=label;ui.overlay.classList.remove('hidden');}
  function syncButtons(){ui.start.disabled=state==='playing'||state==='paused';ui.pause.disabled=state==='ready'||state==='over';ui.pause.textContent=state==='paused'?'Resume':'Pause';}
  function start(){if(state==='playing'||state==='paused')return;reset();state='playing';ui.overlay.classList.add('hidden');syncButtons();unlockAudio();}
  function pause(){if(state==='playing'){state='paused';showOverlay('PAUSED','Take a breather, pilot.','RESUME');}else if(state==='paused'){state='playing';ui.overlay.classList.add('hidden');unlockAudio();}syncButtons();}
  function restart(){reset();state='playing';ui.overlay.classList.add('hidden');syncButtons();unlockAudio();}
  function gameOver(){state='over';showOverlay('GAME OVER',`Final score: ${score} • Level reached: ${level()}`,'PLAY AGAIN');syncButtons();sound('over');}
  function unlockAudio(){if(muted)return;try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;if(!audio)audio=new C();if(audio.state==='suspended')audio.resume().catch(()=>{});}catch(_){}}
  function sound(type){if(muted||!audio||audio.state!=='running')return;try{const now=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();osc.connect(gain);gain.connect(audio.destination);osc.type=type==='shoot'?'square':'sawtooth';const freq=type==='shoot'?760:type==='hit'?180:type==='over'?130:290;const duration=type==='shoot'?.085:type==='hit'?.18:type==='over'?.5:.24;osc.frequency.setValueAtTime(freq,now);osc.frequency.exponentialRampToValueAtTime(Math.max(35,freq*(type==='shoot'?.5:.17)),now+duration);gain.gain.setValueAtTime(type==='shoot'?.045:.09,now);gain.gain.exponentialRampToValueAtTime(.001,now+duration);osc.start(now);osc.stop(now+duration+.01);}catch(_){}}
  function burst(x,y,color,count=16){for(let i=0;i<count;i++){const a=rand(0,Math.PI*2),speed=rand(35,170);particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:rand(.25,.65),max:.65,r:rand(1.5,4),color});}}
  function shoot(){bullets.push({x:player.x,y:player.y-player.h/2-8,r:4,vy:-560});sound('shoot');}
  function spawn(){const size=rand(26,42);enemies.push({x:rand(size/2+6,W-size/2-6),y:-size,w:size,h:size,vy:rand(95,145)+Math.min(165,elapsed*2.5),phase:rand(0,6.28),t:0,flash:0});}
  function overlap(a,b){return Math.abs(a.x-b.x)*2<a.w+b.w&&Math.abs(a.y-b.y)*2<a.h+b.h;}
  function bulletHit(b,e){const dx=Math.abs(b.x-e.x),dy=Math.abs(b.y-e.y);if(dx>e.w/2+b.r||dy>e.h/2+b.r)return false;if(dx<=e.w/2||dy<=e.h/2)return true;return (dx-e.w/2)**2+(dy-e.h/2)**2<=b.r*b.r;}
  function damage(){if(player.inv>0)return;player.hp--;player.inv=1.35;player.flash=.22;burst(player.x,player.y,'#75eaff',18);sound('hit');updateHud();if(player.hp<=0)gameOver();}
  function update(dt){
    for(const s of stars){s.y+=s.speed*dt*(1+Math.min(2,elapsed/90));if(s.y>H){s.y=0;s.x=rand(0,W);}}
    for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;if(p.life<=0)particles.splice(i,1);}
    if(state!=='playing')return;
    elapsed+=dt;player.inv=Math.max(0,player.inv-dt);player.flash=Math.max(0,player.flash-dt);
    const direction=Number(keys.right)-Number(keys.left);player.x=clamp(player.x+direction*300*dt,player.w/2+4,W-player.w/2-4);
    fireTimer-=dt;if(keys.fire&&fireTimer<=0){shoot();fireTimer=.19;}
    spawnTimer-=dt;if(spawnTimer<=0){spawn();spawnTimer=rand(.85,1.25)*Math.max(.3,1-elapsed/135);}
    for(const b of bullets)b.y+=b.vy*dt;
    for(const e of enemies){e.t+=dt;e.y+=e.vy*dt;e.x=clamp(e.x+Math.sin(e.t*2+e.phase)*22*dt,e.w/2,W-e.w/2);e.flash=Math.max(0,e.flash-dt);}
    for(let i=bullets.length-1;i>=0;i--){const b=bullets[i];if(b.y< -12){bullets.splice(i,1);continue;}let hit=false;for(let j=enemies.length-1;j>=0;j--){const e=enemies[j];if(bulletHit(b,e)){burst(e.x,e.y,'#ffae59');enemies.splice(j,1);score+=100;updateHud();sound('explode');hit=true;break;}}if(hit)bullets.splice(i,1);}
    for(let j=enemies.length-1;j>=0;j--){const e=enemies[j];if(overlap(player,e)){burst(e.x,e.y,'#ff765d');enemies.splice(j,1);damage();if(state==='over')break;}else if(e.y-e.h/2>H){enemies.splice(j,1);}}
    updateHud();
  }
  function drawShip(x,y,enemy=false,flash=false){ctx.save();ctx.translate(x,y);ctx.fillStyle=flash?'#fff':enemy?'#ff5979':'#5ee7ff';ctx.shadowBlur=16;ctx.shadowColor=enemy?'#ff4566':'#40dfff';ctx.beginPath();if(enemy){ctx.moveTo(0,19);ctx.lineTo(-20,-14);ctx.lineTo(-8,-9);ctx.lineTo(0,-17);ctx.lineTo(8,-9);ctx.lineTo(20,-14);}else{ctx.moveTo(0,-22);ctx.lineTo(18,17);ctx.lineTo(6,11);ctx.lineTo(0,17);ctx.lineTo(-6,11);ctx.lineTo(-18,17);}ctx.closePath();ctx.fill();ctx.shadowBlur=0;ctx.fillStyle=enemy?'#59172b':'#14376d';ctx.fillRect(-4,enemy?-7:-3,8,11);ctx.restore();}
  function draw(){ctx.clearRect(0,0,W,H);ctx.fillStyle='#050b1c';ctx.fillRect(0,0,W,H);for(const s of stars){ctx.fillStyle=`rgba(180,225,255,${.35+s.r/3})`;ctx.fillRect(s.x,s.y,s.r,s.r*1.7);}for(const b of bullets){ctx.fillStyle='#f9f277';ctx.shadowColor='#ffed55';ctx.shadowBlur=13;ctx.fillRect(b.x-3,b.y-11,6,18);}ctx.shadowBlur=0;for(const e of enemies)drawShip(e.x,e.y,true,e.flash>0);if(player&&!(player.inv>0&&Math.floor(player.inv*12)%2===0))drawShip(player.x,player.y,false,player.flash>0);for(const p of particles){ctx.globalAlpha=clamp(p.life/p.max,0,1);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;}
  function frame(t){const dt=Math.min(.033,(t-lastTime)/1000||0);lastTime=t;update(dt);draw();requestAnimationFrame(frame);}
  document.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['arrowleft','arrowright',' ','a','d','p'].includes(k))e.preventDefault();if(k==='arrowleft'||k==='a')keys.left=true;if(k==='arrowright'||k==='d')keys.right=true;if(k===' ')keys.fire=true;if(k==='p'&&!e.repeat)pause();if((k==='enter'||k===' ')&&state==='ready'&&e.target.tagName!=='BUTTON')start();});
  document.addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(k==='arrowleft'||k==='a')keys.left=false;if(k==='arrowright'||k==='d')keys.right=false;if(k===' ')keys.fire=false;});
  window.addEventListener('blur',()=>{keys.left=keys.right=keys.fire=false;if(state==='playing')pause();});
  function hold(id,key){const el=$(id);el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);keys[key]=true;unlockAudio();});for(const name of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(name,()=>keys[key]=false);}
  hold('left','left');hold('right','right');hold('fire','fire');
  ui.start.addEventListener('click',start);ui.pause.addEventListener('click',pause);ui.restart.addEventListener('click',restart);ui.action.addEventListener('click',()=>state==='paused'?pause():state==='over'?restart():start());ui.mute.addEventListener('click',()=>{muted=!muted;ui.mute.textContent=muted?'🔇 Muted':'🔊 Sound On';ui.mute.setAttribute('aria-pressed',String(muted));if(!muted)unlockAudio();});
  reset();syncButtons();requestAnimationFrame(frame);
})();
