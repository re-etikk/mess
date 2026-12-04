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
  State<ProviderAdOnboardingScreen> createState() =>
      _ProviderAdOnboardingScreenState();
}

class _ProviderAdOnboardingScreenState
    extends State<ProviderAdOnboardingScreen> {
  final PageController _pageController = PageController();
  int _index = 0;

  static const _slides = [
    (
      title: 'Launch Your Kitchen\nin Ten Minutes',
      subtitle: 'Sell single-day plates alongside monthly tiffin passes.',
      image: 'assets/images/auth_partner_3d.jpg',
      svg: 'assets/images/ui/illus_onboard_1.svg',
      chips: ['0% Launch Fee', 'Instant Counter UPI'],
    ),
    (
      title: 'Live Kitchen Prep &\nDispatch Control',
      subtitle: 'See meal counts early, approve cash requests, and assign riders.',
      image: 'assets/images/onboard_schedule_3d.jpg',
      svg: 'assets/images/ui/illus_onboard_2.svg',
      chips: ['AI Demand Forecast', 'Delivery Tracking'],
    ),
    (
      title: 'Two-Second Counter\nQR Verification',
      subtitle: 'Cryptographic QR and 6-digit PIN keep check-ins effortless.',
      image: 'assets/images/onboard_qr_checkin_3d.jpg',
      svg: 'assets/images/ui/illus_onboard_3.svg',
      chips: ['Zero Paper Tokens', 'GST Tax Invoices'],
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
    final topPad = MediaQuery.of(context).padding.top;
    final isLast = _index == _slides.length - 1;

    return Scaffold(
      backgroundColor: context.card,
      body: Column(
        children: [
          Expanded(
            flex: 9,
            child: Stack(
              fit: StackFit.expand,
              children: [
                PageView.builder(
                  controller: _pageController,
                  itemCount: _slides.length,
                  onPageChanged: (i) => setState(() => _index = i),
                  itemBuilder: (_, i) {
                    final s = _slides[i];
                    return Image.asset(
                      s.image,
                      fit: BoxFit.cover,
                      cacheWidth: 1080,
                      errorBuilder: (_, __, ___) => Container(
                        color: const Color(0xFF151821),
                        alignment: Alignment.center,
                        child: SvgPicture.asset(s.svg),
                      ),
                    );
                  },
                ),
                IgnorePointer(
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        stops: const [0.0, 0.25, 0.68, 1.0],
                        colors: [
                          Colors.black.withValues(alpha: 0.55),
                          Colors.transparent,
                          Colors.black.withValues(alpha: 0.35),
                          context.card,
                        ],
                      ),
                    ),
                  ),
                ),
                Positioned(
                  left: 18,
                  right: 18,
                  top: topPad + 12,
                  child: Column(
                    children: [
                      Row(
                        children: List.generate(
                          _slides.length,
                          (i) => Expanded(
                            child: AnimatedContainer(
                              duration: const Duration(milliseconds: 220),
                              height: 3.5,
                              margin: EdgeInsets.only(right: i < _slides.length - 1 ? 6 : 0),
                              decoration: BoxDecoration(
                                color: i <= _index
                                    ? Colors.white
                                    : Colors.white.withValues(alpha: 0.35),
                                borderRadius: BorderRadius.circular(99),
                              ),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 14),
                      Row(
                        children: [
                          const ThaliLogoMark(
                            size: 32,
                            withWordmark: true,
                            subtitle: 'Partner',
                            whiteContainer: true,
                            textColor: Colors.white,
                          ),
                          const Spacer(),
                          GestureDetector(
                            onTap: () => _markSeenAndGo(widget.onSignIn),
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
                              decoration: BoxDecoration(
                                color: Colors.black.withValues(alpha: 0.45),
                                borderRadius: BorderRadius.circular(99),
                                border: Border.all(color: Colors.white.withValues(alpha: 0.25)),
                              ),
                              child: const Text(
                                'Skip',
                                style: TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w700,
                                  color: Colors.white,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            flex: 8,
            child: SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(22, 2, 22, 16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(
                      child: SingleChildScrollView(
                        physics: const BouncingScrollPhysics(),
                        child: AnimatedSwitcher(
                          duration: const Duration(milliseconds: 220),
                          child: Column(
                            key: ValueKey(_index),
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Wrap(
                                spacing: 8,
                                runSpacing: 6,
                                children: [
                                  for (final c in _slides[_index].chips)
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                      decoration: BoxDecoration(
                                        color: context.primarySoft,
                                        borderRadius: BorderRadius.circular(99),
                                      ),
                                      child: Text(
                                        c,
                                        style: const TextStyle(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w800,
                                          color: ThaliColors.primary,
                                        ),
                                      ),
                                    ),
                                ],
                              ),
                              const SizedBox(height: 10),
                              Text(
                                _slides[_index].title,
                                style: TextStyle(
                                  fontSize: 24,
                                  fontWeight: FontWeight.w800,
                                  color: context.ink,
                                  height: 1.12,
                                  letterSpacing: -0.6,
                                ),
                              ),
                              const SizedBox(height: 6),
                              Text(
                                _slides[_index].subtitle,
                                style: TextStyle(
                                  fontSize: 13.5,
                                  color: context.muted,
                                  height: 1.38,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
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
                    const SizedBox(height: 12),
                    PartnerActionButton(
                      label: isLast ? 'Sign In as Kitchen Partner' : 'Next',
                      onPressed: () {
                        if (!isLast) {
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
            ),
          ),
        ],
      ),
    );
  }
}
