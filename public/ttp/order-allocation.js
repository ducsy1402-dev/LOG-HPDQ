// One shared eligibility/FIFO ledger for checks, locations and residual inventory.
function allocationText(v){return String(v??'').trim()}
function allocationFold(v){return allocationText(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/\s+/g,' ')}
function allocationMarket(value){const v=allocationFold(value).replace(/[^a-z0-9]/g,'');if(['xuatkhau','export','exports','xk'].includes(v))return 'export';if(['noidia','domestic','domesticmarket','nd'].includes(v))return 'domestic';if(['noibo','internal','internaluse','nb'].includes(v))return 'internal';return v?'other':''}
function allocationBatch(value){return allocationText(value).toUpperCase()}
function allocationSecondClass(order){return /^(?:2|ii)$/.test(allocationFold(order.quality))||/\b(?:loai|hang)\s*(?:2|ii)\b/.test(allocationFold([order.desc,order.quality,order.steelType].filter(Boolean).join(' ')))}
function allocationOrderIssue(order){const market=allocationMarket(order.market);if(!market)return 'Chưa có Thị trường lệnh';if(market==='other')return 'Thị trường lệnh chưa nhận diện';if(market==='export'&&!allocationBatch(order.batch))return 'Lệnh xuất khẩu chưa có Batch';return ''}
function allocationEligible(stock,order){
 if(allocationText(stock.material)!==allocationText(order.material)||allocationOrderIssue(order))return false;
 const market=allocationMarket(order.market),stockMarket=allocationMarket(stock.market);
 // Export is assigned by exact Material + Batch, independent of location or vehicle name.
 if(market==='export')return allocationBatch(stock.batch)===allocationBatch(order.batch);
 // Unknown stock market cannot safely be treated as domestic/non-internal.
 if(!stockMarket)return false;
 if(market==='internal')return stockMarket==='internal';
 if(market==='domestic'&&allocationSecondClass(order))return stockMarket!=='internal';
 return market==='domestic'&&stockMarket!=='export';
}
function allocationRuleLabel(order){const issue=allocationOrderIssue(order);if(issue)return issue;const market=allocationMarket(order.market);return market==='export'?'Xuất khẩu · Khớp Material + Batch':market==='internal'?'Nội bộ · Tồn nội bộ':allocationSecondClass(order)?'Nội địa loại 2 · Mọi Batch trừ nội bộ':'Nội địa · Không lấy tồn xuất khẩu, không xét Batch'}
function allocationLedger(stock,orders,withLines=false){
 const pools=new Map(),remaining=stock.map(r=>Math.max(0,Number(r.qty)||0));
 stock.forEach((r,index)=>{const key=allocationText(r.material);if(!pools.has(key))pools.set(key,[]);pools.get(key).push(index)});
 for(const indices of pools.values())indices.sort((a,b)=>fifoProductionDay(stock[a].productionDate)-fifoProductionDay(stock[b].productionDate)||a-b);
 const results=orders.map((order,index)=>{
  const issue=allocationOrderIssue(order),indices=(pools.get(allocationText(order.material))||[]).filter(i=>allocationEligible(stock[i],order));
  const before=indices.reduce((n,i)=>n+remaining[i],0),lines=[];let need=Math.max(0,Number(order.qty)||0);
  for(const i of indices){if(need<=1e-7)break;const take=Math.min(need,remaining[i]);if(take<=0)continue;remaining[i]-=take;need-=take;if(withLines)lines.push({stockIndex:i,qty:take})}
  const allocated=Math.max(0,(Number(order.qty)||0)-need),short=Math.max(0,need);
  return {...order,index,before,allocated,short,remainingEligible:Math.max(0,before-allocated),issue,status:issue&&order.qty>0?'Cần kiểm tra dữ liệu':short<1e-7?'Đủ hàng':allocated>0?'Thiếu một phần':'Chưa có tồn phù hợp',...(withLines?{allocations:lines}:{})};
 });
 for(const result of results)result.remainingAfterAll=(pools.get(allocationText(result.material))||[]).reduce((n,i)=>n+(allocationEligible(stock[i],result)?remaining[i]:0),0);
 return {results,remaining,stock:stock.map((r,i)=>({...r,qty:remaining[i]}))};
}
function allocationDataNotice(stock=currentStock(),orders=currentOrders()){
 const issues=orders.filter(o=>o.qty>0&&allocationOrderIssue(o)),unclassified=stock.filter(s=>s.qty>0&&!allocationMarket(s.market));
 if(!issues.length&&!unclassified.length)return '';
 return `<div class="notice warn" title="Nạp lại file có cột Thị trường và Batch. Lệnh chưa đủ điều kiện không tự lấy tồn khác; tồn chưa có Thị trường không được cấp cho lệnh nội địa."><b>Cần bổ sung dữ liệu phân bổ:</b> ${issues.length} dòng lệnh thiếu Thị trường / Batch xuất khẩu · ${unclassified.length} dòng tồn chưa có Thị trường · nạp lại file có cột Thị trường và Batch.</div>`;
}

function allocationOrderTable(rows){return `<div class="tablewrap"><table><thead><tr><th>SALES DOCUMENT</th><th>MATERIAL · TÊN HÀNG</th><th>THỊ TRƯỜNG</th><th>BATCH LỆNH</th><th class="num">CẦN XUẤT (T)</th><th class="num">ĐƯỢC CẤP (T)</th><th class="num">THIẾU (T)</th><th class="num">TỒN PHÙ HỢP CÒN LẠI (T)</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.doc||'—')}</td><td><b>${esc(r.material)}</b><span class="sub">${esc(r.desc)}</span></td><td>${esc(r.market||'Chưa khai báo')}<span class="sub">${esc(allocationRuleLabel(r))}</span></td><td>${esc(r.batch||'Không xét Batch')}</td><td class="num">${fmtTonnes(r.qty)}</td><td class="num">${fmtTonnes(r.allocated)}</td><td class="num">${fmtTonnes(r.short)}</td><td class="num">${fmtTonnes(r.remainingAfterAll||0)}</td></tr>`).join('')}</tbody></table></div><p class="muted">Tồn phù hợp còn lại tính sau toàn bộ lệnh theo thị trường/Batch của từng dòng. Các dòng có thể dùng chung nguồn tồn; không cộng cột này giữa các dòng.</p>`}
