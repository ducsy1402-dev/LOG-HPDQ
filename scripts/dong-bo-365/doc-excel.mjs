// Đọc file Excel (.xlsx dạng Buffer) thành bảng chữ y như khi bôi đen rồi dán từ Excel: mỗi ô là chữ ĐANG HIỂN THỊ (ngày giờ, số có dấu phẩy… đúng như người dùng thấy), không phải số gốc.
import * as XLSX from "xlsx";

// tenSheet trống = sheet đầu tiên có dữ liệu. Trả { bang: [[ô…]…] (đã bỏ dòng trống), soHang: [số dòng THẬT trong Excel của từng dòng của bảng], tenSheet, cacSheet }
// soHang (anh Sỹ 25/12/2026): web báo "Dòng 189" phải là dòng 189 THẬT trong Excel, không phải thứ tự sau khi bỏ dòng trống / dòng nằm trên vùng dữ liệu.
export function docBangTuExcel(buffer, { tenSheet = "" } = {}) {
  const wb = XLSX.read(buffer, { type: "buffer", cellDates: false, cellNF: false });
  const ten = tenSheet ? wb.SheetNames.find((s) => s.trim().toLowerCase() === tenSheet.trim().toLowerCase()) : wb.SheetNames.find((s) => (wb.Sheets[s]?.["!ref"] || "") !== "");
  if (!ten) throw new Error(tenSheet ? `Không thấy sheet "${tenSheet}" trong file (có: ${wb.SheetNames.join(", ")})` : "File Excel không có sheet nào có dữ liệu");
  const ws = wb.Sheets[ten], dau = XLSX.utils.decode_range(ws["!ref"] || "A1").s.r; // dòng đầu của vùng dữ liệu (0 = dòng 1)
  const tho = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "", blankrows: true });
  const bang = [], soHang = [];
  tho.forEach((r, i) => { if (r.some((c) => String(c ?? "").trim() !== "")) { bang.push(r); soHang.push(dau + i + 1); } });
  return { bang, soHang, tenSheet: ten, cacSheet: wb.SheetNames };
}
