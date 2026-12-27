/* ══════════════════════════════════════════════════════════════════════════════════════════════
   BẢNG THEO DÕI CỦA CÁN BỘ, GIẢNG VIÊN (§41)
   ──────────────────────────────────────────────────────────────────────────────────────────────
   Trang này đăng nhập bằng tài khoản CB/GV rồi đọc THẲNG bảng qua REST — khác hẳn trang học viên
   (chỉ gọi Edge Function, không chạm bảng nào). RLS lo phần phân quyền: GV thấy phiên của mình,
   admin thấy toàn Khoa (web/sql/01-schema.sql).

   ⚠ FILE NÀY GIỮ PHIÊN ĐĂNG NHẬP CHO CẢ TRANG. `admin.js` (tab Tài khoản) nạp SAU và dùng lại
     `window.WebGV` — KHÔNG khai lại TOKEN/api/$/esc… ở đó. Hai file cùng khai `const TOKEN` ở
     cấp cao nhất sẽ ném SyntaxError "Identifier has already been declared" và CẢ TRANG chết.

   ⚠ VÌ SAO HỎI LẠI MỖI 4 GIÂY, KHÔNG DÙNG REALTIME WEBSOCKET:
     Realtime của Supabase đi qua giao thức Phoenix Channels — tự viết thì rối, mà nạp supabase-js
     từ CDN lại thêm một phụ thuộc mạng ngoài cho trang vốn phải mở được ở lớp học có mạng yếu.
     Lớp 30 học viên, dashboard mở ~45 phút ⇒ ~700 lời gọi, nằm sâu trong hạn mức miễn phí.
     Độ trễ 4 giây là không đáng kể khi GV đang đứng lớp. Muốn đổi sang Realtime sau này thì chỉ
     phải thay hàm `batNhip()`, phần vẽ bảng không đụng tới.

   ⚠ KHÔNG có họ tên học viên ở đây (§41.3) — CSDL chỉ lưu mã định danh. Đây là chủ ý.
   ══════════════════════════════════════════════════════════════════════════════════════════════ */
'use strict';

const KHOA_TOKEN = 'gv_token', KHOA_EMAIL = 'gv_email';
const NHIP_MS = 4000;

let TOKEN = null, TOI = null;
let PHIEN_HIEN = null;      // phiên đang xem chi tiết
let NHIP = null;            // id setInterval
let TAB = 'phien';          // tab đang mở: 'phien' | 'theodoi' | 'taikhoan' | 'dungluong'

const $ = (id) => document.getElementById(id);

/* ── CHẾ ĐỘ CHIẾU (§41.32) ─ gv.html?chieu=<mã phiên> ──────────────────────────────────────
   App mở trang này trong cửa sổ "Tiến độ lớp" để GV chiếu cho CẢ LỚP xem ai đã vào / đã nộp.
   Chỉ còn phần nội dung chi tiết phiên (4 thẻ + bảng học viên), BỎ thanh trên, hàng tab và mọi
   nút thao tác — CSS `body.chieu` ở gv.css. Esc = đóng cửa sổ. */
const CHIEU = (new URLSearchParams(location.search).get('chieu') || '').replace(/\D/g, '');
if (CHIEU) {
  document.body.classList.add('chieu');
  // Popup QR đang mở thì Esc chỉ đóng popup (listener cuối file lo), không đóng cửa sổ.
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.getElementById('hopQR').classList.contains('an')) window.close();
  });
}
const hien = (id, on) => $(id).classList.toggle('an', !on);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let bTimer = null;
function bao(chu, loai) {
  const b = $('banner');
  b.textContent = chu;
  b.className = 'banner' + (loai ? ' banner--' + loai : '');
  clearTimeout(bTimer);
  bTimer = setTimeout(() => b.classList.add('an'), 3500);
}

/* ── REST ────────────────────────────────────────────────────────────────────────────────── */
async function api(duong, tuyChon = {}) {
  const h = { apikey: CAU_HINH.anonKey, 'content-type': 'application/json', ...(tuyChon.headers || {}) };
  if (TOKEN) h.Authorization = 'Bearer ' + TOKEN;
  const r = await fetch(CAU_HINH.url + duong, { ...tuyChon, headers: h });
  const chu = await r.text();
  let kq = null;
  try { kq = chu ? JSON.parse(chu) : null; } catch { kq = chu; }
  if (!r.ok) throw new Error((kq && (kq.loi || kq.message || kq.error_description || kq.msg)) || ('Lỗi ' + r.status));
  return kq;
}

/* Tải ĐỦ lượt làm của nhiều phiên. Máy chủ cắt mỗi lời gọi ở 1.000 dòng mà KHÔNG báo lỗi ⇒ tải một
   lần thì phiên rơi vào phần bị cắt hiện "0 bài nộp" dù cả lớp đã nộp (§41.41).
   Đi tiếp từ `id` cuối cùng, dừng khi trang RỖNG (đừng so với cỡ trang: máy chủ có thể đặt trần
   thấp hơn). Chia nhóm phiên để địa chỉ không quá dài. Lỗi giữa chừng thì NÉM, không trả nửa vời. */
async function taiLuot(cot, idPhien) {
  const kq = [];
  for (let i = 0; i < idPhien.length; i += 100) {
    const goc = '/rest/v1/luot?select=id,' + cot + '&phien_id=in.(' + idPhien.slice(i, i + 100).join(',') + ')'
      + '&order=id.asc&limit=1000';
    let cuoi = '';
    for (;;) {
      const trang = await api(goc + (cuoi ? '&id=gt.' + cuoi : ''));
      if (!trang.length) break;
      for (const l of trang) kq.push(l);
      cuoi = trang[trang.length - 1].id;
    }
  }
  return kq;
}

/* Mặt tiền dùng chung cho admin.js + gv-theo-doi.js — đừng để tab khác tự dựng lại phiên đăng
   nhập. `moPhien` để tab "Theo dõi lớp" bấm tiêu đề cột là nhảy sang chi tiết phiên đó. */
/* Xoá file trong kho media bt-media (ảnh/audio của bài tập, §41.34). `ten` = tên đầy đủ trong
   bucket do máy chủ trả về (xoa_phien / don_bai_tap / media_mo_coi) — Supabase chặn xoá tệp bằng
   SQL nên phải đi Storage API. Trả số file đã xoá; LỖI thì trả -1 chứ không ném: dữ liệu CSDL đã
   xoá xong rồi, file sót lại vẫn dọn được ở tab Dung lượng ("file không còn bài tập"). */
