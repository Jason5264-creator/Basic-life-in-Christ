/* 🖊 손글씨: 화면 위에 그리는 칸을 띄워 PNG로 저장 (사진 저장소에 넣어 백업에도 들어가요) */
function calDraw(d){ const en=HUB.en, o=document.createElement('div'); o.id='calDraw'; o.setAttribute('data-noi18n','');
  const cols=[['#1d2433',en?'Black ink':'검정 펜'],['#1f5fa8',en?'Blue ink':'파랑 펜'],['#c8372d',en?'Red ink':'빨강 펜'],['#2e7d32',en?'Green ink':'초록 펜']];
  o.innerHTML=`<div class="cdbox" role="dialog" aria-label="${en?'Handwriting':'손글씨'}"><div class="cdt">${cols.map(([c,n],i)=>`<button class="pc${i?'':' on'}" data-c="${c}" style="background:${c}" aria-label="${n}" title="${n}"></button>`).join('')}<button class="pw on" data-w="3">${en?'Fine':'가늘게'}</button><button class="pw" data-w="7">${en?'Bold':'굵게'}</button><button class="pe" data-e>${en?'Eraser':'지우개'}</button><button class="pclr" data-clr>${en?'Clear':'모두 지우기'}</button></div>
    <canvas></canvas><div class="cdb"><button data-cancel>${en?'Cancel':'취소'}</button><button class="save" data-save>${en?'Save':'저장'}</button></div></div>`;
  document.body.appendChild(o); const cv=o.querySelector('canvas'), r=devicePixelRatio||1, W=Math.min(innerWidth-24,640), H=Math.min(Math.round(innerHeight*0.55),520);
  cv.style.width=W+'px'; cv.style.height=H+'px'; cv.width=W*r; cv.height=H*r; const x=cv.getContext('2d'); x.scale(r,r); x.fillStyle='#fff'; x.fillRect(0,0,W,H); x.lineCap=x.lineJoin='round';
  let col='#1d2433', lw=3, er=false, dn=false, last=null, drew=false;
  const close=()=>{ document.removeEventListener('keydown',onKey); o.remove(); };
  const onKey=e=>{ if(e.key==='Escape'){ e.preventDefault(); close(); } };
  document.addEventListener('keydown',onKey);
  const pt=e=>{ const b=cv.getBoundingClientRect(); return [e.clientX-b.left,e.clientY-b.top]; };
  cv.addEventListener('pointerdown',e=>{ dn=true; last=pt(e); cv.setPointerCapture(e.pointerId); e.preventDefault(); });
  cv.addEventListener('pointermove',e=>{ if(!dn) return; const p=pt(e); x.strokeStyle=er?'#fff':col; x.lineWidth=er?22:lw*(e.pressure&&e.pointerType==='pen'?0.5+e.pressure:1); x.beginPath(); x.moveTo(...last); x.lineTo(...p); x.stroke(); last=p; drew=true; e.preventDefault(); });
  const up=()=>{ dn=false; }; cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',up);
  o.addEventListener('click',async e=>{ const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.c){ col=b.dataset.c; er=false; o.querySelectorAll('.pc,.pe').forEach(z=>z.classList.toggle('on',z===b)); }
    else if(b.dataset.w){ lw=+b.dataset.w; o.querySelectorAll('.pw').forEach(z=>z.classList.toggle('on',z===b)); }
    else if(b.hasAttribute('data-e')){ er=!er; b.classList.toggle('on',er); }
    else if(b.hasAttribute('data-clr')){ x.fillStyle='#fff'; x.fillRect(0,0,W,H); drew=false; }
    else if(b.hasAttribute('data-cancel')) close();
    else if(b.hasAttribute('data-save')){ if(!drew){ close(); return; } const blob=await new Promise(res=>cv.toBlob(res,'image/png'));
      const ph={id:uid(),rid:'cal:'+d,blob,mime:'image/png',created:Date.now()}; await put('photos',ph); const m=calMemo(d); m.h.push(ph.id); calPut(d,m); close(); calRender(); toast(en?'Handwriting saved':'손글씨를 저장했어요'); } }); }
