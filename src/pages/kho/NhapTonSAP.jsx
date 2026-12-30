import { useEffect, useMemo, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { useApp } from "@/store";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Field } from "@/components/ui/input";
import { so } from "@/lib/format";
import { cn } from "@/lib/utils";
import { doanCot, docCuon, dungSoDo, doiSoatCuon } from "@/lib/hspm";
import { DS_KHO } from "@/lib/hrc";
import { TRUONG_TON, goiYCot, timDongTieuDe, nhanDangFileTon, docBangTonThepDai, tomTatGianLo, nenDong } from "@/lib/tonThepDai";

// NHẬP FILE TỒN SAP — MỘT NƠI cho cả file HRC và file thép dài (anh Sỹ 30/12/2026). Web tự nhận file nào theo tiêu đề (có thể chọn lại bằng tay):
//   · HRC (thép cuộn cán nóng): ID cuộn + vị trí HA01X01… → ảnh chụp theo ngày ở hspm_ton_cuon (SQL 46), vẽ ở Sơ đồ cuộn HSPM / HRC1 / HRC2.
//   · Thép dài: dòng theo Material (Plant, Storage Location, Gian1…) → ảnh chụp theo ngày ở ton_thep_dai (SQL 48); Điều hành TTP lấy tồn từ đây, sổ kho lấy tồn đầu kỳ theo Gian/lô từ đây.
const T = (v, d = 1) => (v == null ? "—" : so(v, d));
const ngayVN = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : "—");
const TEN_LOAI = { hrc: "HRC (thép cuộn cán nóng)", thep_dai: "Thép dài (Điều hành TTP)" };