async function xoaTep(ten) {
  const ds = (ten || []).filter(Boolean);
  if (!ds.length) return 0;
  let so = 0;
  try {
    for (let i = 0; i < ds.length; i += 500) {
      const kq = await api('/storage/v1/object/bt-media', {
        method: 'DELETE', body: JSON.stringify({ prefixes: ds.slice(i, i + 500) }),
      });
      so += Array.isArray(kq) ? kq.length : 0;
    }
  } catch (e) { return -1; }
  return so;
}

window.WebGV = { api, taiLuot, bao, esc, $, hien, toi: () => TOI, moPhien, veChiTiet, xoaTep };

/* Màn chữa bài quay về chi tiết phiên — phải BẬT LẠI nhịp hỏi máy chủ, nếu không bảng đứng
   im mà nhìn vẫn như đang chạy. */
function veChiTiet() {
  hien('manCB', false); hien('manCT', true);
  if (PHIEN_HIEN) { lamMoi(); batNhip(); }
}

/* ⚠ Tên bài phải TRUYỀN VÀO: join `bai_tap(ten)` trả NULL với bài của GV khác (policy `bt_doc`
   chỉ cho chủ bài + bài đã chia sẻ đọc). Tab Theo dõi lấy tên từ view `v_phien_bang` (§41.22). */
async function moPhien(id, tenBai, soCau) {
  try {
    const r = await api('/rest/v1/phien?select=*,bai_tap(ten,so_cau,chu_gv)&id=eq.' + id);
    if (!r || !r.length) { bao('Không mở được phiên này.', 'nhac'); return; }
    const p = r[0];
    if (!p.bai_tap) p.bai_tap = { ten: tenBai || '—', so_cau: soCau || 0 };
    await doiTab('phien');
    await moChiTiet(p);
  } catch (e) { bao(e.message, 'nhac'); }
}

/* ── Đăng nhập ───────────────────────────────────────────────────────────────────────────── */
$('oEmail').value = localStorage.getItem(KHOA_EMAIL) || '';
$('btVao').addEventListener('click', vao);
$('oMk').addEventListener('keydown', e => { if (e.key === 'Enter') vao(); });

async function vao() {
  const email = $('oEmail').value.trim(), mk = $('oMk').value;
  $('vaoLoi').textContent = '';
  $('btVao').disabled = true; $('btVao').textContent = 'Đang vào…';
  try {
    const kq = await api('/auth/v1/token?grant_type=password', {
      method: 'POST', body: JSON.stringify({ email, password: mk }),
    });
    TOKEN = kq.access_token;
    try { localStorage.setItem(KHOA_TOKEN, TOKEN); localStorage.setItem(KHOA_EMAIL, email); } catch { }
    await sauDangNhap(email);
  } catch (e) {
    $('vaoLoi').textContent = e.message;
  } finally {
    $('btVao').disabled = false; $('btVao').textContent = 'Đăng nhập';
  }
}

