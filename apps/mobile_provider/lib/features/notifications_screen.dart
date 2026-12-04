import 'package:flutter/material.dart';

import '../core/theme/thali_partner_theme.dart';
import '../core/widgets/partner_widgets.dart';
import '../models/models.dart';
import '../services/partner_notification_service.dart';
import '../services/provider_api_service.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key, required this.session, this.onBack, this.onOpenPending});
  final ProviderSession session;
  final VoidCallback? onBack;
  final VoidCallback? onOpenPending;

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  bool _loading = true;
  bool _slotAlertsEnabled = true;
  List<Map<String, dynamic>> _notifications = [];
  int _unreadCount = 0;

  @override
  void initState() {
    super.initState();
    _loadSlotPref();
    _loadNotifications();
  }

  Future<void> _loadSlotPref() async {
    final enabled = await PartnerNotificationService.instance.isSlotAlertsEnabled();
    if (mounted) setState(() => _slotAlertsEnabled = enabled);
  }

  Future<void> _loadNotifications() async {
    setState(() => _loading = true);
    try {
      final res = await ProviderApiService.fetchNotifications(widget.session.providerId);
      if (mounted) {
        setState(() {
          _notifications = (res['notifications'] as List<dynamic>? ?? [])
              .map((e) => Map<String, dynamic>.from(e as Map))
              .toList();
          _unreadCount = (res['unread_count'] as num?)?.toInt() ?? 0;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _markAllRead() async {
    await ProviderApiService.markNotificationsRead(widget.session.providerId);
    if (mounted) {
      setState(() {
        _unreadCount = 0;
        for (final n in _notifications) {
          n['read'] = true;
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: context.scaffold,
      appBar: AppBar(
        title: const Text('Partner Notifications'),
        leading: widget.onBack != null ? IconButton(icon: const Icon(Icons.chevron_left_rounded, size: 26), onPressed: widget.onBack) : null,
        actions: [
          if (_unreadCount > 0)
            TextButton(
              onPressed: _markAllRead,
              child: const Text('Mark read', style: TextStyle(color: ThaliColors.primary, fontWeight: FontWeight.w700)),
            ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _loadNotifications,
        color: ThaliColors.primary,
        child: _loading
            ? const PartnerSkeletonList(itemCount: 4, cardHeight: 82)
            : ListView(
                physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
                padding: const EdgeInsets.all(16),
                children: [
                  CardSurface(
                    padding: const EdgeInsets.all(14),
                    color: context.primarySoft,
                    borderColor: context.stroke,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            const Icon(Icons.notifications_active_rounded, color: ThaliColors.primary, size: 20),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                'Slot Prep & Live Order Alerts',
                                style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: context.ink),
                              ),
                            ),
                            Switch.adaptive(
                              value: _slotAlertsEnabled,
                              activeTrackColor: ThaliColors.primary,
                              onChanged: (val) async {
                                setState(() => _slotAlertsEnabled = val);
                                await PartnerNotificationService.instance.scheduleDailySlotPrepAlerts(enabled: val);
                                if (val) {
                                  await PartnerNotificationService.instance.requestPermission();
                                }
                              },
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Receive heads-up notifications before Breakfast, Lunch, Snacks & Dinner windows even when the app is minimized.',
                          style: TextStyle(fontSize: 11.5, color: context.muted, height: 1.35),
                        ),
                        const SizedBox(height: 8),
                        FutureBuilder<bool>(
                          future: PartnerNotificationService.instance.areNotificationsEnabled(),
                          builder: (_, permSnap) {
                            bool osEnabled = permSnap.data ?? true;
                            return StatefulBuilder(
                              builder: (_, setPermState) => Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  if (!osEnabled)
                                    TextButton.icon(
                                      onPressed: () async {
                                        final ok = await PartnerNotificationService.instance.requestPermission();
                                        setPermState(() => osEnabled = ok);
                                      },
                                      icon: const Icon(Icons.verified_user_outlined, size: 15, color: ThaliColors.primary),
                                      label: const Text('Allow Notification Access', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                                    )
                                  else
                                    Row(
                                      children: [
                                        Icon(Icons.check_circle_rounded, size: 15, color: context.greenInk),
                                        const SizedBox(width: 5),
                                        Text('OS Access Granted', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: context.greenInk)),
                                      ],
                                    ),
                                  OutlinedButton.icon(
                                    onPressed: () async {
                                      final ok = await PartnerNotificationService.instance.sendTestAlert();
                                      setPermState(() => osEnabled = ok);
                                      if (!context.mounted) return;
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        SnackBar(
                                          content: Text(
                                            ok
                                                ? 'Kitchen heads-up test alert fired!'
                                                : 'Allow notification permission in OS settings if needed.',
                                          ),
                                        ),
                                      );
                                    },
                                    icon: const Icon(Icons.send_rounded, size: 15),
                                    label: const Text('Test Heads-Up Alert', style: TextStyle(fontSize: 12)),
                                  ),
                                ],
                              ),
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  if (_notifications.isEmpty)
                    CardSurface(
                      padding: const EdgeInsets.all(24),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(Icons.notifications_none_rounded, size: 44, color: ThaliColors.primary),
                          const SizedBox(height: 12),
                          Text('No Notifications Yet', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: context.ink)),
                          const SizedBox(height: 6),
                          Text(
                            'New subscriptions, counter cash approvals, meal skips, and QR check-ins appear here.',
                            textAlign: TextAlign.center,
                            style: TextStyle(color: context.muted, fontSize: 13),
                          ),
                        ],
                      ),
                    )
                  else
                    for (int i = 0; i < _notifications.length; i++) ...[
                      Builder(
                        builder: (_) {
                          final n = _notifications[i];
                          final isUnread = n['read'] != true;
                          final type = n['type']?.toString() ?? 'info';
                          final isPending = type == 'pending_payment' || type == 'plan_upgrade';

                          return CardSurface(
                            onTap: () {
                              if (isPending && widget.onOpenPending != null) widget.onOpenPending!();
                            },
                            color: isUnread ? context.primarySoft : context.card,
                            borderColor: isUnread ? ThaliColors.primary : context.stroke,
                            padding: const EdgeInsets.all(14),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Container(
                                  width: 38,
                                  height: 38,
                                  decoration: BoxDecoration(
                                    color: isPending ? context.primarySoft : context.subtle,
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: Icon(
                                    type == 'redemption'
                                        ? Icons.restaurant_rounded
                                        : (isPending ? Icons.payments_outlined : Icons.notifications_none_rounded),
                                    color: isPending ? ThaliColors.primary : context.ink,
                                    size: 20,
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        n['title']?.toString() ?? 'Notification',
                                        style: TextStyle(
                                          fontSize: 14,
                                          fontWeight: isUnread ? FontWeight.w800 : FontWeight.w700,
                                          color: context.ink,
                                        ),
                                      ),
                                      const SizedBox(height: 3),
                                      Text(
                                        n['message']?.toString() ?? '',
                                        style: TextStyle(fontSize: 12.5, color: context.body, height: 1.35),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          );
                        },
                      ),
                      if (i < _notifications.length - 1) const SizedBox(height: 10),
                    ],
                ],
              ),
      ),
    );
  }
}
