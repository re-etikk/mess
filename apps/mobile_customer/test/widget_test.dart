import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:mess_customer_app/core/localization/thali_strings.dart';
import 'package:mess_customer_app/core/models/mess_models.dart';
import 'package:mess_customer_app/core/repositories/http_mess_repository.dart';
import 'package:mess_customer_app/core/services/local_notification_service.dart';
import 'package:mess_customer_app/core/state/app_state.dart';
import 'package:mess_customer_app/core/theme/thali_theme.dart';
import 'package:mess_customer_app/core/widgets/app_state_scope.dart';
import 'package:mess_customer_app/core/widgets/mess_widgets.dart';
import 'package:mess_customer_app/features/auth/login_screen.dart';
import 'package:mess_customer_app/features/auth/register_screen.dart';
import 'package:mess_customer_app/features/chat/ai_assistant_sheet.dart';
import 'package:mess_customer_app/features/checkout/create_subscription_screen.dart';
import 'package:mess_customer_app/features/mess/mess_detail_screen.dart';
import 'package:mess_customer_app/features/onboarding/ad_onboarding_screen.dart';
import 'package:mess_customer_app/features/search/search_screen.dart';
import 'package:mess_customer_app/mess_app.dart';

class _StubRepository extends HttpMessRepository {
  _StubRepository({
    this.providers = const [],
    this.rawActiveSubscriptions = const [],
  });

  final List<MessProvider> providers;
  final List<Map<String, dynamic>> rawActiveSubscriptions;
  String? lastCityRequested;

  @override
  Future<List<MessProvider>> getProviders({
    double? lat,
    double? lng,
    String? slot,
    double? minRating,
    bool openNow = false,
    bool deliveryOnly = false,
    String? sort,
    String? dietary,
    String? city,
  }) async {
    lastCityRequested = city;
    return openNow ? providers.where((p) => p.isOpen).toList() : providers;
  }

  @override
  Future<Map<String, dynamic>> fetchAppConfig() async => {
        'hero_title': 'Fresh home thalis curated daily',
        'hero_subtitle': 'Zero platform fees on every subscription.',
        'customer_maintenance': false,
        'platform_fee_paise': 0,
        'default_delivery_fee_paise': 0,
      };

  @override
  Future<List<Map<String, dynamic>>> fetchAnnouncements({String audience = 'customer'}) async => [
        {
          'id': 'ann-1',
          'title': 'Welcome Offer',
          'body': 'Use code FIRSTTHALI for 15% off.',
          'promo_code': 'FIRSTTHALI',
        }
      ];

  @override
  Future<List<Map<String, dynamic>>> fetchAvailablePromos({String? providerId, String orderContext = 'plan'}) async => const [];

  @override
  Future<List<Map<String, dynamic>>> fetchSupportTickets({String? ticketCode}) async => const [];

  @override
  Future<List<MessProvider>> searchProviders({
    String query = '',
    double? lat,
    double? lng,
    String? dietary,
    String? city,
  }) async =>
      const [];

  @override
  Future<MessSearchResult> searchProvidersDetailed({
    String query = '',
    double? lat,
    double? lng,
    String? dietary,
    String? city,
    String? slot,
    int? maxMealPriceInr,
    int? maxMonthlyInr,
    bool deliveryOnly = false,
    String? sort,
  }) async {
    final qLow = query.trim().toLowerCase();
    final matched = qLow.isEmpty
        ? providers
        : providers.where((p) {
            final haystack = '${p.name} ${p.area} ${p.matchedDishes.map((d) => d.name).join(' ')}'.toLowerCase();
            return haystack.contains(qLow);
          }).toList();
    return MessSearchResult(
      providers: matched,
      normalizedQuery: qLow == 'aalo' ? 'alu' : qLow,
      cleanQuery: qLow,
      appliedFilters: {
        if (dietary != null && dietary.isNotEmpty) 'dietary': dietary,
        if (slot != null && slot.isNotEmpty) 'slot': slot,
        if (deliveryOnly) 'delivery_only': true,
        if (maxMealPriceInr != null) 'max_meal_price_inr': maxMealPriceInr,
      },
      suggestedQueries: const ['Aloo Paratha', 'Paneer Thali'],
    );
  }

  @override
  Future<Map<String, dynamic>> fetchSubscriptions({required String customerId}) async => {
        'active_subscriptions': rawActiveSubscriptions,
        'past_subscriptions': const [],
        'subscriptions': rawActiveSubscriptions,
      };

