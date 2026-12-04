import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:geolocator/geolocator.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:image_picker/image_picker.dart';

import '../core/theme/thali_partner_theme.dart';
import '../core/utils/cover_image_cropper.dart';
import '../core/widgets/partner_google_map_view.dart';
import '../core/widgets/partner_widgets.dart';
import '../models/models.dart';
import '../services/provider_api_service.dart';

class ProviderLoginScreen extends StatefulWidget {
  const ProviderLoginScreen({
    super.key,
    required this.onLoginSuccess,
    required this.onRegister,
  });

  final ValueChanged<ProviderSession> onLoginSuccess;
  final VoidCallback onRegister;

  @override
  State<ProviderLoginScreen> createState() => _ProviderLoginScreenState();
}

class _ProviderLoginScreenState extends State<ProviderLoginScreen> {
  final _identifierCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final List<TextEditingController> _otpCtrls =
      List.generate(6, (_) => TextEditingController());
  final List<FocusNode> _otpFocus = List.generate(6, (_) => FocusNode());

  bool _isPasswordMode = false;
  bool _isOtpStep = false;
  bool _loading = false;
  bool _obscurePassword = true;
  String? _error;
  String? _testOtpHint;
  int _resendSec = 0;
  Timer? _resendTimer;

  String get _otpValue => _otpCtrls.map((c) => c.text.trim()).join();

  @override
  void dispose() {
    _resendTimer?.cancel();
    _identifierCtrl.dispose();
    _passwordCtrl.dispose();
    for (final c in _otpCtrls) {
      c.dispose();
    }
    for (final f in _otpFocus) {
      f.dispose();
    }
    super.dispose();
  }

