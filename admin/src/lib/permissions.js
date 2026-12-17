/** Mirrors Backend/src/constants/permissions.js for nav + UI gating */

export const STAFF_ROLE_LABELS = {
  super_admin: 'Super Admin',
  operations: 'Operations (OR)',
  catalog: 'Catalog Reviewer (ER)',
  vendor_ops: 'Vendor Ops',
  finance: 'Finance',
  support: 'Support',
  custom: 'Custom',
};

export function can(user, permission) {
  if (!user || user.role !== 'admin') return false;
  if (user.staffRole === 'super_admin') return true;
  return Array.isArray(user.permissions) && user.permissions.includes(permission);
}

export function canAny(user, permissions = []) {
  return permissions.some((p) => can(user, p));
}

/** Nav item → permission(s) required to show */
export const NAV_PERMISSIONS = {
  '/': ['dashboard.view'],
  '/orders': ['orders.view', 'orders.manage'],
  '/vendors': ['vendors.view', 'vendors.approve'],
  '/moderation': ['moderation.products', 'moderation.categories'],
  '/disputes': ['disputes.view', 'disputes.resolve'],
  '/returns': ['orders.view', 'orders.manage', 'disputes.view'],
  '/products': ['products.view', 'products.manage'],
  '/categories': ['categories.view', 'categories.manage'],
  '/boosts': ['boosts.view', 'boosts.manage'],
  '/payouts': ['payouts.view', 'payouts.manage'],
  '/promotions': ['promotions.view', 'promotions.manage'],
  '/customers': ['customers.view', 'customers.manage'],
  '/finance': ['finance.view', 'finance.manage'],
  '/users': ['users.view', 'users.manage'],
  '/support': ['support.inbox', 'support.manage'],
  '/settings': ['settings.view', 'settings.manage'],
};
