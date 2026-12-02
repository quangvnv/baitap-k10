/* Tab "Đám mây từ" — xem lại kết quả các phiên Mentimeter (CLAUDE.md §41.38, 02/12/2026).
   RLS: GV chỉ thấy phiên CỦA MÌNH, admin thấy hết. Học viên không chạm trang này.
   Thuật toán xếp từ CHÉP từ src/renderer/js/baigiang-may-tu.js (mtyGom/mtyXep) — sửa bên đó
   thì sửa cả đây cho đám mây giống trên slide. */
(function () {
  const G = () => window.WebGV;
  const MAU = ['#1A6FBF', '#2E8B57', '#7B4FB0', '#D4740A', '#C2185B', '#00838F', '#5D6D7E', '#8E5A2B'];
  let DS = [], CUR = null, TU = [];

  function gom(rows) {
    const m = new Map(); let nguoi = 0;
    (rows || []).forEach(r => {
      nguoi++; const seen = new Set();
      (r.tu || []).forEach(t => {
        const goc = String(t || '').normalize('NFC').replace(/\s+/g, ' ').trim(); if (!goc) return;
        const k = goc.toLocaleLowerCase('vi'); if (seen.has(k)) return; seen.add(k);
        const o = m.get(k); if (o) o.n++; else m.set(k, { k, t: goc, n: 1 });
      });
    });
    return { tu: [...m.values()].sort((a, b) => b.n - a.n || a.k.localeCompare(b.k, 'vi')), nguoi };
  }
  function xep(items, W, H, doRong) {
    if (!items.length) return [];
    const ds = items.slice(), max = ds[0].n, min = ds[ds.length - 1].n;
    const tron = n => (max === min ? 0.6 : (n - min) / (max - min));
    let scale = Math.min(3, (H * 0.34) / 62), kq = [];
    for (let lan = 0; lan < 24; lan++, scale *= 0.9) {
      kq = []; let du = true;
      for (const it of ds) {
        const fs = Math.max(11, Math.round((16 + 46 * Math.sqrt(tron(it.n))) * scale));
        const w = doRong(it.t, fs) + fs * 0.4, h = fs * 1.22;
        let o = null;
        for (let i = 0; i < 4000; i++) {
          const a = i * 0.28, r = 1.4 * a; if (r > Math.max(W, H)) break;
          const x = W / 2 + r * Math.cos(a) * (W / H) - w / 2, y = H / 2 + r * Math.sin(a) - h / 2;
          if (x < 0 || y < 0 || x + w > W || y + h > H) continue;
          if (kq.some(p => x < p.x + p.w && x + w > p.x && y < p.y + p.h && y + h > p.y)) continue;
          o = { x, y, w, h }; break;
        }
        if (!o) { du = false; break; }
        kq.push(Object.assign({ fs }, it, o));
      }
      if (du) return kq;
    }
    return kq;
  }
  const mau = k => { let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return MAU[h % MAU.length]; };
  const ngay = s => { try { return new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Bangkok', hour12: false }).replace(',', ''); } catch { return s || ''; } };

  function veCloud() {
    const cv = G().$('mtCv'); if (!cv) return;
    const box = cv.parentElement, W = Math.max(300, box.clientWidth), H = Math.max(240, box.clientHeight);
    const dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
    const fam = getComputedStyle(document.body).fontFamily;
    if (!TU.length) { c.fillStyle = '#9aa4ae'; c.font = '15px ' + fam; c.textAlign = 'center'; c.fillText('Chưa có câu trả lời nào', W / 2, H / 2); return; }
    const kq = xep(TU, W, H, (t, fs) => { c.font = '600 ' + fs + 'px ' + fam; return c.measureText(t).width; });
    c.textAlign = 'center'; c.textBaseline = 'middle';
    kq.forEach(p => { c.font = '600 ' + p.fs + 'px ' + fam; c.fillStyle = mau(p.k); c.fillText(p.t, p.x + p.w / 2, p.y + p.h / 2); });
  }

  async function taiDS() {
    const { api, $, esc } = G();
    $('mtBody').innerHTML = '<tr><td colspan="7" class="giua mo-nhat">Đang tải…</td></tr>';
    try {
      DS = await api('/rest/v1/may_tu?select=id,ma,cau_hoi,so_tu,mo,co_dinh,tao_luc,gv,may_tu_gui(count)&order=tao_luc.desc') || [];
    } catch (e) { $('mtBody').innerHTML = `<tr><td colspan="7" class="giua">${esc(e.message)}</td></tr>`; return; }
    if (!DS.length) { $('mtBody').innerHTML = '<tr><td colspan="7" class="giua mo-nhat">Chưa có phiên đám mây từ nào</td></tr>'; return; }
    $('mtBody').innerHTML = DS.map((p, i) => {
      const n = (p.may_tu_gui && p.may_tu_gui[0] && p.may_tu_gui[0].count) || 0;
      return `<tr data-id="${p.id}" class="dong-bam">
        <td class="giua">${i + 1}</td><td class="giua ma">${esc(p.ma)}</td>
        <td class="giua">${esc(ngay(p.tao_luc))}</td><td class="giua">${n}</td>
        <td class="giua">${p.mo ? 'Đang nhận' : 'Đã đóng'}${p.co_dinh ? ' · mã cố định' : ''}</td>
        <td>${esc(p.cau_hoi || '(không có câu hỏi)')}</td>
        <td class="giua"><button class="bt bt-do mt-xoa" type="button" title="Xoá phiên">Xoá</button></td></tr>`;
    }).join('');
  }

  async function moChiTiet(id) {
    const { api, $, hien, esc } = G();
    CUR = DS.find(p => p.id === id); if (!CUR) return;
    hien('manMT', false); hien('manMTct', true);
    $('mtTieuDe').textContent = 'Phiên ' + CUR.ma + ' · ' + ngay(CUR.tao_luc);
    $('mtCauHoi').textContent = CUR.cau_hoi || '';
    $('mtXoaTL').classList.toggle('an', !CUR.co_dinh);
    let rows = [];
    try { rows = await api('/rest/v1/may_tu_gui?select=tu&may_tu_id=eq.' + id) || []; } catch (e) { G().bao(e.message, 'loi'); }
    const g = gom(rows); TU = g.tu;
    $('mtTom').textContent = g.nguoi + ' người đã gửi · ' + TU.length + ' từ khác nhau';
    $('mtTuBody').innerHTML = TU.length ? TU.map((o, i) => `<tr><td class="giua">${i + 1}</td><td>${esc(o.t)}</td><td class="giua">${o.n}</td></tr>`).join('')
      : '<tr><td colspan="3" class="giua mo-nhat">—</td></tr>';
    requestAnimationFrame(veCloud);
  }

  async function xoaPhien(id) {
    const p = DS.find(x => x.id === id); if (!p) return;
    if (!confirm('Xoá phiên ' + p.ma + ' cùng mọi câu trả lời? Không hoàn tác được.' + (p.co_dinh ? '\n(Đây là mã cố định đang gắn với một slide — slide sẽ tự tạo phiên mới khi trình chiếu.)' : ''))) return;
    try { await G().api('/rest/v1/may_tu?id=eq.' + id, { method: 'DELETE' }); G().bao('Đã xoá phiên ' + p.ma, 'ok'); }
    catch (e) { G().bao(e.message, 'loi'); }
    await mo();
  }

  async function mo() {
    const { hien } = G();
    hien('manMTct', false); hien('manMT', true);
    await taiDS();
  }

  function gan() {
    const { $ } = G();
    $('mtBody').addEventListener('click', e => {
      const tr = e.target.closest('tr[data-id]'); if (!tr) return;
      if (e.target.closest('.mt-xoa')) xoaPhien(tr.dataset.id); else moChiTiet(tr.dataset.id);
    });
    $('mtMoi').addEventListener('click', taiDS);
    $('mtLui').addEventListener('click', mo);
    $('mtXoaCt').addEventListener('click', () => CUR && xoaPhien(CUR.id));
    $('mtXoaTL').addEventListener('click', async () => {
      if (!CUR || !confirm('Xoá mọi câu trả lời của phiên ' + CUR.ma + ' (giữ mã)?')) return;
      try { await G().api('/rest/v1/may_tu_gui?may_tu_id=eq.' + CUR.id, { method: 'DELETE' }); await moChiTiet(CUR.id); }
      catch (e) { G().bao(e.message, 'loi'); }
    });
    $('mtPng').addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = $('mtCv').toDataURL('image/png'); a.download = 'dam-may-tu-' + (CUR ? CUR.ma : '') + '.png'; a.click();
    });
    window.addEventListener('resize', () => { if (!$('manMTct').classList.contains('an')) veCloud(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', gan); else gan();
  window.MayTu = { mo, _gom: gom, _xep: xep };
})();
