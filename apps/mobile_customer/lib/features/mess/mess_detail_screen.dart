import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/models/mess_models.dart';
import '../../core/repositories/mess_repository.dart';
import '../../core/state/app_state.dart';
import '../../core/theme/thali_semantic_colors.dart';
import '../../core/theme/thali_theme.dart';
import '../../core/widgets/app_state_scope.dart';
import '../../core/widgets/mess_widgets.dart';
import '../chat/customer_chat_screen.dart';
import '../checkout/create_subscription_screen.dart';
import '../plans/plan_upgrade_sheet.dart';

class MessDetailScreen extends StatefulWidget {
  const MessDetailScreen({super.key, required this.provider});
  final MessProvider provider;

  @override
  State<MessDetailScreen> createState() => _MessDetailScreenState();
}

class _MessDetailScreenState extends State<MessDetailScreen> with SingleTickerProviderStateMixin {
  late TabController _tabController;
  late MessProvider _provider;
  ReviewSummaryData? _reviews;
  bool _loadingReviews = false;
  String _selectedDay = 'Daily';
  final Set<String> _expandedSlots = {'breakfast', 'lunch', 'dinner'};

  static const _days = ['Daily', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  static String _todayWeekdayName() {
    const map = {
      1: 'Monday',
      2: 'Tuesday',
      3: 'Wednesday',
      4: 'Thursday',
      5: 'Friday',
      6: 'Saturday',
      7: 'Sunday',
    };
    return map[DateTime.now().weekday] ?? 'Daily';
  }

  static String _todayBannerLabel() {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    final now = DateTime.now();
    return "${_todayWeekdayName().toUpperCase()}, ${now.day} ${months[now.month - 1].toUpperCase()}";
  }

  @override
  void initState() {
    super.initState();
    _provider = widget.provider;
    _selectedDay = _todayWeekdayName();
    _tabController = TabController(length: 4, vsync: this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      AppStateScope.of(context).setSelectedProvider(_provider.id);
      _refreshLiveProvider();
      _loadReviews();
    });
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _refreshLiveProvider() async {
    final live = await AppStateScope.of(context).repository.fetchLiveProvider(_provider.id, day: _selectedDay);
    if (live != null && mounted) {
      setState(() => _provider = live);
    }
  }

  Future<void> _loadReviews() async {
    setState(() => _loadingReviews = true);
    try {
      final rev = await AppStateScope.of(context).repository.fetchMessReviews(_provider.id);
      if (mounted) setState(() => _reviews = rev);
    } finally {
      if (mounted) setState(() => _loadingReviews = false);
    }
  }

  void _openCustomizeSheet(MealSlot slot, {int? fallbackPriceInr}) {
    final appState = AppStateScope.of(context);
    final existing = appState.mealCart[slot.id];
    final extras = slot.items.where((i) => i.kind == FoodItemKind.addOn).toList();
    final specials = slot.items.where((i) => i.kind == FoodItemKind.special).toList();
    final chosen = <MenuItem, int>{if (existing != null) ...existing.addOns};
    int qty = existing?.quantity ?? 1;
    final basePrice = (slot.startingPrice != null && slot.startingPrice! > 0)
        ? slot.startingPrice!
        : ((fallbackPriceInr != null && fallbackPriceInr > 0) ? fallbackPriceInr : 0);

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: context.card,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          final addOnSum = chosen.entries.fold<int>(0, (s, e) => s + e.key.price * e.value);
          final unitTotal = basePrice + addOnSum;

          return SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 14, 20, 20),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(child: Container(width: 40, height: 4, decoration: BoxDecoration(color: ctx.stroke, borderRadius: BorderRadius.circular(99)))),
                  const SizedBox(height: 14),
                  Text(slot.name, style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: ctx.ink)),
                  const SizedBox(height: 4),
                  Text(slot.menuSummary, style: TextStyle(fontSize: 12.5, color: ctx.muted)),
                  const SizedBox(height: 14),
                  if (extras.isNotEmpty) ...[
                    const Divider(),
                    const SizedBox(height: 10),
                    Text('Customize Your Meal', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: ctx.ink)),
                    Text('Add extra items to your meal', style: TextStyle(fontSize: 12, color: ctx.muted)),
                    const SizedBox(height: 8),
                    for (final item in extras)
                      CheckboxListTile(
                        dense: true,
                        contentPadding: EdgeInsets.zero,
                        activeColor: ThaliColors.primary,
                        value: (chosen[item] ?? 0) > 0,
                        title: Text(item.name, style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: ctx.ink)),
                        secondary: Text(item.priceLabel, style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: ctx.ink)),
                        onChanged: (v) => setModalState(() {
                          if (v == true) {
                            chosen[item] = 1;
                          } else {
                            chosen.remove(item);
                          }
                        }),
                      ),
                  ],
                  if (specials.isNotEmpty) ...[
                    const Divider(),
                    const SizedBox(height: 10),
                    Text('Specials', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: ctx.ink)),
                    Text('Add something extra to meal', style: TextStyle(fontSize: 12, color: ctx.muted)),
                    const SizedBox(height: 8),
                    for (final item in specials)
                      CheckboxListTile(
                        dense: true,
                        contentPadding: EdgeInsets.zero,
                        activeColor: ThaliColors.primary,
                        value: (chosen[item] ?? 0) > 0,
                        title: Text(item.name, style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: ctx.ink)),
                        secondary: Text(item.priceLabel, style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: ctx.ink)),
                        onChanged: (v) => setModalState(() {
                          if (v == true) {
                            chosen[item] = 1;
                          } else {
                            chosen.remove(item);
                          }
                        }),
                      ),
                  ],
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      Container(
                        decoration: BoxDecoration(
                          border: Border.all(color: ctx.stroke),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Row(
                          children: [
                            IconButton(
                              onPressed: qty > 1 ? () => setModalState(() => qty--) : null,
                              icon: const Icon(Icons.remove_rounded, size: 18),
                            ),
                            Text('$qty', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                            IconButton(
                              onPressed: () => setModalState(() => qty++),
                              icon: const Icon(Icons.add_rounded, size: 18, color: ThaliColors.primary),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: MessActionButton(
                          label: unitTotal > 0 ? 'Add ${slot.name.toLowerCase()} · ₹${unitTotal * qty}' : 'Select Plan to Unlock',
                          onPressed: () {
                            if (unitTotal <= 0) {
                              Navigator.pop(ctx);
                              Navigator.push(
                                context,
                                messRoute(CreateSubscriptionScreen(provider: _provider, forceSubscriptionMode: true)),
                              );
                              return;
                            }
                            appState.setMealSelection(CartMealSelection(
                              slotId: slot.id,
                              slotLabel: slot.name,
                              basePrice: basePrice,
                              quantity: qty,
                              addOns: chosen,
                              preferredWindow: slot.timeLabel,
                            ));
                            Navigator.pop(ctx);
                          },
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  void _openWriteReviewSheet() {
    final appState = AppStateScope.of(context);
    final textCtrl = TextEditingController();
    int rating = 5;
    final selectedTags = <String>{};
    const allTags = ['Homestyle Food', 'Timely Delivery', 'Good Hygiene', 'Value for Money'];
    bool submitting = false;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: context.card,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => SafeArea(
          child: Padding(
            padding: EdgeInsets.fromLTRB(20, 16, 20, MediaQuery.of(ctx).viewInsets.bottom + 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text('Write a Verified Review', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: ctx.ink)),
                const SizedBox(height: 12),
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: List.generate(5, (i) {
                    return IconButton(
                      onPressed: () => setModalState(() => rating = i + 1),
                      icon: Icon(
                        i < rating ? Icons.star_rounded : Icons.star_border_rounded,
                        color: ThaliColors.amber,
                        size: 32,
                      ),
                    );
                  }),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (final tag in allTags)
                      FilterChip(
                        label: Text(tag, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                        selected: selectedTags.contains(tag),
                        selectedColor: ctx.primarySoft,
                        checkmarkColor: ThaliColors.primary,
                        onSelected: (v) => setModalState(() {
                          if (v) {
                            selectedTags.add(tag);
                          } else {
                            selectedTags.remove(tag);
                          }
                        }),
                      ),
                  ],
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: textCtrl,
                  maxLines: 3,
                  decoration: const InputDecoration(hintText: 'Share how the food, packaging & timing were...'),
                ),
                const SizedBox(height: 14),
                MessActionButton(
                  label: 'Submit Review',
                  loading: submitting,
                  onPressed: () async {
                    setModalState(() => submitting = true);
                    try {
                      await appState.repository.submitMessReview(
                        providerId: _provider.id,
                        customerId: appState.customerId,
                        customerName: appState.customerName.isEmpty ? 'Customer' : appState.customerName,
                        rating: rating,
                        reviewText: textCtrl.text,
                        tags: selectedTags.toList(),
                      );
                      if (ctx.mounted) Navigator.pop(ctx);
                      await _loadReviews();
                    } catch (e) {
                      if (ctx.mounted) {
                        ScaffoldMessenger.of(ctx).showSnackBar(
                          SnackBar(content: Text(friendlyCustomerError(e, action: 'submit review'))),
                        );
                      }
                    } finally {
                      if (ctx.mounted) setModalState(() => submitting = false);
                    }
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final appState = AppStateScope.of(context);
    final cartCount = appState.mealCartCount;

    return Scaffold(
      backgroundColor: context.scaffold,
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.chevron_left_rounded, size: 26),
          onPressed: () => Navigator.maybePop(context),
        ),
        title: Text(_provider.name),
        actions: [
          if (AppStateScope.of(context).supportWhatsapp.trim().isNotEmpty || (_provider.publicPhone ?? '').trim().isNotEmpty)
            Builder(
              builder: (bCtx) {
                final phone = (_provider.publicPhone ?? '').trim();
                final wa = phone.isNotEmpty
                    ? AppState.buildWhatsAppUri(
                        phone,
                        message: 'Hi ${_provider.name}, I found your kitchen on Thali and wanted to enquire about today\'s meals.',
                      )
                    : null;
                if (wa == null) return const SizedBox.shrink();
                return IconButton(
                  tooltip: 'Chat on WhatsApp',
                  icon: const Icon(Icons.chat_rounded, size: 20, color: Color(0xFF25D366)),
                  onPressed: () => launchUrl(wa, mode: LaunchMode.externalApplication),
                );
              },
            ),
          IconButton(
            tooltip: 'In-App Message',
            icon: const Icon(Icons.chat_bubble_outline_rounded, size: 20),
            onPressed: () => Navigator.push(context, messRoute(CustomerChatScreen(providerId: _provider.id, providerName: _provider.name))),
          ),
        ],
      ),
      body: Stack(
        children: [
          NestedScrollView(
            headerSliverBuilder: (context, _) => [
              SliverToBoxAdapter(
                child: Container(
                  color: context.card,
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 14),
                  child: Column(
                    children: [
                      MessCoverVisual(
                        imageUrl: _provider.coverPath,
                        height: 155,
                        radius: 14,
                        closed: !_provider.isOpen,
                      ),
                      const SizedBox(height: 12),
                      Text(_provider.name, style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: context.ink)),
                      const SizedBox(height: 3),
                      Text(
                        _provider.mealSlots.isEmpty ? 'Daily Mess' : _provider.mealSlots.map((s) => s.name).join(' · '),
                        style: TextStyle(fontSize: 12.5, color: context.muted, fontWeight: FontWeight.w600),
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          _KpiTile(
                            icon: Icons.star_rounded,
                            iconColor: _provider.rating != null ? ThaliColors.amber : context.muted,
                            value: _provider.rating != null ? '${_provider.rating!.toStringAsFixed(1)} (${_provider.totalReviews})' : 'New',
                            label: 'Rating',
                          ),
                          const SizedBox(width: 8),
                          _KpiTile(
                            icon: Icons.location_on_outlined,
                            value: _provider.distanceKm != null ? _provider.distanceLabel : _provider.area,
                            label: _provider.distanceKm != null ? 'Distance' : 'Area',
                          ),
                          const SizedBox(width: 8),
                          _KpiTile(
                            icon: Icons.sell_outlined,
                            value: _provider.startingMealPrice != null ? '₹${_provider.startingMealPrice}/meal' : '${_provider.plans.length} Plans',
                            label: 'Pricing',
                          ),
                          const SizedBox(width: 8),
                          _KpiTile(
                            icon: Icons.eco_outlined,
                            iconColor: ThaliColors.green,
                            value: _provider.dietarySummary,
                            label: 'Food Type',
                          ),
                        ],
                      ),
                      if (!_provider.isOpen) ...[
                        const SizedBox(height: 12),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                          decoration: BoxDecoration(
                            color: const Color(0xFF141416),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: const Color(0xFF27272A)),
                          ),
                          child: const Row(
                            children: [
                              Icon(Icons.lock_outline_rounded, size: 17, color: Colors.white),
                              SizedBox(width: 10),
                              Expanded(
                                child: Text(
                                  'Kitchen is closed today',
                                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Colors.white),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
              SliverPersistentHeader(
                pinned: true,
                delegate: _SliverTabDelegate(
                  TabBar(
                    controller: _tabController,
                    indicatorColor: ThaliColors.primary,
                    indicatorWeight: 2.5,
                    labelColor: context.ink,
                    unselectedLabelColor: context.muted,
                    labelStyle: const TextStyle(fontFamily: 'Urbanist', fontSize: 13.5, fontWeight: FontWeight.w700),
                    tabs: const [
                      Tab(text: 'Order'),
                      Tab(text: 'Menu'),
                      Tab(text: 'About'),
                      Tab(text: 'Review'),
                    ],
                  ),
                ),
              ),
            ],
            body: TabBarView(
              controller: _tabController,
              children: [
                _buildOrderTab(appState),
                _buildMenuTab(),
                _buildAboutTab(),
                _buildReviewTab(),
              ],
            ),
          ),
          if (cartCount > 0 || _provider.plans.isNotEmpty)
            Positioned(
              left: 16,
              right: 16,
              bottom: 14,
              child: SafeArea(
                top: false,
                child: Builder(
                  builder: (_) {
                    final paidCartEntries = appState.mealCart.values.where((e) => e.total > 0).toList();
                    final paidCartCount = paidCartEntries.fold<int>(0, (s, e) => s + e.quantity);
                    final cartTotal = paidCartEntries.fold<int>(0, (s, e) => s + e.total);
                    final hasPaidSingleOrder = paidCartCount > 0 && cartTotal > 0;
                    final activePass = appState.activeSubscriptionForProvider(_provider.id);
                    final renewalWindow = activePass != null && activePass.exactDaysRemaining <= 5;
                    final eligiblePlans = (activePass != null && !renewalWindow)
                        ? _provider.plans.where((p) => p.price > activePass.priceInr).toList()
                        : _provider.plans;
                    final cheapestPlanPrice = eligiblePlans.isNotEmpty
                        ? eligiblePlans.map((p) => p.price).reduce((a, b) => a < b ? a : b)
                        : null;
                    if (!hasPaidSingleOrder && activePass != null && !renewalWindow && eligiblePlans.isEmpty) {
                      return GestureDetector(
                        onTap: () => _tabController.animateTo(1),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
                          decoration: BoxDecoration(
                            color: ThaliColors.ink,
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: Row(
                            children: [
                              Text(
                                'Active Pass · ${activePass.exactDaysRemaining}d Left',
                                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: Colors.white),
                              ),
                              const Spacer(),
                              const Text('Today\'s Menu', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: Colors.white)),
                              const SizedBox(width: 4),
                              const Icon(Icons.chevron_right_rounded, size: 20, color: Colors.white),
                            ],
                          ),
                        ),
                      );
                    }
                    return GestureDetector(
                      onTap: () {
                        if (!hasPaidSingleOrder && activePass != null && !renewalWindow) {
                          PlanUpgradeSheet.show(context, activePass);
                          return;
                        }
                        Navigator.push(
                          context,
                          messRoute(
                            CreateSubscriptionScreen(
                              provider: _provider,
                              forceSubscriptionMode: !hasPaidSingleOrder,
                            ),
                          ),
                        );
                      },
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
                        decoration: BoxDecoration(
                          color: ThaliColors.primary,
                          borderRadius: BorderRadius.circular(14),
                          boxShadow: const [BoxShadow(color: Color(0x33E95F35), blurRadius: 16, offset: Offset(0, 6))],
                        ),
                        child: Row(
                          children: [
                            Expanded(
                              child: Text(
                                hasPaidSingleOrder
                                    ? '$paidCartCount Meal${paidCartCount == 1 ? '' : 's'} Today · ₹$cartTotal'
                                    : (activePass != null && !renewalWindow)
                                        ? 'Active Pass (${activePass.exactDaysRemaining}d) · Higher Tier Available'
                                        : (cheapestPlanPrice != null
                                            ? 'Early & Premium Passes · From ₹$cheapestPlanPrice'
                                            : 'Early & Premium Passes'),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: Colors.white),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Text(
                              hasPaidSingleOrder
                                  ? 'Order Today'
                                  : (activePass != null && !renewalWindow)
                                      ? 'Upgrade Pass'
                                      : renewalWindow
                                          ? 'Renew Cycle'
                                          : 'Choose Pass',
                              style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: Colors.white),
                            ),
                            const SizedBox(width: 4),
                            const Icon(Icons.chevron_right_rounded, size: 20, color: Colors.white),
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),
            ),
        ],
      ),
    );
  }

  Future<void> _refreshAll() async {
    await Future.wait([
      _refreshLiveProvider(),
      _loadReviews(),
    ]);
  }

  Widget _buildOrderTab(appState) {
    if (_provider.mealSlots.isEmpty && _provider.plans.isEmpty) {
      return RefreshIndicator(
        color: ThaliColors.primary,
        onRefresh: _refreshAll,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
          padding: const EdgeInsets.all(24),
          children: [
            const SizedBox(height: 40),
            Center(child: Text('No meal slots configured by this kitchen yet.', style: TextStyle(color: context.muted))),
          ],
        ),
      );
    }

    final singleRefInr = _provider.startingMealPrice ?? 80;
    final allPlans = List<MealPlan>.from(_provider.plans)
      ..sort((a, b) => a.price.compareTo(b.price));
    final activePass = appState.activeSubscriptionForProvider(_provider.id);
    final renewalWindow = activePass != null && activePass.exactDaysRemaining <= 5;
    final plans = (activePass != null && !renewalWindow)
        ? allPlans.where((p) => p.price > activePass.priceInr).toList()
        : allPlans;

    return RefreshIndicator(
      color: ThaliColors.primary,
      onRefresh: _refreshAll,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 108),
        children: [
          // Today's Day Menu Banner
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
            decoration: BoxDecoration(
              color: context.primarySoft,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: ThaliColors.primary.withValues(alpha: 0.28)),
            ),
            child: Row(
              children: [
                const Icon(Icons.today_rounded, size: 18, color: ThaliColors.primary),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        "TODAY'S MENU · ${_todayBannerLabel()}",
                        style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: ThaliColors.primary, letterSpacing: 0.4),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'Order only today\'s plate (e.g. just Lunch) with Add + — no monthly subscription required.',
                        style: TextStyle(fontSize: 11.5, color: context.body, fontWeight: FontWeight.w600),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),

          // Today's Slots
          for (final slot in _provider.mealSlots) ...[
            Builder(builder: (_) {
              final expanded = _expandedSlots.contains(slot.id);
              final cartItem = appState.mealCart[slot.id];
              final hasExtras = slot.items.any((x) => x.kind != FoodItemKind.included);
              final planPerDay = plans.isNotEmpty ? (plans.first.effectivePerMealInr ?? 0) : 0;
              final priceDisplay = (slot.startingPrice != null && slot.startingPrice! > 0)
                  ? slot.startingPrice
                  : (_provider.startingMealPrice != null && _provider.startingMealPrice! > 0
                      ? _provider.startingMealPrice
                      : (planPerDay >= 10 ? planPerDay : null));

              return Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: CardSurface(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      InkWell(
                        onTap: () => setState(() {
                          if (expanded) {
                            _expandedSlots.remove(slot.id);
                          } else {
                            _expandedSlots.add(slot.id);
                          }
                        }),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Text(slot.name, style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: context.ink)),
                                      if (!slot.enabled) ...[
                                        const SizedBox(width: 8),
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                          decoration: BoxDecoration(color: context.subtle, borderRadius: BorderRadius.circular(6)),
                                          child: Text('Closed', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: context.muted)),
                                        ),
                                      ],
                                    ],
                                  ),
                                  Text(
                                    '${_provider.supportsDelivery ? 'Delivers' : 'Pickup'} between ${slot.timeLabel}',
                                    style: TextStyle(fontSize: 11.5, color: context.muted),
                                  ),
                                ],
                              ),
                            ),
                            Icon(expanded ? Icons.keyboard_arrow_up_rounded : Icons.keyboard_arrow_down_rounded, color: context.ink),
                          ],
                        ),
                      ),
                      if (expanded) ...[
                        const SizedBox(height: 10),
                        const Divider(),
                        const SizedBox(height: 10),
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      VegIndicator(isVeg: !_provider.dietaryTypes.contains('non_vegetarian')),
                                      const SizedBox(width: 6),
                                      Text("${_todayWeekdayName().substring(0, 3)}'s ${slot.name}", style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: context.ink)),
                                    ],
                                  ),
                                  const SizedBox(height: 4),
                                  Text(slot.menuSummary, style: TextStyle(fontSize: 12.5, color: context.body)),
                                  const SizedBox(height: 6),
                                  if (priceDisplay != null)
                                    Text(
                                      '₹$priceDisplay / plate today',
                                      style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: context.ink),
                                    )
                                  else
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                      decoration: BoxDecoration(
                                        color: context.amberSoft,
                                        borderRadius: BorderRadius.circular(6),
                                        border: Border.all(color: context.amberBorder),
                                      ),
                                      child: Text(
                                        'Included in Early & Premium Passes',
                                        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: context.amberInk),
                                      ),
                                    ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 10),
                            Column(
                              children: [
                                if (priceDisplay == null)
                                  InkWell(
                                    onTap: () => Navigator.push(
                                      context,
                                      messRoute(CreateSubscriptionScreen(provider: _provider, forceSubscriptionMode: true)),
                                    ),
                                    borderRadius: BorderRadius.circular(10),
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                                      decoration: BoxDecoration(
                                        color: context.primarySoft,
                                        borderRadius: BorderRadius.circular(10),
                                        border: Border.all(color: ThaliColors.primary),
                                      ),
                                      child: const Text('Pass Only', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: ThaliColors.primary)),
                                    ),
                                  )
                                else if (cartItem == null)
                                  InkWell(
                                    onTap: () {
                                      if (hasExtras) {
                                        _openCustomizeSheet(slot, fallbackPriceInr: priceDisplay);
                                      } else {
                                        appState.setMealSelection(CartMealSelection(
                                          slotId: slot.id,
                                          slotLabel: slot.name,
                                          basePrice: priceDisplay,
                                          quantity: 1,
                                          addOns: const {},
                                          preferredWindow: slot.timeLabel,
                                        ));
                                      }
                                    },
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                                      decoration: BoxDecoration(color: ThaliColors.primary, borderRadius: BorderRadius.circular(10)),
                                      child: const Text('Add +', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Colors.white)),
                                    ),
                                  )
                                else
                                  Container(
                                    decoration: BoxDecoration(
                                      color: context.primarySoft,
                                      border: Border.all(color: ThaliColors.primary),
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        InkWell(
                                          onTap: () => appState.adjustMealQuantity(slot.id, -1),
                                          child: const Padding(padding: EdgeInsets.all(6), child: Icon(Icons.remove_rounded, size: 16, color: ThaliColors.primary)),
                                        ),
                                        Padding(
                                          padding: const EdgeInsets.symmetric(horizontal: 6),
                                          child: Text('${cartItem.quantity}', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: ThaliColors.primary)),
                                        ),
                                        InkWell(
                                          onTap: () => appState.adjustMealQuantity(slot.id, 1),
                                          child: const Padding(padding: EdgeInsets.all(6), child: Icon(Icons.add_rounded, size: 16, color: ThaliColors.primary)),
                                        ),
                                      ],
                                    ),
                                  ),
                                if (hasExtras && priceDisplay != null)
                                  GestureDetector(
                                    onTap: () => _openCustomizeSheet(slot, fallbackPriceInr: priceDisplay),
                                    child: const Padding(
                                      padding: EdgeInsets.only(top: 4),
                                      child: Text('Customisable', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w600, color: ThaliColors.primary)),
                                    ),
                                  ),
                              ],
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
              );
            }),
          ],

          // Smart Plans Conversion Section
          if (activePass != null || allPlans.isNotEmpty) ...[
            const SizedBox(height: 14),
            if (activePass != null) ...[
              CardSurface(
                color: context.greenSoft,
                borderColor: context.greenBorder,
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: ThaliColors.green,
                            borderRadius: BorderRadius.circular(99),
                          ),
                          child: Text(
                            renewalWindow ? 'EXPIRING SOON · ${activePass.exactDaysRemaining}D' : 'ACTIVE PASS COVERED',
                            style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: Colors.white),
                          ),
                        ),
                        const Spacer(),
                        Text(
                          '${activePass.exactDaysRemaining} days left',
                          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: context.greenInk),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      '${activePass.planName} · ₹${activePass.priceInr}',
                      style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: context.ink),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      renewalWindow
                          ? 'Renew cleanly for the next cycle or add extra single plates anytime.'
                          : plans.isNotEmpty
                              ? 'Equal monthly tiers are hidden while covered. Upgrade with pro-rata credit or add single plates above.'
                              : 'You hold the top monthly tier here. Order an extra plate above anytime.',
                      style: TextStyle(fontSize: 12, color: context.body, height: 1.35),
                    ),
                    if (!renewalWindow && plans.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      MessActionButton(
                        label: 'Upgrade Plan (Pro-Rata Credit)',
                        height: 40,
                        onPressed: () => PlanUpgradeSheet.show(context, activePass),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 12),
            ],
            if (plans.isNotEmpty) ...[
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          activePass != null && !renewalWindow
                              ? 'Upgrade to a Higher Pass'
                              : renewalWindow
                                  ? 'Schedule Next-Cycle Renewal'
                                  : 'Early & Premium Meal Passes',
                          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: context.ink),
                        ),
                        Text(
                          activePass != null && !renewalWindow
                              ? 'Instant pro-rata credit applied for unused days'
                              : renewalWindow
                                  ? 'Starts automatically after your current pass ends'
                                  : 'Skip daily checkout & unlock lower per-meal pricing',
                          style: TextStyle(fontSize: 12, color: context.muted),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              for (final plan in plans)
                Builder(builder: (_) {
                  final isPremium = plan.type == SubscriptionType.mealTracker;
                  final perMeal = plan.effectivePerMealInr;
                  final savesPerMeal = (perMeal != null && singleRefInr > perMeal) ? (singleRefInr - perMeal) : 0;

                  return Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: CardSurface(
                      onTap: () {
                        if (activePass != null && !renewalWindow) {
                          PlanUpgradeSheet.show(context, activePass);
                          return;
                        }
                        Navigator.push(
                          context,
                          messRoute(
                            CreateSubscriptionScreen(
                              provider: _provider,
                              forceSubscriptionMode: true,
                              initialPlan: plan,
                            ),
                          ),
                        );
                      },
                      borderColor: isPremium ? context.amberBorder : context.stroke,
                      padding: const EdgeInsets.all(14),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Wrap(
                                  spacing: 6,
                                  runSpacing: 4,
                                  crossAxisAlignment: WrapCrossAlignment.center,
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                      decoration: BoxDecoration(
                                        color: isPremium ? context.amberSoft : context.primarySoft,
                                        borderRadius: BorderRadius.circular(6),
                                      ),
                                      child: Text(
                                        (activePass != null && !renewalWindow)
                                            ? 'PRO-RATA UPGRADE'
                                            : renewalWindow
                                                ? 'NEXT CYCLE'
                                                : plan.tierDisplayName.toUpperCase(),
                                        style: TextStyle(
                                          fontSize: 10,
                                          fontWeight: FontWeight.w800,
                                          color: isPremium ? context.amberInk : ThaliColors.primary,
                                        ),
                                      ),
                                    ),
                                    if (savesPerMeal > 0)
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                                        decoration: BoxDecoration(
                                          color: context.greenSoft,
                                          borderRadius: BorderRadius.circular(6),
                                        ),
                                        child: Text(
                                          'Save ₹$savesPerMeal/meal',
                                          style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: context.greenInk),
                                        ),
                                      ),
                                  ],
                                ),
                                const SizedBox(height: 6),
                                Text(plan.name, style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: context.ink)),
                                const SizedBox(height: 2),
                                Text(
                                  '${plan.durationLabel}${plan.includedMeals != null ? ' · ${plan.includedMeals} meals rollover' : ' · Daily schedule'} · ${plan.tierTagline}',
                                  style: TextStyle(fontSize: 12, color: context.muted),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 10),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Text('₹${plan.price}', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: ThaliColors.primary)),
                              if (perMeal != null)
                                Text('~₹$perMeal/meal', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: context.muted)),
                              const SizedBox(height: 6),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                                decoration: BoxDecoration(color: context.isDark ? ThaliColors.primary : ThaliColors.ink, borderRadius: BorderRadius.circular(8)),
                                child: Text(
                                  (activePass != null && !renewalWindow)
                                      ? 'Upgrade >'
                                      : renewalWindow
                                          ? 'Renew >'
                                          : 'Select >',
                                  style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Colors.white),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  );
                }),
            ],
          ],
        ],
      ),
    );
  }

  Widget _buildMenuTab() {
    return RefreshIndicator(
      color: ThaliColors.primary,
      onRefresh: _refreshAll,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 92),
      children: [
        SizedBox(
          height: 54,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            itemCount: _days.length,
            separatorBuilder: (_, __) => const SizedBox(width: 8),
            itemBuilder: (_, i) {
              final d = _days[i];
              final sel = d == _selectedDay;
              return InkWell(
                onTap: () {
                  setState(() => _selectedDay = d);
                  _refreshLiveProvider();
                },
                borderRadius: BorderRadius.circular(10),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                  decoration: BoxDecoration(
                    color: sel ? ThaliColors.primary : context.card,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: sel ? ThaliColors.primary : context.stroke),
                  ),
                  alignment: Alignment.center,
                  child: Text(
                    d == 'Daily' ? 'All Days' : d.substring(0, 3),
                    style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: sel ? Colors.white : context.ink),
                  ),
                ),
              );
            },
          ),
        ),
        const SizedBox(height: 16),
        Text("Today's Menu", style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: context.ink)),
        const SizedBox(height: 10),
        if (_provider.mealSlots.isEmpty)
          Text('Menu not published yet.', style: TextStyle(color: context.muted))
        else
          for (final slot in _provider.mealSlots)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: CardSurface(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(slot.name, style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: context.ink)),
                    const SizedBox(height: 2),
                    Text('Served between ${slot.timeLabel}', style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: ThaliColors.primary)),
                    const SizedBox(height: 8),
                    if (slot.items.where((x) => x.kind == FoodItemKind.included).isEmpty)
                      Text(slot.menuSummary, style: TextStyle(fontSize: 13, color: context.body))
                    else
                      for (final it in slot.items.where((x) => x.kind == FoodItemKind.included))
                        Padding(
                          padding: const EdgeInsets.only(bottom: 4),
                          child: Row(
                            children: [
                              const Icon(Icons.circle, size: 5, color: ThaliColors.primary),
                              const SizedBox(width: 8),
                              Text(it.name, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: context.body)),
                            ],
                          ),
                        ),
                  ],
                ),
              ),
            ),
      ],
      ),
    );
  }

  Widget _buildAboutTab() {
    return RefreshIndicator(
      color: ThaliColors.primary,
      onRefresh: _refreshAll,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 92),
        children: [
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 8,
            crossAxisSpacing: 8,
            childAspectRatio: 3.1,
            children: [
              _CapPill(icon: Icons.restaurant_outlined, label: _provider.supportsPickup ? 'Dine-in Available' : 'No Dine-in'),
              _CapPill(icon: Icons.shopping_bag_outlined, label: _provider.allowsTakeaway ? 'Takeaway Available' : 'No Takeaway'),
              _CapPill(icon: Icons.delivery_dining_outlined, label: _provider.supportsDelivery ? 'Self Delivery' : 'Counter Pickup Only'),
              _CapPill(icon: Icons.calendar_month_outlined, label: _provider.allowsMonthlyPlans ? 'Monthly Plans' : 'Daily Plans'),
            ],
          ),
          const SizedBox(height: 12),
          CardSurface(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Order Timings', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: context.ink)),
                const SizedBox(height: 8),
                for (final s in _provider.mealSlots)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 6),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(s.name, style: TextStyle(fontSize: 13, color: context.body)),
                        Text(
                          s.enabled ? s.timeLabel : 'Closed',
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: s.enabled ? context.ink : context.muted,
                          ),
                        ),
                      ],
                    ),
                  ),
            ],
          ),
        ),
        if (_provider.description.isNotEmpty) ...[
          const SizedBox(height: 10),
          CardSurface(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('From Mess', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: context.ink)),
                const SizedBox(height: 6),
                Text(_provider.description, style: TextStyle(fontSize: 13, height: 1.45, color: context.body)),
              ],
            ),
          ),
        ],
        const SizedBox(height: 10),
        CardSurface(
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Location', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: context.ink)),
                    const SizedBox(height: 4),
                    Text(_provider.address ?? _provider.area, style: TextStyle(fontSize: 13, color: context.body)),
                  ],
                ),
              ),
              const Icon(Icons.location_on_outlined, color: ThaliColors.primary),
            ],
          ),
        ),
        if (_provider.publicPhone != null && _provider.publicPhone!.isNotEmpty) ...[
          const SizedBox(height: 10),
          CardSurface(
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Contact Mess', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: context.ink)),
                      const SizedBox(height: 4),
                      Text(_provider.publicPhone!, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: context.body)),
                    ],
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.phone_outlined, color: ThaliColors.primary),
                  onPressed: () => launchUrl(Uri.parse('tel:${_provider.publicPhone}')),
                ),
              ],
            ),
          ),
        ],
        const SizedBox(height: 14),
        Row(
          children: [
            const ThaliLogoMark(size: 26, withWordmark: true),
            const SizedBox(width: 10),
            Expanded(child: Text('Menu details updated directly by kitchen partner', style: TextStyle(fontSize: 11.5, color: context.muted))),
          ],
        ),
      ],
      ),
    );
  }

  Widget _buildReviewTab() {
    if (_loadingReviews) {
      return RefreshIndicator(
        color: ThaliColors.primary,
        onRefresh: _refreshAll,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(16),
          children: const [ThaliListSkeleton(itemCount: 3, cardHeight: 112)],
        ),
      );
    }
    final rev = _reviews;
    final total = rev?.totalReviews ?? 0;

    return RefreshIndicator(
      color: ThaliColors.primary,
      onRefresh: _refreshAll,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 92),
      children: [
        CardSurface(
          child: Row(
            children: [
              Expanded(
                child: Column(
                  children: [
                    for (int star = 5; star >= 1; star--)
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 2),
                        child: Row(
                          children: [
                            Text('$star', style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700)),
                            const SizedBox(width: 8),
                            Expanded(
                              child: ClipRRect(
                                borderRadius: BorderRadius.circular(99),
                                child: LinearProgressIndicator(
                                  value: total > 0 ? (rev!.breakdown[star] ?? 0) / total : 0,
                                  minHeight: 6,
                                  backgroundColor: context.subtle,
                                  color: ThaliColors.primary,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(width: 18),
              Column(
                children: [
                  Text(
                    rev?.averageRating != null ? rev!.averageRating!.toStringAsFixed(1) : 'New',
                    style: TextStyle(fontSize: 28, fontWeight: FontWeight.w800, color: context.ink),
                  ),
                  Text('$total Reviews', style: TextStyle(fontSize: 11.5, color: context.muted)),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 10),
        MessActionButton(
          label: 'Write a Verified Review',
          icon: Icons.rate_review_outlined,
          secondary: true,
          height: 44,
          onPressed: _openWriteReviewSheet,
        ),
        if ((rev?.popularTags ?? []).isNotEmpty) ...[
          const SizedBox(height: 14),
          Text('Popular tags', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: context.ink)),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final t in rev!.popularTags)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(color: context.card, borderRadius: BorderRadius.circular(99), border: Border.all(color: context.stroke)),
                  child: Text(t, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: context.ink)),
                ),
            ],
          ),
        ],
        const SizedBox(height: 14),
        if (total == 0)
          CardSurface(
            padding: const EdgeInsets.all(20),
            child: Center(child: Text('No verified customer reviews yet. Be the first to review.', style: TextStyle(color: context.muted))),
          )
        else
          for (final r in rev!.reviews)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: CardSurface(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        CircleAvatar(
                          radius: 16,
                          backgroundColor: context.primarySoft,
                          child: Text((r['customer_name']?.toString() ?? 'C')[0].toUpperCase(), style: const TextStyle(fontWeight: FontWeight.w800, color: ThaliColors.primary)),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(r['customer_name']?.toString() ?? 'Customer', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: context.ink)),
                        ),
                        RatingBadge(rating: (r['rating'] as num?)?.toDouble(), compact: true),
                      ],
                    ),
                    if ((r['review_text']?.toString() ?? '').isNotEmpty) ...[
                      const SizedBox(height: 8),
                      Text(r['review_text'].toString(), style: TextStyle(fontSize: 13, color: context.body)),
                    ],
                    if ((r['partner_reply']?.toString() ?? '').isNotEmpty) ...[
                      const SizedBox(height: 8),
                      Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(color: context.subtle, borderRadius: BorderRadius.circular(8)),
                        child: Text('Kitchen reply: ${r['partner_reply']}', style: TextStyle(fontSize: 12, color: context.ink)),
                      ),
                    ],
                  ],
                ),
              ),
            ),
      ],
      ),
    );
  }
}

