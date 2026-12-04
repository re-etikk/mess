import 'dart:async';
import 'dart:convert';

import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/localization/partner_strings.dart';
import '../core/state/partner_prefs.dart';
import '../core/theme/thali_partner_theme.dart';
import '../core/widgets/partner_widgets.dart';
import '../models/models.dart';
import '../services/partner_notification_service.dart';
import '../services/provider_api_service.dart';
import 'customer_chats_screen.dart';
import 'delivery_staff_screen.dart';
import 'edit_kitchen_profile_screen.dart';
import 'kitchen_queue_screen.dart';
import 'notifications_screen.dart';
import 'partner_ai_assistant_sheet.dart';
import 'partner_more_screens.dart';
import 'pending_approvals_screen.dart';
import 'reviews_screen.dart';
import 'settlements_screen.dart';

class PartnerOverviewTab extends StatefulWidget {
  const PartnerOverviewTab({
    super.key,
    required this.session,
    required this.onSignOut,
    required this.onSwitchTab,
    this.onSessionUpdated,
  });

  final ProviderSession session;
  final VoidCallback onSignOut;
  final ValueChanged<int> onSwitchTab;
  final ValueChanged<ProviderSession>? onSessionUpdated;

  @override
  State<PartnerOverviewTab> createState() => _PartnerOverviewTabState();
}