async function sauDangNhap(email) {
  /* ⚠ PHẢI lọc theo id của chính mình: tài khoản quản trị đọc được MỌI dòng nguoi_dung (nd_doc_minh
     cho admin thấy hết) ⇒ `limit=1` trần có thể trả về NGƯỜI KHÁC, làm sai vai trò/chủ phiên. */
  let uid = '';
  try { uid = JSON.parse(atob(TOKEN.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub || ''; } catch { }
  const nd = await api('/rest/v1/nguoi_dung?select=id,vai_tro,ten,viet_tat'
    + (uid ? '&id=eq.' + uid : '') + '&limit=1');
  if (!nd || !nd.length) {
    // Có tài khoản đăng nhập nhưng chưa có bản ghi phân quyền ⇒ RLS chặn hết. Báo rõ, đừng để
    // GV nhìn bảng trống rồi tưởng chưa có phiên nào.
    TOKEN = null;
    $('vaoLoi').textContent = 'Tài khoản chưa được cấp quyền. Nhờ cán bộ quản trị thêm vào bảng nguoi_dung.';
    return;
  }
  TOI = nd[0];
  const laAdmin = TOI.vai_tro === 'admin';
  $('chipTen').textContent = TOI.ten || email;
  $('chipVai').textContent = laAdmin ? 'CB' : 'GV';
  $('chipVai').className = 'badge ' + (laAdmin ? 'cb' : 'gv');
  // Tab Tài khoản do VAI TRÒ trong CSDL quyết định (§41.14), không phải công tắc giao diện.
  $('tabTaiKhoan').classList.toggle('an', !laAdmin);
  $('tabDungLuong').classList.toggle('an', !laAdmin);   // §41.23 — chỉ CB

  hien('manVao', false);
  if (CHIEU) { await moChieu(); return; }
  hien('thanhTren', true);
  hien('thanhTab', true);

  // admin.html cũ chuyển hướng sang gv.html#taikhoan ⇒ mở thẳng tab đó nếu có quyền.
  const muon = location.hash.slice(1);
  const moDuoc = muon === 'theodoi' || muon === 'maytu' || ((muon === 'taikhoan' || muon === 'dungluong') && laAdmin);
  await doiTab(moDuoc ? muon : 'phien');
  // Chấm đỏ trên nút tab Dung lượng khi có hạn mức ≥80% — chạy nền, không chặn việc vào trang.
  if (laAdmin && window.DungLuong && muon !== 'dungluong') window.DungLuong.kiemNen();
}

/* Chế độ chiếu: tìm phiên theo MÃ rồi vào thẳng màn chi tiết. RLS chỉ cho GV đọc phiên CỦA MÌNH
   (admin đọc hết) ⇒ không thấy phiên thì báo rõ, đừng để bảng trống như "chưa ai vào". */
async function moChieu() {
  TAB = 'phien';
  let ds = [];
  try { ds = await api('/rest/v1/phien?select=*,bai_tap(ten,so_cau,chu_gv)&ma_phien=eq.' + CHIEU + '&limit=1'); }
  catch (e) { ds = []; bao(e.message, 'nhac'); }
  const cacPhien = await phienCuaBai(ds[0]);
  const theoSlide = chonTheoSlide(cacPhien);
  if (theoSlide && (!ds[0] || theoSlide.ma_phien !== ds[0].ma_phien)) ds = [theoSlide];
  if (!ds || !ds.length) {
    hien('manCT', true);
    $('ctMa').textContent = CHIEU;
    veDaiQR(cacPhien);
    $('ctBody').innerHTML = '<tr><td colspan="6" class="giua mo-nhat" style="padding:24px">'
      + 'Không thấy phiên ' + esc(CHIEU) + ' — phiên đã bị xoá, hoặc do tài khoản khác mở. '
      + 'Đăng nhập đúng tài khoản đã đẩy bài lên web.</td></tr>';
    return;
  }
  await moChiTiet(ds[0]);
  veDaiQR(cacPhien);
}

/* ── Dải mã QR các phiên của bài giảng (chế độ chiếu) ───────────────────────────────────────
   Supabase không lưu id bài giảng ⇒ gom 2 nguồn: (1) các mã app đã nhớ cho bài này (`?ds=`),
   (2) phiên có bài tập mang TÊN bài giảng (`?bai=`, hoặc tên bài tập của phiên đang mở) — đúng
   tên, hoặc tên + " (slide …)" khi đẩy một phần. Nguồn 2 bắt cả phiên mở trước khi app nhớ danh
   sách. RLS lo phân quyền: GV chỉ thấy phiên của mình. Bấm thẻ = chuyển sang theo dõi phiên đó;
   bấm lại thẻ đang chọn = phóng to mã QR để chiếu. */
let DAI_PHIEN = [];
/* `?sl=<n>` = slide đang chiếu trong app (1-based) ⇒ chọn phiên đã đẩy slide đó, đọc từ đuôi tên bài
   tập "(slide 1-3, 5)" mà app gắn khi đẩy một phần (phiên đẩy CẢ bài không có đuôi = chứa mọi slide).
   Nhiều phiên cùng chứa ⇒ phiên đẩy ÍT slide nhất, hoà thì mở muộn hơn. Không phiên nào chứa ⇒
   phiên của slide gần nhất PHÍA TRƯỚC. Không có gì ⇒ null (giữ phiên app gửi). Dữ liệu nằm trên
   máy chủ nên chạy được cả với phiên đẩy trước khi app biết nhớ phiên theo slide. */
function slideCuaPhien(p) {
  const t = (p && p.bai_tap && p.bai_tap.ten) || '';
  const m = t.match(/\(slide ([^)]*)\)$/);
  if (!m) return null;                               // đẩy cả bài
  const out = [];
  m[1].split(',').forEach(x => {
    const r = x.trim().match(/^(\d+)(?:-(\d+))?$/);
    if (!r) return;
    const a = +r[1], b = r[2] ? +r[2] : a;
    for (let i = a; i <= b && i - a < 500; i++) out.push(i);
  });
  return out.length ? out : null;
}
function chonTheoSlide(ds) {
  const q = new URLSearchParams(location.search);
  const sl = parseInt(q.get('sl'), 10);
  if (q.get('chac') === '1') return null;            // app đã biết phiên nào chứa slide này (dữ liệu cục bộ chính xác hơn tên bài tập)
  if (!(sl > 0) || !ds || !ds.length) return null;
  const moi = (a, b) => String(b.mo_luc).localeCompare(String(a.mo_luc));
  const chua = ds.map(p => ({ p, s: slideCuaPhien(p) }));
  const trung = chua.filter(x => !x.s || x.s.includes(sl))
    .sort((a, b) => (a.s ? a.s.length : 1e9) - (b.s ? b.s.length : 1e9) || moi(a.p, b.p));
  // Phiên app gửi sang cũng chứa slide này (kể cả phiên không có đuôi "(slide …)") ⇒ GIỮ, đừng đổi
  // sang phiên mở muộn hơn — không thì mọi phiên đặt tên tay đều thua phiên đẩy cuối cùng.
  const giu = trung.find(x => x.p.ma_phien === q.get('chieu'));
  if (giu) return giu.p;
  if (trung.length) return trung[0].p;
  let tot = null, d0 = 1e9;
  chua.forEach(x => (x.s || []).forEach(j => {
    const d = sl - j;
    if (d > 0 && (d < d0 || (d === d0 && x.s.length < tot.s.length))) { tot = x; d0 = d; }
  }));
  return tot ? tot.p : null;
}
async function phienCuaBai(pHien) {
  const q = new URLSearchParams(location.search);
  const ma = (q.get('ds') || '').split(',').map(x => x.replace(/\D/g, '')).filter(x => /^\d{6}$/.test(x));
  const ten = (q.get('bai') || (pHien && pHien.bai_tap ? pHien.bai_tap.ten.replace(/ \(slide [^)]*\)$/, '') : '')).trim();
  const SEL = '/rest/v1/phien?select=*,bai_tap!inner(ten,so_cau,chu_gv)';
  const goi = [];
  if (ma.length) goi.push(api(SEL + '&ma_phien=in.(' + ma.join(',') + ')').catch(() => []));
  if (ten) {
    const mau = ten.replace(/[*%]/g, '_');         // ký tự đại diện của LIKE → "_" (1 ký tự bất kỳ); lọc chính xác ở dưới
    goi.push(api(SEL + '&bai_tap.ten=like.' + encodeURIComponent(mau + '*')).then(r => (r || []).filter(p => {
      const t = p.bai_tap.ten;
      return t === ten || t.startsWith(ten + ' (slide ');
    })).catch(() => []));
  }
  const gop = {};
  (await Promise.all(goi)).flat().forEach(p => { if (p && p.ma_phien) gop[p.ma_phien] = p; });
  if (pHien) gop[pHien.ma_phien] = pHien;
  // Theo thời gian mở: phiên cũ nhất bên trái, mới dần sang phải
  return Object.values(gop).sort((a, b) => String(a.mo_luc).localeCompare(String(b.mo_luc)));
}

function veDaiQR(ds) {
  DAI_PHIEN = ds || [];
  const el = $('ctDS');
  if (!CHIEU || DAI_PHIEN.length < 1) { hien('ctDS', false); el.innerHTML = ''; return; }
  const ngay = (t) => { const d = new Date(t); return isNaN(d) ? '' : ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2); };
  el.innerHTML = DAI_PHIEN.map((p, i) => {
    const dang = PHIEN_HIEN && PHIEN_HIEN.ma_phien === p.ma_phien;
    const mo = p.trang_thai === 'mo';
    const tenBai = p.bai_tap ? p.bai_tap.ten : '';
    const phan = (tenBai.match(/\((slide [^)]*)\)$/) || [])[1] || '';
    // Thẻ = chọn phiên để theo dõi; nút QR = phóng to mã QR của CHÍNH phiên đó (không vẽ QR nhỏ —
    // nhiều mã cùng hiện thì học viên quét nhầm).
    return '<div role="button" tabindex="0" class="ct-qr' + (dang ? ' dang' : '') + (mo ? '' : ' dong')
      + '" data-i="' + i + '" title="' + esc(tenBai + ' · ' + p.ma_lop + ' — bấm để theo dõi phiên này') + '">'
      + '<span class="ct-qr-chu"><b>' + esc(p.ma_phien) + '</b>'
      + '<small>' + esc(p.ma_lop) + (phan ? ' · ' + esc(phan) : '') + '</small>'
      + '<small>' + esc(ngay(p.mo_luc)) + (mo ? '' : ' · đã đóng') + '</small></span>'
      + '<button type="button" class="ct-qr-nut" data-qr="' + i + '"' + (mo ? '' : ' disabled')
      + ' title="' + (mo ? 'Hiện mã QR của phiên này' : 'Phiên đã đóng') + '">QR</button>'
      + '</div>';
  }).join('');
  hien('ctDS', true);
}

