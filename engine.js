/* ⚠⚠⚠ FILE TỰ SINH — ĐỪNG SỬA Ở ĐÂY ⚠⚠⚠
   Nguồn: src/renderer/js/*.js — sửa ở đó rồi chạy: node tools/build-web-player.js
   Engine tương tác cho trang bài tập (§41). Trích thẳng mã nguồn app, không chép tay. */
'use strict';

/* ── rmcqPick — trích từ baigiang-soan.js ── */
function rmcqPick(el){
  const item=el.closest('.question-item'), opt=el.closest('.option-item');
  // câu đã chấm HOẶC đã hé lộ đáp án theo bước (§32.27.1) → khoá, không chọn đè lên đáp án nữa
  // (radio đã bị trình duyệt tích khi bấm ⇒ vẽ lại trạng thái đúng của câu, không để lệch)
  if(!item || item.dataset.graded) return;
  if(item.dataset.shown){ rmcqRevealItem(item, true); return; }
  item.dataset.picked=opt.dataset.oi;
  item.querySelectorAll('.option-item').forEach(o=>o.classList.remove('selected'));
  opt.classList.add('selected');
}

/* ── rmcqItems — trích từ baigiang-soan.js ── */
function rmcqItems(root){ return [...root.querySelectorAll('.question-item')]; }

/* ── rmcqRevealItem — trích từ baigiang-soan.js ── */
function rmcqRevealItem(item, on){
  const ans=+item.dataset.answer, picked=item.dataset.picked;
  if(!on && !item.dataset.shown) return;  // chưa hé lộ thì không có gì để thu lại
  if(on) delete item.dataset.graded;      // hé lộ GHI ĐÈ kết quả chấm của HV làm trên bảng (§32.27.3)
  item.querySelectorAll('.option-item').forEach(o=>{
    const oi=+o.dataset.oi, inp=o.querySelector('input');
    if(on){
      o.classList.remove('correct','incorrect');       // xoá màu chấm cũ rồi mới tô theo đáp án
      if(oi===ans){ o.classList.add('correct'); if(inp) inp.checked=true; }
      else if(picked!==undefined && +picked===oi) o.classList.add('incorrect');
    }else{
      o.classList.remove('correct','incorrect');
      // trả radio về đúng lựa chọn của người làm bài (không ai chọn → bỏ tích hết)
      if(inp) inp.checked = (picked!==undefined && +picked===oi);
    }
  });
  const exp=item.querySelector('.explanation-section');
  if(exp) exp.classList.toggle('show', !!on);
  if(on) item.dataset.shown='1'; else delete item.dataset.shown;
}

/* ── spkPick — trích từ baigiang-soan.js ── */
function spkPick(el){
  // câu đã chấm HOẶC đã hé lộ đáp án theo bước (§32.27) → khoá, không chọn đè lên đáp án nữa
  const item=el.closest('.question-item'); if(!item||item.dataset.graded||item.dataset.shown) return;
  item.dataset.picked=el.dataset.oi;
  item.querySelectorAll('.option-item').forEach(o=>o.classList.remove('selected'));
  el.classList.add('selected');
  const blank=item.querySelector('.spk-blank'), sp=el.querySelector('span');
  if(blank){ blank.textContent=sp?sp.textContent:''; blank.classList.add('filled'); }
}

/* ── wsPick — trích từ baigiang-soan.js ── */
function wsPick(el){
  if(el.classList.contains('graded')) return;
  el.classList.toggle('sel');
}

/* ── wwXPick — trích từ baigiang-soan.js ── */
function wwXPick(el){
  const web=el.closest('.ww-web');
  if(el.classList.contains('graded') || (web && web.dataset.shown)) return;
  el.classList.toggle('ww-xon');
}

/* ── sxPick — trích từ baigiang-spot-wrong.js ── */
function sxPick(el){
  if(el.classList.contains('graded') || el.dataset.shown) return;
  el.classList.toggle('sel');
}

/* ── wcPick — trích từ baigiang-word-choice.js ── */
function wcPick(el){
  const slot=el.closest('.wc-slot'); if(!slot || slot.classList.contains('wc-graded')) return;
  slot.querySelectorAll('.wc-opt').forEach(o=>o.classList.remove('wc-sel'));
  el.classList.add('wc-sel');
  slot.dataset.picked=el.dataset.oi;
}

/* ── nlPick — trích từ baigiang-noi-duong.js ── */
function nlPick(el){
  nlSelFlow(el, (L,R)=>{
    const j=R.dataset.j;
    if(L.dataset.pick===j) delete L.dataset.pick; else L.dataset.pick=j;
    nlRedraw(L.closest('.nl-wrap'));
  });
}

/* ── nlSelFlow — trích từ baigiang-noi-duong.js ── */
function nlSelFlow(el, onLink){
  const wrap=el.closest('.nl-wrap'); if(!wrap) return;
  const isL=el.classList.contains('nl-l');
  if(isL && (el.dataset.shown || el.dataset.graded)) return;
  const sel=wrap.querySelector('.nl-sel');
  if(sel===el){ el.classList.remove('nl-sel'); return; }
  if(sel && sel.classList.contains('nl-l')!==isL){
    sel.classList.remove('nl-sel');
    const L=isL?el:sel, R=isL?sel:el;
    onLink.call(null, L, R);   // .call: bộ dò phụ thuộc của build-web-player coi `onLink(` là hàm ngoài
    return;
  }
  if(sel) sel.classList.remove('nl-sel');
  el.classList.add('nl-sel');
}

/* ── nlUnlink — trích từ baigiang-noi-duong.js ── */
function nlUnlink(ln){
  const wrap=ln.closest('.nl-wrap'); if(!wrap) return;
  const i=ln.getAttribute('data-i');
  if(wrap.classList.contains('nl-edit')){ if(typeof window.nlSetAns==='function') window.nlSetAns(+i,-1); return; }
  const L=wrap.querySelector('.nl-l[data-i="'+i+'"]');
  if(!L || L.dataset.shown || L.dataset.graded) return;
  delete L.dataset.pick;
  nlRedraw(wrap);
}

/* ── nlRedraw — trích từ baigiang-noi-duong.js ── */
function nlRedraw(wrap){
  if(!wrap) return;
  const svg=wrap.querySelector('.nl-svg'); if(!svg) return;
  const hit=wrap.classList.contains('nl-live')||wrap.classList.contains('nl-edit');
  const rs=[].slice.call(wrap.querySelectorAll('.nl-r'));
  rs.forEach(r=>{ r.classList.remove('nl-on'); r.style.removeProperty('--nl-rc'); });
  // Kiểu rải tự do: svg phủ cả lưới. Điện thoại (--nl-flat:1, trang.css) ô về thẳng ⇒ đầu đường = mép cột
  // (34.667 / 56.667 = NL_XL / NL_XR, viết thẳng vì hàm này được nhúng một mình sang web/trang tự học).
  const full=svg.getAttribute('data-full')==='1';
  let flat=false; try{ flat=full && getComputedStyle(wrap).getPropertyValue('--nl-flat').trim()==='1'; }catch(_){ }
  const xOf=(el, dflt)=>(!full ? null : (flat || !el || el.dataset.x==null || el.dataset.x==='') ? dflt : +el.dataset.x);
  const ds=[];
  [].slice.call(wrap.querySelectorAll('.nl-l')).forEach(l=>{
    const i=+l.dataset.i, p=l.dataset.pick;
    l.classList.toggle('nl-on', p!==undefined && p!=='');
    if(p===undefined || p==='') return;
    const j=+p, c=l.style.getPropertyValue('--nl-c')||'#1976D2';
    const r=rs.find(x=>+x.dataset.j===j);
    ds.push({i, j, c, cls:l.classList.contains('nl-bad')?'nl-dash':'', x1:xOf(l, 34.667), x2:xOf(r, 56.667)});
    if(r && !r.classList.contains('nl-on')){ r.classList.add('nl-on'); r.style.setProperty('--nl-rc', c); }
  });
  const gc=wrap.querySelector('.nl-lines');
  svg.innerHTML=nlLinesHtml(ds, hit, wrap.classList.contains('nl-curve'), (gc&&gc.offsetWidth)||+svg.dataset.gw||0);
}

