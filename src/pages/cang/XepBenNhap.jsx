import { useEffect, useMemo, useState } from "react";
import { FlaskConical, Save, SaveAll, Trash2, Undo2, X, Check, Plus, ArrowRight, AlertTriangle } from "lucide-react";
import { useApp } from "@/store";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { NgayGio } from "@/components/ui/ngaygio";
import { Dialog } from "@/components/ui/dialog";
import { ConfirmButton } from "@/components/common";
import { ngayGio, ms, toLocalInput, fromLocalInput } from "@/lib/format";
import { soThayDoi, ghiDoi, boDoi, themShift, boShift, keHoachApDung, moTaDoi, nhapMoi } from "@/lib/xepBenNhap";
import { recShift } from "@/lib/danTauXuLy";
import { tenBen } from "./BangTauBen";

// XẾP BẾN NHÁP (anh Sỹ 19/12/2026): thanh điều khiển phương án nháp trên Linetime. Kéo thả / kéo giãn ở Lịch cầu bến chỉ đổi PHƯƠNG ÁN (viền vàng), không ghi vào chuyến thật.
// Lưu nhiều phương án có tên, mở lại, so sánh với thực tế, thêm chuyển bến (shifting), rồi bấm Áp dụng để ghi một lần.
export default function XepBenNhap({ nhap, setNhap, onThoat }) {
  const { D, api, run, toast, quyen } = useApp();
  const [ds, setDs] = useState(undefined); // undefined = đang tải · null = chưa chạy SQL 43 · [] danh sách phương án
  const [xem, setXem] = useState(false);   // bảng thay đổi
  const [ap, setAp] = useState(false);     // hộp xác nhận áp dụng
  const [sh, setSh] = useState(null);      // { id, ben, den } đang thêm chuyển bến
  const tai = async () => setDs(await api.docXepBenNhap());
  useEffect(() => { tai(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const n = soThayDoi(nhap), chuaCoSql = ds === null;
  const dong = useMemo(() => Object.entries(nhap.doi).map(([id, d]) => ({ id, d })).sort((a, b) => String(a.d.tau).localeCompare(String(b.d.tau))), [nhap]);
  const ke = useMemo(() => (ap ? keHoachApDung(nhap, D.voyages, { now: D.now, coSql28: D.coSql28, stops: D.stops || [] }) : null), [ap, nhap, D]);

  const luu = async (moi) => {
    const ten = (nhap.ten || "").trim() || `Phương án ${ngayGio(Date.now())}`;
    const r = await run(() => api.luuXepBenNhap({ id: moi ? undefined : nhap.id || undefined, ten, thay_doi: nhap.doi, trang_thai: "nhap" }), `Đã lưu phương án "${ten}"`);
    if (r && r !== true) setNhap({ ...nhap, id: r.id, ten });
    tai();
  };
  const xoa = async () => { await run(() => api.xoaXepBenNhap(nhap.id), "Đã xóa phương án"); setNhap(nhapMoi()); tai(); };
  const mo = (id) => { const r = ds?.find((x) => String(x.id) === String(id)); if (r) setNhap({ id: r.id, ten: r.ten, doi: r.thay_doi || {} }); };

  const apDung = async () => {
    const { ops } = ke;
    const viec = ops.flatMap((o) => [
      ...(Object.keys(o.patch).length ? [() => api.updateVoyage(o.id, o.patch)] : []),
      ...o.shifts.map((s) => () => api.addStop(recShift(o.id, s, D.coSql28))),
    ]);
    const r = await run(async () => {
      for (let i = 0; i < viec.length; i += 6) await Promise.all(viec.slice(i, i + 6).map((f) => f())); // 6 lệnh một lượt
      if (!chuaCoSql) await api.luuXepBenNhap({ id: nhap.id || undefined, ten: (nhap.ten || "").trim() || `Phương án ${ngayGio(Date.now())}`, thay_doi: nhap.doi, trang_thai: "da_ap_dung", ap_dung_luc: new Date().toISOString() });
    }, `Đã áp dụng phương án: ${ops.length} chuyến`);
    if (r) { setAp(false); setNhap(null); onThoat?.(); }
  };

  const themChuyenBen = () => {
    const d = nhap.doi[sh.id];
    if (!sh.ben || !sh.den) return toast("Chọn bến mới và giờ cập bến mới", "bad");
    const den = fromLocalInput(sh.den);
    if (!(ms(den) > ms(d.moi.etb)) || (d.moi.etd && !(ms(den) < ms(d.moi.etd)))) return toast("Giờ cập bến mới phải nằm giữa ETB và ETD của chuyến", "bad");
    setNhap(themShift(nhap, sh.id, { ben_ma: sh.ben, den }));
    setSh(null);
  };
  const optBen = D.berths.map((b) => [b.ma, tenBen(b.ma)]);

  return (
    <div className="mb-3 rounded-md border-2 border-amber-400/70 bg-amber-50/60 p-3 text-sm dark:bg-amber-950/20" role="region" aria-label="Xếp bến nháp">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-300"><FlaskConical className="size-4" />XẾP BẾN NHÁP</span>
        <span className="text-xs text-muted-foreground">Kéo thả thanh tàu (chưa cập bến) hoặc kéo mép để thử phương án. Chưa ghi vào chuyến thật cho tới khi bấm <b>Áp dụng</b>.</span>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <Input className="h-8 w-48" placeholder="Tên phương án" value={nhap.ten} onChange={(e) => setNhap({ ...nhap, ten: e.target.value })} />
          {ds?.length > 0 && <NativeSelect className="h-8 w-44" value="" onChange={(e) => e.target.value && mo(e.target.value)} placeholder="Mở phương án đã lưu…"
            options={ds.map((r) => [r.id, `${r.ten || "(không tên)"}${r.trang_thai === "da_ap_dung" ? " · đã áp dụng" : ""}`])} />}
          <Button size="sm" variant="outline" disabled={chuaCoSql || !n} onClick={() => luu(false)} title={chuaCoSql ? "Chưa chạy SQL 43: chưa lưu được phương án" : "Lưu phương án đang xếp"}><Save />Lưu</Button>
          {nhap.id && <Button size="sm" variant="outline" disabled={chuaCoSql} onClick={() => luu(true)} title="Lưu thành một phương án mới (giữ nguyên bản đã lưu)"><SaveAll />Lưu bản mới</Button>}
          {nhap.id && <ConfirmButton size="sm" variant="outline" className="text-bad" onConfirm={xoa} confirmText="Bấm lần nữa để xóa phương án"><Trash2 />Xóa</ConfirmButton>}
          <Button size="sm" variant="outline" disabled={!n} onClick={() => setNhap({ ...nhap, doi: {} })} title="Bỏ mọi thay đổi trong phương án này"><Undo2 />Làm lại</Button>
          <Button size="sm" disabled={!n || !quyen.nhap} onClick={() => setAp(true)}><Check />Áp dụng ({n})</Button>
          <Button size="sm" variant="ghost" onClick={onThoat} title="Thoát chế độ nháp (không áp dụng)"><X />Thoát</Button>
        </div>
      </div>
      {chuaCoSql && <div className="mt-1.5 flex items-center gap-1.5 text-xs text-warn"><AlertTriangle className="size-3.5" />Chưa chạy SQL 43 trong Supabase: vẫn xếp thử và áp dụng được, nhưng chưa lưu được phương án để mở lại.</div>}
      <div className="mt-2">
        <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => setXem(!xem)}>{n ? `${n} chuyến thay đổi` : "Chưa có thay đổi nào"}{n ? (xem ? " ▲ ẩn" : " ▼ xem so sánh") : ""}</button>
        {xem && n > 0 && (
          <div className="scroll-x mt-1.5 max-h-72 rounded-md border bg-card">
            <table className="tbl">
              <thead><tr><th>Tàu</th><th>Thay đổi (thật → nháp)</th><th>Chuyển bến</th><th /></tr></thead>
              <tbody>
                {dong.map(({ id, d }) => (
                  <tr key={id}>
                    <td className="whitespace-nowrap font-medium">{d.tau}</td>
                    <td>{moTaDoi(d).map((t) => <div key={t.k} className="flex flex-wrap items-center gap-1 text-xs"><b className="w-9">{t.k}</b><span className="text-muted-foreground tabular-nums">{t.gio ? ngayGio(t.cu) : t.cu}</span><ArrowRight className="size-3" /><b className="tabular-nums">{t.gio ? ngayGio(t.moi) : t.moi}</b></div>)}</td>
                    <td className="text-xs">
                      {(d.shifts || []).map((s, i) => <div key={i} className="flex items-center gap-1">→ <b>{tenBen(s.ben_ma)}</b> lúc <span className="tabular-nums">{ngayGio(s.den)}</span><button type="button" className="text-bad" aria-label="Bỏ chuyển bến" onClick={() => setNhap(boShift(nhap, id, i))}><X className="size-3" /></button></div>)}
                      {sh?.id === id
                        ? <div className="mt-1 flex flex-wrap items-center gap-1">
                            <NativeSelect className="h-7 w-28" value={sh.ben} onChange={(e) => setSh({ ...sh, ben: e.target.value })} placeholder="Bến mới" options={optBen} />
                            <NgayGio value={sh.den} onChange={(v) => setSh({ ...sh, den: v })} className="w-44" />
                            <Button size="xs" onClick={themChuyenBen}><Check />Thêm</Button><Button size="xs" variant="ghost" onClick={() => setSh(null)}><X /></Button>
                          </div>
                        : <button type="button" className="mt-0.5 flex items-center gap-1 text-primary hover:underline" onClick={() => setSh({ id, ben: "", den: toLocalInput(d.moi.etb) })}><Plus className="size-3" />chuyển bến</button>}
                    </td>
                    <td><Button size="xs" variant="ghost" className="text-bad" title="Bỏ thay đổi của chuyến này" onClick={() => setNhap(boDoi(nhap, id))}><Undo2 /></Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {ap && ke && (
        <Dialog open onOpenChange={(o) => !o && setAp(false)} title="Áp dụng phương án nháp" nho="38rem">
          <div className="grid gap-3 text-sm">
            <div>Sẽ ghi vào <b>{ke.ops.length}</b> chuyến thật: bến, ETB, ETD{ke.ops.some((o) => o.shifts.length) ? ` và ${ke.ops.reduce((s, o) => s + o.shifts.length, 0)} lần chuyển bến` : ""}. Ghi một lần, không hoàn tác tự động.</div>
            {ke.xungDot.length > 0 && (
              <div className="rounded-md border border-warn/50 bg-warn/10 p-2 text-xs">
                <div className="mb-1 flex items-center gap-1 font-semibold text-warn"><AlertTriangle className="size-3.5" />{ke.xungDot.length} chuyến cần xem lại (phương án sẽ GHI ĐÈ):</div>
                {ke.xungDot.map((x) => <div key={x.id}>• <b>{x.tau}</b>: {x.ly}</div>)}
              </div>
            )}
            <div className="scroll-x max-h-60 rounded-md border">
              <table className="tbl"><tbody>{ke.ops.map((o) => <tr key={o.id}><td className="font-medium">{o.tau}</td><td className="text-xs text-muted-foreground">{Object.keys(o.patch).filter((k) => k !== "vi_tri").map((k) => ({ ben_ma: "bến", ben_phu: "bến phụ", etb: "ETB", etd: "ETD" }[k] || k)).join(", ")}{o.shifts.length ? ` · +${o.shifts.length} chuyển bến` : ""}</td></tr>)}</tbody></table>
            </div>
            <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setAp(false)}>Hủy</Button><Button onClick={apDung}><Check />Áp dụng {ke.ops.length} chuyến</Button></div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
