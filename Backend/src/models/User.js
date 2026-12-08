import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ALL_PERMISSIONS } from '../constants/permissions.js';

const addressSchema = new mongoose.Schema(
  {
    label: { type: String, default: 'Home' },
    fullName: String,
    phone: String,
    region: String,
    city: String,
    street: String,
    landmark: String,
    isDefault: { type: Boolean, default: false },
  },
  { _id: true }
);

const STAFF_ROLE_IDS = ['super_admin', 'operations', 'catalog', 'vendor_ops', 'finance', 'support', 'custom'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    password: { type: String, required: true, minlength: 6, select: false },
    role: { type: String, enum: ['customer', 'vendor', 'admin'], default: 'customer' },
    /** Jumia-style ops title when role === admin */
    staffRole: {
      type: String,
      enum: STAFF_ROLE_IDS,
      default: undefined,
    },
    /** Granular menu permissions — source of truth for what staff can do */
    permissions: {
      type: [{ type: String, enum: ALL_PERMISSIONS }],
      default: undefined,
    },
    vendorProfile: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', default: null },
    addresses: [addressSchema],
    wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    isActive: { type: Boolean, default: true },
    lastLoginAt: Date,
  },
  { timestamps: true }
);

userSchema.pre('save', async function () {
  if (this.role === 'admin' && !this.staffRole) {
    this.staffRole = 'super_admin';
  }
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.__v;
  return obj;
};

export default mongoose.model('User', userSchema);