/* ── nlLinesHtml — trích từ baigiang-noi-duong.js ── */
function nlLinesHtml(ds, hit, curve, gw){
  const px = 16*100/Math.max(gw||200, 40);                               // NL_STUB = 16px (mũi tên 12px + dư)
  const f = v=>{ const t=(+v).toFixed(2); return t==='0.00' ? '0' : t==='100.00' ? '100' : t; };
  return ds.map(d=>{
    const y1=(d.i+0.5).toFixed(3), y2=(d.j+0.5).toFixed(3);
    const x1 = d.x1==null ? 0 : +d.x1, x2 = d.x2==null ? 100 : +d.x2, gap = x2-x1;
    const st = curve ? Math.min(30*gap/100, px, gap/3) : 0;
    const k = (gap-2*st)*0.45;
    const g = curve ? `d="M${f(x1)} ${y1} H${f(x1+st)} C${f(x1+st+k)} ${y1} ${f(x2-st-k)} ${y2} ${f(x2-st)} ${y2} H${f(x2)}"`
                    : `d="M${f(x1)} ${y1} L${f(x2)} ${y2}"`;
    const ln=`<path class="nl-ln${d.cls?' '+d.cls:''}" data-i="${d.i}" ${g} stroke="${d.c}" vector-effect="non-scaling-stroke"/>`;
    return ln + (hit ? `<path class="nl-hit" data-i="${d.i}" ${g} vector-effect="non-scaling-stroke" onclick="nlUnlink(this)"/>` : '');
  }).join('');
}

/* ── wdSyncWord — trích từ baigiang-spk-reading-part6.js ── */
function wdSyncWord(inp){
  const fld=inp && inp.closest && inp.closest('.wd-field'), word=fld && fld.querySelector('.wd-word');
  if(!word) return;
  const cs=[...word.querySelectorAll('.wd-c:not(.wd-first)')], n=cs.length;
  const f=String((word.querySelector('.wd-first')||{}).textContent||'').toLowerCase();
  let v=String(inp.value||'').toLowerCase().split(' ').join('');
  const p=String(inp.dataset.ans||'').split('/'), rest=(p[0]||'').trim().toLowerCase(), full=(p[1]||'').trim().toLowerCase();
  if(f && v.charAt(0)===f){
    if(full){ if(full.indexOf(v)===0 && rest.indexOf(v)!==0) v=v.slice(1); }
    else if(v.length>n) v=v.slice(1);
  }
  cs.forEach((c,i)=>{ c.textContent = i<v.length ? v.charAt(i) : '_'; });
}

/* ── pmFitGrids — trích từ baigiang-soan.js ── */
function pmFitGrids(root){
  if(!root || !root.querySelectorAll) return;
  // Ô CÓ VỊ TRÍ RIÊNG (.pm-pins): ảnh vẽ object-fit:contain nên phần HÌNH THẬT có thể nhỏ hơn khung <img>
  // (dải trống trên/dưới khi ảnh bị giới hạn bề ngang). u,v là % của HÌNH THẬT ⇒ đặt lớp .pm-pins trùng
  // đúng phần hình (đơn vị CSS chưa transform ⇒ đúng cả khi slide/băng chuyền đang scale). Đo lại khi ảnh
  // nạp xong / đổi cỡ. ⚠ Phải khớp phép tính picRect() trong wirePicMatch và pmMeasure().
  root.querySelectorAll('.pm-pins').forEach(p=>{
    const im=p.parentElement && p.parentElement.querySelector(':scope > img'); if(!im) return;
    const fit=()=>{ const W=im.clientWidth, H=im.clientHeight, nw=im.naturalWidth, nh=im.naturalHeight;
      if(!W || !H || !nw || !nh) return;
      const s=Math.min(W/nw, H/nh), w=nw*s, h=nh*s;
      p.style.cssText='left:'+(im.offsetLeft+(W-w)/2).toFixed(1)+'px;top:'+(im.offsetTop+(H-h)/2).toFixed(1)+'px;width:'
        +w.toFixed(1)+'px;height:'+h.toFixed(1)+'px;right:auto;bottom:auto'; };
    if(!im.complete) im.addEventListener('load',fit,{once:true});
    fit();
    if(!p._pinRO && typeof ResizeObserver==='function'){ p._pinRO=new ResizeObserver(fit); p._pinRO.observe(im); }
  });
  root.querySelectorAll('.pm-grid.pm-r2,.pm-grid.pm-r3').forEach(g=>{
    const chk=()=>{ g.classList.remove('pm-fit'); if(g.scrollHeight>g.clientHeight+1) g.classList.add('pm-fit'); };
    const cho=[...g.querySelectorAll('img')].filter(i=>!i.complete);
    if(!cho.length) chk();
    else cho.forEach(i=>{ i.addEventListener('load',chk,{once:true}); i.addEventListener('error',chk,{once:true}); });
  });
}

/* ── pmFlipWire — trích từ baigiang-soan.js ── */
function pmFlipWire(root){
  if(!root || !root.querySelectorAll) return;
  root.querySelectorAll('.pm-wrap.pm-flip').forEach(wrap=>{
    if(wrap._pmFlipWired) return; wrap._pmFlipWired=true;
    const canvas=wrap.querySelector('.pm-canvas');
    const cells=canvas ? [...canvas.querySelectorAll('.pm-grid > .pm-cell')] : [];
    if(!cells.length) return;
    // Thẻ nằm TRONG ô ảnh (inset 0), đứng TRƯỚC .pm-slots ⇒ ô thả của ảnh nổi trên thẻ. Không phải đo.
    const cards=cells.map((cell,j)=>{ const c=document.createElement('div'); c.className='pm-card'; c.dataset.j=j;
      c.innerHTML='<span>?</span>'; cell.insertBefore(c, cell.querySelector('.pm-slots, .pm-pins')); return c; });
    const imgOf=j=>cells[j].querySelector('img');
    // Ô CŨ chưa gắn ảnh (toạ độ % của khung) ⇒ gán theo hình học: tâm ô rơi vào ảnh nào, không trúng → gần nhất.
    const free=[...wrap.querySelectorAll('.pm-box:not(.pm-anch)')];
    let freeOwn=new Map();
    const measure=()=>{
      if(!free.length) return true;
      const cr=canvas.getBoundingClientRect(); if(!cr.width || !cr.height) return false;
      const R=cells.map(c=>{ const r=c.getBoundingClientRect();
        return { l:(r.left-cr.left)/cr.width*100, t:(r.top-cr.top)/cr.height*100, w:r.width/cr.width*100, h:r.height/cr.height*100 }; });
      freeOwn=new Map();
      free.forEach(b=>{
        const x=parseFloat(b.style.left)||0, y=parseFloat(b.style.top)||0;
        let j=R.findIndex(r=>x>=r.l && x<=r.l+r.w && y>=r.t && y<=r.t+r.h);
        if(j<0){ let best=1e9; R.forEach((r,k)=>{ const dx=x-(r.l+r.w/2), dy=y-(r.t+r.h/2), d=dx*dx+dy*dy; if(d<best){ best=d; j=k; } }); }
        freeOwn.set(b,j);
      });
      return true;
    };
    const seen=new Set(); let measured=false;
    wrap._pmOpen=-1;
    const sync=()=>{
      if(!measured) measured=measure();
      const all=wrap.classList.contains('pm-flip-all') || !!wrap.querySelector('.pm-box[data-graded]');
      const boxesOf=cells.map(c=>[...c.querySelectorAll('.pm-box')]);
      freeOwn.forEach((j,b)=>{ if(boxesOf[j]) boxesOf[j].push(b); });
      cards.forEach((c,j)=>{
        const bx=boxesOf[j];
        // Ẩn viền (.pm-nob) trong chế độ thả vào ảnh: không đòi đủ số từ (sẽ lộ số đáp án) — có từ là giữ ngửa.
        const real=bx.filter(b=>!b.classList.contains('pm-extra'));
        const done=wrap.classList.contains('pm-dropimg') && wrap.classList.contains('pm-nob')
          ? bx.some(b=>b.querySelector('.ww-chip'))
          : real.length ? real.every(b=>b.querySelector('.ww-chip')) : seen.has(j);
        const pin=bx.some(b=>b.dataset.shown);
        const open=all || pin || done || j===wrap._pmOpen;
        c.classList.toggle('open',open);
        bx.forEach(b=>b.classList.toggle('pm-hid',!open));
      });
    };
    wrap._pmSync=()=>{ measured=measure(); sync(); };
    canvas.addEventListener('click',e=>{
      const c=e.target.closest && e.target.closest('.pm-card'); if(!c || c.classList.contains('open')) return;
      e.stopPropagation();
      const j=+c.dataset.j; wrap._pmOpen=j; seen.add(j);
      const im=imgOf(j); if(im){ im.classList.remove('pm-flip-in'); void im.offsetWidth; im.classList.add('pm-flip-in'); }
      sync();
    });
    wrap.addEventListener('pointerup',()=>setTimeout(sync,0));   // thả/kéo chip ⇒ thẻ đủ từ thì giữ ngửa
    if(free.length){
      const relayout=()=>{ if(measure()){ measured=true; sync(); } };
      cells.forEach(c=>{ const im=c.querySelector('img'); if(im && !im.complete){ im.addEventListener('load',relayout); im.addEventListener('error',relayout); } });
      if(typeof ResizeObserver==='function') new ResizeObserver(relayout).observe(canvas);
      free.forEach(b=>b.classList.add('pm-hid'));
    }
    sync();
  });
}

