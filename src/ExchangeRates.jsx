import {parseMoney,displayDate} from './localMoney.js';
import React,{useState,useEffect,useRef} from 'react';import {caracasDate,convertBcv,BCV_URL,parseBcvReference,importBcvReferences,applicableBcvReference} from './exchangeRates.js';
import {Copy,Check} from 'lucide-react';

function ConversionResult({unit,value,es}) {
 const [status,setStatus]=useState('');
 const timer=useRef(null);
 const request=useRef(0);
 useEffect(()=>()=>{request.current++;clearTimeout(timer.current)},[]);
 const label=(es?'Copiar monto en ':'Copy amount in ')+unit;
 async function copyAmount(){
   const id=++request.current;
   clearTimeout(timer.current);
   try {
     await navigator.clipboard.writeText(value);
     if(id!==request.current)return;
     setStatus('ok');
     timer.current=setTimeout(()=>setStatus(''),1800);
   }catch{
     if(id===request.current)setStatus('error');
   }
 }
 return <div>
   <span>{unit}</span>
   <section className="quanto-conversion-value">
     <strong>{value??'—'}</strong>
     {value!==null && <button type="button" aria-label={label} title={label} onClick={copyAmount}>
       {status==='ok'?<Check size={19} aria-hidden="true"/>:<Copy size={18} aria-hidden="true"/>}
     </button>}
   </section>
   {status==='ok' && <span className="sr-only" role="status">{es?'Monto copiado':'Amount copied'}</span>}
   {status==='error' && <small role="alert">{es?'Selecciona el monto para copiarlo manualmente.':'Select the amount to copy it manually.'}</small>}
 </div>;
}

