/** Client helpers mirroring WooCommerce-style attributes / variations */

export function parseOptionsInput(text) {
  return String(text || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((label) => ({ label, value: label, color: '' }));
}

export function optionsToInput(options = []) {
  return options.map((o) => o.label || o.value).filter(Boolean).join(', ');
}

export function attrKey(attributes = {}) {
  return Object.keys(attributes)
    .sort()
    .map((k) => `${k}:${attributes[k]}`)
    .join('|');
}

export function generateVariationMatrix(attributes, existing = []) {
  const attrs = (attributes || []).filter((a) => a.variation !== false && (a.options || []).length);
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

  const byKey = new Map((existing || []).map((v) => [attrKey(v.attributes || {}), v]));
  return combos.map((attributesMap) => {
    const prev = byKey.get(attrKey(attributesMap));
    return {
      _id: prev?._id,
      sku: prev?.sku || '',
      attributes: attributesMap,
      price: prev?.price ?? '',
      compareAtPrice: prev?.compareAtPrice ?? '',
      costPrice: prev?.costPrice ?? '',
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