/* ── pmCarWire — trích từ baigiang-soan.js ── */
function pmCarWire(root){
  if(!root || !root.querySelectorAll) return;
  root.querySelectorAll('.pm-wrap.pm-car').forEach(wrap=>{
    if(wrap._pmCarWired) return; wrap._pmCarWired=true;
    const canvas=wrap.querySelector('.pm-canvas'), grid=canvas && canvas.querySelector('.pm-grid');
    const cells=grid ? [...grid.querySelectorAll(':scope > .pm-cell')] : [];
    if(cells.length<2) return;
    // Tâm ảnh thứ k bên cạnh đặt ở ±POS[k]×bề ngang khung (không theo bề ngang ảnh) ⇒ ảnh to/ảnh ngang
    // không đẩy ảnh bên ra khỏi khung; ảnh bên nằm SAU ảnh giữa, chồng lên một phần như Recent apps.
    // DIM = độ phủ trắng (mờ 50% / 75%) bằng lớp ::after — ảnh vẫn ĐỤC nên ảnh bên chồng nhau không lẫn màu.
    // Khung hẹp (< 520px — điện thoại trên web): ảnh giữa rộng hơn, ảnh bên đẩy ra mép để còn thấy một phần.
    const n=cells.length, SC=[1,.72,.52], DIM=[0,.5,.75];
    const narrow=()=>canvas.clientWidth>0 && canvas.clientWidth<520;
    const POS=()=>narrow()?[0,.42,.5,.62]:[0,.33,.44,.6];
    // data-maxw (khối carousel 'lấp đầy khung'): ảnh giữa được rộng tới phần đó của khung, mặc định 50%/72%.
    const MAXW=()=>{ const m=+wrap.dataset.maxw; return m>0 ? m : (narrow()?.72:.5); };
    // .pm-car-static (khối carousel ở khung SOẠN): chỉ vẽ bố cục tại ảnh data-act, không nút/vuốt —
    // bấm/kéo trên khối là chọn/di chuyển khối. data-act = ảnh đứng giữa lúc dựng (khối carousel theo nhịp).
    const stat=wrap.classList.contains('pm-car-static');
    // Tỉ lệ rộng/cao của một ô: trang chữ/bảng/video (khối carousel) khai data-r, ảnh lấy theo ảnh thật.
    const cellR=c=>{ const r=+c.dataset.r; if(r>0) return r;
      const im=c.querySelector('img'); return im && im.naturalWidth && im.naturalHeight ? im.naturalWidth/im.naturalHeight : 4/3; };
    const nav=document.createElement('div'); nav.className='pm-car-nav no-click-nav';
    nav.innerHTML='<button type="button" class="pm-car-prev" aria-label="Ảnh trước">‹</button>'
      +'<div class="pm-car-dots">'+cells.map((c,j)=>'<button type="button" data-j="'+j+'" aria-label="Ảnh '+(j+1)+'"></button>').join('')+'</div>'
      +'<button type="button" class="pm-car-next" aria-label="Ảnh sau">›</button>';
    if(!stat) canvas.appendChild(nav);
    const dots=[...nav.querySelectorAll('.pm-car-dots button')];
    let act=Math.max(0,Math.min(n-1,(+wrap.dataset.act)|0));
    // Bố cục khi ảnh a ở giữa: toạ độ x (px, tâm khung = 0), tỉ lệ, độ đậm cho từng ảnh.
    const layoutAt=a=>{
      const W=canvas.clientWidth||1, P=POS();
      return cells.map((c,j)=>{ const k=Math.abs(j-a), dir=Math.sign(j-a);
        return k===0 ? {x:0,s:1,o:0} : {x:dir*W*P[Math.min(k,3)], s:SC[Math.min(k,2)]*(k>2?.85:1), o:k<=2?DIM[k]:1}; });
    };
    const apply=p=>{                                            // p thực: đang kéo dở thì nằm giữa 2 ảnh
      const a=Math.max(0,Math.min(n-1,Math.floor(p))), b=Math.min(n-1,a+1), f=p-a;
      const A=layoutAt(a), B=f>0?layoutAt(b):A;
      cells.forEach((c,j)=>{
        const x=A[j].x+(B[j].x-A[j].x)*f, s=A[j].s+(B[j].s-A[j].s)*f, o=A[j].o+(B[j].o-A[j].o)*f;
        c.style.transform='translate(-50%,-50%) translateX('+x.toFixed(1)+'px) scale('+s.toFixed(3)+')';
        c.style.setProperty('--pmcar-dim', o.toFixed(3));
        c.style.visibility=o>.98?'hidden':'';
        c.style.zIndex=String(20-Math.round(Math.abs(j-p)*2));
        c.classList.toggle('pm-car-act', j===Math.round(p));
      });
    };
    const clearInk=()=>{ const sl=wrap.closest('.sl');            // nét bút đè lên ảnh sẽ lệch khi ảnh chạy
      if(sl && sl.querySelector('.bg-anno-svg') && wrap.closest('#playerStage') && typeof window.annoClearAll==='function') window.annoClearAll(); };
    const go=j=>{ j=Math.max(0,Math.min(n-1,j|0)); const moved=j!==act; act=j;
      grid.classList.remove('pm-car-drag'); apply(act);
      dots.forEach((d,k)=>d.classList.toggle('on',k===act));
      nav.querySelector('.pm-car-prev').disabled=act===0; nav.querySelector('.pm-car-next').disabled=act===n-1;
      if(moved){ clearInk();                                       // trang video rời khỏi giữa ⇒ dừng
        cells.forEach((c,k)=>{ if(k!==act) c.querySelectorAll('video').forEach(v=>{ try{ v.pause(); }catch(_){ } }); }); } };
    wrap._pmCarGo=go;
    if(stat){
      const size0=()=>{ const H=Math.max(1,grid.clientHeight-8), W=canvas.clientWidth*MAXW();
        cells.forEach(c=>{ const r=cellR(c), h=Math.min(H, W/r);
          c.style.height=h.toFixed(1)+'px'; c.style.maxWidth=(MAXW()*100+1)+'%';
          if(+c.dataset.r>0) c.style.width=(h*r).toFixed(1)+'px'; }); };
      const re=()=>{ size0(); grid.classList.add('pm-car-drag'); apply(act); };
      cells.forEach(c=>{ const im=c.querySelector('img'); if(im && !im.complete) im.addEventListener('load',re); });
      if(typeof ResizeObserver==='function') new ResizeObserver(re).observe(canvas);
      re(); return;
    }
    nav.addEventListener('click',e=>{ const t=e.target.closest('button'); if(!t) return; e.stopPropagation();
      if(t.classList.contains('pm-car-prev')) go(act-1); else if(t.classList.contains('pm-car-next')) go(act+1);
      else if(t.dataset.j!=null) go(+t.dataset.j); });
    // Vuốt: bấm xuống trên vùng ảnh (không phải chip/ô thả/nút), rê ngang > 8px ⇒ ảnh chạy theo tay.
    let sw=null, swiped=false;
    const step=()=>Math.max(80, (cells[act].offsetWidth||200)*.6);
    // BẬT BÚT (player.anno-draw) ⇒ KHOÁ băng chuyền: không vuốt, không bấm ảnh bên — để viết/vẽ lên trang.
    // Nút ‹ › vẫn bấm được (bút vẽ loại trừ .pm-car-nav); nhịp bấm vẫn đổi trang như thường.
    const penOn=()=>!!(wrap.closest && wrap.closest('.anno-draw'));
    canvas.addEventListener('pointerdown',e=>{
      if(penOn()) return;
      if(e.button>0 || (e.target.closest && e.target.closest('.ww-chip,.ww-drop,.pm-car-nav,.vb-bar'))) return;
      sw={x:e.clientX, y:e.clientY, id:e.pointerId, on:false}; swiped=false;
    });
    canvas.addEventListener('pointermove',e=>{
      if(!sw || e.pointerId!==sw.id) return;
      const dx=e.clientX-sw.x, dy=e.clientY-sw.y;
      if(!sw.on){ if(Math.abs(dx)<8 || Math.abs(dx)<Math.abs(dy)) return;
        sw.on=true; swiped=true; grid.classList.add('pm-car-drag'); try{ canvas.setPointerCapture(e.pointerId); }catch(_){} }
      e.preventDefault();
      apply(Math.max(-.35, Math.min(n-.65, act-dx/step())));
    });
    const end=e=>{ if(!sw || e.pointerId!==sw.id) return; const s=sw; sw=null; if(!s.on) return;
      const dx=e.clientX-s.x, d=dx/step();             // vuốt ngắn = 1 ảnh; kéo xa mới qua nhiều ảnh
      go(Math.abs(d)<.25 ? act : act-(d>0?1:-1)*Math.max(1,Math.round(Math.abs(d)-.3))); };
    canvas.addEventListener('pointerup',end); canvas.addEventListener('pointercancel',end);
    // Sau khi vuốt: nuốt cú click (không lật thẻ, không chọn ảnh). Bấm ảnh bên cạnh ⇒ đưa ảnh đó vào giữa.
    canvas.addEventListener('click',e=>{
      if(swiped){ swiped=false; e.stopPropagation(); e.preventDefault(); return; }
      if(penOn()) return;
      const c=e.target.closest && e.target.closest('.pm-cell'); if(!c) return;
      const j=+c.dataset.j; if(j!==act){ e.stopPropagation(); e.preventDefault(); go(j); }
    },true);
    // Vuốt trên ảnh KHÔNG được tính là vuốt đổi slide (§32.16.1).
    canvas.addEventListener('touchend',e=>{ if(swiped) e.stopPropagation(); });
    // Đang kéo chip từ: giữ ở mép trái/phải khung ảnh ~0,6s ⇒ tự sang ảnh kế (lặp lại nếu vẫn giữ).
    // edgeArm: chỉ bật sau khi chip đã vào TRÊN ảnh giữa — kéo từ bảng từ Trái/Phải vào phải đi ngang qua
    // vùng ảnh bên, chưa "lên" ảnh giữa thì không được tính là giữ ở mép.
    let edgeT=null, edgeDir=0, edgeArm=false;
    const stopEdge=()=>{ if(edgeT){ clearTimeout(edgeT); edgeT=null; } edgeDir=0; };
    wrap.addEventListener('pointermove',e=>{
      if(!document.querySelector('.ww-ghost')){ stopEdge(); return; }
      // Vùng mép = phần khung NGOÀI ảnh giữa (ảnh bên). Đang ở TRÊN ảnh giữa (kể cả sát mép ảnh — ảnh giữa
      // lấp đầy khung) thì KHÔNG bao giờ đổi ảnh; ảnh giữa phủ gần hết khung thì chỉ còn dải 14px sát mép khung.
      const r=canvas.getBoundingClientRect();
      // Con trỏ phải nằm TRONG khung ảnh (bảng từ đặt Trái/Phải nằm ngay cạnh khung — vừa nhấc chip
      // khỏi bảng từ đã bị tính là "ở mép" ⇒ ảnh tự chuyển).
      const inY=e.clientY>=r.top && e.clientY<=r.bottom && e.clientX>=r.left && e.clientX<=r.right;
      const ac=cells[act], cr=ac?ac.getBoundingClientRect():null;
      const L=Math.max(r.left+14, cr?cr.left:r.left+r.width*.1), R=Math.min(r.right-14, cr?cr.right:r.right-r.width*.1);
      if(inY && cr && e.clientX>=cr.left && e.clientX<=cr.right && e.clientY>=cr.top && e.clientY<=cr.bottom) edgeArm=true;
      const dir=(!inY||!edgeArm)?0:(e.clientX<L?-1:(e.clientX>R?1:0));
      if(dir!==edgeDir){ stopEdge(); edgeDir=dir;
        if(dir){ const tick=()=>{ go(act+edgeDir); edgeT=setTimeout(tick,700); }; edgeT=setTimeout(tick,600); } }
    },true);
    const endEdge=()=>{ stopEdge(); edgeArm=false; };
    wrap.addEventListener('pointerup',endEdge,true); wrap.addEventListener('pointercancel',endEdge,true);
    document.addEventListener('pointerup',endEdge,true);
    // Khung mỗi ảnh = ĐÚNG cỡ ảnh (cao tối đa = khung, rộng tối đa MAXW khung) ⇒ ô thả nằm trên ảnh,
    // không rơi xuống khoảng trống dưới ảnh ngang.
    const size=()=>{ const H=Math.max(1,grid.clientHeight-8), W=canvas.clientWidth*MAXW();
      cells.forEach(c=>{ const r=cellR(c), h=Math.min(H, W/r);
        c.style.height=h.toFixed(1)+'px'; c.style.maxWidth=(MAXW()*100+1)+'%';
        if(+c.dataset.r>0) c.style.width=(h*r).toFixed(1)+'px'; }); };
    // Khung vừa từ ẨN (cao/rộng 0 — trang web dựng slide trong khung ẩn) sang HIỆN: đặt vị trí NGAY,
    // không chạy hiệu ứng trượt từ giữa ra.
    let lastW=canvas.clientWidth;
    const relayout=()=>{ const W=canvas.clientWidth, jump=!lastW && W; lastW=W; size(); if(sw) return;
      if(jump) grid.classList.add('pm-car-drag');
      apply(act);
      if(jump) requestAnimationFrame(()=>requestAnimationFrame(()=>grid.classList.remove('pm-car-drag'))); };
    cells.forEach(c=>{ const im=c.querySelector('img'); if(im && !im.complete){ im.addEventListener('load',relayout); im.addEventListener('error',relayout); } });
    wrap._pmCarRelayout=relayout;                             // trang web gọi lại khi khung slide vừa HIỆN
    let rafRO=0;                                               // dồn về khung hình sau: tránh cảnh báo "ResizeObserver loop"
    if(typeof ResizeObserver==='function') new ResizeObserver(()=>{ cancelAnimationFrame(rafRO); rafRO=requestAnimationFrame(relayout); }).observe(canvas);
    size(); go(act);
  });
}

