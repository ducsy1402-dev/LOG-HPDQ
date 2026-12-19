let inventoryAgeKind='all';
const inventoryAgeBands=[
 {key:'young',label:'Từ 1–30 ngày',note:'Hàng mới',color:'#18a88b'},
 {key:'normal',label:'Từ 31–90 ngày',note:'Theo dõi luân chuyển',color:'#319dc8'},
 {key:'watch',label:'Từ 91–180 ngày',note:'Cần theo dõi',color:'#e5b544'},
 {key:'slow',label:'Từ 181–365 ngày',note:'Chậm luân chuyển',color:'#ed8b49'},
 {key:'old',label:'Trên 365 ngày',note:'Tồn kho lâu ngày, khó bán',color:'#d65b69'},
 {key:'today',label:'Sản xuất hôm nay · 0 ngày',note:'Chưa đủ 1 ngày',color:'#88c7b9'},
 {key:'undated',label:'Chưa xác định tuổi tồn',note:'Thiếu hoặc sai ngày sản xuất',color:'#9baab6'},
 {key:'future',label:'Ngày sản xuất trong tương lai',note:'Cần kiểm tra dữ liệu',color:'#9b7fbd'}
];
function inventoryReportDay(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now),get=t=>parts.find(p=>p.type===t).value;
 return get('year')+'-'+get('month')+'-'+get('day');
}
function inventoryAgeData(stock=currentStock(),day=inventoryReportDay()){
 const today=fifoProductionDay(day),kinds={bar:0,coil:0,unknown:0},bands=inventoryAgeBands.map(b=>({...b,qty:0,kinds:{bar:0,coil:0,unknown:0},entries:[]}));let total=0;
 for(const row of stock){const qty=Number(row.qty);if(!Number.isFinite(qty)||qty<=0)continue;const kind=dashboardSteelKind(row),date=fifoProductionDay(row.productionDate),days=Number.isFinite(date)?Math.round((today-date)/86400000):null;
 const key=days===null?'undated':days<0?'future':days===0?'today':days<=30?'young':days<=90?'normal':days<=180?'watch':days<=365?'slow':'old';
 const band=bands.find(b=>b.key===key);band.qty+=qty;band.kinds[kind]+=qty;band.entries.push({row,kind,days,qty});total+=qty;kinds[kind]+=qty;
 }
 return {day,total,kinds,bands};
}
function inventoryAgeAmount(kg){return kg>0&&kg<1000?'&lt;1':fmtTonnes(kg)}
function inventoryAgeSegments(band,total,max,kind){
 const names={bar:'Thép thanh',coil:'Thép cuộn',unknown:'Chưa xác định loại'},colors={bar:'#169c99',coil:'#5876d6',unknown:'#a2aebb'};
 return ['bar','coil','unknown'].filter(k=>(kind==='all'||k===kind)&&band.kinds[k]>0).map(k=>({kind:k,name:names[k],color:colors[k],qty:band.kinds[k],width:band.kinds[k]/max*100,percentage:total?new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1}).format(band.kinds[k]/total*100):'0'}));
}
function inventoryAgeBar(band,total,max,kind){
 const parts=inventoryAgeSegments(band,total,max,kind),label=p=>inventoryAgeAmount(p.qty)+' t · '+p.percentage+'%';
 return `<span class="aging-track">${parts.map(p=>`<i style="width:${p.width}%;background:${p.color}" title="${p.name}: ${fmt(p.qty/1000)} tấn · ${p.percentage}% nhóm tuổi đang xem">${p.width>=25?`<span class="aging-segment-label">${label(p)}</span>`:''}</i>`).join('')}</span><span class="aging-segment-values">${parts.map(p=>`<span class="${p.width>=25?'aging-label-repeat':''}"><span class="legend-dot" style="background:${p.color}"></span>${p.name}: <b>${label(p)}</b></span>`).join('')}</span>`;
}
function inventoryAgePanel(transportCharts=dashboardReportCharts()){
 const d=inventoryAgeData(dashboardInventoryStock()),kindNames={bar:'Thép thanh',coil:'Thép cuộn',unknown:'Chưa xác định loại'},kindColors={bar:'#169c99',coil:'#5876d6',unknown:'#a2aebb'},kindKeys=['bar','coil',...(d.kinds.unknown?['unknown']:[])],selectedTotal=inventoryAgeKind==='all'?d.total:d.kinds[inventoryAgeKind],qty=b=>inventoryAgeKind==='all'?b.qty:b.kinds[inventoryAgeKind],bands=d.bands.filter((b,i)=>i<5||qty(b)>0),max=Math.max(1,...bands.map(qty));let angle=0;
 const stops=kindKeys.map(k=>{const from=angle;angle+=d.total?d.kinds[k]/d.total*360:0;return kindColors[k]+' '+from+'deg '+angle+'deg'}).join(',');
 const slow=qty(d.bands.find(b=>b.key==='slow')),old=qty(d.bands.find(b=>b.key==='old')),percent=n=>selectedTotal?new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1}).format(n/selectedTotal*100):'0';
 return `<section class="panel inventory-aging report-dashboard"><div class="panelhead"><div><div class="chart-kicker">CƠ CẤU & TUỔI TỒN</div><h2>Tổng Quan Tồn Kho Và Tiến Độ Xuất Bán</h2><p>${esc(dashboardPlantScope())} · Tuổi tồn theo nhà máy đang chọn · Ngày báo cáo ${esc(d.day.split('-').reverse().join('/'))} · Đơn vị: tấn</p></div><button class="secondary" onclick="setTab('locationmap')">Xem tồn theo vị trí ↗</button></div>${!currentStock().length?`<div class="empty">Nhập file tồn kho có cột Loại và Ngày sản xuất để xem cơ cấu, tuổi tồn.</div>${transportCharts}`:`<div class="aging-layout"><div class="aging-left-column">${inventoryCapacityPanel(inventoryAgeData(dashboardInventoryStock()))}${transportCharts}</div><div class="aging-distribution"><div class="aging-chart-head"><div><h3>Phân bố theo tuổi tồn</h3>${!dashboardInventoryStock().length?'<p class="muted">Không có tồn thuộc nhà máy đang chọn.</p>':''}<span class="muted">${inventoryAgeAmount(selectedTotal)} tấn trong nhóm đang xem</span></div><label>Loại thép <select id="inventory-age-kind" aria-label="Loại thép theo tuổi tồn">${[['all','Tất cả'],['bar','Thép thanh'],['coil','Thép cuộn'],['unknown','Chưa xác định loại']].map(([k,name])=>`<option value="${k}" ${inventoryAgeKind===k?'selected':''}>${name}</option>`).join('')}</select></label></div><div class="aging-risk"><div><small>CHẬM LUÂN CHUYỂN · 181–365 NGÀY</small><b>${inventoryAgeAmount(slow)} <span>tấn</span></b><span>${percent(slow)}% nhóm đang xem</span></div><div><small>TỒN LÂU NGÀY · TRÊN 365 NGÀY</small><b>${inventoryAgeAmount(old)} <span>tấn</span></b><span>${percent(old)}% nhóm đang xem</span></div></div><div class="aging-bars" role="region" aria-label="Biểu đồ tuổi tồn theo khối lượng">${bands.map(b=>`<button class="aging-band" data-age-band="${b.key}" style="--age-color:${b.color}" aria-label="${esc(b.label)}: ${fmt(qty(b)/1000)} tấn. Xem mã hàng"><span class="aging-band-head"><span><b>${b.label}</b><small>${b.note}</small></span><span><strong>${inventoryAgeAmount(qty(b))} <small>tấn</small></strong><small>${percent(qty(b))}%</small></span></span>${inventoryAgeBar(b,qty(b),max,inventoryAgeKind)}</button>`).join('')}</div><div class="aging-axis"><span>0 tấn</span><span>${inventoryAgeAmount(max)} tấn</span></div><p class="muted aging-hint">Màu thanh: <i style="background:#169c99"></i> Thép thanh <i style="background:#5876d6"></i> Thép cuộn ${d.kinds.unknown?'<i style="background:#a2aebb"></i> Chưa xác định loại':''} · Tỷ lệ trên thanh = khối lượng từng loại / tổng nhóm tuổi đang xem. Bấm nhóm tuổi để xem mã hàng.</p></div></div><div class="aging-method">Tuổi tồn = Ngày báo cáo − Ngày sản xuất, theo ngày Việt Nam. Hàng sản xuất hôm nay, thiếu/sai ngày hoặc ngày trong tương lai được tách riêng. Phân loại ưu tiên cột Loại, sau đó tên hàng. Tổng cộng tất cả dòng tồn, kể cả trùng ID cuộn/bó; không trừ lệnh xuất và không phụ thuộc bộ lọc tàu/xe. Số tấn hiển thị làm tròn, tỷ trọng tính từ khối lượng gốc.</div>`}</section>`;
}
function bindInventoryAge(){
 bindInventoryCapacity();
 const select=$('#inventory-age-kind');if(select)select.onchange=e=>{inventoryAgeKind=e.target.value;$('#inventory-aging-host').innerHTML=inventoryAgePanel();bindInventoryAge()};
 document.querySelectorAll('[data-age-band]').forEach(el=>el.onclick=()=>inventoryAgeDetail(el.dataset.ageBand));
}
function inventoryProductionMonth(value){
 const time=fifoProductionDay(value);if(!Number.isFinite(time))return '';const date=new Date(time);return String(date.getUTCMonth()+1).padStart(2,'0')+'/'+date.getUTCFullYear();
}
function inventoryAgeDetailRows(entries,kind='all'){
 const groups=new Map();for(const e of entries){if(kind!=='all'&&e.kind!==kind)continue;const r=e.row,batch=String(r.batch??'').trim(),productionMonth=inventoryProductionMonth(r.productionDate),key=JSON.stringify([r.material,batch,productionMonth]);
 if(!groups.has(key))groups.set(key,{material:r.material,desc:r.desc||'',batch,productionMonth,qty:0,locations:new Set()});const g=groups.get(key);g.qty+=e.qty;if(r.loc)g.locations.add(r.loc);if(!g.desc&&r.desc)g.desc=r.desc;
 }return [...groups.values()].sort((a,b)=>b.qty-a.qty);
}
function inventoryAgeDetail(key){
 const d=inventoryAgeData(dashboardInventoryStock()),b=d.bands.find(b=>b.key===key);if(!b)return;const rows=inventoryAgeDetailRows(b.entries,inventoryAgeKind),total=rows.reduce((n,r)=>n+r.qty,0),materials=new Set(rows.map(r=>r.material)).size;
 $('#modalbody').innerHTML=`<h2>${esc(b.label)} · ${esc(b.note)}</h2><p>${materials} mã hàng · ${rows.length} nhóm lô · ${fmt(total/1000)} tấn · ${esc({all:'Tất cả loại thép',bar:'Thép thanh',coil:'Thép cuộn',unknown:'Chưa xác định loại'}[inventoryAgeKind])}</p><div class="tablewrap"><table><thead><tr><th>MATERIAL · TÊN HÀNG</th><th>BATCH</th><th>THÁNG/NĂM SẢN XUẤT</th><th>VỊ TRÍ GỐC</th><th class="num">TỒN (TẤN)</th></tr></thead><tbody>${rows.map(r=>`<tr><td><b>${esc(r.material)}</b><span class="sub">${esc(r.desc)}</span></td><td>${esc(r.batch||'Chưa khai báo')}</td><td>${esc(r.productionMonth||'Chưa xác định')}</td><td>${esc([...r.locations].join(', ')||'Chưa khai báo')}</td><td class="num">${fmt(r.qty/1000)}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">Không có hàng trong nhóm tuổi này.</td></tr>'}</tbody></table></div><p class="muted">Tháng/năm sản xuất lấy từ Ngày sản xuất trong dữ liệu tồn kho. Tách nhóm theo Material + Batch + Tháng/năm sản xuất; vị trí của cùng nhóm được gộp lại. Chỉ cộng phần tồn thuộc nhóm tuổi và loại thép đang chọn. Khối lượng chi tiết giữ số lẻ để đối chiếu.</p>`;$('#modal').showModal();
}

