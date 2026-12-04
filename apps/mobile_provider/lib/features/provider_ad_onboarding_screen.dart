import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../core/theme/thali_partner_theme.dart';
import '../core/widgets/partner_widgets.dart';

class ProviderAdOnboardingScreen extends StatefulWidget {
  const ProviderAdOnboardingScreen({
    super.key,
    required this.onSignIn,
    required this.onRegister,
  });

  final VoidCallback onSignIn;
  final VoidCallback onRegister;

  @override
  State<ProviderAdOnboardingScreen> createState() => _ProviderAdOnboardingScreenState();
}

class _ProviderAdOnboardingScreenState extends State<ProviderAdOnboardingScreen> {
  final PageController _pageController = PageController();
  int _index = 0;

  static const _slides = [
    (
      '0% LAUNCH FEE · MONTH 1',
      'Grow Your Kitchen Revenue Faster',
      'Launch online in 10 minutes with single-plate orders, monthly meal passes, AI dish forecasting, and zero hidden setup cost.',
      'assets/images/auth_partner_3d.jpg',
      'assets/images/ui/illus_onboard_1.svg',
      Icons.storefront_rounded,
      ['Sell single-day plates alongside recurring passes', 'Instant dynamic offer banners & subscriber chats'],
    ),
    (
      'LIVE KITCHEN DEMAND',
      'Prep Counts & One-Tap Cash Approvals',
      'Track Breakfast, Lunch, Snacks, and Dinner demand before cooking starts. Approve counter cash requests or assign delivery riders cleanly.',
      'assets/images/onboard_schedule_3d.jpg',
      'assets/images/ui/illus_onboard_2.svg',
      Icons.kitchen_outlined,
      ['Live cooking status updates visible on diner devices', 'Automated GST/invoice PDFs & Cashfree payouts'],
    ),
    (
      'DAILY COUNTER QR & PIN',
      'Instant Attendance · Zero Paper Tokens',
      'Display your rotating cryptographic QR standee and 6-digit daily PIN at the counter for 2-second verified diner check-ins.',
      'assets/images/onboard_qr_checkin_3d.jpg',
      'assets/images/ui/illus_onboard_3.svg',
      Icons.qr_code_2_rounded,
      ['Prevents expired passes & duplicate slot redemptions', 'Full subscriber ledger & daily settlement analytics'],
    ),
  ];

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  Future<void> _markSeenAndGo(VoidCallback action) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool('thali_partner_has_seen_ad_onboarding', true);
    } catch (_) {}
    action();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: context.card,
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 14, 14, 6),
              child: Row(
                children: [
                  const ThaliLogoMark(size: 34, withWordmark: true, subtitle: 'Partner'),
                  const Spacer(),
                  TextButton(
                    onPressed: () => _markSeenAndGo(widget.onSignIn),
                    child: Text(
                      'Skip',
                      style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: context.muted),
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: PageView.builder(
                controller: _pageController,
                itemCount: _slides.length,
                onPageChanged: (i) => setState(() => _index = i),
                itemBuilder: (_, i) {
                  final s = _slides[i];
                  return SingleChildScrollView(
                    physics: const BouncingScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
                    child: Column(
                      children: [
                        Container(
                          width: double.infinity,
                          height: 245,
                          clipBehavior: Clip.antiAlias,
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(26),
                            boxShadow: const [
                              BoxShadow(color: Color(0x22000000), blurRadius: 16, offset: Offset(0, 8)),
                            ],
                          ),
                          child: Stack(
                            fit: StackFit.expand,
                            children: [
                              Image.asset(
                                s.$4,
                                fit: BoxFit.cover,
                                cacheWidth: 900,
                                errorBuilder: (_, __, ___) => Container(
                                  color: context.primarySoft,
                                  alignment: Alignment.center,
                                  child: SvgPicture.asset(
                                    s.$5,
                                    placeholderBuilder: (_) => Icon(s.$6, size: 84, color: ThaliColors.primary),
                                  ),
                                ),
                              ),
                              DecoratedBox(
                                decoration: BoxDecoration(
                                  gradient: LinearGradient(
                                    begin: Alignment.topCenter,
                                    end: Alignment.bottomCenter,
                                    colors: [Colors.transparent, Colors.black.withValues(alpha: 0.62)],
                                  ),
                                ),
                              ),
                              Positioned(
                                left: 14,
                                bottom: 14,
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                                  decoration: BoxDecoration(
                                    color: ThaliColors.primary,
                                    borderRadius: BorderRadius.circular(99),
                                  ),
                                  child: Text(
                                    s.$1,
                                    style: const TextStyle(
                                      fontSize: 10,
                                      fontWeight: FontWeight.w800,
                                      color: Colors.white,
                                      letterSpacing: 0.7,
                                    ),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 20),
                        Text(
                          s.$2,
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 21,
                            fontWeight: FontWeight.w800,
                            color: context.ink,
                            letterSpacing: -0.4,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          s.$3,
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 13.5,
                            color: context.body,
                            height: 1.48,
                          ),
                        ),
                        const SizedBox(height: 14),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: context.subtle,
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(color: context.stroke),
                          ),
                          child: Column(
                            children: [
                              for (int j = 0; j < s.$7.length; j++) ...[
                                Row(
                                  children: [
                                    const Icon(Icons.check_circle_rounded, size: 17, color: ThaliColors.green),
                                    const SizedBox(width: 9),
                                    Expanded(
                                      child: Text(
                                        s.$7[j],
                                        style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: context.ink),
                                      ),
                                    ),
                                  ],
                                ),
                                if (j < s.$7.length - 1) const SizedBox(height: 8),
                              ],
                            ],
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
            ),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: List.generate(_slides.length, (i) {
                final active = _index == i;
                return AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  margin: const EdgeInsets.symmetric(horizontal: 4),
                  width: active ? 22 : 8,
                  height: 8,
                  decoration: BoxDecoration(
                    color: active ? ThaliColors.primary : context.stroke,
                    borderRadius: BorderRadius.circular(99),
                  ),
                );
              }),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  PartnerActionButton(
                    label: _index < _slides.length - 1 ? 'Next' : 'Sign In as Kitchen Partner',
                    onPressed: () {
                      if (_index < _slides.length - 1) {
                        _pageController.nextPage(
                          duration: const Duration(milliseconds: 260),
                          curve: Curves.easeOutCubic,
                        );
                      } else {
                        _markSeenAndGo(widget.onSignIn);
                      }
                    },
                  ),
                  const SizedBox(height: 10),
                  PartnerActionButton(
                    label: 'Register New Kitchen',
                    secondary: true,
                    onPressed: () => _markSeenAndGo(widget.onRegister),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
