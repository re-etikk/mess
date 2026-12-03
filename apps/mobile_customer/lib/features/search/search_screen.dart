import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/models/mess_models.dart';
import '../../core/repositories/mess_repository.dart';
import '../../core/theme/thali_semantic_colors.dart';
import '../../core/theme/thali_theme.dart';
import '../../core/widgets/app_state_scope.dart';
import '../../core/widgets/mess_widgets.dart';
import '../mess/mess_detail_screen.dart';

class SearchScreen extends StatefulWidget {
  const SearchScreen({super.key});

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  final _controller = TextEditingController();
  List<MessProvider> _results = [];
  List<String> _suggestedQueries = const [
    'Aloo Paratha',
    'Paneer Thali',
    'Dal Chawal',
    'Poha Breakfast',
  ];
  Map<String, dynamic> _appliedFilters = const {};
  String _normalizedQuery = '';
  String _dietaryFilter = 'all';
  String _slotFilter = '';
  bool _deliveryOnly = false;
  int? _maxMealPriceInr;
  bool _loading = true;
  String? _error;
  Timer? _debounce;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _search(_controller.text));
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _controller.dispose();
    super.dispose();
  }

  void _onQueryChanged(String q) {
    setState(() {});
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 260), () {
      if (mounted) _search(q);
    });
  }

  Future<void> _search(String q) async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final appState = AppStateScope.of(context);
    try {
      final result = await appState.searchProvidersDetailed(
        query: q,
        dietary: _dietaryFilter == 'all' ? null : _dietaryFilter,
        slot: _slotFilter.isEmpty ? null : _slotFilter,
        maxMealPriceInr: _maxMealPriceInr,
        deliveryOnly: _deliveryOnly,
      );
      if (!mounted) return;
      setState(() {
        _results = result.providers;
        _appliedFilters = result.appliedFilters;
        _normalizedQuery = result.normalizedQuery;
        if (result.suggestedQueries.isNotEmpty) {
          _suggestedQueries = result.suggestedQueries;
        }
      });
    } catch (e) {
      if (mounted) {
        setState(() {
          _results = [];
          _error = friendlyCustomerError(e, action: 'search kitchens');
        });
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _applySuggestion(String term) {
    _debounce?.cancel();
    _controller.text = term;
    _controller.selection = TextSelection.collapsed(offset: term.length);
    AppStateScope.of(context).recordRecentSearch(term);
    _search(term);
  }

  @override
  Widget build(BuildContext context) {
    final appState = AppStateScope.of(context);
    final recent = appState.recentSearches;
    final smartChips = <String>[];
    final detectedDiet = _appliedFilters['dietary']?.toString() ?? 'all';
    if (detectedDiet == 'veg') smartChips.add('Pure Veg');
    if (detectedDiet == 'jain') smartChips.add('Jain');
    if (detectedDiet == 'non_veg') smartChips.add('Non-Veg');
    final detectedSlot = _appliedFilters['slot']?.toString() ?? '';
    if (detectedSlot.isNotEmpty) {
      smartChips.add(detectedSlot[0].toUpperCase() + detectedSlot.substring(1));
    }
    if (_appliedFilters['delivery_only'] == true) smartChips.add('Delivery');
    final maxMeal = (_appliedFilters['max_meal_price_inr'] as num?)?.toInt();
    if (maxMeal != null && maxMeal > 0) smartChips.add('Under ₹$maxMeal/meal');
    final maxMonthly = (_appliedFilters['max_monthly_inr'] as num?)?.toInt();
    if (maxMonthly != null && maxMonthly > 0) smartChips.add('Under ₹$maxMonthly/mo');
    if (_normalizedQuery.isNotEmpty &&
        _controller.text.trim().isNotEmpty &&
        _normalizedQuery.toLowerCase() != _controller.text.trim().toLowerCase()) {
      smartChips.add('Matched "$_normalizedQuery"');
    }

    return Scaffold(
      backgroundColor: context.scaffold,
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextField(
                controller: _controller,
                autofocus: true,
                style: TextStyle(color: context.ink, fontSize: 14, fontWeight: FontWeight.w500),
                onChanged: _onQueryChanged,
                onSubmitted: (v) {
                  _debounce?.cancel();
                  appState.recordRecentSearch(v);
                  _search(v);
                },
                decoration: InputDecoration(
                  filled: true,
                  fillColor: context.card,
                  hintText: 'Try "aalo paratha under 80 veg"',
                  hintStyle: TextStyle(color: context.muted, fontSize: 13.5),
                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                    borderSide: BorderSide(color: context.stroke),
                  ),
                  focusedBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                    borderSide: const BorderSide(color: ThaliColors.primary, width: 1.5),
                  ),
                  prefixIcon: IconButton(
                    icon: Icon(Icons.chevron_left_rounded, color: context.ink),
                    onPressed: () => Navigator.maybePop(context),
                  ),
                  suffixIcon: _controller.text.isNotEmpty
                      ? IconButton(
                          icon: Icon(Icons.close_rounded, size: 18, color: context.muted),
                          onPressed: () {
                            _debounce?.cancel();
                            _controller.clear();
                            _search('');
                          },
                        )
                      : Icon(Icons.search_rounded, color: context.muted, size: 18),
                ),
              ),
              const SizedBox(height: 10),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    _FilterChipPill(
                      label: 'Pure Veg',
                      active: _dietaryFilter == 'veg',
                      onTap: () {
                        setState(() => _dietaryFilter = _dietaryFilter == 'veg' ? 'all' : 'veg');
                        _search(_controller.text);
                      },
                    ),
                    const SizedBox(width: 8),
                    _FilterChipPill(
                      label: 'Delivery',
                      active: _deliveryOnly,
                      onTap: () {
                        setState(() => _deliveryOnly = !_deliveryOnly);
                        _search(_controller.text);
                      },
                    ),
                    const SizedBox(width: 8),
                    _FilterChipPill(
                      label: 'Under ₹100',
                      active: _maxMealPriceInr == 100,
                      onTap: () {
                        setState(() => _maxMealPriceInr = _maxMealPriceInr == 100 ? null : 100);
                        _search(_controller.text);
                      },
                    ),
                    for (final s in const ['breakfast', 'lunch', 'dinner']) ...[
                      const SizedBox(width: 8),
                      _FilterChipPill(
                        label: '${s[0].toUpperCase()}${s.substring(1)}',
                        active: _slotFilter == s,
                        onTap: () {
                          setState(() => _slotFilter = _slotFilter == s ? '' : s);
                          _search(_controller.text);
                        },
                      ),
                    ],
                  ],
                ),
              ),
              if (smartChips.isNotEmpty) ...[
                const SizedBox(height: 10),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Icon(Icons.auto_awesome_rounded, size: 14, color: ThaliColors.primary),
                    Text('Smart match:', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: context.muted)),
                    for (final c in smartChips)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                        decoration: BoxDecoration(
                          color: context.subtle,
                          borderRadius: BorderRadius.circular(99),
                          border: Border.all(color: context.stroke),
                        ),
                        child: Text(c, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: context.ink)),
                      ),
                  ],
                ),
              ],
              if (recent.isNotEmpty) ...[
                const SizedBox(height: 12),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('YOUR RECENT SEARCHES', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: context.muted, letterSpacing: 0.6)),
                    GestureDetector(
                      onTap: () => appState.clearRecentSearches(),
                      child: const Text('Clear', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: ThaliColors.primary)),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (final q in recent)
                      InkWell(
                        onTap: () => _applySuggestion(q),
                        borderRadius: BorderRadius.circular(99),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                          decoration: BoxDecoration(
                            color: context.card,
                            borderRadius: BorderRadius.circular(99),
                            border: Border.all(color: context.stroke),
                          ),
                          child: Text(q, style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: context.ink)),
                        ),
                      ),
                  ],
                ),
              ],
              const SizedBox(height: 12),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    _controller.text.trim().isEmpty ? 'Suggested Messes' : 'Results (${_results.length})',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: context.ink),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Expanded(
                child: RefreshIndicator(
                  color: ThaliColors.primary,
                  onRefresh: () => _search(_controller.text),
                  child: _loading
                      ? ListView(
                          physics: const AlwaysScrollableScrollPhysics(),
                          children: const [ThaliListSkeleton(itemCount: 3, cardHeight: 132)],
                        )
                      : _error != null
                          ? ListView(
                              physics: const AlwaysScrollableScrollPhysics(),
                              children: [
                                const SizedBox(height: 28),
                                CardSurface(
                                  child: Column(
                                    children: [
                                      Text(_error!, textAlign: TextAlign.center, style: TextStyle(color: context.body, fontSize: 13.5)),
                                      const SizedBox(height: 12),
                                      MessActionButton(label: 'Retry', onPressed: () => _search(_controller.text), height: 42),
                                    ],
                                  ),
                                ),
                              ],
                            )
                          : _results.isEmpty
                              ? ListView(
                                  physics: const AlwaysScrollableScrollPhysics(),
                                  children: [
                                    const SizedBox(height: 36),
                                    CardSurface(
                                      child: Column(
                                        children: [
                                          Icon(Icons.restaurant_menu_rounded, size: 32, color: context.muted),
                                          const SizedBox(height: 10),
                                          Text(
                                            'No matching messes found',
                                            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: context.ink),
                                          ),
                                          const SizedBox(height: 4),
                                          Text(
                                            'Try a dish in Hinglish, adjust active filters, or tap a popular search below.',
                                            textAlign: TextAlign.center,
                                            style: TextStyle(fontSize: 12.5, color: context.muted),
                                          ),
                                          if (_suggestedQueries.isNotEmpty) ...[
                                            const SizedBox(height: 14),
                                            Wrap(
                                              spacing: 8,
                                              runSpacing: 8,
                                              alignment: WrapAlignment.center,
                                              children: [
                                                for (final term in _suggestedQueries)
                                                  ActionChip(
                                                    label: Text(term, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: context.ink)),
                                                    backgroundColor: context.subtle,
                                                    side: BorderSide(color: context.stroke),
                                                    onPressed: () => _applySuggestion(term),
                                                  ),
                                              ],
                                            ),
                                          ],
                                        ],
                                      ),
                                    ),
                                  ],
                                )
                              : GridView.builder(
                                  physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
                                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                                    crossAxisCount: 2,
                                    mainAxisSpacing: 12,
                                    crossAxisSpacing: 12,
                                    childAspectRatio: 0.63,
                                  ),
                                  itemCount: _results.length,
                                  itemBuilder: (_, i) {
                                    final p = _results[i];
                                    final isClosed = !p.isOpen;
                                    final matchedNames = p.matchedDishes.map((d) => d.name).take(2).join(', ');
                                    return InkWell(
                                      borderRadius: BorderRadius.circular(14),
                                      onTap: () {
                                        if (_controller.text.trim().isNotEmpty) {
                                          appState.recordRecentSearch(_controller.text.trim());
                                        }
                                        Navigator.push(context, messRoute(MessDetailScreen(provider: p)));
                                      },
                                      child: Container(
                                        padding: const EdgeInsets.all(8),
                                        decoration: BoxDecoration(
                                          color: isClosed ? const Color(0xFF141416) : context.card,
                                          borderRadius: BorderRadius.circular(14),
                                          border: Border.all(
                                            color: isClosed ? const Color(0xFF27272A) : context.stroke,
                                          ),
                                        ),
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            MessCoverVisual(
                                              imageUrl: p.coverPath,
                                              aspectRatio: 16 / 9,
                                              radius: 10,
                                              closed: isClosed,
                                              caption: p.startingMealPrice != null ? '₹${p.startingMealPrice}/meal' : null,
                                            ),
                                            const SizedBox(height: 8),
                                            Text(
                                              p.name,
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: TextStyle(
                                                fontSize: 13.5,
                                                fontWeight: FontWeight.w800,
                                                color: isClosed ? Colors.white : context.ink,
                                              ),
                                            ),
                                            const SizedBox(height: 4),
                                            Row(
                                              children: [
                                                RatingBadge(rating: p.rating, compact: true),
                                                const SizedBox(width: 6),
                                                Expanded(
                                                  child: Text(
                                                    isClosed ? 'Closed Today' : (p.supportsDelivery ? 'Self Delivery' : 'Pickup'),
                                                    maxLines: 1,
                                                    overflow: TextOverflow.ellipsis,
                                                    style: TextStyle(
                                                      fontSize: 10.5,
                                                      fontWeight: FontWeight.w700,
                                                      color: isClosed
                                                          ? const Color(0xFFE4E4E7)
                                                          : (p.supportsDelivery ? ThaliColors.primary : context.muted),
                                                    ),
                                                  ),
                                                ),
                                              ],
                                            ),
                                            const SizedBox(height: 6),
                                            if (matchedNames.isNotEmpty)
                                              Container(
                                                width: double.infinity,
                                                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 4),
                                                decoration: BoxDecoration(
                                                  color: isClosed
                                                      ? const Color(0xFF1F2330)
                                                      : ThaliColors.primary.withValues(alpha: 0.08),
                                                  borderRadius: BorderRadius.circular(8),
                                                ),
                                                child: Text(
                                                  'Dish: $matchedNames',
                                                  maxLines: 2,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: TextStyle(
                                                    fontSize: 10.5,
                                                    fontWeight: FontWeight.w700,
                                                    color: isClosed ? const Color(0xFFE4E4E7) : ThaliColors.primary,
                                                  ),
                                                ),
                                              )
                                            else
                                              Text(
                                                p.area.isNotEmpty ? '${p.area} · ${p.dietarySummary}' : p.dietarySummary,
                                                maxLines: 2,
                                                overflow: TextOverflow.ellipsis,
                                                style: TextStyle(
                                                  fontSize: 11,
                                                  color: isClosed ? const Color(0xFFA1A1AA) : context.muted,
                                                ),
                                              ),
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
        ),
      ),
    );
  }
}

class _FilterChipPill extends StatelessWidget {
  const _FilterChipPill({
    required this.label,
    required this.active,
    required this.onTap,
  });

  final String label;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(99),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
        decoration: BoxDecoration(
          color: active ? ThaliColors.primary : context.card,
          borderRadius: BorderRadius.circular(99),
          border: Border.all(color: active ? ThaliColors.primary : context.stroke),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: active ? Colors.white : context.ink,
          ),
        ),
      ),
    );
  }
}