export default function NhapTonSAP({ sua, homNay, onXong }) {
  const { api, toast, fail, quyen } = useApp();
  const [f, setF] = useState(null), [dang, setDang] = useState(false), [loai, setLoai] = useState("tu_nhan"), [ngay, setNgay] = useState(homNay), [daCo, setDaCo] = useState(undefined);
  const [anhXa, setAnhXa] = useState({}), [donVi, setDonVi] = useState("tu_dong");                 // HRC
  const [anhXaDai, setAnhXaDai] = useState({}), [donViDai, setDonViDai] = useState("1"), [kieuSo, setKieuSo] = useState("en"); // thép dài
  const xl = useRef(null);
  const taiTT = () => api.docTonThepDaiTT().then(setDaCo).catch(() => setDaCo(null));
  useEffect(() => { taiTT(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const doc = async (file) => {
    if (!file) return;
    setDang(true);
    try {
      const XLSX = await import("xlsx"); xl.current = XLSX;
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: false });
      let tot = null; // sheet có hàng tiêu đề khớp nhất (file thép dài có "Data (2)" và "Sheet1")
      for (const ten of wb.SheetNames) {
        const ws = wb.Sheets[ten], hang = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "", blankrows: true }), td = timDongTieuDe(hang);
        if (td.score && (!tot || td.score > tot.td.score)) tot = { ten, ws, hang, td };
      }
      if (!tot) throw new Error("Không thấy hàng tiêu đề (cần có cột Material hoặc ID Cuộn Bó) trong file");
      const tieuDe = tot.hang[tot.td.row].map((c) => String(c ?? "").trim()), dong = tot.hang.slice(tot.td.row + 1), dau = XLSX.utils.decode_range(tot.ws["!ref"] || "A1").s.r;
      const doan = nhanDangFileTon(tieuDe);
      setF({ ten: file.name, tieuDe, dong, hdr: tot.td.row, dau, ws: tot.ws, sheet: tot.ten, date1904: !!wb.Workbook?.WBProps?.date1904, doan });
      setAnhXa(doanCot(tieuDe)); setAnhXaDai(goiYCot(tieuDe)); setLoai("tu_nhan");
    } catch (e) { fail(e); } finally { setDang(false); }
  };
  const loaiHL = f ? (loai === "tu_nhan" ? f.doan : loai) : null;

  // ---- HRC ----
  const cuon = useMemo(() => (f && loaiHL === "hrc" ? docCuon(f.dong, anhXa, { donVi }) : []), [f, loaiHL, anhXa, donVi]);
  const coNgay = cuon.filter((c) => c.n).length, dsKho = useMemo(() => (cuon.length ? DS_KHO.map((kho) => [kho, doiSoatCuon(dungSoDo(cuon, { homNay, kho }))]) : []), [cuon, homNay]);
  // ---- Thép dài ----
  const dai = useMemo(() => {
    if (!f || loaiHL !== "thep_dai") return null;
    const layBatch = (i, c) => { const o = f.ws[xl.current.utils.encode_cell({ r: f.dau + f.hdr + 1 + i, c })]; return o ? xl.current.utils.format_cell(o) : null; }; // batch theo định dạng ô: giữ số 0 đầu
    return docBangTonThepDai(f.dong, anhXaDai, { donVi: +donViDai, kieuSo, date1904: f.date1904, layBatch, dongTieuDe: f.hdr + f.dau });
  }, [f, loaiHL, anhXaDai, donViDai, kieuSo]);
  const daiTong = useMemo(() => (dai ? dai.data.reduce((s, r) => s + r.qty, 0) / 1000 : 0), [dai]);
  const daiCoGian = useMemo(() => (dai ? dai.data.filter((r) => r.gianLo).length : 0), [dai]);
  const duocLuu = sua || quyen?.ttp;

  const luu = async () => {
    setDang(true);
    try {
      if (loaiHL === "hrc") {
        if (!cuon.length) return toast("Chưa có cuộn nào để lưu", "warn");
        await api.luuTonCuonHSPM(ngay, cuon.map((c) => ({ i: c.i, v: c.v, t: c.t, n: c.n, h: c.h })));
        toast(`Đã lưu ${cuon.length} cuộn HRC (tồn ngày ${ngayVN(ngay)})`);
      } else if (loaiHL === "thep_dai") {
        if (!dai?.data.length || dai.errors.length) return toast("Chưa có dòng hợp lệ để lưu", "warn");
        await api.luuTonThepDai(ngay, nenDong(dai.data), tomTatGianLo(dai.data, ngay), f.ten);
        toast(`Đã lưu ${so(dai.data.length, 0)} dòng tồn thép dài (tồn ngày ${ngayVN(ngay)}). Điều hành TTP bấm "Cập nhật dữ liệu" để lấy tồn mới`);
        taiTT();
      } else return toast("Chọn loại file trước", "warn");
      onXong();
    } catch (e) { fail(e); } finally { setDang(false); }
  };
  const cot = (k, nhan, goiY) => (
    <Field label={nhan} hint={goiY}>
      <NativeSelect value={anhXa[k] ?? ""} onChange={(e) => setAnhXa((a) => ({ ...a, [k]: e.target.value === "" ? undefined : +e.target.value }))} placeholder="(không có)" options={(f?.tieuDe || []).map((t, i) => [i, t || `Cột ${i + 1}`])} />
    </Field>
  );
  const sanSang = loaiHL === "hrc" ? cuon.length > 0 : loaiHL === "thep_dai" ? !!dai?.data.length && !dai.errors.length : false;
  return (
    <div className="grid gap-3 rounded-lg border bg-card p-3">
      <div className="text-sm font-semibold">Nhập file tồn SAP (HRC và thép dài, một nơi)</div>
      <p className="text-xs text-muted-foreground">Chọn file Excel tồn kho từ SAP: web tự nhận là file <b>HRC</b> (vẽ lên Sơ đồ cuộn HSPM / HRC1 / HRC2) hay file <b>thép dài</b> (Điều hành TTP và sổ kho lấy tồn từ đây), anh kiểm tra cột rồi bấm Lưu. Mỗi ngày mỗi loại lưu một ảnh chụp riêng; các ngày cũ giữ nguyên.</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span>Tồn <b className="text-foreground">thép dài</b> hiện có: {daCo === undefined ? "đang tải…" : daCo ? <><b className="text-foreground">{ngayVN(daCo.ngay)}</b> · {so(daCo.so_dong, 0)} dòng{daCo.ten_file ? ` · ${daCo.ten_file}` : ""}</> : <span className="text-warn">chưa có (Điều hành TTP đang dùng tồn cũ nếu có)</span>}</span>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="inline-flex"><input type="file" accept=".xlsx,.xls,.xlsm,.xlsb" className="sr-only" onChange={(e) => { doc(e.target.files?.[0]); e.target.value = ""; }} />
          <span className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border bg-background px-3 text-sm font-medium shadow-sm hover:bg-accent"><Upload className="h-4 w-4" />{f ? "Chọn file khác" : "Chọn file Excel"}</span></label>
        {dang && !f && <span className="text-xs text-muted-foreground">Đang đọc file (file lớn có thể mất vài giây)…</span>}
        {f && <span className="text-xs text-muted-foreground">{f.ten} · sheet {f.sheet} · {so(f.dong.length, 0)} dòng</span>}
        {f && <Field label="Loại file"><NativeSelect value={loai} onChange={(e) => setLoai(e.target.value)} options={[["tu_nhan", `Tự nhận${f.doan ? `: ${TEN_LOAI[f.doan]}` : " (chưa nhận ra)"}`], ["hrc", TEN_LOAI.hrc], ["thep_dai", TEN_LOAI.thep_dai]]} /></Field>}
      </div>
      {f && !loaiHL && <div className="text-xs text-warn">Chưa nhận ra đây là file HRC hay thép dài. Anh chọn ở ô "Loại file".</div>}
      {f && loaiHL === "hrc" && <>
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {cot("id", "ID cuộn", "mã từng cuộn")}{cot("viTri", "Vị trí", "HA01X01…")}{cot("kg", "Khối lượng")}{cot("ngay", "Ngày lưu chứa", "ngày nhập kho / sản xuất")}{cot("hang", "Tên hàng")}
          <Field label="Đơn vị khối lượng"><NativeSelect value={donVi} onChange={(e) => setDonVi(e.target.value)} options={[["tu_dong", "Tự nhận"], ["kg", "kg"], ["tan", "tấn"]]} /></Field>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span><b className="text-foreground">{cuon.length}</b> cuộn lấy vào</span>
          <span className={cn(coNgay < cuon.length && "text-warn")}><b>{coNgay}</b> có ngày lưu chứa</span>
          <span>Tổng <b className="text-foreground">{T(cuon.reduce((s, c) => s + (c.t || 0), 0), 0)}</b> t</span>
        </div>
        <div className="grid gap-0.5 text-xs text-muted-foreground">
          {dsKho.map(([kho, r]) => <div key={kho.ma}><b className="text-foreground">{kho.ten}</b>: <b className="text-foreground">{so(r.nhom[0].n, 0)}</b> cuộn vẽ được{r.nhom.slice(1).filter((x) => x.n > 0 && x.k !== "khac").map((x) => <span key={x.k} className="text-warn"> · {so(x.n, 0)} {x.ten.toLowerCase()}</span>)}</div>)}
        </div>
      </>}
      {f && loaiHL === "thep_dai" && <>
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {TRUONG_TON.map(([k, nhan, bat]) => (
            <Field key={k} label={`${nhan}${bat ? " *" : ""}`}>
              <NativeSelect value={anhXaDai[k] ?? ""} onChange={(e) => setAnhXaDai((a) => ({ ...a, [k]: e.target.value === "" ? undefined : +e.target.value }))} placeholder="(không có)" options={f.tieuDe.map((t, i) => [i, t || `Cột ${i + 1}`])} />
            </Field>))}
          <Field label="Đơn vị khối lượng"><NativeSelect value={donViDai} onChange={(e) => setDonViDai(e.target.value)} options={[["1", "kg"], ["1000", "tấn"]]} /></Field>
          <Field label="Số dạng chữ"><NativeSelect value={kieuSo} onChange={(e) => setKieuSo(e.target.value)} options={[["en", "1,234.5"], ["vi", "1.234,5"]]} /></Field>
        </div>
        {dai && <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span><b className="text-foreground">{so(dai.data.length, 0)}</b> dòng hợp lệ</span>
          <span>bỏ qua <b>{so(dai.skipped, 0)}</b> dòng không có mã hàng và khối lượng trống / 0</span>
          <span className={cn(daiCoGian < dai.data.length && "text-warn")}><b>{so(daiCoGian, 0)}</b> dòng có Gian/lô</span>
          <span>Tổng <b className="text-foreground">{T(daiTong, 0)}</b> t</span>
          {dai.errors.length > 0 && <span className="font-semibold text-bad">{so(dai.errors.length, 0)} dòng cần kiểm tra, chưa lưu được</span>}
        </div>}
        {dai?.errors.length > 0 && <div className="max-h-32 overflow-auto rounded-md border border-bad/40 bg-bad/5 p-2 text-xs">{dai.errors.slice(0, 10).map((e) => <div key={e}>{e}</div>)}{dai.errors.length > 10 && <div>… và {dai.errors.length - 10} dòng nữa</div>}<div className="mt-1 text-muted-foreground">Kiểm tra cột Material, Khối lượng và định dạng số đã chọn.</div></div>}
      </>}
      {f && loaiHL && <div className="flex flex-wrap items-end gap-2">
        <Field label="Tồn của ngày"><Input type="date" value={ngay} onChange={(e) => setNgay(e.target.value)} className="w-40" /></Field>
        <Button onClick={luu} disabled={dang || !duocLuu || !sanSang || !ngay} title={duocLuu ? undefined : "Cần quyền chỉnh sửa Kho hàng kiện (hoặc Điều hành TTP)"}>{dang ? "Đang lưu…" : `Lưu ảnh chụp tồn ${loaiHL === "hrc" ? "HRC" : "thép dài"}`}</Button>
        {!duocLuu && <span className="text-xs text-muted-foreground">Cần quyền chỉnh sửa Kho hàng kiện (hoặc Điều hành TTP) để lưu.</span>}
      </div>}
    </div>
  );
}
