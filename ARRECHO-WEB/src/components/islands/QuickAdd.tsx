import {useState} from 'preact/hooks';
import {addItem} from '../../lib/cart';
import {whatsappUrl,productInquiry} from '../../lib/whatsapp';
import type {Product} from '../../data/store';
export default function QuickAdd({product}:{product:Product}){
 const [status,setStatus]=useState('');
 const href=whatsappUrl(productInquiry(product));
 return <><button class="button full" onClick={()=>setStatus(addItem({key:product.id,name:product.name,price:product.price,quantity:1})?'Añadido a tu bolsa ✓':'No se pudo guardar. Revisa el almacenamiento.')}>Añadir a mi bolsa +</button>{href&&<a class="whatsapp-link product-whatsapp" href={href} target="_blank" rel="noopener noreferrer" aria-label={`Consultar ${product.name} por WhatsApp`}>Comprar por WhatsApp ↗</a>}<p role="status">{status}</p></>;
}
