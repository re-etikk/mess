import 'package:flutter/material.dart';

import '../core/theme/thali_partner_theme.dart';
import '../core/widgets/partner_widgets.dart';
import '../models/models.dart';
import '../services/provider_api_service.dart';

class PendingApprovalsScreen extends StatefulWidget {
  const PendingApprovalsScreen({super.key, required this.session, this.onBack});
  final ProviderSession session;
  final VoidCallback? onBack;

  @override
  State<PendingApprovalsScreen> createState() => _PendingApprovalsScreenState();
}

class _PendingApprovalsScreenState extends State<PendingApprovalsScreen> {
  bool loading = true;
  String? error;
  List<Map<String, dynamic>> items = [];
  final Set<String> _busyIds = {};

  @override
  void initState() {
    super.initState();
    _loadPending();
  }

  Future<void> _loadPending() async {
    setState(() {
      loading = items.isEmpty;
      error = null;
    });
    try {
      final list = await ProviderApiService.fetchPendingSubscriptions(widget.session.providerId);
      if (mounted) {
        setState(() {
          items = list;
          loading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          error = ProviderApiService.friendlyError(e, action: 'load approvals');
          loading = false;
        });
      }
    }
  }

  Future<void> _approve(String subId, String customerName, int amountInr) async {
    if (_busyIds.contains(subId)) return;
    setState(() => _busyIds.add(subId));
    try {
      await ProviderApiService.approveSubscription(
        providerId: widget.session.providerId,
        subscriptionId: subId,
      );
      if (!mounted) return;
      setState(() {
        items.removeWhere((e) => e['id']?.toString() == subId);
      });
      showPartnerNotice(context, 'Activated pass (${rupee(amountInr)}) for $customerName.');
      await _loadPending();
    } catch (e) {
      if (mounted) {
        showPartnerNotice(context, ProviderApiService.friendlyError(e, action: 'approve payment'), isError: true);
      }
    } finally {
      if (mounted) setState(() => _busyIds.remove(subId));
    }
  }

