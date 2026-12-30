// BỐ CỤC 2D (điểm ảnh) của Sơ đồ cuộn kho HSPM, dùng để vẽ bằng Canvas (anh Sỹ 23/12/2026: bản DOM ~16.000 nút bấm kéo bị giật → chỉ vẽ phần đang nhìn thấy).
// Hàm thuần: nhận kết quả dungSoDo (lib/hspm.js) và trả toạ độ từng cuộn, line, khu, gian. Quy ước như bản vẽ 2D: gian A–D từ trên xuống, khu 1 bên PHẢI, line từ trên xuống,
// Gian Ray ĐS chen giữa gian A (sau `sauLine` line đầu của khu), mỗi line vẽ 3 hàng cuộn tròn xếp tổ ong (Z trên cùng, X dưới cùng).
export const L2 = { gianW: 74, gap: 12, pad: 8, hdr: 22, lblW: 74, linePy: 3, rayHdr: 16, rayPad: 5, he: 0.866, gapGian: 16 };
const HANG = { Z: 0, Y: 1, X: 2 };

// ---- Dựng một khối khu (header + các line, có thể chen dãy ray như Gian Ray ĐS của HSPM) ----
const ctxMoi = (opts) => {
  const T = { ...L2, d: 22, gapLine: 12, cuaW: 64, ttW: 120, bangH: 46, gapRay: 10, khuMin: 0, ...opts }, d = T.d, cao = d * (1 + 2 * T.he), hLine = cao + 2 * T.linePy;
  return { T, d, hLine, buoc: hLine + T.gapLine, cells: [], lines: [], khus: [], rays: [] };
};
// gm: mã gian chứa khu; trả { w, h }. ray (tuỳ chọn): khu ray chen sau `sauLine` line đầu (HSPM). tieuDe: tiêu đề thay cho "Khu n" (HRC2)
function khoiKhu(ctx, gm, k, kx, y0, { ray = null, sauLine = 0, tieuDe = null, wMin = 0, tuDuoi = false } = {}) {
  const { T, d, hLine, buoc, cells, lines, khus, rays } = ctx;
  const cot = Math.max(...k.lines.map((l) => l.p), ...(ray ? ray.lines.map((l) => l.p) : [0]));
  const w = Math.max(2 * T.pad + cot * d + T.lblW, T.khuMin, wMin), lx = kx + T.pad; // khuMin: đủ chỗ cho dòng tiêu đề khi cuộn vẽ nhỏ (HRC)
  let y = y0 + T.pad + T.hdr;
  const datLine = (l, laRay) => {
    const ly = y, iDau = cells.length;
    for (const lop of ["Z", "Y", "X"]) for (const c of l.o[lop]) cells.push({ ma: c.ma, lop, vt: c.vt, cx: lx + (c.vt - 1) * d / 2 + d / 2, cy: ly + T.linePy + HANG[lop] * T.he * d + d / 2, cuon: c.cuon, trung: c.trung });
    lines.push({ ma: l.ma, line: l.line, ray: laRay, x: lx - 2, y: ly, w: l.p * d + 4, h: hLine, lblX: lx + Math.max(cot * d, w - 2 * T.pad - T.lblW) + 8, /* khối kéo dài (wMin): số line dạt về mép phải khối */  coCuon: l.coCuon, soO: l.soO, lau: l.lau, iDau, iCuoi: cells.length });
    y += buoc;
  };
  const dsLine = tuDuoi ? [...k.lines].reverse() : k.lines, // tuDuoi (HRC): line 01 ở DƯỚI cùng, đánh số lên trên
    tren = ray ? dsLine.slice(0, sauLine) : dsLine, duoi = ray ? dsLine.slice(sauLine) : [];
  tren.forEach((l) => datLine(l, false));
  if (ray) { // khu CÓ dãy Ray: chen dãy ray giữa line `sauLine` và line kế. Khu KHÔNG có ray (VD khu 3 gian A) không chừa khoảng trống: các line nối liền, khu thấp bằng các khu còn lại (anh Sỹ 29/12/2026)
    const ry = y; y += T.rayHdr + T.rayPad;
    ray.lines.forEach((l) => datLine(l, true)); rays.push({ x: kx + 3, y: ry, w: w - 6, h: y - ry - T.gapLine + T.rayPad, ten: `Gian Ray ĐS (${ray.coCuon}/${ray.o})` });
    y += T.rayPad;
  }
  duoi.forEach((l) => datLine(l, false));
  const h = y - T.gapLine + T.pad - y0;
  khus.push({ gian: gm, so: k.so, ten: k.ten, tieuDe, x: kx, y: y0, w, h, coCuon: k.coCuon, o: k.o, tan: k.tan, lau: k.lau });
  return { w, h };
}
const ketQua = (ctx, rong, cuaY, gians, nhan) => {
  const { cells, lines, khus, rays, T, d } = ctx, cellByMa = new Map(), cellById = new Map(), trungIdx = [];
  cells.forEach((c, i) => { cellByMa.set(c.ma, i); if (c.cuon) cellById.set(String(c.cuon.i), i); if (c.trung) trungIdx.push(i); });
  return { d, cao: Math.max(cuaY, T.gap) + T.gap, rong: rong + T.gap, cells, lines, khus, rays, gians, nhan, cellByMa, cellById, trungIdx, T };
};

