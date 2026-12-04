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
      title: 'Homemade Meals\nRight Around You',
      subtitle: 'Order a single plate today or browse verified kitchen menus.',
      chips: ['Single Plates Today', 'Verified Kitchens'],
    ),
    (
      image: 'assets/images/onboard_schedule_3d.jpg',
      svg: 'assets/images/ui/illus_onboard_2.svg',
      title: 'Save More With\nFlexible Passes',
      subtitle: 'Pause meals anytime, apply offers, and unlock lower plate rates.',
      chips: ['Up to 25% Savings', 'Anytime Meal Skips'],
    ),
    (
      image: 'assets/images/onboard_qr_checkin_3d.jpg',
      svg: 'assets/images/ui/illus_onboard_3.svg',
      title: 'Scan Counter QR\nin Two Seconds',
      subtitle: 'Fast counter check-ins, live delivery tracking & GST invoices.',
      chips: ['Counter QR & PIN', 'Live Tiffin Delivery'],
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
    final topPad = MediaQuery.of(context).padding.top;

    return Scaffold(
      backgroundColor: context.card,
      body: Column(
        children: [
          Expanded(
            flex: 11,
            child: Stack(
              fit: StackFit.expand,
              children: [
                PageView.builder(
                  controller: _controller,
                  itemCount: _slides.length,
                  onPageChanged: (v) => setState(() => _index = v),
                  itemBuilder: (context, i) {
                    final s = _slides[i];
                    return Image.asset(
                      s.image,
                      fit: BoxFit.cover,
                      cacheWidth: 1080,
                      errorBuilder: (_, __, ___) => Container(
                        color: const Color(0xFF151821),
                        alignment: Alignment.center,
                        child: SvgPicture.asset(
                          s.svg,
                          placeholderBuilder: (_) => const Icon(
                            Icons.restaurant_rounded,
                            size: 84,
                            color: ThaliColors.primary,
                          ),
                        ),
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
                        stops: const [0.0, 0.25, 0.7, 1.0],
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
                            whiteContainer: true,
                            textColor: Colors.white,
                          ),
                          const Spacer(),
                          if (!isLast)
                            GestureDetector(
                              onTap: _finish,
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
            flex: 7,
            child: SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(22, 4, 22, 18),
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
                                  fontSize: 26,
                                  fontWeight: FontWeight.w800,
                                  color: context.ink,
                                  height: 1.12,
                                  letterSpacing: -0.7,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Text(
                                _slides[_index].subtitle,
                                style: TextStyle(
                                  fontSize: 14,
                                  color: context.muted,
                                  height: 1.4,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Row(
                          children: List.generate(
                            _slides.length,
                            (i) => AnimatedContainer(
                              duration: const Duration(milliseconds: 200),
                              margin: const EdgeInsets.only(right: 6),
                              width: _index == i ? 24 : 8,
                              height: 8,
                              decoration: BoxDecoration(
                                color: _index == i ? ThaliColors.primary : context.stroke,
                                borderRadius: BorderRadius.circular(99),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 16),
                        Expanded(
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
