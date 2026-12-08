import mongoose from 'mongoose';
import slugify from 'slugify';

const specSchema = new mongoose.Schema({ key: String, value: String }, { _id: false });

const attrOptionSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
    /** Optional hex for color swatches, e.g. #E11D48 */
    color: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const attributeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, trim: true },
    options: [attrOptionSchema],
    visible: { type: Boolean, default: true },
    /** When true, used to generate purchasable variations */
    variation: { type: Boolean, default: true },
  },
  { _id: false }
);

const variationSchema = new mongoose.Schema({
  sku: { type: String, trim: true, default: '' },
  /** Attribute name → option value, e.g. { Color: 'Red', Size: 'M' } */
  attributes: { type: mongoose.Schema.Types.Mixed, default: {} },
  price: { type: Number, required: true, min: 0 },
  compareAtPrice: { type: Number, min: 0 },
  costPrice: { type: Number, min: 0, default: 0 },
  stock: { type: Number, default: 0, min: 0 },
  image: { type: String, default: '' },
  enabled: { type: Boolean, default: true },
});

export const PRODUCT_STATUSES = ['draft', 'pending_approval', 'active', 'rejected', 'archived'];
export const PRODUCT_TYPES = ['simple', 'variable'];

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, unique: true, index: true },
    sku: { type: String, unique: true, sparse: true, trim: true },
    /** simple = one price/stock; variable = attributes + variation matrix */
    productType: { type: String, enum: PRODUCT_TYPES, default: 'simple', index: true },
    brand: { type: String, trim: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', index: true },
    // Platform-owned catalog items (legacy / admin-created) have no vendor
    description: { type: String, default: '' },
    highlights: [String],
    specs: [specSchema],
    attributes: [attributeSchema],
    variations: [variationSchema],
    images: [String],
    /** For variable products: min enabled variation price (synced on save) */
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, min: 0 },
    costPrice: { type: Number, min: 0, default: 0 },
    /** For variable products: sum of enabled variation stocks (synced on save) */
    stock: { type: Number, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 5 },
    condition: { type: String, enum: ['new', 'refurbished', 'used'], default: 'new' },
    warranty: String,
    tags: [String],
    isFeatured: { type: Boolean, default: false },
    isFlashDeal: { type: Boolean, default: false },
    status: { type: String, enum: PRODUCT_STATUSES, default: 'active', index: true },
    rejectionReason: String,
    approvedAt: Date,
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    /** Catalog reviewer assignee (ER queue) */
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    assignedAt: Date,
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    // Boost ranking
    isBoosted: { type: Boolean, default: false, index: true },
    boostEndsAt: Date,
    boostScore: { type: Number, default: 0, index: true },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    soldCount: { type: Number, default: 0 },
    location: {
      region: String,
      city: String,
    },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

productSchema.index({ name: 'text', brand: 'text', description: 'text', tags: 'text' });
productSchema.index({ category: 1, status: 1, price: 1 });
productSchema.index({ vendor: 1, status: 1 });
productSchema.index({ isBoosted: -1, boostScore: -1, createdAt: -1 });

productSchema.virtual('discountPercent').get(function () {
  if (!this.compareAtPrice || this.compareAtPrice <= this.price) return 0;
  return Math.round(((this.compareAtPrice - this.price) / this.compareAtPrice) * 100);
});

productSchema.virtual('inStock').get(function () {
  if (this.productType === 'variable') {
    return (this.variations || []).some((v) => v.enabled !== false && v.stock > 0);
  }
  return this.stock > 0;
});

productSchema.pre('validate', function () {
  if (this.isModified('name') || !this.slug) {
    const suffix = Math.random().toString(36).slice(2, 7);
    this.slug = `${slugify(this.name, { lower: true, strict: true })}-${suffix}`;
  }
  if (this.productType === 'simple') {
    this.attributes = [];
    this.variations = [];
  }
});

export default mongoose.model('Product', productSchema);
