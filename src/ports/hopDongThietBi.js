// HỢP ĐỒNG lớp dữ liệu của phần THIẾT BỊ CƠ GIỚI (Giai đoạn 1 kiến trúc Backend độc lập nhà cung cấp, 20/12/2026).
// Giao diện Thiết bị cơ giới chỉ biết các hàm này (qua useThietBi().api); adapter Supabase: src/adapters/supabase/thietBi.js; demo: src/adapters/demo/thietBi.js.
export const HOP_DONG_THIET_BI = [
  "getSession", "onAuth", "signIn", "signOut", "getRole",
  "loadAll", "savePlanParams", "insertPlanJob", "updatePlanJob",
  "deletePlanJob", "reorderPlanJobs", "importDemands", "insertDemand", "updateDemand",
  "deleteDemand", "insertAssignments", "dauVanTay", "viecNenLog", "donNhuCauCu",
  "upsertCoDinh", "deleteCoDinh", "updateAssignment", "deleteAssignment", "saveTbGanSl",
  "deleteTbGanSl", "upsertHangHoa", "deleteHangHoa", "deleteHangHoas", "saveThietBiGan",
  "saveMetaSuKien", "saveNhaThau", "saveToTruong", "saveMapPt", "insertEvent",
  "updateEvent", "deleteEvent", "upsertVehicles", "deleteVehicle", "deleteVehicles",
  "renameTo", "upsertStaff", "deleteStaff", "deleteStaffs", "deleteSampleStaff",
  "upsertCaKip", "upsertHeadcount", "saveThongTinCa", "upsertHeadcountTo", "docChienDich",
  "docThucTeCD", "luuChienDich", "xoaChienDich", "luuThucTeCD",
];
// Công khai ở adapter Supabase nhưng chỉ dùng nội bộ (loadAll gọi): không thuộc hợp đồng, adapter khác không cần có.
export const NOI_BO_THIET_BI = ["loadPlan"];
export const thieuHamTB = (api) => HOP_DONG_THIET_BI.filter((h) => typeof api[h] !== "function");
export const thuaHamTB = (api) => Object.keys(api).filter((k) => typeof api[k] === "function" && !HOP_DONG_THIET_BI.includes(k) && !NOI_BO_THIET_BI.includes(k));
