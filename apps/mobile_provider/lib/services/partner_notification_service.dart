import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:timezone/data/latest_all.dart' as tz_data;
import 'package:timezone/timezone.dart' as tz;

/// Native heads-up & scheduled kitchen slot reminder service for Thali Partner.
class PartnerNotificationService {
  PartnerNotificationService._();
  static final PartnerNotificationService instance = PartnerNotificationService._();

  static const String channelSlotPrep = 'thali_partner_slots';
  static const String channelOrders = 'thali_partner_orders';
  static const String channelPromos = 'thali_partner_promos';

  static const String _prefSlotAlertsKey = 'thali_partner_os_slot_alerts_enabled';
  static const String _prefSeenIdsKey = 'thali_partner_seen_os_notif_ids_v1';
  static const String _prefLoginPromptPrefix = 'thali_partner_notif_prompted_v1_';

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
            channelSlotPrep,
            'Kitchen Slot Prep Alerts',
            description: 'Daily prep alerts before Breakfast, Lunch, Snacks & Dinner windows.',
            importance: Importance.max,
            playSound: true,
            enableVibration: true,
          ),
        );
        await androidImpl.createNotificationChannel(
          const AndroidNotificationChannel(
            channelOrders,
            'Orders, Cash & Subscribers',
            description: 'New meal orders, subscription approvals, and skip notifications.',
            importance: Importance.max,
            playSound: true,
            enableVibration: true,
          ),
        );
        await androidImpl.createNotificationChannel(
          const AndroidNotificationChannel(
            channelPromos,
            'Thali Partner Offers & Updates',
            description: 'Commission rebates, featured campaigns, and platform announcements.',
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
      final enabled = await isSlotAlertsEnabled();
      if (enabled) {
        unawaited(scheduleDailySlotPrepAlerts(enabled: true));
      }
    } catch (_) {
      _initFuture = null;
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
        if (granted == true && await isSlotAlertsEnabled()) {
          unawaited(scheduleDailySlotPrepAlerts(enabled: true));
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

  /// Requests OS notification access once after partner login if currently disabled.
  Future<bool> ensureNotificationAccessOnLogin({required String sessionKey}) async {
    if (isTestEnvironment || kIsWeb) return false;
    await init();
    final enabled = await areNotificationsEnabled();
    if (enabled) {
      if (await isSlotAlertsEnabled()) {
        unawaited(scheduleDailySlotPrepAlerts(enabled: true));
      }
      return true;
    }

    final cleanKey = sessionKey.trim().isEmpty ? 'partner' : sessionKey.trim();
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
    final cleanKey = sessionKey.trim().isEmpty ? 'partner' : sessionKey.trim();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove('$_prefLoginPromptPrefix$cleanKey');
    } catch (_) {}
  }

  Future<bool> isSlotAlertsEnabled() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getBool(_prefSlotAlertsKey) ?? true;
    } catch (_) {
      return true;
    }
  }

  Future<void> scheduleDailySlotPrepAlerts({bool enabled = true}) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_prefSlotAlertsKey, enabled);
    } catch (_) {}

    if (isTestEnvironment || kIsWeb) return;
    if (!_initialized) await init();

    const ids = [2101, 2102, 2103, 2104];
    try {
      if (!enabled) {
        for (final id in ids) {
          await _plugin.cancel(id: id);
        }
        return;
      }
      _ensureTimezone();
      if (!_tzInitialized) return;

      final windows = <({int id, int hour, int minute, String title, String body})>[
        (
          id: 2101,
          hour: 6,
          minute: 45,
          title: 'Breakfast Prep Window (6:45 AM)',
          body: 'Verify today\'s morning menu items and 6-digit counter QR PIN before breakfast check-ins begin.',
        ),
        (
          id: 2102,
          hour: 11,
          minute: 15,
          title: 'Lunch Rush Starting Soon (11:15 AM)',
          body: 'Review subscriber headcount, single-plate orders, and mark kitchen batches Preparing.',
        ),
        (
          id: 2103,
          hour: 15,
          minute: 45,
          title: 'Evening Snacks Prep Check (3:45 PM)',
          body: 'Confirm snacks availability and counter readiness for afternoon diners.',
        ),
        (
          id: 2104,
          hour: 18,
          minute: 45,
          title: 'Dinner Service Countdown (6:45 PM)',
          body: 'Check tonight\'s forecasted tiffins and pending counter approvals before dinner service.',
        ),
      ];

      final androidImpl = _plugin.resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin>();
      final canExact = await androidImpl?.canScheduleExactNotifications() ?? false;
      final scheduleMode = canExact
          ? AndroidScheduleMode.exactAllowWhileIdle
          : AndroidScheduleMode.inexactAllowWhileIdle;

      for (final w in windows) {
        try {
          await _plugin.zonedSchedule(
            id: w.id,
            title: w.title,
            body: w.body,
            scheduledDate: _nextInstanceOfTime(w.hour, w.minute),
            notificationDetails: _buildDetails(channelSlotPrep, w.body),
            androidScheduleMode: scheduleMode,
            matchDateTimeComponents: DateTimeComponents.time,
            payload: 'partner_slot:${w.id}',
          );
        } catch (_) {
          if (scheduleMode != AndroidScheduleMode.inexactAllowWhileIdle) {
            await _plugin.zonedSchedule(
              id: w.id,
              title: w.title,
              body: w.body,
              scheduledDate: _nextInstanceOfTime(w.hour, w.minute),
              notificationDetails: _buildDetails(channelSlotPrep, w.body),
              androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
              matchDateTimeComponents: DateTimeComponents.time,
              payload: 'partner_slot:${w.id}',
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
      channelSlotPrep => 'Kitchen Slot Prep Alerts',
      channelPromos => 'Thali Partner Offers & Updates',
      _ => 'Orders, Cash & Subscribers',
    };
    return NotificationDetails(
      android: AndroidNotificationDetails(
        channelId,
        channelName,
        icon: '@drawable/ic_stat_thali',
        largeIcon: const DrawableResourceAndroidBitmap('@mipmap/ic_launcher'),
        importance: Importance.max,
        priority: Priority.high,
        color: const Color(0xFFE23744),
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
    String channelId = channelOrders,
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

  Future<void> syncPartnerFeed({
    List<Map<String, dynamic>> announcements = const [],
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

      for (final banner in announcements) {
        if (dispatched >= 2) break;
        final title = banner['title']?.toString().trim() ?? '';
        final body = banner['body']?.toString().trim() ?? '';
        final id = 'partner_ann_${banner['id'] ?? title}';
        if (title.isEmpty || seenSet.contains(id)) continue;

        if (dispatched > 0) {
          await Future<void>.delayed(const Duration(milliseconds: 180));
        }
        await showHeadsUp(
          id: id.hashCode & 0x7fffffff,
          title: 'Partner Update: $title',
          body: body.isNotEmpty ? body : 'New campaign update in Thali Partner.',
          channelId: channelPromos,
        );
        seen.add(id);
        seenSet.add(id);
        changed = true;
        dispatched++;
      }

      for (final n in notifications) {
        if (dispatched >= 3) break;
        if (n['read'] == true) continue;
        final title = n['title']?.toString().trim() ?? '';
        final body = n['message']?.toString().trim() ?? '';
        final id = 'partner_notif_${n['id'] ?? title}';
        if (title.isEmpty || seenSet.contains(id)) continue;

        if (dispatched > 0) {
          await Future<void>.delayed(const Duration(milliseconds: 180));
        }
        await showHeadsUp(
          id: id.hashCode & 0x7fffffff,
          title: title,
          body: body.isNotEmpty ? body : 'New kitchen queue activity.',
          channelId: channelOrders,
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
      title: 'Thali Kitchen Alerts Enabled',
      body: 'Live subscriber orders, pending approvals, and daily slot prep reminders will appear right at the top.',
      channelId: channelOrders,
    );
    return granted;
  }
}
