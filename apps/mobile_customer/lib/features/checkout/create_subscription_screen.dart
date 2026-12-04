import 'package:flutter/material.dart';

import '../../core/models/mess_models.dart';
import '../../core/repositories/mess_repository.dart';
import '../../core/state/app_state.dart';
import '../../core/theme/thali_semantic_colors.dart';
import '../../core/theme/thali_theme.dart';
import '../../core/widgets/app_state_scope.dart';
import '../../core/widgets/mess_widgets.dart';
import '../setup/profile_location_setup_screen.dart';

/// Unified checkout supporting both instant Single-Meal Orders and Multi-Day Subscriptions.
class CreateSubscriptionScreen extends StatefulWidget {
  const CreateSubscriptionScreen({
    super.key,
    required this.provider,
    this.forceSubscriptionMode,
    this.initialPlan,
  });

  final MessProvider provider;
  final bool? forceSubscriptionMode;
  final MealPlan? initialPlan;

  @override
  State<CreateSubscriptionScreen> createState() => _CreateSubscriptionScreenState();
}

class _CreateSubscriptionScreenState extends State<CreateSubscriptionScreen> {
  int _stage = 0; // 0 = Configure, 1 = Review & Pay, 2 = Confirmed
  bool _modeInitialized = false;
  bool _isSubscriptionMode = true;

  MealPlan? _selectedPlan;
  final Set<int> _deliveryDays = {1, 2, 3, 4, 5, 6}; // Mon..Sat
  late DateTime _startDate = DateTime(DateTime.now().year, DateTime.now().month, DateTime.now().day);
  final Map<String, String> _preferredTimes = {
    'breakfast': '07:30 AM - 08:30 AM',
    'lunch': '12:00 PM - 01:00 PM',
    'snacks': '04:30 PM - 06:30 PM',
    'dinner': '07:30 PM - 08:30 PM',
  };

  String _packaging = 'reusable_tiffin'; // reusable_tiffin | disposable | dine_in
  String _fulfillmentMode = 'pickup'; // pickup | delivery
  int _expectedWeeklySkips = 1;
  Map<String, dynamic>? _aiRecommendation;
  bool _loadingRecommendation = false;
  final _addressController = TextEditingController();
  final _instructionsController = TextEditingController();
  final _promoController = TextEditingController();
  List<Map<String, dynamic>> _availablePromos = const [];
  String _appliedPromo = '';
  int _discountInr = 0;
  String? _promoMessage;
  bool _applyingPromo = false;

  String _optionBMethod = 'cashfree_online'; // cashfree_online | counter_cash
  bool _submitting = false;
  DateTime? _confirmedValidTill;
  String _confirmedStatus = 'active';
  int _confirmedAmountInr = 0;
  bool _confirmedWasSingleMeal = false;

  @override
  void initState() {
    super.initState();
    _fulfillmentMode = widget.provider.supportsDelivery ? 'delivery' : 'pickup';
    if (!widget.provider.supportsDelivery) {
      _packaging = 'dine_in';
    }
    if (widget.initialPlan != null) {
      _selectedPlan = widget.initialPlan;
    } else if (widget.provider.plans.isNotEmpty) {
      _selectedPlan = _pickSensibleDefaultPlan(widget.provider.plans);
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_modeInitialized) {
      _modeInitialized = true;
      final state = AppStateScope.of(context, listen: false);
      final hasPaidCart = state.mealCart.isNotEmpty && state.mealCart.values.any((e) => e.total > 0);
      if (widget.forceSubscriptionMode == true) {
        _isSubscriptionMode = true;
      } else if (hasPaidCart) {
        _isSubscriptionMode = false;
      } else {
        _isSubscriptionMode = true;
      }
      if (_isSubscriptionMode && widget.provider.plans.length > 1) {
        WidgetsBinding.instance.addPostFrameCallback((_) => _refreshRecommendation());
      }
      WidgetsBinding.instance.addPostFrameCallback((_) => _loadAvailablePromos());
    }
  }

  Future<void> _loadAvailablePromos() async {
    try {
      final list = await AppStateScope.of(context, listen: false).repository.fetchAvailablePromos(
            providerId: widget.provider.id,
            orderContext: _isSubscriptionMode ? 'plan' : 'daily',
          );
      if (mounted) {
        setState(() => _availablePromos = list);
      }
    } catch (_) {}
  }

  MealPlan _pickSensibleDefaultPlan(List<MealPlan> plans) {
    final realistic = plans.where((p) => p.price >= 30 && p.durationDays > 1).toList();
    return realistic.isNotEmpty ? realistic.first : plans.first;
  }

  List<MealPlan> _comparablePlans() {
    return widget.provider.plans.where((p) => p.price >= 30 && p.durationDays > 1).toList();
  }

  Future<void> _refreshRecommendation() async {
    final candidates = _comparablePlans();
    if (!mounted || candidates.length <= 1) return;
    setState(() => _loadingRecommendation = true);
    try {
      final res = await AppStateScope.of(context).repository.recommendPlans(
            providerId: widget.provider.id,
            weeklyDays: _deliveryDays.length,
            weeklySkips: _expectedWeeklySkips,
            mealsPerDay: 2,
          );
      if (mounted) {
        setState(() => _aiRecommendation = res);
      }
    } catch (_) {
      // Non-blocking savings comparison; fallback stays clean.
    } finally {
      if (mounted) setState(() => _loadingRecommendation = false);
    }
  }

  @override
  void dispose() {
    _addressController.dispose();
    _instructionsController.dispose();
    _promoController.dispose();
    super.dispose();
  }

