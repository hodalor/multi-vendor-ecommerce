/** WooCommerce-style attribute / variation helpers */

export function slugifyAttr(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'attr';
}

export function normalizeAttributes(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((a) => {
      const name = String(a?.name || '').trim();
      if (!name) return null;
      const options = (Array.isArray(a.options) ? a.options : String(a.options || '').split(','))
        .map((o) => {
          if (typeof o === 'string') {
            const label = o.trim();
            return label ? { label, value: label, color: '' } : null;
          }
          const label = String(o?.label || o?.value || '').trim();
          if (!label) return null;
          return {
            label,
            value: String(o?.value || label).trim() || label,
            color: String(o?.color || '').trim(),
          };
        })
        .filter(Boolean)
        .slice(0, 40);
      if (!options.length) return null;
      return {
        name,
        slug: a.slug ? slugifyAttr(a.slug) : slugifyAttr(name),
        options,
        visible: a.visible !== false,
        variation: a.variation !== false,
      };
    })
    .filter(Boolean)
    .slice(0, 10);
}

function attrKey(attrs) {
  if (!attrs || typeof attrs !== 'object') return '';
  return Object.keys(attrs)
    .sort()
    .map((k) => `${k}:${attrs[k]}`)
    .join('|');
}

export function normalizeVariations(raw, attributes = []) {
  if (!Array.isArray(raw)) return [];
  const variationAttrs = attributes.filter((a) => a.variation);
  return raw
    .map((v) => {
      const attributesMap = {};
      if (v?.attributes && typeof v.attributes === 'object' && !Array.isArray(v.attributes)) {
        for (const [k, val] of Object.entries(v.attributes)) {
          if (val != null && String(val).trim()) attributesMap[String(k).trim()] = String(val).trim();
        }
      }
      // Ensure only known variation attribute names
      if (variationAttrs.length) {
        for (const a of variationAttrs) {
          if (!attributesMap[a.name]) return null;
        }
      }
      const price = Number(v.price);
      if (!Number.isFinite(price) || price < 0) return null;
      const stock = Math.max(0, parseInt(v.stock, 10) || 0);
      return {
        _id: v._id || undefined,
        sku: v.sku ? String(v.sku).trim() : '',
        attributes: attributesMap,
        price,
        compareAtPrice:
          v.compareAtPrice === '' || v.compareAtPrice == null ? undefined : Number(v.compareAtPrice) || undefined,
        costPrice: Number(v.costPrice) || 0,
        stock,
        image: v.image ? String(v.image).trim() : '',
        enabled: v.enabled !== false,
      };
    })
    .filter(Boolean)
    .slice(0, 200);
}

/** Cartesian product of variation attributes → draft rows (keeps existing price/stock by attr key). */
export function generateVariationMatrix(attributes, existing = []) {
  const attrs = (attributes || []).filter((a) => a.variation && a.options?.length);
  if (!attrs.length) return [];

  let combos = [{}];
  for (const a of attrs) {
    const next = [];
    for (const base of combos) {
      for (const opt of a.options) {
        next.push({ ...base, [a.name]: opt.value || opt.label });
      }
    }
    combos = next;
  }

  const byKey = new Map((existing || []).map((v) => [attrKey(v.attributes), v]));
  return combos.map((attributesMap) => {
    const prev = byKey.get(attrKey(attributesMap));
    return {
      _id: prev?._id,
      sku: prev?.sku || '',
      attributes: attributesMap,
      price: prev?.price ?? '',
      compareAtPrice: prev?.compareAtPrice ?? '',
      costPrice: prev?.costPrice ?? 0,
      stock: prev?.stock ?? 0,
      image: prev?.image || '',
      enabled: prev?.enabled !== false,
    };
  });
}

export function variationLabel(attributes = {}) {
  return Object.entries(attributes)
    .map(([k, v]) => `${k}: ${v}`)
    .join(' · ');
}

/** Sync parent price/stock from enabled variations for variable products. */
export function syncVariableAggregates(product) {
  if (product.productType !== 'variable') return product;
  const enabled = (product.variations || []).filter((v) => v.enabled !== false);
  const stocks = enabled.map((v) => Number(v.stock) || 0);
  const prices = enabled.map((v) => Number(v.price)).filter((n) => Number.isFinite(n) && n >= 0);
  product.stock = stocks.reduce((s, n) => s + n, 0);
  if (prices.length) {
    product.price = Math.min(...prices);
    const compares = enabled
      .map((v) => Number(v.compareAtPrice))
      .filter((n) => Number.isFinite(n) && n > product.price);
    product.compareAtPrice = compares.length ? Math.max(...compares) : undefined;
  }
  return product;
}

export function findVariation(product, variationId) {
  if (!variationId || !product?.variations?.length) return null;
  return product.variations.id
    ? product.variations.id(variationId)
    : product.variations.find((v) => String(v._id) === String(variationId));
}
