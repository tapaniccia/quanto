
export function parseMoney(raw,lang='es'){
  const text=String(raw).trim();
  const local=lang==='es' ? /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/ : /^\d{1,3}(,\d{3})+(\.\d{1,2})?$/;
  const normalized=local.test(text)?text.replaceAll(lang==='es'?'.':',',''):text;
  if(!/^\d+([.,]\d{1,2})?$/.test(normalized))return null;
  const value=Number(normalized.replace(',','.'));
  return Number.isSafeInteger(Math.round(value*100))?value:null;
}
export const displayDate=(date,lang)=>lang==='es'&&date?date.split('-').reverse().join('/'):date;
export const displayMoney=(value,lang)=>Number(value).toLocaleString(lang==='es'?'es-VE':'en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
