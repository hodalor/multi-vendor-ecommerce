import { Layers, ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatPrice, FALLBACK_IMG } from '../lib/format';

export default function ComboCard({ combo }) {
  const { addCombo, items, setQuantity, remove } = useCart();
  const savings = combo.savings > 0;
  const lineId = `combo:${combo._id}`;
  const qty = items.find((i) => i._id === lineId)?.quantity || 0;
  const maxQty = combo.maxQuantity ?? 99;

  return (
    <article className="pcard combo-card">
      <div className="pcard-media">
        <img
          src={combo.image || FALLBACK_IMG}
          alt={combo.name}
          loading="lazy"
          onError={(e) => (e.currentTarget.src = FALLBACK_IMG)}
        />
        <div className="pcard-tags">
          <span className="tag tag-combo"><Layers size={11} /> Combo</span>
          {savings && <span className="tag tag-deal">Save {formatPrice(combo.savings)}</span>}
        </div>
      </div>
      <div className="pcard-body">
        <div className="pcard-meta">
          <span className="pcard-brand">Bundle deal</span>
          {combo.maxQuantity <= 5 && <span className="stock-note low">Only {combo.maxQuantity} left</span>}
        </div>
        <h3 className="pcard-title">{combo.name}</h3>
        <ul className="combo-includes">
          {combo.items?.slice(0, 3).map((i, idx) => (
            <li key={idx}>{i.quantity > 1 ? `${i.quantity}× ` : ''}{i.product?.name}</li>
          ))}
          {(combo.items?.length || 0) > 3 && <li>+{combo.items.length - 3} more</li>}
        </ul>
        <div className="pcard-foot">
          <div className="price">
            <strong>{formatPrice(combo.price)}</strong>
            {savings && <s>{formatPrice(combo.regularPrice)}</s>}
          </div>
          {qty > 0 ? (
            <div className="pcard-qty">
              <button type="button" onClick={() => (qty <= 1 ? remove(lineId) : setQuantity(lineId, qty - 1))} aria-label={`Remove one ${combo.name}`}>−</button>
              <span>{qty}</span>
              <button type="button" disabled={qty >= maxQty} onClick={() => addCombo(combo)} aria-label={`Add one ${combo.name}`}>+</button>
            </div>
          ) : (
            <button
              className="pcard-add"
              onClick={() => addCombo(combo)}
              aria-label={`Add ${combo.name} to cart`}
            >
              <ShoppingBag size={16} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