  Future<void> _reject(String subId, String customerName) async {
    if (_busyIds.contains(subId)) return;
    final reasonController = TextEditingController(text: 'Cash payment not received at counter.');
    const quickReasons = [
      'Cash payment not received at counter.',
      'Wrong cash amount.',
      'Duplicate request submitted.',
    ];
    final selectedReason = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      backgroundColor: context.card,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => SafeArea(
          child: Padding(
            padding: EdgeInsets.fromLTRB(20, 14, 20, MediaQuery.of(ctx).viewInsets.bottom + 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Center(
                  child: Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(color: ctx.stroke, borderRadius: BorderRadius.circular(99)),
                  ),
                ),
                const SizedBox(height: 14),
                Text('Decline Request · $customerName', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: quickReasons.map((r) {
                    final active = reasonController.text.trim() == r;
                    return ChoiceChip(
                      label: Text(r, style: TextStyle(fontSize: 12, color: active ? ctx.redInk : ctx.ink)),
                      selected: active,
                      selectedColor: ctx.redSoft,
                      backgroundColor: ctx.card,
                      onSelected: (_) => setSheetState(() => reasonController.text = r),
                    );
                  }).toList(),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: reasonController,
                  decoration: const InputDecoration(hintText: 'Reason for customer'),
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(
                      child: PartnerActionButton(
                        label: 'Cancel',
                        secondary: true,
                        height: 44,
                        onPressed: () => Navigator.pop(ctx),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      flex: 2,
                      child: PartnerActionButton(
                        label: 'Decline Request',
                        color: ThaliColors.red,
                        height: 44,
                        onPressed: () => Navigator.pop(ctx, reasonController.text.trim()),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
    if (selectedReason == null) return;
    setState(() => _busyIds.add(subId));
    try {
      await ProviderApiService.rejectSubscription(
        providerId: widget.session.providerId,
        subscriptionId: subId,
        reason: selectedReason,
      );
      if (!mounted) return;
      setState(() {
        items.removeWhere((e) => e['id']?.toString() == subId);
      });
      showPartnerNotice(context, 'Declined $customerName\'s request.');
      await _loadPending();
    } catch (e) {
      if (mounted) {
        showPartnerNotice(context, ProviderApiService.friendlyError(e, action: 'decline payment'), isError: true);
      }
    } finally {
      if (mounted) setState(() => _busyIds.remove(subId));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: context.scaffold,
      appBar: AppBar(
        leading: widget.onBack != null
            ? IconButton(icon: const Icon(Icons.chevron_left_rounded, size: 26), onPressed: widget.onBack)
            : null,
        title: const Text('Counter Cash Approvals'),
      ),
      body: RefreshIndicator(
        onRefresh: _loadPending,
        color: ThaliColors.primary,
        child: loading
            ? const PartnerSkeletonList(itemCount: 3, cardHeight: 112)
            : error != null
                ? ListView(
                    physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
                    padding: const EdgeInsets.all(24),
                    children: [
                      const SizedBox(height: 24),
                      CardSurface(
                        padding: const EdgeInsets.all(18),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(error!, textAlign: TextAlign.center, style: const TextStyle(color: ThaliColors.red)),
                            const SizedBox(height: 12),
                            PartnerActionButton(label: 'Retry', height: 42, onPressed: _loadPending),
                          ],
                        ),
                      ),
                    ],
                  )
                : items.isEmpty
                    ? ListView(
                        physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
                        padding: const EdgeInsets.all(24),
                        children: [
                          const SizedBox(height: 48),
                          CardSurface(
                            padding: const EdgeInsets.all(24),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(Icons.verified_outlined, size: 46, color: ThaliColors.green),
                                const SizedBox(height: 12),
                                Text('All Caught Up', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: context.ink)),
                                const SizedBox(height: 6),
                                Text(
                                  'No pending counter cash subscriptions await approval right now.',
                                  textAlign: TextAlign.center,
                                  style: TextStyle(color: context.muted, fontSize: 13),
                                ),
                              ],
                            ),
                          ),
                        ],
                      )
                    : ListView.separated(
                        physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
                        padding: const EdgeInsets.all(16),
                        itemCount: items.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 10),
                        itemBuilder: (_, i) {
                          final item = items[i];
                          final name = item['customer_name']?.toString() ?? 'Subscriber';
                          final phone = item['customer_phone']?.toString() ?? '';
                          final plan = item['plan_name']?.toString() ?? 'Plan';
                          final pricePaise = ((item['price_paise'] ?? item['price_paid_paise']) as num?)?.toInt() ?? 0;
                          final displayPriceInr = pricePaise > 0 ? pricePaise ~/ 100 : ((item['price_inr'] as num?)?.toInt() ?? 0);
                          final subId = item['id']?.toString() ?? '';
                          final isBusy = _busyIds.contains(subId);
                          final isUpgrade = item['upgrade_from_subscription_id'] != null ||
                              item['upgrade_details'] != null;

                          return CardSurface(
                            padding: const EdgeInsets.all(15),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(name, style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: context.ink)),
                                          if (phone.isNotEmpty)
                                            Text(phone, style: TextStyle(fontSize: 12, color: context.muted)),
                                        ],
                                      ),
                                    ),
                                    Text(rupee(displayPriceInr), style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: ThaliColors.primary)),
                                  ],
                                ),
                                const SizedBox(height: 10),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                  decoration: BoxDecoration(
                                    color: isUpgrade ? context.primarySoft : context.amberSoft,
                                    borderRadius: BorderRadius.circular(8),
                                    border: Border.all(color: isUpgrade ? ThaliColors.primary : context.amberBorder),
                                  ),
                                  child: Text(
                                    '$plan · ${isUpgrade ? 'Plan Upgrade' : 'Pending Counter Cash'}',
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700,
                                      color: isUpgrade ? ThaliColors.primary : context.amberInk,
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 14),
                                Row(
                                  children: [
                                    Expanded(
                                      child: PartnerActionButton(
                                        label: 'Decline',
                                        secondary: true,
                                        color: ThaliColors.red,
                                        height: 42,
                                        onPressed: isBusy ? null : () => _reject(subId, name),
                                      ),
                                    ),
                                    const SizedBox(width: 10),
                                    Expanded(
                                      flex: 2,
                                      child: PartnerActionButton(
                                        label: isBusy ? 'Activating...' : 'Approve in 1 Tap',
                                        loading: isBusy,
                                        color: ThaliColors.green,
                                        height: 42,
                                        onPressed: isBusy ? null : () => _approve(subId, name, displayPriceInr),
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          );
                        },
                      ),
                    ),
    );
  }
}
