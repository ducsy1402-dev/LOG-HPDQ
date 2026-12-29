// Dữ liệu MẪU cho Sơ đồ cuộn kho HSPM (?demo): xếp cuộn kín dần từ lớp X lên Y, Z theo từng line, mỗi line một "đợt" nhập; vài line tồn rất lâu.
import { CAU_TRUC_HSPM, CUON_MOI_PALLET, viTriLop } from "@/lib/hspm";
import { CAU_TRUC_HRC1, CAU_TRUC_HRC2 } from "@/lib/hrc";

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
  // HRC1 (ID bắt đầu A, C, D) và HRC2 (ID bắt đầu K, I, E, H): mỗi line một "đợt" nhập, đúng số cột theo bản vẽ
  for (const [cauTruc, chu] of [[CAU_TRUC_HRC1, "ACD"], [CAU_TRUC_HRC2, "KIEH"]]) {
    let dem = 0;
    for (const g of cauTruc) {
      if (g.ma === "KB4") { for (let i = 0; i < 7; i++) ra.push({ i: `${chu[dem++ % chu.length]}A0${++id}`, v: "KB4", t: Math.round((21 + rnd() * 5) * 100) / 100, n: ngayLui(5 + i), h: hang[0] }); continue; }
      let dau = 1;
      for (const k of g.khu) {
        for (let i = 0; i < k.line; i++) {
          const line = dau + i, p = k.cot[i], tuoiDau = rnd() < 0.3 ? 100 + Math.floor(rnd() * 100) : 1 + Math.floor(rnd() * 60), dayNhap = line % 4 === 0 ? 0.12 : line % 3 === 0 ? 0.35 : 0.55;
          for (const lop of g.khu[0].lop === 1 ? ["X"] : ["X", "Y", "Z"]) for (const v of viTriLop(lop, p)) {
            if (rnd() > dayNhap * (lop === "X" ? 1 : lop === "Y" ? 0.7 : 0.4) + 0.02) continue;
            ra.push({ i: `${chu[dem++ % chu.length]}A0${++id}`, v: g.maLine ? `${g.ma}${lop}${pad2(v)}` : `${g.ma}${pad2(line)}${lop}${pad2(v)}`, t: Math.round((21 + rnd() * 5) * 100) / 100, n: ngayLui(Math.max(0, tuoiDau - Math.floor(rnd() * 15))), h: hang[Math.floor(rnd() * hang.length)] });
          }
        }
        dau += k.line;
      }
    }
  }
  ra.push({ i: "KA9990001", v: "NC02", t: 22.8, n: ngayLui(4), h: hang[0] }, { i: "DA9990002", v: "KA01", t: 23.4, n: ngayLui(8), h: hang[2] }, { i: "EA9990003", v: "", t: 21.9, n: ngayLui(2), h: hang[1] }, { i: "CA9990004", v: "", t: 22.2, n: ngayLui(2), h: hang[3] }, { i: "AA9990006", v: "KA02RAY", t: 22.1, n: ngayLui(3), h: hang[1] }, { i: "AA9990007", v: "KA02RAY", t: 22.3, n: ngayLui(3), h: hang[1] }, { i: "CA9990008", v: "KB03RAY", t: 22.5, n: ngayLui(40), h: hang[2] }, { i: "DA9990005", v: "HC4.02", t: 22.6, n: ngayLui(6), h: hang[0] }); // sai quy định / chưa có vị trí
  ra.push({ i: "5199990", v: "HA01X05", t: 22.4, n: ngayLui(9), h: hang[0] }); // một ô trùng vị trí để xem cảnh báo
  ra.push({ i: "5199991", v: "HZ99", t: 23.1, n: ngayLui(3), h: hang[1] }); // vị trí ghi sai (HSPM)
  return ra;
};
