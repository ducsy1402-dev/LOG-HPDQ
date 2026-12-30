// Điều hành TTP ↔ web chính: DÙNG CHUNG số liệu (anh Sỹ 19/12/2026). Không đổi thuật toán của web B; chỉ
//  (1) phủ số của web chính lên Kế hoạch xuất & tồn / báo cáo xuất bán (đường biển = sản lượng thực tế cảng, đường bộ = Đường bộ nhập / xuất, kế hoạch tháng, sức chứa);
//  (2) ghi số đường bộ nhập trong file xuất bán sang web chính (chỉ ngày web chính chưa có);
//  (3) tóm tắt tồn SAP theo Gian/lô để web chính dùng làm tồn đầu kỳ (cột Gian/lô của file tồn kho SAP).
(function(){
  var cache={};
  function cauNoi(){try{return window.parent!==window?window.parent.__lgTTP:null}catch(e){return null}}
  function so(v){var n=Number(v);return Number.isFinite(n)?n:null}
  function layThang(month){
    var b=cauNoi();if(!b||!b.docChung||cache[month])return;cache[month]={dang:true};
    b.docChung(month).then(function(du){cache[month]={du:du};if(typeof render==='function'&&typeof exportPlanMonth!=='undefined'&&exportPlanMonth===month)render()})
      .catch(function(e){cache[month]={loi:String(e&&e.message||e)}});
  }
  // Ghép số của web chính vào kế hoạch tháng (KHÔNG sửa dữ liệu đã lưu của web B; chỉ trả bản đã ghép để vẽ)
  function ghep(base,month){
    layThang(month);var c=cache[month];if(!c||!c.du)return base;var du=c.du;
    var dates=Object.keys(Object.assign({},du.cangXuat,du.boXuat)).sort();
    var coKH=so(du.cangKH)!==null||so(du.boKH)!==null;
    if(!dates.length&&!coKH&&so(du.sucChua)===null)return base;
    var out=Object.assign({},base),r0=base.salesReport||null,daily=Object.assign({},r0&&r0.daily),td=Object.assign({},r0&&r0.transportDaily);
    dates.forEach(function(d){var sea=so(du.cangXuat[d])||0,road=so(du.boXuat[d])||0,unk=(td[d]&&td[d].unknown)||0;td[d]={sea:sea,road:road,unknown:unk};daily[d]=sea+road+unk});
    var last=dates.length?dates[dates.length-1]:(r0&&r0.cutoff)||'';
    var cutoff=r0&&r0.cutoff&&r0.cutoff>last?r0.cutoff:last;
    var seaKH=so(du.cangKH),roadKH=so(du.boKH),tt=Object.assign({},r0&&r0.transportTargets);
    if(seaKH!==null)tt.sea=seaKH;if(roadKH!==null)tt.road=roadKH;
    var monthly=(seaKH!==null||roadKH!==null)?(seaKH||0)+(roadKH||0):(r0&&Number.isFinite(r0.monthlyTarget)?r0.monthlyTarget:null);
    if(dates.length||coKH){
      out.salesReport=Object.assign({},r0||{},{daily:daily,transportDaily:td,cutoff:cutoff||undefined,transportTargets:tt,fromMain:true});
      if(monthly!==null)out.salesReport.monthlyTarget=monthly;
    }
    // Ô còn trống của bảng kế hoạch theo ngày lấy theo số của web chính (ô đã nhập tay của web B giữ nguyên)
    var days=Object.assign({},base.days),sum=0,all=typeof exportPlanDays==='function'?exportPlanDays(month):[];
    all.forEach(function(d){
      var cur=Object.assign({},days[d]);
      if(d<=cutoff&&daily[d]!==undefined){sum+=daily[d];if(cur.daily==null)cur.daily=daily[d];if(cur.cumulative==null)cur.cumulative=sum}
      if(cur.target==null&&monthly!==null)cur.target=monthly;
      if(cur.capacity==null&&so(du.sucChua)!==null)cur.capacity=du.sucChua;
      days[d]=cur;
    });
    out.days=days;return out;
  }
  // Sau khi lưu báo cáo xuất bán: số đường bộ trong file sang web chính (chỉ ngày web chính chưa có)
  async function ghiDuongBo(month,plan){
    var b=cauNoi(),r=plan&&plan.salesReport;if(!b||!b.luuDuongBo||!r||!r.transportDaily||r.fromMain)return null;
    var ngay={};Object.keys(r.transportDaily).forEach(function(d){var v=so(r.transportDaily[d]&&r.transportDaily[d].road);if(v!==null&&v>0&&d.slice(0,7)===month)ngay[d]=v});
    var kh=so(r.transportTargets&&r.transportTargets.road);
    if(!Object.keys(ngay).length&&kh===null)return null;
    delete cache[month];
    return b.luuDuongBo({thang:month,ngay:ngay,kh:kh});
  }
  function lamMoi(month){delete cache[month||exportPlanMonth]}
  // Tồn SAP theo Gian/lô (nếu file tồn kho có cột Gian/lô): tấn theo (bãi, gian/lô, tên hàng) để web chính dùng làm tồn đầu kỳ
  function tomTatGianLo(rows,ngay){
    var m=new Map();
    (rows||[]).forEach(function(r){var gl=String(r.gianLo==null?'':r.gianLo).trim();if(!gl)return;var kg=Number(r.qty);if(!Number.isFinite(kg)||kg===0)return;
      var bai=String(r.bai==null?'':r.bai).trim(),desc=String(r.desc==null?'':r.desc).trim(),k=bai+'|'+gl+'|'+desc;var o=m.get(k);if(!o)m.set(k,o={bai:bai,gianLo:gl,desc:desc,kg:0});o.kg+=kg});
    return {ngay:ngay,rows:Array.from(m.values()).map(function(o){return {bai:o.bai,gianLo:o.gianLo,desc:o.desc,kg:Math.round(o.kg*1000)/1000}})};
  }
  // Xuất kho thực tế theo Gian/lô: file xuất SAP không có cột Gian/lô nên TRA ID cuộn/bó trong bảng tồn đã nhập (có cột Gian1). Mỗi lần nhập thay số của đúng ngày đó, giữ các ngày khác (tối đa 90 ngày gần nhất)
  function tomTatXuat(rows,stock,cu){
    var vt=new Map();(stock||[]).forEach(function(r){var id=String(r.id==null?'':r.id).trim(),gl=String(r.gianLo==null?'':r.gianLo).trim();if(id&&gl&&!vt.has(id))vt.set(id,{bai:String(r.bai==null?'':r.bai).trim(),gianLo:gl,desc:String(r.desc==null?'':r.desc).trim()})});
    var out={};Object.keys(cu||{}).forEach(function(d){out[d]=cu[d]});
    var theoNgay={};
    (rows||[]).forEach(function(r){var day=String(r.day||'').slice(0,10),kg=Number(r.qty);if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(kg)||kg<=0)return;
      var o=theoNgay[day]||(theoNgay[day]={m:new Map(),chuaTim:{dong:0,kg:0}});var v=vt.get(String(r.id==null?'':r.id).trim());
      if(!v){o.chuaTim.dong++;o.chuaTim.kg+=kg;return}
      var desc=v.desc||String(r.desc||'').trim(),k=v.bai+'|'+v.gianLo+'|'+desc,g=o.m.get(k);if(!g)o.m.set(k,g={bai:v.bai,gianLo:v.gianLo,desc:desc,kg:0});g.kg+=kg});
    Object.keys(theoNgay).forEach(function(day){var o=theoNgay[day];out[day]={rows:Array.from(o.m.values()).map(function(g){return {bai:g.bai,gianLo:g.gianLo,desc:g.desc,kg:Math.round(g.kg*1000)/1000}}),chuaTim:{dong:o.chuaTim.dong,kg:Math.round(o.chuaTim.kg*1000)/1000}}});
    Object.keys(out).sort().slice(0,Math.max(0,Object.keys(out).length-90)).forEach(function(d){delete out[d]});
    return out;
  }
  window.TTP_CHUNG={tomTatXuat:tomTatXuat,ghep:ghep,ghiDuongBo:ghiDuongBo,lamMoi:lamMoi,tomTatGianLo:tomTatGianLo};
})();