$('ctDS').addEventListener('click', async (e) => {
  const q = e.target.closest('.ct-qr-nut');
  if (q) { const p = DAI_PHIEN[+q.dataset.qr]; if (p) moQR(p); return; }
  const b = e.target.closest('.ct-qr');
  if (!b) return;
  const p = DAI_PHIEN[+b.dataset.i];
  if (!p || (PHIEN_HIEN && PHIEN_HIEN.ma_phien === p.ma_phien)) return;
  await moChiTiet(p);
  veDaiQR(DAI_PHIEN);
});

$('btRa').addEventListener('click', () => {
  TOKEN = null; TOI = null; PHIEN_HIEN = null;
  try { localStorage.removeItem(KHOA_TOKEN); } catch { }
  dungNhip();
  ['manDS', 'manCT', 'manCB', 'manTD', 'manHV', 'manTK', 'manDL', 'manMT', 'manMTct', 'thanhTren', 'thanhTab'].forEach(id => hien(id, false));
  hien('manVao', true);
  $('oMk').value = '';
  location.hash = '';
});

/* ── Chuyển tab ──────────────────────────────────────────────────────────────────────────── */
document.querySelectorAll('.pill[data-tab]').forEach(b => {
  b.addEventListener('click', () => doiTab(b.dataset.tab));
});

async function doiTab(ten) {
  TAB = ten;
  document.querySelectorAll('.pill[data-tab]').forEach(b => b.classList.toggle('dang', b.dataset.tab === ten));
  location.hash = ten === 'phien' ? '' : '#' + ten;
  // Rời tab Phiên thì THÔI hỏi lại máy chủ — 2 tab kia là màn xem tổng kết, không cần nhịp.
  if (ten !== 'phien') dungNhip();
  ['manDS', 'manCT', 'manCB', 'manTD', 'manHV', 'manTK', 'manDL', 'manMT', 'manMTct'].forEach(id => hien(id, false));
  if (ten === 'taikhoan') { hien('manTK', true); if (window.QuanTri) await window.QuanTri.mo(); return; }
  if (ten === 'dungluong') { hien('manDL', true); if (window.DungLuong) await window.DungLuong.mo(); return; }
  if (ten === 'maytu') { if (window.MayTu) await window.MayTu.mo(); return; }
  if (ten === 'theodoi') { if (window.TheoDoi) await window.TheoDoi.mo(); return; }
  await veDS();
}

/* ── Danh sách phiên ─────────────────────────────────────────────────────────────────────── */
$('locTT').addEventListener('change', veDS);

/* Bộ lọc Giảng viên (chỉ CB) + Lớp — lọc phía máy trên danh sách đã tải.
   Bộ lọc nào CHỌN TRƯỚC thì chiếm ưu thế: danh sách lựa chọn của nó luôn đầy đủ,
   bộ lọc chọn sau chỉ còn giá trị liên quan tới lựa chọn trước. */
let DS_CACHE = { ds: [], theoPhien: {}, tenGv: {}, laAdmin: false };
let LOC_THU_TU = [];                       // khoá bộ lọc đã chọn, theo thứ tự chọn
const LOC = {
  gv:  { el: 'locGv',  lay: p => p.gv || '',     tatCa: 'Tất cả giảng viên' },
  lop: { el: 'locLop', lay: p => p.ma_lop || '', tatCa: 'Tất cả lớp' },
};
['gv', 'lop'].forEach(k => $(LOC[k].el).addEventListener('change', () => {
  // Đổi giá trị vẫn GIỮ chỗ ưu tiên; về "Tất cả" mới mất chỗ
  if (!$(LOC[k].el).value) LOC_THU_TU = LOC_THU_TU.filter(x => x !== k);
  else if (!LOC_THU_TU.includes(k)) LOC_THU_TU.push(k);
  veBangDS();
}));

function locKhop(p, khoa) {
  return khoa.every(k => LOC[k].lay(p) === $(LOC[k].el).value);
}

/* Dựng lại lựa chọn của từng bộ lọc. Đã chọn: chỉ chịu ảnh hưởng của bộ lọc chọn TRƯỚC nó.
   Chưa chọn: chịu ảnh hưởng của mọi bộ lọc đang chọn. Giá trị đang chọn ra ngoài phạm vi → bỏ. */
function dungLoc() {
  const { ds, tenGv, laAdmin } = DS_CACHE;
  const dsKhoa = laAdmin ? ['gv', 'lop'] : ['lop'];
  // Chốt lại thứ tự: duyệt lần lượt, cái nào hết hợp lệ thì bỏ khỏi thứ tự
  LOC_THU_TU = LOC_THU_TU.filter(k => dsKhoa.includes(k) && $(LOC[k].el).value);
  let doi = true;
  while (doi) {
    doi = false;
    for (const k of dsKhoa) {
      const vt = LOC_THU_TU.indexOf(k);
      const truoc = vt >= 0 ? LOC_THU_TU.slice(0, vt) : LOC_THU_TU.slice();
      const giaTri = [...new Set(ds.filter(p => locKhop(p, truoc)).map(LOC[k].lay).filter(Boolean))];
      const nhan = v => k === 'gv' ? ((tenGv[v] && (tenGv[v].ten || tenGv[v].viet_tat)) || '(không rõ)') : v;
      giaTri.sort((x, y) => nhan(x).localeCompare(nhan(y), 'vi', { numeric: true }));
      const sel = $(LOC[k].el), cu = sel.value;
      sel.innerHTML = '<option value="">' + LOC[k].tatCa + '</option>'
        + giaTri.map(v => '<option value="' + esc(v) + '">' + esc(nhan(v)) + '</option>').join('');
      if (cu && giaTri.includes(cu)) sel.value = cu;
      else if (cu) { sel.value = ''; LOC_THU_TU = LOC_THU_TU.filter(x => x !== k); doi = true; }
    }
  }
  hien('locGv', laAdmin);
}