let inventoryCapacityDraft=null;
function inventoryCapacityStats(qty,capacity){
 const tonnes=qty/1000,valid=Number.isFinite(capacity)&&capacity>0;
 return {tonnes,capacity:valid?capacity:null,percent:valid?tonnes/capacity*100:null,remaining:valid?Math.max(0,capacity-tonnes):null,excess:valid?Math.max(0,tonnes-capacity):0};
}
// Coil capacities follow Plant selection. Never infer a per-plant value from the old shared total.
function inventoryScopedCapacity(settings=state.inventoryCapacity||{}){
 const selected=dashboardPlants===null?['1000','1600']:dashboardPlants;
 const valid=v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
 const split=selected.length>0&&selected.every(p=>['1000','1600'].includes(p)&&valid(settings['coil'+p]));
 const coil=split?selected.reduce((sum,p)=>sum+settings['coil'+p],0):dashboardPlants===null&&!valid(settings.coil1000)&&!valid(settings.coil1600)?settings.coil:null;
 const rate=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=Number.MAX_SAFE_INTEGER;
 const dailySplit=selected.length>0&&selected.every(p=>['1000','1600'].includes(p)&&rate(settings['dailyCoil'+p]));
 const dailyCoil=dailySplit?selected.reduce((sum,p)=>sum+settings['dailyCoil'+p],0):dashboardPlants===null&&!('dailyCoil1000' in settings)&&!('dailyCoil1600' in settings)?settings.dailyCoil:null;
 return {...settings,coil,dailyCoil};
}
function inventoryCapacityDraftValues(){const settings=state.inventoryCapacity||{};return Object.fromEntries(['bar','coil1000','coil1600','dailyBar','dailyCoil1000','dailyCoil1600'].map(k=>[k,settings[k]??'']))}
function inventoryCapacityPanel(data){
 const admin=!!window.cloudAuth?.isAdmin(),settings=inventoryScopedCapacity(),nf=n=>new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0}).format(n);
 return `<div class="aging-composition inventory-capacity"><div class="report-eyebrow">${inventoryReportIcon('warehouse')} NĂNG LỰC KHO</div><div class="capacity-heading"><h3>Tồn hiện tại / Sức chứa</h3>${admin?'<button class="quiet" id="inventory-capacity-edit">Chỉnh sức chứa</button>':''}</div><div class="capacity-gauges">${[['bar','Thép thanh','#169c99'],['coil','Thép cuộn','#5876d6']].map(([key,name,color])=>{const v=inventoryCapacityStats(data.kinds[key],settings[key]),pct=v.percent===null?'—':nf(v.percent)+'%',warning=v.excess>0;return `<div class="capacity-item"><div class="capacity-steel-visual" role="img" aria-label="${name}: tồn ${nf(v.tonnes)} tấn, ${v.capacity===null?'chưa thiết lập sức chứa':'sức chứa '+nf(v.capacity)+' tấn, '+pct}" style="--steel-color:${warning?'#df7950':color}">${inventoryCapacitySteelIcon(key)}<div class="capacity-steel-percent"><b>${pct}</b><small>đã sử dụng</small></div><span class="capacity-steel-meter"><i style="width:${Math.min(100,v.percent||0)}%"></i></span></div><div class="capacity-values"><h4>${name}</h4><p><b>${nf(v.tonnes)}</b> / ${v.capacity===null?'—':nf(v.capacity)} <small>tấn</small></p><span class="${warning?'capacity-warning':''}">${v.capacity===null?'Chưa thiết lập sức chứa':warning?'Vượt sức chứa '+nf(v.excess)+' tấn':'Còn chứa được '+nf(v.remaining)+' tấn'}</span></div></div>`}).join('')}</div>${data.kinds.unknown?`<p class="muted">${nf(data.kinds.unknown/1000)} tấn chưa xác định loại, chưa tính vào hai biểu đồ.</p>`:''}<div id="inventory-capacity-editor">${admin&&inventoryCapacityDraft?`<form id="inventory-capacity-form"><p>Sức chứa tối đa · Đơn vị: tấn. Thép cuộn tách theo Plant; chọn tất cả sẽ cộng hai nhà máy.${state.inventoryCapacity?.coil&&!state.inventoryCapacity?.coil1000&&!state.inventoryCapacity?.coil1600?` Tổng thép cuộn đã lưu trước đây: ${nf(state.inventoryCapacity.coil)} tấn. Hãy nhập mức phân bổ thực tế cho từng nhà máy.`:''}</p>${[['bar','Thép thanh · dùng chung'],['coil1000','Thép cuộn · Dung Quất 1 (1000)'],['coil1600','Thép cuộn · Dung Quất 2 (1600)']].map(([k,n])=>`<label>${n}<input type="number" name="${k}" min="1" step="1" required value="${esc(inventoryCapacityDraft[k])}" placeholder="Nhập số tấn sức chứa"></label>`).join('')}<p><b>Lượng nhập bình quân mỗi ngày</b> · Đơn vị: tấn/ngày.</p>${[['dailyBar','Thép thanh · dùng chung'],['dailyCoil1000','Thép cuộn · Dung Quất 1 (1000)'],['dailyCoil1600','Thép cuộn · Dung Quất 2 (1600)']].map(([k,n])=>`<label>${n} · tấn/ngày<input type="number" name="${k}" min="0" step="0.001" value="${esc(inventoryCapacityDraft[k]??'')}" placeholder="Chưa cài đặt"></label>`).join('')}<div class="toolbar"><button type="submit">Lưu sức chứa</button><button type="button" class="secondary" id="inventory-capacity-cancel">Hủy</button></div><p id="inventory-capacity-result" role="status"></p></form>`:''}</div></div>`;
}
function bindInventoryCapacity(){
 const refresh=()=>{const old=document.querySelector('.inventory-capacity');if(old){old.outerHTML=inventoryCapacityPanel(inventoryAgeData(dashboardInventoryStock()));bindInventoryCapacity()}};
 const edit=$('#inventory-capacity-edit');if(edit)edit.onclick=()=>{if(window.cloudAuth?.editBlockReason()){alert(window.cloudAuth.editBlockReason());return}inventoryCapacityDraft=inventoryCapacityDraftValues();refresh()};
 document.querySelectorAll('[data-capacity-days-edit]').forEach(button=>button.onclick=()=>{const editButton=$('#inventory-capacity-edit');if(editButton){editButton.click();$('#inventory-capacity-form')?.scrollIntoView({block:'nearest',behavior:'smooth'})}});
 const cancel=$('#inventory-capacity-cancel');if(cancel)cancel.onclick=()=>{inventoryCapacityDraft=null;refresh()};
 const form=$('#inventory-capacity-form');if(form){form.oninput=()=>{inventoryCapacityDraft=Object.fromEntries(['bar','coil1000','coil1600','dailyBar','dailyCoil1000','dailyCoil1600'].map(k=>[k,form.elements[k].value]))};form.onsubmit=async e=>{e.preventDefault();if(!window.cloudAuth?.isAdmin())return;const values={bar:Number(form.elements.bar.value),coil1000:Number(form.elements.coil1000.value),coil1600:Number(form.elements.coil1600.value)};if(Object.values(values).some(v=>!Number.isSafeInteger(v)||v<=0)){form.querySelector('[role="status"]').textContent='Nhập sức chứa là số tấn nguyên lớn hơn 0 cho mỗi loại.';return}values.coil=values.coil1000+values.coil1600;if(!Number.isSafeInteger(values.coil)){form.querySelector('[role="status"]').textContent='Tổng sức chứa vượt giới hạn cho phép.';return}for(const key of ['dailyBar','dailyCoil1000','dailyCoil1600']){const raw=form.elements[key].value;values[key]=raw===''?null:Number(raw);if(values[key]!==null&&(!Number.isFinite(values[key])||values[key]<0||values[key]>Number.MAX_SAFE_INTEGER)){form.querySelector('[role="status"]').textContent='Lượng phát sinh phải là số không âm, hoặc để trống nếu chưa cài đặt.';return}}values.dailyCoil=values.dailyCoil1000===null||values.dailyCoil1600===null?null:values.dailyCoil1000+values.dailyCoil1600;if(values.dailyCoil>Number.MAX_SAFE_INTEGER){form.querySelector('[role="status"]').textContent='Tổng lượng nhập bình quân vượt giới hạn cho phép.';return}const button=form.querySelector('[type="submit"]');button.disabled=true;try{await window.cloudAuth.saveInventoryCapacity(values)}finally{button.disabled=false}}}
}

