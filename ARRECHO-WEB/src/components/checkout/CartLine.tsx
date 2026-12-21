import { totes, extras, storeConfig } from '../../data/store';
import { money, type CartItem } from '../../lib/cart';
export default function CartLine({
  i,
  busy,
  change,
  onEdit,
}: {
  i: CartItem;
  busy: boolean;
  change: (key: string, quantity: number) => void;
  onEdit: (key: string) => void;
}) {
  const tote = totes.find((t) => t.id === i.toteId),
    pinCount = (i.pins || []).reduce((s, p) => s + p.quantity, 0);
  return (
    <article class="cart-item" key={i.key}>
      <div class="cart-item-top">
        <div class="cart-mini" aria-hidden="true">
          {tote ? (
            <div class="mini-bag">
              {i.customImageId ? (
                <img
                  src={`/api/images/${i.customImageId}`}
                  alt=""
                  class="mini-custom-img"
                />
              ) : (
                <span style={{ background: tote.color }}>
                  {i.customText ? 'TU\nFRASE' : tote.phrase}
                </span>
              )}
            </div>
          ) : (
            <span class="mini-extra">
              {extras.find((p) => p.id === i.key)?.symbol || '✳'}
            </span>
          )}
        </div>
        <div>
          <div class="cart-item-title">
            <h3>{i.name}</h3>
            <strong>{money(i.price * i.quantity)}</strong>
          </div>
          <p>
            {i.variant === 'Crudo natural'
              ? 'Tela beige (crudo natural)'
              : i.variant || 'Accesorio reciclado'}
          </p>
          {i.customText && (
            <blockquote class="cart-phrase">«{i.customText}»</blockquote>
          )}
          {i.customImageId && (
            <span class="combo-chip">🖼 Con tu diseño subido</span>
          )}{' '}
          {pinCount >= storeConfig.comboPins && (
            <span class="combo-chip">
              ✳ Combo: −{money(storeConfig.comboDiscount * i.quantity)}
            </span>
          )}
        </div>
      </div>
      {!!i.pins?.length && (
        <details class="cart-pins">
          <summary>
            {pinCount} {pinCount === 1 ? 'pin reciclado' : 'pines reciclados'} ·
            ver detalles
          </summary>
          <ul>
            {i.pins.map((p) => (
              <li>
                <strong>
                  {p.quantity} × {p.name}
                </strong>
                {p.text && <span>«{p.text}»</span>}
                <small>{p.position}</small>
              </li>
            ))}
          </ul>
        </details>
      )}
      <div class="cart-item-actions">
        {i.toteId && (
          <button
            type="button"
            class="text-link edit-cart-item"
            disabled={busy}
            onClick={() => onEdit(i.key)}
          >
            Editar diseño ↗
          </button>
        )}
        <div class="quantity">
          <button
            aria-label={`Reducir ${i.name}`}
            disabled={busy}
            onClick={() => change(i.key, i.quantity - 1)}
          >
            −
          </button>
          <span>{i.quantity}</span>
          <button
            aria-label={`Aumentar ${i.name}`}
            disabled={busy || i.quantity >= 50}
            onClick={() => change(i.key, i.quantity + 1)}
          >
            +
          </button>
        </div>
        <button class="remove" disabled={busy} onClick={() => change(i.key, 0)}>
          Quitar
        </button>
      </div>
    </article>
  );
}