// ---- HSPM: opts: { d: đường kính cuộn (px), gapLine: khoảng cách giữa các line (px) } ----
export function boCuc2D(gianHien, rayCua = () => null, opts = {}) {
  const ctx = ctxMoi(opts), T = ctx.T, gians = [];
  let y0 = T.gap, rong = 0;
  for (const g of gianHien) {
    const r = rayCua(g), sauLine = r?.nam?.sauLine ?? 0;
    const cacSo = [...new Set([...g.khu.map((k) => k.so), ...(r ? r.khu.map((k) => k.so) : [])])].sort((a, b) => b - a); // khu lớn nhất ở TRÁI nhất
    let x = T.gianW + T.gap, cuoi = y0;
    for (const so of cacSo) {
      const k = g.khu.find((z) => z.so === so); if (!k) continue;
      const ray = r?.khu.find((z) => z.so === so) || null, { w, h } = khoiKhu(ctx, g.ma, k, x, y0, { ray, sauLine });
      cuoi = Math.max(cuoi, y0 + h); x += w + T.gap;
    }
    gians.push({ ma: g.ma, ten: g.ten, x: 0, y: y0, w: T.gianW, h: cuoi - y0, coCuon: g.coCuon + (r?.coCuon || 0), o: g.o + (r?.o || 0) });
    rong = Math.max(rong, x); y0 = cuoi + T.gapGian;
  }
  return ketQua(ctx, rong, y0, gians, []);
}