/* ── wireWordWeb — trích từ baigiang-soan.js ── */
function wireWordWeb(root){
  root.querySelectorAll('.ww-wrap.ww-live').forEach(wrap=>{
    if(wrap._wwWired) return; wrap._wwWired=true;
    let drag=null, ghost=null;
    const bank=wrap.querySelector('.ww-bank');
    // Bank DÙNG NHIỀU LẦN (gap-fill): chip trong bank là NGUỒN — kéo ra thì nhân bản, chip gốc ở lại để
    // dùng cho ô khác (đáp án trùng chỉ hiện 1 chip). Trả chip về bank = bỏ chip đó (bank vẫn còn bản gốc).
    const multi=!!(bank && bank.classList.contains('ww-bank-multi'));
    function moveGhost(e){ if(ghost){ ghost.style.left=e.clientX+'px'; ghost.style.top=e.clientY+'px'; } }
    function targetUnder(e){
      if(ghost) ghost.style.display='none';
      const el=document.elementFromPoint(e.clientX,e.clientY);
      if(ghost) ghost.style.display='';
      if(!el) return null;
      // Ghép từ với ảnh "thả vào ảnh, tự xếp": cả ảnh là đích. Trúng ô TRỐNG thì vào ô đó, không thì trả
      // về chính khung ảnh (.pm-cell) — lúc thả mới chọn/tạo ô. Băng chuyền chỉ ảnh giữa, lật thẻ chỉ ảnh ngửa.
      if(wrap.classList.contains('pm-dropimg')){
        const pic=el.closest && el.closest('.pm-cell');
        if(pic && wrap.contains(pic)){
          if(wrap.classList.contains('pm-car') && !pic.classList.contains('pm-car-act')) return null;
          const card=pic.querySelector('.pm-card'); if(card && !card.classList.contains('open')) return null;
          const b=el.closest('.ww-drop');
          return (b && !b.querySelector('.ww-chip') && !b.dataset.shown) ? b : pic;
        }
        return (el.closest && el.closest('.ww-bank')) ? bank : null;
      }
      const cell=el.closest && el.closest('.ww-drop'); if(cell) return cell;
      if(el.closest && el.closest('.ww-bank')) return bank;
      return null;
    }
    function clearHot(){ wrap.querySelectorAll('.ww-drop-hot,.pm-cell-hot').forEach(c=>c.classList.remove('ww-drop-hot','pm-cell-hot')); }
    function cleanup(){ if(ghost){ ghost.remove(); ghost=null; } if(drag) drag.classList.remove('ww-dragging'); drag=null; clearHot(); }
    wrap.addEventListener('pointerdown',e=>{
      const chip=e.target.closest && e.target.closest('.ww-chip');
      if(!chip || chip.classList.contains('locked')) return;
      e.preventDefault(); e.stopPropagation();
      const fromBank = multi && bank && bank.contains(chip);
      drag = fromBank ? chip.cloneNode(true) : chip;          // bank multi: kéo BẢN SAO, chip gốc ở lại bank
      const r=chip.getBoundingClientRect();
      ghost=chip.cloneNode(true); ghost.classList.add('ww-ghost'); ghost.classList.remove('ww-dragging');
      ghost.style.width=r.width+'px'; document.body.appendChild(ghost);
      if(!fromBank) chip.classList.add('ww-dragging');
      moveGhost(e);
      try{ wrap.setPointerCapture(e.pointerId); }catch(_){}
    });
    wrap.addEventListener('pointermove',e=>{
      if(!drag) return; e.preventDefault(); moveGhost(e);
      clearHot(); const t=targetUnder(e);
      if(t && t.classList.contains('ww-drop') && !t.querySelector('.ww-chip')) t.classList.add('ww-drop-hot');
      if(t && t.classList.contains('pm-cell')) t.classList.add('pm-cell-hot');
    });
    function drop(e){
      if(!drag) return; e.preventDefault();
      let t=targetUnder(e);
      if(wrap.classList.contains('pm-dropimg')){
        if(wrap.querySelector('.pm-box[data-graded]')) t=null;           // đã chấm ⇒ không thả thêm
        else if(t && t.classList.contains('pm-cell'))
          t = t.contains(drag) ? null : pmFreeBox(t);                    // thả lại đúng ảnh đang đứng = không đổi
      }
      // Ô GV đã HÉ LỘ đáp án (§32.27.1) → khoá, không cho thả đè lên (chip trong đó là .locked).
      if(t && t.classList && t.classList.contains('ww-drop') && (t.dataset.shown || t.querySelector('.ww-chip.locked'))) t=null;
      if(t){
        if(t===bank){ if(multi) drag.remove(); else bank.appendChild(drag); }
        else if(t.classList.contains('ww-drop')){
          const occ=t.querySelector('.ww-chip');
          if(occ && occ!==drag){ if(multi) occ.remove(); else bank.appendChild(occ); }   // ô đã có chip → đẩy về bank (multi: bỏ hẳn)
          t.classList.remove('ok','bad'); t.appendChild(drag);
        }
        drag.classList.remove('ok','bad');
      }
      cleanup();
      wrap.querySelectorAll('.pm-box.pm-extra:empty').forEach(b=>b.remove());   // ô tạo thêm đã trống ⇒ bỏ
    }
    wrap.addEventListener('pointerup',drop);
    wrap.addEventListener('pointercancel',()=>cleanup());
  });
}

