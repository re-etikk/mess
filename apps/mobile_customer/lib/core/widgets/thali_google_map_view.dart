import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';

import '../theme/thali_semantic_colors.dart';
import '../theme/thali_theme.dart';

/// Interactive Google Maps wrapper with test-binding safety and multi-marker support.
class ThaliGoogleMapView extends StatefulWidget {
  const ThaliGoogleMapView({
    super.key,
    required this.initialLat,
    required this.initialLng,
    this.zoom = 15,
    this.markers = const {},
    this.interactive = true,
    this.myLocationEnabled = false,
    this.onCameraIdleLatLng,
    this.onTap,
  });

  final double initialLat;
  final double initialLng;
  final double zoom;
  final Set<Marker> markers;
  final bool interactive;
  final bool myLocationEnabled;
  final void Function(double lat, double lng)? onCameraIdleLatLng;
  final VoidCallback? onTap;

  @override
  State<ThaliGoogleMapView> createState() => _ThaliGoogleMapViewState();
}

class _ThaliGoogleMapViewState extends State<ThaliGoogleMapView> {
  GoogleMapController? _controller;
  LatLng? _currentTarget;

  bool get _isWidgetTest =>
      WidgetsBinding.instance.runtimeType.toString().contains('TestWidgets');

  @override
  void initState() {
    super.initState();
    _currentTarget = LatLng(widget.initialLat, widget.initialLng);
  }

  @override
  void didUpdateWidget(covariant ThaliGoogleMapView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if ((oldWidget.initialLat - widget.initialLat).abs() > 0.0001 ||
        (oldWidget.initialLng - widget.initialLng).abs() > 0.0001) {
      final next = LatLng(widget.initialLat, widget.initialLng);
      _currentTarget = next;
      _controller?.animateCamera(CameraUpdate.newLatLng(next));
    }
  }

  @override
  void dispose() {
    _controller?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_isWidgetTest || (kIsWeb && false)) {
      return Container(
        color: context.subtle,
        alignment: Alignment.center,
        child: const Icon(Icons.map_rounded, color: ThaliColors.primary, size: 32),
      );
    }

    return GoogleMap(
      initialCameraPosition: CameraPosition(
        target: LatLng(widget.initialLat, widget.initialLng),
        zoom: widget.zoom,
      ),
      markers: widget.markers,
      myLocationEnabled: widget.myLocationEnabled,
      myLocationButtonEnabled: false,
      zoomControlsEnabled: widget.interactive,
      compassEnabled: widget.interactive,
      scrollGesturesEnabled: widget.interactive,
      zoomGesturesEnabled: widget.interactive,
      rotateGesturesEnabled: widget.interactive,
      tiltGesturesEnabled: false,
      mapToolbarEnabled: false,
      onMapCreated: (c) => _controller = c,
      onTap: (_) => widget.onTap?.call(),
      onCameraMove: (pos) => _currentTarget = pos.target,
      onCameraIdle: () {
        final t = _currentTarget;
        if (t != null && widget.onCameraIdleLatLng != null) {
          widget.onCameraIdleLatLng!(t.latitude, t.longitude);
        }
      },
    );
  }
}
