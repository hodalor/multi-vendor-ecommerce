import crypto from 'node:crypto';
import User from '../models/User.js';
import PhoneCode from '../models/PhoneCode.js';
import { signToken } from '../middleware/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { effectivePermissions, permissionCatalog } from '../constants/permissions.js';
import { notify } from '../services/notify.js';
import { env } from '../config/env.js';
import { lookupTown } from '../data/ghanaLocations.js';
import { normalizePhone, phoneLookup } from '../utils/phone.js';

function hashCode(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function freshCode() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

async function findByPhone(raw) {
  const values = phoneLookup(raw);
  if (!values.length) return null;
  return User.findOne({ phone: { $in: values } });
}

async function sendVerifyCode({ phone, email }) {
  const code = freshCode();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  if (email) {
    await PhoneCode.deleteMany({ email, purpose: 'verify' });
    await PhoneCode.create({ email, purpose: 'verify', codeHash: hashCode(code), expiresAt });
    const sent = await notify.email({
      to: email,
      subject: 'Your NOVABUY verification code',
      text: `Your NOVABUY verification code is ${code}. It expires in 15 minutes.`,
      html: `<p>Your NOVABUY verification code is <strong style="font-size:20px;letter-spacing:4px">${code}</strong>.</p><p>It expires in 15 minutes.</p>`,
    });
    if (sent?.mocked) console.log(`[otp:dev] email=${email} code=${code}`);
  } else {
    await PhoneCode.deleteMany({ phone, purpose: 'verify' });
    await PhoneCode.create({ phone, purpose: 'verify', codeHash: hashCode(code), expiresAt });
    const sms = await notify.sms({
      to: phone,
      message: `Your NOVABUY verification code is ${code}. It expires in 15 minutes.`,
    });
    if (sms?.mocked) console.log(`[otp:dev] phone=${phone} code=${code}`);
  }
}

async function checkCode(row, code) {
  if (!row || row.codeHash !== hashCode(code)) {
    if (row) {
      row.attempts += 1;
      if (row.attempts >= 5) await row.deleteOne();
      else await row.save();
    }
    return false;
  }
  return true;
}

export async function startSignup(req, res) {
  const channel = req.body.channel === 'email' ? 'email' : 'phone';
  if (channel === 'email') {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email.includes('@')) throw ApiError.badRequest('Enter a valid email');
    if (await User.findOne({ email })) throw new ApiError(409, 'An account with this email already exists');
    await sendVerifyCode({ email });
    return res.json({ needsVerification: true, channel, email, message: 'We sent a 6-digit code to your email.' });
  }
  const phone = normalizePhone(req.body.phone);
  if (!phone) throw ApiError.badRequest('Enter a valid phone number');
  if (await findByPhone(phone)) throw new ApiError(409, 'An account with this phone number already exists');
  await sendVerifyCode({ phone });
  res.json({ needsVerification: true, channel, phone, message: 'We sent a 6-digit code to your phone.' });
}

export async function confirmSignup(req, res) {
  const channel = req.body.channel === 'email' || (req.body.email && !req.body.phone) ? 'email' : 'phone';
  const code = String(req.body.code || '').trim();
  if (code.length !== 6) throw ApiError.badRequest('Enter the 6-digit code');
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = normalizePhone(req.body.phone);
  const row = channel === 'email'
    ? await PhoneCode.findOne({ email, purpose: 'verify', expiresAt: { $gt: new Date() } })
    : await PhoneCode.findOne({ phone, purpose: 'verify', expiresAt: { $gt: new Date() } });
  if (!(await checkCode(row, code))) throw ApiError.badRequest('That code is not correct');
  const signupToken = crypto.randomBytes(24).toString('hex');
  row.signupTokenHash = hashCode(signupToken);
  await row.save();
  res.json({
    signupToken,
    channel,
    ...(channel === 'email' ? { email } : { phone }),
  });
}

export async function resendContactCode(req, res) {
  const channel = req.body.channel === 'email' || req.body.email ? 'email' : 'phone';
  if (channel === 'email') {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (email.includes('@') && !(await User.findOne({ email }))) await sendVerifyCode({ email });
    return res.json({ message: 'If that email can be registered, we sent a new code.' });
  }
  const phone = normalizePhone(req.body.phone);
  if (!phone) throw ApiError.badRequest('Enter a valid phone number');
  if (!(await findByPhone(phone))) await sendVerifyCode({ phone });
  res.json({ message: 'If that phone can be registered, we sent a new code.' });
}

