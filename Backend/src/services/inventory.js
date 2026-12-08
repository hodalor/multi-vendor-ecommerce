import Product from '../models/Product.js';
import Combo from '../models/Combo.js';
import { ApiError } from '../utils/ApiError.js';
import { findVariation, syncVariableAggregates } from '../utils/productVariants.js';

/**
 * Stock requirements from order items.
 * Returns Map keyed by `${productId}` or `${productId}:${variationId}` → quantity
 */
export function requirementsFromItems(items) {
  const req = new Map();
  const add = (key, qty) => req.set(String(key), (req.get(String(key)) || 0) + qty);
  for (const item of items) {
    if (item.kind === 'combo') {
      for (const c of item.components || []) add(String(c.product), c.quantity * item.quantity);
    } else if (item.variationId) {
      add(`${item.product}:${item.variationId}`, item.quantity);
    } else {
      add(String(item.product), item.quantity);
    }
  }
  return req;
}

function parseReqKey(key) {
  const s = String(key);
  const i = s.indexOf(':');
  if (i === -1) return { productId: s, variationId: null };
  return { productId: s.slice(0, i), variationId: s.slice(i + 1) };
}

async function adjustOne(productId, variationId, quantity, { reserve }) {
  const product = await Product.findById(productId);
  if (!product || product.status !== 'active') {
    throw ApiError.badRequest('A product in your cart is no longer available');
  }

  if (variationId) {
    const v = findVariation(product, variationId);
    if (!v || v.enabled === false) {
      throw ApiError.badRequest(`"${product.name}" variation is no longer available`);
    }
    if (reserve && v.stock < quantity) {
      throw ApiError.badRequest(
        v.stock === 0
          ? `"${product.name}" (${Object.values(v.attributes || {}).join(' / ') || 'variation'}) is out of stock`
          : `Only ${v.stock} left of "${product.name}"`
      );
    }
    v.stock = Math.max(0, (Number(v.stock) || 0) + (reserve ? -quantity : quantity));
    if (reserve) product.soldCount = (product.soldCount || 0) + quantity;
    else product.soldCount = Math.max(0, (product.soldCount || 0) - quantity);
    syncVariableAggregates(product);
    product.markModified('variations');
    await product.save();
    return product;
  }

  if (product.productType === 'variable') {
    throw ApiError.badRequest(`Choose options for "${product.name}" before checkout`);
  }

  if (reserve) {
    const updated = await Product.findOneAndUpdate(
      { _id: productId, status: 'active', stock: { $gte: quantity } },
      { $inc: { stock: -quantity, soldCount: quantity } },
      { returnDocument: 'after' }
    );
    if (!updated) {
      const exists = await Product.findById(productId).select('name stock status');
      throw ApiError.badRequest(
        !exists || exists.status !== 'active'
          ? 'A product in your cart is no longer available'
          : exists.stock === 0
            ? `"${exists.name}" is out of stock`
            : `Only ${exists.stock} left of "${exists.name}"`
      );
    }
    return updated;
  }

  await Product.updateOne({ _id: productId }, { $inc: { stock: quantity, soldCount: -quantity } });
  return product;
}

/**
 * Atomically decrements stock for each product/variation. On failure, releases reservations.
 */
export async function reserveStock(requirements) {
  const reserved = [];
  const products = new Map();
  try {
    for (const [key, quantity] of requirements) {
      const { productId, variationId } = parseReqKey(key);
      const p = await adjustOne(productId, variationId, quantity, { reserve: true });
      reserved.push([key, quantity]);
      products.set(String(p._id), p);
    }
  } catch (err) {
    await releaseRequirements(new Map(reserved));
    throw err;
  }
  return products;
}

export async function releaseRequirements(requirements) {
  for (const [key, qty] of requirements) {
    const { productId, variationId } = parseReqKey(key);
    try {
      await adjustOne(productId, variationId, qty, { reserve: false });
    } catch {
      // best-effort restore
      if (!variationId) {
        await Product.updateOne({ _id: productId }, { $inc: { stock: qty, soldCount: -qty } });
      }
    }
  }
}

export async function releaseOrderStock(order) {
  await releaseRequirements(requirementsFromItems(order.items));
  await adjustComboSold(order.items, -1);
}

export async function adjustComboSold(items, sign = 1) {
  await Promise.all(
    items
      .filter((i) => i.kind === 'combo' && i.combo)
      .map((i) => Combo.updateOne({ _id: i.combo }, { $inc: { soldCount: sign * i.quantity } }))
  );
}
