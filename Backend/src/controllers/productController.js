import Product from '../models/Product.js';
import Category from '../models/Category.js';
import { ApiError, paginate } from '../utils/ApiError.js';
import { getSettings } from '../services/settings.js';
import { expireBoosts } from './boostController.js';
import {
  normalizeAttributes,
  normalizeVariations,
  syncVariableAggregates,
  findVariation,
} from '../utils/productVariants.js';

const SORTS = {
  newest: { createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  popular: { soldCount: -1 },
  rating: { rating: -1 },
  boosted: { isBoosted: -1, boostScore: -1, createdAt: -1 },
};

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Keep only filled label/value pairs for the PDP specs table */
function normalizeSpecs(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((s) => ({
      key: String(s?.key || '').trim(),
      value: String(s?.value || '').trim(),
    }))
    .filter((s) => s.key && s.value)
    .slice(0, 50);
}

function applyVariantFields(payload) {
  const type = payload.productType === 'variable' ? 'variable' : 'simple';
  payload.productType = type;
  if (type === 'simple') {
    payload.attributes = [];
    payload.variations = [];
    return payload;
  }
  payload.attributes = normalizeAttributes(payload.attributes);
  payload.variations = normalizeVariations(payload.variations, payload.attributes);
  if (!payload.variations.length) {
    throw ApiError.badRequest('Variable products need at least one variation with a price');
  }
  const enabled = payload.variations.filter((v) => v.enabled !== false);
  if (!enabled.length) throw ApiError.badRequest('Enable at least one variation');
  payload.stock = enabled.reduce((s, v) => s + (Number(v.stock) || 0), 0);
  payload.price = Math.min(...enabled.map((v) => Number(v.price)));
  const compares = enabled
    .map((v) => Number(v.compareAtPrice))
    .filter((n) => Number.isFinite(n) && n > payload.price);
  payload.compareAtPrice = compares.length ? Math.max(...compares) : null;
  return payload;
}

export async function listProducts(req, res) {
  await expireBoosts().catch(() => {});
  const { q, category, brand, minPrice, maxPrice, featured, flash, condition, inStock, sort, status, vendor, boosted } =
    req.query;
  const { page, limit, skip } = paginate(req.query);
  const isAdmin = req.user?.role === 'admin';

  const filter = {};
  if (isAdmin && status) filter.status = status;
  else if (!isAdmin) filter.status = 'active';

  let useText = false;
  if (q) {
    const term = String(q).trim();
    if (term) {
      // Prefer Mongo text index when available; fall back to regex
      filter.$text = { $search: term };
      useText = true;
    }
  }
  if (category) {
    const cat = /^[a-f\d]{24}$/i.test(category)
      ? await Category.findById(category)
      : await Category.findOne({ slug: category, status: 'approved' });
    if (!cat) return res.json({ products: [], total: 0, page, pages: 0 });
    const children = await Category.find({ parent: cat._id, status: 'approved' }).select('_id');
    filter.category = { $in: [cat._id, ...children.map((c) => c._id)] };
  }
  if (brand) filter.brand = { $in: String(brand).split(',') };
  if (condition) filter.condition = condition;
  if (featured === 'true') filter.isFeatured = true;
  if (flash === 'true') filter.isFlashDeal = true;
  if (boosted === 'true') filter.isBoosted = true;
  if (vendor) filter.vendor = vendor;
  if (inStock === 'true') {
    filter.$or = [
      { productType: { $ne: 'variable' }, stock: { $gt: 0 } },
      { productType: 'variable', variations: { $elemMatch: { enabled: { $ne: false }, stock: { $gt: 0 } } } },
    ];
  }
  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice) filter.price.$gte = Number(minPrice);
    if (maxPrice) filter.price.$lte = Number(maxPrice);
  }

  const projection = isAdmin ? '' : '-costPrice';
  const sortSpec = useText && !sort ? { score: { $meta: 'textScore' } } : SORTS[sort] || SORTS.boosted;

  async function run(filterDoc, sortDoc) {
    let qy = Product.find(filterDoc).select(projection);
    if (filterDoc.$text) qy = qy.select({ score: { $meta: 'textScore' } });
    const [products, total] = await Promise.all([
      qy
        .populate('category', 'name slug')
        .populate('vendor', 'shopName slug badge rating logo')
        .sort(sortDoc)
        .skip(skip)
        .limit(limit),
      Product.countDocuments(filterDoc),
    ]);
    return { products, total };
  }

  let result;
  try {
    result = await run(filter, sortSpec);
  } catch {
    if (filter.$text) {
      const term = String(q || '').trim();
      const rx = new RegExp(escapeRegex(term), 'i');
      delete filter.$text;
      const textOr = [{ name: rx }, { brand: rx }, { tags: rx }, { sku: rx }, { description: rx }];
      if (filter.$or) {
        filter.$and = [...(filter.$and || []), { $or: filter.$or }, { $or: textOr }];
        delete filter.$or;
      } else {
        filter.$or = textOr;
      }
      result = await run(filter, SORTS[sort] || SORTS.boosted);
    } else {
      throw new Error('Product list query failed');
    }
  }

  res.json({
    products: result.products,
    total: result.total,
    page,
    pages: Math.ceil(result.total / limit),
  });
}

