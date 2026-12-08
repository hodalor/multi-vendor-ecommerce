import Review from '../models/Review.js';
import Product from '../models/Product.js';
import Vendor from '../models/Vendor.js';
import Order from '../models/Order.js';
import { ApiError, paginate } from '../utils/ApiError.js';

async function recalcProduct(productId) {
  const [agg] = await Review.aggregate([
    { $match: { product: productId, isVisible: true } },
    { $group: { _id: null, rating: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Product.findByIdAndUpdate(productId, {
    rating: agg ? Math.round(agg.rating * 10) / 10 : 0,
    reviewCount: agg?.count || 0,
  });
}

async function recalcVendor(vendorId) {
  if (!vendorId) return;
  const [agg] = await Review.aggregate([
    { $match: { vendor: vendorId, isVisible: true } },
    { $group: { _id: null, rating: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Vendor.findByIdAndUpdate(vendorId, {
    rating: agg ? Math.round(agg.rating * 10) / 10 : 0,
    reviewCount: agg?.count || 0,
  });
}

export async function listProductReviews(req, res) {
  const { page, limit, skip } = paginate(req.query);
  const filter = { product: req.params.productId, isVisible: true };
  const [reviews, total] = await Promise.all([
    Review.find(filter).populate('customer', 'name').sort({ createdAt: -1 }).skip(skip).limit(limit),
    Review.countDocuments(filter),
  ]);
  res.json({ reviews, total, page, pages: Math.ceil(total / limit) });
}

export async function createReview(req, res) {
  const product = await Product.findById(req.params.productId);
  if (!product || product.status !== 'active') throw ApiError.notFound('Product not found');

  const rating = Number(req.body.rating);
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) throw ApiError.badRequest('Rating must be 1–5');

  // Prefer verified purchase
  const purchased = await Order.exists({
    customer: req.user._id,
    status: { $in: ['delivered', 'receipt_confirmed'] },
    'items.product': product._id,
  });

  try {
    const review = await Review.create({
      product: product._id,
      vendor: product.vendor,
      order: req.body.orderId,
      customer: req.user._id,
      rating,
      title: req.body.title,
      comment: req.body.comment,
    });
    await recalcProduct(product._id);
    await recalcVendor(product.vendor);
    res.status(201).json({ review, verifiedPurchase: Boolean(purchased) });
  } catch (err) {
    if (err.code === 11000) throw ApiError.badRequest('You already reviewed this product');
    throw err;
  }
}
