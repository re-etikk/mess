import 'package:flutter/material.dart';

import '../../core/repositories/mess_repository.dart';
import '../../core/services/customer_auth_service.dart';
import '../../core/theme/thali_semantic_colors.dart';
import '../../core/theme/thali_theme.dart';
import '../../core/widgets/app_state_scope.dart';
import '../../core/widgets/mess_widgets.dart';

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _password = TextEditingController();
  bool _agree = true;
  bool _obscure = true;
  bool _busy = false;
  String? _err;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _phone.dispose();
    _password.dispose();
    super.dispose();
  }

  int get _strength {
    final p = _password.text;
    if (p.length < 8) return 1;
    int score = 1;
    if (RegExp(r'[A-Z]').hasMatch(p) && RegExp(r'[a-z]').hasMatch(p)) score++;
    if (RegExp(r'[0-9!@#\$%\^&\*]').hasMatch(p)) score++;
    return score.clamp(1, 3);
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    if (!_agree) {
      setState(() => _err = 'Accept Terms and Privacy Policy to continue.');
      return;
    }

    setState(() {
      _busy = true;
      _err = null;
    });

    try {
      final result = await CustomerAuthService.register(
        name: _name.text.trim(),
        email: _email.text.trim(),
        password: _password.text,
        phone: _phone.text.trim(),
      );
      if (!mounted) return;
      AppStateScope.of(context).signIn(
        emailOrPhone: result.email,
        name: result.name,
        phone: result.phone,
        userId: result.userId,
        token: result.token,
        refreshToken: result.refreshToken,
        needsSetup: result.needsProfileSetup,
      );
      Navigator.of(context).popUntil((r) => r.isFirst);
    } catch (e) {
      if (mounted) {
        setState(
            () => _err = friendlyCustomerError(e, action: 'create account'));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = context.isDark;
    final sLevel = _strength;
    return Scaffold(
      backgroundColor: context.card,
      body: SingleChildScrollView(
        physics: const BouncingScrollPhysics(),
        child: Stack(
          children: [
            Positioned(
              top: 0,
              left: 0,
              right: 0,
              height: 220,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Image.asset(
                    'assets/images/onboard_discover_3d.jpg',
                    fit: BoxFit.cover,
                    cacheWidth: 960,
                    errorBuilder: (_, __, ___) =>
                        Container(color: const Color(0xFF151821)),
                  ),
                  DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [
                          Colors.black.withValues(alpha: 0.35),
                          Colors.black.withValues(alpha: 0.85),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: 162),
                  child: SafeArea(
                    bottom: false,
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(10, 6, 22, 16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          IconButton(
                            onPressed: () => Navigator.maybePop(context),
                            style: IconButton.styleFrom(
                              backgroundColor:
                                  Colors.black.withValues(alpha: 0.35),
                            ),
                            icon: const Icon(
                              Icons.chevron_left_rounded,
                              size: 26,
                              color: Colors.white,
                            ),
                          ),
                          const SizedBox(height: 16),
                          const Padding(
                            padding: EdgeInsets.only(left: 12),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  'Join Thali',
                                  style: TextStyle(
                                    fontSize: 24,
                                    fontWeight: FontWeight.w800,
                                    color: Colors.white,
                                    letterSpacing: -0.5,
                                  ),
                                ),
                                SizedBox(height: 2),
                                Text(
                                  'One account for single meals and passes.',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontSize: 12.5,
                                    color: Color(0xE6FFFFFF),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                Container(
                  padding: const EdgeInsets.fromLTRB(22, 24, 22, 28),
                  decoration: BoxDecoration(
                    color: context.card,
                    borderRadius:
                        const BorderRadius.vertical(top: Radius.circular(26)),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black
                            .withValues(alpha: isDark ? 0.35 : 0.08),
                        blurRadius: 18,
                        offset: const Offset(0, -6),
                      ),
                    ],
                  ),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 480),
                      child: Form(
                        key: _formKey,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            TextFormField(
                              controller: _name,
                              textCapitalization: TextCapitalization.words,
                              decoration: const InputDecoration(
                                labelText: 'Full Name',
                                prefixIcon: Icon(Icons.person_outline_rounded),
                              ),
                              validator: (v) => v == null || v.trim().length < 2
                                  ? 'Enter your full name.'
                                  : null,
                            ),
                            const SizedBox(height: 12),
                            TextFormField(
                              controller: _email,
                              keyboardType: TextInputType.emailAddress,
                              decoration: const InputDecoration(
                                labelText: 'Email Address',
                                prefixIcon: Icon(Icons.mail_outline_rounded),
                              ),
                              validator: (v) => v != null &&
                                      v.contains('@') &&
                                      v.contains('.')
                                  ? null
                                  : 'Enter a valid email.',
                            ),
                            const SizedBox(height: 12),
                            TextFormField(
                              controller: _phone,
                              keyboardType: TextInputType.phone,
                              decoration: const InputDecoration(
                                labelText: 'Mobile Number',
                                prefixIcon: Icon(Icons.phone_outlined),
                              ),
                              validator: (v) {
                                final digits =
                                    (v ?? '').replaceAll(RegExp(r'\D'), '');
                                if (digits.length != 10) {
                                  return 'Enter a valid 10-digit mobile number.';
                                }
                                return null;
                              },
                            ),
                            const SizedBox(height: 12),
                            TextFormField(
                              controller: _password,
                              obscureText: _obscure,
                              onChanged: (_) => setState(() {}),
                              decoration: InputDecoration(
                                labelText: 'Password',
                                prefixIcon:
                                    const Icon(Icons.lock_outline_rounded),
                                suffixIcon: IconButton(
                                  onPressed: () =>
                                      setState(() => _obscure = !_obscure),
                                  icon: Icon(_obscure
                                      ? Icons.visibility_outlined
                                      : Icons.visibility_off_outlined),
                                ),
                              ),
                              validator: (v) => v == null || v.length < 8
                                  ? 'Minimum 8 characters required.'
                                  : null,
                            ),
                            if (_password.text.isNotEmpty) ...[
                              const SizedBox(height: 7),
                              Row(
                                children: List.generate(3, (idx) {
                                  final active = idx < sLevel;
                                  final col = sLevel == 1
                                      ? ThaliColors.red
                                      : sLevel == 2
                                          ? ThaliColors.amber
                                          : ThaliColors.green;
                                  return Expanded(
                                    child: Container(
                                      height: 3.5,
                                      margin: EdgeInsets.only(
                                          right: idx < 2 ? 5 : 0),
                                      decoration: BoxDecoration(
                                        color: active ? col : context.stroke,
                                        borderRadius: BorderRadius.circular(99),
                                      ),
                                    ),
                                  );
                                }),
                              ),
                            ],
                            const SizedBox(height: 10),
                            Material(
                              color: Colors.transparent,
                              child: CheckboxListTile(
                                value: _agree,
                                activeColor: ThaliColors.primary,
                                controlAffinity:
                                    ListTileControlAffinity.leading,
                                contentPadding: EdgeInsets.zero,
                                title: Text(
                                  'I agree to the Terms of Service and Privacy Policy.',
                                  style: TextStyle(
                                      fontSize: 12.5, color: context.body),
                                ),
                                onChanged: (v) =>
                                    setState(() => _agree = v ?? false),
                              ),
                            ),
                            if (_err != null) ...[
                              const SizedBox(height: 8),
                              Container(
                                padding: const EdgeInsets.all(11),
                                decoration: BoxDecoration(
                                  color: context.redSoft,
                                  borderRadius: BorderRadius.circular(12),
                                  border: Border.all(color: context.redBorder),
                                ),
                                child: Text(
                                  _err!,
                                  style: TextStyle(
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w600,
                                      color: context.redInk),
                                ),
                              ),
                            ],
                            const SizedBox(height: 14),
                            MessActionButton(
                              label: 'Create Account',
                              loading: _busy,
                              onPressed: _submit,
                            ),
                            const SizedBox(height: 14),
                            Wrap(
                              alignment: WrapAlignment.center,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                Text('Already have an account?',
                                    style: TextStyle(
                                        color: context.muted, fontSize: 13)),
                                TextButton(
                                  onPressed: () => Navigator.maybePop(context),
                                  child: const Text('Sign In',
                                      style: TextStyle(
                                          color: ThaliColors.primary,
                                          fontWeight: FontWeight.w700)),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
