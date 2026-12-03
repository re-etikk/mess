import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';

import '../../core/repositories/http_mess_repository.dart';
import '../../core/theme/thali_semantic_colors.dart';
import '../../core/theme/thali_theme.dart';
import '../../core/widgets/app_state_scope.dart';

class CustomerChatScreen extends StatefulWidget {
  const CustomerChatScreen({
    super.key,
    required this.providerId,
    required this.providerName,
  });

  final String providerId;
  final String providerName;

  @override
  State<CustomerChatScreen> createState() => _CustomerChatScreenState();
}

class _CustomerChatScreenState extends State<CustomerChatScreen> {
  final _messageController = TextEditingController();
  final _scrollController = ScrollController();

  List<Map<String, dynamic>> _messages = [];
  bool _loading = true;
  bool _loadingOlder = false;
  bool _hasMoreOlder = false;
  bool _isPolling = false;
  bool _uploadingPhoto = false;
  String? _loadError;
  Timer? _pollTimer;

  String get _baseUrl {
    final repo = AppStateScope.of(context).repository;
    if (repo is HttpMessRepository) return repo.baseUrl;
    return const String.fromEnvironment('API_BASE_URL', defaultValue: 'https://www.thali.store');
  }

  Map<String, String> _headers({bool json = false}) {
    final token = AppStateScope.of(context).authToken;
    return {
      if (json) 'Content-Type': 'application/json',
      if (token.isNotEmpty) 'Authorization': 'Bearer $token',
    };
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadMessages(scrollToBottom: true);
      _pollTimer = Timer.periodic(const Duration(seconds: 4), (_) {
        _loadMessages(silent: true);
      });
    });
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    _messageController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _loadMessages({bool silent = false, bool scrollToBottom = false}) async {
    if (_isPolling) return;
    final state = AppStateScope.of(context);
    if (state.customerId.isEmpty) {
      if (mounted && _loading) setState(() => _loading = false);
      return;
    }

    _isPolling = true;
    try {
      final uri = Uri.parse(
        '$_baseUrl/api/chat/messages?provider_id=${Uri.encodeQueryComponent(widget.providerId)}&customer_id=${Uri.encodeQueryComponent(state.customerId)}',
      );
      final res = await http.get(uri, headers: _headers()).timeout(const Duration(seconds: 10));
      if (!mounted) return;
      if (res.statusCode == 200) {
        final decoded = jsonDecode(res.body) as Map<String, dynamic>;
        final serverList = (decoded['messages'] as List<dynamic>? ?? [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();

        final prevLastId = _messages.lastOrNull?['id']?.toString();
        final nextLastId = serverList.lastOrNull?['id']?.toString();
        final shouldScroll = scrollToBottom || (nextLastId != null && nextLastId != prevLastId && _isNearBottom());

        _mergeServerMessages(serverList);
        if (mounted) {
          setState(() {
            _loading = false;
            _loadError = null;
            if (!silent) _hasMoreOlder = serverList.length >= 100;
          });
        }
        if (shouldScroll) _jumpToBottomSoon();
      } else if (!silent && mounted) {
        setState(() {
          _loading = false;
          _loadError = 'Could not load messages (${res.statusCode}).';
        });
      }
    } catch (_) {
      if (!silent && mounted) {
        setState(() {
          _loading = false;
          _loadError = 'Network issue loading messages. Pull or tap retry.';
        });
      }
    } finally {
      _isPolling = false;
    }
  }

  Future<void> _loadOlderMessages() async {
    if (_loadingOlder || _messages.isEmpty) return;
    final state = AppStateScope.of(context);
    final oldestCreatedAt = _messages.first['created_at']?.toString() ?? '';
    if (oldestCreatedAt.isEmpty) return;

    setState(() => _loadingOlder = true);
    try {
      final uri = Uri.parse(
        '$_baseUrl/api/chat/messages?provider_id=${Uri.encodeQueryComponent(widget.providerId)}&customer_id=${Uri.encodeQueryComponent(state.customerId)}&before=${Uri.encodeQueryComponent(oldestCreatedAt)}',
      );
      final res = await http.get(uri, headers: _headers()).timeout(const Duration(seconds: 10));
      if (!mounted) return;
      if (res.statusCode == 200) {
        final decoded = jsonDecode(res.body) as Map<String, dynamic>;
        final older = (decoded['messages'] as List<dynamic>? ?? [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();
        final existingIds = _messages.map((m) => m['id']?.toString()).toSet();
        final uniqueOlder = older.where((m) => !existingIds.contains(m['id']?.toString())).toList();
        setState(() {
          _messages = [...uniqueOlder, ..._messages];
          _hasMoreOlder = older.length >= 100;
        });
      }
    } catch (_) {
      // Ignore silent failure on older pagination
    } finally {
      if (mounted) setState(() => _loadingOlder = false);
    }
  }

  void _mergeServerMessages(List<Map<String, dynamic>> serverList) {
    final pendingOrFailed = _messages.where((m) {
      final local = m['_local_status']?.toString();
      return local == 'sending' || local == 'failed';
    }).toList();

    final serverIds = serverList.map((m) => m['id']?.toString()).toSet();
    final merged = [
      ...serverList,
      ...pendingOrFailed.where((p) => !serverIds.contains(p['id']?.toString())),
    ];

    if (mounted) {
      setState(() => _messages = merged);
    }
  }

  bool _isNearBottom() {
    if (!_scrollController.hasClients) return true;
    final maxScroll = _scrollController.position.maxScrollExtent;
    return (maxScroll - _scrollController.offset) < 160;
  }

  void _jumpToBottomSoon() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOut,
        );
      }
    });
  }

  Future<void> _sendMessage({String? overrideText, String? attachmentUrl, String? retryTempId}) async {
    final state = AppStateScope.of(context);
    if (state.customerId.isEmpty) return;

    final rawText = (overrideText ?? _messageController.text).trim();
    if (rawText.isEmpty && (attachmentUrl == null || attachmentUrl.isEmpty)) return;

    if (overrideText == null && retryTempId == null) {
      _messageController.clear();
    }

    final tempId = retryTempId ?? 'temp-${DateTime.now().microsecondsSinceEpoch}';
    final optimistic = <String, dynamic>{
      'id': tempId,
      'provider_id': widget.providerId,
      'customer_id': state.customerId,
      'sender_role': 'customer',
      'sender_name': state.customerName.isNotEmpty ? state.customerName : 'Customer',
      'message': rawText.isNotEmpty ? rawText : 'Photo',
      'attachment_url': attachmentUrl,
      'is_read': false,
      'created_at': DateTime.now().toIso8601String(),
      '_local_status': 'sending',
    };

    setState(() {
      if (retryTempId != null) {
        final idx = _messages.indexWhere((m) => m['id'] == retryTempId);
        if (idx >= 0) {
          _messages[idx] = optimistic;
        } else {
          _messages.add(optimistic);
        }
      } else {
        _messages.add(optimistic);
      }
    });
    _jumpToBottomSoon();

    try {
      final res = await http
          .post(
            Uri.parse('$_baseUrl/api/chat/messages'),
            headers: _headers(json: true),
            body: jsonEncode({
              'provider_id': widget.providerId,
              'customer_id': state.customerId,
              'sender_name': state.customerName.isNotEmpty ? state.customerName : 'Customer',
              'message': rawText,
              if (attachmentUrl != null) 'attachment_url': attachmentUrl,
            }),
          )
          .timeout(const Duration(seconds: 12));

      if (!mounted) return;
      final decoded = jsonDecode(res.body) as Map<String, dynamic>;
      if (res.statusCode >= 200 && res.statusCode < 300 && decoded['success'] == true) {
        final saved = Map<String, dynamic>.from(decoded['message'] as Map? ?? optimistic);
        setState(() {
          final idx = _messages.indexWhere((m) => m['id'] == tempId);
          if (idx >= 0) {
            _messages[idx] = saved;
          } else {
            _messages.add(saved);
          }
        });
      } else {
        _markFailed(tempId);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(decoded['error']?.toString() ?? 'Message failed to send. Tap to retry.')),
        );
      }
    } catch (_) {
      if (mounted) _markFailed(tempId);
    }
  }

  void _markFailed(String tempId) {
    setState(() {
      final idx = _messages.indexWhere((m) => m['id'] == tempId);
      if (idx >= 0) {
        _messages[idx] = {..._messages[idx], '_local_status': 'failed'};
      }
    });
  }

  Future<void> _showPhotoSourcePicker() async {
    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      backgroundColor: Theme.of(context).cardColor,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(18))),
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.photo_camera_outlined, color: ThaliColors.primary),
              title: const Text('Take Photo'),
              onTap: () => Navigator.pop(ctx, ImageSource.camera),
            ),
            ListTile(
              leading: const Icon(Icons.photo_library_outlined, color: ThaliColors.primary),
              title: const Text('Choose from Gallery'),
              onTap: () => Navigator.pop(ctx, ImageSource.gallery),
            ),
          ],
        ),
      ),
    );
    if (source == null || !mounted) return;
    await _pickAndUploadPhoto(source);
  }

  Future<void> _pickAndUploadPhoto(ImageSource source) async {
    final state = AppStateScope.of(context);
    if (state.customerId.isEmpty) return;

    try {
      final picked = await ImagePicker().pickImage(source: source, imageQuality: 78, maxWidth: 1440);
      if (picked == null || !mounted) return;

      final bytes = await picked.readAsBytes();
      if (bytes.length > 3 * 1024 * 1024) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Please pick an image smaller than 3 MB.')));
        }
        return;
      }

      setState(() => _uploadingPhoto = true);

      final request = http.MultipartRequest('POST', Uri.parse('$_baseUrl/api/chat/upload'));
      request.headers.addAll(_headers());
      request.fields['provider_id'] = widget.providerId;
      request.fields['customer_id'] = state.customerId;
      request.files.add(http.MultipartFile.fromBytes('file', bytes, filename: picked.name.isNotEmpty ? picked.name : 'photo.jpg'));

      final streamed = await request.send().timeout(const Duration(seconds: 20));
      final res = await http.Response.fromStream(streamed);
      final decoded = jsonDecode(res.body) as Map<String, dynamic>;

      if (!mounted) return;
      if (res.statusCode >= 200 && res.statusCode < 300 && decoded['success'] == true && (decoded['url']?.toString() ?? '').isNotEmpty) {
        final caption = _messageController.text.trim();
        if (caption.isNotEmpty) _messageController.clear();
        await _sendMessage(
          overrideText: caption,
          attachmentUrl: decoded['url'].toString(),
        );
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(decoded['error']?.toString() ?? 'Could not upload photo.')),
        );
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Photo upload failed. Please try again.')));
      }
    } finally {
      if (mounted) setState(() => _uploadingPhoto = false);
    }
  }

  void _openImageViewer(String url) {
    showDialog<void>(
      context: context,
      barrierColor: Colors.black87,
      builder: (ctx) => Dialog.fullscreen(
        backgroundColor: Colors.black,
        child: Stack(
          children: [
            Center(
              child: InteractiveViewer(
                minScale: 0.8,
                maxScale: 4.0,
                child: _buildSafeAttachmentImage(url, fit: BoxFit.contain, maxHeight: double.infinity),
              ),
            ),
            Positioned(
              top: 40,
              right: 16,
              child: IconButton(
                icon: const Icon(Icons.close_rounded, color: Colors.white, size: 28),
                onPressed: () => Navigator.pop(ctx),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSafeAttachmentImage(String url, {BoxFit fit = BoxFit.cover, double maxHeight = 210}) {
    if (url.startsWith('data:image')) {
      try {
        final raw = url.split(',').last;
        final Uint8List decodedBytes = base64Decode(raw);
        return Image.memory(
          decodedBytes,
          fit: fit,
          height: maxHeight.isFinite ? maxHeight : null,
          width: double.infinity,
          errorBuilder: (_, __, ___) => _brokenImagePlaceholder(),
        );
      } catch (_) {
        return _brokenImagePlaceholder();
      }
    }

    return Image.network(
      url,
      fit: fit,
      height: maxHeight.isFinite ? maxHeight : null,
      width: double.infinity,
      loadingBuilder: (_, child, progress) {
        if (progress == null) return child;
        return Container(
          height: 150,
          alignment: Alignment.center,
          color: Colors.black12,
          child: const CircularProgressIndicator(strokeWidth: 2),
        );
      },
      errorBuilder: (_, __, ___) => _brokenImagePlaceholder(),
    );
  }

  Widget _brokenImagePlaceholder() => Container(
        height: 110,
        padding: const EdgeInsets.all(12),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: Colors.black12,
          borderRadius: BorderRadius.circular(10),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.broken_image_outlined, size: 18, color: context.muted),
            const SizedBox(width: 6),
            Text('Image unavailable', style: TextStyle(fontSize: 12, color: context.muted)),
          ],
        ),
      );

  String _formatTime(String? iso) {
    if (iso == null || iso.isEmpty) return '';
    try {
      final dt = DateTime.parse(iso).toLocal();
      final hh = dt.hour % 12 == 0 ? 12 : dt.hour % 12;
      final mm = dt.minute.toString().padLeft(2, '0');
      final ampm = dt.hour >= 12 ? 'PM' : 'AM';
      return '$hh:$mm $ampm';
    } catch (_) {
      return '';
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    final peerBubbleBg = isDark ? theme.cardColor : Colors.white;
    final peerText = theme.colorScheme.onSurface;
    final borderStroke = theme.dividerColor;

    return Scaffold(
      backgroundColor: theme.scaffoldBackgroundColor,
      appBar: AppBar(
        backgroundColor: theme.cardColor,
        titleSpacing: 0,
        title: Row(
          children: [
            CircleAvatar(
              radius: 17,
              backgroundColor: context.primarySoft,
              child: Text(
                widget.providerName.isNotEmpty ? widget.providerName[0].toUpperCase() : 'K',
                style: const TextStyle(fontWeight: FontWeight.w800, color: ThaliColors.primary, fontSize: 14),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    widget.providerName,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800, color: peerText),
                  ),
                  Text(
                    'Kitchen Support',
                    style: TextStyle(fontSize: 11, fontWeight: FontWeight.w500, color: theme.textTheme.bodySmall?.color ?? ThaliColors.muted),
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Refresh',
            onPressed: () => _loadMessages(scrollToBottom: true),
            icon: const Icon(Icons.refresh_rounded, size: 20),
          ),
        ],
      ),
      body: Column(
        children: [
          if (_uploadingPhoto) const LinearProgressIndicator(minHeight: 2, color: ThaliColors.primary),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator(color: ThaliColors.primary))
                : _loadError != null && _messages.isEmpty
                    ? Center(
                        child: Padding(
                          padding: const EdgeInsets.all(24),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(_loadError!, textAlign: TextAlign.center, style: TextStyle(color: peerText)),
                              const SizedBox(height: 12),
                              FilledButton(
                                onPressed: () => _loadMessages(scrollToBottom: true),
                                child: const Text('Retry'),
                              ),
                            ],
                          ),
                        ),
                      )
                    : _messages.isEmpty
                        ? Center(
                            child: Padding(
                              padding: const EdgeInsets.all(24),
                              child: Text(
                                'Ask ${widget.providerName} about today\'s menu, tiffin timing, or your active pass.',
                                textAlign: TextAlign.center,
                                style: TextStyle(color: context.muted, fontSize: 13.5),
                              ),
                            ),
                          )
                        : ListView.builder(
                            controller: _scrollController,
                            padding: const EdgeInsets.fromLTRB(14, 14, 14, 12),
                            itemCount: _messages.length + (_hasMoreOlder ? 1 : 0),
                            itemBuilder: (ctx, idx) {
                              if (_hasMoreOlder && idx == 0) {
                                return Center(
                                  child: Padding(
                                    padding: const EdgeInsets.only(bottom: 12),
                                    child: TextButton(
                                      onPressed: _loadingOlder ? null : _loadOlderMessages,
                                      child: Text(_loadingOlder ? 'Loading...' : 'Load older messages'),
                                    ),
                                  ),
                                );
                              }

                              final msgIdx = _hasMoreOlder ? idx - 1 : idx;
                              final msg = _messages[msgIdx];
                              final isMe = msg['sender_role'] == 'customer';
                              final localStatus = msg['_local_status']?.toString();
                              final attachment = msg['attachment_url']?.toString();
                              final hasAttachment = attachment != null && attachment.isNotEmpty;
                              final textBody = msg['message']?.toString() ?? '';
                              final isRead = msg['is_read'] == true;
                              final timeStr = _formatTime(msg['created_at']?.toString());

                              return Align(
                                alignment: isMe ? Alignment.centerRight : Alignment.centerLeft,
                                child: Container(
                                  margin: const EdgeInsets.only(bottom: 8),
                                  constraints: BoxConstraints(maxWidth: MediaQuery.of(context).size.width * 0.78),
                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                                  decoration: BoxDecoration(
                                    color: isMe ? ThaliColors.primary : peerBubbleBg,
                                    borderRadius: BorderRadius.only(
                                      topLeft: const Radius.circular(16),
                                      topRight: const Radius.circular(16),
                                      bottomLeft: Radius.circular(isMe ? 16 : 4),
                                      bottomRight: Radius.circular(isMe ? 4 : 16),
                                    ),
                                    border: isMe ? null : Border.all(color: borderStroke),
                                  ),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.end,
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      if (hasAttachment) ...[
                                        GestureDetector(
                                          onTap: () => _openImageViewer(attachment),
                                          child: ClipRRect(
                                            borderRadius: BorderRadius.circular(10),
                                            child: _buildSafeAttachmentImage(attachment),
                                          ),
                                        ),
                                        if (textBody.isNotEmpty && textBody != 'Photo') const SizedBox(height: 6),
                                      ],
                                      if (!hasAttachment || (textBody.isNotEmpty && textBody != 'Photo'))
                                        Align(
                                          alignment: Alignment.centerLeft,
                                          child: Text(
                                            textBody,
                                            style: TextStyle(
                                              color: isMe ? Colors.white : peerText,
                                              fontSize: 13.5,
                                              height: 1.35,
                                            ),
                                          ),
                                        ),
                                      const SizedBox(height: 4),
                                      Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          if (timeStr.isNotEmpty)
                                            Text(
                                              timeStr,
                                              style: TextStyle(
                                                fontSize: 10,
                                                color: isMe ? Colors.white70 : context.muted,
                                              ),
                                            ),
                                          if (isMe) ...[
                                            const SizedBox(width: 4),
                                            if (localStatus == 'sending')
                                              const Icon(Icons.schedule_rounded, size: 12, color: Colors.white70)
                                            else if (localStatus == 'failed')
                                              GestureDetector(
                                                onTap: () => _sendMessage(
                                                  overrideText: textBody == 'Photo' && hasAttachment ? '' : textBody,
                                                  attachmentUrl: attachment,
                                                  retryTempId: msg['id']?.toString(),
                                                ),
                                                child: const Row(
                                                  mainAxisSize: MainAxisSize.min,
                                                  children: [
                                                    Icon(Icons.error_outline_rounded, size: 13, color: Colors.amberAccent),
                                                    SizedBox(width: 3),
                                                    Text('Retry', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: Colors.amberAccent)),
                                                  ],
                                                ),
                                              )
                                            else
                                              Icon(
                                                isRead ? Icons.done_all_rounded : Icons.done_rounded,
                                                size: 14,
                                                color: isRead ? Colors.lightBlueAccent : Colors.white70,
                                              ),
                                          ],
                                        ],
                                      ),
                                    ],
                                  ),
                                ),
                              );
                            },
                          ),
          ),
          SafeArea(
            top: false,
            child: Container(
              padding: const EdgeInsets.fromLTRB(8, 8, 12, 10),
              decoration: BoxDecoration(
                color: theme.cardColor,
                border: Border(top: BorderSide(color: borderStroke)),
              ),
              child: Row(
                children: [
                  IconButton(
                    icon: Icon(Icons.photo_camera_outlined, color: context.muted),
                    onPressed: _uploadingPhoto ? null : _showPhotoSourcePicker,
                  ),
                  Expanded(
                    child: TextField(
                      controller: _messageController,
                      minLines: 1,
                      maxLines: 4,
                      textInputAction: TextInputAction.send,
                      onSubmitted: (_) => _sendMessage(),
                      decoration: const InputDecoration(
                        hintText: 'Message kitchen...',
                        contentPadding: EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  CircleAvatar(
                    backgroundColor: ThaliColors.primary,
                    child: IconButton(
                      icon: const Icon(Icons.send_rounded, color: Colors.white, size: 18),
                      onPressed: () => _sendMessage(),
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
}