function inventoryCapacityDays(qty,capacity,daily){
 const stats=inventoryCapacityStats(qty,capacity),rate=typeof daily==='number'&&Number.isFinite(daily)&&daily>=0?daily:null;
 if(stats.capacity===null)return {...stats,rate,days:null,status:'capacity'};
 if(stats.tonnes>=stats.capacity)return {...stats,rate,days:0,status:stats.excess>0?'over':'full'};
 if(rate===null)return {...stats,rate,days:null,status:'rate'};
 if(rate===0)return {...stats,rate,days:null,status:'zero'};
 const days=stats.remaining/rate;
 return {...stats,rate,days,status:days<=3?'critical':days<=7?'warning':'normal'};
}
function inventoryCapacityDaysPanel(data=inventoryAgeData(dashboardInventoryStock())){
 const settings=inventoryScopedCapacity(),nf=n=>new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0}).format(n),dayText=v=>v.days===null?'—':v.days>0&&v.days<.1?'&lt;0,1':new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1}).format(Math.floor(v.days*10)/10);
 const rows=[['bar','dailyBar','Thép thanh'],['coil','dailyCoil','Thép cuộn']].map(([kind,key,name])=>({...inventoryCapacityDays(data.kinds[kind],settings[kind],settings[key]),name})),max=Math.max(1,...rows.map(r=>r.days||0));
 const notes={capacity:'Chưa cài sức chứa',rate:'Chưa nhập tấn/ngày',zero:'Không tăng tồn · 0 tấn/ngày',full:'Đã đầy sức chứa',over:'Đã vượt sức chứa',critical:'Sắp đầy · còn tối đa 3 ngày',warning:'Cảnh báo · còn tối đa 7 ngày',normal:'Còn khả năng tiếp nhận'};
 return `<section class="panel capacity-days"><div class="report-eyebrow">${inventoryReportIcon('clock')} DỰ BÁO TIẾP NHẬN</div><div class="capacity-heading"><h3>Số ngày còn chứa được nếu không xuất bán</h3>${window.cloudAuth?.isAdmin()?'<button class="quiet" data-capacity-days-edit>Cài đặt</button>':''}</div><p class="muted">${esc(dashboardPlantScope())} · Dự báo theo tồn, sức chứa và lượng nhập cuộn của nhà máy đã chọn.</p><div class="capacity-days-columns">${rows.map(v=>`<div class="capacity-day-column ${v.status}"><div class="capacity-day-stage"><div class="capacity-day-bar" style="height:${v.days===null||v.days===0?0:v.days/max*100}%"><b>${dayText(v)}<small>${v.days===null?'chưa tính':'ngày'}</small></b></div></div><strong>${v.name}</strong><span class="capacity-day-note">${notes[v.status]}</span><small>Còn trống: ${v.remaining===null?'—':nf(v.remaining)} tấn</small><small>Nhập bình quân: ${v.rate===null?'—':nf(v.rate)} tấn/ngày</small>${v.excess>0?`<small>Đang vượt ${nf(v.excess)} tấn</small>`:''}</div>`).join('')}</div><p class="capacity-days-method">Số ngày = MAX(Sức chứa − Tồn hiện tại, 0) / Lượng nhập bình quân/ngày. Cảnh báo đỏ ≤ 3 ngày, cam ≤ 7 ngày. Số ngày là dự báo liên tục, không làm tròn lên.</p></section>`;
}

function inventoryReportIcon(kind){const paths={warehouse:'<path d="m3 9 9-6 9 6v12H3Z"/><path d="M8 21V11h8v10M8 15h8M8 18h8"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',transport:'<path d="M3 6h12v11H3ZM15 10h4l3 4v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>'};return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[kind]||paths.warehouse}</svg>`;}

function inventoryCapacitySteelIcon(kind){
 const file=kind==='bar'?'steel-bar-bundle.svg':'steel-wire-coil.svg';
 return `<img class="capacity-steel-icon capacity-steel-photo" src="assets/${file}" alt="" aria-hidden="true" width="156" height="104" decoding="async">`;
}
