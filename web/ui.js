'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const titles=['Pregled','Strategije','Krediti','Stres test','Istorija','Metodologija'];
const headers=['Projekcija imovine','Strategije ulaganja','Otplata kredita','Otpornost plana','Istorijski prinosi','Kako računamo'];
const colors = Array.from({length:12}, (_,i)=>"var(--plot"+i+")");
const groups=[
['Osnovni podaci','years:Period projekcije:god.','budget:Mesečni budžet:€','saved:Ušteđevina:€','reserve:Rezerva za plan F:€','asset:Ulaganje','equity:S&P 500 godišnje:%','inflation:Inflacija:%','budget_growth:Rast budžeta:%'],
['Stanovi i zakup','old:Postojeći stan:€','new:Novi stan:€','rent:Kirija koju primaš:€','lease:Kirija koju plaćaš:€','growth:Rast cene starog stana:%','new_growth:Rast cene novog stana:%','rents:Rast primljene kirije:%','leases:Rast lične kirije:%','vacancy:Prazno godišnje:mes.','costs:Godišnji troškovi vlasništva:%','tax_rent:Efektivni porez na zakup:%','sale:Troškovi prodaje:%','buy:Troškovi kupovine:%','sale_tax:Porez na dobit pri prodaji stana:€'],
['Kredit','interest:Fiksna nominalna kamata:%','term:Rok otplate:god.','ltv:Limit kredita prema vrednosti:%'],
['Portfelj i troškovi','world:Globalne akcije:%','bond:Obveznice:%','gold:Zlato:%','deposit:Početna stopa depozita posle poreza:%','resetYear:Godina promene (0 bez promene):god.','renewal:Nova stopa depozita:%','weight:Udeo S&P 500 u mešovitom:%','fee:Platforma godišnje:%','ter:TER godišnje:%','commission:Provizija po nalogu:%','minimum:Minimalna provizija:€','fx:Konverzija po nalogu:%','capital:Porez na kapitalnu dobit:%','exempt:Rok oslobođenja (0 isključuje):god.'],
['Stres test','shock:Godina šoka:god.','loss:Pad portfolija:%','expense:Vanredni trošak:€','job:Bez zarade:mes.','living:Dodatni životni troškovi mesečno:€']
];
let cfg,keys,p,result,tab=0,chosen='B',mort='C',metric=1,seq=0,timer,hidden=new Set(),mode='assets',period=5;
const num=(x,d=0)=>x.toLocaleString('sr-Latn-RS',{minimumFractionDigits:d,maximumFractionDigits:d});
const eur=(x,d=0)=>num(x,d)+' €', pct=x=>num(x,2)+'%';
const label=k=>k+' · '+cfg.names[k];
const dot=(i)=>`<i class="dot" style="background:${colors[i]}"></i>`;
const name=k=>dot(keys.indexOf(k))+label(k);
const card=(s,v,t)=>`<article class="card"><div>${s}</div><b class="value">${v}</b><p>${t}</p></article>`;
const cards=(...a)=>'<div class="cards">'+a.join('').replace('class="card"','class="card hero"')+'</div>';
const select=(id,opts,current)=>`<select id="${id}" aria-label="${id}">${Object.entries(opts).map(([k,v])=>`<option value="${k}" ${k==current?'selected':''}>${v}</option>`).join('')}</select>`;
const panel=(title,body,tools='')=>`<section><div class="panelHead"><h2>${title}</h2><div class="tools">${tools}</div></div>${body}</section>`;
const table=(head,rows)=>`<div class="scroll"><table><thead><tr>${head.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(x=>`<td>${x}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`;
const pairs=rows=>rows.map(([x,y])=>`<div class="line"><span>${x}</span><b>${y}</b></div>`).join('');
const planSelect=(id,key,ks=keys)=>select(id,Object.fromEntries(ks.map(k=>[k,label(k)])),key);
const ledger=['Mesec','Budžet','Lični zakup','Bruto kirija','Porez','Vlasništvo','Rata','Kamata','Glavnica','Dug','Tok','Uplate','Prodaje','Provizija','Portfelj','Stari stan','Novi stan','Keš','Manjak','Neto'];
function csv(rows,file){
 const data=rows.map(row=>row.map(v=>typeof v==='number'?v.toFixed(2).replace('.',','):v).join(';')).join('\r\n');
 download(file,'\ufeff'+data,'text/csv');
}
function download(file,data,type){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
}
function populate(obj){
 $('#form').innerHTML=groups.map(([title,...fields],i)=>`<details ${i===0||i===1?'open':''}><summary>${title}</summary>${fields.map(f=>{
  const [k,l,u]=f.split(':');return `<label>${l}<span>${k==='asset'?select(k,cfg.assets,obj[k]):`<input type="number" required step="any" id="${k}" value="${Number(obj[k])}"><i>${u}</i>`}</span></label>`
 }).join('')}</details>`).join('');
}
async function api(op,inputs=p){
 const r=await fetch('/compute',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,inputs})});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Greška obračuna');return data;
}
function chart(series,labels,unit=' €'){
 const W=870,H=270,x0=78,span=W-x0-17,top=12,bottom=H-32;
 const visible=series.filter(s=>!hidden.has(s.key));
 const values=visible.flatMap(s=>s.data);
 const hi=Math.max(1,...values)*1.05,lo=Math.min(0,...values);
 const x=i=>x0+span*i/(labels.length-1),y=v=>bottom-(bottom-top)*(v-lo)/(hi-lo);
 const axis=v=>Math.abs(v)>=1e6?num(v/1e6,1)+' mil.':Math.abs(v)>=1000?num(v/1000)+' hilj.':num(v,0);
 let svg='';
 for(let i=0;i<=4;i++){
   const v=lo+(hi-lo)*i/4;
   svg+=`<path d="M${x0} ${y(v)}h${span}" stroke="var(--grid)" stroke-dasharray="4 4"/><text x="${x0-11}" y="${y(v)+4}" text-anchor="end">${axis(v)}</text>`;
 }
 labels.forEach((t,i)=>{if(i===labels.length-1||i%Math.ceil((labels.length-1)/6)===0 && i<labels.length-1-(labels.length-1)*.065)svg+=`<text x="${x(i)}" y="${H-6}" text-anchor="middle">${t}</text>`});
 visible.forEach(s=>{
   const points=s.data.map((v,i)=>x(i)+','+y(v)).join(' ');
   svg+=`<polyline points="${points}" fill="none" stroke="${colors[s.i]}" stroke-width="2.7" stroke-linejoin="round"/><circle cx="${x(labels.length-1)}" cy="${y(s.data.at(-1))}" r="3.5" fill="${colors[s.i]}"/>`
 });
 $('#plot').innerHTML=`<div class="chart"><svg viewBox="0 0 ${W} ${H}" font-size="13" fill="var(--muted)" role="img" aria-label="Kretanje vrednosti"><g>${svg}</g><path id="cross" stroke="var(--muted)" stroke-dasharray="3 3"/></svg><div hidden class="tip"></div></div><div class="legend">${series.map(s=>`<button class="${hidden.has(s.key)?'off':''}">${dot(s.i)}${s.text}</button>`).join('')}</div>`;
 $$('.legend button').forEach((b,i)=>b.onclick=()=>{
   const k=series[i].key;if(hidden.has(k))hidden.delete(k);else if(visible.length>1)hidden.add(k);chart(series,labels,unit)
 });
 const el=$('.chart svg'),tip=$('.tip');
 el.onpointermove=e=>{
   const bounds=el.getBoundingClientRect(),pos=(e.clientX-bounds.left)*W/bounds.width;
   const i=Math.min(labels.length-1,Math.max(0,Math.round((pos-x0)/span*(labels.length-1))));
   $('#cross').setAttribute('d',`M${x(i)} ${top}V${bottom}`);
   tip.innerHTML='<b>'+labels[i]+'</b>'+visible.map(s=>`<div><span>${dot(s.i)}${s.key}</span><b>${num(s.data[i])}${unit}</b></div>`).join('');
   tip.hidden=false;tip.style.left=Math.max(0,x(i)*bounds.width/W+(pos>W*.6?-tip.offsetWidth-14:12))+'px';
 };
 el.onpointerleave=()=>{tip.hidden=true;$('#cross').removeAttribute('d')};
}
function overview(){
 const plans=result.plans,ranked=plans.slice(0,6).sort((a,b)=>b.net-a.net);
 const leader=ranked[0],best=plans.reduce((a,b)=>a.fund>b.fund?a:b);
 const warnings=plans.filter(d=>d.limit||d.peak_gap>.01);
 const summary=cards(card('Najviše među A–D i rezervnim varijantama',eur(leader.net),label(leader.key)+(leader.limit||leader.peak_gap>.01?' · proveri uslove':'')),card('Najveći portfelj',eur(best.fund),label(best.key)),card('Početna imovina',eur(p.saved+p.old),eur(p.budget,2)+' mesečno'));
 const labels={1:'Neto imovina',2:'Današnja vrednost',3:'Portfelj',4:'Stanovi',5:'Preostali dug',6:'Gotovina'};
 const graph=panel('Kretanje imovine','<div id="plot"></div><p>Izaberi oznaku da sakriješ ili prikažeš liniju. Pređi preko grafikona za godišnje iznose.</p>',select('metric',labels,metric));
 const warn=warnings.length?'<div class="note">'+warnings.map(d=>'<b>'+d.key+'</b> '+[d.limit?'kredit '+pct(d.ltv)+' vrednosti stana, nedostaje '+eur(d.missing)+' za zadati limit':'',d.peak_gap>.01?'najveći manjak '+eur(d.peak_gap):''].filter(Boolean).join(' · ')).join('<br>')+'</div>':'';
 const rows=plans.map(d=>[name(d.key),eur(d.first,2),eur(d.fund),eur(d.old+d.new),eur(d.cash),eur(d.debt),'<b>'+eur(d.net)+'</b>',eur(d.real)]);
 $('#out').innerHTML=summary+graph+warn+panel('Imovina na kraju perioda',table(['Plan','Prvi tok','Portfelj','Stanovi','Keš','Dug','Neto','Realno'],rows)+'<p>E i F su dodatne varijante. Neto je pre prodaje, umanjeno za nepokrivene izdatke. Prvi tok je iznos pre provizije u prvom mesecu.</p>','<button id="export">↓ CSV</button>');
 $('#export').onclick=()=>csv([['Plan','Prvi tok','Portfelj','Stanovi','Gotovina','Dug','Neto','Realno'],...plans.map(d=>[label(d.key),d.first,d.fund,d.old+d.new,d.cash,d.debt,d.net,d.real])],'pregled.csv');
 $('#metric').onchange=e=>{metric=+e.target.value;overview()};
 chart(plans.map((d,i)=>({key:d.key,text:label(d.key),i,data:d.annual.map(a=>a[metric])})),leader.annual.map(a=>a[0]?a[0]+'. g.':'Start'));
}
function matrixTable(data){
 return table(['Pretpostavka',...keys],data.map(([title,...arr])=>[title,...arr.map(v=>v===Math.max(...arr)?'<b class="win">'+eur(v)+'</b>':eur(v))]));
}
function flowTable(d,indices){
 return table(indices.map(i=>ledger[i]),d.rows.map(r=>indices.map(i=>i?eur(r[i],2):r[i].toString())));
}
function strategies(){
 const d=result.plans.find(t=>t.key===chosen),other=p.rent*(12-p.vacancy)*(1-p.tax_rent/100)-p.old*p.costs/100;
 const left=pairs([['Početna investicija',eur(d.init)],['Uplate sa provizijama',eur(d.invested)],['Prodaje',eur(d.withdraw)],['Provizije i konverzija',eur(d.fees,2)],['Portfelj',eur(d.fund)],['Procena poreza pri izlasku',eur(d.tax)],['Neto posle prodaje portfelja',eur(d.liquidated)]]);
 const right=pairs([['Plaćeni zakup',eur(d.paid)],['Primljena bruto kirija',eur(d.received)],['Vlasništvo i porez na zakup',eur(d.charges)],['Trošak kupovine i prodaje stana',eur(d.costs)],['Otplaćeno glavnice',eur(d.principal)],['Kamata',eur(d.interest)],['Nepokriveni manjak',eur(d.gap)]]);
 $('#out').innerHTML=panel('Novčani tok','<div class="cols"><div>'+left+'</div><div>'+right+'</div></div><p>Početni tok • '+eur(d.first,2)+' mesečno &nbsp; / &nbsp; Prva godina • '+eur(d.year1)+' &nbsp; / &nbsp; Neto u današnjem novcu • '+eur(d.real)+'</p>',planSelect('chosen',chosen)+'<button id="ledger">↓ CSV</button>')+
 panel('Poređenje završne neto imovine','<div id="matrix">Računam…</div><p>Najviši rezultat u redu uključuje i E, koji pretpostavlja život u postojećem stanu. Tabele uključuju i teorijske kredite iznad limita.</p>',select('mode',{assets:'Instrumenti',rates:'Prinos S&P 500',property:'Stanovi i kirije',vacancy:'Prazni meseci',thresholds:'Pragovi isplativosti'},mode))+
 panel('Potencijal izdavanja starog stana',pairs([['Bruto prinos',pct(1200*p.rent/p.old)],['Neto prinos na početnu vrednost',pct(100*other/p.old)],['Neto mesečno na početku',eur(other/12,2)]]))+
 '<section><details><summary>Mesečni pregled • '+chosen+'</summary>'+flowTable(d,[0,1,2,3,4,5,6,10,14,19])+'</details></section>'+risk();
 $('#chosen').onchange=e=>{chosen=e.target.value;render()};
 $('#ledger').onclick=()=>csv([ledger,...d.rows],chosen+'-tokovi.csv');
 $('#mode').onchange=e=>{mode=e.target.value;render()};
}
function risk(){
 return panel('Profil rizika',table(['Plan','Likvidnost na početku','Glavni rizik','Obaveza'],[
 ['A','Rezerva + portfelj','Berza i lična kirija','Zakup'],['B','Investirana štednja','Berza i zakupac','Zakup'],['BR / F','Rezerva','Kirije i berza','Zakup'],['C','Bez rezerve','Dug i dve nekretnine','Veća rata'],['D','Bez rezerve','Koncentracija u stanu','Manja rata'],['DR','Rezerva','Veći dug nego D','Rata'],['E','Rezerva','Standard stanovanja i tržište','Vlasništvo']])+'<p>Opis važi za početni primer. Sve kamate su fiksne. Prihod u RSD nosi dodatni valutni rizik.</p>');
}
function loans(){
 const all=result.plans.filter(d=>['C','D','DR'].includes(d.key)),d=all.find(t=>t.key===mort);
 $('#out').innerHTML=cards(...all.map(t=>card(t.key+' · mesečna rata',eur(t.ann,2),'Kredit '+eur(t.loan))))+
 panel('Finansiranje',table(['Plan','Učešće¹','Kredit','LTV','Zbir rata','Kamata','Ostatak duga'],all.map(t=>[t.key,eur(t.down-t.costs+(t.key==='C'?0:p.old*p.sale/100+p.sale_tax)),eur(t.loan),pct(t.ltv),eur(t.interest+t.principal),eur(t.interest),eur(t.debt)]))+'<p>¹ Deo cene nakon troškova. Negativno učešće znači da bi trebalo finansirati i deo troškova. Obračun pokriva do '+p.years+' godina, rok kredita je '+p.term+' godina.</p>')+
 panel('Preostala glavnica','<div id="plot"></div>')+
 panel('Plan otplate',flowTable(d,[0,6,7,8,9]),planSelect('mort',mort,['C','D','DR'])+'<button id="amort">↓ CSV</button>');
 $('#mort').onchange=e=>{mort=e.target.value;loans()};
 $('#amort').onclick=()=>csv([ledger,...d.rows].map(row=>[0,6,7,8,9].map(i=>row[i])),mort+'-kredit.csv');
 chart(all.map((t,i)=>({key:t.key,i,text:label(t.key),data:t.annual.map(a=>a[5])})),d.annual.map(a=>a[0]+'. g.'));
}

function historyView(){
 const data=Object.entries(cfg.history).filter(([,d])=>d.length>=period);
 const years=Array.from({length:period+1},(_,i)=>2025-period+i);
 const series=data.map(([k,d],i)=>{
   const vals=[100],ret=d.slice(-period);
   ret.forEach(v=>vals.push(vals.at(-1)*(1+v/100)));
   return {key:k,text:k,data:vals,i,ret};
 });
 $('#out').innerHTML=panel('Rast 100 USD','<div id="plot"></div><p>USD bez konverzije u EUR. S&P 500 pokriva 2006–2025. ACWI, AGG i IAU imaju samo 2021–2025 i izostaju u dužim periodima. Depozit nema istorijsku seriju. IAU predstavlja prinos fonda, a ne spot cenu zlata. Linije koriste poslednju vrednost prethodne godine kao osnovu. Ugrađeni podaci nisu tržišne kotacije uživo.</p>',select('period',{5:'2021–2025',10:'2016–2025',20:'2006–2025'},period))+
 panel('Rezultati perioda',table(['Serija','Ukupno','Istorijski CAGR','Aritmetički prosek','Najlošija godina'],series.map(s=>[s.key,pct(s.data.at(-1)-100),pct(100*((s.data.at(-1)/100)**(1/period)-1)),pct(s.ret.reduce((a,b)=>a+b,0)/period),pct(Math.min(...s.ret))])))+
 panel('Godišnji ukupni prinos',table(['Godina',...series.map(s=>s.key)],years.slice(1).map((y,i)=>[y,...series.map(s=>`<span class="${s.ret[i]<0?'bad':'win'}">${pct(s.ret[i])}</span>`)]).reverse()),'<button id="histCsv">↓ CSV</button>')+
 panel('Izvori i obuhvat',`<p>S&P 500 uključuje reinvestirane dividende. Ostale serije predstavljaju istorijske NAV prinose konkretnih američkih fondova. Investicioni modeli u EUR imaju nezavisne pretpostavke. Ugrađeno je 20 punih godina za indeks i pet zajedničkih godina za ostale serije.</p>
 <ul><li><a href="https://www.slickcharts.com/sp500/returns/details">S&P 500 • godišnje stope</a> i <a href="https://www.spglobal.com/spdji/en/documents/education/education-benchmarking-blue-chips-the-sp-100.pdf">S&P DJI • provera CAGR</a></li>
 <li><a href="https://www.ishares.com/us/products/239600/ishares-msci-acwi-etf">ACWI • globalne akcije</a></li><li><a href="https://www.ishares.com/us/products/239458/ishares-core-u-s-aggregate-bond-etf-agg">AGG • američke obveznice</a></li><li><a href="https://www.ishares.com/us/products/239561/ishares-gold-trust-fund">IAU • zlato</a></li></ul>
 <p>Najlošija kalendarska godina nije isto što i najveći pad od vrha do dna. <a href="https://old.yardeni.com/wp-content/uploads/BullBearTables.pdf">Padovi cenovnog indeksa S&P 500</a> uključuju −56,8% tokom 2007–2009, −33,9% u 2020. i −25,4% u 2022.</p>`);
 $('#histCsv').onclick=()=>csv([['Godina',...series.map(s=>s.key)],...years.slice(1).map((y,i)=>[String(y),...series.map(s=>s.ret[i])])],'istorija.csv');
 $('#period').onchange=e=>{period=+e.target.value;hidden.clear();historyView()};
 chart(series,years,' USD');
}
function docs(){
 return panel('Šta se poredi',table(['Plan','Šta radiš','Početna rezerva'],[
 ['A','Prodaješ, investiraš prihod i živiš u zakupu','Sva štednja'],['B','Izdaješ postojeći stan, plaćaš zakup i investiraš štednju','Nema'],
 ['BR','Kao B, čuvaš celokupnu štednju','Sva štednja'],['C','Kupuješ novi, izdaješ postojeći','Nema'],['D','Prodaješ postojeći stan i kupuješ novi','Nema'],['DR','Kupuješ iz prodaje i zadržavaš štednju','Sva štednja'],
 ['E','Ostaješ u postojećem stanu','Sva štednja'],['F','Kao B, uz izabranu delimičnu rezervu','Iznos za F']]))+
 panel('Računica',`<ul><li>Neto = portfelj + stanovi + gotovina − dug − nepokriveni manjak. Realna vrednost deli neto sa (1 + inflacija) na stepen broja godina.</li>
 <li>Rata = P × i / (1 − (1 + i)⁻ⁿ). i je godišnja nominalna kamata podeljena sa 12, n broj rata. Za 0% kamata je nula, a rata P/n. Rok može biti duži od projekcije. Preostali dug se tada oduzima.</li>
 <li>Na kraju meseca se investira budžet + primljena zakupnina − porez − lični zakup − vlasnički troškovi − rata. Godišnje povećanje kirija i budžeta primenjuje se na godišnjicu. Prazni meseci se ravnomerno raspoređuju kroz godinu. Trošak vlasništva je procenat tekuće vrednosti stanova, uključuje održavanje, osiguranje i porez na imovinu.</li>
 <li>Prinos je nominalni u EUR, uz reinvestiranje prihoda. Faktor za mesec je dvanaesti koren iz (1 + prinos) × (1 − TER) × (1 − naknada platforme). Ako stopa već uključuje TER, za TER unesi nulu. Depozit koristi neto stopu bez berzanskih troškova i TER-a. Naknada platforme uključuje i depozit. Nova stopa važi od početka izabrane godine. Vrednost 0 zadržava početnu stopu. Minimum i FX se računaju za svaki nalog, uključujući oba dela mešovitog portfelja. Mešoviti model koristi zadati ponder akcija, ostatak su obveznice, bez troška rebalansa. Kamata na gotovinsku rezervu je nula.</li>
 <li>Manjak prvo troši rezervu, zatim portfelj, pa se evidentira kao nepokrivena obaveza bez kamate. Naredni viškovi prvo pokrivaju manjak. Rezerva se ne dopunjava automatski. To je signal neodrživosti plana. Troškovi kupovine smanjuju učešće. Višak iznad cene se ulaže. Limit LTV služi za upozorenje, a odobrenje zavisi od banke.</li>
 <li>Osnovni režim nulira rast kirija, stanova i budžeta, prazne mesece, naknade i poreze. Inflacija ostaje za prikaz kupovne moći. Prošireni vraća početne pretpostavke troškova i rasta.</li></ul>`)+
 panel('Troškovi, porezi i ograničenja',`<p>Početne vrednosti su promenljive pretpostavke. Troškove transakcija nekretnina i porez pri prodaji starog stana unesi posebno. Simulacija ne uključuje renoviranje, troškove bankarskih transfera i raspon cena ako ih ne dodaš kroz procene naknada. Kupovina EUR kotacije ne uklanja valutni rizik.</p>
 <p>Procena pri prodaji portfelja koristi FIFO za preostale uplate, pozitivan nominalni dobitak po kupovini i izabrani rok oslobođenja. Nisu modelovani indeksacija, poreska osnovica u RSD, prenos gubitaka, ranije prinudne prodaje ni porez pri završnoj prodaji stana. Oslobođenje proveri za konkretan instrument. Vrednost 0 isključuje oslobođenje. Procena nije poreska prijava.</p>
 <p>Za akumulirajuće fondove kao VUAA i CSPX dividende se reinvestiraju u fondu. Za distribuirajuće fondove unesi prinos nakon poreza i reinvestiranja. Model ne izračunava zaseban porez na svaku isplatu. CAGR je složena godišnja stopa, a prosek je aritmetička sredina. Istorija ne garantuje rezultat.</p>
 <p><a href="https://www.paragraf.rs/propisi/zakon-o-porezu-na-dohodak-gradjana.html">Poreski propisi</a> · <a href="https://www.nbs.rs/sr/scripts/showcontent/index.html?id=21588">NBS</a> · <a href="https://www.interactivebrokers.com/en/pricing/commissions-stocks.php">IBKR</a> · <a href="https://www.vanguard.co.uk/professional/product/etf/equity/9694/vanguard-sp-500-ucits-etf-usd-accumulating">Vanguard</a> · <a href="https://www.ishares.com/uk/individual/en/products/253743/ishares-core-s-p-500-ucits-etf-acc-fund">iShares</a></p>`)
}
async function render(){
 const id=++seq;
 $('#heading').textContent=headers[tab];
 $$('#nav button').forEach((el,i)=>el.classList.toggle('active',i===tab));
 $('#eyebrow').textContent=tab===4?'PODACI U USD  /  DO 2025.':p.years+' GOD.  /  '+cfg.assets[p.asset]+'  /  '+pct(result.rate)+' • POČETNA PRETPOSTAVKA U EUR PRE NAKNADA';
 if(tab===0)return overview();
 if(tab===2)return loans();
 if(tab===4)return historyView();
 if(tab===5){$('#out').innerHTML=docs();return}
 try{
  if(tab===1){
   strategies();
   const rows=await api(mode);if(id!==seq)return;
   $('#matrix').innerHTML=mode==='thresholds'?table(['Jednaka neto imovina','Promenljiva','Prag'],rows.map(([pair,v,key])=>[pair,key==='rent'?'Bruto izdavanje':'Prinos S&P 500',v===null?'Nema jedinstvenog preseka':key==='rent'?eur(v,2):pct(v)]))+'<p>Za pragove je instrument uvek S&P 500. Presek tražimo između 0 i 30% ili između 0 i većeg od 3.000 € i 2% vrednosti starog stana mesečno, uz pretpostavku jednog preseka.</p>':matrixTable(rows);
  }else{
   const [data,combo]=await Promise.all([api('stress'),api('combo')]);if(id!==seq)return;
   $('#out').innerHTML=panel('Kombinovani šok u '+Math.min(p.shock,p.years)+'. godini',`<p>Pad ${p.loss}% · izdatak ${eur(p.expense)} · gubitak prihoda ${p.job} mes. Izmeni parametre u odeljku „Stres test“. Šok počinje u poslednjem mesecu izabrane godine, najkasnije na kraju projekcije. Meseci nakon kraja projekcije se ne računaju.</p>`+table(['Plan','Prodato ukupno','Keš na kraju','Najveći manjak','Manjak na kraju','Neto'],combo.map(t=>[name(t.key),eur(t.withdraw),eur(t.cash),eur(t.peak_gap),t.gap>.01?'<b class="bad">'+eur(t.gap)+'</b>':'0 €',eur(t.net)])))+
   panel('Neto posle pojedinačnih šokova',matrixTable(data)+'<p>Pad portfelja je dodatni jednokratni šok na odabrani instrument, osim depozita. Pri gubitku prihoda budžet pada na nulu i dodaju se zadati životni rashodi. Ako već imaš više od šest praznih meseci, zadržava se veći broj.</p>','<button id="stressCsv">↓ CSV</button>')+risk();
   $('#stressCsv').onclick=()=>csv([['Šok',...keys],...data],'stres.csv');
  }
 }catch(e){if(id===seq)$('#error').textContent=e.message}
}
async function compute(inputs,load=false){
 const id=++seq;
 try{
  const vals=inputs||Object.fromEntries(Object.keys(cfg.defaults).map(k=>[k,$('#'+k).value===''?null:+$('#'+k).value]));
  const next=await api('overview',vals);if(id!==seq)return;
  p=vals;result=next;$('#error').textContent='';
  if(load)populate(p);
  await render();
 }catch(e){if(id===seq)$('#error').textContent=e.message+' Prikazan je poslednji ispravan obračun.'}
}
async function start(){
 cfg=await (await fetch('/config')).json();keys=Object.keys(cfg.names);
 $('#nav').innerHTML=titles.map(t=>'<button>'+t+'</button>').join('');
 $$('#nav button').forEach((b,i)=>b.onclick=()=>{if(!result)return;hidden.clear();tab=i;render()});
 $('#form').onsubmit=e=>e.preventDefault();
 $('#form').oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>compute(),280)};
 $('#edit').onclick=()=>$('aside').classList.toggle('show');
 function mark(id){$$('.switch button').forEach(b=>b.classList.toggle('active',b.id===id))}
 $('#reset').onclick=()=>{mark('full');compute({...cfg.defaults},true)};
 for(const id of ['base','full'])$('#'+id).onclick=()=>{
   const q={...p};
   for(const k of ['growth','new_growth','rents','leases','vacancy','costs','tax_rent','buy','sale','sale_tax','budget_growth','fee','ter','commission','minimum','fx','capital'])q[k]=id==='base'?0:cfg.defaults[k];
   mark(id);compute(q,true)
 };
 $('#save').onclick=()=>download('Kapital-plan.json',JSON.stringify({version:1,inputs:p},null,2),'application/json');
 $('#open').onclick=()=>$('#importer').click();
 $('#importer').onchange=async e=>{
   const f=e.target.files[0];if(!f)return;
   try{
    if(f.size>16384)throw Error();
    const data=JSON.parse(await f.text());
    if(data.version!==1||!data.inputs||Object.keys(cfg.defaults).some(k=>!['resetYear','renewal','fee'].includes(k)&&typeof data.inputs[k]!=='number'))throw Error();
    mark('');await compute({...cfg.defaults,...data.inputs},true)
   }catch{$('#error').textContent='Izaberi važeći Kapital JSON plan.'}
   e.target.value='';
 };
 await compute({...cfg.defaults},true)
}
start().catch(e=>$('#error').textContent=e.message);
