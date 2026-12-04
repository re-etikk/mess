import 'dart:async';

import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';

import '../../core/repositories/mess_repository.dart';
import '../../core/theme/thali_semantic_colors.dart';
import '../../core/theme/thali_theme.dart';
import '../../core/widgets/app_state_scope.dart';
import '../../core/widgets/mess_widgets.dart';
import '../../core/widgets/thali_google_map_view.dart';
import '../../mess_app.dart';

/// Complete your profile (Step 1) -> Location Search (Step 2) -> Confirm Pin Map (Step 3).
class ProfileLocationSetupScreen extends StatefulWidget {
  const ProfileLocationSetupScreen({super.key, this.locationOnly = false});
  final bool locationOnly;

  @override
  State<ProfileLocationSetupScreen> createState() => _ProfileLocationSetupScreenState();
}

class _ProfileLocationSetupScreenState extends State<ProfileLocationSetupScreen> {
  final _nameController = TextEditingController();
  final _searchController = TextEditingController();

  late int _step; // 0 = profile, 1 = location search, 2 = map pin confirm
  String _foodPref = 'veg';
  bool _loadingLocations = false;
  bool _locatingGps = false;
  bool _saving = false;
  Timer? _geocodeDebounce;
  List<Map<String, dynamic>> _predictions = [];

  String _selectedLocality = '';
  String _selectedCity = '';
  String _selectedFormatted = '';
  double? _lat;
  double? _lng;

