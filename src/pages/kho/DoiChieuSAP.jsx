import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { useApp } from "@/store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Empty } from "@/components/common";
import { so, plain } from "@/lib/format";
import { xuatExcel, ngayVN } from "@/lib/xuatExcel";
import { doiChieuSAP, TRANG_THAI_SAP } from "@/lib/doiChieuSAP";
import { cn } from "@/lib/utils";

// Đối chiếu tồn SAP (Điều hành TTP › Nhập dữ liệu, file tồn kho có cột Gian/lô) với sổ kho theo gian / lô. Chỉ đọc, không ghi gì.
const LOC = [["all", "Tất cả"], ["lech", "SAP khác sổ kho"], ["sau_sap", "Sổ kho cập nhật sau SAP"], ["khong_sap", "Không có trong SAP"], ["khop", "Khớp"]];
const T = (v) => (v == null ? "—" : so(v));

function The({ nhan, gt, phu, tone }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="text-[0.6875rem] font-medium uppercase tracking-wide text-muted-foreground">{nhan}</div>
      <div className={cn("mt-1 text-xl font-semibold tabular-nums", tone === "bad" && "text-bad", tone === "ok" && "text-ok")}>{gt}</div>
      {phu && <div className="mt-0.5 text-xs text-muted-foreground">{phu}</div>}
    </div>
  );
}