export default function ExchangeRates({rates,saveRates,lang,calculatorOnly=false}){
 const es=lang==='es',t=(a,b)=>es?a:b,today=caracasDate(),empty=()=>({name:'',date:today,rate:'',quoteCurrency:'USD'});
 const[draft,setDraft]=useState(empty),[editing,setEditing]=useState(null),[reference,setReference]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [filterDate,setFilterDate]=useState(today),[filterCurrency,setFilterCurrency]=useState('all');

 const [checked,setChecked]=useState(null),[future,setFuture]=useState('');
 const [amount,setAmount]=useState(''),[currency,setCurrency]=useState('VES');
 const refresh=useRef(null);
 useEffect(()=>{
   let controller;
   async function load(){
     if(document.hidden || controller)return;
     controller=new AbortController();
     const signal=controller.signal;
     const timeout=setTimeout(()=>controller.abort(),12000);
     setBusy(true);
     try{
       const response=await fetch(BCV_URL,{signal,cache:'no-store'});
       if(!response.ok)throw Error();
       const data=parseBcvReference(await response.json());
       if(!signal.aborted){
         setReference(data);
         setChecked(new Date());
         setError('');
       }
     }catch{
       if(live)setError(true);
     }finally{
       clearTimeout(timeout);
       controller=null;
       if(live)setBusy(false);
     }
   }
   let live=true;
   refresh.current=load;
   load();
   const timer=setInterval(load,60000);
   document.addEventListener('visibilitychange',load);
   window.addEventListener('online',load);
   window.addEventListener('focus',load);
   return ()=>{
     live=false;
     controller?.abort();
     clearInterval(timer);
     document.removeEventListener('visibilitychange',load);
     window.removeEventListener('online',load);
     window.removeEventListener('focus',load);
   };
 },[]);
 const activeReference=reference && applicableBcvReference(reference,today);
 const upcoming=reference?.date>today;
 const selected=upcoming && future===reference.date ? reference : activeReference;
 const number=parseMoney(amount,lang);
 const valid=number!==null;
 const units={VES:'Bs',USD:'USD',EUR:'EUR'};
 const money=new Intl.NumberFormat(es?'es-VE':'en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const quote=r=>r.quoteCurrency||'USD',format=n=>new Intl.NumberFormat(es?'es-VE':'en-US',{maximumFractionDigits:6}).format(n);
 const calculator = <section className="quanto-panel">
   <h2>{t('Calculadora BCV','BCV calculator')}</h2>
   <div className="quanto-columns">
     <label>{t('Monto','Amount')}
       <input autoFocus={calculatorOnly} inputMode="decimal" placeholder={es?'0,00':'0.00'} value={amount}
         onChange={e=>setAmount(e.target.value)}/>
     </label>
     <label>{t('Moneda','Currency')}
       <select value={currency} onChange={e=>setCurrency(e.target.value)}>
         <option value="VES">{t('Bolívares','Bolivars')} (Bs)</option>
         <option value="USD">{t('Dólares','Dollars')} (USD)</option>
         <option value="EUR">Euros (EUR)</option>
       </select>
     </label>
   </div>
   {amount && !valid && <p role="alert">{t('Usa un monto como 1.000,50 o 1000,50.','Use an amount like 1,000.50 or 1000.50.')}</p>}
   {upcoming && <label>{t('Fecha de la tasa','Rate date')}
     <select value={future===reference.date?future:''} onChange={e=>setFuture(e.target.value)}>
       <option value="">{t('Vigente','Applicable')} · {displayDate(activeReference?.date,lang) || t('Sin datos','Unavailable')}</option>
       <option value={reference.date}>{t('Tasa futura BCV','Upcoming BCV rate')} · {displayDate(reference.date,lang)}</option>
     </select>
   </label>}
   {error && <p role="alert">{t('No se pudo actualizar. Los valores anteriores pueden estar desactualizados.','Refresh failed. Previous values may be outdated.')}</p>}
   {selected ? <>
     <div aria-live="polite" className="quanto-reference-cards">
       {Object.keys(units).filter(code=>code!==currency).map(code=>{
         const result=valid?convertBcv(number,currency,code,selected):null;
         const value=result===null?null:money.format(result);
         return <ConversionResult key={code+':'+value} value={value} unit={units[code]} es={es}/>;
       })}
     </div>
     <p>{selected.date>today?t('Tasa futura','Future rate'):t('Tasa utilizada','Rate used')} · {displayDate(selected.date,lang)} · USD {format(selected.usd)} Bs · EUR {format(selected.eur)} Bs</p>
   </> : !busy && <p>{t('Sin tasa vigente disponible.','No applicable rate available.')}</p>}
   {checked && <p>DolarVZLA · {t('Última consulta correcta','Last successful check')} {checked.toLocaleString(es?'es-VE':'en-US',{timeZone:'America/Caracas'})} (Caracas)</p>}
   <button disabled={busy} onClick={()=>refresh.current()}>{busy?t('Consultando…','Checking…'):t('Actualizar tasa','Refresh rate')}</button>
 </section>;
 if(calculatorOnly)return <div className="quanto-debt-planner quanto-rates-workspace">{calculator}</div>;
 return <div className="quanto-debt-planner quanto-rates-workspace"><header><h1>{t('Tasas de cambio','Exchange rates')}</h1><p>{t('Tus tasas manuales y referencias de mercado, con moneda y fecha claras.','Manual rates and market references, with clear currencies and dates.')}</p></header>
 {calculator}
 <section className="quanto-panel"><h2>{t('Referencia BCV vía DolarVZLA','BCV reference via DolarVZLA')}</h2><details className="quanto-reference-help"><summary>{t('Cómo funciona','How it works')}</summary>{t('El histórico USD/EUR se consulta y guarda automáticamente al abrir Quanto para el año actual y los años de tus movimientos. Al registrar un movimiento en Bs, elige USD, EUR o USDT: se busca la publicación vigente para esa fecha. Puedes sustituirla por tu propia tasa. Los movimientos anteriores conservan sus tasas guardadas.','USD/EUR history is fetched and saved automatically when opening Quanto for the current year and your transaction years. For bolivar entries, choose USD, EUR or USDT: the applicable dated reference is selected. You can override it manually. Existing transactions retain their saved rates.')}</details>{busy&&<p role="status">{t('Consultando USD y EUR…','Checking USD and EUR…')}</p>}{activeReference&&<><div className="quanto-reference-cards"><div><span>BCV · USD</span><strong>{format(activeReference.usd)} Bs/USD</strong></div><div><span>BCV · EUR</span><strong>{format(activeReference.eur)} Bs/EUR</strong></div></div><p>{t('Fecha de referencia de la fuente:','Source reference date:')} <strong>{displayDate(activeReference.date,lang)}</strong></p>{reference.date>today&&<p role="status">{t('La fuente también publica una fecha futura. Si hay una referencia anterior vigente, se muestra y guarda esa referencia; ninguna se autoselecciona antes de su fecha.','The source also publishes a future date. When a previous applicable reference exists, it is shown and saved instead; none is auto-selected before its date.')}</p>}{activeReference.date<today&&<p>{t('Se muestra la última publicación disponible, que puede corresponder a un día anterior.','Showing the latest available publication, which may be from an earlier date.')}</p>}<button onClick={()=>{saveRates(importBcvReferences(rates,activeReference));setMessage(t('USD y EUR guardados como referencias separadas.','USD and EUR saved as separate references.'));}}>{t('Guardar referencias USD y EUR','Save USD and EUR references')}</button></>}<p><a href="https://www.dolarvzla.com/settings/api" target="_blank" rel="noreferrer">{t('Fuente y documentación: DolarVZLA','Source and documentation: DolarVZLA')}</a> · <a href="https://www.bcv.org.ve/" target="_blank" rel="noreferrer">{t('Verificar en BCV','Verify at BCV')}</a></p></section>
 <section className="quanto-panel"><h2>{t('Referencia USDT','USDT reference')}</h2><details className="quanto-reference-help"><summary>{t('Cómo funciona','How it works')}</summary>{t('DolarVZLA ofrece USDT/VES de Binance P2P mediante una API con clave. No se ha conectado esa clave. Mientras tanto, puedes consultar su página y guardar tu referencia USDT manualmente. USDT es una referencia de mercado, distinta de USD y EUR del BCV.','DolarVZLA provides Binance P2P USDT/VES through an API key. No key is connected. For now, check their site and save a USDT reference manually. USDT is a market reference, separate from BCV USD and EUR.')}</details><a href="https://www.dolarvzla.com/" target="_blank" rel="noreferrer">{t('Consultar DolarVZLA','Open DolarVZLA')}</a></section>
 <section className="quanto-panel"><h2>{editing===null?t('Agregar tu tasa','Add your rate'):t('Editar tasa','Edit rate')}</h2><form onSubmit={e=>{e.preventDefault();if(!draft.name.trim()||!draft.date||!Number.isFinite(Number(draft.rate))||Number(draft.rate)<=0)return;const value={...draft,name:draft.name.trim(),rate:Number(draft.rate),quoteCurrency:quote(draft)};saveRates(editing===null?[...rates,value]:rates.map((r,i)=>i===editing?value:r));setDraft(empty());setEditing(null);setMessage(t('Tasa guardada.','Rate saved.'));}}><div className="quanto-columns"><label>{t('Nombre','Name')}<input required value={draft.name} placeholder={t('Ej. Tasa acordada, Zelle o USDT','e.g. Agreed rate, Zelle or USDT')} onChange={e=>setDraft({...draft,name:e.target.value})}/></label><label>{t('Moneda de referencia','Reference currency')}<select value={quote(draft)} onChange={e=>setDraft({...draft,quoteCurrency:e.target.value})}>{['USD','EUR','USDT'].map(c=><option key={c}>{c}</option>)}</select></label><label>{t('Fecha de vigencia','Reference date')}<input required type="date" value={draft.date} onChange={e=>setDraft({...draft,date:e.target.value})}/></label><label>{t('Bolívares por 1','Bolivars per 1')} {quote(draft)}<input required type="number" min="0.000001" step="any" value={draft.rate} placeholder="0.000000" onChange={e=>setDraft({...draft,rate:e.target.value})}/></label></div><button type="submit">{t('Guardar tasa','Save rate')}</button>{editing!==null&&<button type="button" onClick={()=>{setEditing(null);setDraft(empty());}}>{t('Cancelar','Cancel')}</button>}</form><p>{t('En los movimientos en Bs puedes elegir USD, EUR o USDT como referencia. Se muestra el equivalente en la moneda elegida y en USD; los totales se calculan con la tasa USD vigente y guardada en el movimiento. USDT requiere una referencia manual. Tus tasas personalizadas y movimientos anteriores se conservan.','Bolivar entries can use USD, EUR or USDT references. Both the chosen currency equivalent and USD are shown; totals use the applicable USD rate saved in the transaction. USDT requires a manual reference. Custom rates and previous transactions are preserved.')}</p></section>
 <section className="quanto-panel"><h2>{t('Tasas guardadas','Saved rates')}</h2>{!rates.length&&<p>{t('Todavía no tienes tasas guardadas.','No saved rates yet.')}</p>}<div className="quanto-columns"><label>{t('Buscar fecha (vacío: todas)','Find date (empty: all)')}<input type="date" value={filterDate} onChange={e=>setFilterDate(e.target.value)}/></label><label>{t('Moneda','Currency')}<select value={filterCurrency} onChange={e=>setFilterCurrency(e.target.value)}><option value="all">{t('Todas','All')}</option>{['USD','EUR','USDT'].map(c=><option key={c}>{c}</option>)}</select></label></div><p>{rates.length} {t('referencias guardadas en tu cuenta','references saved in your account')}</p>{rates.map((r,i)=>({r,i})).filter(({r})=>(!filterDate||r.date===filterDate)&&(filterCurrency==='all'||quote(r)===filterCurrency)).sort((a,b)=>b.r.date.localeCompare(a.r.date)).map(({r,i})=><div className="quanto-rate" key={i}><span className="quanto-rate-identity"><strong>{r.name||t('Personalizada','Custom')}</strong><small>{displayDate(r.date,lang)} · {quote(r)}</small></span><strong className="quanto-rate-value">{format(r.rate)} Bs/{quote(r)}</strong><button onClick={()=>{setEditing(i);setDraft({...r,quoteCurrency:quote(r)});}}>{t('Editar','Edit')}</button><button onClick={()=>{if(window.confirm(t('¿Eliminar esta referencia? Los movimientos guardados no cambian.','Delete this reference? Saved transactions stay unchanged.')))saveRates(rates.filter((_,j)=>i!==j));}}>{t('Eliminar','Delete')}</button></div>)}</section>{message&&<p role="status">{message}</p>}</div>;
}