  Future<void> _pickStartDateSheet() async {
    final now = DateTime.now();
    DateTime temp = _startDate;
    await showModalBottomSheet(
      context: context,
      backgroundColor: context.card,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text('Choose start delivery day', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: ctx.ink)),
                const SizedBox(height: 12),
                for (int i = 0; i < 7; i++) ...[
                  Builder(builder: (_) {
                    final d = DateTime(now.year, now.month, now.day + i);
                    final isToday = i == 0;
                    final isSel = temp.year == d.year && temp.month == d.month && temp.day == d.day;
                    return InkWell(
                      onTap: () => setModalState(() => temp = d),
                      borderRadius: BorderRadius.circular(10),
                      child: Container(
                        width: double.infinity,
                        padding: const EdgeInsets.symmetric(vertical: 11, horizontal: 14),
                        decoration: BoxDecoration(
                          color: isSel ? ctx.primarySoft : Colors.transparent,
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Text(
                          isToday ? 'Today · ${formatDate(d)} (Starts Immediately)' : formatDate(d),
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: isSel ? FontWeight.w800 : FontWeight.w500,
                            color: isSel ? ThaliColors.primary : ctx.body,
                          ),
                        ),
                      ),
                    );
                  }),
                ],
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(
                      child: MessActionButton(
                        label: 'Cancel',
                        secondary: true,
                        height: 44,
                        onPressed: () => Navigator.pop(ctx),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: MessActionButton(
                        label: 'Save',
                        height: 44,
                        onPressed: () {
                          setState(() => _startDate = temp);
                          Navigator.pop(ctx);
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
    );
  }

  Future<void> _applyPromo(int baseSubtotalInr) async {
    final code = _promoController.text.trim();
    if (code.isEmpty) return;
    setState(() {
      _applyingPromo = true;
      _promoMessage = null;
    });
    try {
      final res = await AppStateScope.of(context).repository.validatePromo(
            code: code,
            orderAmountPaise: baseSubtotalInr * 100,
            providerId: widget.provider.id,
          );
      setState(() {
        _appliedPromo = res['code']?.toString() ?? code.toUpperCase();
        _discountInr = (res['discount_inr'] as num?)?.toInt() ?? 0;
        _promoMessage = res['message']?.toString();
      });
    } catch (e) {
      setState(() {
        _appliedPromo = '';
        _discountInr = 0;
        _promoMessage = friendlyCustomerError(e, action: 'apply promo');
      });
    } finally {
      if (mounted) setState(() => _applyingPromo = false);
    }
  }

  Map<String, dynamic> _buildSlotsMap(AppState state) {
    final slotsMap = <String, dynamic>{};
    for (final entry in state.mealCart.entries) {
      slotsMap[entry.key] = {
        'quantity': entry.value.quantity,
        'time_slot': _preferredTimes[entry.key] ?? entry.value.preferredWindow,
        'addons': entry.value.addOns.entries.map((a) => {'name': a.key.name, 'price': a.key.price, 'qty': a.value}).toList(),
      };
    }
    return slotsMap;
  }

  String _resolvedDeliveryAddress(AppState state) {
    final detail = _addressController.text.trim();
    if (detail.isEmpty) return state.location;
    if (state.location.isEmpty) return detail;
    return '$detail, ${state.location}';
  }

  Future<void> _submitSingleMealOrder(int netTotalInr) async {
    final state = AppStateScope.of(context);
    if (state.mealCart.isEmpty) return;
    setState(() => _submitting = true);
    final slotsMap = _buildSlotsMap(state);
    final primarySlotId = state.mealCart.keys.first.toUpperCase();
    final totalAddOnsInr = state.mealCart.values.fold<int>(0, (s, e) => s + e.addOnsTotal * e.quantity);

    try {
      if (_optionBMethod == 'cashfree_online') {
        await state.payWithCashfree(
          purpose: 'single_meal_purchase',
          provider: widget.provider,
          slotId: primarySlotId,
          addOnsPaise: totalAddOnsInr * 100,
          discountPaise: _discountInr * 100,
          promoCode: _appliedPromo,
          selectedSlots: slotsMap,
          packagingPreference: _packaging,
          deliveryInstructions: _instructionsController.text.trim(),
          fulfillmentMode: _fulfillmentMode,
          deliveryAddress: _fulfillmentMode == 'delivery' ? _resolvedDeliveryAddress(state) : null,
          startsAt: DateTime.now(),
        );
        setState(() {
          _confirmedWasSingleMeal = true;
          _confirmedStatus = 'active';
          _confirmedAmountInr = netTotalInr;
          _confirmedValidTill = DateTime.now().add(const Duration(days: 1));
          _stage = 2;
        });
      } else {
        final ent = await state.purchaseSingleMealOrderCounterCash(
          provider: widget.provider,
          primarySlotId: primarySlotId,
          totalInr: netTotalInr,
          selectedSlots: slotsMap,
          packagingPreference: _packaging,
          fulfillmentMode: _fulfillmentMode,
          deliveryAddress: _fulfillmentMode == 'delivery' ? _resolvedDeliveryAddress(state) : null,
          deliveryInstructions: _instructionsController.text.trim(),
          promoCode: _appliedPromo,
        );
        setState(() {
          _confirmedWasSingleMeal = true;
          _confirmedStatus = ent.isPaid ? 'active' : 'pending_payment';
          _confirmedAmountInr = ent.paidAmount;
          _confirmedValidTill = DateTime.now().add(const Duration(days: 1));
          _stage = 2;
        });
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(friendlyCustomerError(e, action: 'place meal order'))),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _submitSubscription(int netTotalInr, int addOnsPaise) async {
    final plan = _selectedPlan;
    if (plan == null) return;
    final state = AppStateScope.of(context);
    final activePass = state.activeSubscriptionForProvider(widget.provider.id);
    final renewalWindow = activePass != null && activePass.exactDaysRemaining <= 5;
    final effectiveStart = (activePass != null && renewalWindow && _startDate.isBefore(activePass.endDate))
        ? activePass.endDate
        : _startDate;
    setState(() => _submitting = true);
    final slotsMap = _buildSlotsMap(state);

    try {
      if (_optionBMethod == 'cashfree_online') {
        final verified = await state.payWithCashfree(
          purpose: 'subscription_purchase',
          provider: widget.provider,
          plan: plan,
          addOnsPaise: addOnsPaise,
          discountPaise: _discountInr * 100,
          promoCode: _appliedPromo,
          selectedSlots: slotsMap,
          repeatDays: _deliveryDays.toList()..sort(),
          packagingPreference: _packaging,
          deliveryInstructions: _instructionsController.text.trim(),
          fulfillmentMode: _fulfillmentMode,
          deliveryAddress: _fulfillmentMode == 'delivery' ? _resolvedDeliveryAddress(state) : null,
          startsAt: effectiveStart,
        );
        final subMap = verified['subscription'] as Map<String, dynamic>?;
        setState(() {
          _confirmedWasSingleMeal = false;
          _confirmedStatus = 'active';
          _confirmedAmountInr = netTotalInr;
          _confirmedValidTill = DateTime.tryParse(subMap?['expires_at']?.toString() ?? '') ?? plan.expiryFrom(effectiveStart);
          _stage = 2;
        });
      } else {
        final sub = await state.purchaseCounterCashPlan(
          plan: plan,
          selectedSlots: slotsMap,
          repeatDays: _deliveryDays.toList()..sort(),
          packagingPreference: _packaging,
          deliveryInstructions: _instructionsController.text.trim(),
          fulfillmentMode: _fulfillmentMode,
          deliveryAddress: _fulfillmentMode == 'delivery' ? _resolvedDeliveryAddress(state) : null,
          promoCode: _appliedPromo,
          discountPaise: _discountInr * 100,
          startsAt: effectiveStart,
        );
        setState(() {
          _confirmedWasSingleMeal = false;
          _confirmedStatus = sub.status;
          _confirmedAmountInr = netTotalInr;
          _confirmedValidTill = sub.endDate;
          _stage = 2;
        });
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(friendlyCustomerError(e, action: 'complete subscription'))),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = AppStateScope.of(context);
    final plan = _selectedPlan;
    final singleMealsCount = state.mealCart.values.fold<int>(0, (s, e) => s + e.quantity);
    final singleMealsSubtotal = state.mealCart.values.fold<int>(0, (s, e) => s + e.total);
    final addOnsPerDay = state.mealCart.values.fold<int>(0, (s, e) => s + e.addOnsTotal * e.quantity);

    final int subtotalAmount;
    final int packFee;
    if (_isSubscriptionMode) {
      subtotalAmount = (plan?.price ?? 0) + addOnsPerDay;
      packFee = (_fulfillmentMode == 'delivery' && _packaging == 'disposable')
          ? widget.provider.disposableFeeInr * (plan?.durationDays ?? 1)
          : 0;
    } else {
      subtotalAmount = singleMealsSubtotal;
      packFee = (_fulfillmentMode == 'delivery' && _packaging == 'disposable')
          ? widget.provider.disposableFeeInr * singleMealsCount
          : 0;
    }

    final platformFee = state.platformFeeInr;
    final deliveryFee = _fulfillmentMode == 'delivery' ? state.deliveryFeeInr : 0;
    final totalBeforeDiscount = subtotalAmount + packFee + platformFee + deliveryFee;
    final netTotal = (totalBeforeDiscount - _discountInr).clamp(0, totalBeforeDiscount);

    if (_stage == 2) {
      return Scaffold(
        backgroundColor: context.card,
        body: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              children: [
                const Spacer(),
                Container(
                  width: 82,
                  height: 82,
                  decoration: BoxDecoration(
                    color: ThaliColors.green,
                    shape: BoxShape.circle,
                    boxShadow: [BoxShadow(color: context.isDark ? const Color(0x3316A34A) : const Color(0xFFDCFCE7), spreadRadius: 10)],
                  ),
                  child: const Icon(Icons.check_rounded, size: 44, color: Colors.white),
                ),
                const SizedBox(height: 22),
                Text(
                  _confirmedStatus == 'pending_payment'
                      ? 'Order Submitted'
                      : (_confirmedWasSingleMeal ? 'Meal Order Confirmed' : 'Congratulations'),
                  style: TextStyle(fontSize: 23, fontWeight: FontWeight.w800, color: context.ink),
                ),
                const SizedBox(height: 6),
                Text(
                  _confirmedStatus == 'pending_payment'
                      ? 'Pay ₹$_confirmedAmountInr cash at counter to confirm at'
                      : (_confirmedWasSingleMeal ? 'Your meal is scheduled at' : 'You subscribed successfully to'),
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 14, color: context.body),
                ),
                const SizedBox(height: 4),
                Text(widget.provider.name, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: ThaliColors.primary)),
                if (_confirmedValidTill != null) ...[
                  const SizedBox(height: 18),
                  Text(
                    _confirmedWasSingleMeal ? 'SERVES TODAY' : 'VALID TILL',
                    style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: context.muted, letterSpacing: 0.7),
                  ),
                  const SizedBox(height: 3),
                  Text(formatDate(_confirmedValidTill!), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: ThaliColors.green)),
                ],
                const Spacer(),
                MessActionButton(
                  label: _confirmedWasSingleMeal ? 'View My Meals' : 'View Subscription',
                  onPressed: () {
                    state.selectTab(_confirmedWasSingleMeal ? 1 : 2);
                    Navigator.of(context).popUntil((r) => r.isFirst);
                  },
                ),
              ],
            ),
          ),
        ),
      );
    }

