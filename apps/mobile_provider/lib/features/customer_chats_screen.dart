import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/theme/thali_partner_theme.dart';
import '../core/widgets/partner_widgets.dart';
import '../models/models.dart';
import '../services/provider_api_service.dart';

class CustomerChatsScreen extends StatefulWidget {
  const CustomerChatsScreen({
    super.key,
    required this.session,
    this.onBack,
    this.initialCustomerId,
    this.initialCustomerName,
  });

  final ProviderSession session;
  final VoidCallback? onBack;
  final String? initialCustomerId;
  final String? initialCustomerName;

  @override
  State<CustomerChatsScreen> createState() => _CustomerChatsScreenState();
}

class _CustomerChatsScreenState extends State<CustomerChatsScreen> {
  final _messageController = TextEditingController();
  final _scrollController = ScrollController();

  List<Map<String, dynamic>> _conversations = [];
  Map<String, dynamic>? _activeConversation;
  List<Map<String, dynamic>> _messages = [];
  bool _loadingList = true;
  bool _loadingThread = false;
  final bool _loadingOlder = false;
  bool _hasMoreOlder = false;
  bool _isPolling = false;
  bool _uploadingPhoto = false;
  Timer? _pollTimer;

  @override
  void initState() {
    super.initState();
    final initId = widget.initialCustomerId?.trim() ?? '';
    if (initId.isNotEmpty) {
      _activeConversation = {
        'customer_id': initId,
        'customer_name': (widget.initialCustomerName?.trim().isNotEmpty == true)
            ? widget.initialCustomerName!.trim()
            : 'Subscriber',
      };
      _loadingList = false;
      _openThread(_activeConversation!);
    } else {
      _loadConversations();
    }

    _pollTimer = Timer.periodic(const Duration(seconds: 4), (_) {
      if (_activeConversation != null) {
        _loadThreadMessages(silent: true);
      } else {
        _loadConversations(silent: true);
      }
    });
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    _messageController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _loadConversations({bool silent = false}) async {
    if (_isPolling && silent) return;
    if (!silent && mounted) setState(() => _loadingList = true);
    _isPolling = true;
    try {
      final list = await ProviderApiService.fetchChatConversations(widget.session.providerId);
      if (mounted) {
        setState(() {
          _conversations = list;
          _loadingList = false;
        });
      }
    } catch (_) {
      if (mounted && !silent) setState(() => _loadingList = false);
    } finally {
      _isPolling = false;
    }
  }

  Future<void> _openThread(Map<String, dynamic> conv) async {
    setState(() {
      _activeConversation = conv;
      _loadingThread = true;
      _hasMoreOlder = false;
      _messages = [];
    });
    await _loadThreadMessages(scrollToBottom: true);
  }

  void _closeThread() {
    if (widget.initialCustomerId != null && widget.initialCustomerId!.trim().isNotEmpty) {
      if (widget.onBack != null) {
        widget.onBack!();
      } else {
        Navigator.maybePop(context);
      }
      return;
    }
    setState(() {
      _activeConversation = null;
      _messages = [];
    });
    _loadConversations();
  }

  Future<void> _loadThreadMessages({bool silent = false, bool scrollToBottom = false}) async {
    final conv = _activeConversation;
    if (conv == null || _isPolling) return;
    _isPolling = true;
    try {
      final msgs = await ProviderApiService.fetchChatMessages(
        providerId: widget.session.providerId,
        customerId: conv['customer_id'].toString(),
      );
      if (!mounted) return;
      final prevLastId = _messages.lastOrNull?['id']?.toString();
      final nextLastId = msgs.lastOrNull?['id']?.toString();
      final shouldScroll = scrollToBottom || (nextLastId != null && nextLastId != prevLastId && _isNearBottom());

      final pendingOrFailed = _messages.where((m) {
        final st = m['_local_status']?.toString();
        return st == 'sending' || st == 'failed';
      }).toList();
      final serverIds = msgs.map((m) => m['id']?.toString()).toSet();

      setState(() {
        _messages = [
          ...msgs,
          ...pendingOrFailed.where((p) => !serverIds.contains(p['id']?.toString())),
        ];
        _loadingThread = false;
        if (!silent) _hasMoreOlder = msgs.length >= 100;
      });
      if (shouldScroll) _jumpToBottomSoon();
    } catch (_) {
      if (mounted && !silent) setState(() => _loadingThread = false);
    } finally {
      _isPolling = false;
    }
  }

  bool _isNearBottom() {
    if (!_scrollController.hasClients) return true;
    return (_scrollController.position.maxScrollExtent - _scrollController.offset) < 160;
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
    final conv = _activeConversation;
    if (conv == null) return;

    final rawText = (overrideText ?? _messageController.text).trim();
    if (rawText.isEmpty && (attachmentUrl == null || attachmentUrl.isEmpty)) return;

    if (overrideText == null && retryTempId == null) {
      _messageController.clear();
    }

    final tempId = retryTempId ?? 'temp-${DateTime.now().microsecondsSinceEpoch}';
    final optimistic = <String, dynamic>{
      'id': tempId,
      'provider_id': widget.session.providerId,
      'customer_id': conv['customer_id'],
      'sender_role': 'provider',
      'sender_name': widget.session.businessName,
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
      final saved = await ProviderApiService.sendChatMessage(
        providerId: widget.session.providerId,
        customerId: conv['customer_id'].toString(),
        message: rawText,
        senderRole: 'provider',
        senderName: widget.session.businessName,
        senderId: widget.session.userId,
        attachmentUrl: attachmentUrl,
      );
      if (!mounted) return;
      setState(() {
        final idx = _messages.indexWhere((m) => m['id'] == tempId);
        if (idx >= 0) {
          _messages[idx] = saved.isNotEmpty ? saved : {...optimistic, '_local_status': 'sent'};
        } else {
          _messages.add(saved);
        }
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        final idx = _messages.indexWhere((m) => m['id'] == tempId);
        if (idx >= 0) _messages[idx] = {..._messages[idx], '_local_status': 'failed'};
      });
      showPartnerNotice(context, ProviderApiService.friendlyError(e, action: 'send message'), isError: true);
    }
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
    final conv = _activeConversation;
    if (conv == null) return;
    try {
      final picked = await ImagePicker().pickImage(source: source, imageQuality: 78, maxWidth: 1440);
      if (picked == null || !mounted) return;

      final bytes = await picked.readAsBytes();
      if (bytes.length > 3 * 1024 * 1024) {
        if (mounted) showPartnerNotice(context, 'Image must be under 3 MB.', isError: true);
        return;
      }

      setState(() => _uploadingPhoto = true);
      final url = await ProviderApiService.uploadChatImage(
        providerId: widget.session.providerId,
        customerId: conv['customer_id'].toString(),
        bytes: bytes,
        fileName: picked.name.isNotEmpty ? picked.name : 'photo.jpg',
      );
      if (!mounted) return;
      final caption = _messageController.text.trim();
      if (caption.isNotEmpty) _messageController.clear();
      await _sendMessage(overrideText: caption, attachmentUrl: url);
    } catch (e) {
      if (mounted) showPartnerNotice(context, ProviderApiService.friendlyError(e, action: 'upload photo'), isError: true);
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

  Widget _buildSafeAttachmentImage(String url, {BoxFit fit = BoxFit.cover, double maxHeight = 200}) {
    if (url.startsWith('data:image')) {
      try {
        final raw = url.split(',').last;
        final Uint8List decoded = base64Decode(raw);
        return Image.memory(
          decoded,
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
          height: 140,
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
        decoration: BoxDecoration(color: Colors.black12, borderRadius: BorderRadius.circular(10)),
        child: Builder(
          builder: (context) => Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.broken_image_outlined, size: 18, color: context.muted),
              const SizedBox(width: 6),
              Text('Image unavailable', style: TextStyle(fontSize: 12, color: context.muted)),
            ],
          ),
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
    if (_activeConversation != null) {
      return PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) _closeThread();
        },
        child: _buildThreadView(),
      );
    }

    final theme = Theme.of(context);
    final textInk = theme.colorScheme.onSurface;

    return Scaffold(
      backgroundColor: theme.scaffoldBackgroundColor,
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.chevron_left_rounded, size: 26),
          onPressed: widget.onBack ?? () => Navigator.maybePop(context),
        ),
        title: const Text('Customer Inbox'),
      ),
      body: RefreshIndicator(
        color: ThaliColors.primary,
        onRefresh: () => _loadConversations(),
        child: _loadingList
            ? const PartnerSkeletonList(itemCount: 4, cardHeight: 74)
            : _conversations.isEmpty
                ? ListView(
                    physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
                    padding: const EdgeInsets.all(24),
                    children: [
                      const SizedBox(height: 40),
                      CardSurface(
                        padding: const EdgeInsets.all(24),
                        child: Column(
                          children: [
                            Icon(Icons.forum_outlined, size: 40, color: context.muted),
                            const SizedBox(height: 12),
                            Text('No Customer Messages', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: textInk)),
                            const SizedBox(height: 6),
                            Text(
                              'Questions from diners and active subscribers appear here. Tap any subscriber card to start a chat directly.',
                              textAlign: TextAlign.center,
                              style: TextStyle(fontSize: 13, color: context.muted),
                            ),
                          ],
                        ),
                      ),
                    ],
                  )
                : ListView.separated(
                    physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
                    padding: const EdgeInsets.all(16),
                    itemCount: _conversations.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (_, i) {
                      final conv = _conversations[i];
                      final name = conv['customer_name']?.toString().trim().isNotEmpty == true
                          ? conv['customer_name'].toString()
                          : 'Subscriber';
                      final lastMsg = conv['last_message']?.toString() ?? '';
                      final unread = (conv['unread_count'] as num?)?.toInt() ?? 0;
                      final timeLabel = _formatTime(conv['last_message_at']?.toString());

                      return CardSurface(
                        onTap: () => _openThread(conv),
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          children: [
                            CircleAvatar(
                              radius: 22,
                              backgroundColor: context.primarySoft,
                              child: Text(
                                name.isNotEmpty ? name[0].toUpperCase() : 'S',
                                style: const TextStyle(fontWeight: FontWeight.w800, color: ThaliColors.primary),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Expanded(
                                        child: Text(
                                          name,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700, color: textInk),
                                        ),
                                      ),
                                      if (timeLabel.isNotEmpty)
                                        Text(timeLabel, style: TextStyle(fontSize: 10.5, color: context.muted)),
                                    ],
                                  ),
                                  const SizedBox(height: 3),
                                  Row(
                                    children: [
                                      Expanded(
                                        child: Text(
                                          lastMsg,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            fontSize: 12.5,
                                            fontWeight: unread > 0 ? FontWeight.w700 : FontWeight.w400,
                                            color: unread > 0 ? textInk : context.muted,
                                          ),
                                        ),
                                      ),
                                      if (unread > 0) ...[
                                        const SizedBox(width: 8),
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                          decoration: BoxDecoration(color: ThaliColors.primary, borderRadius: BorderRadius.circular(99)),
                                          child: Text(
                                            '$unread',
                                            style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: Colors.white),
                                          ),
                                        ),
                                      ],
                                    ],
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 4),
                            Icon(Icons.chevron_right_rounded, color: context.hint),
                          ],
                        ),
                      );
                    },
                  ),
      ),
    );
  }

  Widget _buildThreadView() {
    final theme = Theme.of(context);
    final peerBubbleBg = theme.cardColor;
    final peerText = theme.colorScheme.onSurface;
    final borderStroke = theme.dividerColor;

    final customerName = _activeConversation?['customer_name']?.toString().trim().isNotEmpty == true
        ? _activeConversation!['customer_name'].toString()
        : 'Subscriber';

    return Scaffold(
      backgroundColor: theme.scaffoldBackgroundColor,
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.chevron_left_rounded, size: 26),
          onPressed: _closeThread,
        ),
        title: Row(
          children: [
            CircleAvatar(
              radius: 16,
              backgroundColor: context.primarySoft,
              child: Text(
                customerName.isNotEmpty ? customerName[0].toUpperCase() : 'S',
                style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: ThaliColors.primary),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                customerName,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ],
        ),
        actions: [
          if ((_activeConversation?['customer_phone']?.toString() ?? '').replaceAll(RegExp(r'\D'), '').length >= 10)
            IconButton(
              tooltip: 'Chat on WhatsApp',
              icon: const Icon(Icons.chat_rounded, size: 20, color: Color(0xFF25D366)),
              onPressed: () {
                final raw = _activeConversation?['customer_phone']?.toString() ?? '';
                final digits = raw.replaceAll(RegExp(r'\D'), '');
                final e164 = digits.length == 10
                    ? '91$digits'
                    : (digits.length == 11 && digits.startsWith('0') ? '91${digits.substring(1)}' : digits);
                final msg = Uri.encodeComponent('Hi $customerName! Message from ${widget.session.businessName} on Thali:');
                launchUrl(Uri.parse('https://wa.me/$e164?text=$msg'), mode: LaunchMode.externalApplication);
              },
            ),
          IconButton(
            tooltip: 'Refresh',
            onPressed: () => _loadThreadMessages(scrollToBottom: true),
            icon: const Icon(Icons.refresh_rounded, size: 20),
          ),
        ],
      ),
      body: Column(
        children: [
          if (_uploadingPhoto) const LinearProgressIndicator(minHeight: 2, color: ThaliColors.primary),
          Expanded(
            child: _loadingThread
                ? const Center(child: CircularProgressIndicator(color: ThaliColors.primary))
                : _messages.isEmpty
                    ? Center(
                        child: Text(
                          'Start chatting with $customerName',
                          style: TextStyle(color: context.muted, fontSize: 13.5),
                        ),
                      )
                    : ListView.builder(
                        controller: _scrollController,
                        padding: const EdgeInsets.fromLTRB(14, 14, 14, 12),
                        itemCount: _messages.length + (_hasMoreOlder ? 1 : 0),
                        itemBuilder: (_, idx) {
                          if (_hasMoreOlder && idx == 0) {
                            return Center(
                              child: Padding(
                                padding: const EdgeInsets.only(bottom: 12),
                                child: TextButton(
                                  onPressed: _loadingOlder ? null : () => _loadThreadMessages(),
                                  child: Text(_loadingOlder ? 'Loading...' : 'Showing latest 100 messages'),
                                ),
                              ),
                            );
                          }
                          final msg = _messages[_hasMoreOlder ? idx - 1 : idx];
                          final isMe = msg['sender_role'] == 'provider';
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
                                          style: TextStyle(fontSize: 10, color: isMe ? Colors.white70 : context.muted),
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
                        hintText: 'Reply to customer...',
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
