import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';

class PartnerGoogleMapView extends StatefulWidget {
  const PartnerGoogleMapView({
    super.key,
    required this.initialLat,
    required this.initialLng,
    this.zoom = 16.0,
    this.markers = const {},
    this.myLocationEnabled = false,
    this.onCameraIdleLatLng,
    this.onTapLatLng,
  });

  final double initialLat;
  final double initialLng;
  final double zoom;
  final Set<Marker> markers;
  final bool myLocationEnabled;
  final void Function(double lat, double lng)? onCameraIdleLatLng;
  final void Function(double lat, double lng)? onTapLatLng;

  @override
  State<PartnerGoogleMapView> createState() => _PartnerGoogleMapViewState();
}

class _PartnerGoogleMapViewState extends State<PartnerGoogleMapView> {
  final Completer<GoogleMapController> _controller = Completer<GoogleMapController>();
  LatLng? _currentTarget;

  @override
  void didUpdateWidget(covariant PartnerGoogleMapView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if ((oldWidget.initialLat - widget.initialLat).abs() > 0.0001 ||
        (oldWidget.initialLng - widget.initialLng).abs() > 0.0001) {
      _animateTo(widget.initialLat, widget.initialLng);
    }
  }

  Future<void> _animateTo(double lat, double lng) async {
    if (!_controller.isCompleted) return;
    final ctrl = await _controller.future;
    await ctrl.animateCamera(
      CameraUpdate.newLatLngZoom(LatLng(lat, lng), widget.zoom),
    );
  }

  @override
  Widget build(BuildContext context) {
    return GoogleMap(
      initialCameraPosition: CameraPosition(
        target: LatLng(widget.initialLat, widget.initialLng),
        zoom: widget.zoom,
      ),
      markers: widget.markers,
      myLocationEnabled: widget.myLocationEnabled,
      myLocationButtonEnabled: false,
      zoomControlsEnabled: false,
      mapToolbarEnabled: false,
      compassEnabled: false,
      gestureRecognizers: const <Factory<OneSequenceGestureRecognizer>>{
        Factory<EagerGestureRecognizer>(EagerGestureRecognizer.new),
      },
      onMapCreated: (c) {
        if (!_controller.isCompleted) _controller.complete(c);
      },
      onTap: (pos) => widget.onTapLatLng?.call(pos.latitude, pos.longitude),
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
