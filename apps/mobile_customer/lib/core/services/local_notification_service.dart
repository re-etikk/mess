import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:timezone/data/latest_all.dart' as tz_data;
import 'package:timezone/timezone.dart' as tz;

/// Native heads-up & background scheduled notification manager for Thali Diner app.
/// Handles:
/// 1) Daily meal-slot timing reminders (Breakfast, Lunch, Snacks, Dinner)
/// 2) Live order status & counter PIN alerts
/// 3) Dynamic promotional offers & coupon drop heads-up banners
class ThaliNotificationService {
  ThaliNotificationService._();
  static final ThaliNotificationService instance = ThaliNotificationService._();

  static const String channelMealTimings = 'thali_meal_timings';
  static const String channelOffersPromos = 'thali_offers_promos';
  static const String channelOrdersLive = 'thali_orders_live';

  static const String _prefMealRemindersKey = 'thali_os_meal_reminders_enabled';
  static const String _prefSeenIdsKey = 'thali_seen_os_notif_ids_v1';
  static const String _prefLoginPromptPrefix = 'thali_notif_prompted_v1_';

  final FlutterLocalNotificationsPlugin _plugin = FlutterLocalNotificationsPlugin();
  Future<void>? _initFuture;
  bool _initialized = false;
  bool _tzInitialized = false;

  bool get isTestEnvironment {
    final bindingName = WidgetsBinding.instance.runtimeType.toString();
    return bindingName.contains('TestWidgetsFlutterBinding') ||
        bindingName.contains('AutomatedTestWidgetsFlutterBinding');
  }

  void _ensureTimezone() {
    if (_tzInitialized) return;
    try {
      tz_data.initializeTimeZones();
      tz.setLocalLocation(tz.getLocation('Asia/Kolkata'));
      _tzInitialized = true;
    } catch (_) {}
  }

  Future<void> init({bool requestPermission = false}) async {
    if (isTestEnvironment || kIsWeb) return;
    if (_initialized) {
      if (requestPermission) await this.requestPermission();
      return;
    }
    _initFuture ??= _performInit(requestPermission: requestPermission);
    await _initFuture;
  }

  Future<void> _performInit({required bool requestPermission}) async {
    _ensureTimezone();

    try {
      const androidSettings = AndroidInitializationSettings('@drawable/ic_stat_thali');
      final darwinSettings = DarwinInitializationSettings(
        requestAlertPermission: requestPermission,
        requestSoundPermission: requestPermission,
        requestBadgePermission: requestPermission,
      );
      await _plugin.initialize(
        settings: InitializationSettings(
          android: androidSettings,
          iOS: darwinSettings,
          macOS: darwinSettings,
        ),
      );

      final androidImpl = _plugin.resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin>();
      if (androidImpl != null) {
        await androidImpl.createNotificationChannel(
          const AndroidNotificationChannel(
            channelMealTimings,
            'Meal Timing Reminders',
            description: 'Daily alerts when Breakfast, Lunch, Snacks, and Dinner counters open.',
            importance: Importance.max,
            playSound: true,
            enableVibration: true,
          ),
        );
        await androidImpl.createNotificationChannel(
          const AndroidNotificationChannel(
            channelOffersPromos,
            'Offers & Promo Codes',
            description: 'Festive deals, cashbacks, and mess coupon drops.',
            importance: Importance.max,
            playSound: true,
            enableVibration: true,
          ),
        );
        await androidImpl.createNotificationChannel(
          const AndroidNotificationChannel(
            channelOrdersLive,
            'Live Orders & Check-Ins',
            description: 'Preparation updates, delivery ETAs, and counter QR confirmations.',
            importance: Importance.max,
            playSound: true,
            enableVibration: true,
          ),
        );
      }

      _initialized = true;

      if (requestPermission) {
        await this.requestPermission();
      }
      final enabled = await isDailyRemindersEnabled();
      if (enabled) {
        unawaited(scheduleDailyMealReminders(enabled: true));
      }
    } catch (_) {
      _initFuture = null;
      // Safe fallback on unsupported desktop/test platforms
    }
  }