/* ── pmFreeBox — trích từ baigiang-soan.js ── */
function pmFreeBox(cell){
  let box=[...cell.querySelectorAll('.pm-box')].find(b=>!b.querySelector('.ww-chip') && !b.dataset.shown);
  if(box) return box;
  let slots=cell.querySelector('.pm-slots');
  if(!slots){ slots=cell.ownerDocument.createElement('div'); slots.className='pm-slots'; cell.appendChild(slots); }
  box=cell.ownerDocument.createElement('div'); box.className='ww-drop pm-box pm-anch pm-extra';
  slots.appendChild(box);
  return box;
}

/* ── wireKp7 — trích từ baigiang-soan.js ── */
function wireKp7(root){
  root.querySelectorAll('.kp7-wrap.kp7-live').forEach(wrap=>{
    if(wrap._kp7Wired) return; wrap._kp7Wired=true;
    let drag=null, ghost=null, srcChip=null;              // srcChip = chip GỐC trong bảng (chỉ khi kéo TỪ bảng)
    const bank=wrap.querySelector('.kp7-bank');
    const multi=!!(bank && bank.classList.contains('kp7-multi'));   // bảng "dùng nhiều lần" — chip không bao giờ mờ
    const ungray=si=>{ if(si==null||!bank) return; const s=bank.querySelector('.ww-chip[data-si="'+si+'"]'); if(s) s.classList.remove('used'); };
    function moveGhost(e){ if(ghost){ ghost.style.left=e.clientX+'px'; ghost.style.top=e.clientY+'px'; } }
    function targetUnder(e){
      if(ghost) ghost.style.display='none';
      const el=document.elementFromPoint(e.clientX,e.clientY);
      if(ghost) ghost.style.display='';
      if(!el) return null;
      const cell=el.closest && el.closest('.kp7-drop'); if(cell) return cell;
      if(el.closest && el.closest('.kp7-bank')) return bank;
      return null;
    }
    function clearHot(){ wrap.querySelectorAll('.kp7-drop-hot').forEach(c=>c.classList.remove('kp7-drop-hot')); }
    function cleanup(){ if(ghost){ ghost.remove(); ghost=null; } if(drag) drag.classList.remove('ww-dragging'); drag=null; srcChip=null; clearHot(); }
    wrap.addEventListener('pointerdown',e=>{
      const chip=e.target.closest && e.target.closest('.ww-chip');
      if(!chip || chip.classList.contains('used') || chip.classList.contains('locked')) return;
      e.preventDefault(); e.stopPropagation();
      const inBank = bank && bank.contains(chip);
      if(inBank){ srcChip=chip; drag=chip.cloneNode(true); drag.classList.remove('used'); }   // kéo BẢN SAO, chip bảng ở lại (sẽ tô mờ khi đặt)
      else { srcChip=null; drag=chip; }                                                        // kéo chip ĐÃ đặt (di chuyển / trả về)
      const r=chip.getBoundingClientRect();
      ghost=chip.cloneNode(true); ghost.classList.add('ww-ghost'); ghost.classList.remove('ww-dragging','used');
      // Cụm DÀI: chip đã thả chạy inline nhiều dòng → rect rộng cả dòng; ghost cho xuống dòng, chặn bề rộng.
      if(wrap.classList.contains('kp7-long')){ ghost.classList.add('kp7-gl'); ghost.style.width=Math.min(r.width,320)+'px'; }
      else ghost.style.width=r.width+'px';
      document.body.appendChild(ghost);
      if(!inBank) chip.classList.add('ww-dragging');
      moveGhost(e);
      try{ wrap.setPointerCapture(e.pointerId); }catch(_){}
    });
    wrap.addEventListener('pointermove',e=>{
      if(!drag) return; e.preventDefault(); moveGhost(e);
      clearHot(); const t=targetUnder(e);
      if(t && t.classList && t.classList.contains('kp7-drop') && !t.querySelector('.ww-chip')) t.classList.add('kp7-drop-hot');
    });
    function drop(e){
      if(!drag) return; e.preventDefault();
      let t=targetUnder(e);
      // Ô đã được GV HÉ LỘ đáp án (§32.27.1) → khoá, không cho thả đè lên (chip trong đó là .locked).
      if(t && t.classList && t.classList.contains('kp7-drop') && (t.dataset.shown || t.querySelector('.ww-chip.locked'))) t=null;
      const dragSi = drag.dataset ? drag.dataset.si : null;   // si của chip đang kéo (đã đặt trước đó)
      if(t && t.classList.contains('kp7-drop')){
        const occ=t.querySelector('.ww-chip');
        if(occ && occ!==drag){ ungray(occ.dataset.si); occ.remove(); }   // ô đã có chip → trả nguồn của nó về bảng (gỡ mờ)
        t.classList.remove('ok','bad'); t.appendChild(drag); drag.classList.remove('ok','bad','ww-dragging');
        if(srcChip && !multi) srcChip.classList.add('used');  // tô mờ chip vừa kéo TỪ bảng (bảng "dùng nhiều lần" thì không)
      }else{
        // thả về bảng hoặc ra ngoài: nếu đang kéo chip ĐÃ đặt → trả về bảng (gỡ mờ nguồn, bỏ chip)
        if(!srcChip){ ungray(dragSi); drag.remove(); }        // srcChip có = kéo mới từ bảng rồi hủy → clone tự biến mất
      }
      cleanup();
    }
    wrap.addEventListener('pointerup',drop);
    wrap.addEventListener('pointercancel',()=>cleanup());
  });
}