async function veDS() {
  dungNhip();
  PHIEN_HIEN = null;
  hien('manCT', false); hien('manCB', false); hien('manDS', true);
  const loc = $('locTT').value;
  let ds = [];
  try {
    ds = await api('/rest/v1/phien?select=*,bai_tap(ten,so_cau,chu_gv)&order=mo_luc.desc'
      + (loc ? '&trang_thai=eq.' + loc : ''));
  } catch (e) { bao(e.message, 'nhac'); return; }

  // Đếm bài nộp + điểm trung bình cho từng phiên (lọc phía máy)
  let luot = [], luotLoi = false;
  if (ds.length) {
    try { luot = await taiLuot('phien_id,ma_hv,diem,nop_luc', ds.map(p => p.id)); }
    catch (e) { luotLoi = true; bao('Không tải được số bài nộp và điểm: ' + e.message, 'nhac'); }
  }
  const theoPhien = {};
  luot.filter(l => l.nop_luc).forEach(l => {
    const t = theoPhien[l.phien_id] || (theoPhien[l.phien_id] = { hv: {}, tong: 0 });
    // §41.9: điểm chính thức = LƯỢT CAO NHẤT của mỗi học viên
    if (t.hv[l.ma_hv] == null || l.diem > t.hv[l.ma_hv]) t.hv[l.ma_hv] = l.diem;
  });

  /* Cột "Giảng viên" CHỈ cho quản trị (§41.22 — GV chỉ thấy phiên của mình nên cột thừa).
     Tên lấy từ nguoi_dung; RLS chỉ cho admin đọc hết bảng này. */
  const laAdmin = !!(TOI && TOI.vai_tro === 'admin');
  let tenGv = {};
  if (laAdmin && ds.length) {
    try {
      (await api('/rest/v1/nguoi_dung?select=id,ten,viet_tat')).forEach(n => { tenGv[n.id] = n; });
    } catch { tenGv = {}; }
  }
  DS_CACHE = { ds, theoPhien, tenGv, laAdmin, luotLoi };
  veBangDS();
}

