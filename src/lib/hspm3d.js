// BỐ CỤC 3D của Sơ đồ cuộn kho HSPM (anh Sỹ 22/12/2026). Hàm thuần: nhận kết quả dungSoDo (lib/hspm.js) và trả toạ độ từng ô để vẽ bằng three.js.
// Đơn vị: đường kính một cuộn = 1. Trục x: ngang (khu 1 ở BÊN PHẢI như bản vẽ 2D, vị trí tăng dần từ trái sang phải), trục y: chiều cao (lớp X dưới cùng → Z trên cùng, xếp tổ ong),
// trục z: các line từ trên xuống của bản vẽ (z tăng = xuống dưới). Cuộn nằm ngang, trục cuộn dọc theo z (nhìn đầu cuộn như hình "Layout 1 line").
export const D3 = { banKinh: 0.5, dz: 1.2, gapLine: 0.9, gapKhu: 5, gapGian: 8, rayPad: 1.4, hang: 0.866 };
const LOP_Y = { X: 0, Y: 1, Z: 2 };

// gianHien: các gian thường (không phải Ray) cần vẽ; rayCua(g) → gian Ray chen giữa gian g (hoặc null)
export function boCuc3D(gianHien, rayCua = () => null, tuyChon = {}) {
  const T = { ...D3, ...tuyChon }, buoc = T.dz + T.gapLine;
  const cells = [], lines = [], khuBox = [], rayBox = [], nhanGian = [];
  let zG = 0, xMin = Infinity, xMax = -Infinity;
  for (const g of gianHien) {
    const r = rayCua(g), sauLine = r?.nam?.sauLine ?? 0;
    const cacSo = [...new Set([...g.khu.map((k) => k.so), ...(r ? r.khu.map((k) => k.so) : [])])].sort((a, b) => a - b);
    let xr = 0, zCuoi = zG, xTrai = 0;
    for (const so of cacSo) {
      const k = g.khu.find((z) => z.so === so); if (!k) continue;
      const ray = r?.khu.find((z) => z.so === so) || null;
      const w = Math.max(...k.lines.map((l) => l.p), ...(ray ? ray.lines.map((l) => l.p) : [0]));
      const x1 = xr, x0 = xr - w; xr = x0 - T.gapKhu; xTrai = Math.min(xTrai, x0);
      let z = zG;
      const datLine = (l, laRay) => {
        const zc = z + T.dz / 2;
        lines.push({ ma: l.ma, line: l.line, ray: laRay, x0, x1: x0 + l.p, z: zc, coCuon: l.coCuon, soO: l.soO });
        for (const lop of ["X", "Y", "Z"]) for (const c of l.o[lop]) cells.push({ ma: c.ma, lop, vt: c.vt, x: x0 + (c.vt - 1) * 0.5 + 0.5, y: T.banKinh + LOP_Y[lop] * T.hang, z: zc, cuon: c.cuon, trung: c.trung, ray: laRay });
        z += buoc;
      };
      const tren = r ? k.lines.slice(0, sauLine) : k.lines, duoi = r ? k.lines.slice(sauLine) : [];
      tren.forEach((l) => datLine(l, false));
      if (r) {
        z += T.rayPad; const zRay0 = z;
        if (ray) ray.lines.forEach((l) => datLine(l, true)); else z += 3 * buoc;
        if (ray) rayBox.push({ so, x0, x1, z0: zRay0 - 0.6, z1: z - T.gapLine + 0.6 });
        z += T.rayPad;
      }
      duoi.forEach((l) => datLine(l, false));
      khuBox.push({ gian: g.ma, so, ten: k.ten, x0, x1, z0: zG - 0.7, z1: z - T.gapLine + 0.7 });
      zCuoi = Math.max(zCuoi, z - T.gapLine);
      xMin = Math.min(xMin, x0); xMax = Math.max(xMax, x1);
    }
    nhanGian.push({ ma: g.ma, ten: g.ten, x: xTrai - 4, z: (zG + zCuoi) / 2 });
    zG = zCuoi + T.gapGian;
  }
  const zMax = Math.max(0, zG - T.gapGian);
  return { cells, lines, khuBox, rayBox, nhanGian, bounds: { x0: xMin === Infinity ? 0 : xMin, x1: xMax === -Infinity ? 0 : xMax, z0: 0, z1: zMax }, T };
}