/* ── wireRo1 — trích từ baigiang-soan.js ── */
function wireRo1(root){
  root.querySelectorAll('.ro-wrap.ro-1col.ro-live').forEach(wrap=>{
    if(wrap._roWired) return; wrap._roWired=true;
    const free=()=>[...wrap.querySelectorAll('.ro-drop')].filter(d=>!d.dataset.shown && !d.dataset.graded && !d.querySelector('.ro-fixed'));
    const sync=()=>{ const fs=free(); fs.forEach((d,j)=>{ const c=d.querySelector('.ro-card'); if(!c) return;
      const u=c.querySelector('.ro-up'), dn=c.querySelector('.ro-dn'); if(u) u.disabled=(j===0); if(dn) dn.disabled=(j===fs.length-1); }); };
    const move=(c,to)=>{
      const fs=free(); const cards=fs.map(d=>d.querySelector('.ro-card'));
      const from=cards.indexOf(c); if(from<0 || to<0 || to>=fs.length || to===from) return;
      cards.splice(from,1); cards.splice(to,0,c);
      cards.forEach((x,j)=>{ if(x){ x.classList.remove('ok','bad'); fs[j].appendChild(x); } });
      sync();
    };
    wrap._roSync=sync; sync();
    wrap.addEventListener('click',e=>{
      const b=e.target.closest && e.target.closest('.ro-up,.ro-dn'); if(!b) return;
      e.preventDefault(); e.stopPropagation();
      const c=b.closest('.ro-card'); if(!c || c.classList.contains('locked')) return;
      const j=free().indexOf(c.parentElement); if(j<0) return;
      move(c, j+(b.classList.contains('ro-up')?-1:1));
    });
    let drag=null, ghost=null, wait=null, lastY=0, scr=0;
    const clearHot=()=>wrap.querySelectorAll('.ro-drop-hot').forEach(x=>x.classList.remove('ro-drop-hot'));
    const moveGhost=e=>{ if(ghost){ ghost.style.left=e.clientX+'px'; ghost.style.top=e.clientY+'px'; } };
    const dropUnder=e=>{
      if(ghost) ghost.style.display='none';
      const el=document.elementFromPoint(e.clientX,e.clientY);
      if(ghost) ghost.style.display='';
      const d=el && el.closest && el.closest('.ro-drop');
      return (d && wrap.contains(d) && free().includes(d)) ? d : null;
    };
    const cleanup=()=>{ if(ghost){ ghost.remove(); ghost=null; } if(drag) drag.classList.remove('ro-dragging','ro-held'); drag=null; clearHot(); };
    const stopWait=()=>{ if(wait){ clearTimeout(wait.t); wait=null; } };
    const autoScroll=()=>{ scr=0; if(!drag) return;
      const m=70, v=lastY<m ? -14 : (lastY>innerHeight-m ? 14 : 0);
      if(v) window.scrollBy(0,v); scr=requestAnimationFrame(autoScroll); };
    const start=(c,x,y,pid)=>{
      drag=c; const r=c.getBoundingClientRect();
      ghost=c.cloneNode(true); ghost.classList.add('ro-ghost'); ghost.classList.remove('ro-dragging');
      ghost.style.width=r.width+'px'; document.body.appendChild(ghost);
      c.classList.add('ro-dragging'); moveGhost({clientX:x,clientY:y});
      try{ wrap.setPointerCapture(pid); }catch(_){}
    };
    wrap.addEventListener('touchmove',e=>{ if(drag) e.preventDefault(); },{passive:false});
    wrap.addEventListener('contextmenu',e=>{ if(drag||wait) e.preventDefault(); });
    wrap.addEventListener('pointerdown',e=>{
      if(e.target.closest && e.target.closest('.ro-mv')) return;
      const c=e.target.closest && e.target.closest('.ro-card');
      if(!c || c.classList.contains('locked') || !free().includes(c.parentElement)) return;
      lastY=e.clientY;
      if(e.pointerType==='touch' && getComputedStyle(c).touchAction==='pan-y'){
        stopWait();
        wait={c, x:e.clientX, y:e.clientY, pid:e.pointerId, t:setTimeout(()=>{
          const w=wait; wait=null; if(!w) return;
          start(w.c, w.x, w.y, w.pid);
          w.c.classList.add('ro-held'); if(ghost) ghost.classList.add('ro-held');
          if(navigator.vibrate) try{ navigator.vibrate(15); }catch(_){}
          if(!scr) scr=requestAnimationFrame(autoScroll);
        },280)};
        return;
      }
      e.preventDefault(); e.stopPropagation();
      start(c, e.clientX, e.clientY, e.pointerId);
    });
    wrap.addEventListener('pointermove',e=>{
      if(wait){ if(Math.abs(e.clientX-wait.x)>8 || Math.abs(e.clientY-wait.y)>8) stopWait(); return; }
      if(!drag) return; e.preventDefault(); moveGhost(e); lastY=e.clientY;
      clearHot(); const d=dropUnder(e); if(d && d!==drag.parentElement) d.classList.add('ro-drop-hot');
    });
    wrap.addEventListener('pointerup',e=>{
      if(wait){ stopWait(); return; }
      if(!drag) return; e.preventDefault();
      const d=dropUnder(e); if(d) move(drag, free().indexOf(d));
      cleanup();
    });
    wrap.addEventListener('pointercancel',()=>{ stopWait(); cleanup(); });
  });
}