// ---- HRC1 / HRC2: bố cục theo bản đặc tả (hrc.js: BO_CUC_*). Hàng xếp từ trên xuống, khối xếp từ trái sang phải; khối chữ (nhà máy, cửa, dây chuyền, bàn con lăn) chỉ để chú thích.
// Khối `{ g, so, ray, duoi }`: khu `so` của gian `g`; `ray` = gian ray vẽ NGAY TRÊN khu đó, cùng cột (HRC1: ray khu n song song khu n); `duoi` = ray vẽ ngay DƯỚI gian (HRC2).
// Các hàng có cửa được chia thành các cột theo cửa: cửa thứ n của mọi hàng nằm CÙNG vị trí ngang (HRC2: cửa 07 đối xứng cửa 03, 08 ↔ 02, 09 ↔ 01).
// tatCa: mọi gian của sơ đồ (kể cả ray, KB4); opts.chiGian: chỉ hiện một gian (kèm ray, KB4 của nó, không hiện chú thích) ----
export function boCucKho(tatCa, spec, opts = {}) {
  const { chiGian = null, ...rest } = opts, ctx = ctxMoi({ khuMin: 340, ...rest }), T = ctx.T, d = T.d, gians = [], nhan = [], bang = [];
  const tim = (ma) => tatCa.find((g) => g.ma === ma), thuoc = (g) => g.nam?.gian ?? g.ma, hien = (ma) => { const g = tim(ma); return !!g && (!chiGian || thuoc(g) === chiGian); };
  const tuDuoi = !!spec.lineTuDuoi, x0 = spec.nhanGian ? T.gianW + T.gap : T.gap, hRay = 2 * T.pad + T.hdr + ctx.hLine, caoK = (k) => 2 * T.pad + T.hdr + k.lines.length * ctx.buoc - T.gapLine; // caoK: chiều cao một khối khu (đúng như khoiKhu tính)
  const rongK = (k) => Math.max(2 * T.pad + Math.max(...k.lines.map((l) => l.p)) * d + T.lblW, T.khuMin);
  // Bước 1: chọn khối của từng hàng, tính bề rộng để dóng cột theo cửa
  const hangs = [];
  for (const hg of spec.hang) {
    if (hg.bang) { if (!chiGian) hangs.push({ bang: hg.bang, cua: hg.cua }); continue; }
    const items = [];
    for (const b of hg.khoi) {
      if (!b.g) {
        // khối chữ có ray ở trên (nhà máy = khu 2 của KA, KC): giữ lại khi xem riêng gian của ray đó
        const rayG = b.ray && hien(b.ray) ? tim(b.ray) : null, rt = rayG?.khu.find((z) => z.so === b.so) || null;
        const rd = b.duoi && hien(b.duoi) ? tim(b.duoi) : null, rdK = rd ? rd.khu.find((z) => z.so === b.so) || null : null; // ray NGAY DƯỚI khối chữ (nhà máy = khu 2 của KA, KC)
        if (!chiGian || rt || rdK) items.push({ loai: b.cua ? "cua" : "tt", ten: b.tt || b.cua, w: Math.max(b.w || (b.cua ? T.cuaW : T.ttW), rt ? rongK(rt) : 0, rdK ? rongK(rdK) : 0), c: b.c, rayG, rayTren: rt, rd, rdK });
        continue;
      }
      if (!hien(b.g)) continue;
      const g = tim(b.g), k = b.so ? g.khu.find((z) => z.so === b.so) : g.khu[0];
      const rayG = b.ray && hien(b.ray) ? tim(b.ray) : null, rt = rayG?.khu.find((z) => z.so === b.so) || null, rayTren = rt && !(rt.an && !rt.coCuon) ? rt : null; // khu phụ (an) chỉ hiện khi có cuộn
      const rd = b.duoi && hien(b.duoi) ? tim(b.duoi) : null, rdK = rd ? (b.so ? rd.khu.find((z) => z.so === b.so) : rd.khu[0]) || null : null; // ray ngay DƯỚI khu cùng số (HRC1) / dưới gian (HRC2)
      if (!k && !rayTren) continue;
      items.push({ loai: "khu", c: b.c, g, k, rayG, rayTren, rd, rdK, w: Math.max(k ? rongK(k) : 0, rayTren ? rongK(rayTren) : 0, rdK ? rongK(rdK) : 0) });
    }
    if (!items.some((i) => i.loai === "khu")) continue;
    const seg = [[]], cua = [];
    if (items.some((it) => it.c != null)) { for (const it of items) { while (seg.length <= it.c) seg.push([]); seg[it.c].push(it); } } // cột đánh số sẵn (HRC1): khu cùng số ở các gian nằm CÙNG cột
    else for (const it of items) { if (it.loai === "cua") { cua.push(it); seg.push([]); } else seg[seg.length - 1].push(it); }
    hangs.push({ hg, seg, cua, coRay: items.some((i) => i.rayTren), hKhu: Math.max(0, ...items.filter((i) => i.k).map((i) => caoK(i.k))), rongSeg: seg.map((ds) => ds.reduce((t, it) => t + it.w, 0) + T.gap * Math.max(0, ds.length - 1)) });
  }
  const soCot = Math.max(0, ...hangs.map((h) => h.seg?.length || 0)), colW = Array(soCot).fill(0), cuaW = Array(soCot).fill(0), colX = [];
  for (const h of hangs) if (h.seg) { h.rongSeg.forEach((w, i) => { colW[i] = Math.max(colW[i], w); }); h.cua.forEach((c, i) => { cuaW[i] = Math.max(cuaW[i], c.w); }); }
  colW.forEach((w, i) => { colX[i] = i ? colX[i - 1] + colW[i - 1] + T.gap + (cuaW[i - 1] ? cuaW[i - 1] + T.gap : 0) : x0; });
  // Bước 2: vẽ từng hàng
  let y = T.gap, rong = x0;
  for (const h of hangs) {
    if (h.bang) { bang.push({ y, ten: h.bang, cua: h.cua }); y += T.bangH + T.gapGian; continue; }
    const yTop = y, yK = y + (h.coRay ? hRay + T.gapRay : 0), chu = []; let yMax = yK;
    h.seg.forEach((ds, i) => {
      let x = colX[i];
      const wMin = ds.length === 1 ? colW[i] : 0; // một khối một cột: kéo dài cho bằng bề rộng cột (không để trống bên phải, các hàng đối xứng nhau)
      for (const it of ds) {
        if (it.loai !== "khu") {
          const w = wMin || it.w; if (it.rayTren) khoiKhu(ctx, it.rayG.ma, it.rayTren, x, yTop, { tieuDe: `Ray khu ${it.rayTren.so}`, wMin, tuDuoi });
          let hFix; // khối chữ có ray ở DƯỚI (rayThang): cao bằng các khu cùng hàng, ray nằm ngay dưới
          if (it.rdK) { const yRay = spec.rayThang ? yK + h.hKhu + T.gapRay : yK + T.gapRay; if (spec.rayThang) hFix = h.hKhu; yMax = Math.max(yMax, yRay + khoiKhu(ctx, it.rd.ma, it.rdK, x, yRay, { tieuDe: `Ray khu ${it.rdK.so}`, wMin, tuDuoi }).h); }
          chu.push({ x, y: it.rayTren ? yK : yTop, w, ten: it.ten, loai: "tt", hFix }); x += w + T.gap; continue;
        }
        if (it.rayTren) khoiKhu(ctx, it.rayG.ma, it.rayTren, x, yTop, { tieuDe: `Ray khu ${it.rayTren.so}`, wMin, tuDuoi }); // ray song song, ngay trên khu cùng số
        let cuoi = yK;
        if (it.k) { cuoi = yK + khoiKhu(ctx, it.g.ma, it.k, x, yK, { tieuDe: spec.nhanGian ? null : it.g.ten, wMin, tuDuoi }).h; }
        if (it.rdK) { const yRay = spec.rayThang ? yK + h.hKhu + T.gapRay : cuoi + T.gapRay; cuoi = yRay + khoiKhu(ctx, it.rd.ma, it.rdK, x, yRay, { tieuDe: spec.rayThang ? `Ray khu ${it.rdK.so}` : it.rd.ten, wMin, tuDuoi }).h; } // ray ngay DƯỚI khối của nó; rayThang: mọi ray cùng hàng thẳng nhau
        yMax = Math.max(yMax, cuoi); x += (wMin || it.w) + T.gap;
      }
      rong = Math.max(rong, colX[i] + h.rongSeg[i]);
    });
    const hMax = yMax - yTop;
    h.cua.forEach((c, i) => { const cx = colX[i] + colW[i] + T.gap; chu.push({ x: cx, y: yTop, w: c.w, ten: c.ten, loai: "cua" }); rong = Math.max(rong, cx + c.w); });
    for (const c of chu) nhan.push({ ...c, h: c.hFix ?? yTop + hMax - c.y });
    if (spec.nhanGian && h.hg.gian) {
      const g = tim(h.hg.gian), con = tatCa.filter((r) => r.nam?.gian === h.hg.gian), cong = (f) => (g[f] || 0) + con.reduce((s, r) => s + (r[f] || 0), 0);
      gians.push({ ma: g.ma, ten: g.ten, x: 0, y: yTop, w: T.gianW, h: hMax, coCuon: cong("coCuon"), o: cong("o") });
    }
    y = yTop + hMax + T.gapGian;
  }
  const xCua = (i) => colX[i] + colW[i] + T.gap; // mép trái của cửa thứ i
  for (const b of bang) { // bàn con lăn: `cua: [a, b]` = chỉ dài từ cửa thứ a đến hết cửa thứ b (HRC2: cửa 08 đến cửa 07); không có thì dài hết bề rộng
    const [a, z] = b.cua || [], co = a != null && z != null && colX[a] != null && colX[z] != null;
    nhan.push({ x: co ? xCua(a) : x0, y: b.y, w: co ? xCua(z) + cuaW[z] - xCua(a) : Math.max(200, rong - x0), h: T.bangH, ten: b.ten, loai: "bang" });
  }
  return ketQua(ctx, rong, y - T.gapGian, gians, nhan);
}

// Cuộn dưới điểm (x, y) (toạ độ trong sơ đồ) → chỉ số ô hoặc -1
export function oTaiDiem(lay, x, y) {
  const r2 = (lay.d / 2) * (lay.d / 2);
  for (const l of lay.lines) {
    if (x < l.x || x > l.x + l.w || y < l.y || y > l.y + l.h) continue;
    for (let i = l.iDau; i < l.iCuoi; i++) { const c = lay.cells[i], dx = x - c.cx, dy = y - c.cy; if (dx * dx + dy * dy <= r2) return i; }
  }
  return -1;
}
