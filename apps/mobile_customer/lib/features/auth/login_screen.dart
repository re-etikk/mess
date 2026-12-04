import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/repositories/mess_repository.dart';
import '../../core/services/customer_auth_service.dart';
import '../../core/theme/thali_semantic_colors.dart';
import '../../core/theme/thali_theme.dart';
import '../../core/widgets/app_state_scope.dart';
import '../../core/widgets/mess_widgets.dart';
import 'forgot_password_screen.dart';
import 'register_screen.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _identifierController = TextEditingController();
  final _passwordController = TextEditingController();
  final List<TextEditingController> _otpControllers =
      List.generate(6, (_) => TextEditingController());
  final List<FocusNode> _otpFocus = List.generate(6, (_) => FocusNode());

  bool _isPasswordMode = false;
  bool _isOtpStep = false;
  bool _obscurePassword = true;
  bool _loading = false;
  bool _verified = false;
  int _resendSec = 0;
  String? _error;
  String? _devOtpHint;
  Timer? _resendTimer;

  String get _otpValue => _otpControllers.map((c) => c.text.trim()).join();

  @override
  void dispose() {
    _resendTimer?.cancel();
    _identifierController.dispose();
    _passwordController.dispose();
    for (final c in _otpControllers) {
      c.dispose();
    }
    for (final f in _otpFocus) {
      f.dispose();
    }
    super.dispose();
  }

  void _startTimer() {
    _resendTimer?.cancel();
    setState(() => _resendSec = 28);
    _resendTimer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) {
        t.cancel();
        return;
      }
      if (_resendSec <= 1) {
        t.cancel();
        setState(() => _resendSec = 0);
      } else {
        setState(() => _resendSec--);
      }
    });
  }

  Future<void> _sendOtp() async {
    final identifier = _identifierController.text.trim();
    if (!RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(identifier)) {
      setState(() => _error = 'Enter a valid email address.');
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
      _devOtpHint = null;
    });

    try {
      final res = await CustomerAuthService.sendOtp(identifier: identifier);
      if (!mounted) return;
      _startTimer();
      setState(() {
        _isOtpStep = true;
        _verified = false;
        _devOtpHint = res['test_otp']?.toString();
      });
      Future.delayed(const Duration(milliseconds: 120), () {
        if (mounted) _otpFocus.first.requestFocus();
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = friendlyCustomerError(e, action: 'send code'));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _verifyOtp() async {
    if (_loading || _verified) return;
    final code = _otpValue;
    if (code.length != 6) {
      setState(() => _error = 'Enter all 6 digits.');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });

    try {
      final result = await CustomerAuthService.verifyOtpSignIn(
        identifier: _identifierController.text.trim(),
        otp: code,
      );
      if (!mounted) return;
      setState(() => _verified = true);
      await Future.delayed(const Duration(milliseconds: 280));
      if (!mounted) return;

      final appState = AppStateScope.of(context);
      appState.signIn(
        emailOrPhone: result.email.isNotEmpty ? result.email : result.phone,
        name: result.name,
        phone: result.phone,
        userId: result.userId,
        token: result.token,
        refreshToken: result.refreshToken,
        needsSetup: result.needsProfileSetup,
        foodPref: result.foodPreference,
        locality: result.locality,
        city: result.city,
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = friendlyCustomerError(e, action: 'verify code'));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _loginWithPassword() async {
    final id = _identifierController.text.trim();
    final pass = _passwordController.text;
    if (id.isEmpty || pass.isEmpty) {
      setState(() => _error = 'Enter your email and password.');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await CustomerAuthService.login(email: id, password: pass);
      if (!mounted) return;
      AppStateScope.of(context).signIn(
        emailOrPhone: res.email,
        name: res.name,
        phone: res.phone,
        userId: res.userId,
        token: res.token,
        refreshToken: res.refreshToken,
        needsSetup: res.needsProfileSetup,
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = friendlyCustomerError(e, action: 'sign in'));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final identifierText = _identifierController.text.trim();
    final canContinue = _isPasswordMode
        ? (identifierText.isNotEmpty && _passwordController.text.isNotEmpty)
        : identifierText.isNotEmpty;
    final isDark = context.isDark;

    return Scaffold(
      backgroundColor: context.card,
      body: CustomScrollView(
        physics: const BouncingScrollPhysics(),
        slivers: [
          SliverToBoxAdapter(
            child: SizedBox(
              height: 245,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Image.asset(
                    'assets/images/auth_customer_3d.jpg',
                    fit: BoxFit.cover,
                    cacheWidth: 1080,
                    errorBuilder: (_, __, ___) =>
                        Container(color: const Color(0xFF151821)),
                  ),
                  DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [
                          Colors.black.withValues(alpha: 0.22),
                          Colors.black.withValues(alpha: 0.84),
                        ],
                      ),
                    ),
                  ),
                  if (_isOtpStep)
                    Positioned(
                      left: 10,
                      top: MediaQuery.of(context).padding.top + 6,
                      child: IconButton(
                        onPressed: () => setState(() {
                          _isOtpStep = false;
                          _verified = false;
                          _error = null;
                        }),
                        style: IconButton.styleFrom(
                          backgroundColor: Colors.black.withValues(alpha: 0.35),
                        ),
                        icon: const Icon(Icons.chevron_left_rounded,
                            size: 26, color: Colors.white),
                      ),
                    ),
                  Positioned(
                    left: 22,
                    right: 22,
                    bottom: 36,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const ThaliLogoMark(
                          size: 36,
                          withWordmark: true,
                          whiteContainer: true,
                          textColor: Colors.white,
                        ),
                        const SizedBox(height: 10),
                        Text(
                          _isOtpStep
                              ? 'Verify your email'
                              : 'Fresh daily meals,\none tap away.',
                          style: const TextStyle(
                            fontSize: 22,
                            fontWeight: FontWeight.w800,
                            color: Colors.white,
                            height: 1.15,
                            letterSpacing: -0.5,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          SliverToBoxAdapter(
            child: Transform.translate(
              offset: const Offset(0, -22),
              child: Container(
                padding: const EdgeInsets.fromLTRB(22, 24, 22, 28),
                decoration: BoxDecoration(
                  color: context.card,
                  borderRadius:
                      const BorderRadius.vertical(top: Radius.circular(26)),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: isDark ? 0.35 : 0.08),
                      blurRadius: 18,
                      offset: const Offset(0, -6),
                    ),
                  ],
                ),
                child: _isOtpStep
                    ? _buildOtpView()
                    : _buildEntryView(canContinue),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildEntryView(bool canContinue) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.all(4),
          decoration: BoxDecoration(
            color: context.subtle,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: context.stroke),
          ),
          child: Row(
            children: [
              Expanded(
                child: _modeTab(
                  label: 'Email OTP',
                  active: !_isPasswordMode,
                  onTap: () => setState(() {
                    _isPasswordMode = false;
                    _error = null;
                  }),
                ),
              ),
              Expanded(
                child: _modeTab(
                  label: 'Password',
                  active: _isPasswordMode,
                  onTap: () => setState(() {
                    _isPasswordMode = true;
                    _error = null;
                  }),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        Text(
          'Email Address',
          style: TextStyle(
              fontSize: 13, fontWeight: FontWeight.w700, color: context.ink),
        ),
        const SizedBox(height: 6),
        TextField(
          controller: _identifierController,
          keyboardType: TextInputType.emailAddress,
          onChanged: (_) => setState(() => _error = null),
          decoration: InputDecoration(
            hintText: 'name@example.com',
            prefixIcon: Icon(Icons.mail_outline_rounded, color: context.muted),
          ),
        ),
        if (_isPasswordMode) ...[
          const SizedBox(height: 14),
          Text('Password',
              style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w700,
                  color: context.ink)),
          const SizedBox(height: 6),
          TextField(
            controller: _passwordController,
            obscureText: _obscurePassword,
            onChanged: (_) => setState(() => _error = null),
            onSubmitted: (_) => _loginWithPassword(),
            decoration: InputDecoration(
              hintText: 'Enter password',
              prefixIcon: Icon(Icons.lock_outline_rounded, color: context.muted),
              suffixIcon: IconButton(
                icon: Icon(
                  _obscurePassword
                      ? Icons.visibility_outlined
                      : Icons.visibility_off_outlined,
                  size: 19,
                  color: context.muted,
                ),
                onPressed: () =>
                    setState(() => _obscurePassword = !_obscurePassword),
              ),
            ),
          ),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(
              onPressed: () =>
                  Navigator.push(context, messRoute(const ForgotPasswordScreen())),
              child: const Text('Forgot password?',
                  style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      color: ThaliColors.primary)),
            ),
          ),
        ],
        if (_error != null) ...[
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.all(11),
            decoration: BoxDecoration(
              color: context.redSoft,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: context.redBorder),
            ),
            child: Text(_error!,
                style: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600,
                    color: context.redInk)),
          ),
        ],
        const SizedBox(height: 18),
        MessActionButton(
          label: _isPasswordMode ? 'Sign In' : 'Send Code',
          loading: _loading,
          onPressed:
              canContinue ? (_isPasswordMode ? _loginWithPassword : _sendOtp) : null,
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            Expanded(child: Divider(color: context.stroke)),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Text('NEW TO THALI?',
                  style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w800,
                      color: context.muted,
                      letterSpacing: 0.7)),
            ),
            Expanded(child: Divider(color: context.stroke)),
          ],
        ),
        const SizedBox(height: 14),
        MessActionButton(
          label: 'Create Account',
          secondary: true,
          onPressed: () =>
              Navigator.push(context, messRoute(const RegisterScreen())),
        ),
        const SizedBox(height: 16),
        Text(
          'By continuing you agree to our Terms & Privacy Policy.',
          textAlign: TextAlign.center,
          style: TextStyle(fontSize: 11.5, color: context.muted),
        ),
      ],
    );
  }

  Widget _buildOtpView() {
    final codeComplete = _otpValue.length == 6;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Enter the 6-digit code sent to ${_identifierController.text.trim()}',
          style: TextStyle(fontSize: 13.5, color: context.muted),
        ),
        const SizedBox(height: 18),
        if (_devOtpHint != null && _devOtpHint!.isNotEmpty) ...[
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: context.amberSoft,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: context.amberBorder),
            ),
            child: Text('Test Code: $_devOtpHint',
                textAlign: TextAlign.center,
                style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: context.amberInk)),
          ),
          const SizedBox(height: 14),
        ],
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: List.generate(6, (idx) {
            return SizedBox(
              width: 46,
              height: 54,
              child: TextField(
                controller: _otpControllers[idx],
                focusNode: _otpFocus[idx],
                keyboardType: TextInputType.number,
                textAlign: TextAlign.center,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                style: TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w800,
                    color: context.ink),
                decoration: const InputDecoration(
                    counterText: '', contentPadding: EdgeInsets.zero),
                onChanged: (v) {
                  final digits = v.replaceAll(RegExp(r'\D'), '');
                  if (digits.length > 1) {
                    for (int j = 0; j < 6 && j < digits.length; j++) {
                      _otpControllers[j].text = digits[j];
                    }
                    _otpFocus[digits.length.clamp(0, 6) - 1].requestFocus();
                    if (digits.length >= 6) _verifyOtp();
                    return;
                  }
                  if (digits.isNotEmpty && idx < 5) {
                    _otpFocus[idx + 1].requestFocus();
                  } else if (digits.isEmpty && idx > 0) {
                    _otpFocus[idx - 1].requestFocus();
                  }
                  setState(() => _error = null);
                  if (_otpValue.length == 6) {
                    _verifyOtp();
                  }
                },
              ),
            );
          }),
        ),
        if (_error != null) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(11),
            decoration: BoxDecoration(
              color: context.redSoft,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: context.redBorder),
            ),
            child: Text(_error!,
                style: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600,
                    color: context.redInk)),
          ),
        ],
        const SizedBox(height: 18),
        MessActionButton(
          label: _verified ? 'Verified!' : 'Verify & Sign In',
          loading: _loading,
          color: _verified ? ThaliColors.green : ThaliColors.primary,
          onPressed: codeComplete ? _verifyOtp : null,
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Text(
              _resendSec > 0 ? 'Resend in ${_resendSec}s' : 'Didn\'t receive it?',
              style: TextStyle(fontSize: 12.5, color: context.muted),
            ),
            const Spacer(),
            TextButton(
              onPressed: _resendSec == 0 ? _sendOtp : null,
              child: Text(
                'Resend Code',
                style: TextStyle(
                  fontWeight: FontWeight.w700,
                  color:
                      _resendSec == 0 ? ThaliColors.primary : context.hint,
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _modeTab(
      {required String label,
      required bool active,
      required VoidCallback onTap}) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        padding: const EdgeInsets.symmetric(vertical: 10),
        decoration: BoxDecoration(
          color: active ? context.card : Colors.transparent,
          borderRadius: BorderRadius.circular(10),
          boxShadow: active
              ? [
                  BoxShadow(
                      color: Colors.black.withValues(alpha: 0.06),
                      blurRadius: 6)
                ]
              : null,
        ),
        alignment: Alignment.center,
        child: Text(
          label,
          style: TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w700,
            color: active ? context.ink : context.muted,
          ),
        ),
      ),
    );
  }
}