export default function DoiChieuSAP({ kho }) {
  const { D, toast, fail } = useApp();
  const [loc, setLoc] = useState("all");
  const [q, setQ] = useState("");
  const r = useMemo(() => doiChieuSAP({ tonSAP: D?.tonSAP, kho, giaoDichAll: D?.giaoDichAll }), [D?.tonSAP, D?.giaoDichAll, kho]);
  const rows = useMemo(() => r.rows.filter((x) => (loc === "all" || x.tt === loc) && (!q.trim() || plain(`${x.ten_bai} ${x.ten}`).includes(plain(q)))), [r, loc, q]);

  if (!r.coSAP) return (
    <Empty>Chưa có tồn SAP theo Gian/lô. Vào <b>Điều hành TTP › Nhập dữ liệu</b>, nhập file tồn kho SAP có cột <b>Gian1</b> (tên gian / lô); khi đó màn hình này sẽ so với sổ kho.</Empty>);

  const xuat = () => xuatExcel(`Doi-chieu-ton-SAP-${r.ngay}`, [
    { ten: "Theo gian-lo", hang: [["Kho / bãi", "Gian / lô", "Tồn SAP (t)", "Xuất SAP đã trừ (t)", "Tồn sổ kho (t)", "SAP − sổ kho (t)", "Đang dùng (t)", "Trạng thái"],
      ...r.rows.map((x) => [x.ten_bai, x.ten, x.sap ?? "", x.xuat || "", x.so, x.chenh ?? "", x.hien, TRANG_THAI_SAP[x.tt].ten])] },
    { ten: "Chua khop", hang: [["Kho / bãi trong file", "Gian / lô trong file", "Tồn (t)", "Số dòng", "Hàng (ví dụ)", "Lý do", "Gợi ý gian / lô gần giống"],
      ...r.chuaKhop.map((c) => [c.bai, c.gianLo, c.t, c.dong, c.hang.join("; "), c.lyDo, c.goiY.join("; ")])] },
  ], { toast, fail });

  const phanTram = r.tongSAP > 0 ? r.tongKhop / r.tongSAP : null;
  return (
    <div className="grid gap-4">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <The nhan="Ngày nhập file SAP" gt={ngayVN(r.ngay)} phu={`${so(r.soDong, 0)} dòng (đã tóm tắt theo gian / lô)`} />
        <The nhan="Tồn SAP (tấn)" gt={so(r.tongSAP)} phu="Tổng khối lượng các dòng có Gian/lô" />
        <The nhan="Đã vào sổ kho (tấn)" gt={so(r.tongKhop)} phu={phanTram == null ? null : `${so(phanTram * 100, 1)}% tồn SAP`} tone={r.chuaKhop.length ? undefined : "ok"} />
        <The nhan="Chưa vào được (tấn)" gt={so(r.tongChuaKhop)} phu={`${r.chuaKhop.length} gian / lô không khớp`} tone={r.chuaKhop.length ? "bad" : "ok"} />
      </div>

      {r.chuaKhop.length > 0 && (
        <section className="grid gap-2 rounded-lg border border-bad/40 p-3">
          <h3 className="text-sm font-semibold">Dòng SAP chưa vào được sổ kho ({r.chuaKhop.length})</h3>
          <p className="text-xs text-muted-foreground">Tên gian / lô trong file SAP (cột Gian1) phải trùng đúng tên ở <b>Danh mục › Kho bãi › Khai báo & quy hoạch</b>. Khai báo gian / lô còn thiếu hoặc sửa tên cho khớp rồi nhập lại file; số tấn bên dưới chưa được tính vào tồn.</p>
          <div className="scroll-x overflow-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="px-2 py-1.5">Gian / lô trong file</th><th className="px-2 py-1.5">Kho / bãi</th><th className="px-2 py-1.5">Hàng (ví dụ)</th><th className="px-2 py-1.5 text-right">Tồn (t)</th><th className="px-2 py-1.5">Lý do</th><th className="px-2 py-1.5">Gần giống</th></tr></thead>
              <tbody>{r.chuaKhop.map((c, i) => (
                <tr key={i} className="border-b last:border-0 align-top">
                  <td className="px-2 py-1.5 font-medium">{c.gianLo}</td>
                  <td className="px-2 py-1.5">{c.bai || "—"}</td>
                  <td className="px-2 py-1.5 text-xs text-muted-foreground">{c.hang.join("; ")}{c.hangThem ? ` … (+${c.hangThem})` : ""}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{so(c.t)}</td>
                  <td className="px-2 py-1.5 text-xs">{c.lyDo}</td>
                  <td className="px-2 py-1.5 text-xs">{c.goiY.length ? c.goiY.join("; ") : "—"}</td>
                </tr>))}</tbody>
            </table>
          </div>
        </section>
      )}

      {r.xuat.co && (
        <section className="grid gap-2 rounded-lg border p-3">
          <h3 className="text-sm font-semibold">Xuất kho thực tế từ SAP (Điều hành TTP › Xuất kho thực tế)</h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <The nhan="Đã trừ vào tồn (tấn)" gt={so(r.xuat.t)} phu={`Ngày: ${r.xuat.ngay.map(ngayVN).join(", ")}`} />
            <The nhan="Bỏ vì sổ kho đã điền xuất (tấn)" gt={so(r.xuat.tBoQua)} phu="Cùng gian / lô, cùng ngày: lấy theo sổ kho" />
            <The nhan="Chưa trừ được: gian / lô chưa khớp (tấn)" gt={so(r.xuat.tChuaKhop)} tone={r.xuat.tChuaKhop > 0 ? "bad" : undefined} phu={r.xuat.chuaKhop.length ? [...new Set(r.xuat.chuaKhop.map((c) => c.gianLo))].slice(0, 3).join("; ") : null} />
            <The nhan="Chưa trừ được: không thấy ID cuộn/bó (tấn)" gt={so(r.xuat.chuaTimT)} tone={r.xuat.chuaTimDong > 0 ? "bad" : undefined} phu={`${so(r.xuat.chuaTimDong, 0)} dòng: ID không có trong file tồn SAP đã nhập`} />
          </div>
          <p className="text-xs text-muted-foreground">Chỉ tính các ngày từ ngày nhập file tồn SAP trở đi (ngày cũ hơn đã nằm trong tồn SAP). Dòng không tra được gian / lô chưa được trừ vào tồn nào: kiểm tra file tồn có cột ID Cuộn Bó và Gian1 cho đúng cuộn đó.</p>
        </section>
      )}

      <section className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="mr-2 text-sm font-semibold">Theo gian / lô</h3>
          {LOC.map(([k, ten]) => (
            <button key={k} type="button" onClick={() => setLoc(k)} className={cn("rounded-md border px-2 py-1 text-xs", loc === k ? "border-primary bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-muted")}>
              {ten}{k === "all" ? ` (${r.rows.length})` : ` (${r.dem[k]})`}
            </button>))}
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm kho / bãi, gian / lô…" className="ml-auto h-8 w-52" />
          <Button size="sm" variant="outline" onClick={xuat}><Download />Xuất Excel</Button>
        </div>
        <div className="scroll-x max-h-[55vh] overflow-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground"><tr>
              <th className="px-2 py-1.5">Kho / bãi</th><th className="px-2 py-1.5">Gian / lô</th><th className="px-2 py-1.5 text-right">Tồn SAP (t)</th><th className="px-2 py-1.5 text-right" title="Xuất kho thực tế SAP (file xuất, tra ID cuộn/bó) đã trừ vào tồn từ ngày nhập file SAP">Xuất SAP (t)</th>
              <th className="px-2 py-1.5 text-right" title="Chỉ tính sổ kho, không có số SAP">Tồn sổ kho (t)</th><th className="px-2 py-1.5 text-right">SAP − sổ kho</th>
              <th className="px-2 py-1.5 text-right" title="Số web đang dùng: SAP làm tồn đầu kỳ, nhập / xuất sổ kho sau ngày SAP cộng lên">Đang dùng (t)</th><th className="px-2 py-1.5">Trạng thái</th></tr></thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.key} className="border-t">
                  <td className="px-2 py-1.5">{x.ten_bai}</td><td className="px-2 py-1.5 font-medium">{x.ten}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{T(x.sap)}</td><td className="px-2 py-1.5 text-right tabular-nums text-muted-foreground">{x.xuat ? "−" + so(x.xuat) : "—"}</td><td className="px-2 py-1.5 text-right tabular-nums">{T(x.so)}</td>
                  <td className={cn("px-2 py-1.5 text-right tabular-nums", x.tt === "lech" && "font-semibold text-warn")}>{x.chenh == null ? "—" : (x.chenh > 0 ? "+" : "") + so(x.chenh)}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{T(x.hien)}</td>
                  <td className="px-2 py-1.5"><Badge tone={TRANG_THAI_SAP[x.tt].tone === "muted" ? "outline" : TRANG_THAI_SAP[x.tt].tone}>{TRANG_THAI_SAP[x.tt].ten}</Badge></td>
                </tr>))}
              {!rows.length && <tr><td colSpan={8} className="px-2 py-6 text-center text-muted-foreground">Không có gian / lô nào.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">
          <b>SAP khác sổ kho</b>: lệch trên 0,5 t. <b>Sổ kho cập nhật sau SAP</b>: đã có nhập / xuất / khai tồn ở sổ kho sau ngày nhập file nên số đang dùng khác số SAP (đúng quy tắc: SAP làm mặc định, điền sổ kho thì theo sổ kho).
          SAP được coi là ảnh chụp đủ của gian / lô: hàng có trong sổ kho mà không có dòng SAP cùng tên được đặt về 0 từ ngày SAP.
        </p>
      </section>
    </div>
  );
}