  Future<bool> areNotificationsEnabled() async {
    if (isTestEnvironment || kIsWeb) return false;
    try {
      if (!_initialized) await init();
      final androidImpl = _plugin.resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin>();
      if (androidImpl != null) {
        return await androidImpl.areNotificationsEnabled() ?? true;
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<bool> requestPermission() async {
    if (isTestEnvironment || kIsWeb) return false;
    try {
      if (!_initialized) await init();
      final androidImpl = _plugin.resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin>();
      if (androidImpl != null) {
        final granted = await androidImpl.requestNotificationsPermission();
        if (granted == true && await isDailyRemindersEnabled()) {
          unawaited(scheduleDailyMealReminders(enabled: true));
        }
        return granted ?? await areNotificationsEnabled();
      }
      final iosImpl = _plugin.resolvePlatformSpecificImplementation<
          IOSFlutterLocalNotificationsPlugin>();
      if (iosImpl != null) {
        final granted = await iosImpl.requestPermissions(alert: true, badge: true, sound: true);
        return granted ?? false;
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  /// Requests OS notification access once after login if notifications are currently disabled.
  Future<bool> ensureNotificationAccessOnLogin({required String sessionKey}) async {
    if (isTestEnvironment || kIsWeb) return false;
    await init();
    final enabled = await areNotificationsEnabled();
    if (enabled) {
      if (await isDailyRemindersEnabled()) {
        unawaited(scheduleDailyMealReminders(enabled: true));
      }
      return true;
    }

    final cleanKey = sessionKey.trim().isEmpty ? 'guest' : sessionKey.trim();
    try {
      final prefs = await SharedPreferences.getInstance();
      final prefKey = '$_prefLoginPromptPrefix$cleanKey';
      if (prefs.getBool(prefKey) == true) {
        return false;
      }
      await prefs.setBool(prefKey, true);
    } catch (_) {}

    return requestPermission();
  }

  Future<void> clearLoginPromptFlag(String sessionKey) async {
    final cleanKey = sessionKey.trim().isEmpty ? 'guest' : sessionKey.trim();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove('$_prefLoginPromptPrefix$cleanKey');
    } catch (_) {}
  }

  Future<bool> isDailyRemindersEnabled() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getBool(_prefMealRemindersKey) ?? true;
    } catch (_) {
      return true;
    }
  }

  Future<void> scheduleDailyMealReminders({bool enabled = true}) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_prefMealRemindersKey, enabled);
    } catch (_) {}

    if (isTestEnvironment || kIsWeb) return;
    if (!_initialized) await init();

    const slotReminderIds = [1101, 1102, 1103, 1104];
    try {
      if (!enabled) {
        for (final id in slotReminderIds) {
          await _plugin.cancel(id: id);
        }
        return;
      }

      _ensureTimezone();
      if (!_tzInitialized) return;

      final slots = <({int id, int hour, int minute, String title, String body})>[
        (
          id: 1101,
          hour: 7,
          minute: 30,
          title: 'Breakfast Tiffins Serving Now',
          body: 'Hot parathas, poha & morning thalis are open nearby. Order a single plate or scan counter QR.',
        ),
        (
          id: 1102,
          hour: 12,
          minute: 0,
          title: 'Lunch Window Open — Hot Thalis Ready',
          body: 'Order today\'s home-style lunch without any monthly commitment or check your active pass ETA.',
        ),
        (
          id: 1103,
          hour: 16,
          minute: 30,
          title: 'Evening Snacks Counter Live',
          body: 'Fresh chai-time snacks & mini bowls are ready across your favorite local kitchens.',
        ),
        (
          id: 1104,
          hour: 19,
          minute: 30,
          title: 'Dinner Service Starts Soon',
          body: 'Grab tonight\'s dinner thali cleanly or pause before cut-off to save your flex credit.',
        ),
      ];

      final androidImpl = _plugin.resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin>();
      final canExact = await androidImpl?.canScheduleExactNotifications() ?? false;
      final scheduleMode = canExact
          ? AndroidScheduleMode.exactAllowWhileIdle
          : AndroidScheduleMode.inexactAllowWhileIdle;

      for (final slot in slots) {
        try {
          await _plugin.zonedSchedule(
            id: slot.id,
            title: slot.title,
            body: slot.body,
            scheduledDate: _nextInstanceOfTime(slot.hour, slot.minute),
            notificationDetails: _buildDetails(channelMealTimings, slot.body),
            androidScheduleMode: scheduleMode,
            matchDateTimeComponents: DateTimeComponents.time,
            payload: 'meal_slot:${slot.id}',
          );
        } catch (_) {
          if (scheduleMode != AndroidScheduleMode.inexactAllowWhileIdle) {
            await _plugin.zonedSchedule(
              id: slot.id,
              title: slot.title,
              body: slot.body,
              scheduledDate: _nextInstanceOfTime(slot.hour, slot.minute),
              notificationDetails: _buildDetails(channelMealTimings, slot.body),
              androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
              matchDateTimeComponents: DateTimeComponents.time,
              payload: 'meal_slot:${slot.id}',
            );
          }
        }
      }
    } catch (_) {}
  }

  tz.TZDateTime _nextInstanceOfTime(int hour, int minute) {
    final now = tz.TZDateTime.now(tz.local);
    var scheduled = tz.TZDateTime(tz.local, now.year, now.month, now.day, hour, minute);
    if (scheduled.isBefore(now)) {
      scheduled = scheduled.add(const Duration(days: 1));
    }
    return scheduled;
  }