    final activePass = state.activeSubscriptionForProvider(widget.provider.id);
    final renewalWindow = activePass != null && activePass.exactDaysRemaining <= 5;
    final coveredDuplicateBlocked =
        activePass != null && !renewalWindow && (plan == null || plan.price <= activePass.priceInr);
    final canProceed = _isSubscriptionMode
        ? (plan != null && !coveredDuplicateBlocked && activePass == null ||
            (renewalWindow && plan != null))
        : (singleMealsCount > 0 && netTotal > 0);
    final screenTitle = _stage == 0
        ? (_isSubscriptionMode ? 'Create Subscription' : 'Order Meal')
        : (_isSubscriptionMode ? 'Review Subscription' : 'Review Order');

    return Scaffold(
      backgroundColor: context.scaffold,
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.chevron_left_rounded, size: 26),
          onPressed: () {
            if (_stage == 1) {
              setState(() => _stage = 0);
            } else {
              Navigator.maybePop(context);
            }
          },
        ),
        title: Text(screenTitle),
      ),
      body: Column(
        children: [
          Expanded(
            child: _stage == 0
                ? (_isSubscriptionMode ? _buildSubscriptionConfigureBody(state) : _buildSingleMealConfigureBody(state))
                : _buildReviewBody(state, subtotalAmount, packFee, netTotal),
          ),
          Container(
            padding: EdgeInsets.fromLTRB(16, 12, 16, MediaQuery.of(context).padding.bottom + 12),
            decoration: BoxDecoration(
              color: context.card,
              border: Border(top: BorderSide(color: context.stroke)),
            ),
            child: Row(
              children: [
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      _stage == 0
                          ? (_isSubscriptionMode ? 'Plan total' : 'Order total')
                          : (_optionBMethod == 'cashfree_online' ? 'Cashfree UPI/Cards' : 'Cash at Counter'),
                      style: TextStyle(fontSize: 11.5, color: context.muted, fontWeight: FontWeight.w600),
                    ),
                    Text('₹$netTotal', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: context.ink)),
                  ],
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: MessActionButton(
                    label: _stage == 0
                        ? (_isSubscriptionMode ? 'Review & subscribe' : 'Review Order')
                        : (_optionBMethod == 'cashfree_online' ? 'Pay ₹$netTotal' : 'Confirm Counter Cash'),
                    loading: _submitting,
                    onPressed: !canProceed
                        ? null
                        : () {
                            if (_stage == 0) {
                              setState(() => _stage = 1);
                            } else if (_isSubscriptionMode) {
                              _submitSubscription(netTotal, (addOnsPerDay + packFee) * 100);
                            } else {
                              _submitSingleMealOrder(netTotal);
                            }
                          },
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSingleMealConfigureBody(AppState state) {
    final multiDayPlans = _comparablePlans();
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text('Selected Meals', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: context.ink)),
        const SizedBox(height: 8),
        if (state.mealCart.isEmpty)
          CardSurface(
            child: Column(
              children: [
                Text('Your meal cart is empty.', style: TextStyle(color: context.muted)),
                if (widget.provider.plans.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  MessActionButton(
                    label: 'Browse Monthly & Weekly Plans',
                    secondary: true,
                    height: 42,
                    onPressed: () {
                      setState(() {
                        _isSubscriptionMode = true;
                        _discountInr = 0;
                        _appliedPromo = '';
                        _promoMessage = null;
                      });
                    },
                  ),
                ],
              ],
            ),
          )
        else
          for (final item in state.mealCart.values)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: CardSurface(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        VegIndicator(isVeg: !widget.provider.dietaryTypes.contains('non_vegetarian')),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(item.slotLabel, style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: context.ink)),
                              if (item.preferredWindow.isNotEmpty)
                                Text(item.preferredWindow, style: TextStyle(fontSize: 11.5, color: context.muted)),
                            ],
                          ),
                        ),
                        Text('₹${item.total}', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: context.ink)),
                        const SizedBox(width: 10),
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            InkWell(
                              onTap: () => state.adjustMealQuantity(item.slotId, -1),
                              child: Icon(Icons.remove_circle_outline, size: 22, color: context.muted),
                            ),
                            Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 8),
                              child: Text('${item.quantity}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14)),
                            ),
                            InkWell(
                              onTap: () => state.adjustMealQuantity(item.slotId, 1),
                              child: const Icon(Icons.add_circle_outline, size: 22, color: ThaliColors.primary),
                            ),
                          ],
                        ),
                      ],
                    ),
                    if (item.isCustomized) ...[
                      const SizedBox(height: 6),
                      Text(
                        'Add-ons: ${item.addOns.entries.map((e) => '${e.value}x ${e.key.name} (₹${e.key.price * e.value})').join(', ')}',
                        style: const TextStyle(fontSize: 11.5, color: ThaliColors.primary, fontWeight: FontWeight.w600),
                      ),
                    ],
                  ],
                ),
              ),
            ),
        if (multiDayPlans.isNotEmpty) ...[
          const SizedBox(height: 8),
          Builder(builder: (_) {
            final bestPlan = multiDayPlans.reduce((a, b) => a.price < b.price ? a : b);
            final singlePerPlate = (state.mealCart.values.where((e) => e.total > 0).isNotEmpty
                    ? state.mealCart.values.where((e) => e.total > 0).first.basePrice
                    : (widget.provider.startingMealPrice ?? 80))
                .clamp(20, 500);
            final planPerMeal = bestPlan.effectivePerMealInr ?? singlePerPlate;
            final monthlyEstSave = ((singlePerPlate - planPerMeal) * (bestPlan.includedMeals ?? bestPlan.durationDays)).clamp(0, 50000);
            return CardSurface(
              color: context.primarySoft.withValues(alpha: 0.65),
              borderColor: ThaliColors.primary.withValues(alpha: 0.28),
              onTap: () {
                setState(() {
                  _isSubscriptionMode = true;
                  _selectedPlan = bestPlan;
                  _discountInr = 0;
                  _appliedPromo = '';
                  _promoMessage = null;
                });
                _refreshRecommendation();
              },
              padding: const EdgeInsets.all(13),
              child: Row(
                children: [
                  const Icon(Icons.savings_outlined, size: 20, color: ThaliColors.primary),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          monthlyEstSave > 0
                              ? 'Switch to ${bestPlan.tierDisplayName} & save ~₹$monthlyEstSave'
                              : 'Order daily here? Compare Early & Premium passes',
                          style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: context.ink),
                        ),
                        Text(
                          'Optional · Just ₹$planPerMeal/meal with ${bestPlan.name} (Today-only stays active above)',
                          style: TextStyle(fontSize: 11.5, color: context.body),
                        ),
                      ],
                    ),
                  ),
                  const Text('Compare', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: ThaliColors.primary)),
                  const Icon(Icons.chevron_right_rounded, size: 18, color: ThaliColors.primary),
                ],
              ),
            );
          }),
        ],
      ],
    );
  }

  Widget _buildSubscriptionConfigureBody(AppState state) {
    final days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    final hasPaidCart = state.mealCart.isNotEmpty && state.mealCart.values.any((e) => e.total > 0);
    final comparable = _comparablePlans();
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (hasPaidCart) ...[
          CardSurface(
            color: context.subtle,
            onTap: () => setState(() {
              _isSubscriptionMode = false;
              _discountInr = 0;
              _appliedPromo = '';
              _promoMessage = null;
            }),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            child: Row(
              children: [
                const Icon(Icons.arrow_back_rounded, size: 16, color: ThaliColors.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Just want today\'s meal without a plan? Switch to Single Order',
                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: context.ink),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
        ],
        if (state.mealCart.values.any((e) => e.total > 0)) ...[
          Text('Selected Daily Slots (Carry Over)', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: context.ink)),
          const SizedBox(height: 6),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              for (final item in state.mealCart.values.where((e) => e.total > 0))
                Chip(
                  label: Text('${item.slotLabel} ×${item.quantity}', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: context.ink)),
                  backgroundColor: context.card,
                  side: BorderSide(color: context.stroke),
                ),
            ],
          ),
          const SizedBox(height: 12),
        ],
        Text('Choose Your Pass', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: context.ink)),
        const SizedBox(height: 8),
        Builder(builder: (_) {
          final activePass = state.activeSubscriptionForProvider(widget.provider.id);
          final renewalWindow = activePass != null && activePass.exactDaysRemaining <= 5;
          final displayedPlans = (activePass != null && !renewalWindow)
              ? widget.provider.plans.where((p) => p.price > activePass.priceInr).toList()
              : widget.provider.plans;

          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (activePass != null) ...[
                CardSurface(
                  color: context.greenSoft,
                  borderColor: context.greenBorder,
                  padding: const EdgeInsets.all(13),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        renewalWindow
                            ? 'Active Pass Ending in ${activePass.exactDaysRemaining}d — Renewal Mode'
                            : 'Active Pass Covered (${activePass.exactDaysRemaining}d left)',
                        style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: context.greenInk),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        renewalWindow
                            ? 'New cycle queues cleanly after ${formatDate(activePass.endDate)}.'
                            : 'Equal or lower monthly plans are hidden. Upgrade with pro-rata credit in My Passes or add a Single Meal.',
                        style: TextStyle(fontSize: 12, color: context.body),
                      ),
                      if (!renewalWindow) ...[
                        const SizedBox(height: 8),
                        MessActionButton(
                          label: displayedPlans.isNotEmpty ? 'Open Pro-Rata Upgrade in Passes' : 'Back to Single Meals',
                          height: 40,
                          onPressed: () {
                            if (displayedPlans.isNotEmpty) {
                              state.selectTab(2);
                              Navigator.of(context).popUntil((r) => r.isFirst);
                            } else {
                              Navigator.maybePop(context);
                            }
                          },
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: 10),
              ],
              if (displayedPlans.isEmpty)
                CardSurface(
                  child: Text(
                    activePass != null
                        ? 'You are already on the highest tier pass at this kitchen.'
                        : 'No subscription plans published by this mess yet.',
                    style: TextStyle(color: context.muted),
                  ),
                )
              else
                for (final p in displayedPlans)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: CardSurface(
                      borderColor: _selectedPlan?.id == p.id ? ThaliColors.primary : null,
                      color: _selectedPlan?.id == p.id ? (context.isDark ? context.primarySoft.withValues(alpha: 0.45) : const Color(0xFFFFFBF8)) : context.card,
                      onTap: () => setState(() => _selectedPlan = p),
                      child: Row(
                        children: [
                          Radio<String>(
                            value: p.id,
                            groupValue: _selectedPlan?.id,
                            activeColor: ThaliColors.primary,
                            onChanged: (_) => setState(() => _selectedPlan = p),
                          ),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Flexible(
                                      child: Text(p.name, style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: context.ink)),
                                    ),
                                    const SizedBox(width: 6),
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                      decoration: BoxDecoration(
                                        color: p.type == SubscriptionType.mealTracker ? context.amberSoft : context.primarySoft,
                                        borderRadius: BorderRadius.circular(5),
                                      ),
                                      child: Text(
                                        (activePass != null && !renewalWindow)
                                            ? 'Upgrade Tier'
                                            : renewalWindow
                                                ? 'Next Cycle'
                                                : p.tierDisplayName,
                                        style: TextStyle(
                                          fontSize: 9.5,
                                          fontWeight: FontWeight.w800,
                                          color: p.type == SubscriptionType.mealTracker ? context.amberInk : ThaliColors.primary,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                                Text(
                                  '${p.description.isNotEmpty ? p.description : p.durationLabel}${p.effectivePerMealInr != null ? ' · ~₹${p.effectivePerMealInr}/meal' : ''}',
                                  style: TextStyle(fontSize: 11.5, color: context.muted),
                                ),
                              ],
                            ),
                          ),
                          Text('₹${p.price}', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: context.ink)),
                        ],
                      ),
                    ),
                  ),
            ],
          );
        }),
        if (comparable.length > 1) ...[
          const SizedBox(height: 8),
          _buildSavingsCalculatorCard(),
        ],
        const SizedBox(height: 12),
        Text('Delivery / Dining Days', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: context.ink)),
        const SizedBox(height: 8),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: List.generate(7, (i) {
            final dayNum = i + 1;
            final active = _deliveryDays.contains(dayNum);
            return InkWell(
              onTap: () {
                setState(() {
                  if (active && _deliveryDays.length > 1) {
                    _deliveryDays.remove(dayNum);
                  } else {
                    _deliveryDays.add(dayNum);
                  }
                });
                _refreshRecommendation();
              },
              child: Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: active ? ThaliColors.primary : context.card,
                  shape: BoxShape.circle,
                  border: Border.all(color: active ? ThaliColors.primary : context.stroke),
                ),
                alignment: Alignment.center,
                child: Text(days[i], style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: active ? Colors.white : context.muted)),
              ),
            );
          }),
        ),
        const SizedBox(height: 16),
        Text('Start Date', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: context.ink)),
        const SizedBox(height: 8),
        CardSurface(
          onTap: _pickStartDateSheet,
          child: Row(
            children: [
              const Icon(Icons.calendar_today_outlined, size: 18, color: ThaliColors.primary),
              const SizedBox(width: 10),
              Expanded(child: Text(formatDate(_startDate), style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: context.ink))),
              Icon(Icons.chevron_right_rounded, color: context.muted),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildReviewBody(AppState state, int subtotalAmount, int packFee, int netTotal) {
    final addOnsTotal = state.mealCart.values.fold<int>(0, (s, e) => s + e.addOnsTotal * e.quantity);
    final baseMealsOnly = state.mealCart.values.fold<int>(0, (s, e) => s + e.basePrice * e.quantity);

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: context.greenSoft,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: context.greenBorder),
          ),
          child: Row(
            children: [
              const Icon(Icons.check_circle_rounded, color: ThaliColors.green, size: 20),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Almost Done', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: context.greenInk)),
                    Text(
                      _isSubscriptionMode
                          ? 'Review details before starting your subscription'
                          : 'Review your meal order before payment',
                      style: TextStyle(fontSize: 11.5, color: context.greenInk),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        CardSurface(
          child: Row(
            children: [
              SizedBox(width: 56, height: 48, child: MessCoverVisual(imageUrl: widget.provider.coverPath, height: 48, radius: 8)),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(widget.provider.name, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800)),
                    Text(widget.provider.address ?? widget.provider.area, style: TextStyle(fontSize: 12, color: context.muted)),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 10),
        CardSurface(
          child: Column(
            children: [
              ListTile(
                contentPadding: EdgeInsets.zero,
                dense: true,
                leading: const Icon(Icons.home_outlined, color: ThaliColors.primary),
                title: Text(_fulfillmentMode == 'delivery' ? 'Delivery Pin & Area' : 'Kitchen Location', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                subtitle: Text(
                  _fulfillmentMode == 'delivery'
                      ? (state.location.isEmpty ? 'Tap to drop pin on Google Maps' : '${state.location}${state.userLat != null ? ' (Map Pin Set)' : ''}')
                      : (widget.provider.address ?? widget.provider.area),
                ),
                trailing: widget.provider.supportsDelivery ? const Icon(Icons.chevron_right_rounded) : null,
                onTap: widget.provider.supportsDelivery
                    ? () => Navigator.push(context, messRoute(const ProfileLocationSetupScreen(locationOnly: true)))
                    : null,
              ),
              if (_fulfillmentMode == 'delivery') ...[
                const SizedBox(height: 6),
                TextField(
                  controller: _addressController,
                  decoration: const InputDecoration(
                    labelText: 'Flat / Hostel / House No. & Landmark',
                    hintText: 'e.g. Room 204, Krishna Hostel, Gate 2',
                  ),
                ),
              ],
              if (_isSubscriptionMode) ...[
                const Divider(),
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  dense: true,
                  leading: const Icon(Icons.calendar_today_outlined, color: ThaliColors.primary),
                  title: Text(widget.provider.supportsDelivery ? 'Your First Delivery' : 'Starts On', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                  subtitle: Text(formatDate(_startDate)),
                  trailing: const Icon(Icons.chevron_right_rounded),
                  onTap: _pickStartDateSheet,
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 12),
        if (!widget.provider.supportsDelivery) ...[
          Text('Dining / Pickup Mode', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: context.ink)),
          const SizedBox(height: 8),
          CardSurface(
            borderColor: ThaliColors.primary,
            child: Row(
              children: [
                const Icon(Icons.storefront_outlined, color: ThaliColors.primary),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Dine-in / Counter Pickup Only', style: TextStyle(fontWeight: FontWeight.w700)),
                      Text(
                        widget.provider.allowsTakeaway
                            ? 'Pickup at counter or dine in today.'
                            : 'Dine-in at kitchen counter.',
                        style: TextStyle(fontSize: 11.5, color: context.muted),
                      ),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(color: context.greenSoft, borderRadius: BorderRadius.circular(99)),
                  child: Text('Included', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: context.greenInk)),
                ),
              ],
            ),
          ),
        ] else ...[
          Text('Fulfillment Mode', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: context.ink)),
          const SizedBox(height: 8),
          CardSurface(
            borderColor: _fulfillmentMode == 'delivery' ? ThaliColors.primary : null,
            onTap: () => setState(() {
              _fulfillmentMode = 'delivery';
              if (_packaging == 'dine_in') _packaging = 'reusable_tiffin';
            }),
            child: Row(
              children: [
                Radio<String>(
                  value: 'delivery',
                  groupValue: _fulfillmentMode,
                  activeColor: ThaliColors.primary,
                  onChanged: (v) => setState(() {
                    _fulfillmentMode = v!;
                    if (_packaging == 'dine_in') _packaging = 'reusable_tiffin';
                  }),
                ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Kitchen Self Delivery', style: TextStyle(fontWeight: FontWeight.w700)),
                      Text('Delivered by the mess rider with live link tracking', style: TextStyle(fontSize: 11.5, color: context.muted)),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          CardSurface(
            borderColor: _fulfillmentMode == 'pickup' ? ThaliColors.primary : null,
            onTap: () => setState(() {
              _fulfillmentMode = 'pickup';
              _packaging = 'dine_in';
            }),
            child: Row(
              children: [
                Radio<String>(
                  value: 'pickup',
                  groupValue: _fulfillmentMode,
                  activeColor: ThaliColors.primary,
                  onChanged: (v) => setState(() {
                    _fulfillmentMode = v!;
                    _packaging = 'dine_in';
                  }),
                ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Counter Pickup / Dine-in', style: TextStyle(fontWeight: FontWeight.w700)),
                      Text('Scan counter QR at kitchen when picking up or dining in', style: TextStyle(fontSize: 11.5, color: context.muted)),
                    ],
                  ),
                ),
              ],
            ),
          ),
          if (_fulfillmentMode == 'delivery') ...[
            const SizedBox(height: 12),
            Text('Packaging Preference', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: context.ink)),
            const SizedBox(height: 8),
            CardSurface(
              borderColor: _packaging == 'reusable_tiffin' ? ThaliColors.primary : null,
              onTap: () => setState(() => _packaging = 'reusable_tiffin'),
              child: Row(
                children: [
                  Radio<String>(value: 'reusable_tiffin', groupValue: _packaging, activeColor: ThaliColors.primary, onChanged: (v) => setState(() => _packaging = v!)),
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [const Text('Reusable Tiffin', style: TextStyle(fontWeight: FontWeight.w700)), Text('No charges applied', style: TextStyle(fontSize: 11.5, color: context.muted))])),
                  Container(padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3), decoration: BoxDecoration(color: context.greenSoft, borderRadius: BorderRadius.circular(99)), child: Text('Included', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: context.greenInk))),
                ],
              ),
            ),
            const SizedBox(height: 8),
            CardSurface(
              borderColor: _packaging == 'disposable' ? ThaliColors.primary : null,
              onTap: () => setState(() => _packaging = 'disposable'),
              child: Row(
                children: [
                  Radio<String>(value: 'disposable', groupValue: _packaging, activeColor: ThaliColors.primary, onChanged: (v) => setState(() => _packaging = v!)),
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [const Text('Disposable Container', style: TextStyle(fontWeight: FontWeight.w700)), Text('+ ₹${widget.provider.disposableFeeInr} per meal/day', style: TextStyle(fontSize: 11.5, color: context.muted))])),
                ],
              ),
            ),
          ],
        ],
        const SizedBox(height: 12),
        Text('Special Instructions', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800, color: context.ink)),
        const SizedBox(height: 6),
        TextField(
          controller: _instructionsController,
          decoration: const InputDecoration(hintText: 'Write instruction for the mess (e.g. Less oil / Leave at door)'),
        ),
        const SizedBox(height: 12),
        if (_availablePromos.isNotEmpty) ...[
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: _availablePromos.take(4).map((p) {
                final c = p['code']?.toString() ?? '';
                if (c.isEmpty) return const SizedBox.shrink();
                final flat = ((p['flat_discount_paise'] as num?)?.toInt() ?? 0) ~/ 100;
                final pct = (p['discount_percent'] as num?)?.toInt() ?? 0;
                final label = flat > 0 ? '$c · Save ₹$flat' : (pct > 0 ? '$c · $pct% OFF' : c);
                return Padding(
                  padding: const EdgeInsets.only(right: 8, bottom: 8),
                  child: ActionChip(
                    label: Text(label, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: ThaliColors.primary)),
                    backgroundColor: context.primarySoft,
                    side: BorderSide(color: ThaliColors.primary.withValues(alpha: 0.35)),
                    onPressed: () {
                      _promoController.text = c;
                      _applyPromo(subtotalAmount + packFee);
                    },
                  ),
                );
              }).toList(),
            ),
          ),
        ],
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _promoController,
                textCapitalization: TextCapitalization.characters,
                decoration: InputDecoration(
                  hintText: 'Promo code (e.g. THALI50)',
                  suffixText: _appliedPromo.isNotEmpty ? 'APPLIED' : null,
                  suffixStyle: const TextStyle(color: ThaliColors.green, fontWeight: FontWeight.w800),
                ),
              ),
            ),
            const SizedBox(width: 8),
            SizedBox(
              width: 90,
              child: MessActionButton(
                label: 'Apply',
                loading: _applyingPromo,
                height: 48,
                onPressed: () => _applyPromo(subtotalAmount + packFee),
              ),
            ),
          ],
        ),
        if (_promoMessage != null)
          Padding(
            padding: const EdgeInsets.only(top: 5),
            child: Text(_promoMessage!, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: _appliedPromo.isNotEmpty ? context.greenInk : ThaliColors.red)),
          ),
        const SizedBox(height: 12),
        CardSurface(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(_isSubscriptionMode ? 'Subscription Summary' : 'Order Summary', style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800)),
              const SizedBox(height: 8),
              if (_isSubscriptionMode) ...[
                _SumRow('Plan (${_selectedPlan?.name ?? ''})', '₹${_selectedPlan?.price ?? 0}'),
                if (addOnsTotal > 0) _SumRow('Meal Customisations', '₹$addOnsTotal'),
              ] else ...[
                if (baseMealsOnly > 0) _SumRow('Selected Meals', '₹$baseMealsOnly'),
                if (addOnsTotal > 0) _SumRow('Add-ons & Extras', '₹$addOnsTotal'),
              ],
              if (packFee > 0) _SumRow('Disposable Containers', '₹$packFee'),
              if (state.platformFeeInr > 0) _SumRow('Platform Fee', '₹${state.platformFeeInr}'),
              if (_fulfillmentMode == 'delivery' && state.deliveryFeeInr > 0) _SumRow('Delivery Fee', '₹${state.deliveryFeeInr}'),
              if (_discountInr > 0) _SumRow('Coupon Discount ($_appliedPromo)', '- ₹$_discountInr', green: true),
              const Divider(height: 16),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text('Total', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                  Text('₹$netTotal', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Text('PAYMENT METHOD', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: context.muted, letterSpacing: 0.6)),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(
              child: InkWell(
                onTap: () => setState(() => _optionBMethod = 'cashfree_online'),
                borderRadius: BorderRadius.circular(12),
                child: Container(
                  padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 10),
                  decoration: BoxDecoration(
                    color: _optionBMethod == 'cashfree_online' ? context.primarySoft : context.card,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: _optionBMethod == 'cashfree_online' ? ThaliColors.primary : context.stroke, width: 1.5),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.credit_card_rounded, size: 17, color: _optionBMethod == 'cashfree_online' ? ThaliColors.primary : context.body),
                      const SizedBox(width: 6),
                      Text('Cashfree Online', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: _optionBMethod == 'cashfree_online' ? ThaliColors.primary : context.ink)),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: InkWell(
                onTap: () => setState(() => _optionBMethod = 'counter_cash'),
                borderRadius: BorderRadius.circular(12),
                child: Container(
                  padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 10),
                  decoration: BoxDecoration(
                    color: _optionBMethod == 'counter_cash' ? context.primarySoft : context.card,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: _optionBMethod == 'counter_cash' ? ThaliColors.primary : context.stroke, width: 1.5),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.payments_outlined, size: 17, color: _optionBMethod == 'counter_cash' ? ThaliColors.primary : context.body),
                      const SizedBox(width: 6),
                      Text('Cash at Counter', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: _optionBMethod == 'counter_cash' ? ThaliColors.primary : context.ink)),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildSavingsCalculatorCard() {
    final rec = _aiRecommendation;
    final recId = rec?['recommended_plan_id']?.toString();
    final headline = rec?['headline']?.toString() ?? 'Pick your skip days/week to compare real per-meal value.';
    MealPlan? recPlan;
    if (recId != null) {
      for (final p in widget.provider.plans) {
        if (p.id == recId) {
          recPlan = p;
          break;
        }
      }
    }

    return CardSurface(
      color: context.primarySoft.withValues(alpha: 0.65),
      borderColor: ThaliColors.primary.withValues(alpha: 0.25),
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.compare_arrows_rounded, size: 16, color: context.ink),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  'Plan Comparison',
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: context.ink),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(
                  color: context.card,
                  borderRadius: BorderRadius.circular(99),
                  border: Border.all(color: context.stroke),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    InkWell(
                      onTap: _expectedWeeklySkips > 0
                          ? () {
                              setState(() => _expectedWeeklySkips--);
                              _refreshRecommendation();
                            }
                          : null,
                      child: Padding(
                        padding: const EdgeInsets.all(2),
                        child: Icon(Icons.remove_rounded, size: 14, color: context.ink),
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 6),
                      child: Text(
                        '$_expectedWeeklySkips skip${_expectedWeeklySkips == 1 ? '' : 's'}/wk',
                        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: context.ink),
                      ),
                    ),
                    InkWell(
                      onTap: _expectedWeeklySkips < 6
                          ? () {
                              setState(() => _expectedWeeklySkips++);
                              _refreshRecommendation();
                            }
                          : null,
                      child: Padding(
                        padding: const EdgeInsets.all(2),
                        child: Icon(Icons.add_rounded, size: 14, color: context.ink),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            _loadingRecommendation && rec == null ? 'Calculating cost per meal...' : headline,
            style: TextStyle(fontSize: 12, color: context.body, height: 1.35),
          ),
          if (recPlan != null && _selectedPlan?.id != recPlan.id) ...[
            const SizedBox(height: 8),
            SizedBox(
              height: 32,
              child: OutlinedButton.icon(
                onPressed: () => setState(() => _selectedPlan = recPlan),
                icon: const Icon(Icons.check_circle_outline_rounded, size: 15),
                label: Text('Switch to ${recPlan.name}', style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700)),
                style: OutlinedButton.styleFrom(
                  foregroundColor: ThaliColors.primary,
                  side: BorderSide(color: ThaliColors.primary.withValues(alpha: 0.45)),
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(99)),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _SumRow extends StatelessWidget {
  const _SumRow(this.label, this.val, {this.green = false});
  final String label;
  final String val;
  final bool green;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 5),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: TextStyle(fontSize: 13, color: context.body)),
          Text(val, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: green ? ThaliColors.green : context.ink)),
        ],
      ),
    );
  }
}