class _PartnerOverviewTabState extends State<PartnerOverviewTab> {
  bool _loading = true;
  bool _isOpenToday = ProviderApiService.staticKitchenStatus ?? true;
  DashboardMetrics? _metrics;
  KitchenQueueResponse? _queueSummary;
  Map<String, dynamic>? _forecast;
  List<Map<String, dynamic>> _announcements = const [];
  int _unreadNotifs = 0;

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  Future<void> _loadAll() async {
    setState(() => _loading = true);
    try {
      final isOpen = await ProviderApiService.fetchKitchenStatus(widget.session.providerId);
      final metrics = await ProviderApiService.fetchDashboard(widget.session.providerId);
      KitchenQueueResponse? queue;
      try {
        queue = await ProviderApiService.fetchKitchenQueue(
          providerId: widget.session.providerId,
          slot: metrics.currentSlot,
        );
      } catch (_) {}
      Map<String, dynamic>? forecast;
      try {
        forecast = await ProviderApiService.fetchKitchenForecast(widget.session.providerId);
      } catch (_) {}
      int unread = 0;
      List<Map<String, dynamic>> rawNotifs = const [];
      try {
        final notifRes = await ProviderApiService.fetchNotifications(widget.session.providerId);
        unread = (notifRes['unread_count'] as num?)?.toInt() ?? 0;
        rawNotifs = (notifRes['notifications'] as List<dynamic>? ?? [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();
      } catch (_) {}
      List<Map<String, dynamic>> banners = const [];
      try {
        banners = await ProviderApiService.fetchPartnerAnnouncements();
      } catch (_) {}

      unawaited(
        PartnerNotificationService.instance.syncPartnerFeed(
          announcements: banners,
          notifications: rawNotifs,
        ),
      );

      if (!mounted) return;
      setState(() {
        _isOpenToday = isOpen;
        _metrics = metrics;
        _queueSummary = queue;
        _forecast = forecast;
        _announcements = banners;
        _unreadNotifs = unread;
      });
    } catch (e) {
      if (mounted) {
        showPartnerNotice(context, ProviderApiService.friendlyError(e, action: 'load dashboard'), isError: true);
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  bool _togglingStatus = false;

  Future<void> _toggleStatus(bool nextOpen) async {
    if (_togglingStatus) return;
    final previous = _isOpenToday;
    setState(() {
      _togglingStatus = true;
      _isOpenToday = nextOpen;
    });
    try {
      final confirmed = await ProviderApiService.toggleKitchenStatus(
        providerId: widget.session.providerId,
        isOpen: nextOpen,
      );
      if (!mounted) return;
      setState(() => _isOpenToday = confirmed);
      showPartnerNotice(context, confirmed ? 'Kitchen marked Open for today' : 'Kitchen marked Closed for today');
    } catch (e) {
      if (mounted) {
        setState(() => _isOpenToday = previous);
        showPartnerNotice(context, ProviderApiService.friendlyError(e, action: 'update status'), isError: true);
      }
    } finally {
      if (mounted) setState(() => _togglingStatus = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final m = _metrics;
    final localityLabel = (m?.locality.isNotEmpty == true)
        ? '${m!.locality}${m.city.isNotEmpty ? ', ${m.city}' : ''}'
        : (widget.session.locality.isNotEmpty ? widget.session.locality : widget.session.email);

    final theme = Theme.of(context);
    final inkColor = theme.colorScheme.onSurface;
    final loc = PartnerPrefs.instance.localeCode;
    return Scaffold(
      backgroundColor: theme.scaffoldBackgroundColor,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            // Behance Clean Partner Top Header
            Container(
              color: theme.cardColor,
              padding: const EdgeInsets.fromLTRB(16, 12, 14, 12),
              child: Row(
                children: [
                  const ThaliLogoMark(size: 32, subtitle: 'Partner'),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          widget.session.businessName,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w800, color: inkColor),
                        ),
                        Text(
                          localityLabel,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(fontSize: 11.5, color: context.muted),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    tooltip: 'Thali Partner AI Desk',
                    onPressed: () => PartnerAiAssistantSheet.show(
                      context,
                      session: widget.session,
                    ),
                    icon: const Icon(Icons.auto_awesome_rounded, color: ThaliColors.primary),
                  ),
                  Stack(
                    clipBehavior: Clip.none,
                    children: [
                      IconButton(
                        tooltip: 'Notifications',
                        onPressed: () async {
                          await Navigator.push(
                            context,
                            partnerRoute(
                              NotificationsScreen(
                                session: widget.session,
                                onBack: () => Navigator.pop(context),
                                onOpenPending: () {
                                  Navigator.pop(context);
                                  Navigator.push(
                                    context,
                                    partnerRoute(
                                      PendingApprovalsScreen(session: widget.session, onBack: () => Navigator.pop(context)),
                                    ),
                                  );
                                },
                              ),
                            ),
                          );
                          _loadAll();
                        },
                        icon: Icon(Icons.notifications_none_rounded, color: context.ink),
                      ),
                      if (_unreadNotifs > 0)
                        Positioned(
                          right: 10,
                          top: 10,
                          child: Container(
                            width: 8,
                            height: 8,
                            decoration: const BoxDecoration(color: ThaliColors.primary, shape: BoxShape.circle),
                          ),
                        ),
                    ],
                  ),
                  PressScale(
                    onTap: () => Navigator.push(
                      context,
                      partnerRoute(
                        PartnerMoreScreen(
                          session: widget.session,
                          onSignOut: widget.onSignOut,
                          onSessionUpdated: widget.onSessionUpdated,
                        ),
                      ),
                    ),
                    child: Container(
                      width: 36,
                      height: 36,
                      decoration: BoxDecoration(
                        color: context.primarySoft,
                        shape: BoxShape.circle,
                        border: Border.all(color: context.stroke),
                      ),
                      alignment: Alignment.center,
                      child: Text(
                        widget.session.businessName.isNotEmpty ? widget.session.businessName[0].toUpperCase() : 'K',
                        style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: ThaliColors.primary),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const Divider(height: 1),
            Expanded(
              child: RefreshIndicator(
                color: ThaliColors.primary,
                onRefresh: _loadAll,
                child: ListView(
                  physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
                  padding: const EdgeInsets.fromLTRB(16, 14, 16, 118),
                  children: [
                    // Kitchen Serving Toggle Card
                    CardSurface(
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                      child: Row(
                        children: [
                          Container(
                            width: 10,
                            height: 10,
                            decoration: BoxDecoration(
                              color: _isOpenToday ? ThaliColors.green : ThaliColors.red,
                              shape: BoxShape.circle,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  _isOpenToday
                                      ? PartnerStrings.get('kitchen_open', loc)
                                      : PartnerStrings.get('kitchen_closed', loc),
                                  style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: context.ink),
                                ),
                                Text(
                                  _isOpenToday
                                      ? 'Visible in customer search · Current slot: ${m?.currentSlot ?? 'LUNCH'}'
                                      : 'Paused from taking new orders today',
                                  style: TextStyle(fontSize: 11.5, color: context.muted),
                                ),
                              ],
                            ),
                          ),
                          Switch.adaptive(
                            activeColor: ThaliColors.green,
                            value: _isOpenToday,
                            onChanged: _toggleStatus,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),
                    _PartnerPromoBannerCarousel(
                      announcements: _announcements,
                      onActionTab: widget.onSwitchTab,
                    ),

                    if (m != null && m.coverPath.trim().isEmpty) ...[
                      const SizedBox(height: 12),
                      CardSurface(
                        color: context.primarySoft,
                        borderColor: ThaliColors.primary.withValues(alpha: 0.35),
                        onTap: () async {
                          await Navigator.push(
                            context,
                            partnerRoute(EditKitchenProfileScreen(session: widget.session)),
                          );
                          _loadAll();
                        },
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          children: [
                            Container(
                              width: 40,
                              height: 40,
                              decoration: BoxDecoration(
                                color: context.card,
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: const Icon(Icons.add_a_photo_outlined, color: ThaliColors.primary, size: 20),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Add Kitchen Cover Photo (16:9)',
                                    style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: context.ink),
                                  ),
                                  Text(
                                    'Recommended 1200×675 px banner to attract more diners',
                                    style: TextStyle(fontSize: 11.5, color: context.muted),
                                  ),
                                ],
                              ),
                            ),
                            const Icon(Icons.chevron_right_rounded, color: ThaliColors.primary),
                          ],
                        ),
                      ),
                    ],

                    if ((m?.pendingCashCount ?? 0) > 0) ...[
                      const SizedBox(height: 12),
                      CardSurface(
                        color: context.amberSoft,
                        borderColor: context.amberBorder,
                        onTap: () async {
                          await Navigator.push(
                            context,
                            partnerRoute(
                              PendingApprovalsScreen(session: widget.session, onBack: () => Navigator.pop(context)),
                            ),
                          );
                          _loadAll();
                        },
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          children: [
                            Icon(Icons.pending_actions_rounded, color: context.amberInk, size: 22),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    '${m!.pendingCashCount} Pending Cash Approval${m.pendingCashCount == 1 ? '' : 's'}',
                                    style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: context.amberInk),
                                  ),
                                  Text(
                                    'Collect ${rupee(m.pendingCashInr)} at counter to activate passes',
                                    style: TextStyle(fontSize: 11.5, color: context.amberInk),
                                  ),
                                ],
                              ),
                            ),
                            Icon(Icons.chevron_right_rounded, color: context.amberInk),
                          ],
                        ),
                      ),
                    ],

                    const SizedBox(height: 14),

                    // 2x2 Real KPI Grid (No fake data)
                    if (_loading && m == null)
                      const Padding(
                        padding: EdgeInsets.symmetric(vertical: 30),
                        child: PartnerLoadingView(label: 'Loading kitchen summary...'),
                      )
                    else ...[
                      Row(
                        children: [
                          Expanded(
                            child: _kpiCard(
                              title: 'Today Check-Ins',
                              value: '${m?.todayScans ?? 0}',
                              sub: '${m?.totalScans ?? 0} total',
                              icon: Icons.qr_code_scanner_rounded,
                              onTap: () => widget.onSwitchTab(3),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: _kpiCard(
                              title: 'Active Subscribers',
                              value: '${m?.activeSubscribers ?? 0}',
                              sub: '${m?.activePlans ?? 0} active plans',
                              icon: Icons.groups_outlined,
                              onTap: () => Navigator.push(
                                context,
                                partnerRoute(SubscribersScreen(session: widget.session)),
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Expanded(
                            child: _kpiCard(
                              title: 'Online Settled',
                              value: rupee(m?.onlineSettledInr ?? 0),
                              sub: 'Cashfree payouts',
                              icon: Icons.account_balance_wallet_outlined,
                              onTap: () => Navigator.push(
                                context,
                                partnerRoute(SettlementsPayoutScreen(session: widget.session, onBack: () => Navigator.pop(context))),
                              ),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: _kpiCard(
                              title: 'Kitchen Rating',
                              value: m?.averageRating != null ? '${m!.averageRating!.toStringAsFixed(1)} / 5' : 'New',
                              sub: '${m?.reviewsCount ?? 0} reviews',
                              icon: Icons.star_outline_rounded,
                              onTap: () => Navigator.push(
                                context,
                                partnerRoute(PartnerReviewsScreen(session: widget.session)),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],

                    const SizedBox(height: 16),

                    if (_forecast != null) ...[
                      _buildAiForecastCard(_forecast!),
                      const SizedBox(height: 12),
                      _buildTrendChart(_forecast!),
                      const SizedBox(height: 12),
                      _buildPlanMixPie(_forecast!),
                      const SizedBox(height: 16),
                    ],

                    // Live Kitchen Queue Summary Card
                    CardSurface(
                      padding: const EdgeInsets.all(15),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          SectionHeader(
                            title: 'Live Kitchen Queue (${m?.currentSlot ?? 'LUNCH'})',
                            actionLabel: 'Manage Queue',
                            onAction: () => Navigator.push(
                              context,
                              partnerRoute(
                                KitchenQueueScreen(session: widget.session, initialSlot: m?.currentSlot ?? 'LUNCH'),
                              ),
                            ),
                          ),
                          const SizedBox(height: 10),
                          Row(
                            children: [
                              _queueChip('Scheduled', _queueSummary?.scheduled ?? 0, context.blueSoft, context.blueInk),
                              const SizedBox(width: 8),
                              _queueChip('Preparing', _queueSummary?.preparing ?? 0, context.amberSoft, context.amberInk),
                              const SizedBox(width: 8),
                              _queueChip('Out/Ready', _queueSummary?.outCount ?? 0, context.greenSoft, context.greenInk),
                              const SizedBox(width: 8),
                              _queueChip('Done', _queueSummary?.delivered ?? 0, context.subtle, context.ink),
                            ],
                          ),
                          const SizedBox(height: 12),
                          PartnerActionButton(
                            label: 'Open Kitchen Preparation Queue',
                            height: 44,
                            onPressed: () async {
                              await Navigator.push(
                                context,
                                partnerRoute(
                                  KitchenQueueScreen(session: widget.session, initialSlot: m?.currentSlot ?? 'LUNCH'),
                                ),
                              );
                              _loadAll();
                            },
                          ),
                        ],
                      ),
                    ),

                    const SizedBox(height: 16),

                    // Quick Management Row
                    const SectionHeader(title: 'Quick Operations'),
                    const SizedBox(height: 8),
                    GridView.count(
                      crossAxisCount: 2,
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      crossAxisSpacing: 10,
                      mainAxisSpacing: 10,
                      childAspectRatio: 2.35,
                      children: [
                        _quickTile(
                          icon: Icons.payments_outlined,
                          title: 'Cash Approvals',
                          sub: '${m?.pendingCashCount ?? 0} awaiting',
                          onTap: () async {
                            await Navigator.push(
                              context,
                              partnerRoute(
                                PendingApprovalsScreen(session: widget.session, onBack: () => Navigator.pop(context)),
                              ),
                            );
                            _loadAll();
                          },
                        ),
                        _quickTile(
                          icon: Icons.forum_outlined,
                          title: 'Customer Chats',
                          sub: 'Direct messages',
                          onTap: () => Navigator.push(
                            context,
                            partnerRoute(
                              CustomerChatsScreen(session: widget.session, onBack: () => Navigator.pop(context)),
                            ),
                          ),
                        ),
                        _quickTile(
                          icon: Icons.delivery_dining_rounded,
                          title: 'Delivery Staff',
                          sub: 'Zero-app web link',
                          onTap: () => Navigator.push(
                            context,
                            partnerRoute(DeliveryStaffScreen(session: widget.session)),
                          ),
                        ),
                        _quickTile(
                          icon: Icons.schedule_rounded,
                          title: 'Meal Timings',
                          sub: 'B / L / D hours',
                          onTap: () => Navigator.push(
                            context,
                            partnerRoute(OrderTimingsScreen(session: widget.session)),
                          ),
                        ),
                        _quickTile(
                          icon: Icons.receipt_long_outlined,
                          title: 'Daily Orders',
                          sub: 'Walk-ins & extras',
                          onTap: () => Navigator.push(
                            context,
                            partnerRoute(DailyOrdersScreen(session: widget.session)),
                          ),
                        ),
                      ],
                    ),

                    const SizedBox(height: 18),
                    SectionHeader(title: 'Recent Counter Check-Ins (${m?.recentRedemptions.length ?? 0})'),
                    const SizedBox(height: 8),
                    if (m == null || m.recentRedemptions.isEmpty)
                      CardSurface(
                        padding: const EdgeInsets.all(18),
                        child: Text(
                          'No meal redemptions recorded yet today.',
                          textAlign: TextAlign.center,
                          style: TextStyle(fontSize: 12.5, color: context.muted),
                        ),
                      )
                    else
                      ...m.recentRedemptions.take(6).map((r) => Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: CardSurface(
                              padding: const EdgeInsets.all(13),
                              child: Row(
                                children: [
                                  SlotIconTile(slot: r['slot']?.toString() ?? 'LUNCH', size: 28),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          r['customer_name']?.toString() ?? 'Subscriber',
                                          style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: context.ink),
                                        ),
                                        Text(
                                          r['slot']?.toString() ?? 'LUNCH',
                                          style: TextStyle(fontSize: 11.5, color: context.muted),
                                        ),
                                      ],
                                    ),
                                  ),
                                  const MealStatusBadge(status: 'redeemed'),
                                ],
                              ),
                            ),
                          )),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildAiForecastCard(Map<String, dynamic> f) {
    final totalPlates = (f['total_recommended_plates'] as num?)?.toInt() ?? 0;
    final totalSkipped = (f['total_skipped'] as num?)?.toInt() ?? 0;
    final wasteSaved = (f['total_waste_saved_inr'] as num?)?.toInt() ?? 0;
    final slots = ((f['slots'] as List?) ?? const []).map((e) => Map<String, dynamic>.from(e as Map)).toList();
    final churn = ((f['churn_alerts'] as List?) ?? const []).map((e) => Map<String, dynamic>.from(e as Map)).toList();

    return CardSurface(
      color: context.primarySoft.withValues(alpha: 0.65),
      borderColor: ThaliColors.primary.withValues(alpha: 0.28),
      padding: const EdgeInsets.all(15),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.kitchen_outlined, size: 17, color: context.ink),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  'Today\'s Kitchen Plan',
                  style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: context.ink),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(color: context.greenSoft, borderRadius: BorderRadius.circular(99)),
                child: Text(
                  'Saved ${rupee(wasteSaved)}',
                  style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: context.greenInk),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            'Cook ~$totalPlates plates total today ($totalSkipped skip${totalSkipped == 1 ? '' : 's'} subtracted).',
            style: TextStyle(fontSize: 12.5, color: context.body),
          ),
          if (slots.isNotEmpty) ...[
            const SizedBox(height: 10),
            Row(
              children: slots.map((s) {
                final slotName = (s['slot']?.toString() ?? 'LUNCH').toLowerCase();
                final label = slotName[0].toUpperCase() + slotName.substring(1);
                final plates = (s['recommended_plates'] as num?)?.toInt() ?? 0;
                final dlv = (s['delivery_count'] as num?)?.toInt() ?? 0;
                final pkp = (s['pickup_count'] as num?)?.toInt() ?? 0;
                return Expanded(
                  child: Container(
                    margin: const EdgeInsets.symmetric(horizontal: 2),
                    padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
                    decoration: BoxDecoration(
                      color: context.card,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: context.stroke),
                    ),
                    child: Column(
                      children: [
                        Text(
                          label,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: context.muted),
                        ),
                        const SizedBox(height: 2),
                        Text('$plates', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: context.ink)),
                        Text(
                          '${pkp}P/${dlv}D',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(fontSize: 9.5, color: context.muted),
                        ),
                      ],
                    ),
                  ),
                );
              }).toList(),
            ),
          ],
          if (churn.isNotEmpty) ...[
            const SizedBox(height: 10),
            const Divider(height: 1),
            const SizedBox(height: 8),
            InkWell(
              onTap: () => Navigator.push(context, partnerRoute(SubscribersScreen(session: widget.session))),
              child: Row(
                children: [
                  Icon(Icons.notifications_active_outlined, size: 16, color: context.amberInk),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      'Retention Watch (${churn.length}): ${churn.first['customer_name'] ?? 'Subscriber'} - ${churn.first['risk_reason'] ?? 'Needs renewal follow-up'}',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: context.amberInk),
                    ),
                  ),
                  Icon(Icons.chevron_right_rounded, size: 17, color: context.amberInk),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildTrendChart(Map<String, dynamic> f) {
    final trend = ((f['daily_trend'] as List?) ?? const [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
    if (trend.isEmpty) return const SizedBox.shrink();

    final theme = Theme.of(context);
    final inkColor = theme.colorScheme.onSurface;
    final maxY = trend.fold<double>(0, (m, t) {
      final v = (t['plates_served'] as num?)?.toDouble() ?? 0;
      return v > m ? v : m;
    });
    final double ceiling = (maxY * 1.3).ceilToDouble().clamp(5.0, 999.0).toDouble();

    return CardSurface(
      padding: const EdgeInsets.fromLTRB(14, 14, 14, 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.trending_up_rounded, size: 16, color: ThaliColors.primary),
              const SizedBox(width: 6),
              Text(
                '7-Day Check-in Trend',
                style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: inkColor),
              ),
            ],
          ),
          const SizedBox(height: 14),
          SizedBox(
            height: 150,
            child: BarChart(
              BarChartData(
                maxY: ceiling,
                barTouchData: BarTouchData(
                  touchTooltipData: BarTouchTooltipData(
                    getTooltipColor: (_) => context.isDark ? context.subtle : ThaliColors.ink,
                    tooltipPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                    tooltipRoundedRadius: 8,
                    getTooltipItem: (group, gIdx, rod, rIdx) {
                      final idx = group.x.toInt();
                      if (idx < 0 || idx >= trend.length) return null;
                      final t = trend[idx];
                      return BarTooltipItem(
                        '${t['label']}: ${t['plates_served']} plates\n${rupee((t['estimated_revenue_inr'] as num?)?.toInt() ?? 0)}',
                        const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w600),
                      );
                    },
                  ),
                ),
                titlesData: FlTitlesData(
                  show: true,
                  bottomTitles: AxisTitles(
                    sideTitles: SideTitles(
                      showTitles: true,
                      reservedSize: 22,
                      getTitlesWidget: (val, _) {
                        final idx = val.toInt();
                        if (idx < 0 || idx >= trend.length) return const SizedBox.shrink();
                        return Text(
                          trend[idx]['label']?.toString() ?? '',
                          style: TextStyle(fontSize: 10, fontWeight: FontWeight.w600, color: context.muted),
                        );
                      },
                    ),
                  ),
                  leftTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                  topTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                  rightTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                ),
                gridData: FlGridData(
                  show: true,
                  drawVerticalLine: false,
                  horizontalInterval: (ceiling / 4).clamp(1.0, 999.0).toDouble(),
                  getDrawingHorizontalLine: (v) => FlLine(
                    color: context.stroke,
                    strokeWidth: 0.6,
                    dashArray: [4, 4],
                  ),
                ),
                borderData: FlBorderData(show: false),
                barGroups: List.generate(trend.length, (i) {
                  final v = (trend[i]['plates_served'] as num?)?.toDouble() ?? 0;
                  final isToday = i == trend.length - 1;
                  return BarChartGroupData(
                    x: i,
                    barRods: [
                      BarChartRodData(
                        toY: v,
                        width: 18,
                        color: isToday ? ThaliColors.primary : ThaliColors.primary.withValues(alpha: 0.45),
                        borderRadius: const BorderRadius.vertical(top: Radius.circular(5)),
                      ),
                    ],
                  );
                }),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPlanMixPie(Map<String, dynamic> f) {
    final mix = f['plan_mix'] as Map<String, dynamic>?;
    if (mix == null || ((mix['total_active'] as num?) ?? 0) == 0) return const SizedBox.shrink();

    final early = (mix['early_plan_count'] as num?)?.toInt() ?? 0;
    final premium = (mix['premium_flex_count'] as num?)?.toInt() ?? 0;
    final single = (mix['single_meal_count'] as num?)?.toInt() ?? 0;

    final sections = <PieChartSectionData>[];
    const earlyColor = Color(0xFF6930CA);
    const premiumColor = Color(0xFFE85D36);
    const singleColor = Color(0xFF3B82F6);

    if (early > 0) {
      sections.add(PieChartSectionData(
        value: early.toDouble(), color: earlyColor, radius: 42,
        title: '$early', titleStyle: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Colors.white),
      ));
    }
    if (premium > 0) {
      sections.add(PieChartSectionData(
        value: premium.toDouble(), color: premiumColor, radius: 42,
        title: '$premium', titleStyle: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Colors.white),
      ));
    }
    if (single > 0) {
      sections.add(PieChartSectionData(
        value: single.toDouble(), color: singleColor, radius: 42,
        title: '$single', titleStyle: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Colors.white),
      ));
    }

    return CardSurface(
      padding: const EdgeInsets.all(14),
      child: Row(
        children: [
          SizedBox(
            width: 100, height: 100,
            child: PieChart(PieChartData(sections: sections, centerSpaceRadius: 18, sectionsSpace: 2)),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Active Plan Mix', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: Theme.of(context).colorScheme.onSurface)),
                const SizedBox(height: 10),
                if (early > 0) _legendRow('Early Plan', early, earlyColor),
                if (premium > 0) _legendRow('Premium Flex', premium, premiumColor),
                if (single > 0) _legendRow('Single Meal', single, singleColor),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _legendRow(String label, int count, Color color) {
    final bodyColor = context.body;
    return Padding(
      padding: const EdgeInsets.only(bottom: 5),
      child: Row(
        children: [
          Container(width: 10, height: 10, decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(3))),
          const SizedBox(width: 8),
          Text('$label ($count)', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: bodyColor)),
        ],
      ),
    );
  }

  Widget _kpiCard({
    required String title,
    required String value,
    required String sub,
    required IconData icon,
    required VoidCallback onTap,
  }) {
    final inkColor = Theme.of(context).colorScheme.onSurface;
    return CardSurface(
      onTap: onTap,
      padding: const EdgeInsets.all(13),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(title, style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: context.muted)),
              Icon(icon, size: 16, color: ThaliColors.primary),
            ],
          ),
          const SizedBox(height: 8),
          Text(value, style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800, color: inkColor)),
          const SizedBox(height: 2),
          Text(sub, style: TextStyle(fontSize: 11, color: context.muted)),
        ],
      ),
    );
  }

  Widget _queueChip(String label, int count, Color bg, Color fg) => Expanded(
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 8),
          decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(10)),
          child: Column(
            children: [
              Text('$count', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: fg)),
              Text(label, style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w600, color: fg)),
            ],
          ),
        ),
      );

  Widget _quickTile({
    required IconData icon,
    required String title,
    required String sub,
    required VoidCallback onTap,
  }) {
    return Builder(
      builder: (context) => CardSurface(
        onTap: onTap,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        child: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: context.primarySoft,
                borderRadius: BorderRadius.circular(9),
              ),
              child: Icon(icon, size: 18, color: ThaliColors.primary),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: context.ink)),
                  Text(sub, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 11, color: context.muted)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PartnerPromoBannerCarousel extends StatefulWidget {
  const _PartnerPromoBannerCarousel({
    required this.announcements,
    required this.onActionTab,
  });

  final List<Map<String, dynamic>> announcements;
  final ValueChanged<int> onActionTab;

  @override
  State<_PartnerPromoBannerCarousel> createState() => _PartnerPromoBannerCarouselState();
}

