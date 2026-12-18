// Đọc file Excel (.xlsx dạng Buffer) thành bảng chữ y như khi bôi đen rồi dán từ Excel: mỗi ô là chữ ĐANG HIỂN THỊ (ngày giờ, số có dấu phẩy… đúng như người dùng thấy), không phải số gốc.
import * as XLSX from "xlsx";

// tenSheet trống = sheet đầu tiên có dữ liệu. Trả { bang: [[ô…]…], tenSheet, cacSheet }
export function docBangTuExcel(buffer, { tenSheet = "" } = {}) {
  const wb = XLSX.read(buffer, { type: "buffer", cellDates: false, cellNF: false });
  const ten = tenSheet ? wb.SheetNames.find((s) => s.trim().toLowerCase() === tenSheet.trim().toLowerCase()) : wb.SheetNames.find((s) => (wb.Sheets[s]?.["!ref"] || "") !== "");
  if (!ten) throw new Error(tenSheet ? `Không thấy sheet "${tenSheet}" trong file (có: ${wb.SheetNames.join(", ")})` : "File Excel không có sheet nào có dữ liệu");
  const bang = XLSX.utils.sheet_to_json(wb.Sheets[ten], { header: 1, raw: false, defval: "", blankrows: false });
  return { bang, tenSheet: ten, cacSheet: wb.SheetNames };
}
