import {normalizePhrase,phraseError,personalizationLimits} from '../src/data/personalization.mjs';
export function requirements(items) {
  const need = {};
  const add = (sku, quantity) => { need[sku] = (need[sku] || 0) + quantity; };
  for (const item of items) {
    if (item.toteId) {
      add(`${item.toteId}:${item.variant}`, item.quantity);
      for (const pin of item.pins || []) add(pin.id, pin.quantity * item.quantity);
    } else add(item.key, item.quantity);
  }
  return need;
}
export function hydrateItems(raw, catalog) {
  if (!Array.isArray(raw) || !raw.length || raw.length > 50) throw Error('La bolsa está vacía o supera el límite.');
  return raw.map(item => {
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 50) throw Error('Cantidad inválida.');
    if (item.toteId) {
      const tote = catalog.totes.find(t => t.id === item.toteId);
      if (!tote || !catalog.variants.includes(item.variant)) throw Error('Tote o tela inválida.');
      if (!Array.isArray(item.pins) || item.pins.length > catalog.pines.length) throw Error('Pines inválidos.');
      let customText;
      if(tote.customizable){const error=phraseError(item.customText);if(error)throw Error('Para tu tote: '+error);customText=normalizePhrase(item.customText);}
      const seen = new Set();
      const pins = item.pins.map(p => {
        const pin = catalog.pines.find(v => v.id === p.id);
        if (!pin || seen.has(p.id) || !Number.isInteger(p.quantity) || p.quantity < 1 || p.quantity > 5 || typeof p.position !== 'string' || p.position.length > 500) throw Error('Pin inválido.');
        seen.add(p.id);
        let text;
        if(pin.customizable){const error=phraseError(p.text,'pin');if(error)throw Error('Para tu pin: '+error);text=normalizePhrase(p.text);}
        return {...(text?{text}:{}),id:pin.id, name:pin.name, price:pin.price, quantity:p.quantity, position:p.position};
      });
      if(pins.reduce((s,p)=>s+p.quantity,0)>personalizationLimits.maxPins)throw Error('Puedes elegir hasta 12 pines por tote.');
      return {...(customText?{customText}:{}),key:String(item.key).slice(0,2000), toteId:tote.id, variant:item.variant, name:`Tote ${tote.name}`, quantity:item.quantity, pins, price:tote.price + pins.reduce((s,p)=>s+p.price*p.quantity,0)};
    }
    const product = catalog.extras.find(p => p.id === item.key);
    if (!product) throw Error('Producto inválido.');
    return {key:product.id,name:product.name,price:product.price,quantity:item.quantity};
  });
}
export function calculate(items, delivery, config) {
  const subtotal = items.reduce((s,i)=>s+i.price*i.quantity,0);
  const discount = items.reduce((s,i)=>s+(i.toteId && i.pins.reduce((n,p)=>n+p.quantity,0)>=config.comboPins?config.comboDiscount*i.quantity:0),0);
  const shipping = delivery === 'home' ? config.shipping : 0;
  return {subtotal,discount,shipping,total:subtotal-discount+shipping};
}
export const nextStatuses = {nuevo:['confirmado','cancelado'],confirmado:['preparado','cancelado'],preparado:['entregado','cancelado'],entregado:[],cancelado:[]};
