// BỐ CỤC 2D (điểm ảnh) của Sơ đồ cuộn kho HSPM, dùng để vẽ bằng Canvas (anh Sỹ 23/12/2026: bản DOM ~16.000 nút bấm kéo bị giật → chỉ vẽ phần đang nhìn thấy).
// Hàm thuần: nhận kết quả dungSoDo (lib/hspm.js) và trả toạ độ từng cuộn, line, khu, gian. Quy ước như bản vẽ 2D: gian A–D từ trên xuống, khu 1 bên PHẢI, line từ trên xuống,
// Gian Ray ĐS chen giữa gian A (sau `sauLine` line đầu của khu), mỗi line vẽ 3 hàng cuộn tròn xếp tổ ong (Z trên cùng, X dưới cùng).
export const L2 = { gianW: 74, gap: 12, pad: 8, hdr: 22, lblW: 74, linePy: 3, rayHdr: 16, rayPad: 5, he: 0.866, gapGian: 16 };
const HANG = { Z: 0, Y: 1, X: 2 };

// opts: { d: đường kính cuộn (px), gapLine: khoảng cách giữa các line (px) }
export function boCuc2D(gianHien, rayCua = () => null, opts = {}) {
  const T = { ...L2, d: 22, gapLine: 12, ...opts }, d = T.d, cao = d * (1 + 2 * T.he), hLine = cao + 2 * T.linePy, buoc = hLine + T.gapLine;
  const cells = [], lines = [], khus = [], rays = [], gians = [];
  let y0 = T.gap, rong = 0;
  for (const g of gianHien) {
    const r = rayCua(g), sauLine = r?.nam?.sauLine ?? 0;
    const cacSo = [...new Set([...g.khu.map((k) => k.so), ...(r ? r.khu.map((k) => k.so) : [])])].sort((a, b) => b - a); // khu lớn nhất ở TRÁI nhất
    let x = T.gianW + T.gap, cuoi = y0;
    for (const so of cacSo) {
      const k = g.khu.find((z) => z.so === so); if (!k) continue;
      const ray = r?.khu.find((z) => z.so === so) || null, cot = Math.max(...k.lines.map((l) => l.p), ...(ray ? ray.lines.map((l) => l.p) : [0]));
      const w = 2 * T.pad + cot * d + T.lblW, kx = x, lx = kx + T.pad;
      let y = y0 + T.pad + T.hdr;
      const datLine = (l, laRay) => {
        const ly = y, iDau = cells.length;
        for (const lop of ["Z", "Y", "X"]) for (const c of l.o[lop]) cells.push({ ma: c.ma, lop, vt: c.vt, cx: lx + (c.vt - 1) * d / 2 + d / 2, cy: ly + T.linePy + HANG[lop] * T.he * d + d / 2, cuon: c.cuon, trung: c.trung });
        lines.push({ ma: l.ma, line: l.line, ray: laRay, x: lx - 2, y: ly, w: l.p * d + 4, h: hLine, lblX: lx + cot * d + 8, coCuon: l.coCuon, soO: l.soO, lau: l.lau, iDau, iCuoi: cells.length });
        y += buoc;
      };
      const tren = r ? k.lines.slice(0, sauLine) : k.lines, duoi = r ? k.lines.slice(sauLine) : [];
      tren.forEach((l) => datLine(l, false));
      if (ray) { // khu CÓ dãy Ray: chen dãy ray giữa line `sauLine` và line kế. Khu KHÔNG có ray (VD khu 3 gian A) không chừa khoảng trống: các line nối liền, khu thấp bằng các khu còn lại (anh Sỹ 29/12/2026)
        const ry = y; y += T.rayHdr + T.rayPad;
        ray.lines.forEach((l) => datLine(l, true)); rays.push({ x: kx + 3, y: ry, w: w - 6, h: y - ry - T.gapLine + T.rayPad, ten: `Gian Ray ĐS (${ray.coCuon}/${ray.o})` });
        y += T.rayPad;
      }
      duoi.forEach((l) => datLine(l, false));
      const h = y - T.gapLine + T.pad - y0;
      khus.push({ gian: g.ma, so, ten: k.ten, x: kx, y: y0, w, h, coCuon: k.coCuon, o: k.o, tan: k.tan, lau: k.lau });
      cuoi = Math.max(cuoi, y0 + h); x += w + T.gap;
    }
    gians.push({ ma: g.ma, ten: g.ten, x: 0, y: y0, w: T.gianW, h: cuoi - y0, coCuon: g.coCuon + (r?.coCuon || 0), o: g.o + (r?.o || 0) });
    rong = Math.max(rong, x); y0 = cuoi + T.gapGian;
  }
  const cellByMa = new Map(), cellById = new Map(), trungIdx = [];
  cells.forEach((c, i) => { cellByMa.set(c.ma, i); if (c.cuon) cellById.set(String(c.cuon.i), i); if (c.trung) trungIdx.push(i); });
  return { d, cao: Math.max(y0, T.gap) + T.gap, rong: rong + T.gap, cells, lines, khus, rays, gians, cellByMa, cellById, trungIdx, T };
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
