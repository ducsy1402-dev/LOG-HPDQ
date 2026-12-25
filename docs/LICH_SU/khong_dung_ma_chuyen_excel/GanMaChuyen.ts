// OFFICE SCRIPT "GanMaChuyen" — gán MÃ CHUYẾN cho các dòng tàu chưa có mã trong file Excel lineup (anh Sỹ 24/12/2026).
// Cách dùng: docs/HUONG_DAN_MA_CHUYEN_EXCEL.md. Script KHÔNG sửa ô nào khác ngoài ô MÃ CHUYẾN trống của dòng đã có TÊN TÀU, không xóa gì, chạy lại nhiều lần vẫn an toàn.
// Mã dạng LT26-0001 (LT + 2 số cuối của năm + số thứ tự 4 chữ số, tăng dần theo năm). Có chữ LT để Excel không tự đổi thành ngày.
function main(workbook: ExcelScript.Workbook) {
  // ====== CHỈNH 3 DÒNG NÀY CHO ĐÚNG FILE ======
  const TEN_BANG = "BangTau";      // tên Table (Table Design > Table Name)
  const COT_TEN_TAU = "TÊN TÀU";   // tiêu đề cột tên tàu (đúng chữ trong file)
  const COT_MA = "MÃ CHUYẾN";      // tiêu đề cột mã chuyến (đúng chữ trong file)
  // ============================================

  const bang = workbook.getTable(TEN_BANG);
  if (!bang) throw new Error(`Không thấy Table tên "${TEN_BANG}". Chọn một ô trong bảng tàu, vào Table Design > Table Name để đặt tên.`);
  const tieuDe = bang.getHeaderRowRange().getValues()[0].map((h) => String(h).trim().toUpperCase());
  const iTau = tieuDe.indexOf(COT_TEN_TAU.toUpperCase()), iMa = tieuDe.indexOf(COT_MA.toUpperCase());
  if (iTau < 0) throw new Error(`Không thấy cột "${COT_TEN_TAU}" trong bảng.`);
  if (iMa < 0) throw new Error(`Không thấy cột "${COT_MA}" trong bảng: thêm cột này (ở bên phải cùng) rồi chạy lại.`);

  const vung = bang.getRangeBetweenHeaderAndTotal();
  const giaTri = vung.getValues();
  const cotMa = bang.getColumns()[iMa].getRangeBetweenHeaderAndTotal();
  cotMa.setNumberFormat("@"); // cột mã luôn là chữ

  const yy = String(new Date().getFullYear() % 100).padStart(2, "0");
  const mau = new RegExp(`^LT${yy}-(\\d{4})$`);
  let lonNhat = 0;
  for (const hang of giaTri) {
    const ma = String(hang[iMa] ?? "").trim().toUpperCase().replace(/\s+/g, "");
    const m = mau.exec(ma);
    if (m) lonNhat = Math.max(lonNhat, parseInt(m[1], 10));
  }

  let soMoi = 0;
  giaTri.forEach((hang, i) => {
    const ten = String(hang[iTau] ?? "").trim();
    const ma = String(hang[iMa] ?? "").trim();
    if (!ten || ma) return; // dòng không có tên tàu, hoặc đã có mã: giữ nguyên
    lonNhat++; soMoi++;
    cotMa.getCell(i, 0).setValue(`LT${yy}-${String(lonNhat).padStart(4, "0")}`);
  });
  console.log(soMoi ? `Đã gán ${soMoi} mã mới (mã lớn nhất hiện tại: LT${yy}-${String(lonNhat).padStart(4, "0")}).` : "Không có dòng nào thiếu mã.");
}