function ngayMo(t) {
  const d = new Date(t); if (isNaN(d)) return '';
  const h = (n) => ('0' + n).slice(-2);
  return h(d.getDate()) + '/' + h(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + h(d.getHours()) + ':' + h(d.getMinutes());
}

function veBangDS() {
  const { theoPhien, tenGv, laAdmin, luotLoi } = DS_CACHE;
  dungLoc();
  const ds = DS_CACHE.ds.filter(p => locKhop(p, LOC_THU_TU));
  $('thGv').classList.toggle('an', !laAdmin);
  const oGv = (p) => {
    if (!laAdmin) return '';
    const n = tenGv[p.gv];
    return '<td title="' + esc(n ? n.ten : '') + '">' + (n ? esc(n.ten || n.viet_tat || '') : '<span class="mo-nhat">(không rõ)</span>') + '</td>';
  };

  hien('dsTrong', !ds.length);
  $('dsTrong').textContent = DS_CACHE.ds.length
    ? 'Không có phiên nào khớp bộ lọc.'
    : 'Chưa có phiên nào. Mở phiên từ app: Soạn bài giảng → ☁ Đẩy lên web.';
  $('dsBody').innerHTML = ds.map((p, i) => {
    const t = theoPhien[p.id];
    const dsD = t ? Object.values(t.hv) : [];
    const tb = dsD.length ? (dsD.reduce((a, b) => a + (+b || 0), 0) / dsD.length).toFixed(1) : '–';
    return `<tr data-id="${p.id}" class="co-tro">
      <td class="giua mo-nhat">${i + 1}</td>
      <td>${esc(p.bai_tap ? p.bai_tap.ten : '—')}</td>
      <td class="giua">${ngayMo(p.mo_luc)}</td>
      ${oGv(p)}
      <td class="giua">${esc(p.ma_lop)}</td>
      <td class="giua">${p.kieu === 'tai_lop' ? 'Tại lớp' : 'Về nhà'}</td>
      <td class="giua ma">${esc(p.ma_phien)}</td>
      <td class="giua">${luotLoi ? '?' : dsD.length}</td>
      <td class="giua diem-o">${luotLoi ? '?' : tb}</td>
      <td class="giua">${p.trang_thai === 'mo' ? '<span class="cham-mo"></span>Đang mở' : '<span class="mo-nhat">Đã đóng</span>'}</td>
      <td class="giua">${laCuaToi(p) ? `<button class="bt bt-nho bt-do bt-xoa" type="button" data-xoa="${p.id}"
        ${p.trang_thai === 'mo' ? 'disabled title="Đóng phiên trước khi xoá"' : 'title="Xoá phiên này"'}>${ICON_XOA}</button>` : ''}</td>
    </tr>`;
  }).join('');
  $('dsBody').querySelectorAll('tr[data-id]').forEach(tr => {
    tr.onclick = () => moChiTiet(ds.find(p => p.id === tr.dataset.id));
  });
  $('dsBody').querySelectorAll('[data-xoa]').forEach(b => {
    b.onclick = (e) => { e.stopPropagation(); xoaPhien(ds.find(p => p.id === b.dataset.xoa)); };
  });
}

/* ── Chi tiết phiên ──────────────────────────────────────────────────────────────────────── */
$('btVe').addEventListener('click', veDS);

async function moChiTiet(p) {
  if (!p) return;
  PHIEN_HIEN = p;
  hien('manDS', false); hien('manCT', true);
  $('ctTen').textContent = (p.bai_tap ? p.bai_tap.ten : 'Bài tập') + ' · ' + p.ma_lop
    + ' · ' + (p.kieu === 'tai_lop' ? 'Tại lớp' : 'Về nhà');
  $('ctMa').textContent = p.ma_phien;
  $('btDong').disabled = p.trang_thai !== 'mo';
  $('btDong').textContent = p.trang_thai === 'mo' ? 'Đóng phiên' : 'Đã đóng';
  dongBoNutXoa();
  dongBoNutQR();
  dongBoNutChuaBai();
  await lamMoi();
  batNhip();
}

function batNhip() {
  dungNhip();
  if (!PHIEN_HIEN || PHIEN_HIEN.trang_thai !== 'mo') return;   // phiên đóng thì thôi hỏi lại
  NHIP = setInterval(lamMoi, NHIP_MS);
}
function dungNhip() { if (NHIP) { clearInterval(NHIP); NHIP = null; } }

async function lamMoi() {
  if (!PHIEN_HIEN) return;
  const p = PHIEN_HIEN;
  let luot = [], dsLop = [];
  try {
    [luot, dsLop] = await Promise.all([
      api('/rest/v1/luot?select=*&phien_id=eq.' + p.id + '&order=lan.asc'),
      api('/rest/v1/lop_hv?select=ma_hv&ma_lop=eq.' + encodeURIComponent(p.ma_lop)),
    ]);
  } catch (e) { bao(e.message, 'nhac'); return; }

  // §41.39: có lượt quá hạn chưa nộp ⇒ nhờ máy chủ tự chấm bản nháp (tối đa 1 lần / 10 giây)
  if (p.han_gio_giay && Date.now() - (p._chot || 0) > 10000 && luot.some(l => !l.nop_luc
      && Date.now() > new Date(l.bat_dau).getTime() + (p.han_gio_giay + 20) * 1000)) {
    p._chot = Date.now();
    fetch(CAU_HINH.fnUrl('nop'), { method: 'POST', body: JSON.stringify({ viec: 'chot', phienId: p.id }),
      headers: { 'content-type': 'application/json', apikey: CAU_HINH.anonKey, Authorization: 'Bearer ' + CAU_HINH.anonKey } })
      .then(r => r.json()).then(k => { if (k && k.soChot) lamMoi(); }).catch(() => { });
  }
  $('ctNhip').classList.add('dap');
  setTimeout(() => $('ctNhip').classList.remove('dap'), 400);

  // Gộp theo học viên, giữ LƯỢT CAO NHẤT (§41.9); lượt đang làm dở thì giữ để hiện "đang làm"
  const theoHV = {};
  luot.forEach(l => {
    const c = theoHV[l.ma_hv];
    if (!c) { theoHV[l.ma_hv] = l; return; }
    if (!l.nop_luc) { if (!c.nop_luc) theoHV[l.ma_hv] = l; return; }
    if (!c.nop_luc || (l.diem || 0) > (c.diem || 0)) theoHV[l.ma_hv] = l;
  });
  const soLan = {};
  luot.filter(l => l.nop_luc).forEach(l => { soLan[l.ma_hv] = (soLan[l.ma_hv] || 0) + 1; });

  // Danh sách hiển thị = học viên của lớp + khách (mã ngoài lớp) xếp cuối
  const trongLop = dsLop.map(x => x.ma_hv);
  const khach = Object.keys(theoHV).filter(m => trongLop.indexOf(m) < 0).sort();
  const hang = trongLop.slice().sort().concat(khach);

  const daNop = Object.values(theoHV).filter(l => l.nop_luc);
  const tb = daNop.length ? (daNop.reduce((a, l) => a + (+l.diem || 0), 0) / daNop.length).toFixed(1) : '–';
  $('ctNop').textContent = daNop.length + '/' + hang.length;
  $('ctTB').textContent = tb;
  // Màn Ranking (chế độ chiếu, gv-ranking.js §41.32.1) dùng CHÍNH dữ liệu đã gộp ở trên
  if (window.Ranking) { try { window.Ranking.capNhat({ maPhien: p.ma_phien, theoHV, trongLop, dong: p.trang_thai !== 'mo' }); } catch (e) { console.error(e); } }

  /* Mã hay HỌ TÊN học viên: họ tên chỉ có khi app tiêm `window.__tenHV` (cửa sổ Tiến độ lớp,
     §41.32.1 — tên KHÔNG lên mạng). Không có tên ⇒ ẩn ô chọn, luôn hiện mã. Hiện tên ⇒ sắp Tên–Họ. */
  const coTen = !!(window.__tenHV && Object.keys(window.__tenHV).length);
  const hienTen = coTen && cheDoHV() === 'ten';
  dongBoCotHV(coTen, hienTen);
  const tenOf = (ma) => (window.__tenHV && window.__tenHV[String(ma).toLowerCase()]) || '';
  const nhanHV = (ma) => { const t = hienTen ? tenOf(ma) : ''; return t ? `<span title="${esc(ma)}">${esc(t)}</span>` : esc(ma); };
  if (hienTen) {
    const k = (ma) => { const t = tenOf(ma).trim(); if (!t) return 'zzzz ' + ma; const w = t.split(/\s+/); return w[w.length - 1] + ' ' + t; };
    const cmp = (a, b) => k(a).localeCompare(k(b), 'vi');
    hang.splice(0, hang.length, ...trongLop.slice().sort(cmp).concat(khach.slice().sort(cmp)));
  }

  $('ctBody').innerHTML = hang.map(ma => {
    const l = theoHV[ma];
    const laKhach = trongLop.indexOf(ma) < 0;
    if (!l) return `<tr><td class="ma">${nhanHV(ma)}</td><td class="giua mo-nhat">Chưa vào</td>
        <td class="giua mo-nhat">–</td><td class="giua mo-nhat">–</td><td></td><td class="giua mo-nhat">–</td></tr>`;
    if (!l.nop_luc) return `<tr><td class="ma">${nhanHV(ma)}${laKhach ? ' <i class="nhan-khach">khách</i>' : ''}</td>
        <td class="giua dang-lam">Đang làm</td><td class="giua mo-nhat">–</td>
        <td class="giua">${phut(l.bat_dau)}</td><td></td><td class="giua">${soLan[ma] || 0}</td></tr>`;
    const qs = l.qs || [];
    return `<tr><td class="ma">${nhanHV(ma)}${laKhach ? ' <i class="nhan-khach">khách</i>' : ''}</td>
      <td class="giua xong"${l.tu_chot ? ' title="Hết giờ — máy chủ tự chấm bản lưu cuối trước hạn"' : ''}>Đã nộp${l.tu_chot ? ' <i class="nhan-khach">tự chốt</i>' : ''}</td>
      <td class="giua diem-o">${l.so_dung}/${l.tong}</td>
      <td class="giua">${phut(l.bat_dau, l.nop_luc)}</td>
      <td class="o-qs">${qs.map(d => '<i class="' + (d ? 'd' : 's') + '"></i>').join('')}</td>
      <td class="giua">${soLan[ma] || 1}</td></tr>`;
  }).join('');

  veCot(daNop, p.bai_tap ? p.bai_tap.so_cau : 0);
}

function cheDoHV() { try { return localStorage.getItem('gv_hien_hv') === 'ten' ? 'ten' : 'ma'; } catch (e) { return 'ma'; } }
function dongBoCotHV(coTen, hienTen) {
  const sel = $('selHienHV'); if (!sel) return;
  sel.hidden = !coTen; $('thHVNhan').hidden = coTen;
  if (sel.value !== (hienTen ? 'ten' : 'ma')) sel.value = hienTen ? 'ten' : 'ma';
  $('thHV').style.width = hienTen ? '220px' : '130px';
  if (!sel._gan) {
    sel._gan = true;
    sel.addEventListener('change', () => {
      try { localStorage.setItem('gv_hien_hv', sel.value); } catch (e) { }
      if (PHIEN_HIEN) lamMoi();
    });
  }
}

function phut(tu, den) {
  const a = new Date(tu).getTime(), b = den ? new Date(den).getTime() : Date.now();
  const s = Math.max(0, Math.round((b - a) / 1000));
  return Math.floor(s / 60) + "'" + String(s % 60).padStart(2, '0');
}

/* Biểu đồ % lớp đúng mỗi câu — div/CSS thuần, KHÔNG thư viện (đồng bộ §32.30). */
function veCot(daNop, soCau) {
  const n = soCau || (daNop[0] && (daNop[0].qs || []).length) || 0;
  if (!n || !daNop.length) { $('ctCot').innerHTML = '<span class="mo-nhat">chưa có bài nộp</span>'; return; }
  const dung = new Array(n).fill(0);
  daNop.forEach(l => (l.qs || []).forEach((d, i) => { if (d) dung[i]++; }));
  $('ctCot').innerHTML = dung.map((d, i) => {
    const pc = Math.round(d / daNop.length * 100);
    const mau = pc < 50 ? ' kem' : (pc < 80 ? ' vua' : '');
    return `<i class="cot-1${mau}" style="height:${Math.max(4, pc)}%" title="Câu ${i + 1}: ${pc}% đúng"></i>`;
  }).join('');
}

/* ── Đóng phiên ──────────────────────────────────────────────────────────────────────────── */
$('btDong').addEventListener('click', async () => {
  if (!PHIEN_HIEN || PHIEN_HIEN.trang_thai !== 'mo') return;
  /* ⚠ `confirm()` native ở ĐÂY là được — §13 cấm nó trong app vì bug Electron/Windows (renderer
     không lấy lại focus sau khi hộp thoại đóng). Trang này chạy trong trình duyệt thường nên
     không dính bug đó. ĐỪNG bê `confirm()` ngược vào app. */
  if (!confirm('Đóng phiên này? Học viên sẽ không vào làm được nữa.')) return;
  try {
    await api('/rest/v1/phien?id=eq.' + PHIEN_HIEN.id, {
      method: 'PATCH',
      body: JSON.stringify({ trang_thai: 'dong', dong_luc: new Date().toISOString() }),
    });
    PHIEN_HIEN.trang_thai = 'dong';
    $('btDong').disabled = true; $('btDong').textContent = 'Đã đóng';
    dongBoNutXoa();
    dongBoNutQR();
    hien('hopQR', false);        // mã QR của phiên vừa đóng không còn dùng được

    dungNhip();
    bao('Đã đóng phiên.', 'ok');
  } catch (e) { bao(e.message, 'nhac'); }
});

/* ── Xoá phiên ───────────────────────────────────────────────────────────────────────────── */
/* Chỉ phiên CỦA MÌNH (kể cả CB) và chỉ khi ĐÃ ĐÓNG. Nút ẩn/mờ chỉ là tiện lợi — quyền thật nằm ở
   hàm `xoa_phien` trên máy chủ (tự kiểm chủ phiên + trạng thái), gọi thẳng REST cũng không vượt.
   Xoá kèm lượt làm bài; bài tập hết phiên thì máy chủ xoá luôn. Không ghi nhật ký (đã chốt). */
const ICON_XOA = '<svg width="12" height="12" viewBox="0 0 14 14" fill="none"><path d="M2.5 4h9M5.5 4V2.5h3V4M4 4l.5 8h5l.5-8" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const laCuaToi = (p) => !!(p && TOI && p.gv === TOI.id);

function dongBoNutXoa() {
  const p = PHIEN_HIEN;
  hien('btXoa', laCuaToi(p));
  $('btXoa').disabled = !p || p.trang_thai === 'mo';
  $('btXoa').title = p && p.trang_thai === 'mo' ? 'Đóng phiên trước khi xoá' : 'Xoá phiên này';
}

async function xoaPhien(p) {
  if (!laCuaToi(p) || p.trang_thai === 'mo') return;
  const ten = p.bai_tap ? p.bai_tap.ten : 'bài tập';
  // confirm() native được phép trên trang web (xem ghi chú ở nút Đóng phiên)
  if (!confirm(`Xoá phiên ${p.ma_phien} (${ten} · ${p.ma_lop})?

`
    + 'Toàn bộ kết quả làm bài của phiên này sẽ bị xoá, không khôi phục được.')) return;
  try {
    const kq = await api('/rest/v1/rpc/xoa_phien', { method: 'POST', body: JSON.stringify({ p_id: p.id }) });
    // Bài tập bị xoá theo ⇒ xoá luôn ảnh/audio của nó trong kho (§41.34)
    const tep = await xoaTep(kq && kq.tep);
    bao('Đã xoá phiên' + (kq && kq.so_luot ? ` và ${kq.so_luot} lượt làm bài` : '')
      + (kq && kq.xoa_bai_tap ? ' (bài tập không còn phiên nào nên đã xoá luôn'
        + (tep > 0 ? `, kèm ${tep} file ảnh/audio` : '') + ').' : '.')
      + (tep < 0 ? ' ⚠ Chưa xoá được file trong kho — CB dọn ở tab Dung lượng.' : ''), tep < 0 ? 'nhac' : 'ok');
    await veDS();
  } catch (e) { bao(e.message, 'nhac'); }
}
$('btXoa').addEventListener('click', () => xoaPhien(PHIEN_HIEN));

/* ── Tải kết quả ─────────────────────────────────────────────────────────────────────────── */
/* Xuất JSON để app nhập vào lưới điểm quá trình (§32.31). Phiên "về nhà" KHÔNG đổ về điểm QT
   (§41.5) nên đánh dấu rõ trong file để bên nhận tự chặn. */
$('btTai').addEventListener('click', async () => {
  if (!PHIEN_HIEN) return;
  const p = PHIEN_HIEN;
  let luot = [];
  try { luot = await api('/rest/v1/luot?select=*&phien_id=eq.' + p.id + '&nop_luc=not.is.null'); }
  catch (e) { bao(e.message, 'nhac'); return; }

  const tot = {};
  luot.forEach(l => { if (!tot[l.ma_hv] || l.diem > tot[l.ma_hv].diem) tot[l.ma_hv] = l; });
  const goi = {
    loai: 'ket_qua_web', phienBan: 1,
    maLop: p.ma_lop, kieu: p.kieu,
    tenBai: p.bai_tap ? p.bai_tap.ten : '',
    soCau: p.bai_tap ? p.bai_tap.so_cau : 0,
    moLuc: p.mo_luc,
    dungChoDiemQT: p.kieu === 'tai_lop',
    items: Object.values(tot).map(l => ({
      ma: l.ma_hv, khach: !!l.khach, dung: l.so_dung, tong: l.tong, diem: l.diem, nopLuc: l.nop_luc,
    })),
  };
  const ten = 'ketqua-' + p.ma_lop.replace(/\s+/g, '') + '-' + p.ma_phien + '.json';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(goi, null, 2)], { type: 'application/json' }));
  a.download = ten;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  bao('Đã tải ' + ten + (goi.dungChoDiemQT ? '' : ' (phiên về nhà — không đổ vào điểm quá trình)'), 'ok');
});

