import 'dart:convert';
import 'dart:typed_data';
import 'dart:ui' as ui;

class CroppedMediaResult {
  const CroppedMediaResult({
    required this.dataUrl,
    required this.width,
    required this.height,
  });

  final String dataUrl;
  final int width;
  final int height;
}

/// Center-crops [rawBytes] onto an exact 16:9 canvas (default 1200x675) and
/// steps down proportionally if needed so the encoded PNG data URI stays comfortably
/// below the server upload ceiling.
Future<CroppedMediaResult> cropCoverBytes16x9(Uint8List rawBytes) =>
    _centerCropToPng(
      rawBytes,
      aspectRatio: 16 / 9,
      sizeCandidates: const [
        (1200, 675),
        (960, 540),
        (800, 450),
      ],
    );

/// Center-crops [rawBytes] onto a 1:1 square avatar canvas (default 512x512).
Future<CroppedMediaResult> cropLogoBytes1x1(Uint8List rawBytes) =>
    _centerCropToPng(
      rawBytes,
      aspectRatio: 1.0,
      sizeCandidates: const [
        (512, 512),
        (384, 384),
        (256, 256),
      ],
    );

Future<CroppedMediaResult> _centerCropToPng(
  Uint8List rawBytes, {
  required double aspectRatio,
  required List<(int, int)> sizeCandidates,
}) async {
  final codec = await ui.instantiateImageCodec(rawBytes);
  final frame = await codec.getNextFrame();
  final src = frame.image;
  try {
    final srcW = src.width.toDouble();
    final srcH = src.height.toDouble();
    final srcAspect = srcW / srcH;

    double cropW = srcW;
    double cropH = srcH;
    double offsetX = 0;
    double offsetY = 0;

    if (srcAspect > aspectRatio) {
      cropW = srcH * aspectRatio;
      offsetX = (srcW - cropW) / 2.0;
    } else if (srcAspect < aspectRatio) {
      cropH = srcW / aspectRatio;
      offsetY = (srcH - cropH) / 2.0;
    }

    final srcRect = ui.Rect.fromLTWH(offsetX, offsetY, cropW, cropH);

    for (final (targetW, targetH) in sizeCandidates) {
      final recorder = ui.PictureRecorder();
      final canvas = ui.Canvas(recorder);
      final dstRect = ui.Rect.fromLTWH(0, 0, targetW.toDouble(), targetH.toDouble());
      canvas.drawImageRect(
        src,
        srcRect,
        dstRect,
        ui.Paint()..filterQuality = ui.FilterQuality.high,
      );
      final picture = recorder.endRecording();
      final rendered = await picture.toImage(targetW, targetH);
      final byteData = await rendered.toByteData(format: ui.ImageByteFormat.png);
      rendered.dispose();
      picture.dispose();

      if (byteData == null) continue;
      final pngBytes = byteData.buffer.asUint8List();
      final dataUrl = 'data:image/png;base64,${base64Encode(pngBytes)}';
      if (dataUrl.length <= 2800000 || (targetW, targetH) == sizeCandidates.last) {
        return CroppedMediaResult(dataUrl: dataUrl, width: targetW, height: targetH);
      }
    }

    return CroppedMediaResult(
      dataUrl: 'data:image/jpeg;base64,${base64Encode(rawBytes)}',
      width: sizeCandidates.first.$1,
      height: sizeCandidates.first.$2,
    );
  } finally {
    src.dispose();
    codec.dispose();
  }
}
