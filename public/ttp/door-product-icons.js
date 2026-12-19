function simulationBars(){return `<svg viewBox="0 0 64 36" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m8 23 35-17 12 5-35 18Z"/><path d="m8 23 1 7 11 4 35-17v-6M20 29v5M12 20l12 5m-4-9 12 5m-4-9 12 5m-4-9 12 5"/><path d="m9 24 34-17M14 27 49 10M24 28l28-14M25 32l28-14" opacity=".5"/></g></svg>`}
function doorProductIcons(door){
 const kinds=door.steelKinds||new Set(),known=['bar','coil'].filter(k=>kinds.has(k));
 const labels={bar:'Thép thanh',coil:'Thép cuộn'};
 return `<div class="simulation-products" title="Loại hàng tồn tại cửa · ưu tiên cột Loại, sau đó tên hàng">${known.map(k=>`<span class="simulation-product" data-door-product="${k}" aria-label="${labels[k]}">${k==='bar'?simulationBars():simulationSteel()}<span>${k==='bar'?'Thanh':'Cuộn'}</span></span>`).join('')}${!known.length?'<span class="simulation-product-unknown">? Chưa rõ loại</span>':kinds.has('unknown')?'<span class="simulation-product-unknown" title="Có thêm hàng chưa xác định được loại">?</span>':''}</div>`;
}
function doorStockKinds(row){
 for(const value of [row.steelType,row.desc]){const text=String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase(),kinds=[];if(/\b(thanh|bars?|rebar)\b/.test(text))kinds.push('bar');if(/\b(cuon|coils?|wire\s*rods?)\b/.test(text))kinds.push('coil');if(kinds.length)return kinds}
 return ['unknown'];
}
