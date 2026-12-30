(()=>{
'use strict';
const cfg=window.STOCK_SUPABASE,empty=()=>({stock:[],orders:[],demo:false,stockTime:'',orderTime:''});
state=empty();let client,member=null,user=null,revision=0,busy=false,unsent=null,booting=true,loggingIn=false,loading=false,dirtyRevision=null,importDrafts={};
const cloudStatus=document.querySelector('#cloudstatus'),authError=document.querySelector('#autherror');
let toastT;function statusText(message,error=false){clearTimeout(toastT);cloudStatus.textContent=message;const dang=/^Đang /.test(message);cloudStatus.className='toastttp'+(error?' warn':dang?' busy':' ok');cloudStatus.hidden=!message;if(message&&!error&&!dang)toastT=setTimeout(()=>{cloudStatus.hidden=true},4500)} // đã lưu = thông báo nổi tự tắt như web chính; đang lưu = giữ tới khi xong; lỗi = giữ
function lock(message=''){resetCargoDraft();resetExportPlanDraft();inventoryCapacityDraft=null;importDrafts={};unsent=null;dirtyRevision=null;document.body.classList.add('auth-locked');member=user=null;state=empty();refreshDispatch();dispatchPending=null;computed=[];pending=null;revision=0;const modal=document.querySelector('#modal');if(modal.open)modal.close();document.querySelector('#modalbody').innerHTML='';document.querySelector('#app').innerHTML='';document.querySelector('#accountbadge').textContent='';authError.textContent=message}
function messageFor(error){const msg=String(error?.message||error||'');if(error?.code==='40001')return 'Dữ liệu đã được sửa trên thiết bị khác. Tải bản chưa lưu để giữ lại, sau đó bấm Cập nhật dữ liệu và thực hiện lại thay đổi.';if(/Invalid capacity settings/.test(msg))return 'Cần chạy file sql/44_dieu_hanh_ttp.sql trong Supabase SQL Editor (SQL 44 của web chính).';if(/ttp_save_import_patch/.test(msg)&&/PGRST202|schema cache|does not exist/.test(msg+' '+error?.code))return 'Cần chạy file sql/44_dieu_hanh_ttp.sql trong Supabase SQL Editor (SQL 44 của web chính).';if(/ttp_save_inventory_capacity/.test(msg)&&/PGRST202|schema cache|does not exist/.test(msg+' '+error?.code))return 'Cần chạy file sql/44_dieu_hanh_ttp.sql trong Supabase SQL Editor (SQL 44 của web chính).';if(/ttp_save_export_plan/.test(msg)&&/PGRST202|schema cache|does not exist/.test(msg+' '+error?.code))return 'Cần chạy file sql/44_dieu_hanh_ttp.sql trong Supabase SQL Editor (SQL 44 của web chính).';if(/ttp_save_cargo_requests/.test(msg)&&/PGRST202|schema cache|does not exist/.test(msg+' '+error?.code))return 'Cần chạy file sql/44_dieu_hanh_ttp.sql trong Supabase SQL Editor (SQL 44 của web chính).';if(/PGRST20[025]|42P01|schema cache|does not exist/.test(msg+' '+error?.code))return 'Chưa thiết lập cơ sở dữ liệu Điều hành TTP. Quản trị cần chạy file sql/44_dieu_hanh_ttp.sql trong Supabase.';if(/Invalid login credentials/i.test(msg))return 'Chưa đăng nhập web chính.';if(/Email not confirmed/i.test(msg))return 'Email chưa được xác nhận. Kiểm tra email hoặc liên hệ quản trị.';if(error?.code==='57014'||/statement timeout/i.test(msg))return 'Supabase xử lý quá thời gian cho phép. Dữ liệu chưa được lưu; giữ nguyên form và thử lưu lại.';if(/Failed to fetch|NetworkError|Load failed/i.test(msg))return 'Không kết nối được Supabase. Kiểm tra mạng rồi thử lại.';if(error?.code==='55P03'||/lock timeout/i.test(msg))return 'Dữ liệu đang được một thao tác khác cập nhật. Chờ hoàn tất rồi bấm Thử lưu lại; file nhập vẫn được giữ.';if(error?.code==='42501')return 'Tài khoản không có quyền thực hiện thao tác này.';return msg||'Không thực hiện được yêu cầu. Vui lòng thử lại.'}
// Điều hành TTP dùng CHUNG đăng nhập và phân quyền của web chính (cầu nối window.parent.__lgTTP do web chính đưa vào):
// Admin = quản trị hoặc tài khoản có mục chỉnh sửa "Điều hành TTP" (được nhập / sửa dữ liệu); còn lại là Viewer (chỉ xem, xuất báo cáo).
const bridge=()=>{try{return window.parent!==window?window.parent.__lgTTP:null}catch(e){return null}};
async function getMembership(){const b=bridge();if(!b)throw Error('Điều hành TTP chỉ chạy bên trong web chính. Hãy mở từ nút Điều hành TTP ở Khai thác kho bãi › Kho hàng kiện.');const u=b.nguoiDung();if(!u?.id)throw Error('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại ở web chính.');return {user:{id:u.id,email:u.email||''},member:{role:u.sua?'admin':'viewer',active:true}}}
function applyPermissions(){const admin=member?.active&&member.role==='admin';document.querySelector('#demo').hidden=true;document.querySelectorAll('[data-tab="import"]').forEach(el=>el.hidden=!admin);document.querySelectorAll('#app input[type="file"],#app textarea,#app .order').forEach(el=>el.disabled=!admin||busy||loading||(!!unsent&&!Object.keys(importDrafts).length));document.querySelectorAll('#app button').forEach(el=>{const text=el.textContent;if(/Nhập dữ liệu|Cập nhật tồn kho|Đọc dữ liệu đã dán|Đặt lại dữ liệu chung/.test(text))el.hidden=!admin;});if((tab==='import'||tab==='accounts')&&!admin){tab='check';render()}}
function editBlockReason(){if(!user||member?.role!=='admin'||!member?.active)return 'Bạn cần quyền Admin để cập nhật dữ liệu.';if(busy||loading)return 'Đang đồng bộ dữ liệu. Vui lòng chờ.';if(unsent)return 'Có thay đổi chưa lưu. Hãy xử lý thông báo đồng bộ phía trên trước khi chỉnh tiếp.';return ''}
function canEdit(){const reason=editBlockReason();if(reason){alert(reason);return false}return true}
function showSaveError(error,retryAction=null){statusText('CHƯA LƯU LÊN DỮ LIỆU CHUNG. '+messageFor(error),true);const buttons=document.createElement('div');buttons.className='toolbar';const backup=document.createElement('button');backup.className='secondary';backup.textContent='Tải bản chưa lưu';backup.onclick=()=>downloadJSON(unsent,'Ton_xuat_chua_luu.json');buttons.append(backup);if(error?.code!=='40001'||Object.keys(importDrafts).length){const retry=document.createElement('button');retry.textContent='Thử lưu lại';retry.onclick=()=>retryAction?retryAction():Object.keys(importDrafts).length?saveImportDrafts():saveSnapshot(unsent,true);buttons.append(retry)}cloudStatus.append(buttons)}
function downloadJSON(value,name){const url=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
async function saveSnapshot(next,retry=false){if(!retry&&!canEdit())return false;if(!next||next.demo)return false;const snapshot=JSON.parse(JSON.stringify(next));if(!retry)dirtyRevision=revision;busy=true;unsent=snapshot;statusText('Đang lưu thay đổi lên dữ liệu chung…');applyPermissions();try{const {data,error}=await ghiTrang(snapshot);if(error)throw error;revision=Number(data.revision);unsent=null;dirtyRevision=null;state=snapshot;render();statusText('Đã lưu · phiên bản '+revision);return true}catch(error){showSaveError(error);return false}finally{busy=false;applyPermissions()}}
// Order writes send only the small request list; inventory stays on the server.
async function saveCargoRequests(rows,retry=false){
 if(!retry&&!canEdit())return false;
 if(busy||loading||!Array.isArray(rows)||state.demo)return false;
 const requests=JSON.parse(JSON.stringify(rows)),snapshot={...state,cargoRequests:requests};
 if(!retry)dirtyRevision=revision;
 busy=true;unsent=snapshot;statusText('Đang lưu Order lên dữ liệu chung…');applyPermissions();
 try{
  const {data,error}=await client.rpc('ttp_save_cargo_requests',{p_requests:requests,p_expected_revision:dirtyRevision});
  if(error)throw error;
  revision=Number(data.revision);unsent=null;dirtyRevision=null;state=snapshot;render();
  statusText('Đã lưu Order · phiên bản '+revision);return true;
 }catch(error){showSaveError(error,()=>saveCargoRequests(requests,true));const result=document.querySelector('#cargo-save-result');if(result)result.textContent='Chưa lưu Order. '+messageFor(error);return false}
 finally{busy=false;applyPermissions()}
}
async function saveExportPlan(month,plan,retry=false){
 if(!retry&&!canEdit())return false;if(busy||loading||state.demo)return false;
 const savedPlan=JSON.parse(JSON.stringify(plan)),snapshot={...state,exportPlans:{...(state.exportPlans||{}),[month]:savedPlan}};
 if(!retry)dirtyRevision=revision;busy=true;unsent=snapshot;statusText('Đang lưu kế hoạch xuất và tồn kho…');applyPermissions();
 try{const {data,error}=await client.rpc('ttp_save_export_plan',{p_month:month,p_plan:savedPlan,p_expected_revision:dirtyRevision});if(error)throw error;revision=Number(data.revision);unsent=null;dirtyRevision=null;state=snapshot;exportPlanDraft=null;resetExportPlanImport();render();statusText('Đã lưu kế hoạch · phiên bản '+revision);if(window.TTP_CHUNG)Promise.resolve(window.TTP_CHUNG.ghiDuongBo(month,savedPlan)).then(r=>{if(r)statusText('Đã lưu kế hoạch · Phiên bản '+revision+' · đường bộ sang web chính: ghi '+r.ghi+' ngày'+(r.giuNguyen?', giữ số có sẵn '+r.giuNguyen+' ngày':'')+(r.kh==='ghi'?', kế hoạch tháng đã ghi':''))}).catch(e=>statusText('Đã lưu kế hoạch. Chưa ghi được đường bộ sang web chính: '+(e&&e.message||e),true));return true}
 catch(error){showSaveError(error,()=>saveExportPlan(month,savedPlan,true));const result=document.querySelector('#ep-result');if(result)result.textContent='Chưa lưu kế hoạch. '+messageFor(error);return false}
 finally{busy=false;applyPermissions()}
}
async function saveInventoryCapacity(capacities,retry=false){
 if(!retry&&!canEdit())return false;if(busy||loading||state.demo)return false;
 const settings=JSON.parse(JSON.stringify(capacities)),snapshot={...state,inventoryCapacity:settings};
 if(!retry)dirtyRevision=revision;busy=true;unsent=snapshot;statusText('Đang lưu sức chứa kho…');applyPermissions();
 try{const {data,error}=await client.rpc('ttp_save_inventory_capacity',{p_capacity:settings,p_expected_revision:dirtyRevision});if(error){if(/Invalid capacity settings/.test(String(error.message||'')))error.message='Dữ liệu sức chứa không hợp lệ hoặc chưa chạy sql/44_dieu_hanh_ttp.sql.';throw error}revision=Number(data.revision);unsent=null;dirtyRevision=null;state=snapshot;inventoryCapacityDraft=null;render();statusText('Đã lưu sức chứa kho · Phiên bản '+revision);return true}
 catch(error){showSaveError(error,()=>saveInventoryCapacity(settings,true));const result=document.querySelector('#inventory-capacity-result');if(result)result.textContent='Chưa lưu sức chứa. '+messageFor(error);return false}
 finally{busy=false;applyPermissions()}
}
function canImport(){
 if(!user||member?.role!=='admin'||!member?.active){alert('Bạn cần quyền Admin để nhập dữ liệu.');return false}
 if(busy||loading){alert('Đang lưu hoặc tải dữ liệu chung. Vui lòng chờ hoàn tất rồi chọn file.');return false}
 if(unsent&&!Object.keys(importDrafts).length){alert('Có thay đổi chưa lưu. Hãy thử lưu lại trước khi nhập file.');return false}return true;
}
async function importData(type,rows,meta){
 if(!canImport()||!['stock','orders','dispatch'].includes(type)||!Array.isArray(rows))return false;
 importDrafts[type]={rows:JSON.parse(JSON.stringify(rows)),time:meta.time,summary:meta.summary,fileName:meta.fileName||'',context:meta.context||null,dataId:crypto.randomUUID()};
 state={...state,[type]:rows,[type==='stock'?'stockTime':type==='orders'?'orderTime':'dispatchTime']:meta.time,importSummary:meta.summary,demo:false};if(type==='dispatch')state.dispatchContext=meta.context;
 return saveImportDrafts();
}
function sameImportedRows(a,b){return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((row,i)=>{const other=b[i];if(!row||!other)return row===other;const keys=Object.keys(row);return keys.length===Object.keys(other).length&&keys.every(key=>Object.prototype.hasOwnProperty.call(other,key)&&row[key]===other[key])})}
async function saveImportDrafts(){
 if(busy||loading||!Object.keys(importDrafts).length)return false;
 const drafts=importDrafts;busy=true;unsent=JSON.parse(JSON.stringify(state));statusText('Đang kiểm tra dữ liệu mới nhất và lưu file nhập…');applyPermissions();
 try{
  for(let attempt=0;attempt<3;attempt++){
   const {data:latest,error:readError}=await client.from('ttp_trang_thai').select('payload,revision,updated_at').eq('id',true).single();if(readError)throw readError;
   if(!Array.isArray(latest?.payload?.stock)||!Array.isArray(latest?.payload?.orders)||!Number.isFinite(Number(latest.revision)))throw Error('Dữ liệu chung không hợp lệ. File mới vẫn được giữ để thử lại.');
   const candidate=ganTon({...window.TTP_NEN.moTrang(latest.payload),demo:false}),patch={demo:false};let alreadySaved=true;
   for(const [type,draft] of Object.entries(drafts)){const timeKey=type==='stock'?'stockTime':type==='orders'?'orderTime':'dispatchTime',fileKey=type==='stock'?'stockFile':type==='orders'?'orderFile':'dispatchFile',idKey=type==='stock'?'stockDataId':type==='orders'?'orderDataId':'dispatchDataId';if(type==='dispatch'&&!dispatchContextMatches(candidate,draft.context))throw Error('Bảng đầu ngày đã được thay trên thiết bị khác. Tải bản chưa lưu, cập nhật dữ liệu chung rồi chọn lại file xuất đúng ngày.');if(candidate[timeKey]!==draft.time||!sameImportedRows(candidate[type],draft.rows)||candidate[idKey]!==draft.dataId)alreadySaved=false;candidate[type]=draft.rows;if(type==='stock'&&window.TTP_CHUNG){candidate.tonGianLo=window.TTP_CHUNG.tomTatGianLo(draft.rows,typeof inventoryReportDay==='function'?inventoryReportDay():'');patch.tonGianLo=candidate.tonGianLo;alreadySaved=false}candidate[timeKey]=draft.time;candidate[fileKey]=draft.fileName;candidate[idKey]=draft.dataId;candidate.importSummary=draft.summary;Object.assign(patch,{[type]:draft.rows,[timeKey]:draft.time,[fileKey]:draft.fileName,[idKey]:draft.dataId,importSummary:draft.summary});if(type==='dispatch'){candidate.dispatchContext=draft.context;patch.dispatchContext=draft.context;if(window.TTP_CHUNG){candidate.xuatGianLo=window.TTP_CHUNG.tomTatXuat(draft.rows,candidate.stock,candidate.xuatGianLo);patch.xuatGianLo=candidate.xuatGianLo;alreadySaved=false}}}
   unsent=candidate;state=candidate;dirtyRevision=Number(latest.revision);render();
   let saved=latest;
   if(!alreadySaved){const {data,error}=await client.rpc('ttp_save_import_patch',{p_patch:window.TTP_NEN.nenTrang(patch),p_expected_revision:dirtyRevision});if(error?.code==='40001'&&attempt<2)continue;if(error)throw error;saved=data}
   revision=Number(saved.revision);unsent=null;dirtyRevision=null;importDrafts={};state=candidate;render();
   statusText('Đã lưu file nhập · phiên bản '+revision+' (file mới thay hẳn dữ liệu cũ của bảng đó)');return true;
  }
 }catch(error){render();showSaveError(error);return false}finally{busy=false;applyPermissions()}
}
// TỒN KHO LẤY TỪ SƠ ĐỒ CUỘN (anh Sỹ 30/12/2026, SQL 48): file tồn thép dài nhập MỘT NƠI ở Khai thác kho bãi › Sơ đồ cuộn; Điều hành TTP chỉ nhập Nhu cầu xuất. Web chính đưa ảnh chụp tồn mới nhất qua cầu nối __lgTTP.docTon();
// ghép vào state.stock (cùng dạng dòng như trước nên thuật toán không đổi). Khối stock cũ trong ttp_trang_thai KHÔNG bị xóa / ghi đè: các lần lưu của TTP chỉ gửi phần ngoài stock.
let tonNgoai=null;
const ngayVNTon=d=>/^\d{4}-\d{2}-\d{2}/.test(d||'')?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4):String(d||'');
function ganTon(s){if(tonNgoai&&s){s.stock=tonNgoai.rows;s.stockTime=tonNgoai.time;s.stockFile=tonNgoai.file;s.stockDataId=tonNgoai.khoa;s.tonNgoai=true}return s}
async function layTon(){const b=bridge();if(!b||typeof b.docTon!=='function')return false;try{const r=await b.docTon();if(!r||!Array.isArray(r.dong)){const co=!!tonNgoai;tonNgoai=null;return co}const khoa=r.ngay+'|'+r.so_dong+'|'+(r.tao_luc||'');if(tonNgoai&&tonNgoai.khoa===khoa)return false;tonNgoai={rows:window.TTP_NEN.mo(r.dong),time:ngayVNTon(r.ngay),file:r.ten_file||'',khoa};return true}catch(e){return false}}
function ghiTrang(snapshot){if(tonNgoai){const {stock:_a,stockTime:_b,stockFile:_c,stockDataId:_d,tonNgoai:_e,...rest}=snapshot;return client.rpc('ttp_save_import_patch',{p_patch:window.TTP_NEN.nenTrang(rest),p_expected_revision:dirtyRevision})}return client.rpc('ttp_save_state',{p_payload:window.TTP_NEN.nenTrang(snapshot),p_expected_revision:dirtyRevision})}
async function loadCloud(force=false){if(busy||loading)return;if(!force&&(inventoryCapacityDraft||pending||tab==='import'||(tab==='cargoorder'&&cargoOrderDirty())||(tab==='exportplan'&&exportPlanDirty())))return;if(unsent&&!force)return;if(unsent&&force&&!confirm('Bỏ thay đổi chưa lưu trên thiết bị này và tải dữ liệu chung? Bạn có thể tải bản chưa lưu trước.'))return;loading=true;try{const access=await getMembership();const {data,error}=await client.from('ttp_trang_thai').select('payload,revision,updated_at').eq('id',true).single();if(error)throw error;const tonDoi=await layTon();if(!Array.isArray(data?.payload?.stock)||!Array.isArray(data?.payload?.orders))throw Error('Dữ liệu chung chưa có cấu trúc hợp lệ.');member=access.member;user=access.user;const changed=force||tonDoi||Number(data.revision)!==revision;revision=Number(data.revision);if(changed){state=ganTon(window.TTP_NEN.moTrang(data.payload));state.demo=false;unsent=null;dirtyRevision=null;importDrafts={};render()}document.querySelector('#accountbadge').textContent=user.email+' · '+(member.role==='admin'?'Admin':'Viewer');applyPermissions();if(force)statusText('Đã cập nhật dữ liệu chung · phiên bản '+revision);}catch(error){if(force)throw error;if(error?.code==='42501'||/Phiên đăng nhập|Tài khoản chưa được cấp quyền/.test(String(error?.message||'')))lock(messageFor(error));else statusText('Chưa cập nhật được dữ liệu chung. Giữ nguyên dữ liệu đang xem. '+messageFor(error),true);}finally{loading=false;applyPermissions()}}
async function enter(){await loadCloud(true);document.body.classList.remove('auth-locked');authError.textContent='';applyPermissions()}
async function accounts(){document.querySelector('#app').innerHTML='<section class="panel"><h2>Tài khoản và phân quyền</h2><p>Điều hành TTP dùng chung đăng nhập và phân quyền của web chính. Quản trị cấp quyền tại <b>Phân quyền</b> của web chính (mục chỉnh sửa <b>Điều hành TTP</b> cho người được nhập / sửa; còn lại chỉ xem).</p></section>'}
window.cloudAuth={save:saveSnapshot,saveCargoRequests,saveExportPlan,saveInventoryCapacity,editBlockReason,importData,canImport,canEdit,isAdmin:()=>!!(user&&member?.active&&member.role==='admin'),accounts,applyPermissions};
window.addEventListener('beforeunload',event=>{if(busy){event.preventDefault();event.returnValue=''}}); // chỉ hỏi khi ĐANG ghi lên máy chủ (tải lại lúc đó có thể mất file vừa nhập); các trường hợp khác đã có báo lỗi trong trang, như web chính
document.querySelector('#refreshcloud').onclick=async()=>{try{await loadCloud(true)}catch(error){statusText(messageFor(error),true)}};
document.querySelector('#logoutbutton').onclick=()=>{};
document.querySelector('#loginform').onsubmit=async event=>{event.preventDefault();authError.textContent='Đang kết nối…';try{await enter()}catch(error){lock(messageFor(error))}};
try{if(!window.supabase?.createClient)throw Error('Không tải được thư viện kết nối. Hãy tải lại trang.');if(!cfg?.url)throw Error('Điều hành TTP chỉ chạy bên trong web chính. Hãy mở từ nút Điều hành TTP ở Khai thác kho bãi › Kho hàng kiện.');
// Không có phiên riêng: mọi yêu cầu mang mã truy cập của web chính (lấy mới mỗi lần, web chính tự làm mới khi hết hạn)
client=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:async(input,init)=>{const b=bridge(),t=b?await b.layToken():null,req=input instanceof Request;const h=new Headers(init?.headers||(req?input.headers:undefined));if(t)h.set('Authorization','Bearer '+t);return req?fetch(new Request(input,{...init,headers:h})):fetch(input,{...init,headers:h})}}});
enter().catch(error=>lock(messageFor(error))).finally(()=>{booting=false})}catch(error){booting=false;lock(messageFor(error))}
setInterval(()=>{if(user&&!document.hidden&&!busy&&!loading&&!unsent)loadCloud(false)},60000);
render();
})();