export async function register(req, res) {
  const { name, password, phone, city, region, street, landmark, signupToken } = req.body;
  if (!name || !password) throw ApiError.badRequest('Name and password are required');
  if (password.length < 4) throw ApiError.badRequest('Password must be at least 4 characters');

  // New OTP flow (EBK-style)
  if (signupToken) {
    const row = await PhoneCode.findOne({
      signupTokenHash: hashCode(signupToken),
      purpose: 'verify',
      expiresAt: { $gt: new Date() },
    });
    if (!row) throw ApiError.badRequest('Confirm your phone or email again before creating the account.');

    const picked = String(city || '').trim();
    const pickedRegion = String(region || '').trim() || lookupTown(picked) || '';
    const address = picked
      ? {
          fullName: name,
          phone: row.phone || phone,
          region: pickedRegion,
          city: picked,
          street: String(street || '').trim(),
          landmark: String(landmark || '').trim(),
          isDefault: true,
        }
      : undefined;

    const user = await User.create({
      name,
      password,
      email: row.email || undefined,
      emailVerified: Boolean(row.email),
      phone: row.phone || undefined,
      phoneVerified: Boolean(row.phone),
      region: pickedRegion || undefined,
      city: picked || undefined,
      role: 'customer',
      addresses: address ? [address] : [],
    });
    await PhoneCode.deleteMany(row.email ? { email: row.email, purpose: 'verify' } : { phone: row.phone, purpose: 'verify' });
    user.lastLoginAt = new Date();
    await user.save();
    return res.status(201).json({ user, token: signToken(user) });
  }

  // Legacy one-step register (keeps older clients working)
  const email = String(req.body.email || '').toLowerCase().trim();
  if (!email) throw ApiError.badRequest('Email is required');
  const exists = await User.findOne({ email });
  if (exists) throw new ApiError(409, 'An account with this email already exists');

  const user = await User.create({ name, email, password, phone: phone || undefined, role: 'customer' });
  const verifyRaw = user.createEmailVerifyToken();
  await user.save();
  const verifyUrl = `${env.webUrl}/verify-email?token=${verifyRaw}`;
  await notify.emailVerification(user, verifyUrl).catch(() => {});

  res.status(201).json({ user, token: signToken(user), message: 'Account created. Check your email to verify.' });
}

async function authenticate(identity, password) {
  if (!identity || !password) throw ApiError.badRequest('Email or phone, and a password, are required');
  const raw = String(identity).trim();
  let user = null;
  if (raw.includes('@')) {
    user = await User.findOne({ email: raw.toLowerCase() }).select('+password');
  } else {
    const byPhone = await findByPhone(raw);
    user = byPhone
      ? await User.findById(byPhone._id).select('+password')
      : await User.findOne({ email: raw.toLowerCase() }).select('+password');
  }
  if (!user || !(await user.comparePassword(password))) throw ApiError.unauthorized('Invalid email or password');
  if (!user.isActive) throw ApiError.forbidden('This account has been disabled');
  user.lastLoginAt = new Date();
  await user.save();
  return user;
}

export async function login(req, res) {
  const user = await authenticate(req.body.email || req.body.phone, req.body.password);
  res.json({ user, token: signToken(user) });
}

export async function adminLogin(req, res) {
  const user = await authenticate(req.body.email, req.body.password);
  if (user.role !== 'admin') throw ApiError.forbidden('Admin access required');
  if (!user.staffRole) {
    user.staffRole = 'super_admin';
    user.permissions = effectivePermissions({ ...user.toObject(), staffRole: 'super_admin' });
    await user.save();
  }
  const payload = user.toJSON();
  payload.permissions = effectivePermissions(user);
  res.json({ user: payload, token: signToken(user), catalog: permissionCatalog() });
}

export async function me(req, res) {
  if (req.user.role === 'admin' && !req.user.staffRole) {
    req.user.staffRole = 'super_admin';
    await req.user.save();
  }
  const user = await req.user.populate({
    path: 'vendorProfile',
    select: 'shopName slug status badge logo wallet rating reviewCount',
  });
  const payload = user.toJSON();
  if (user.role === 'admin') {
    payload.permissions = effectivePermissions(user);
    payload.staffRole = user.staffRole || 'super_admin';
  }
  res.json({ user: payload });
}

export async function updateMe(req, res) {
  const allowed = ['name', 'phone', 'region', 'city', 'addresses'];
  for (const key of allowed) if (req.body[key] !== undefined) req.user[key] = req.body[key];
  await req.user.save();
  res.json({ user: req.user });
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  if (!newPassword || newPassword.length < 4) throw ApiError.badRequest('New password must be at least 4 characters');
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(currentPassword || ''))) throw ApiError.badRequest('Current password is incorrect');
  user.password = newPassword;
  await user.save();
  res.json({ message: 'Password updated' });
}

export async function deleteMe(req, res) {
  const user = await User.findById(req.user._id).select('+password');
  if (!user || !user.isActive) throw ApiError.unauthorized();
  if (user.role !== 'customer') throw ApiError.forbidden('Seller and staff accounts are closed by admin');
  if (!(await user.comparePassword(req.body.password || ''))) throw ApiError.badRequest('Password is incorrect');
  user.isActive = false;
  user.email = `deleted+${user._id}@novabuy.invalid`;
  user.phone = undefined;
  user.addresses = [];
  user.wishlist = [];
  user.fcmTokens = [];
  await user.save();
  res.json({ message: 'Your account has been deleted' });
}

