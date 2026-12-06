import {useEffect,useState} from 'preact/hooks';
import {api} from '../../lib/api';
let request:Promise<{inventory:{sku:string;quantity:number}[]}>|undefined;
export default function StockStatus({id,tote=false}:{id:string;tote?:boolean}){
 const [rows,setRows]=useState<{sku:string;quantity:number}[]|null>(null),[error,setError]=useState(false);
 useEffect(()=>{request??=api('/stock');request.then(d=>setRows(d.inventory.filter(s=>tote?s.sku.startsWith(id+':'):s.sku===id))).catch(()=>{request=undefined;setError(true);});},[id,tote]);
 if(error)return <p class="stock-note">Consulta disponibilidad por WhatsApp.</p>;
 if(!rows)return <p class="stock-note">Consultando disponibilidad…</p>;
 return <div class="stock-note" aria-live="polite">{rows.map(s=><span class={s.quantity?'in-stock':'out-stock'}>{tote?`${s.sku.split(':')[1]}: `:''}{s.quantity?`${s.quantity} disponibles`:'Agotado por ahora'}</span>)}</div>;
}
