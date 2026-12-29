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
function khoiKhu(ctx, gm, k, kx, y0, { ray = null, sauLine = 0, tieuDe = null } = {}) {
  const { T, d, hLine, buoc, cells, lines, khus, rays } = ctx;
  const cot = Math.max(...k.lines.map((l) => l.p), ...(ray ? ray.lines.map((l) => l.p) : [0]));
  const w = Math.max(2 * T.pad + cot * d + T.lblW, T.khuMin), lx = kx + T.pad; // khuMin: đủ chỗ cho dòng tiêu đề khi cuộn vẽ nhỏ (HRC)
  let y = y0 + T.pad + T.hdr;
  const datLine = (l, laRay) => {
    const ly = y, iDau = cells.length;
    for (const lop of ["Z", "Y", "X"]) for (const c of l.o[lop]) cells.push({ ma: c.ma, lop, vt: c.vt, cx: lx + (c.vt - 1) * d / 2 + d / 2, cy: ly + T.linePy + HANG[lop] * T.he * d + d / 2, cuon: c.cuon, trung: c.trung });
    lines.push({ ma: l.ma, line: l.line, ray: laRay, x: lx - 2, y: ly, w: l.p * d + 4, h: hLine, lblX: lx + cot * d + 8, coCuon: l.coCuon, soO: l.soO, lau: l.lau, iDau, iCuoi: cells.length });
    y += buoc;
  };
  const tren = ray ? k.lines.slice(0, sauLine) : k.lines, duoi = ray ? k.lines.slice(sauLine) : [];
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
// tatCa: mọi gian của sơ đồ (kể cả ray, KB4); opts.chiGian: chỉ hiện một gian (kèm ray, KB4 của nó, không hiện chú thích) ----
export function boCucKho(tatCa, spec, opts = {}) {
  const { chiGian = null, ...rest } = opts, ctx = ctxMoi({ khuMin: 340, ...rest }), T = ctx.T, gians = [], nhan = [], bang = [];
  const tim = (ma) => tatCa.find((g) => g.ma === ma), thuoc = (g) => g.nam?.gian ?? g.ma, hien = (ma) => { const g = tim(ma); return !!g && (!chiGian || thuoc(g) === chiGian); };
  const x0 = spec.nhanGian ? T.gianW + T.gap : T.gap;
  let y = T.gap, rong = x0;
  for (const hg of spec.hang) {
    if (hg.bang) { if (!chiGian) { bang.push({ y, ten: hg.bang }); y += T.bangH + T.gapGian; } continue; }
    const khoi = hg.khoi.filter((b) => (b.g ? hien(b.g) : !chiGian));
    if (!khoi.some((b) => b.g)) continue;
    const yTop = y;
    if (hg.rayTren && hien(hg.rayTren)) { // dải ray tàu hỏa phía trên gian: mỗi khu một ray (một line), xếp từ khu lớn nhất ở trái; khu phụ (an) chỉ hiện khi có cuộn
      const rg = tim(hg.rayTren); let rx = x0, rh = 0;
      for (const k of [...rg.khu].sort((a, b) => b.so - a.so)) { if (k.an && !k.coCuon) continue; const r = khoiKhu(ctx, rg.ma, k, rx, y, { tieuDe: `Ray khu ${k.so}` }); rh = Math.max(rh, r.h); rx += r.w + T.gap; }
      if (rh) y += rh + T.gapRay; rong = Math.max(rong, rx);
    }
    const yHang = y, chuThich = []; let x = x0, hMax = 0;
    for (const b of khoi) {
      if (b.g) {
        const g = tim(b.g), k = b.so ? g.khu.find((z) => z.so === b.so) : g.khu[0]; if (!k) continue;
        const r = khoiKhu(ctx, g.ma, k, x, yHang, { tieuDe: spec.nhanGian ? null : g.ten }); let h = r.h, w = r.w;
        if (b.duoi && hien(b.duoi)) { const rg = tim(b.duoi), r2 = khoiKhu(ctx, rg.ma, rg.khu[0], x, yHang + r.h + T.gapRay, { tieuDe: rg.ten }); h += T.gapRay + r2.h; w = Math.max(w, r2.w); } // ray nằm dưới gian của nó
        hMax = Math.max(hMax, h); x += w + T.gap;
      } else { const w = b.w || (b.cua ? T.cuaW : T.ttW); chuThich.push({ x, y: yHang, w, ten: b.tt || b.cua, loai: b.cua ? "cua" : "tt" }); x += w + T.gap; }
    }
    for (const c of chuThich) nhan.push({ ...c, h: hMax });
    if (spec.nhanGian && hg.gian) {
      const g = tim(hg.gian), con = tatCa.filter((r) => r.nam?.gian === hg.gian), cong = (f) => (g[f] || 0) + con.reduce((s, r) => s + (r[f] || 0), 0);
      gians.push({ ma: g.ma, ten: g.ten, x: 0, y: yTop, w: T.gianW, h: yHang + hMax - yTop, coCuon: cong("coCuon"), o: cong("o") });
    }
    rong = Math.max(rong, x); y = yHang + hMax + T.gapGian;
  }
  for (const b of bang) nhan.push({ x: x0, y: b.y, w: Math.max(200, rong - x0 - T.gap), h: T.bangH, ten: b.ten, loai: "bang" });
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