/* ── Mã QR vào bài ───────────────────────────────────────────────────────────────────────── */
/* Chiếu lên bảng thay cho việc đọc to mã 6 số + địa chỉ trang. Mã QR mở trang học viên với ô
   "Mã phiên" điền sẵn (`index.html?p=<mã>`); học viên chỉ còn nhập mã của mình.
   ⚠ Địa chỉ suy TỪ CHÍNH trang đang mở (`new URL('index.html', location.href)`), KHÔNG viết
   cứng tên repo — đổi chỗ đặt trang là mã QR tự đúng theo.
   ⚠ `?p=` còn tiện thêm một việc: URL khác nhau nên BỎ QUA cache 10 phút của index.html trên
   GitHub Pages (§41.19) — học viên không dính bản cũ. */
const TRANG_THAT = 'https://k10.vn/';
function diaChiVaoBai(ma) {
  // Bản thử mở từ ổ cứng (app: "Thử bản trang theo dõi trong máy") ⇒ location là file:///…,
  // điện thoại học viên không mở được ⇒ QR phải trỏ về trang thật.
  const u = new URL('index.html', location.protocol === 'file:' ? TRANG_THAT : location.href);
  u.search = '';                 // bỏ ?debug=1 hay tham số lạ đang có trên trang GV
  u.hash = '';
  u.searchParams.set('p', ma);
  return u.href;
}

