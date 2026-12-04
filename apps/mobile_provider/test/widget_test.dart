import 'dart:io';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:smart_tiffin_provider/core/localization/partner_strings.dart';
import 'package:smart_tiffin_provider/core/theme/thali_partner_theme.dart';
import 'package:smart_tiffin_provider/core/utils/cover_image_cropper.dart';
import 'package:smart_tiffin_provider/core/widgets/partner_widgets.dart';
import 'package:smart_tiffin_provider/features/daily_qr_tab.dart';
import 'package:smart_tiffin_provider/features/notifications_screen.dart';
import 'package:smart_tiffin_provider/features/partner_ai_assistant_sheet.dart';
import 'package:smart_tiffin_provider/features/partner_auth_screens.dart';
import 'package:smart_tiffin_provider/features/partner_overview_tab.dart';
import 'package:smart_tiffin_provider/features/provider_ad_onboarding_screen.dart';
import 'package:smart_tiffin_provider/models/models.dart';
import 'package:smart_tiffin_provider/main.dart';
import 'package:smart_tiffin_provider/services/partner_notification_service.dart';
import 'package:smart_tiffin_provider/services/provider_api_service.dart';

void main() {
  testWidgets('Thali Partner App boots cleanly from Splash into PartnerLoginScreen', (tester) async {
    await tester.pumpWidget(const MessProviderApp(hasSeenAd: true));
    expect(find.text('Thali Partner'), findsOneWidget);

    await tester.pump(const Duration(milliseconds: 1000));
    await tester.pumpAndSettle();

    expect(find.byType(ProviderLoginScreen), findsOneWidget);
    expect(find.text('Kitchen Partner Portal'), findsOneWidget);
    expect(find.text('Register Kitchen'), findsOneWidget);
  });

  testWidgets('Partner MealStatusBadge renders all live queue states', (tester) async {
    const states = [
      ('scheduled', 'Scheduled'),
      ('preparing', 'Preparing'),
      ('out_for_delivery', 'Out for delivery'),
      ('ready_at_counter', 'Ready at counter'),
      ('delivered', 'Delivered'),
      ('skipped', 'Skipped'),
    ];
    await tester.pumpWidget(
      MaterialApp(
        theme: ThaliPartnerTheme.light,
        home: Scaffold(
          body: Column(
            children: states.map((s) => MealStatusBadge(status: s.$1)).toList(),
          ),
        ),
      ),
    );
    for (final s in states) {
      expect(find.text(s.$2), findsOneWidget);
    }
  });

  testWidgets('DailyQrTab renders Breakfast, Lunch, Snacks & Dinner selector chips', (tester) async {
    const sess = ProviderSession(
      userId: 'user-qr-test',
      providerId: 'prov-qr-test',
      businessName: 'Test Mess',
      email: 'partner@test.local',
      token: 'tok-qr',
    );
    await tester.pumpWidget(
      MaterialApp(
        theme: ThaliPartnerTheme.light,
        home: const DailyQrTab(session: sess),
      ),
    );
    await tester.pump(const Duration(milliseconds: 200));
    expect(find.text('Breakfast'), findsOneWidget);
    expect(find.text('Lunch'), findsOneWidget);
    expect(find.text('Snacks'), findsOneWidget);
    expect(find.text('Dinner'), findsOneWidget);
  });

  testWidgets('Partner Dark Mode renders Login & DailyQrTab without exceptions and crops 16:9 cover', (tester) async {
    const sess = ProviderSession(
      userId: 'user-qr-dark',
      providerId: 'prov-qr-dark',
      businessName: 'Dark Mode Kitchen',
      email: 'partner@test.local',
      token: 'tok-qr-dark',
    );
    await tester.pumpWidget(
      MaterialApp(
        theme: ThaliPartnerTheme.light,
        darkTheme: ThaliPartnerTheme.dark,
        themeMode: ThemeMode.dark,
        home: const DailyQrTab(session: sess),
      ),
    );
    await tester.pump(const Duration(milliseconds: 200));
    expect(find.text('Breakfast'), findsOneWidget);
    expect(tester.takeException(), isNull);

    final cropped = await tester.runAsync(() async {
      final recorder = ui.PictureRecorder();
      final canvas = ui.Canvas(recorder);
      canvas.drawRect(const ui.Rect.fromLTWH(0, 0, 800, 800), ui.Paint()..color = const ui.Color(0xFFE23744));
      final pic = recorder.endRecording();
      final img = await pic.toImage(800, 800);
      final bytes = await img.toByteData(format: ui.ImageByteFormat.png);
      img.dispose();
      pic.dispose();
      final raw = Uint8List.view(bytes!.buffer);
      final cover = await cropCoverBytes16x9(raw);
      final logo = await cropLogoBytes1x1(raw);
      return (cover, logo);
    });

    expect(cropped, isNotNull);
    expect(cropped!.$1.width, 1200);
    expect(cropped.$1.height, 675);
    expect(cropped.$1.dataUrl.startsWith('data:image/png;base64,'), isTrue);
    expect(cropped.$2.width, 512);
    expect(cropped.$2.height, 512);
  });

  testWidgets('PartnerOverviewTab & PartnerAiAssistantSheet render dynamic carousel & Dark Mode cleanly', (tester) async {
    const sess = ProviderSession(
      userId: 'user-ov-dark',
      providerId: 'prov-ov-dark',
      businessName: 'Rasoi Partner Kitchen',
      email: 'rasoi@test.local',
      token: 'tok-ov-dark',
    );
    await tester.pumpWidget(
      MaterialApp(
        theme: ThaliPartnerTheme.light,
        darkTheme: ThaliPartnerTheme.dark,
        themeMode: ThemeMode.dark,
        home: PartnerOverviewTab(
          session: sess,
          onSignOut: () {},
          onSwitchTab: (_) {},
        ),
      ),
    );
    await tester.pump(const Duration(milliseconds: 250));
    expect(find.text('Rasoi Partner Kitchen'), findsOneWidget);
    expect(find.text('Launch Your 6-Digit Counter PIN & QR Poster'), findsOneWidget);
    expect(tester.takeException(), isNull);

    await tester.pumpWidget(
      MaterialApp(
        theme: ThaliPartnerTheme.light,
        darkTheme: ThaliPartnerTheme.dark,
        themeMode: ThemeMode.dark,
        home: const Scaffold(
          body: PartnerAiAssistantSheet(session: sess),
        ),
      ),
    );
    await tester.pump();
    expect(find.text('Thali Partner AI Desk'), findsOneWidget);
    expect(find.text('Daily 6-digit PIN & QR guide'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('PartnerStrings translates cleanly & NotificationsScreen renders OS alert controls in Dark Mode', (tester) async {
    SharedPreferences.setMockInitialValues({});
    await PartnerNotificationService.instance.init();
    await PartnerNotificationService.instance.scheduleDailySlotPrepAlerts(enabled: true);

    expect(PartnerStrings.get('overview', 'hi'), 'ओवरव्यू');
    expect(PartnerStrings.get('checkin', 'hi'), 'चेक-इन');

    const sess = ProviderSession(
      userId: 'user-notif-dark',
      providerId: 'prov-notif-dark',
      businessName: 'Rasoi Partner Kitchen',
      email: 'rasoi@test.local',
      token: 'tok-notif-dark',
    );
    await tester.pumpWidget(
      MaterialApp(
        theme: ThaliPartnerTheme.light,
        darkTheme: ThaliPartnerTheme.dark,
        themeMode: ThemeMode.dark,
        home: const NotificationsScreen(session: sess),
      ),
    );
    await tester.pump(const Duration(milliseconds: 250));
    expect(find.text('Slot Prep & Live Order Alerts'), findsOneWidget);
    expect(find.text('Test Heads-Up Alert'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  test('ProviderApiService.buildWhatsAppUri formats phone numbers strictly and avoids fake links', () {
    expect(
      ProviderApiService.buildWhatsAppUri('9876543210', message: 'Hello Diner')?.toString(),
      'https://wa.me/919876543210?text=Hello+Diner',
    );
    expect(
      ProviderApiService.buildWhatsAppUri('09876543210')?.toString(),
      'https://wa.me/919876543210',
    );
    expect(ProviderApiService.buildWhatsAppUri(null), isNull);
    expect(ProviderApiService.buildWhatsAppUri('123'), isNull);
  });

  testWidgets('PartnerNotificationService exposes login prompt helpers & Android drawable icons exist', (tester) async {
    SharedPreferences.setMockInitialValues({});
    expect(File('android/app/src/main/res/drawable-mdpi/ic_stat_thali.png').existsSync(), isTrue);
    expect(File('android/app/src/main/res/drawable-xxxhdpi/ic_stat_thali.png').existsSync(), isTrue);
    expect(await PartnerNotificationService.instance.areNotificationsEnabled(), isFalse);
    expect(await PartnerNotificationService.instance.ensureNotificationAccessOnLogin(sessionKey: 'prov-notif-test'), isFalse);
    await PartnerNotificationService.instance.clearLoginPromptFlag('prov-notif-test');
  });

  testWidgets('Partner ad onboarding & 4-step registration wizard render and advance cleanly', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: ThaliPartnerTheme.light,
        home: ProviderAdOnboardingScreen(
          onSignIn: () {},
          onRegister: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Skip'), findsOneWidget);
    expect(find.text('Register New Kitchen'), findsOneWidget);

    await tester.pumpWidget(
      MaterialApp(
        theme: ThaliPartnerTheme.light,
        home: ProviderOnboardingScreen(onComplete: (_) {}),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Step 1 of 4'), findsOneWidget);

    await tester.enterText(find.widgetWithText(TextField, 'Mess / Kitchen Name'), 'Annapurna Kitchen');
    await tester.enterText(find.widgetWithText(TextField, 'Owner Full Name'), 'Rajesh Verma');
    await tester.enterText(find.widgetWithText(TextField, 'Mobile Number (10 digits)'), '9876543210');
    await tester.enterText(find.widgetWithText(TextField, 'Partner Email'), 'rajesh@annapurna.in');
    await tester.enterText(find.widgetWithText(TextField, 'Create Password'), 'StrongPass123');

    final nextStepBtn = find.text('Next: Pin Kitchen Location');
    await tester.ensureVisible(nextStepBtn);
    await tester.tap(nextStepBtn);
    await tester.pumpAndSettle();

    expect(find.text('Step 2 of 4'), findsOneWidget);
    expect(find.text('Auto-Detect Exact Building via GPS'), findsOneWidget);
  });
}