// Đường mượt cho biểu đồ đường (giống web chính: smooth, mảnh); p = [[x,y],…]
function ttpMuot(p){if(p.length<3)return p.map((q,i)=>(i?'L':'M')+q[0]+','+q[1]).join(' ');let d='M'+p[0][0]+','+p[0][1];for(let i=0;i<p.length-1;i++){const a=p[i-1]||p[i],b=p[i],c=p[i+1],e=p[i+2]||c,t=.18;d+=' C'+(b[0]+(c[0]-a[0])*t)+','+(b[1]+(c[1]-a[1])*t)+' '+(c[0]-(e[0]-b[0])*t)+','+(c[1]-(e[1]-b[1])*t)+' '+c[0]+','+c[1]}return d}

// NÉN DỮ LIỆU KHI LƯU (anh Sỹ 30/12/2026: file tồn 46.258 dòng lưu báo "Supabase xử lý quá thời gian cho phép"): mỗi dòng tồn / lệnh / xuất lưu dạng MẢNG GIÁ TRỊ theo thứ tự cột
// thay vì đối tượng lặp lại tên cột 17 lần → nhỏ hơn khoảng 2–3 lần, ghi và đọc nhanh hơn. Dạng nén vẫn là mảng nên các kiểm tra "stock là mảng" (web B, hàm SQL 44) không đổi;
// phần tử đầu là { _cot: [tên cột…] }. Đọc lên tự bung lại đúng dạng cũ; dữ liệu cũ chưa nén vẫn đọc được. Web chính chỉ đọc tonGianLo / xuatGianLo nên không bị ảnh hưởng.
(function(){
  var KHOA=['stock','orders','dispatch'];
  function nen(rows){
    if(!Array.isArray(rows)||rows.length<50||!rows.every(function(r){return r&&typeof r==='object'&&!Array.isArray(r)}))return rows;
    var cot=[],thay={};rows.forEach(function(r){Object.keys(r).forEach(function(k){if(!thay[k]){thay[k]=1;cot.push(k)}})});
    // cột toàn chuỗi mà giá trị lặp nhiều (tên hàng, gian / lô, thị trường, batch…) → lưu một bảng từ + số thứ tự
    var tu={},chi={};
    cot.forEach(function(k){var m={},ds=[],ok=true;for(var i=0;i<rows.length;i++){var v=rows[i][k];if(v===undefined||v===null)continue;if(typeof v!=='string'){ok=false;break}if(!(v in m)){m[v]=ds.length;ds.push(v);if(ds.length*3>rows.length){ok=false;break}}}
      if(ok&&ds.length){tu[k]=ds;chi[k]=m}});
    var ra=[{_cot:cot,_tu:tu}];
    rows.forEach(function(r){ra.push(cot.map(function(k){var v=r[k];if(v===undefined||v===null)return null;return chi[k]?chi[k][v]:v}))});return ra;
  }
  function mo(rows){
    if(!Array.isArray(rows)||!rows.length||!rows[0]||!Array.isArray(rows[0]._cot))return rows;
    var cot=rows[0]._cot,tu=rows[0]._tu||{},ra=[];for(var i=1;i<rows.length;i++){var a=rows[i],o={};for(var j=0;j<cot.length;j++){var v=a[j];if(v===null||v===undefined)continue;o[cot[j]]=tu[cot[j]]?tu[cot[j]][v]:v}ra.push(o)}return ra;
  }
  function doiKhoa(p,f){if(!p||typeof p!=='object')return p;var ra=Object.assign({},p);KHOA.forEach(function(k){if(k in ra)ra[k]=f(ra[k])});return ra}
  window.TTP_NEN={nen:nen,mo:mo,nenTrang:function(p){return doiKhoa(p,nen)},moTrang:function(p){return doiKhoa(p,mo)}};
})();