  NotificationDetails _buildDetails(String channelId, String body) {
    final channelName = switch (channelId) {
      channelMealTimings => 'Meal Timing Reminders',
      channelOffersPromos => 'Offers & Promo Codes',
      _ => 'Live Orders & Check-Ins',
    };
    return NotificationDetails(
      android: AndroidNotificationDetails(
        channelId,
        channelName,
        icon: '@drawable/ic_stat_thali',
        largeIcon: const DrawableResourceAndroidBitmap('@mipmap/ic_launcher'),
        importance: Importance.max,
        priority: Priority.high,
        color: const Color(0xFFE84118),
        channelShowBadge: true,
        visibility: NotificationVisibility.public,
        styleInformation: BigTextStyleInformation(body),
      ),
      iOS: const DarwinNotificationDetails(
        presentAlert: true,
        presentBanner: true,
        presentSound: true,
        presentBadge: true,
      ),
    );
  }

  Future<void> showHeadsUp({
    required int id,
    required String title,
    required String body,
    String channelId = channelOrdersLive,
    String? payload,
  }) async {
    if (isTestEnvironment || kIsWeb) return;
    try {
      if (!_initialized) await init();
      await _plugin.show(
        id: id,
        title: title,
        body: body,
        notificationDetails: _buildDetails(channelId, body),
        payload: payload,
      );
    } catch (_) {}
  }

  Future<void> syncOffersAndFeed({
    List<Map<String, dynamic>> banners = const [],
    List<Map<String, dynamic>> notifications = const [],
  }) async {
    if (isTestEnvironment || kIsWeb) return;
    if (!await areNotificationsEnabled()) return;
    try {
      final prefs = await SharedPreferences.getInstance();
      final seen = (prefs.getStringList(_prefSeenIdsKey) ?? const []).toList();
      final seenSet = seen.toSet();
      bool changed = false;
      int dispatched = 0;

      for (final banner in banners) {
        if (dispatched >= 2) break;
        final title = banner['title']?.toString().trim() ?? '';
        final body = banner['body']?.toString().trim() ?? '';
        final promo = banner['promo_code']?.toString().trim() ?? '';
        final id = banner['id']?.toString().trim().isNotEmpty == true
            ? 'promo_${banner['id']}'
            : 'promo_${promo}_$title';
        if (title.isEmpty || seenSet.contains(id)) continue;

        final fullBody = promo.isNotEmpty
            ? '${body.isNotEmpty ? body : 'Limited-time offer live now!'} Use code $promo.'
            : (body.isNotEmpty ? body : 'New Thali offer available now.');
        if (dispatched > 0) {
          await Future<void>.delayed(const Duration(milliseconds: 180));
        }
        await showHeadsUp(
          id: id.hashCode & 0x7fffffff,
          title: promo.isNotEmpty ? 'Offer Alert: $title' : title,
          body: fullBody,
          channelId: channelOffersPromos,
          payload: 'offer:$promo',
        );
        seen.add(id);
        seenSet.add(id);
        changed = true;
        dispatched++;
      }

      for (final notif in notifications) {
        if (dispatched >= 3) break;
        if (notif['isRead'] == true || notif['read'] == true) continue;
        final title = notif['title']?.toString().trim() ?? '';
        final body = (notif['body'] ?? notif['message'])?.toString().trim() ?? '';
        final rawId = notif['id']?.toString().trim() ?? title;
        final id = 'feed_$rawId';
        if (title.isEmpty || seenSet.contains(id)) continue;

        if (dispatched > 0) {
          await Future<void>.delayed(const Duration(milliseconds: 180));
        }
        await showHeadsUp(
          id: id.hashCode & 0x7fffffff,
          title: title,
          body: body.isNotEmpty ? body : 'Tap to view update in Thali.',
          channelId: notif['channel']?.toString() ?? channelOrdersLive,
          payload: 'feed:$rawId',
        );
        seen.add(id);
        seenSet.add(id);
        changed = true;
        dispatched++;
      }

      if (changed) {
        final trimmed = seen.length > 80 ? seen.sublist(seen.length - 80) : seen;
        await prefs.setStringList(_prefSeenIdsKey, trimmed);
      }
    } catch (_) {}
  }

  Future<bool> sendTestAlert() async {
    if (isTestEnvironment || kIsWeb) return false;
    final granted = await requestPermission();
    await showHeadsUp(
      id: DateTime.now().millisecondsSinceEpoch & 0x7fffffff,
      title: 'Thali Heads-Up Alerts Active',
      body: 'You will now receive instant top-banner alerts for fresh meal timings, exclusive promo drops, and delivery ETAs.',
      channelId: channelOffersPromos,
      payload: 'test_alert',
    );
    return granted;
  }
}