const RESET_OK = 'If that account is registered, we sent a 6-digit code.';

export async function forgotPassword(req, res) {
  const email = String(req.body.email || req.body.account || '').trim().toLowerCase();
  const phone = normalizePhone(req.body.phone || (!String(req.body.account || '').includes('@') ? req.body.account : ''));
  const looksEmail = email.includes('@');
  const user = looksEmail
    ? await User.findOne({ email, isActive: true })
    : phone
      ? await findByPhone(phone)
      : null;

  if (user?.isActive) {
    const code = freshCode();
    const raw = user.createPasswordResetToken();
    user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save({ validateBeforeSave: false });
    user._resetCode = code;
    // Store the 6-digit code in the same reset token slot? Keep token AND SMS/email code.
    await PhoneCode.deleteMany(user.email ? { email: user.email, purpose: 'reset' } : { phone: user.phone, purpose: 'reset' });
    await PhoneCode.create({
      email: user.email || undefined,
      phone: user.phone ? normalizePhone(user.phone) : undefined,
      purpose: 'reset',
      codeHash: hashCode(code),
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    });

    const resetUrl = `${env.webUrl}/reset-password?token=${raw}`;
    if (user.email) {
      await notify.email({
        to: user.email,
        subject: 'Reset your NOVABUY password',
        text: `Your NOVABUY password reset code is ${code}. It expires in 15 minutes.\n\nOr open: ${resetUrl}`,
        html: `<p>Your NOVABUY password reset code is <strong style="font-size:20px;letter-spacing:4px">${code}</strong>.</p><p>It expires in 15 minutes.</p><p><a href="${resetUrl}">Choose a new password</a></p>`,
      }).catch((err) => console.error('Reset email failed:', err.message));
    }
    const smsPhone = normalizePhone(user.phone);
    if (smsPhone) {
      const sms = await notify.sms({
        to: smsPhone,
        message: `Your NOVABUY password reset code is ${code}. It expires in 15 minutes.`,
      }).catch((err) => {
        console.error('Reset SMS failed:', err.message);
        return {};
      });
      if (sms?.mocked) console.log(`[otp:dev] reset phone=${smsPhone} code=${code}`);
    }
  }
  res.json({ message: RESET_OK });
}

export async function resetPassword(req, res) {
  const password = String(req.body.password || '');
  if (password.length < 4) throw ApiError.badRequest('Password must be at least 4 characters');
  const token = String(req.body.token || '').trim();
  const code = String(req.body.code || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = normalizePhone(req.body.phone);

  let user = null;
  if (token) {
    const hashed = crypto.createHash('sha256').update(token).digest('hex');
    user = await User.findOne({
      resetPasswordToken: hashed,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+password +resetPasswordToken +resetPasswordExpires');
  } else if ((email || phone) && code.length === 6) {
    const row = phone
      ? await PhoneCode.findOne({ phone, purpose: 'reset', expiresAt: { $gt: new Date() } })
      : await PhoneCode.findOne({ email, purpose: 'reset', expiresAt: { $gt: new Date() } });
    if (!(await checkCode(row, code))) throw ApiError.badRequest('That code is not correct');
    const found = phone ? await findByPhone(phone) : await User.findOne({ email });
    user = found ? await User.findById(found._id).select('+password') : null;
    if (row) await row.deleteOne();
  }
  if (!user) throw ApiError.badRequest('This reset has expired. Request a new code.');
  user.password = password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();
  res.json({ message: 'Password updated. You can sign in now.', token: signToken(user), user });
}

export async function verifyEmail(req, res) {
  const token = req.body.token || req.query.token;
  if (!token) throw ApiError.badRequest('Verification token is required');
  const hashed = crypto.createHash('sha256').update(String(token)).digest('hex');
  const user = await User.findOne({
    emailVerifyToken: hashed,
    emailVerifyExpires: { $gt: new Date() },
  }).select('+emailVerifyToken +emailVerifyExpires');
  if (!user) throw ApiError.badRequest('Verification link is invalid or has expired');
  user.emailVerified = true;
  user.emailVerifyToken = undefined;
  user.emailVerifyExpires = undefined;
  await user.save();
  res.json({ message: 'Email verified', user });
}

export async function resendVerification(req, res) {
  const user = await User.findById(req.user._id);
  if (!user.email) throw ApiError.badRequest('No email on this account');
  if (user.emailVerified) return res.json({ message: 'Email already verified' });
  const raw = user.createEmailVerifyToken();
  await user.save({ validateBeforeSave: false });
  await notify.emailVerification(user, `${env.webUrl}/verify-email?token=${raw}`);
  res.json({ message: 'Verification email sent' });
}

export async function registerPushToken(req, res) {
  const token = String(req.body.token || '').trim();
  if (!token) throw ApiError.badRequest('FCM token is required');
  await User.findByIdAndUpdate(req.user._id, { $addToSet: { fcmTokens: token } });
  res.json({ message: 'Push token saved' });
}