class _KpiTile extends StatelessWidget {
  const _KpiTile({required this.icon, required this.value, required this.label, this.iconColor});
  final IconData icon;
  final String value;
  final String label;
  final Color? iconColor;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
        decoration: BoxDecoration(color: context.card, borderRadius: BorderRadius.circular(10), border: Border.all(color: context.stroke)),
        child: Column(
          children: [
            Icon(icon, size: 16, color: iconColor ?? context.ink),
            const SizedBox(height: 3),
            Text(value, maxLines: 1, overflow: TextOverflow.ellipsis, textAlign: TextAlign.center, style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: context.ink)),
            Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 10, color: context.muted)),
          ],
        ),
      ),
    );
  }
}

class _CapPill extends StatelessWidget {
  const _CapPill({required this.icon, required this.label});
  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10),
      decoration: BoxDecoration(color: context.card, borderRadius: BorderRadius.circular(10), border: Border.all(color: context.stroke)),
      child: Row(
        children: [
          Icon(icon, size: 16, color: context.ink),
          const SizedBox(width: 7),
          Expanded(child: Text(label, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: context.ink))),
        ],
      ),
    );
  }
}

class _SliverTabDelegate extends SliverPersistentHeaderDelegate {
  _SliverTabDelegate(this.tabBar);
  final TabBar tabBar;
  @override
  double get minExtent => tabBar.preferredSize.height;
  @override
  double get maxExtent => tabBar.preferredSize.height;
  @override
  Widget build(BuildContext context, double shrinkOffset, bool overlapsContent) =>
      Container(color: context.card, child: tabBar);
  @override
  bool shouldRebuild(_SliverTabDelegate old) => false;
}
