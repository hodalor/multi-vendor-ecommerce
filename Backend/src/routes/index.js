import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { protect, optionalAuth, adminOnly, vendorOnly, loadVendor } from '../middleware/auth.js';
import * as auth from '../controllers/authController.js';
import * as categories from '../controllers/categoryController.js';
import * as products from '../controllers/productController.js';
import * as orders from '../controllers/orderController.js';
import * as admin from '../controllers/adminController.js';
import * as promotions from '../controllers/promotionController.js';
import * as settings from '../controllers/settingsController.js';
import * as payments from '../controllers/paymentController.js';
import * as vendors from '../controllers/vendorController.js';
import * as boosts from '../controllers/boostController.js';
import * as reviews from '../controllers/reviewController.js';
import * as messages from '../controllers/messageController.js';
import * as disputes from '../controllers/disputeController.js';
import { uploadImages, uploadMiddleware } from '../controllers/uploadController.js';

const router = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });

router.get('/health', (_req, res) => res.json({ status: 'ok', service: 'ebk-api', time: new Date() }));

// Store configuration
router.get('/settings', settings.publicSettings);

// Auth
router.post('/auth/register', authLimiter, auth.register);
router.post('/auth/login', authLimiter, auth.login);
router.post('/auth/admin/login', authLimiter, auth.adminLogin);
router.get('/auth/me', protect, auth.me);
router.patch('/auth/me', protect, auth.updateMe);
router.patch('/auth/me/password', protect, auth.changePassword);

// Catalog (public)
router.get('/categories', optionalAuth, categories.listCategories);
router.get('/categories/:idOrSlug', categories.getCategory);
router.post('/categories/propose', protect, categories.proposeCategory);
router.get('/products', optionalAuth, products.listProducts);
router.get('/products/brands', products.listBrands);
router.get('/products/:idOrSlug', optionalAuth, products.getProduct);
router.get('/products/:productId/reviews', reviews.listProductReviews);
router.post('/products/:productId/reviews', protect, reviews.createReview);
router.get('/promotions', promotions.listLivePromotions);
router.get('/combos/:id', promotions.getPublicCombo);

// Vendors (public + apply) — /me before :idOrSlug
router.get('/vendors', vendors.listPublicVendors);
router.post('/vendors/apply', protect, vendors.applyVendor);
router.get('/vendors/me/profile', protect, vendors.myVendor);
router.patch('/vendors/me/profile', protect, vendors.updateMyVendor);
router.get('/vendors/:idOrSlug', vendors.publicVendorProfile);

// Customer orders & payments
router.post('/orders/quote', orders.quote);
router.post('/orders', protect, orders.createOrder);
router.get('/orders/mine', protect, orders.myOrders);
router.get('/orders/:id', protect, orders.getOrder);
router.post('/orders/:id/cancel', protect, orders.cancelMyOrder);
router.post('/orders/:id/pay', protect, orders.payOrder);
router.post('/orders/:id/confirm-receipt', protect, vendors.confirmReceipt);
router.get('/orders/:orderId/messages', protect, messages.listMessages);
router.post('/orders/:orderId/messages', protect, messages.postMessage);
router.post('/orders/:orderId/disputes', protect, disputes.openDispute);
router.get('/payments/verify/:reference', protect, orders.verifyPayment);
router.post('/payments/paystack/webhook', payments.paystackWebhook);

// Authenticated uploads (vendors + customers for KYC / POP)
router.post('/uploads', protect, uploadMiddleware, uploadImages);

// ---------- Vendor portal ----------
const v = Router();
v.use(protect, vendorOnly, loadVendor);
v.get('/dashboard', vendors.vendorDashboard);
v.get('/orders', vendors.vendorOrders);
v.get('/orders/:id', vendors.vendorOrderDetail);
v.patch('/orders/:id', vendors.vendorUpdateOrder);
v.get('/products', products.vendorListProducts);
v.post('/products', products.createProduct);
v.patch('/products/:id', products.updateProduct);
v.delete('/products/:id', products.deleteProduct);
v.post('/products/:id/stock', products.adjustStock);
v.get('/finance', vendors.vendorFinance);
v.post('/payouts', vendors.requestPayout);
v.get('/reminders', vendors.vendorReminders);
v.get('/boosts/quote', boosts.quoteBoost);
v.post('/boosts/online', boosts.createOnlineBoost);
v.post('/boosts/manual', boosts.createManualBoost);
v.get('/boosts', boosts.myBoosts);
v.get('/boosts/verify/:reference', boosts.verifyBoostPayment);
router.use('/vendor', v);

// ---------- Admin ----------
const a = Router();
a.use(protect, adminOnly);
a.post('/uploads', uploadMiddleware, uploadImages);
a.get('/settings', settings.adminSettings);
a.patch('/settings', settings.saveSettings);
a.get('/categories/pending/list', categories.adminPendingCategories);
a.post('/categories', categories.createCategory);
a.patch('/categories/:id', categories.updateCategory);
a.delete('/categories/:id', categories.deleteCategory);
a.post('/categories/:id/review', categories.adminReviewCategory);
a.get('/products/pending/list', products.adminPendingProducts);
a.post('/products', products.createProduct);
a.patch('/products/:id', products.updateProduct);
a.delete('/products/:id', products.deleteProduct);
a.post('/products/:id/stock', products.adjustStock);
a.post('/products/:id/review', products.adminApproveProduct);
a.get('/promotions', promotions.adminListPromotions);
a.post('/promotions', promotions.createPromotion);
a.get('/promotions/:id', promotions.adminGetPromotion);
a.patch('/promotions/:id', promotions.updatePromotion);
a.delete('/promotions/:id', promotions.deletePromotion);
a.post('/promotions/:id/combos', promotions.createCombo);
a.patch('/combos/:id', promotions.updateCombo);
a.post('/combos/:id/collage', promotions.regenerateCollage);
a.delete('/combos/:id', promotions.deleteCombo);
a.get('/orders', orders.listOrders);
a.patch('/orders/:id', orders.updateOrderStatus);
a.post('/orders/:id/receive-hub', orders.receiveAtHub);
a.post('/orders/:orderId/remind', vendors.adminRemindVendor);
a.get('/disputes', disputes.adminListDisputes);
a.post('/disputes/:id/resolve', disputes.adminResolveDispute);
a.get('/dashboard', admin.dashboard);
a.get('/finance', admin.finance);
a.get('/expenses', admin.listExpenses);
a.post('/expenses', admin.createExpense);
a.patch('/expenses/:id', admin.updateExpense);
a.delete('/expenses/:id', admin.deleteExpense);
a.get('/customers', admin.listCustomers);
a.post('/customers/:id/toggle', admin.toggleCustomer);
a.get('/vendors', vendors.adminListVendors);
a.get('/vendors/:id', vendors.adminGetVendor);
a.patch('/vendors/:id', vendors.adminReviewVendor);
a.get('/payouts', vendors.adminListPayouts);
a.patch('/payouts/:id', vendors.adminProcessPayout);
a.get('/boosts', boosts.adminListBoosts);
a.post('/boosts/:id/review', boosts.adminReviewBoost);
router.use('/admin', a);

export default router;
