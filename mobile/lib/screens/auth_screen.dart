import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/theme.dart';
import '../state/app_state.dart';

/// Pops with `true` once the user is signed in.
class AuthScreen extends StatefulWidget {
  final bool startOnRegister;
  const AuthScreen({super.key, this.startOnRegister = false});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  final _form = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _password = TextEditingController();
  final _code = TextEditingController();
  late bool _register = widget.startOnRegister;
  bool _useEmail = false;
  String _step = 'contact';
  String? _signupToken;
  bool _loading = false, _obscure = true;
  String? _error;

  @override
  void dispose() {
    for (final c in [_name, _email, _phone, _password, _code]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    final auth = context.read<AuthState>();
    try {
      if (!_register) {
        await auth.login(_email.text.trim(), _password.text);
        if (mounted) Navigator.of(context).pop(true);
        return;
      }
      if (_step == 'contact') {
        await auth.startSignup(_useEmail
            ? {'channel': 'email', 'email': _email.text.trim()}
            : {'channel': 'phone', 'phone': _phone.text.trim()});
        setState(() => _step = 'code');
      } else if (_step == 'code') {
        final d = await auth.confirmSignup(_useEmail
            ? {'channel': 'email', 'email': _email.text.trim(), 'code': _code.text.trim()}
            : {'channel': 'phone', 'phone': _phone.text.trim(), 'code': _code.text.trim()});
        _signupToken = d['signupToken'] as String?;
        setState(() => _step = 'profile');
      } else {
        await auth.register({
          'name': _name.text.trim(),
          'password': _password.text,
          'signupToken': _signupToken,
          if (_useEmail) 'email': _email.text.trim() else 'phone': _phone.text.trim(),
        });
        if (mounted) Navigator.of(context).pop(true);
      }
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final title = !_register
        ? 'Welcome back'
        : _step == 'code'
            ? 'Enter the code'
            : _step == 'profile'
                ? 'Finish your account'
                : 'Create your account';
    final subtitle = !_register
        ? 'Sign in with email or phone.'
        : _step == 'code'
            ? 'We sent a 6-digit code to ${_useEmail ? _email.text.trim() : _phone.text.trim()}.'
            : 'Track orders and check out faster.';

    return Scaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(backgroundColor: Colors.white),
      body: SafeArea(
        child: Form(
          key: _form,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
            children: [
              Center(child: ClipOval(child: Image.asset('assets/images/logo.png', width: 76, height: 76))),
              const SizedBox(height: 20),
              Text(title, textAlign: TextAlign.center, style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w800, letterSpacing: -0.6)),
              const SizedBox(height: 6),
              Text(subtitle, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.text2)),
              const SizedBox(height: 28),
              if (_register && _step == 'profile') ...[
                TextFormField(
                  controller: _name,
                  textCapitalization: TextCapitalization.words,
                  decoration: const InputDecoration(labelText: 'Full name', prefixIcon: Icon(Icons.person_outline_rounded)),
                  validator: (v) => (v ?? '').trim().isEmpty ? 'Enter your name' : null,
                ),
                const SizedBox(height: 14),
              ],
              if (!_register || (_register && _step == 'contact' && _useEmail) || (_register && _step != 'contact' && _useEmail && _step != 'profile'))
                TextFormField(
                  controller: _email,
                  keyboardType: _register ? TextInputType.emailAddress : TextInputType.text,
                  autocorrect: false,
                  enabled: !_register || _step == 'contact',
                  decoration: InputDecoration(
                    labelText: _register ? 'Email' : 'Email or phone',
                    prefixIcon: const Icon(Icons.mail_outline_rounded),
                  ),
                  validator: (v) {
                    final s = (v ?? '').trim();
                    if (!_register) return s.isEmpty ? 'Enter email or phone' : null;
                    return s.contains('@') ? null : 'Enter a valid email';
                  },
                ),
              if (_register && _step == 'contact' && !_useEmail) ...[
                TextFormField(
                  controller: _phone,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: 'Phone number', prefixIcon: Icon(Icons.phone_outlined)),
                  validator: (v) => (v ?? '').trim().length < 9 ? 'Enter a valid phone' : null,
                ),
              ],
              if (_register && _step == 'contact') ...[
                const SizedBox(height: 8),
                TextButton(
                  onPressed: () => setState(() => _useEmail = !_useEmail),
                  child: Text(_useEmail ? 'Register with phone instead' : 'Register with email instead'),
                ),
              ],
              if (_register && _step == 'code') ...[
                const SizedBox(height: 8),
                TextFormField(
                  controller: _code,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: '6-digit code', prefixIcon: Icon(Icons.pin_outlined)),
                  validator: (v) => (v ?? '').trim().length == 6 ? null : 'Enter the 6-digit code',
                ),
                TextButton(
                  onPressed: _loading
                      ? null
                      : () => context.read<AuthState>().resendContact(_useEmail
                          ? {'channel': 'email', 'email': _email.text.trim()}
                          : {'channel': 'phone', 'phone': _phone.text.trim()}),
                  child: const Text('Send the code again'),
                ),
              ],
              if (!_register || _step == 'profile') ...[
                const SizedBox(height: 14),
                TextFormField(
                  controller: _password,
                  obscureText: _obscure,
                  decoration: InputDecoration(
                    labelText: 'Password',
                    prefixIcon: const Icon(Icons.lock_outline_rounded),
                    suffixIcon: IconButton(
                      icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                      onPressed: () => setState(() => _obscure = !_obscure),
                    ),
                  ),
                  validator: (v) => (v ?? '').length < 4 ? 'At least 4 characters' : null,
                  onFieldSubmitted: (_) => _submit(),
                ),
              ],
              if (_error != null) ...[
                const SizedBox(height: 14),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(color: const Color(0xFFFFF1F1), borderRadius: BorderRadius.circular(12)),
                  child: Text(_error!, style: const TextStyle(color: Color(0xFFB42318))),
                ),
              ],
              const SizedBox(height: 22),
              FilledButton(
                onPressed: _loading ? null : _submit,
                child: _loading
                    ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white))
                    : Text(!_register
                        ? 'Sign in'
                        : _step == 'contact'
                            ? 'Send code'
                            : _step == 'code'
                                ? 'Verify'
                                : 'Create account'),
              ),
              const SizedBox(height: 14),
              TextButton(
                onPressed: () => setState(() {
                  _register = !_register;
                  _step = 'contact';
                  _error = null;
                }),
                child: Text(
                  _register ? 'Already have an account? Sign in' : 'New to NOVABUY? Create an account',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
