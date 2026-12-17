import { useState } from "react";
import { Map as MapIc, LayoutGrid, Wrench, CalendarRange } from "lucide-react";
import { cn } from "@/lib/utils";
import SoDoCTH from "./SoDoCTH";
import PhuongAnSucChua from "./PhuongAnSucChua";
import CcdcCth from "./cth/CcdcCth";
import KeHoachCth from "./cth/KeHoachCth";

// Hộp "Điều hành kho bãi CTH" (anh Sỹ 17/12/2026): nút ở tab Kho hàng kiện, gom hai phần của web CTH đồng nghiệp trước đây là hai tab riêng:
//   Sơ đồ CTH (ảnh mặt bằng + ghim lấp đầy từng bãi) · Phương án sức chứa (danh mục phương án xếp hàng, so với sức chứa khai báo; có bảng thêm / sửa / import).
//   + CCDC · Kế hoạch kho bãi CTH (anh Sỹ 17/12/2026): hai tab nữa của web CTH, làm ĐỘC LẬP (bảng riêng cth_ccdc / cth_chi_tieu / cth_lich, SQL 40; không nối với kho, sổ kho, kế hoạch kho, mục tiêu sản lượng của web chính).
// kho = bản kho của tab (đủ bãi lớn để vẽ ghim); onMoBai(tên bãi lớn) mở chi tiết bãi.
const MUC = [["so-do", "Sơ đồ CTH", MapIc], ["phuong-an", "Phương án sức chứa", LayoutGrid], ["ccdc", "CCDC", Wrench], ["ke-hoach", "Kế hoạch kho bãi CTH", CalendarRange]];
export default function DieuHanhCTH({ kho, onMoBai }) {
  const [muc, setMuc] = useState(() => { try { const m = localStorage.getItem("lg-cth-muc"); return MUC.some(([k]) => k === m) ? m : "so-do"; } catch { return "so-do"; } });
  const doi = (k) => { setMuc(k); try { localStorage.setItem("lg-cth-muc", k); } catch { /* bỏ qua */ } };
  return (
    <div>
      <div className="inline-flex gap-0.5 rounded-md bg-muted p-0.5 text-sm" role="tablist" aria-label="Điều hành kho bãi CTH">
        {MUC.map(([k, ten, Ic]) => (
          <button key={k} type="button" role="tab" aria-selected={muc === k} onClick={() => doi(k)}
            className={cn("inline-flex items-center gap-1.5 rounded px-3 py-1 font-medium transition-colors", muc === k ? "bg-card text-foreground shadow-sm dark:bg-accent" : "text-muted-foreground hover:text-foreground")}><Ic className="h-3.5 w-3.5" />{ten}</button>))}
      </div>
      {muc === "so-do" && <div className="mt-3"><SoDoCTH kho={kho} onMo={onMoBai} /></div>}
      {muc === "phuong-an" && <PhuongAnSucChua />}
      {muc === "ccdc" && <CcdcCth />}
      {muc === "ke-hoach" && <KeHoachCth />}
    </div>
  );
}
