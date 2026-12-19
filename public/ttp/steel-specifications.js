const wholeTonnesFormat=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0});
function fmtTonnes(kg){return wholeTonnesFormat.format(kg/1000)}
function stockSpecification(row){
 const raw=siteText(row.diameter).replace(/\s+/g,' '),match=/^(?:D|Ø|Φ|∅|phi)?\s*(\d+(?:[.,]\d+)?)\s*(?:mm)?$/i.exec(raw);
 const diameter=match?'D'+String(Number(match[1].replace(',','.'))).replace('.',','):raw;
 const grade=siteText(row.grade).toUpperCase().replace(/[–—−]/g,'-').replace(/\s*-\s*/g,'-').replace(/\s+/g,' '),incomplete=!diameter||!grade;
 return {diameter,grade,incomplete,key:JSON.stringify([diameter,grade,incomplete?siteText(row.material):''])};
}
function sortedDoorSpecifications(door){return [...door.specifications.values()].sort((a,b)=>Number(a.incomplete)-Number(b.incomplete)||a.diameter.localeCompare(b.diameter,'vi',{numeric:true})||a.grade.localeCompare(b.grade,'vi',{numeric:true}))}
function visibleDoorSpecifications(door){return sortedDoorSpecifications(door).filter(s=>s.qty>1000)}
function doorSpecificationLabel(s){return (s.diameter||'Chưa có ĐK')+' · '+(s.grade||'Chưa có mác')}
function doorSpecificationsMarkup(door){
 const rows=visibleDoorSpecifications(door);if(!rows.length)return door.allocated>0?'<p class="door-minimum-note">Không có quy cách cấp &gt; 1 tấn</p>':'';
 return `<div class="door-specifications"><div class="door-specification-title"><span>QUY CÁCH CẤP &gt; 1T</span><span>TẤN</span></div>${rows.slice(0,6).map(s=>`<div class="door-specification-row"><span><b>${esc(s.diameter||'Chưa có ĐK')}</b> ${esc(s.grade||'Chưa có mác')}${s.incomplete?`<small>Material: ${esc([...s.materials].join(', '))}</small>`:''}</span><strong>${fmtTonnes(s.qty)}</strong></div>`).join('')}${rows.length>6?`<span class="door-specification-more">+ ${rows.length-6} quy cách · Bấm cửa xem đủ</span>`:''}</div>`;
}
function doorSpecificationsTable(door){
 const rows=visibleDoorSpecifications(door);if(!rows.length)return door.allocated>0?'<p class="door-minimum-note">Không có quy cách cấp &gt; 1 tấn</p>':'';
 return `<section class="door-specification-detail"><h3>Quy cách cấp tại cửa · lớn hơn 1 tấn</h3><div class="tablewrap"><table><thead><tr><th>ĐƯỜNG KÍNH</th><th>MÁC THÉP</th><th class="num">CẤP (TẤN)</th></tr></thead><tbody>${rows.map(s=>`<tr><td>${esc(s.diameter||'Chưa có ĐK')}${s.incomplete?`<span class="sub">Material: ${esc([...s.materials].join(', '))}</span>`:''}</td><td>${esc(s.grade||'Chưa có mác')}</td><td class="num"><b>${fmtTonnes(s.qty)}</b></td></tr>`).join('')}</tbody></table></div><p class="muted">Cộng theo Đường kính + Mác thép từ các dòng tồn được phân bổ cho những tàu/xe đã chọn tại đúng cửa này. Chỉ hiện quy cách có tổng cấp lớn hơn 1 tấn trước khi làm tròn. Các nhóm thiếu thông tin được giữ riêng theo Material.</p></section>`;
}