  @override
  void initState() {
    super.initState();
    _step = widget.locationOnly ? 1 : 0;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final s = AppStateScope.of(context);
      if (s.customerName.isNotEmpty) _nameController.text = s.customerName;
      if (s.foodPreference.isNotEmpty) _foodPref = s.foodPreference;
      if (s.location.isNotEmpty) {
        _selectedLocality = s.location;
        _selectedCity = s.selectedCity;
      }
      _lat = s.userLat;
      _lng = s.userLng;
      _runSearch('');
    });
  }

  @override
  void dispose() {
    _geocodeDebounce?.cancel();
    _nameController.dispose();
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _useCurrentGps() async {
    if (_locatingGps) return;
    setState(() => _locatingGps = true);
    try {
      final serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Please enable GPS/Location services on your phone.')),
          );
        }
        return;
      }
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) {
        perm = await Geolocator.requestPermission();
      }
      if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Location permission denied. Type your area above instead.')),
          );
        }
        return;
      }
      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, timeLimit: Duration(seconds: 12)),
      );
      if (!mounted) return;
      final repo = AppStateScope.of(context).repository;
      final addr = await repo.reverseGeocode(pos.latitude, pos.longitude);
      if (!mounted) return;
      setState(() {
        _lat = pos.latitude;
        _lng = pos.longitude;
        _selectedLocality = addr['locality']?.toString().isNotEmpty == true
            ? addr['locality'].toString()
            : 'Current Location';
        _selectedCity = addr['city']?.toString() ?? '';
        _selectedFormatted = addr['formatted']?.toString() ?? _selectedLocality;
        _step = 2;
      });
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(friendlyCustomerError(e, action: 'detect GPS location'))),
        );
      }
    } finally {
      if (mounted) setState(() => _locatingGps = false);
    }
  }

  Future<void> _runSearch(String query) async {
    setState(() => _loadingLocations = true);
    try {
      final list = await AppStateScope.of(context).repository.searchLocations(query);
      if (!mounted) return;
      setState(() => _predictions = list);
    } finally {
      if (mounted) setState(() => _loadingLocations = false);
    }
  }

  Future<void> _confirmAndSave() async {
    setState(() => _saving = true);
    try {
      final state = AppStateScope.of(context);
      final name = _nameController.text.trim().isNotEmpty ? _nameController.text.trim() : state.customerName;
      final loc = _selectedLocality.isNotEmpty ? _selectedLocality : _searchController.text.trim();
      final city = _selectedCity.isNotEmpty ? _selectedCity : loc;
      if (widget.locationOnly) {
        state.updateLocation(loc, city: city, lat: _lat, lng: _lng);
        if (state.customerId.isNotEmpty) {
          await state.repository.saveProfile(
            userId: state.customerId,
            locality: loc,
            city: city,
            address: _selectedFormatted.isNotEmpty ? _selectedFormatted : loc,
            latitude: _lat,
            longitude: _lng,
          );
        }
        if (mounted) Navigator.pop(context, true);
      } else {
        await state.completeProfileAndLocation(
          name: name,
          foodPref: _foodPref,
          locality: loc,
          city: city,
          address: _selectedFormatted,
          lat: _lat,
          lng: _lng,
        );
        if (mounted) {
          Navigator.of(context).pushAndRemoveUntil(
            messRoute(const MessRootGate()),
            (route) => false,
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(friendlyCustomerError(e, action: 'save location'))),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final titles = ['Complete your profile', 'Location', 'Confirm delivery location'];
    return Scaffold(
      backgroundColor: context.card,
      appBar: AppBar(
        leading: (_step > (widget.locationOnly ? 1 : 0) || widget.locationOnly)
            ? IconButton(
                icon: const Icon(Icons.chevron_left_rounded, size: 26),
                onPressed: () {
                  if (_step > (widget.locationOnly ? 1 : 0)) {
                    setState(() => _step--);
                  } else {
                    Navigator.maybePop(context);
                  }
                },
              )
            : null,
        title: Text(titles[_step]),
        bottom: const PreferredSize(preferredSize: Size.fromHeight(1), child: Divider(height: 1)),
      ),
      body: SafeArea(
        child: _step == 0
            ? _buildProfileStep()
            : (_step == 1 ? _buildLocationSearchStep() : _buildMapConfirmStep()),
      ),
    );
  }

  Widget _buildProfileStep() {
    final ready = _nameController.text.trim().isNotEmpty;
    return Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('What should we call you?', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: context.ink)),
          const SizedBox(height: 10),
          TextField(
            controller: _nameController,
            textCapitalization: TextCapitalization.words,
            onChanged: (_) => setState(() {}),
            decoration: const InputDecoration(hintText: 'Enter your nickname or full name'),
          ),
          const SizedBox(height: 22),
          Text("What's your food preference?", style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: context.ink)),
          const SizedBox(height: 12),
          Row(
            children: [
              _PrefPill(
                label: 'Veg',
                isVeg: true,
                selected: _foodPref == 'veg',
                onTap: () => setState(() => _foodPref = 'veg'),
              ),
              const SizedBox(width: 12),
              _PrefPill(
                label: 'Non Veg',
                isVeg: false,
                selected: _foodPref == 'non_veg',
                onTap: () => setState(() => _foodPref = 'non_veg'),
              ),
            ],
          ),
          const Spacer(),
          MessActionButton(
            label: 'Continue',
            onPressed: ready ? () => setState(() => _step = 1) : null,
          ),
        ],
      ),
    );
  }

  Widget _buildLocationSearchStep() {
    return Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Enter your area or apartment name', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: context.ink)),
          const SizedBox(height: 10),
          TextField(
            controller: _searchController,
            onChanged: (v) {
              setState(() {});
              _runSearch(v);
            },
            decoration: InputDecoration(
              hintText: 'Search location or apartment',
              prefixIcon: Icon(Icons.search_rounded, size: 20, color: context.muted),
              suffixIcon: _searchController.text.isNotEmpty
                  ? IconButton(
                      icon: const Icon(Icons.close_rounded, size: 18),
                      onPressed: () {
                        _searchController.clear();
                        _runSearch('');
                        setState(() {});
                      },
                    )
                  : null,
            ),
          ),
          const SizedBox(height: 12),
          InkWell(
            onTap: _locatingGps ? null : _useCurrentGps,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 10),
              child: Row(
                children: [
                  _locatingGps
                      ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.my_location_rounded, size: 18, color: ThaliColors.primary),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      _locatingGps ? 'Detecting your live GPS location...' : 'Use current GPS location',
                      style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: ThaliColors.primary),
                    ),
                  ),
                  Icon(Icons.chevron_right_rounded, size: 18, color: context.muted),
                ],
              ),
            ),
          ),
          const Divider(),
          const SizedBox(height: 10),
          Text('SEARCH RESULTS', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: context.hint, letterSpacing: 0.7)),
          const SizedBox(height: 6),
          Expanded(
            child: _loadingLocations
                ? const ThaliLoadingView(label: 'Searching places...')
                : _predictions.isEmpty
                    ? Center(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text('Type any area, locality, or city in India', style: TextStyle(fontSize: 13, color: context.muted)),
                            if (_searchController.text.trim().isNotEmpty) ...[
                              const SizedBox(height: 10),
                              OutlinedButton(
                                onPressed: () => setState(() {
                                  _selectedLocality = _searchController.text.trim();
                                  _selectedCity = _searchController.text.trim();
                                  _selectedFormatted = _searchController.text.trim();
                                  _step = 2;
                                }),
                                child: Text('Use "${_searchController.text.trim()}"'),
                              ),
                            ],
                          ],
                        ),
                      )
                    : ListView.separated(
                        itemCount: _predictions.length,
                        separatorBuilder: (_, __) => const Divider(),
                        itemBuilder: (_, i) {
                          final item = _predictions[i];
                          final main = item['main_text']?.toString() ?? item['description']?.toString() ?? '';
                          final sub = item['secondary_text']?.toString() ?? '';
                          return ListTile(
                            contentPadding: EdgeInsets.zero,
                            leading: Icon(Icons.location_on_outlined, color: context.ink),
                            title: Text(main, style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: context.ink)),
                            subtitle: sub.isNotEmpty ? Text(sub, style: TextStyle(fontSize: 12, color: context.muted)) : null,
                            onTap: () async {
                              double? lat = (item['latitude'] as num?)?.toDouble();
                              double? lng = (item['longitude'] as num?)?.toDouble();
                              String locMain = main;
                              String citySub = sub.split(',').first.trim();
                              String formatted = item['description']?.toString() ?? main;
                              final pid = item['place_id']?.toString() ?? '';
                              Map<String, dynamic> details = const {};
                              if ((lat == null || lng == null) && pid.isNotEmpty && !pid.startsWith('osm-') && !pid.startsWith('prov-area-')) {
                                setState(() => _loadingLocations = true);
                                details = await AppStateScope.of(context, listen: false).repository.fetchPlaceDetails(pid);
                                if (!mounted) return;
                                lat = (details['latitude'] as num?)?.toDouble();
                                lng = (details['longitude'] as num?)?.toDouble();
                                if ((details['locality']?.toString() ?? '').isNotEmpty) {
                                  locMain = details['locality'].toString();
                                }
                                if ((details['city']?.toString() ?? '').isNotEmpty) {
                                  citySub = details['city'].toString();
                                }
                                if ((details['formatted']?.toString() ?? '').isNotEmpty) {
                                  formatted = details['formatted'].toString();
                                }
                              }
                              final buildingNo = (details['building_no']?.toString() ?? '').isNotEmpty
                                  ? details['building_no'].toString()
                                  : (item['building_no']?.toString() ?? '');
                              final buildingName = (details['building_name']?.toString() ?? '').isNotEmpty
                                  ? details['building_name'].toString()
                                  : (item['building_name']?.toString() ?? '');
                              final street = (details['street']?.toString() ?? '').isNotEmpty
                                  ? details['street'].toString()
                                  : (item['street']?.toString() ?? '');
                              final pin = (details['pincode']?.toString() ?? '').isNotEmpty
                                  ? details['pincode'].toString()
                                  : (item['pincode']?.toString() ?? '');
                              if (!mounted) return;
                              final preciseLead = [buildingNo, buildingName, street]
                                  .where((s) => s.trim().isNotEmpty)
                                  .toList();
                              final preciseLoc = preciseLead.isNotEmpty
                                  ? '${preciseLead.take(2).join(', ')}${locMain.isNotEmpty && !preciseLead.contains(locMain) ? ', $locMain' : ''}'
                                  : locMain;
                              setState(() {
                                _loadingLocations = false;
                                _selectedLocality = preciseLoc.isNotEmpty ? preciseLoc : locMain;
                                _selectedCity = pin.isNotEmpty && citySub.isNotEmpty ? '$citySub ($pin)' : citySub;
                                _selectedFormatted = formatted;
                                _lat = lat;
                                _lng = lng;
                                _step = 2;
                              });
                            },
                          );
                        },
                      ),
          ),
          MessActionButton(
            label: 'Continue',
            onPressed: _searchController.text.trim().isNotEmpty || _selectedLocality.isNotEmpty
                ? () {
                    if (_selectedLocality.isEmpty) {
                      _selectedLocality = _searchController.text.trim();
                      _selectedCity = _searchController.text.trim();
                      _selectedFormatted = _searchController.text.trim();
                    }
                    setState(() => _step = 2);
                  }
                : null,
          ),
        ],
      ),
    );
  }

  Widget _buildMapConfirmStep() {
    final shownLoc = _selectedLocality.isNotEmpty ? _selectedLocality : 'Selected Area';
    final mapLat = _lat ?? 28.6273;
    final mapLng = _lng ?? 77.3649;
    return Column(
      children: [
        Expanded(
          child: Stack(
            children: [
              ThaliGoogleMapView(
                initialLat: mapLat,
                initialLng: mapLng,
                zoom: 15.5,
                myLocationEnabled: _lat != null && _lng != null,
                markers: {
                  Marker(
                    markerId: const MarkerId('selected_pin'),
                    position: LatLng(mapLat, mapLng),
                  ),
                },
                onCameraIdleLatLng: (newLat, newLng) {
                  _geocodeDebounce?.cancel();
                  _geocodeDebounce = Timer(const Duration(milliseconds: 550), () async {
                    if (!mounted) return;
                    if ((newLat - mapLat).abs() < 0.0004 && (newLng - mapLng).abs() < 0.0004) return;
                    final addr = await AppStateScope.of(context, listen: false).repository.reverseGeocode(newLat, newLng);
                    if (!mounted || addr.isEmpty) return;
                    final bNo = addr['building_no']?.toString().trim() ?? '';
                    final bName = addr['building_name']?.toString().trim() ?? '';
                    final stName = addr['street']?.toString().trim() ?? '';
                    final rawLoc = addr['locality']?.toString().trim() ?? '';
                    final pin = addr['pincode']?.toString().trim() ?? '';
                    final precisePrefix = [bNo, bName, stName].where((v) => v.isNotEmpty).take(2).toList();
                    final combinedLocality = precisePrefix.isNotEmpty
                        ? '${precisePrefix.join(', ')}${rawLoc.isNotEmpty && !precisePrefix.contains(rawLoc) ? ', $rawLoc' : ''}'
                        : rawLoc;
                    final rawCity = addr['city']?.toString().trim() ?? '';
                    setState(() {
                      _lat = newLat;
                      _lng = newLng;
                      if (combinedLocality.isNotEmpty) {
                        _selectedLocality = combinedLocality;
                      }
                      if (rawCity.isNotEmpty) {
                        _selectedCity = pin.isNotEmpty ? '$rawCity ($pin)' : rawCity;
                      }
                      if ((addr['formatted']?.toString() ?? '').isNotEmpty) {
                        _selectedFormatted = addr['formatted'].toString();
                      }
                    });
                  });
                },
              ),
              Center(
                child: IgnorePointer(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                        decoration: BoxDecoration(
                          color: context.isDark ? context.subtle : ThaliColors.ink,
                          borderRadius: BorderRadius.circular(10),
                          boxShadow: const [BoxShadow(color: Color(0x33000000), blurRadius: 12, offset: Offset(0, 4))],
                        ),
                        child: Column(
                          children: [
                            Text('Delivering to $shownLoc', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Colors.white)),
                            const Text('Drag map to fine-tune pin', style: TextStyle(fontSize: 10, color: Color(0xFFD4D4D8))),
                          ],
                        ),
                      ),
                      const SizedBox(height: 6),
                      Container(
                        padding: const EdgeInsets.all(6),
                        decoration: BoxDecoration(color: ThaliColors.primary.withValues(alpha: 0.2), shape: BoxShape.circle),
                        child: const Icon(Icons.location_on_rounded, size: 34, color: ThaliColors.primary),
                      ),
                    ],
                  ),
                ),
              ),
              Positioned(
                right: 14,
                bottom: 14,
                child: FloatingActionButton.small(
                  heroTag: 'gps_locate_btn',
                  backgroundColor: context.card,
                  foregroundColor: ThaliColors.primary,
                  onPressed: _locatingGps ? null : _useCurrentGps,
                  child: _locatingGps
                      ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.my_location_rounded),
                ),
              ),
            ],
          ),
        ),
        Container(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 20),
          decoration: BoxDecoration(
            color: context.card,
            border: Border(top: BorderSide(color: context.stroke)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('DELIVERY LOCATION', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: context.muted, letterSpacing: 0.7)),
              const SizedBox(height: 8),
              Row(
                children: [
                  const Icon(Icons.location_on_rounded, size: 22, color: ThaliColors.primary),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(shownLoc, style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800, color: context.ink)),
                        if (_selectedFormatted.isNotEmpty && _selectedFormatted != shownLoc)
                          Text(_selectedFormatted, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12, color: context.muted)),
                      ],
                    ),
                  ),
                  TextButton(
                    onPressed: () => setState(() => _step = 1),
                    child: const Text('CHANGE', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: ThaliColors.primary)),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              MessActionButton(
                label: 'Confirm Location',
                loading: _saving,
                onPressed: _confirmAndSave,
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _PrefPill extends StatelessWidget {
  const _PrefPill({required this.label, required this.isVeg, required this.selected, required this.onTap});
  final String label;
  final bool isVeg;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final bd = selected ? (isVeg ? ThaliColors.green : ThaliColors.primary) : context.stroke;
    final bg = selected ? (isVeg ? context.greenSoft : context.primarySoft) : context.card;
    final textCol = selected ? (isVeg ? context.greenInk : ThaliColors.primary) : context.ink;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(99),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(99), border: Border.all(color: bd, width: selected ? 1.5 : 1)),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            VegIndicator(isVeg: isVeg, size: 15),
            const SizedBox(width: 8),
            Text(label, style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: textCol)),
          ],
        ),
      ),
    );
  }
}