/* ── wireReorder — trích từ baigiang-soan.js ── */
function wireReorder(root){
  wireRo1(root);
  root.querySelectorAll('.ro-wrap.ro-live:not(.ro-1col)').forEach(wrap=>{
    if(wrap._roWired) return; wrap._roWired=true;
    let drag=null, ghost=null, fromSrc=false, x0=0, y0=0;
    const src=wrap.querySelector('.ro-src');
    const sortedAfter=(el,i)=>[...src.querySelectorAll('.ro-card')].find(x=>x!==el && +x.dataset.i>i)||null;
    // Đoạn gốc bên trái LUÔN ở lại: khi 1 card được đặt vào ô phải, để lại BẢN MỜ (placeholder,
    // .ro-used .locked) ở đúng vị trí bên trái; card trả về trái → xoá bản mờ, card thật sáng lại.
    const phFor=i=>src.querySelector('.ro-card.ro-used[data-i="'+i+'"]');
    const mkPlaceholder=c=>{
      const p=c.cloneNode(true);
      p.classList.add('ro-used','locked'); p.classList.remove('ro-dragging','ro-held','ok','bad','ro-drop-hot');
      src.insertBefore(p, sortedAfter(null,+c.dataset.i));
    };
    const toSrc=c=>{   // trả card về cột nguồn (sáng lại), chèn ĐÚNG vị trí theo nhãn (A<B<C…)
      const i=+c.dataset.i;
      const ph=phFor(i); if(ph) ph.remove();
      src.insertBefore(c, sortedAfter(c,i));
    };
    function moveGhost(e){ if(ghost){ ghost.style.left=e.clientX+'px'; ghost.style.top=e.clientY+'px'; } }
    function targetUnder(e){
      if(ghost) ghost.style.display='none';
      const el=document.elementFromPoint(e.clientX,e.clientY);
      if(ghost) ghost.style.display='';
      if(!el || !el.closest) return null;
      const drop=el.closest('.ro-drop'); if(drop) return drop;
      if(el.closest('.ro-src')) return src;
      return null;
    }
    function clearHot(){ wrap.querySelectorAll('.ro-drop-hot').forEach(c=>c.classList.remove('ro-drop-hot')); }
    function cleanup(){ if(ghost){ ghost.remove(); ghost=null; } if(drag) drag.classList.remove('ro-dragging','ro-held'); drag=null; clearHot(); }
    // BẤM (không kéo) = đặt nhanh: card ở cột nguồn → ô trống ĐẦU TIÊN; card đã đặt → trả về cột nguồn.
    // Cần cho điện thoại: card cao kín màn hình nên ô thả nằm khuất dưới, kéo xa không được.
    function tapPlace(c){
      if(src.contains(c)){
        const d=[...wrap.querySelectorAll('.ro-drop')].find(x=>!x.querySelector('.ro-card') && !x.dataset.shown);
        if(d){ c.classList.remove('ok','bad'); d.appendChild(c); if(!phFor(+c.dataset.i)) mkPlaceholder(c); }
      } else toSrc(c);
    }
    function startDrag(c,x,y,pid){
      drag=c; fromSrc=src.contains(c);
      const r=c.getBoundingClientRect();
      ghost=c.cloneNode(true); ghost.classList.add('ro-ghost'); ghost.classList.remove('ro-dragging');
      ghost.style.width=r.width+'px'; document.body.appendChild(ghost);
      c.classList.add('ro-dragging'); moveGhost({clientX:x,clientY:y});
      try{ wrap.setPointerCapture(pid); }catch(_){}
    }
    // CẢM ỨNG khi card cho cuộn dọc (touch-action:pan-y — web trên điện thoại): vuốt = cuộn trang,
    // GIỮ NGÓN ~0,3s mới bắt đầu kéo (kéo ngay thì trình duyệt giành lấy thao tác để cuộn ⇒ lúc được lúc không).
    let wait=null, lastY=0, scr=0;
    function stopWait(){ if(wait){ clearTimeout(wait.t); wait=null; } }
    function autoScroll(){   // đang kéo mà ngón tay sát mép trên/dưới màn hình ⇒ tự cuộn để với tới ô ở xa
      scr=0; if(!drag) return;
      const m=70, v=lastY<m ? -14 : (lastY>innerHeight-m ? 14 : 0);
      if(v) window.scrollBy(0,v);
      scr=requestAnimationFrame(autoScroll);
    }
    wrap.addEventListener('touchmove',e=>{ if(drag) e.preventDefault(); },{passive:false});
    wrap.addEventListener('contextmenu',e=>{ if(drag||wait) e.preventDefault(); });
    wrap.addEventListener('pointerdown',e=>{
      const c=e.target.closest && e.target.closest('.ro-card');
      if(!c || c.classList.contains('locked')) return;
      x0=e.clientX; y0=e.clientY; lastY=e.clientY;
      if(e.pointerType==='touch' && getComputedStyle(c).touchAction==='pan-y'){
        stopWait();
        wait={c, x:e.clientX, y:e.clientY, pid:e.pointerId, t:setTimeout(()=>{
          const w=wait; wait=null; if(!w) return;
          startDrag(w.c, w.x, w.y, w.pid);
          w.c.classList.add('ro-held'); if(ghost) ghost.classList.add('ro-held');   // viền đỏ = đã kéo được
          if(navigator.vibrate) try{ navigator.vibrate(15); }catch(_){}
          if(!scr) scr=requestAnimationFrame(autoScroll);
        },280)};
        return;
      }
      e.preventDefault(); e.stopPropagation();
      startDrag(c, e.clientX, e.clientY, e.pointerId);
    });
    wrap.addEventListener('pointermove',e=>{
      if(wait){ if(Math.abs(e.clientX-wait.x)>8 || Math.abs(e.clientY-wait.y)>8) stopWait(); return; }
      if(!drag) return; e.preventDefault(); moveGhost(e); lastY=e.clientY;
      clearHot(); const t=targetUnder(e);
      if(t && t!==src && !t.querySelector('.ro-fixed')) t.classList.add('ro-drop-hot');
    });
    function drop(e){
      if(wait){ const c=wait.c; stopWait(); tapPlace(c); return; }   // nhấc ngón trước khi kịp giữ = BẤM
      if(!drag) return; e.preventDefault();
      if(Math.abs(e.clientX-x0)<8 && Math.abs(e.clientY-y0)<8){ tapPlace(drag); cleanup(); return; }
      let t=targetUnder(e);
      // Ô GV đã HÉ LỘ đáp án (§32.27.1) → khoá, không cho thả đè lên.
      if(t && t.classList && t.classList.contains('ro-drop') && (t.dataset.shown || t.querySelector('.ro-card.locked'))) t=null;
      if(t===src) toSrc(drag);
      else if(t && !t.querySelector('.ro-fixed')){
        const occ=t.querySelector('.ro-card');
        if(occ && occ!==drag) toSrc(occ);                 // ô đích đã có câu → đẩy câu cũ về cột nguồn (sáng lại)
        drag.classList.remove('ok','bad'); t.appendChild(drag);
        if(fromSrc && !phFor(+drag.dataset.i)) mkPlaceholder(drag);   // kéo từ trái sang → để lại bản mờ bên trái
      }
      cleanup();
    }
    wrap.addEventListener('pointerup',drop);
    wrap.addEventListener('pointercancel',()=>{ stopWait(); cleanup(); });
  });
}

/* ── wireMatching — trích từ baigiang-soan.js ── */
function wireMatching(root){
  root.querySelectorAll('.mt-wrap.mt-live').forEach(wrap=>{
    if(wrap._mtWired) return; wrap._mtWired=true;
    let drag=null, ghost=null, from=null, gx=0, gy=0;      // from = ô đang kéo; gx/gy = lệch con trỏ↔góc thẻ lúc grab
    function moveGhost(e){ if(ghost){ ghost.style.left=(e.clientX-gx)+'px'; ghost.style.top=(e.clientY-gy)+'px'; } }
    function targetUnder(e){
      if(ghost) ghost.style.display='none';
      const el=document.elementFromPoint(e.clientX,e.clientY);
      if(ghost) ghost.style.display='';
      return (el&&el.closest)?el.closest('.mt-drop'):null;
    }
    function clearHot(){ wrap.querySelectorAll('.mt-drop-hot').forEach(c=>c.classList.remove('mt-drop-hot')); }
    function cleanup(){ if(ghost){ ghost.remove(); ghost=null; } if(drag) drag.classList.remove('mt-dragging'); drag=null; from=null; clearHot(); }
    wrap.addEventListener('pointerdown',e=>{
      const c=e.target.closest && e.target.closest('.mt-card');
      if(!c || c.classList.contains('locked')) return;
      e.preventDefault(); e.stopPropagation();
      drag=c; from=c.closest('.mt-drop');
      const r=c.getBoundingClientRect();
      gx=e.clientX-r.left; gy=e.clientY-r.top;             // GIỮ điểm nắm → ghost không nhảy về giữa thẻ
      ghost=c.cloneNode(true); ghost.classList.add('mt-ghost'); ghost.classList.remove('mt-dragging','mt-joined');
      ghost.style.width=r.width+'px'; ghost.style.height=r.height+'px'; document.body.appendChild(ghost);
      c.classList.add('mt-dragging'); moveGhost(e);
      try{ wrap.setPointerCapture(e.pointerId); }catch(_){}
    });
    wrap.addEventListener('pointermove',e=>{ if(!drag) return; e.preventDefault(); moveGhost(e);
      clearHot(); const t=targetUnder(e); if(t && t!==from) t.classList.add('mt-drop-hot'); });
    function drop(e){ if(!drag) return; e.preventDefault();
      let t=targetUnder(e);
      // Ô GV đã HÉ LỘ đáp án (§32.27.1) → khoá, không cho thả đè lên.
      if(t && t.classList && (t.dataset.shown || t.querySelector('.mt-card.locked'))) t=null;
      if(t){
        if(t!==from){
          const occ=t.querySelector('.mt-card');
          if(occ){ occ.classList.remove('mt-ok','mt-bad'); from.appendChild(occ); }  // hoán vị: thẻ đích về ô nguồn
          drag.classList.remove('mt-ok','mt-bad'); t.appendChild(drag);
          mtJoinRow(from, false);                          // hàng NGUỒN → tách ra (thẻ bị đẩy không tự dính)
        }
        mtJoinRow(t, true);   // hàng ĐÍCH LUÔN dính (kể cả thả TẠI CHỖ) → mate được cặp đúng bị đẩy vào passive
      }
      cleanup();
    }
    wrap.addEventListener('pointerup',drop);
    wrap.addEventListener('pointercancel',()=>cleanup());
  });
}

/* ── mtJoinRow — trích từ baigiang-soan.js ── */
function mtJoinRow(cell, on){ const row=cell&&cell.closest('.mt-row'); if(!row) return;
  row.classList.toggle('mt-joined', !!on && !!row.querySelector('.mt-lcard:not(.mt-lempty)')); }

