import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../core/theme/thali_semantic_colors.dart';
import '../../core/theme/thali_theme.dart';
import '../../core/widgets/mess_widgets.dart';
import '../../mess_app.dart';

class AdOnboardingScreen extends StatefulWidget {
  const AdOnboardingScreen({super.key});

  @override
  State<AdOnboardingScreen> createState() => _AdOnboardingScreenState();
}

class _AdOnboardingScreenState extends State<AdOnboardingScreen> {
  final PageController _controller = PageController();
  int _index = 0;

  static const _slides = [
    (
      image: 'assets/images/onboard_discover_3d.jpg',
      svg: 'assets/images/ui/illus_onboard_1.svg',
      badge: 'VERIFIED NEIGHBORHOOD KITCHENS',
      title: 'Homemade Tiffins & Daily Thalis Nearby',
      body: 'Discover hygienic PG, hostel, and family-run messes near your campus or office with real menu previews and diner ratings.',
      highlights: [
        'Compare Breakfast, Lunch, Snacks & Dinner prices cleanly',
        'Order a single plate anytime — monthly plans optional',
      ],
    ),
    (
      image: 'assets/images/onboard_schedule_3d.jpg',
      svg: 'assets/images/ui/illus_onboard_2.svg',
      badge: 'FLEXIBLE PLANS + OFFER ALERTS',
      title: 'Single Plate Today or Monthly Savings',
      body: 'Start with today\'s single Lunch or unlock Early Monthly & Credit passes. Pause meals, apply promo coupons, and get timely slot reminders.',
      highlights: [
        'Up to 25% savings on Early & Premium Flex meal passes',
        'Zero-hassle meal skips & instant PDF tax invoices',
      ],
    ),
    (
      image: 'assets/images/onboard_qr_checkin_3d.jpg',
      svg: 'assets/images/ui/illus_onboard_3.svg',
      badge: 'INSTANT COUNTER QR & PIN',
      title: 'Tap, Scan & Eat in 2 Seconds',
      body: 'Scan your kitchen\'s counter QR code or enter today\'s 6-digit counter PIN for instant verified check-ins without paper tokens.',
      highlights: [
        'Live kitchen delivery or express counter dine-in',
        '24x7 Gemini meal assistant & real support ticket tracking',
      ],
    ),
  ];

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _finish() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool('thali_has_seen_onboarding', true);
    } catch (_) {}
    if (!mounted) return;
    Navigator.of(context).pushReplacement(messRoute(const MessRootGate()));
  }

  @override
  Widget build(BuildContext context) {
    final isLast = _index == _slides.length - 1;

    return Scaffold(
      backgroundColor: context.card,
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 10, 14, 4),
              child: Row(
                children: [
                  const ThaliLogoMark(size: 32, withWordmark: true),
                  const Spacer(),
                  if (!isLast)
                    TextButton(
                      onPressed: _finish,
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
                controller: _controller,
                itemCount: _slides.length,
                onPageChanged: (v) => setState(() => _index = v),
                itemBuilder: (context, i) {
                  final s = _slides[i];
                  return SingleChildScrollView(
                    physics: const BouncingScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(20, 6, 20, 12),
                    child: Column(
                      children: [
                        Container(
                          width: double.infinity,
                          height: 270,
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(28),
                            boxShadow: const [
                              BoxShadow(color: Color(0x22000000), blurRadius: 18, offset: Offset(0, 10)),
                            ],
                          ),
                          child: ClipRRect(
                            borderRadius: BorderRadius.circular(28),
                            child: Stack(
                              fit: StackFit.expand,
                              children: [
                                Image.asset(
                                  s.image,
                                  fit: BoxFit.cover,
                                  cacheWidth: 900,
                                  errorBuilder: (_, __, ___) => Container(
                                    color: context.heroSubtle,
                                    alignment: Alignment.center,
                                    child: SvgPicture.asset(s.svg, width: 210, height: 170),
                                  ),
                                ),
                                DecoratedBox(
                                  decoration: BoxDecoration(
                                    gradient: LinearGradient(
                                      begin: Alignment.topCenter,
                                      end: Alignment.bottomCenter,
                                      colors: [
                                        Colors.transparent,
                                        Colors.black.withValues(alpha: 0.62),
                                      ],
                                    ),
                                  ),
                                ),
                                Positioned(
                                  left: 14,
                                  bottom: 14,
                                  right: 14,
                                  child: Align(
                                    alignment: Alignment.centerLeft,
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                                      decoration: BoxDecoration(
                                        color: ThaliColors.primary,
                                        borderRadius: BorderRadius.circular(99),
                                      ),
                                      child: Text(
                                        s.badge,
                                        style: const TextStyle(
                                          fontSize: 10,
                                          fontWeight: FontWeight.w800,
                                          color: Colors.white,
                                          letterSpacing: 0.7,
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(height: 22),
                        Text(
                          s.title,
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 22,
                            fontWeight: FontWeight.w800,
                            color: context.ink,
                            letterSpacing: -0.4,
                            height: 1.18,
                          ),
                        ),
                        const SizedBox(height: 10),
                        Text(
                          s.body,
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 13.5,
                            height: 1.48,
                            color: context.body,
                            fontWeight: FontWeight.w500,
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
                              for (int b = 0; b < s.highlights.length; b++) ...[
                                Row(
                                  children: [
                                    const Icon(Icons.check_circle_rounded, size: 17, color: ThaliColors.green),
                                    const SizedBox(width: 9),
                                    Expanded(
                                      child: Text(
                                        s.highlights[b],
                                        style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: context.ink),
                                      ),
                                    ),
                                  ],
                                ),
                                if (b < s.highlights.length - 1) const SizedBox(height: 8),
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
            const SizedBox(height: 6),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: List.generate(
                _slides.length,
                (i) => AnimatedContainer(
                  duration: const Duration(milliseconds: 220),
                  margin: const EdgeInsets.symmetric(horizontal: 4),
                  width: _index == i ? 24 : 8,
                  height: 8,
                  decoration: BoxDecoration(
                    color: _index == i ? ThaliColors.primary : context.stroke,
                    borderRadius: BorderRadius.circular(99),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 16),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
              child: MessActionButton(
                label: isLast ? 'Get Started' : 'Continue',
                onPressed: () {
                  if (isLast) {
                    _finish();
                  } else {
                    _controller.nextPage(
                      duration: const Duration(milliseconds: 280),
                      curve: Curves.easeOutCubic,
                    );
                  }
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}
