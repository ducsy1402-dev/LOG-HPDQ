// Dữ liệu MẪU cho Sơ đồ cuộn kho HSPM (?demo): xếp cuộn kín dần từ lớp X lên Y, Z theo từng line, mỗi line một "đợt" nhập; vài line tồn rất lâu.
import { CAU_TRUC_HSPM, CUON_MOI_PALLET, viTriLop } from "@/lib/hspm";

const pad2 = (n) => String(n).padStart(2, "0");
const ngayLui = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
export const taoCuonMau = () => {
  let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const hang = ["Thép cuộn cán nóng SAE1006 2.5mm", "Thép cuộn cán nóng SS400 3.0mm", "Thép cuộn cán nóng Q235B 4.0mm", "Thép cuộn cán nóng SPHC 2.0mm"];
  const ra = []; let id = 5100000;
  for (const g of CAU_TRUC_HSPM) { // mọi gian đều có hàng mẫu (Gian Ray ĐS thưa hơn)
    let dau = 1;
    for (const k of g.khu) {
      for (let i = 0; i < k.line; i++) {
        const line = dau + i, dot = Math.floor(rnd() * 3), tuoiDau = dot === 0 ? 120 + Math.floor(rnd() * 120) : dot === 1 ? 35 + Math.floor(rnd() * 40) : 1 + Math.floor(rnd() * 25);
        const dayNhap = (line + g.ma.charCodeAt(0)) % 5 === 0 ? 0.12 : line % 3 === 0 ? 0.3 : 0.5; // line nào lấp đầy tới đâu
        for (const lop of ["X", "Y", "Z"]) for (const v of viTriLop(lop, k.pallet * CUON_MOI_PALLET)) {
          if (lop === "Z" && k.lop === 2) continue;
          const nhapSom = lop === "X" ? 1 : lop === "Y" ? 0.7 : 0.4;
          if (rnd() > dayNhap * nhapSom + 0.03) continue;
          ra.push({ i: String(++id), v: `H${g.ma}${pad2(line)}${lop}${pad2(v)}`, t: Math.round((21 + rnd() * 5) * 100) / 100, n: ngayLui(Math.max(0, tuoiDau - Math.floor(rnd() * 15))), h: hang[Math.floor(rnd() * hang.length)] });
        }
      }
      dau += k.line;
    }
  }
  ra.push({ i: "5199990", v: "HA01X05", t: 22.4, n: ngayLui(9), h: hang[0] }); // một ô trùng vị trí để xem cảnh báo
  ra.push({ i: "5199991", v: "", t: 23.1, n: ngayLui(3), h: hang[1] }); // chưa có vị trí
  return ra;
};