class _PartnerPromoBannerCarouselState extends State<_PartnerPromoBannerCarousel> {
  static const List<Map<String, String>> _defaultPartnerSlides = [
    {
      'badge': 'PARTNER GROWTH',
      'title': 'Launch Your 6-Digit Counter PIN & QR Poster',
      'body': 'Accept instant counter check-ins or verify walk-in subscriber passes in one tap.',
      'asset': 'assets/images/workspace-partner-banner.jpg',
      'cta': 'Open Daily QR & Plans',
    },
    {
      'badge': '16:9 BRANDING',
      'title': 'Upload Crisp Kitchen Cover & Weekly Menu',
      'body': 'Kitchens with authentic 16:9 thali photography get higher subscriber conversions.',
      'asset': 'assets/images/hero-cover.jpg',
      'cta': 'Update Kitchen Cover',
    },
  ];

  late final PageController _pageCtrl = PageController(viewportFraction: 1.0);
  Timer? _autoTimer;
  int _activeIndex = 0;

  List<Map<String, dynamic>> get _slides {
    final live = widget.announcements.where((a) {
      final aud = (a['target_audience']?.toString() ?? 'all').toLowerCase();
      return aud == 'all' || aud == 'provider';
    }).toList();
    if (live.isNotEmpty) return live;
    return _defaultPartnerSlides.map((d) => Map<String, dynamic>.from(d)).toList();
  }