export async function getProduct(req, res) {
  const { idOrSlug } = req.params;
  const query = /^[a-f\d]{24}$/i.test(idOrSlug) ? { _id: idOrSlug } : { slug: idOrSlug };
  const isAdmin = req.user?.role === 'admin';
  const isOwner =
    req.user?.role === 'vendor' &&
    req.user.vendorProfile &&
    (await Product.exists({ ...query, vendor: req.user.vendorProfile }));

  if (!isAdmin && !isOwner) query.status = 'active';

  const product = await Product.findOne(query)
    .select(isAdmin ? '' : '-costPrice')
    .populate('category', 'name slug')
    .populate('vendor', 'shopName slug badge rating logo coverImage city region about reviewCount soldCount');
  if (!product) throw ApiError.notFound('Product not found');

  const related = await Product.find({
    category: product.category?._id,
    _id: { $ne: product._id },
    status: 'active',
  })
    .select('-costPrice')
    .populate('vendor', 'shopName slug badge')
    .sort({ isBoosted: -1, boostScore: -1 })
    .limit(8);

  res.json({ product, related });
}

export async function listBrands(_req, res) {
  const brands = await Product.distinct('brand', { status: 'active', brand: { $nin: [null, ''] } });
  res.json({ brands: brands.sort() });
}

export async function createProduct(req, res) {
  const settings = await getSettings();
  const payload = { ...req.body };
  delete payload.slug;
  delete payload.soldCount;
  delete payload.isBoosted;
  delete payload.boostScore;
  if (payload.specs !== undefined) payload.specs = normalizeSpecs(payload.specs);
  if (payload.highlights !== undefined) {
    payload.highlights = Array.isArray(payload.highlights)
      ? payload.highlights.map((h) => String(h || '').trim()).filter(Boolean).slice(0, 20)
      : [];
  }
  applyVariantFields(payload);

  // Admin creating on behalf of a vendor — vendor assignment is required
  if (req.user.role === 'admin' && !req.vendor) {
    if (!payload.vendor) throw ApiError.badRequest('Assign this product to an approved vendor');
    const Vendor = (await import('../models/Vendor.js')).default;
    const assigned = await Vendor.findOne({ _id: payload.vendor, status: 'approved' });
    if (!assigned) throw ApiError.badRequest('Selected vendor is not approved or does not exist');
    payload.vendor = assigned._id;
    if (!payload.location) payload.location = { region: assigned.region, city: assigned.city };
    if (!payload.status) payload.status = 'active';
    if (payload.status === 'active') {
      payload.approvedAt = new Date();
      payload.approvedBy = req.user._id;
    }
    const product = await Product.create(payload);
    return res.status(201).json({ product });
  }

  // Vendor create
  if (!req.vendor || req.vendor.status !== 'approved') {
    throw ApiError.forbidden('Only approved vendors can list products');
  }
  payload.vendor = req.vendor._id;
  if (!payload.location) {
    payload.location = { region: req.vendor.region, city: req.vendor.city };
  }
  payload.status = settings.marketplace.requireProductApproval ? 'pending_approval' : 'active';
  if (payload.status === 'active') {
    payload.approvedAt = new Date();
  }

  const product = await Product.create(payload);
  res.status(201).json({
    product,
    message: payload.status === 'pending_approval' ? 'Product submitted for admin approval' : 'Product published',
  });
}

export async function updateProduct(req, res) {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Product not found');

  const isAdmin = req.user.role === 'admin';
  if (!isAdmin) {
    if (!req.vendor || String(product.vendor) !== String(req.vendor._id)) {
      throw ApiError.forbidden('Not your product');
    }
  }

  const { slug: _ignored, soldCount: _sold, isBoosted: _b, boostScore: _bs, status: _st, ...updates } = req.body;

  if (isAdmin && req.body.status) updates.status = req.body.status;

  if (isAdmin && req.body.vendor) {
    const Vendor = (await import('../models/Vendor.js')).default;
    const assigned = await Vendor.findOne({ _id: req.body.vendor, status: 'approved' });
    if (!assigned) throw ApiError.badRequest('Selected vendor is not approved or does not exist');
    updates.vendor = assigned._id;
  } else if (isAdmin && !product.vendor && !req.body.vendor) {
    throw ApiError.badRequest('Assign this product to an approved vendor');
  }

  if (!isAdmin) delete updates.vendor;

  if (updates.specs !== undefined) updates.specs = normalizeSpecs(updates.specs);
  if (updates.highlights !== undefined) {
    updates.highlights = Array.isArray(updates.highlights)
      ? updates.highlights.map((h) => String(h || '').trim()).filter(Boolean).slice(0, 20)
      : [];
  }

  if (
    updates.productType !== undefined ||
    updates.attributes !== undefined ||
    updates.variations !== undefined
  ) {
    const draft = {
      productType: updates.productType ?? product.productType ?? 'simple',
      attributes: updates.attributes !== undefined ? updates.attributes : product.attributes,
      variations: updates.variations !== undefined ? updates.variations : product.variations,
      price: updates.price ?? product.price,
      stock: updates.stock ?? product.stock,
      compareAtPrice: updates.compareAtPrice ?? product.compareAtPrice,
    };
    applyVariantFields(draft);
    updates.productType = draft.productType;
    updates.attributes = draft.attributes;
    updates.variations = draft.variations;
    updates.price = draft.price;
    updates.stock = draft.stock;
    updates.compareAtPrice = draft.compareAtPrice;
  }

  if (!isAdmin && req.vendor) {
    const settings = await getSettings();
    if (settings.marketplace.requireProductApproval && product.status === 'active') {
      const sensitive = ['name', 'description', 'images', 'price', 'category', 'specs', 'attributes', 'variations', 'productType'].some(
        (k) => updates[k] !== undefined
      );
      if (sensitive) updates.status = 'pending_approval';
    }
  }

  Object.assign(product, updates);
  if (updates.specs !== undefined) {
    product.specs = updates.specs;
    product.markModified('specs');
  }
  if (updates.highlights !== undefined) {
    product.highlights = updates.highlights;
    product.markModified('highlights');
  }
  if (updates.attributes !== undefined) {
    product.attributes = updates.attributes;
    product.markModified('attributes');
  }
  if (updates.variations !== undefined) {
    product.variations = updates.variations;
    product.markModified('variations');
  }
  if (product.productType === 'variable') syncVariableAggregates(product);
  await product.save();
  res.json({ product });
}