  void _startResendTimer() {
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
    final identifier = _identifierCtrl.text.trim();
    if (!RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(identifier)) {
      setState(() => _error = 'Enter your registered partner email.');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
      _testOtpHint = null;
    });
    try {
      final res = await ProviderApiService.sendOtp(identifier: identifier);
      if (!mounted) return;
      _startResendTimer();
      setState(() {
        _isOtpStep = true;
        _testOtpHint = res['test_otp']?.toString();
      });
      Future.delayed(const Duration(milliseconds: 120), () {
        if (mounted) _otpFocus.first.requestFocus();
      });
    } catch (e) {
      if (mounted) {
        setState(() =>
            _error = ProviderApiService.friendlyError(e, action: 'send code'));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _verifyOtp() async {
    final code = _otpValue;
    if (code.length != 6) {
      setState(() => _error = 'Enter all 6 digits of your security code.');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final session = await ProviderApiService.verifyOtpSignIn(
        identifier: _identifierCtrl.text.trim(),
        otp: code,
      );
      if (!mounted) return;
      showPartnerNotice(context, 'Welcome back, ${session.businessName}');
      widget.onLoginSuccess(session);
    } catch (e) {
      if (mounted) {
        setState(() => _error =
            ProviderApiService.friendlyError(e, action: 'verify code'));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _passwordSignIn() async {
    final emailText = _identifierCtrl.text.trim();
    final passText = _passwordCtrl.text;
    if (!emailText.contains('@') || passText.isEmpty) {
      setState(() => _error = 'Enter both your email and password.');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final session = await ProviderApiService.login(
          email: emailText, password: passText);
      if (!mounted) return;
      showPartnerNotice(context, 'Signed in to ${session.businessName}');
      widget.onLoginSuccess(session);
    } catch (e) {
      if (mounted) {
        setState(() =>
            _error = ProviderApiService.friendlyError(e, action: 'sign in'));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = context.isDark;
    return Scaffold(
      backgroundColor: context.card,
      body: CustomScrollView(
        physics: const BouncingScrollPhysics(),
        slivers: [
          SliverToBoxAdapter(
            child: SizedBox(
              height: 248,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Image.asset(
                    'assets/images/auth_partner_3d.jpg',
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
                          Colors.black.withValues(alpha: 0.25),
                          Colors.black.withValues(alpha: 0.85),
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
                      children: [
                        const ThaliLogoMark(
                          size: 38,
                          withWordmark: true,
                          subtitle: 'Partner',
                          whiteContainer: true,
                          textColor: Colors.white,
                        ),
                        const SizedBox(height: 10),
                        Text(
                          _isOtpStep
                              ? 'Verify your partner email'
                              : 'Kitchen Partner Portal',
                          style: const TextStyle(
                            fontSize: 22,
                            fontWeight: FontWeight.w800,
                            color: Colors.white,
                            letterSpacing: -0.4,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          _isOtpStep
                              ? 'Enter the 6-digit code sent to ${_identifierCtrl.text.trim()}'
                              : 'Manage menus, live orders, QR scans & payouts.',
                          style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w500,
                            color: Colors.white.withValues(alpha: 0.88),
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
                padding: const EdgeInsets.fromLTRB(22, 24, 22, 30),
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
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (!_isOtpStep) ...[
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
                                label: 'Email Code',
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
                        'Partner Email',
                        style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: context.ink),
                      ),
                      const SizedBox(height: 6),
                      TextField(
                        controller: _identifierCtrl,
                        keyboardType: TextInputType.emailAddress,
                        onChanged: (_) => setState(() => _error = null),
                        decoration: InputDecoration(
                          hintText: 'owner@kitchen.com',
                          prefixIcon: Icon(Icons.mail_outline_rounded,
                              color: context.muted),
                        ),
                      ),
                      if (_isPasswordMode) ...[
                        const SizedBox(height: 14),
                        Text(
                          'Password',
                          style: TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color: context.ink),
                        ),
                        const SizedBox(height: 6),
                        TextField(
                          controller: _passwordCtrl,
                          obscureText: _obscurePassword,
                          onSubmitted: (_) => _passwordSignIn(),
                          onChanged: (_) => setState(() => _error = null),
                          decoration: InputDecoration(
                            hintText: 'Enter password',
                            prefixIcon: Icon(Icons.lock_outline_rounded,
                                color: context.muted),
                            suffixIcon: IconButton(
                              onPressed: () => setState(
                                  () => _obscurePassword = !_obscurePassword),
                              icon: Icon(_obscurePassword
                                  ? Icons.visibility_outlined
                                  : Icons.visibility_off_outlined),
                            ),
                          ),
                        ),
                      ],
                    ] else ...[
                      if (_testOtpHint != null && _testOtpHint!.isNotEmpty) ...[
                        Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: context.amberSoft,
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(color: context.amberBorder),
                          ),
                          child: Text(
                            'Test Code: $_testOtpHint',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w700,
                                color: context.amberInk),
                          ),
                        ),
                        const SizedBox(height: 16),
                      ],
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: List.generate(6, (idx) {
                          return SizedBox(
                            width: 46,
                            height: 54,
                            child: TextField(
                              controller: _otpCtrls[idx],
                              focusNode: _otpFocus[idx],
                              keyboardType: TextInputType.number,
                              textAlign: TextAlign.center,
                              inputFormatters: [
                                FilteringTextInputFormatter.digitsOnly
                              ],
                              style: TextStyle(
                                  fontSize: 20,
                                  fontWeight: FontWeight.w800,
                                  color: context.ink),
                              decoration: const InputDecoration(
                                  counterText: '', contentPadding: EdgeInsets.zero),
                              onChanged: (v) {
                                final digits =
                                    v.replaceAll(RegExp(r'\D'), '');
                                if (digits.length > 1) {
                                  for (int j = 0;
                                      j < 6 && j < digits.length;
                                      j++) {
                                    _otpCtrls[j].text = digits[j];
                                  }
                                  _otpFocus[digits.length.clamp(0, 6) - 1]
                                      .requestFocus();
                                  return;
                                }
                                if (digits.isNotEmpty && idx < 5) {
                                  _otpFocus[idx + 1].requestFocus();
                                } else if (digits.isEmpty && idx > 0) {
                                  _otpFocus[idx - 1].requestFocus();
                                }
                                setState(() => _error = null);
                              },
                            ),
                          );
                        }),
                      ),
                      const SizedBox(height: 14),
                      Row(
                        children: [
                          Text(
                            _resendSec > 0
                                ? 'Resend in ${_resendSec}s'
                                : 'Didn\'t receive it?',
                            style:
                                TextStyle(fontSize: 12.5, color: context.muted),
                          ),
                          const Spacer(),
                          TextButton(
                            onPressed: _resendSec == 0 ? _sendOtp : null,
                            child: Text(
                              'Resend Code',
                              style: TextStyle(
                                fontWeight: FontWeight.w700,
                                color: _resendSec == 0
                                    ? ThaliColors.primary
                                    : context.hint,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                    if (_error != null) ...[
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.all(11),
                        decoration: BoxDecoration(
                          color: context.redSoft,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: context.redBorder),
                        ),
                        child: Text(
                          _error!,
                          style: TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                              color: context.redInk),
                        ),
                      ),
                    ],
                    const SizedBox(height: 18),
                    PartnerActionButton(
                      label: _isOtpStep
                          ? 'Verify & Sign In'
                          : (_isPasswordMode ? 'Sign In' : 'Send Code'),
                      loading: _loading,
                      onPressed: _isOtpStep
                          ? _verifyOtp
                          : (_isPasswordMode ? _passwordSignIn : _sendOtp),
                    ),
                    const SizedBox(height: 14),
                    Row(
                      children: [
                        Expanded(child: Divider(color: context.stroke)),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 12),
                          child: Text(
                            'NEW KITCHEN PARTNER?',
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              color: context.muted,
                              letterSpacing: 0.7,
                            ),
                          ),
                        ),
                        Expanded(child: Divider(color: context.stroke)),
                      ],
                    ),
                    const SizedBox(height: 14),
                    PartnerActionButton(
                      label: 'Register Kitchen',
                      icon: Icons.storefront_rounded,
                      secondary: true,
                      onPressed: widget.onRegister,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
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

class ProviderOnboardingScreen extends StatefulWidget {
  const ProviderOnboardingScreen({super.key, required this.onComplete});
  final ValueChanged<ProviderSession> onComplete;

  @override
  State<ProviderOnboardingScreen> createState() =>
      _ProviderOnboardingScreenState();
}

class _ProviderOnboardingScreenState extends State<ProviderOnboardingScreen> {
  // Step 1: Account & Kitchen Info
  final _businessCtrl = TextEditingController();
  final _ownerCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final _descCtrl = TextEditingController();

  // Step 2: Pin-Point Map & Building Location
  final _placeSearchCtrl = TextEditingController();
  final _buildingCtrl = TextEditingController();
  final _localityCtrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  final _stateCtrl = TextEditingController(text: 'Uttar Pradesh');
  final _pinCtrl = TextEditingController();

  // Step 3: Slots & Starter Plan
  final _breakfastRateCtrl = TextEditingController(text: '60');
  final _lunchRateCtrl = TextEditingController(text: '90');
  final _dinnerRateCtrl = TextEditingController(text: '90');
  final _starterDishCtrl =
      TextEditingController(text: 'Home-Style Thali (Dal, Sabzi, 4 Roti, Rice)');
  final _starterPlanNameCtrl =
      TextEditingController(text: 'Monthly 2-Meal Mess Pass');
  final _starterPlanDaysCtrl = TextEditingController(text: '30');
  final _starterPlanPriceCtrl = TextEditingController(text: '3200');

  // Step 4: Legal Docs (FSSAI / KYC) & Payouts
  final _fssaiCtrl = TextEditingController();
  final _ownerIdCtrl = TextEditingController();
  final _gstinCtrl = TextEditingController();
  final _upiIdCtrl = TextEditingController();
  final _accNumCtrl = TextEditingController();
  final _ifscCtrl = TextEditingController();

  int _step = 0; // 0..3 (4 Steps)
  bool _obscurePass = true;
  bool _supportsPickup = true;
  bool _supportsDelivery = true;
  bool _agreedCompliance = true;

  double _lat = 28.6273;
  double _lng = 77.3649;
  bool _gpsLocked = false;
  bool _locatingGps = false;
  bool _searchingPlaces = false;
  List<Map<String, dynamic>> _predictions = const [];
  Timer? _searchDebounce;
  Timer? _mapIdleDebounce;

  bool _breakfastOn = true;
  bool _lunchOn = true;
  bool _dinnerOn = true;

  String? _coverBase64;
  String? _logoBase64;
  String? _fssaiDocBase64;
  String _fssaiDocName = '';
  String? _ownerIdBase64;
  String _ownerIdFileName = '';
  String _upiVerifiedBadge = '';
  String _ifscVerifiedBadge = '';

  bool _submitting = false;
  String? _error;
  ProviderSession? _createdSession;

  static const _stepTitles = [
    'Kitchen & Account',
    'Pin-Point Location',
    'Cover, Slots & Plan',
    'Legal Docs & Payouts',
  ];

  @override
  void dispose() {
    _searchDebounce?.cancel();
    _mapIdleDebounce?.cancel();
    _businessCtrl.dispose();
    _ownerCtrl.dispose();
    _phoneCtrl.dispose();
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    _descCtrl.dispose();
    _placeSearchCtrl.dispose();
    _buildingCtrl.dispose();
    _localityCtrl.dispose();
    _cityCtrl.dispose();
    _stateCtrl.dispose();
    _pinCtrl.dispose();
    _breakfastRateCtrl.dispose();
    _lunchRateCtrl.dispose();
    _dinnerRateCtrl.dispose();
    _starterDishCtrl.dispose();
    _starterPlanNameCtrl.dispose();
    _starterPlanDaysCtrl.dispose();
    _starterPlanPriceCtrl.dispose();
    _fssaiCtrl.dispose();
    _ownerIdCtrl.dispose();
    _gstinCtrl.dispose();
    _upiIdCtrl.dispose();
    _accNumCtrl.dispose();
    _ifscCtrl.dispose();
    super.dispose();
  }

  int get _passwordStrength {
    final p = _passwordCtrl.text;
    if (p.length < 8) return 1;
    int score = 1;
    if (RegExp(r'[A-Z]').hasMatch(p) && RegExp(r'[a-z]').hasMatch(p)) score++;
    if (RegExp(r'[0-9!@#\$%\^&\*]').hasMatch(p)) score++;
    return score.clamp(1, 3);
  }

  void _onSearchQueryChanged(String q) {
    _searchDebounce?.cancel();
    if (q.trim().length < 2) {
      setState(() => _predictions = const []);
      return;
    }
    _searchDebounce = Timer(const Duration(milliseconds: 350), () async {
      if (!mounted) return;
      setState(() => _searchingPlaces = true);
      final items = await ProviderApiService.searchLocations(q.trim());
      if (mounted) {
        setState(() {
          _searchingPlaces = false;
          _predictions = items;
        });
      }
    });
  }

  Future<void> _selectPrediction(Map<String, dynamic> item) async {
    setState(() {
      _predictions = const [];
      _searchingPlaces = true;
    });
    final pid = item['place_id']?.toString() ?? '';
    Map<String, dynamic> resolved = Map<String, dynamic>.from(item);
    if (pid.isNotEmpty && !pid.startsWith('prov-area-')) {
      final details = await ProviderApiService.fetchPlaceDetails(pid);
      if (details.isNotEmpty) resolved.addAll(details);
    }
    if (!mounted) return;
    _applyAddressMap(resolved);
    setState(() => _searchingPlaces = false);
  }

  void _applyAddressMap(Map<String, dynamic> addr) {
    final bNo = addr['building_no']?.toString().trim() ?? '';
    final bName = addr['building_name']?.toString().trim() ?? '';
    final street = addr['street']?.toString().trim() ?? '';
    final buildingParts = [bNo, bName, street]
        .where((s) => s.isNotEmpty)
        .toList();
    if (buildingParts.isNotEmpty) {
      _buildingCtrl.text = buildingParts.join(', ');
    } else if ((addr['formatted']?.toString() ?? '').isNotEmpty) {
      _buildingCtrl.text = addr['formatted'].toString();
    }
    final loc = addr['locality']?.toString().trim() ?? '';
    if (loc.isNotEmpty) _localityCtrl.text = loc;
    final city = addr['city']?.toString().trim() ?? '';
    if (city.isNotEmpty) _cityCtrl.text = city;
    final st = addr['state']?.toString().trim() ?? '';
    if (st.isNotEmpty) _stateCtrl.text = st;
    final pin = addr['pincode']?.toString().trim() ?? '';
    if (pin.isNotEmpty) _pinCtrl.text = pin;

    final newLat = (addr['latitude'] as num?)?.toDouble();
    final newLng = (addr['longitude'] as num?)?.toDouble();
    if (newLat != null && newLng != null) {
      setState(() {
        _lat = newLat;
        _lng = newLng;
        _gpsLocked = true;
      });
    } else {
      setState(() {});
    }
  }

  Future<void> _detectGpsBuilding() async {
    setState(() {
      _locatingGps = true;
      _error = null;
    });
    try {
      final enabled = await Geolocator.isLocationServiceEnabled();
      if (!enabled) {
        if (mounted) {
          setState(() => _error = 'Enable GPS location on your device to auto-detect your kitchen building.');
        }
        return;
      }
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) {
        perm = await Geolocator.requestPermission();
      }
      if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
        if (mounted) {
          setState(() => _error = 'Allow location permission so we can pin your building.');
        }
        return;
      }

      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.best,
          timeLimit: Duration(seconds: 12),
        ),
      );
      if (!mounted) return;
      final addr = await ProviderApiService.reverseGeocode(pos.latitude, pos.longitude);
      if (!mounted) return;
      if (addr.isNotEmpty) {
        _applyAddressMap({
          ...addr,
          'latitude': pos.latitude,
          'longitude': pos.longitude,
        });
      } else {
        setState(() {
          _lat = pos.latitude;
          _lng = pos.longitude;
          _gpsLocked = true;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'Unable to auto-detect building right now. Search above instead.');
      }
    } finally {
      if (mounted) setState(() => _locatingGps = false);
    }
  }

  Future<void> _pickKitchenMedia(bool isLogo) async {
    try {
      final file = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        maxWidth: isLogo ? 1024 : 1600,
        imageQuality: 88,
      );
      if (file == null) return;
      final bytes = await file.readAsBytes();
      final cropped = isLogo
          ? await cropLogoBytes1x1(bytes)
          : await cropCoverBytes16x9(bytes);
      if (!mounted) return;
      setState(() {
        if (isLogo) {
          _logoBase64 = cropped.dataUrl;
        } else {
          _coverBase64 = cropped.dataUrl;
        }
      });
    } catch (e) {
      if (mounted) {
        setState(() => _error =
            ProviderApiService.friendlyError(e, action: 'crop image'));
      }
    }
  }

  Future<void> _pickDocumentPhoto(bool isFssai) async {
    try {
      final file = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        maxWidth: 1600,
        imageQuality: 85,
      );
      if (file == null) return;
      final bytes = await file.readAsBytes();
      if (bytes.lengthInBytes > 3.5 * 1024 * 1024) {
        if (mounted) setState(() => _error = 'Document photo must be under 3.5 MB.');
        return;
      }
      final dataUrl = 'data:image/jpeg;base64,${base64Encode(bytes)}';
      if (!mounted) return;
      setState(() {
        _error = null;
        if (isFssai) {
          _fssaiDocBase64 = dataUrl;
          _fssaiDocName = file.name;
        } else {
          _ownerIdBase64 = dataUrl;
          _ownerIdFileName = file.name;
        }
      });
    } catch (_) {
      if (mounted) setState(() => _error = 'Unable to select document.');
    }
  }

  Future<void> _verifyUpi() async {
    final upi = _upiIdCtrl.text.trim();
    if (!upi.contains('@')) return;
    final res = await ProviderApiService.lookupUpi(upi);
    if (mounted && res['success'] == true) {
      setState(() {
        _upiVerifiedBadge = '${res['name']} · ${res['bank']}';
      });
    }
  }

  Future<void> _verifyIfsc() async {
    final code = _ifscCtrl.text.trim().toUpperCase();
    if (code.length < 11) return;
    final res = await ProviderApiService.lookupIfsc(code);
    if (mounted && res['success'] == true) {
      setState(() {
        _ifscVerifiedBadge = '${res['bank']} · ${res['branch']}';
      });
    }
  }

  void _advanceFromStep1() {
    final digits = _phoneCtrl.text.replaceAll(RegExp(r'\D'), '');
    if (_businessCtrl.text.trim().length < 2 ||
        _ownerCtrl.text.trim().length < 2 ||
        digits.length < 10 ||
        !_emailCtrl.text.trim().contains('@') ||
        _passwordCtrl.text.trim().length < 8) {
      setState(() => _error =
          'Enter kitchen name, owner name, 10-digit mobile, email, and 8+ character password.');
      return;
    }
    setState(() {
      _error = null;
      _step = 1;
    });
  }

  void _advanceFromStep2() {
    if (_localityCtrl.text.trim().isEmpty || _cityCtrl.text.trim().isEmpty) {
      setState(() => _error = 'Select or enter your locality and city.');
      return;
    }
    setState(() {
      _error = null;
      _step = 2;
    });
  }

  Future<void> _submitStep3AndCreateKitchen() async {
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      ProviderSession sess;
      final addressText = [_buildingCtrl.text.trim(), _localityCtrl.text.trim()]
          .where((e) => e.isNotEmpty)
          .join(', ');

      if (_createdSession == null) {
        sess = await ProviderApiService.register(
          businessName: _businessCtrl.text.trim(),
          ownerName: _ownerCtrl.text.trim(),
          phone: _phoneCtrl.text.trim(),
          email: _emailCtrl.text.trim(),
          password: _passwordCtrl.text.trim(),
          address: addressText.isNotEmpty ? addressText : _localityCtrl.text.trim(),
          locality: _localityCtrl.text.trim(),
          city: _cityCtrl.text.trim(),
          state: _stateCtrl.text.trim().isNotEmpty
              ? _stateCtrl.text.trim()
              : 'India',
          pincode: _pinCtrl.text.trim(),
          latitude: _gpsLocked ? _lat : null,
          longitude: _gpsLocked ? _lng : null,
          supportsPickup: _supportsPickup,
          supportsDelivery: _supportsDelivery,
        );
        _createdSession = sess;
      } else {
        sess = _createdSession!;
      }

      if (_coverBase64 != null || _logoBase64 != null || _descCtrl.text.trim().isNotEmpty) {
        await ProviderApiService.updateProviderProfile(
          providerId: sess.providerId,
          displayName: _businessCtrl.text.trim(),
          description: _descCtrl.text.trim().isNotEmpty ? _descCtrl.text.trim() : null,
          addressLine1: addressText.isNotEmpty ? addressText : null,
          locality: _localityCtrl.text.trim(),
          city: _cityCtrl.text.trim(),
          supportsPickup: _supportsPickup,
          supportsDelivery: _supportsDelivery,
          coverImageBase64: _coverBase64,
          logoImageBase64: _logoBase64,
        ).catchError((_) => <String, dynamic>{});
      }

      await ProviderApiService.updateTimings(
        providerId: sess.providerId,
        supportsPickup: _supportsPickup,
        supportsDelivery: _supportsDelivery,
        timings: {
          'breakfast': {
            'enabled': _breakfastOn,
            'start': '08:00',
            'end': '10:30',
            'single_meal_price_inr': int.tryParse(_breakfastRateCtrl.text.trim()) ?? 60,
          },
          'lunch': {
            'enabled': _lunchOn,
            'start': '12:30',
            'end': '15:00',
            'single_meal_price_inr': int.tryParse(_lunchRateCtrl.text.trim()) ?? 90,
          },
          'dinner': {
            'enabled': _dinnerOn,
            'start': '19:30',
            'end': '22:30',
            'single_meal_price_inr': int.tryParse(_dinnerRateCtrl.text.trim()) ?? 90,
          },
        },
      ).catchError((_) {});

      final dishName = _starterDishCtrl.text.trim();
      if (dishName.isNotEmpty) {
        await ProviderApiService.addMenuItem(
          providerId: sess.providerId,
          name: dishName,
          slot: 'lunch',
          price: int.tryParse(_lunchRateCtrl.text.trim()) ?? 90,
        ).catchError((_) {});
      }

      final planName = _starterPlanNameCtrl.text.trim();
      final planPrice = int.tryParse(_starterPlanPriceCtrl.text.trim()) ?? 0;
      if (planName.isNotEmpty && planPrice >= 100) {
        await ProviderApiService.savePlan(
          providerId: sess.providerId,
          name: planName,
          description: 'Fresh home-style meals (${_starterPlanDaysCtrl.text.trim()} days)',
          planType: 'fixed_period',
          durationDays: int.tryParse(_starterPlanDaysCtrl.text.trim()) ?? 30,
          priceInr: planPrice,
        ).catchError((_) {});
      }

      if (!mounted) return;
      setState(() => _step = 3);
    } catch (e) {
      if (mounted) {
        setState(() => _error =
            ProviderApiService.friendlyError(e, action: 'save kitchen setup'));
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _submitStep4KycAndFinish({bool skipKyc = false}) async {
    final sess = _createdSession;
    if (sess == null) return;

    if (!skipKyc && !_agreedCompliance) {
      setState(() => _error = 'Please confirm FSSAI & kitchen hygiene norms.');
      return;
    }

    final cleanFssai = _fssaiCtrl.text.replaceAll(RegExp(r'\D'), '');
    if (!skipKyc && cleanFssai.isNotEmpty && cleanFssai.length != 14) {
      setState(() => _error = 'Enter a valid 14-digit FSSAI license number.');
      return;
    }

    setState(() {
      _submitting = true;
      _error = null;
    });

    try {
      if (!skipKyc) {
        final docs = <Map<String, dynamic>>[];
        if (cleanFssai.isNotEmpty) {
          docs.add({
            'document_type': 'fssai',
            'document_reference': cleanFssai,
            'document_label': 'FSSAI Certificate',
            if (_fssaiDocBase64 != null) 'file_base64': _fssaiDocBase64,
          });
        }
        if (_ownerIdCtrl.text.trim().length >= 3) {
          docs.add({
            'document_type': 'owner_id',
            'document_reference': _ownerIdCtrl.text.trim(),
            'document_label': 'Owner Identity KYC',
            if (_ownerIdBase64 != null) 'file_base64': _ownerIdBase64,
          });
        }

        if (cleanFssai.isNotEmpty || docs.isNotEmpty || _gstinCtrl.text.trim().isNotEmpty) {
          await ProviderApiService.submitCompliance(
            providerId: sess.providerId,
            fssaiNumber: cleanFssai.isNotEmpty ? cleanFssai : null,
            gstin: _gstinCtrl.text.trim().isNotEmpty ? _gstinCtrl.text.trim().toUpperCase() : null,
            documents: docs,
          );
        }

        if (_upiIdCtrl.text.trim().isNotEmpty || _accNumCtrl.text.trim().isNotEmpty) {
          await ProviderApiService.savePaymentSettings(
            providerId: sess.providerId,
            upiId: _upiIdCtrl.text.trim(),
            upiName: _ownerCtrl.text.trim().isNotEmpty ? _ownerCtrl.text.trim() : _businessCtrl.text.trim(),
            accountNumber: _accNumCtrl.text.trim(),
            ifscCode: _ifscCtrl.text.trim().toUpperCase(),
            bankName: _ifscVerifiedBadge,
          );
        }
      }

      if (!mounted) return;
      showPartnerNotice(context, 'Kitchen registration submitted for review.');
      widget.onComplete(sess);
    } catch (e) {
      if (mounted) {
        setState(() => _error = ProviderApiService.friendlyError(e, action: 'submit verification'));
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final progress = (_step + 1) / 4.0;
    return Scaffold(
      backgroundColor: context.card,
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.chevron_left_rounded, size: 28),
          onPressed: () {
            if (_step > 0) {
              setState(() {
                _step--;
                _error = null;
              });
            } else {
              Navigator.maybePop(context);
            }
          },
        ),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              _stepTitles[_step],
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
            ),
            Text(
              'Step ${_step + 1} of 4',
              style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: context.muted),
            ),
          ],
        ),
      ),
      body: Column(
        children: [
          LinearProgressIndicator(
            value: progress,
            minHeight: 3.5,
            backgroundColor: context.subtle,
            color: ThaliColors.primary,
          ),
          Expanded(
            child: SingleChildScrollView(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(20, 18, 20, 28),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (_step == 0) _buildStep1Account(),
                  if (_step == 1) _buildStep2Location(),
                  if (_step == 2) _buildStep3MenuAndCover(),
                  if (_step == 3) _buildStep4KycAndPayouts(),
                  if (_error != null) ...[
                    const SizedBox(height: 14),
                    Container(
                      padding: const EdgeInsets.all(11),
                      decoration: BoxDecoration(
                        color: context.redSoft,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: context.redBorder),
                      ),
                      child: Text(
                        _error!,
                        style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w600,
                            color: context.redInk),
                      ),
                    ),
                  ],
                  const SizedBox(height: 20),
                  if (_step == 0)
                    PartnerActionButton(
                      label: 'Next: Pin Kitchen Location',
                      icon: Icons.arrow_forward_rounded,
                      onPressed: _advanceFromStep1,
                    ),
                  if (_step == 1)
                    PartnerActionButton(
                      label: 'Confirm Location & Continue',
                      icon: Icons.arrow_forward_rounded,
                      onPressed: _advanceFromStep2,
                    ),
                  if (_step == 2)
                    PartnerActionButton(
                      label: 'Save Menu & Continue to KYC',
                      loading: _submitting,
                      onPressed: _submitStep3AndCreateKitchen,
                    ),
                  if (_step == 3) ...[
                    PartnerActionButton(
                      label: 'Submit KYC & Open Portal',
                      loading: _submitting,
                      onPressed: () => _submitStep4KycAndFinish(skipKyc: false),
                    ),
                    const SizedBox(height: 8),
                    TextButton(
                      onPressed: _submitting
                          ? null
                          : () => _submitStep4KycAndFinish(skipKyc: true),
                      child: Text(
                        'Upload documents later from Kitchen Profile',
                        style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: context.muted),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStep1Account() {
    final sLevel = _passwordStrength;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _field(_businessCtrl, 'Mess / Kitchen Name',
            hint: 'e.g. Annapurna Homestyle Kitchen', icon: Icons.storefront_outlined),
        const SizedBox(height: 12),
        _field(_ownerCtrl, 'Owner Full Name',
            hint: 'e.g. Rajesh Verma', icon: Icons.person_outline_rounded),
        const SizedBox(height: 12),
        _field(_phoneCtrl, 'Mobile Number (10 digits)',
            hint: '9876543210',
            type: TextInputType.phone,
            icon: Icons.phone_outlined),
        const SizedBox(height: 12),
        _field(_emailCtrl, 'Partner Email',
            hint: 'owner@kitchen.com',
            type: TextInputType.emailAddress,
            icon: Icons.mail_outline_rounded),
        const SizedBox(height: 12),
        TextField(
          controller: _passwordCtrl,
          obscureText: _obscurePass,
          onChanged: (_) => setState(() {}),
          decoration: InputDecoration(
            labelText: 'Create Password',
            hintText: 'Minimum 8 characters',
            prefixIcon: Icon(Icons.lock_outline_rounded, color: context.muted),
            suffixIcon: IconButton(
              icon: Icon(_obscurePass
                  ? Icons.visibility_outlined
                  : Icons.visibility_off_outlined),
              onPressed: () => setState(() => _obscurePass = !_obscurePass),
            ),
          ),
        ),
        if (_passwordCtrl.text.isNotEmpty) ...[
          const SizedBox(height: 6),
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
                  margin: EdgeInsets.only(right: idx < 2 ? 5 : 0),
                  decoration: BoxDecoration(
                    color: active ? col : context.stroke,
                    borderRadius: BorderRadius.circular(99),
                  ),
                ),
              );
            }),
          ),
        ],
        const SizedBox(height: 12),
        _field(_descCtrl, 'Speciality / Cuisine Note (Optional)',
            hint: 'e.g. Pure Veg North Indian thalis & hostel tiffins',
            icon: Icons.restaurant_menu_outlined),
        const SizedBox(height: 14),
        Text('Fulfillment Options',
            style: TextStyle(
                fontSize: 12.5, fontWeight: FontWeight.w700, color: context.ink)),
        const SizedBox(height: 6),
        SwitchListTile(
          dense: true,
          contentPadding: EdgeInsets.zero,
          activeTrackColor: ThaliColors.primary,
          title: const Text('Dine-in & Counter Pickup'),
          value: _supportsPickup,
          onChanged: (v) => setState(() => _supportsPickup = v),
        ),
        SwitchListTile(
          dense: true,
          contentPadding: EdgeInsets.zero,
          activeTrackColor: ThaliColors.primary,
          title: const Text('Tiffin Delivery to Hostels & PGs'),
          value: _supportsDelivery,
          onChanged: (v) => setState(() => _supportsDelivery = v),
        ),
      ],
    );
  }

  Widget _buildStep2Location() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextField(
          controller: _placeSearchCtrl,
          onChanged: _onSearchQueryChanged,
          decoration: InputDecoration(
            hintText: 'Search building, street, or hostel...',
            prefixIcon: Icon(Icons.search_rounded, color: context.muted),
            suffixIcon: _locatingGps
                ? const Padding(
                    padding: EdgeInsets.all(12),
                    child: SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2)),
                  )
                : IconButton(
                    icon: const Icon(Icons.my_location_rounded,
                        color: ThaliColors.primary),
                    tooltip: 'Auto-Detect Exact Building',
                    onPressed: _detectGpsBuilding,
                  ),
          ),
        ),
        const SizedBox(height: 8),
        OutlinedButton.icon(
          onPressed: _locatingGps ? null : _detectGpsBuilding,
          icon: const Icon(Icons.gps_fixed_rounded, size: 17),
          label: Text(_locatingGps
              ? 'Detecting Building & Street...'
              : 'Auto-Detect Exact Building via GPS'),
          style: OutlinedButton.styleFrom(
            foregroundColor: ThaliColors.primary,
            side: BorderSide(color: ThaliColors.primary.withValues(alpha: 0.4)),
            shape:
                RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          ),
        ),
        if (_searchingPlaces)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 8),
            child: LinearProgressIndicator(minHeight: 2),
          ),
        if (_predictions.isNotEmpty) ...[
          const SizedBox(height: 6),
          Container(
            constraints: const BoxConstraints(maxHeight: 190),
            decoration: BoxDecoration(
              color: context.subtle,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: context.stroke),
            ),
            child: ListView.separated(
              shrinkWrap: true,
              itemCount: _predictions.length,
              separatorBuilder: (_, __) => Divider(height: 1, color: context.stroke),
              itemBuilder: (_, i) {
                final item = _predictions[i];
                return ListTile(
                  dense: true,
                  leading: const Icon(Icons.location_on_outlined,
                      size: 18, color: ThaliColors.primary),
                  title: Text(
                    item['main_text']?.toString() ??
                        item['description']?.toString() ??
                        '',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                  ),
                  subtitle: Text(
                    item['secondary_text']?.toString() ?? '',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 11.5, color: context.muted),
                  ),
                  onTap: () => _selectPrediction(item),
                );
              },
            ),
          ),
        ],
        const SizedBox(height: 12),
        Container(
          height: 210,
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: context.stroke),
          ),
          child: Stack(
            children: [
              PartnerGoogleMapView(
                initialLat: _lat,
                initialLng: _lng,
                zoom: 16.5,
                myLocationEnabled: _gpsLocked,
                markers: {
                  Marker(
                    markerId: const MarkerId('kitchen_pin'),
                    position: LatLng(_lat, _lng),
                  ),
                },
                onCameraIdleLatLng: (nLat, nLng) {
                  _mapIdleDebounce?.cancel();
                  _mapIdleDebounce =
                      Timer(const Duration(milliseconds: 550), () async {
                    if (!mounted) return;
                    if ((nLat - _lat).abs() < 0.00035 &&
                        (nLng - _lng).abs() < 0.00035) {
                      return;
                    }
                    final rev =
                        await ProviderApiService.reverseGeocode(nLat, nLng);
                    if (!mounted) return;
                    if (rev.isNotEmpty) {
                      _applyAddressMap(
                          {...rev, 'latitude': nLat, 'longitude': nLng});
                    } else {
                      setState(() {
                        _lat = nLat;
                        _lng = nLng;
                        _gpsLocked = true;
                      });
                    }
                  });
                },
              ),
              Positioned(
                top: 10,
                left: 10,
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(
                    color: Colors.black.withValues(alpha: 0.72),
                    borderRadius: BorderRadius.circular(99),
                  ),
                  child: Text(
                    _gpsLocked
                        ? 'Pin Locked · Drag map to fine-tune'
                        : 'Drag map pin to your exact building',
                    style: const TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w700,
                        color: Colors.white),
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        _field(_buildingCtrl, 'Building / Shop No. / Landmark',
            hint: 'e.g. Shop 14, Ground Floor, Shastri Nagar',
            icon: Icons.apartment_rounded),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(child: _field(_localityCtrl, 'Locality / Area', hint: 'Sector 62')),
            const SizedBox(width: 10),
            Expanded(child: _field(_cityCtrl, 'City', hint: 'Noida')),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(child: _field(_stateCtrl, 'State', hint: 'Uttar Pradesh')),
            const SizedBox(width: 10),
            Expanded(
              child: _field(_pinCtrl, 'PIN Code',
                  hint: '201309', type: TextInputType.number),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildStep3MenuAndCover() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text('16:9 Kitchen Cover & Logo',
            style: TextStyle(
                fontSize: 13, fontWeight: FontWeight.w800, color: context.ink)),
        const SizedBox(height: 8),
        GestureDetector(
          onTap: () => _pickKitchenMedia(false),
          child: Container(
            height: 150,
            decoration: BoxDecoration(
              color: context.subtle,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: context.stroke),
            ),
            clipBehavior: Clip.antiAlias,
            child: _coverBase64 != null
                ? Image.memory(
                    base64Decode(_coverBase64!.split(',').last),
                    fit: BoxFit.cover,
                    width: double.infinity,
                  )
                : Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(Icons.add_a_photo_outlined,
                          size: 28, color: ThaliColors.primary),
                      const SizedBox(height: 6),
                      Text('Tap to upload 16:9 Kitchen Cover Photo',
                          style: TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w700,
                              color: context.ink)),
                    ],
                  ),
          ),
        ),
        const SizedBox(height: 10),
        OutlinedButton.icon(
          onPressed: () => _pickKitchenMedia(true),
          icon: Icon(
            _logoBase64 != null ? Icons.check_circle_rounded : Icons.store_outlined,
            size: 17,
            color: _logoBase64 != null ? ThaliColors.green : ThaliColors.primary,
          ),
          label: Text(_logoBase64 != null
              ? 'Kitchen Logo Selected (1:1)'
              : 'Upload Square Kitchen Logo (Optional)'),
        ),
        const SizedBox(height: 16),
        Text('Meal Slots & Single-Plate Rates (₹)',
            style: TextStyle(
                fontSize: 13, fontWeight: FontWeight.w800, color: context.ink)),
        const SizedBox(height: 8),
        _slotRow('Breakfast (08:00–10:30)', _breakfastOn,
            (v) => setState(() => _breakfastOn = v), _breakfastRateCtrl),
        const SizedBox(height: 8),
        _slotRow('Lunch (12:30–15:00)', _lunchOn,
            (v) => setState(() => _lunchOn = v), _lunchRateCtrl),
        const SizedBox(height: 8),
        _slotRow('Dinner (19:30–22:30)', _dinnerOn,
            (v) => setState(() => _dinnerOn = v), _dinnerRateCtrl),
        const SizedBox(height: 16),
        _field(_starterDishCtrl, 'Starter Daily Menu Item',
            icon: Icons.rice_bowl_outlined),
        const SizedBox(height: 12),
        Text('First Monthly Subscription Plan',
            style: TextStyle(
                fontSize: 13, fontWeight: FontWeight.w800, color: context.ink)),
        const SizedBox(height: 8),
        _field(_starterPlanNameCtrl, 'Plan Title'),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(
              child: _field(_starterPlanDaysCtrl, 'Duration (Days)',
                  type: TextInputType.number),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _field(_starterPlanPriceCtrl, 'Monthly Price (₹)',
                  type: TextInputType.number),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildStep4KycAndPayouts() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _field(_fssaiCtrl, '14-Digit FSSAI License Number',
            hint: '20425341000280',
            type: TextInputType.number,
            icon: Icons.verified_user_outlined),
        const SizedBox(height: 8),
        OutlinedButton.icon(
          onPressed: () => _pickDocumentPhoto(true),
          icon: Icon(
            _fssaiDocBase64 != null
                ? Icons.check_circle_rounded
                : Icons.upload_file_outlined,
            color:
                _fssaiDocBase64 != null ? ThaliColors.green : ThaliColors.primary,
          ),
          label: Text(_fssaiDocName.isNotEmpty
              ? 'FSSAI Selected: $_fssaiDocName'
              : 'Attach FSSAI Certificate Photo'),
        ),
        const SizedBox(height: 12),
        _field(_ownerIdCtrl, 'Owner KYC ID (PAN / Aadhaar Last 4)',
            hint: 'ABCDE1234F', icon: Icons.badge_outlined),
        const SizedBox(height: 8),
        OutlinedButton.icon(
          onPressed: () => _pickDocumentPhoto(false),
          icon: Icon(
            _ownerIdBase64 != null
                ? Icons.check_circle_rounded
                : Icons.upload_file_outlined,
            color: _ownerIdBase64 != null
                ? ThaliColors.green
                : ThaliColors.primary,
          ),
          label: Text(_ownerIdFileName.isNotEmpty
              ? 'ID Selected: $_ownerIdFileName'
              : 'Attach Owner ID Photo'),
        ),
        const SizedBox(height: 12),
        _field(_gstinCtrl, 'GSTIN (Optional · 15 chars)',
            hint: 'Optional if exempt'),
        const SizedBox(height: 16),
        Text('Payout Settlement Account',
            style: TextStyle(
                fontSize: 13, fontWeight: FontWeight.w800, color: context.ink)),
        const SizedBox(height: 8),
        TextField(
          controller: _upiIdCtrl,
          decoration: InputDecoration(
            labelText: 'Kitchen UPI ID',
            hintText: 'kitchen@okaxis',
            suffixIcon: TextButton(
              onPressed: _verifyUpi,
              child: const Text('Verify',
                  style: TextStyle(fontWeight: FontWeight.w800)),
            ),
          ),
        ),
        if (_upiVerifiedBadge.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 4),
            child: Text(_upiVerifiedBadge,
                style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: context.greenInk)),
          ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: _field(_accNumCtrl, 'Bank A/C (Optional)',
                  type: TextInputType.number),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: TextField(
                controller: _ifscCtrl,
                textCapitalization: TextCapitalization.characters,
                decoration: InputDecoration(
                  labelText: 'IFSC Code',
                  hintText: 'SBIN0001234',
                  suffixIcon: TextButton(
                    onPressed: _verifyIfsc,
                    child: const Text('Check',
                        style: TextStyle(
                            fontSize: 11.5, fontWeight: FontWeight.w800)),
                  ),
                ),
              ),
            ),
          ],
        ),
        if (_ifscVerifiedBadge.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 4),
            child: Text(_ifscVerifiedBadge,
                style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: context.greenInk)),
          ),
        const SizedBox(height: 12),
        CheckboxListTile(
          value: _agreedCompliance,
          activeColor: ThaliColors.primary,
          contentPadding: EdgeInsets.zero,
          controlAffinity: ListTileControlAffinity.leading,
          title: Text(
            'I confirm submitted kitchen & food safety documents are accurate.',
            style: TextStyle(fontSize: 12, color: context.body),
          ),
          onChanged: (v) => setState(() => _agreedCompliance = v ?? false),
        ),
      ],
    );
  }

  Widget _slotRow(String title, bool enabled, ValueChanged<bool> onToggle,
      TextEditingController rateCtrl) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: context.subtle,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: context.stroke),
      ),
      child: Row(
        children: [
          Checkbox(
            value: enabled,
            activeColor: ThaliColors.primary,
            onChanged: (v) => onToggle(v ?? false),
          ),
          Expanded(
            child: Text(title,
                style:
                    const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700)),
          ),
          SizedBox(
            width: 78,
            child: TextField(
              controller: rateCtrl,
              enabled: enabled,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(
                prefixText: '₹',
                isDense: true,
                contentPadding:
                    EdgeInsets.symmetric(horizontal: 8, vertical: 8),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _field(
    TextEditingController ctrl,
    String label, {
    String? hint,
    TextInputType type = TextInputType.text,
    IconData? icon,
  }) {
    return TextField(
      controller: ctrl,
      keyboardType: type,
      decoration: InputDecoration(
        labelText: label,
        hintText: hint,
        prefixIcon: icon != null ? Icon(icon, size: 20, color: context.muted) : null,
      ),
    );
  }
}