  @override
  void initState() {
    super.initState();
    _restartTimer();
  }

  @override
  void didUpdateWidget(covariant _PartnerPromoBannerCarousel oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_activeIndex >= _slides.length) _activeIndex = 0;
    _restartTimer();
  }

  void _restartTimer() {
    _autoTimer?.cancel();
    if (_slides.length <= 1) return;
    _autoTimer = Timer.periodic(const Duration(seconds: 4), (_) {
      if (!mounted || !_pageCtrl.hasClients) return;
      final next = (_activeIndex + 1) % _slides.length;
      _pageCtrl.animateToPage(
        next,
        duration: const Duration(milliseconds: 460),
        curve: Curves.easeOutCubic,
      );
    });
  }

  @override
  void dispose() {
    _autoTimer?.cancel();
    _pageCtrl.dispose();
    super.dispose();
  }

  Widget _buildBackdrop(Map<String, dynamic> slide, int idx) {
    final imgUrl = (slide['image_url']?.toString() ?? '').trim();
    final asset = (slide['asset']?.toString() ?? '').trim();

    if (imgUrl.startsWith('data:image/')) {
      try {
        return Image.memory(
          base64Decode(imgUrl.split(',').last),
          fit: BoxFit.cover,
          errorBuilder: (_, __, ___) => _assetFallback(asset, idx),
        );
      } catch (_) {}
    } else if (imgUrl.startsWith('http')) {
      return Image.network(
        imgUrl,
        fit: BoxFit.cover,
        errorBuilder: (_, __, ___) => _assetFallback(asset, idx),
      );
    }
    return _assetFallback(asset, idx);
  }

  Widget _assetFallback(String asset, int idx) {
    final path = asset.isNotEmpty
        ? asset
        : (idx % 2 == 0 ? 'assets/images/workspace-partner-banner.jpg' : 'assets/images/hero-cover.jpg');
    return Image.asset(
      path,
      fit: BoxFit.cover,
      errorBuilder: (_, __, ___) => Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            colors: [Color(0xFF1F2937), Color(0xFFE23744)],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final slides = _slides;
    if (slides.isEmpty) return const SizedBox.shrink();

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        SizedBox(
          height: 148,
          child: PageView.builder(
            controller: _pageCtrl,
            itemCount: slides.length,
            onPageChanged: (idx) {
              setState(() => _activeIndex = idx);
              _restartTimer();
            },
            itemBuilder: (_, idx) {
              final b = slides[idx];
              final badge = (b['badge_text'] ?? b['badge'] ?? 'PARTNER UPDATE').toString().trim();
              final title = (b['title'] ?? 'Thali Partner Hub').toString();
              final body = (b['body'] ?? '').toString();
              final promo = (b['promo_code'] ?? '').toString().trim();
              final cta = (b['cta'] ?? (promo.isNotEmpty ? 'Tap to copy $promo' : 'Open Dashboard')).toString();

              return GestureDetector(
                onTap: () {
                  if (promo.isNotEmpty) {
                    Clipboard.setData(ClipboardData(text: promo));
                    showPartnerNotice(context, 'Promo code $promo copied to clipboard.');
                  } else {
                    widget.onActionTab(idx == 0 ? 3 : 2);
                  }
                },
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(18),
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      _buildBackdrop(b, idx),
                      const DecoratedBox(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.centerLeft,
                            end: Alignment.centerRight,
                            colors: [
                              Color(0xEB141210),
                              Color(0xCC1C1917),
                              Color(0x661C1917),
                            ],
                          ),
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 13, 16, 13),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                  decoration: BoxDecoration(
                                    color: ThaliColors.primary,
                                    borderRadius: BorderRadius.circular(99),
                                  ),
                                  child: Text(
                                    badge.toUpperCase(),
                                    style: const TextStyle(
                                      fontSize: 9.5,
                                      fontWeight: FontWeight.w800,
                                      color: Colors.white,
                                      letterSpacing: 0.6,
                                    ),
                                  ),
                                ),
                                if (promo.isNotEmpty) ...[
                                  const SizedBox(width: 6),
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                    decoration: BoxDecoration(
                                      color: Colors.white.withValues(alpha: 0.16),
                                      borderRadius: BorderRadius.circular(99),
                                      border: Border.all(color: Colors.white.withValues(alpha: 0.32)),
                                    ),
                                    child: Text(
                                      promo,
                                      style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: Colors.white),
                                    ),
                                  ),
                                ],
                                const Spacer(),
                                if (promo.isNotEmpty) const _PartnerRotatingCouponSeal(),
                              ],
                            ),
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  title,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: Colors.white),
                                ),
                                if (body.isNotEmpty) ...[
                                  const SizedBox(height: 3),
                                  Text(
                                    body,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(fontSize: 11.5, color: Colors.white.withValues(alpha: 0.86)),
                                  ),
                                ],
                              ],
                            ),
                            Row(
                              children: [
                                Text(cta, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Colors.white)),
                                const SizedBox(width: 4),
                                const Icon(Icons.arrow_forward_rounded, size: 13, color: Colors.white),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
        if (slides.length > 1) ...[
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(slides.length, (i) {
              final active = _activeIndex == i;
              return AnimatedContainer(
                duration: const Duration(milliseconds: 220),
                margin: const EdgeInsets.symmetric(horizontal: 3),
                width: active ? 18 : 6,
                height: 6,
                decoration: BoxDecoration(
                  color: active ? ThaliColors.primary : context.stroke,
                  borderRadius: BorderRadius.circular(99),
                ),
              );
            }),
          ),
        ],
      ],
    );
  }
}

class _PartnerRotatingCouponSeal extends StatefulWidget {
  const _PartnerRotatingCouponSeal();

  @override
  State<_PartnerRotatingCouponSeal> createState() => _PartnerRotatingCouponSealState();
}

class _PartnerRotatingCouponSealState extends State<_PartnerRotatingCouponSeal> with SingleTickerProviderStateMixin {
  late final AnimationController _spinCtrl = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 3600),
  )..forward();

  @override
  void dispose() {
    _spinCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(2),
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: Colors.amberAccent.withValues(alpha: 0.85), width: 1.5),
      ),
      child: RotationTransition(
        turns: Tween<double>(begin: 0, end: 2).animate(
          CurvedAnimation(parent: _spinCtrl, curve: Curves.easeInOutSine),
        ),
        child: ClipOval(
          child: Image.asset(
            'assets/images/coupon-badge.jpg',
            width: 36,
            height: 36,
            fit: BoxFit.cover,
            errorBuilder: (_, __, ___) => const CircleAvatar(
              radius: 18,
              backgroundColor: ThaliColors.primary,
              child: Icon(Icons.local_offer_rounded, size: 16, color: Colors.white),
            ),
          ),
        ),
      ),
    );
  }
}