/* ── wireSw9 — trích từ baigiang-spk-writing-part9.js ── */
function wireSw9(root){
  root.querySelectorAll('.sw9-drag.sw9-live').forEach(wrap=>{
    if(wrap._sw9Wired) return; wrap._sw9Wired=true;
    let drag=null, ghost=null, card=null, sx=0, sy=0, moved=false;
    const reset=ch=>{ ch.classList.remove('ok','bad'); const l=card&&card.querySelector('.sw9-line'); if(l) l.classList.remove('ok','bad'); };
    const toLine=(ch,line,before)=>{
      if(card.querySelector('.sw9-src').contains(ch)){       // từ vùng chip → để lại bản mờ
        const ph=ch.cloneNode(true); ph.classList.add('sw9-used','locked'); ph.classList.remove('sw9-dragging');
        ch.replaceWith(ph);
      }
      reset(ch); line.insertBefore(ch, before||null);
    };
    const toSrc=ch=>{
      const ph=card.querySelector('.sw9-src .sw9-chip.sw9-used[data-i="'+ch.dataset.i+'"]');
      reset(ch); if(ph) ph.replaceWith(ch);
    };
    const locked=ch=>!ch || ch.classList.contains('locked') || !!ch.closest('.sw9-graded');
    function moveGhost(e){ if(ghost){ ghost.style.left=e.clientX+'px'; ghost.style.top=e.clientY+'px'; } }
    function targetUnder(e){
      if(ghost) ghost.style.display='none';
      const el=document.elementFromPoint(e.clientX,e.clientY);
      if(ghost) ghost.style.display='';
      if(!el || !el.closest || el.closest('.sw9-card')!==card) return null;
      return el.closest('.sw9-line') || (el.closest('.sw9-src') ? 'src' : null);
    }
    function beforeAt(line,e){       // chip đứng ngay SAU điểm thả (dòng có thể xuống hàng)
      for(const x of [...line.querySelectorAll('.sw9-chip')].filter(x=>x!==drag)){
        const r=x.getBoundingClientRect();
        if(e.clientY<r.top || (e.clientY<=r.bottom && e.clientX<r.left+r.width/2)) return x;
      }
      return null;
    }
    function clearHot(){ wrap.querySelectorAll('.sw9-hot').forEach(x=>x.classList.remove('sw9-hot')); }
    function cleanup(){ if(ghost){ ghost.remove(); ghost=null; } if(drag) drag.classList.remove('sw9-dragging'); drag=null; card=null; clearHot(); }
    wrap.addEventListener('pointerdown',e=>{
      const ch=e.target.closest && e.target.closest('.sw9-chip');
      if(locked(ch)) return;
      e.preventDefault(); e.stopPropagation();
      drag=ch; card=ch.closest('.sw9-card'); sx=e.clientX; sy=e.clientY; moved=false;
      try{ wrap.setPointerCapture(e.pointerId); }catch(_){}
    });
    wrap.addEventListener('pointermove',e=>{
      if(!drag) return; e.preventDefault();
      if(!moved){
        if(Math.abs(e.clientX-sx)+Math.abs(e.clientY-sy)<5) return;
        moved=true;
        ghost=drag.cloneNode(true); ghost.classList.add('sw9-ghost'); document.body.appendChild(ghost);
        drag.classList.add('sw9-dragging');
      }
      moveGhost(e); clearHot();
      const t=targetUnder(e); if(t && t!=='src') t.classList.add('sw9-hot');
    });
    wrap.addEventListener('pointerup',e=>{
      if(!drag) return; e.preventDefault();
      const line=card.querySelector('.sw9-line');
      if(!moved){ if(line.contains(drag)) toSrc(drag); else toLine(drag,line,null); }
      else{
        const t=targetUnder(e);
        if(t==='src'){ if(line.contains(drag)) toSrc(drag); }
        else if(t) toLine(drag,t,beforeAt(t,e));
      }
      cleanup();
      try{ mirrorPush(); }catch(_){}
    });
    wrap.addEventListener('pointercancel',()=>cleanup());
  });
}

/* ── cwFocus — trích từ baigiang-crossword.js ── */
function cwFocus(el){
  const g=cwGridOf(el); if(!g) return;
  g.dataset.cx=el.dataset.x; g.dataset.cy=el.dataset.y;
  // Ô chỉ thuộc 1 hướng → tự chuyển hướng cho khớp (gõ xong nhảy đúng chiều của từ).
  if(cwDir(g)==='across' && el.dataset.ac==null && el.dataset.dn!=null) g.dataset.dir='down';
  else if(cwDir(g)==='down' && el.dataset.dn==null && el.dataset.ac!=null) g.dataset.dir='across';
  cwHi(g);
}

/* ── cwClick — trích từ baigiang-crossword.js ── */
function cwClick(el){
  const g=cwGridOf(el); if(!g) return;
  const k=el.dataset.x+','+el.dataset.y;
  if(g.dataset.lastxy===k && el.dataset.ac!=null && el.dataset.dn!=null){
    g.dataset.dir=(cwDir(g)==='across')?'down':'across'; cwHi(g);
  }
  g.dataset.lastxy=k;
}

/* ── cwKey — trích từ baigiang-crossword.js ── */
function cwKey(e,el){
  const g=cwGridOf(el); if(!g) return;
  const x=+el.dataset.x, y=+el.dataset.y, k=e.key;
  if(k==='ArrowLeft'||k==='ArrowRight'){ g.dataset.dir='across'; cwStep(g,x,y,k==='ArrowLeft'?-1:1,0,true); e.preventDefault(); cwHi(g); }
  else if(k==='ArrowUp'||k==='ArrowDown'){ g.dataset.dir='down';  cwStep(g,x,y,0,k==='ArrowUp'?-1:1,true); e.preventDefault(); cwHi(g); }
  else if(k==='Backspace'){
    e.preventDefault();
    if(el.value && !el.readOnly){ el.value=''; return; }
    const d=cwDir(g), p=cwStep(g,x,y, d==='across'?-1:0, d==='across'?0:-1, false);
    if(p && !p.readOnly) p.value='';
  }
  else if(k==='Delete'){ if(!el.readOnly) el.value=''; e.preventDefault(); }
  else if(k===' '){ const d=cwDir(g); cwStep(g,x,y, d==='across'?1:0, d==='across'?0:1, false); e.preventDefault(); }
  else if(k==='Tab'){ /* để trình duyệt tự chuyển ô */ }
}

/* ── cwIn — trích từ baigiang-crossword.js ── */
function cwIn(el){
  el.value=(el.value||'').normalize('NFC').toUpperCase().slice(-1);
  const g=cwGridOf(el); if(!g) return;
  if(el.value){ const d=cwDir(g); cwStep(g,+el.dataset.x,+el.dataset.y, d==='across'?1:0, d==='across'?0:1, false); }
  cwHi(g);
}

/* ── cwGoClue — trích từ baigiang-crossword.js ── */
function cwGoClue(el){
  const sl=el.closest('.sl'), g=sl&&sl.querySelector('.cw-grid'); if(!g) return;
  const m=/^(ac|dn)-(\d+)$/.exec(el.dataset.k||''); if(!m) return;
  g.dataset.dir=(m[1]==='ac')?'across':'down';
  const list=g.querySelectorAll('.cw-in[data-'+m[1]+'="'+m[2]+'"]');
  if(list.length){ list[0].focus(); if(list[0].select) list[0].select(); }
}

/* ── cwGridOf — trích từ baigiang-crossword.js ── */
function cwGridOf(el){ return el.closest('.cw-grid'); }

/* ── cwHi — trích từ baigiang-crossword.js ── */
function cwHi(g){
  g.querySelectorAll('.cw-cell.cw-hl,.cw-cell.cw-cur').forEach(c=>c.classList.remove('cw-hl','cw-cur'));
  const sl=g.closest('.sl');
  if(sl) sl.querySelectorAll('.cw-clue.cw-clue-on').forEach(c=>c.classList.remove('cw-clue-on'));
  if(g.dataset.cx==null) return;
  const el=cwAt(g,g.dataset.cx,g.dataset.cy); if(!el) return;
  const key=cwDir(g)==='across'?'ac':'dn', id=el.dataset[key];
  if(id!=null){
    g.querySelectorAll('.cw-in[data-'+key+'="'+id+'"]').forEach(i=>i.parentElement.classList.add('cw-hl'));
    const cl=sl&&sl.querySelector('.cw-clue[data-k="'+key+'-'+id+'"]');
    if(cl){ cl.classList.add('cw-clue-on'); if(cl.scrollIntoView) cl.scrollIntoView({block:'nearest'}); }
  }
  el.parentElement.classList.add('cw-cur');
}

/* ── cwDir — trích từ baigiang-crossword.js ── */
function cwDir(g){ return g.dataset.dir==='down'?'down':'across'; }

/* ── cwStep — trích từ baigiang-crossword.js ── */
function cwStep(g,x,y,dx,dy,scan){
  let nx=x+dx, ny=y+dy;
  for(let i=0;i<64;i++){
    if(nx<0||ny<0) return null;
    const t=cwAt(g,nx,ny);
    if(t){ t.focus(); if(t.select) t.select(); return t; }
    if(!scan) return null;
    nx+=dx; ny+=dy;
    if(!dx && !dy) return null;
  }
  return null;
}

/* ── cwAt — trích từ baigiang-crossword.js ── */
function cwAt(g,x,y){ return g.querySelector('.cw-in[data-x="'+x+'"][data-y="'+y+'"]'); }