  @override
  Future<Map<String, dynamic>> fetchCustomerMeals({required String customerId, required String dateStr}) async => {
        'has_active_subscription': false,
        'week_days': const [],
        'meals': const [],
      };

  @override
  Future<List<Map<String, dynamic>>> fetchNotifications({required String customerId}) async => const [];

  @override
  Future<void> markNotificationsRead({String? notificationId, String? customerId}) async {}
}

void main() {
  testWidgets('Thali Customer App boots through Splash into LoginScreen', (tester) async {
    final appState = AppState(repository: _StubRepository());
    await tester.pumpWidget(MessApp(appState: appState));
    expect(find.byType(MessApp), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 1250));
    await tester.pumpAndSettle();
    expect(find.byType(MessRootGate), findsOneWidget);
  });

  testWidgets('HomeShell renders Behance 3-tab capsule navigation when signed in', (tester) async {
    final appState = AppState(repository: _StubRepository());
    appState.signIn(
      emailOrPhone: 'riya@example.com',
      name: 'Riya',
      userId: 'user-1',
      locality: 'Indiranagar',
      city: 'Bengaluru',
    );

    await tester.pumpWidget(MessApp(appState: appState));
    await tester.pump(const Duration(milliseconds: 1250));
    await tester.pumpAndSettle();

    expect(find.text('Explore'), findsOneWidget);
    expect(find.text('My meals'), findsOneWidget);
    expect(find.text('Subscriptions'), findsOneWidget);
    expect(find.text('Breakfast'), findsOneWidget);
    expect(find.text('Lunch'), findsOneWidget);
    expect(find.text('Snacks'), findsOneWidget);
    expect(find.text('Dinner'), findsOneWidget);
  });

  testWidgets('MealStatusBadge renders all 6 Behance meal statuses', (tester) async {
    const statuses = [
      ('scheduled', 'Scheduled'),
      ('preparing', 'Preparing your meal'),
      ('out_for_delivery', 'Out for delivery'),
      ('ready_at_counter', 'Ready at counter'),
      ('delivered', 'Delivered'),
      ('skipped', 'Meal skipped'),
      ('cancelled_by_kitchen', 'Meal cancelled by kitchen'),
    ];
    await tester.pumpWidget(
      MaterialApp(
        theme: ThaliTheme.light,
        home: AppStateScope(
          notifier: AppState(repository: _StubRepository()),
          child: Scaffold(
            body: Column(
              children: statuses.map((s) => MealStatusBadge(status: s.$1)).toList(),
            ),
          ),
        ),
      ),
    );
    for (final s in statuses) {
      expect(find.text(s.$2), findsOneWidget);
    }
  });

  testWidgets('HomeScreen renders closed kitchens cleanly and Open now filter hides them', (tester) async {
    final providers = [
      const MessProvider(
        id: 'p-open',
        name: 'Sunny Thali House',
        area: 'Sector 62',
        city: 'Noida',
        distanceMeters: 450,
        description: 'Fresh home food',
        mealSlots: [],
        plans: [],
        isOpen: true,
      ),
      const MessProvider(
        id: 'p-closed',
        name: 'Night Off Kitchen',
        area: 'Sector 63',
        city: 'Noida',
        distanceMeters: 900,
        description: 'Off today',
        mealSlots: [],
        plans: [],
        isOpen: false,
      ),
    ];

    final appState = AppState(repository: _StubRepository(providers: providers));
    appState.signIn(
      emailOrPhone: 'riya@example.com',
      name: 'Riya',
      userId: 'user-1',
      locality: 'Sector 62',
      city: 'Noida',
    );

    await tester.pumpWidget(MessApp(appState: appState));
    await tester.pump(const Duration(milliseconds: 1250));
    await tester.pumpAndSettle();

    expect(find.text('Sunny Thali House'), findsAtLeastNWidgets(1));
    expect(find.text('Night Off Kitchen'), findsAtLeastNWidgets(1));
    expect(find.text('Closed today'), findsAtLeastNWidgets(1));

    await tester.scrollUntilVisible(
      find.text('CLOSED TODAY'),
      250,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('CLOSED TODAY'), findsAtLeastNWidgets(1));

    await tester.scrollUntilVisible(
      find.text('Open now'),
      -250,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.tap(find.text('Open now').first);
    await tester.pumpAndSettle();

    expect(find.text('Sunny Thali House'), findsAtLeastNWidgets(1));
    expect(find.text('Night Off Kitchen'), findsNothing);
    expect(find.text('CLOSED TODAY'), findsNothing);
    expect(find.text('Closed today'), findsNothing);
  });

  testWidgets('CreateSubscriptionScreen defaults to Single Meal Order (exact ₹30) and hides Monthly plans/days unless requested', (tester) async {
    final provider = MessProvider(
      id: 'p-1',
      name: 'Ritik Mess',
      area: 'Sector 62',
      distanceMeters: 400,
      description: 'Home meals',
      mealSlots: const [
        MealSlot(
          id: 'breakfast',
          name: 'Breakfast',
          startHour: 7,
          startMinute: 30,
          endHour: 10,
          endMinute: 0,
          menuSummary: 'Aloo Paratha',
          items: [],
          startingPrice: 30,
        ),
      ],
      plans: const [
        MealPlan(id: 'plan-1', providerId: 'p-1', name: 'Monthly', type: SubscriptionType.fixedPeriod, durationDays: 30, price: 1800, slotIds: ['breakfast', 'lunch', 'dinner']),
      ],
      isOpen: true,
    );

    final appState = AppState(repository: _StubRepository(providers: [provider]));
    appState.setMealSelection(const CartMealSelection(
      slotId: 'breakfast',
      slotLabel: 'Breakfast',
      basePrice: 30,
      quantity: 1,
      addOns: {},
      preferredWindow: '07:30 AM - 10:00 AM',
    ));

    await tester.pumpWidget(
      MaterialApp(
        theme: ThaliTheme.light,
        home: AppStateScope(
          notifier: appState,
          child: CreateSubscriptionScreen(provider: provider),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Order Meal'), findsOneWidget);
    expect(find.text('₹30'), findsAtLeastNWidgets(2));
    expect(find.text('Review Order'), findsOneWidget);
    expect(find.text('Choose Your Pass'), findsNothing);
    expect(find.text('Delivery / Dining Days'), findsNothing);

    final browsePlansFinder = find.text('Compare');
    await tester.ensureVisible(browsePlansFinder);
    await tester.tap(browsePlansFinder);
    await tester.pumpAndSettle();

    expect(find.text('Create Subscription'), findsOneWidget);
    expect(find.text('Choose Your Pass'), findsOneWidget);
    expect(find.text('Delivery / Dining Days'), findsOneWidget);
  });

  test('AppState isolates notifications per customer across signOut and new signIn', () async {
    SharedPreferences.setMockInitialValues({
      'thali_customer_saved_notifications_v2':
          '[{"id":"legacy-1","title":"Legacy Payment","message":"Paid ₹2","timestamp":"2026-11-26T00:00:00.000Z"}]',
    });

    final appState = AppState(repository: _StubRepository());
    await appState.initSession();
    expect(appState.notifications, isEmpty);

    appState.signIn(
      emailOrPhone: 'user1@example.com',
      name: 'User One',
      phone: '9876543210',
      userId: 'cust-111',
      token: 'tok-111',
      locality: 'Sector 62',
      city: 'Noida',
    );
    await Future<void>.delayed(const Duration(milliseconds: 20));
    appState.addNotification(title: 'Online Payment Successful', message: 'Paid ₹2');
    await Future<void>.delayed(const Duration(milliseconds: 20));
    expect(appState.notifications.length, 1);

    await appState.signOut();
    expect(appState.notifications, isEmpty);

    appState.signIn(
      emailOrPhone: 'user2@example.com',
      name: 'User Two',
      phone: '9123456780',
      userId: 'cust-222',
      token: 'tok-222',
      locality: 'Indiranagar',
      city: 'Bengaluru',
    );
    await Future<void>.delayed(const Duration(milliseconds: 20));
    expect(appState.notifications, isEmpty);

    await appState.signOut();
    appState.signIn(
      emailOrPhone: 'user1@example.com',
      name: 'User One',
      phone: '9876543210',
      userId: 'cust-111',
      token: 'tok-111',
      locality: 'Sector 62',
      city: 'Noida',
    );
    await Future<void>.delayed(const Duration(milliseconds: 20));
    expect(appState.notifications.map((n) => n.title), contains('Online Payment Successful'));
  });

  testWidgets('RegisterScreen requires a mandatory 10-digit mobile number', (tester) async {
    final appState = AppState(repository: _StubRepository());
    await tester.pumpWidget(
      MaterialApp(
        theme: ThaliTheme.light,
        home: AppStateScope(
          notifier: appState,
          child: const RegisterScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Mobile Number (optional)'), findsNothing);
    expect(find.text('Mobile Number'), findsOneWidget);

    await tester.ensureVisible(find.widgetWithText(TextFormField, 'Full Name'));
    await tester.enterText(find.widgetWithText(TextFormField, 'Full Name'), 'Riya Sharma');
    await tester.ensureVisible(find.widgetWithText(TextFormField, 'Email Address'));
    await tester.enterText(find.widgetWithText(TextFormField, 'Email Address'), 'riya@example.com');
    await tester.ensureVisible(find.widgetWithText(TextFormField, 'Mobile Number'));
    await tester.enterText(find.widgetWithText(TextFormField, 'Mobile Number'), '12345');
    await tester.ensureVisible(find.widgetWithText(TextFormField, 'Password'));
    await tester.enterText(find.widgetWithText(TextFormField, 'Password'), 'Password123');
    await tester.pumpAndSettle();

    final createBtn = find.byType(MessActionButton);
    await tester.ensureVisible(createBtn);
    await tester.pumpAndSettle();
    await tester.tap(createBtn);
    await tester.pumpAndSettle();

    expect(find.text('Enter a valid 10-digit mobile number.'), findsOneWidget);

    await tester.ensureVisible(find.widgetWithText(TextFormField, 'Mobile Number'));
    await tester.enterText(
      find.widgetWithText(TextFormField, 'Mobile Number'),
      '12345678901',
    );
    await tester.pumpAndSettle();
    await tester.ensureVisible(createBtn);
    await tester.tap(createBtn);
    await tester.pumpAndSettle();

    expect(find.text('Enter a valid 10-digit mobile number.'), findsOneWidget);
  });

  testWidgets('HomeScreen displays remote hero copy, announcement strip & Featured badge', (tester) async {
    final repo = _StubRepository(providers: const [
      MessProvider(
        id: 'prov-feat-1',
        name: 'Featured Home Kitchen',
        area: 'Sector 62',
        city: 'Noida',
        distanceMeters: 500,
        description: 'Pure veg thalis',
        mealSlots: [],
        plans: [],
        isOpen: true,
        isFeatured: true,
      ),
    ]);
    final appState = AppState(repository: repo);
    appState.signIn(
      emailOrPhone: 'riya@example.com',
      name: 'Riya',
      userId: 'user-feat',
      locality: 'Sector 62',
      city: 'Noida',
    );

    await tester.pumpWidget(MessApp(appState: appState));
    await tester.pump(const Duration(milliseconds: 1250));
    await tester.pumpAndSettle();

    expect(find.text('Fresh home thalis curated daily'), findsOneWidget);
    expect(find.text('Welcome Offer'), findsOneWidget);
    await tester.drag(find.byType(CustomScrollView), const Offset(0, -400));
    await tester.pumpAndSettle();
    expect(find.text('Featured'), findsOneWidget);
    expect(repo.lastCityRequested, equals('Noida'));
  });

  testWidgets('SearchScreen renders MatchedDish pills, filter chips, and Dark Mode cleanly', (tester) async {
    final repo = _StubRepository(providers: const [
      MessProvider(
        id: 'prov-search-1',
        name: 'Maa Annapurna Kitchen',
        area: 'Sector 62',
        city: 'Noida',
        distanceMeters: 420,
        description: 'Homestyle tiffins',
        mealSlots: [],
        plans: [],
        isOpen: true,
        startingMealPrice: 75,
        supportsDelivery: true,
        matchedDishes: [MatchedDish(name: 'Aloo Paratha', slot: 'BREAKFAST', priceInr: 65)],
        matchReason: 'Matched in menu: Aloo Paratha',
      ),
    ]);
    final appState = AppState(repository: repo);
    await appState.setThemeMode(ThemeMode.dark);
    appState.signIn(
      emailOrPhone: 'riya@example.com',
      name: 'Riya',
      userId: 'user-search',
      locality: 'Sector 62',
      city: 'Noida',
    );

    await tester.pumpWidget(
      AppStateScope(
        notifier: appState,
        child: MaterialApp(
          theme: ThaliTheme.light,
          darkTheme: ThaliTheme.dark,
          themeMode: ThemeMode.dark,
          home: const SearchScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Pure Veg'), findsOneWidget);
    expect(find.text('Under ₹100'), findsOneWidget);
    expect(find.text('Maa Annapurna Kitchen'), findsOneWidget);
    expect(find.text('Dish: Aloo Paratha'), findsOneWidget);

    // Search unknown term -> shows suggestions in dark mode
    await tester.enterText(find.byType(TextField), 'pizza');
    await tester.pump(const Duration(milliseconds: 350));
    await tester.pumpAndSettle();

    expect(find.text('No matching messes found'), findsOneWidget);
    expect(find.text('Aloo Paratha'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Home promo carousel displays coupon medallion & ThaliAiAssistantSheet renders in Dark Mode', (tester) async {
    final repo = _StubRepository(providers: const []);
    final appState = AppState(repository: repo);
    await appState.setThemeMode(ThemeMode.dark);
    appState.signIn(
      emailOrPhone: 'kabir@example.com',
      name: 'Kabir',
      userId: 'user-ai-test',
      locality: 'Sector 62',
      city: 'Noida',
    );
    appState.announcements = const [
      {
        'id': 'promo-banner-1',
        'badge_text': 'FESTIVAL PASS',
        'title': 'Save Rs 50 on Monthly Pass',
        'body': 'Tap to copy promo code THALI50',
        'promo_code': 'THALI50',
        'target_audience': 'customer',
      }
    ];

    await tester.pumpWidget(
      AppStateScope(
        notifier: appState,
        child: MaterialApp(
          theme: ThaliTheme.light,
          darkTheme: ThaliTheme.dark,
          themeMode: ThemeMode.dark,
          home: const Scaffold(body: ThaliAiAssistantSheet()),
        ),
      ),
    );
    await tester.pump();
    expect(find.text('Thali AI Assistant'), findsOneWidget);
    expect(find.text('Where is my PDF invoice?'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Customer App renders Promo Carousel above Category Tiles in Dark Mode, switches i18n cleanly, and NotificationService guards test VM', (tester) async {
    SharedPreferences.setMockInitialValues({});
    await ThaliNotificationService.instance.init();
    await ThaliNotificationService.instance.scheduleDailyMealReminders(enabled: true);

    expect(ThaliStrings.get('lunch', 'hi'), 'दोपहर का खाना');
    expect(ThaliStrings.get('add_plate', 'hi'), 'जोड़ें +');
    expect(ThaliStrings.get('lunch', 'mr'), 'दुपारचे जेवण');

    final repo = _StubRepository(providers: const []);
    final appState = AppState(repository: repo);
    await appState.setThemeMode(ThemeMode.dark);
    appState.signIn(
      emailOrPhone: 'ananya@example.com',
      name: 'Ananya',
      userId: 'user-home-dark',
      locality: 'Sector 62',
      city: 'Noida',
    );

    await tester.pumpWidget(MessApp(appState: appState, hasSeenOnboarding: true));
    await tester.pump(const Duration(milliseconds: 1250));
    await tester.pumpAndSettle();

    final bannerFinder = find.text('Welcome Offer');
    final lunchFinder = find.text('Lunch');
    expect(bannerFinder, findsOneWidget);
    expect(lunchFinder, findsOneWidget);
    expect(tester.getTopLeft(bannerFinder).dy < tester.getTopLeft(lunchFinder).dy, isTrue);
    expect(tester.takeException(), isNull);
  });

  test('AppState.buildWhatsAppUri normalizes 10-digit and zero-prefixed phones and rejects invalid numbers', () {
    expect(
      AppState.buildWhatsAppUri('9876543210', message: 'Hi Kitchen')?.toString(),
      'https://wa.me/919876543210?text=Hi%20Kitchen',
    );
    expect(
      AppState.buildWhatsAppUri('098765-43210')?.toString(),
      'https://wa.me/919876543210',
    );
    expect(AppState.buildWhatsAppUri(null), isNull);
    expect(AppState.buildWhatsAppUri(''), isNull);
    expect(AppState.buildWhatsAppUri('12345'), isNull);
  });

  testWidgets('Customer NotificationService exposes login prompt helpers & Android drawable icons exist', (tester) async {
    SharedPreferences.setMockInitialValues({});
    expect(File('android/app/src/main/res/drawable-mdpi/ic_stat_thali.png').existsSync(), isTrue);
    expect(File('android/app/src/main/res/drawable-xxxhdpi/ic_stat_thali.png').existsSync(), isTrue);
    expect(await ThaliNotificationService.instance.areNotificationsEnabled(), isFalse);
    expect(await ThaliNotificationService.instance.ensureNotificationAccessOnLogin(sessionKey: 'user-notif-test'), isFalse);
    await ThaliNotificationService.instance.clearLoginPromptFlag('user-notif-test');
  });

  testWidgets('Redesigned AdOnboardingScreen and LoginScreen render full-bleed UI cleanly', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: ThaliTheme.light,
        home: const AdOnboardingScreen(),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Skip'), findsOneWidget);
    expect(find.text('Continue'), findsOneWidget);

    await tester.pumpWidget(
      MaterialApp(
        theme: ThaliTheme.light,
        home: AppStateScope(
          notifier: AppState(repository: _StubRepository()),
          child: const LoginScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Email OTP'), findsOneWidget);
    expect(find.text('Password'), findsOneWidget);
    expect(find.text('Create Account'), findsOneWidget);
  });

  testWidgets('MessDetailScreen hides covered monthly passes and keeps single plates purchasable', (tester) async {
    final now = DateTime.now();
    const prov = MessProvider(
      id: 'prov-smart-filter',
      name: 'Annapurna Kitchen',
      area: 'Sector 62',
      city: 'Noida',
      distanceMeters: 250,
      description: 'Daily home meals',
      isOpen: true,
      startingMealPrice: 80,
      mealSlots: [
        MealSlot(
          id: 'lunch',
          name: 'Lunch',
          startHour: 12,
          startMinute: 30,
          endHour: 15,
          endMinute: 0,
          menuSummary: 'Dal, Roti, Rice',
          items: [],
          startingPrice: 80,
        ),
      ],
      plans: [
        MealPlan(
          id: 'plan-1800',
          providerId: 'prov-smart-filter',
          name: 'Economy Monthly Pass',
          type: SubscriptionType.fixedPeriod,
          durationDays: 30,
          price: 1800,
          slotIds: ['lunch'],
        ),
        MealPlan(
          id: 'plan-2000',
          providerId: 'prov-smart-filter',
          name: 'Standard Monthly Pass',
          type: SubscriptionType.fixedPeriod,
          durationDays: 30,
          price: 2000,
          slotIds: ['lunch', 'dinner'],
        ),
        MealPlan(
          id: 'plan-2600',
          providerId: 'prov-smart-filter',
          name: 'Premium Flex Pass',
          type: SubscriptionType.mealTracker,
          durationDays: 30,
          price: 2600,
          includedMeals: 60,
          slotIds: ['lunch', 'dinner'],
        ),
      ],
    );

    final state = AppState(
      repository: _StubRepository(
        providers: [prov],
        rawActiveSubscriptions: [
          {
            'id': 'sub-active-2000',
            'provider_id': 'prov-smart-filter',
            'provider_name': 'Annapurna Kitchen',
            'plan_name_snapshot': 'Standard Monthly Pass',
            'plan_type_snapshot': 'fixed_period',
            'starts_at': now.subtract(const Duration(days: 5)).toIso8601String(),
            'expires_at': now.add(const Duration(days: 25)).toIso8601String(),
            'status': 'active',
            'price_inr': 2000,
            'price_paid_paise': 200000,
          },
        ],
      ),
    );
    state.signIn(
      emailOrPhone: 'diner@thali.store',
      name: 'Diner',
      userId: 'cust-filter-1',
      locality: 'Sector 62',
      city: 'Noida',
    );
    state.activeSubscriptions = [
      ActiveSubscription(
        id: 'sub-active-2000',
        providerId: 'prov-smart-filter',
        providerName: 'Annapurna Kitchen',
        planName: 'Standard Monthly Pass',
        type: SubscriptionType.fixedPeriod,
        startDate: now.subtract(const Duration(days: 5)),
        endDate: now.add(const Duration(days: 25)),
        slotIds: const ['lunch', 'dinner'],
        totalMeals: null,
        mealsUsed: 0,
        status: 'active',
        priceInr: 2000,
      ),
    ];

    await tester.pumpWidget(
      MaterialApp(
        theme: ThaliTheme.light,
        home: AppStateScope(
          notifier: state,
          child: const MessDetailScreen(provider: prov),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Add +'), findsOneWidget);
    await tester.dragUntilVisible(
      find.text('ACTIVE PASS COVERED'),
      find.descendant(
        of: find.byType(TabBarView),
        matching: find.byType(ListView),
      ).first,
      const Offset(0, -300),
    );
    await tester.pumpAndSettle();
    expect(find.text('ACTIVE PASS COVERED'), findsOneWidget);
    expect(find.text('Economy Monthly Pass'), findsNothing);
    expect(find.text('Premium Flex Pass'), findsOneWidget);
    expect(find.text('PRO-RATA UPGRADE'), findsOneWidget);
  });
}