function dongBoNutQR() {
  const p = PHIEN_HIEN, mo = !!p && p.trang_thai === 'mo';
  $('btQR').disabled = !mo;
  $('btQR').title = mo ? 'Hiện mã QR để học viên quét vào bài'
    : 'Phiên đã đóng — học viên không vào làm được nữa';
}

function moQR(pp) {
  const p = (pp && pp.ma_phien) ? pp : PHIEN_HIEN;   // gọi từ nút chi tiết thì pp là sự kiện
  if (!p || p.trang_thai !== 'mo') return;
  const diaChi = diaChiVaoBai(p.ma_phien);
  $('qrTen').textContent = p.bai_tap ? p.bai_tap.ten : 'Quét để vào làm bài';
  $('qrMa').textContent = p.ma_phien;
  $('qrDiaChi').textContent = diaChi;
  $('qrLoi').textContent = '';
  try {
    $('qrHinh').innerHTML = QR.svg(diaChi, { oCo: 8 });
  } catch (e) {
    /* Không vẽ được thì nói thẳng — mã QR hỏng mà vẫn hiện ra là cả lớp quét vào chỗ sai */
    $('qrHinh').innerHTML = '';
    $('qrLoi').textContent = 'Không tạo được mã QR: ' + e.message + ' — đọc mã phiên cho học viên gõ tay.';
  }
  hien('hopQR', true);
}

$('btQR').addEventListener('click', moQR);

/* ── Chữa bài ────────────────────────────────────────────────────────────────────────────── */
/* ⚠ Điều kiện mở là QUYỀN ĐỌC ĐÁP ÁN, không phải quyền xem phiên: policy `da_chu` chỉ cho chủ
   bài tập + CB quản trị đọc `bai_tap_dap_an`, và bài ĐÃ CHIA SẺ cũng KHÔNG kéo theo quyền đó.
   Nói rõ lý do trên nút thay vì để GV bấm vào rồi nhận màn trống. */
function dongBoNutChuaBai() {
  const p = PHIEN_HIEN;
  const laAdmin = !!(TOI && TOI.vai_tro === 'admin');
  const laChuBai = !!(p && p.bai_tap && TOI && p.bai_tap.chu_gv === TOI.id);
  const duoc = !!p && (laChuBai || laAdmin);
  $('btChuaBai').disabled = !duoc;
  $('btChuaBai').title = duoc ? 'Chiếu chữa bài cho cả lớp'
    : 'Chỉ chủ bài tập và cán bộ quản trị mới xem được đáp án';
}

$('btChuaBai').addEventListener('click', () => {
  if ($('btChuaBai').disabled) return;
  dungNhip();                     // rời màn chi tiết thì thôi hỏi lại máy chủ
  window.ChuaBai.mo(PHIEN_HIEN);
});
$('qrDong').addEventListener('click', () => hien('hopQR', false));
$('qrChep').addEventListener('click', async () => {
  const t = $('qrDiaChi').textContent;
  try { await navigator.clipboard.writeText(t); bao('Đã chép địa chỉ vào bộ nhớ tạm.', 'ok'); }
  catch { bao('Trình duyệt không cho chép tự động — bôi đen dòng địa chỉ rồi Ctrl+C.', 'nhac'); }
});
/* Esc đóng popup. KHÔNG đóng khi bấm nền (§13) — đang chiếu lên bảng, lỡ tay là mất mã. */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('hopQR').classList.contains('an')) hien('hopQR', false);
});

/* ── Vào lại bằng token cũ ───────────────────────────────────────────────────────────────── */
(async function () {
  const t = localStorage.getItem(KHOA_TOKEN);
  if (!t) return;
  TOKEN = t;
  try { await sauDangNhap(localStorage.getItem(KHOA_EMAIL) || ''); }
  catch { TOKEN = null; }      // token hết hạn → về màn đăng nhập
})();

document.addEventListener('visibilitychange', () => {
  if (document.hidden) dungNhip();
  else if (TAB === 'phien' && PHIEN_HIEN && !$('manCT').classList.contains('an')) { lamMoi(); batNhip(); }
});