export async function deleteProduct(req, res) {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Product not found');
  if (req.user.role !== 'admin' && String(product.vendor) !== String(req.vendor?._id)) {
    throw ApiError.forbidden('Not your product');
  }
  await product.deleteOne();
  res.json({ message: 'Product deleted' });
}

export async function adjustStock(req, res) {
  const delta = Number(req.body.delta);
  if (!Number.isFinite(delta) || delta === 0) throw ApiError.badRequest('delta must be a non-zero number');

  const owned = req.user.role === 'admin' ? {} : { vendor: req.vendor._id };
  const product = await Product.findOne({ _id: req.params.id, ...owned });
  if (!product) throw ApiError.badRequest('Product not found or insufficient stock');

  if (req.body.variationId && product.productType === 'variable') {
    const v = findVariation(product, req.body.variationId);
    if (!v) throw ApiError.badRequest('Variation not found');
    if (delta < 0 && v.stock < -delta) throw ApiError.badRequest('Insufficient variation stock');
    v.stock = Math.max(0, (Number(v.stock) || 0) + delta);
    syncVariableAggregates(product);
    product.markModified('variations');
    await product.save();
    return res.json({ product });
  }

  if (delta < 0 && product.stock < -delta) throw ApiError.badRequest('Product not found or insufficient stock');
  product.stock = Math.max(0, (Number(product.stock) || 0) + delta);
  await product.save();
  res.json({ product });
}

export async function vendorListProducts(req, res) {
  const { page, limit, skip } = paginate(req.query);
  const filter = { vendor: req.vendor._id };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q), 'i');
    filter.$or = [{ name: rx }, { sku: rx }, { brand: rx }];
  }
  const [products, total] = await Promise.all([
    Product.find(filter).populate('category', 'name slug').sort({ createdAt: -1 }).skip(skip).limit(limit),
    Product.countDocuments(filter),
  ]);
  res.json({ products, total, page, pages: Math.ceil(total / limit) });
}

export async function adminApproveProduct(req, res) {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Product not found');
  const { mustFilterAssigned } = await import('../constants/permissions.js');
  if (
    mustFilterAssigned(req.user, 'moderation.view_all') &&
    String(product.assignedTo || '') !== String(req.user._id)
  ) {
    throw ApiError.forbidden('This product is not assigned to you');
  }
  const { decision, rejectionReason } = req.body;
  if (decision === 'approve') {
    product.status = 'active';
    product.approvedAt = new Date();
    product.approvedBy = req.user._id;
    product.rejectionReason = undefined;
  } else if (decision === 'reject') {
    product.status = 'rejected';
    product.rejectionReason = rejectionReason || 'Does not meet marketplace guidelines';
  } else {
    throw ApiError.badRequest('decision must be approve or reject');
  }
  await product.save();
  res.json({ product });
}

export async function adminPendingProducts(req, res) {
  const { page, limit, skip } = paginate(req.query);
  const filter = { status: 'pending_approval' };
  const { mustFilterAssigned } = await import('../constants/permissions.js');
  const assigned = req.query.assigned;
  if (mustFilterAssigned(req.user, 'moderation.view_all') || assigned === 'me') {
    filter.assignedTo = req.user._id;
  } else if (assigned === 'unassigned') {
    filter.$and = [{ $or: [{ assignedTo: null }, { assignedTo: { $exists: false } }] }];
  } else if (assigned && assigned !== 'all') {
    filter.assignedTo = assigned;
  }
  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug')
      .populate('vendor', 'shopName email phone badge')
      .populate('assignedTo', 'name email staffRole')
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter),
  ]);
  res.json({ products, total, page, pages: Math.ceil(total / limit) });
}
