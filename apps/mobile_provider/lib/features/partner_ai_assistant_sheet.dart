import 'package:flutter/material.dart';

import '../core/theme/thali_partner_theme.dart';
import '../models/models.dart';
import '../services/provider_api_service.dart';

class PartnerAiAssistantSheet extends StatefulWidget {
  const PartnerAiAssistantSheet({
    super.key,
    required this.session,
    this.onRaiseTicket,
  });

  final ProviderSession session;
  final VoidCallback? onRaiseTicket;

  static Future<void> show(
    BuildContext context, {
    required ProviderSession session,
    VoidCallback? onRaiseTicket,
  }) {
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => PartnerAiAssistantSheet(
        session: session,
        onRaiseTicket: onRaiseTicket,
      ),
    );
  }

  @override
  State<PartnerAiAssistantSheet> createState() => _PartnerAiAssistantSheetState();
}

class _PartnerMsg {
  _PartnerMsg({required this.role, required this.content, this.actions = const []});
  final String role;
  final String content;
  final List<Map<String, dynamic>> actions;
}

class _PartnerAiAssistantSheetState extends State<PartnerAiAssistantSheet> {
  final _ctrl = TextEditingController();
  final _scrollCtrl = ScrollController();
  late final List<_PartnerMsg> _msgs = [
    _PartnerMsg(
      role: 'assistant',
      content:
          'Namaste ${widget.session.businessName}! Ask about your 6-digit daily counter PIN, approving passes, dynamic cover & banners, or raising a support ticket.',
    ),
  ];
  bool _sending = false;

  static const _quickPrompts = [
    'Daily 6-digit PIN & QR guide',
    'How do plan upgrades settle?',
    'Kitchen cover & banners help',
    'Raise a support token',
  ];

  @override
  void dispose() {
    _ctrl.dispose();
    _scrollCtrl.dispose();
    super.dispose();
  }

  Future<void> _send(String text) async {
    final clean = text.trim();
    if (clean.isEmpty || _sending) return;
    setState(() {
      _msgs.add(_PartnerMsg(role: 'user', content: clean));
      _ctrl.clear();
      _sending = true;
    });
    _scrollToBottom();

    try {
      final hist = _msgs
          .take(_msgs.length > 6 ? 6 : _msgs.length)
          .map((m) => {'role': m.role, 'content': m.content})
          .toList();
      final res = await ProviderApiService.askPartnerAiAssistant(
        message: clean,
        history: hist,
        providerId: widget.session.providerId,
      );
      final reply = res['reply']?.toString() ?? 'Ask anything about daily operations or raise a partner support ticket.';
      final rawActs = (res['suggested_actions'] as List<dynamic>? ?? [])
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
      if (!mounted) return;
      setState(() {
        _msgs.add(_PartnerMsg(role: 'assistant', content: reply, actions: rawActs));
        _sending = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _msgs.add(
          _PartnerMsg(
            role: 'assistant',
            content: 'Unable to reach assistant momentarily. You can raise a 6-digit support ticket anytime.',
            actions: const [
              {'label': 'Raise Support Ticket', 'route': 'create_ticket'},
            ],
          ),
        );
        _sending = false;
      });
    }
    _scrollToBottom();
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollCtrl.hasClients) {
        _scrollCtrl.animateTo(
          _scrollCtrl.position.maxScrollExtent,
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOut,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      height: MediaQuery.of(context).size.height * 0.78,
      decoration: BoxDecoration(
        color: context.card,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      ),
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.fromLTRB(20, 14, 14, 14),
            decoration: const BoxDecoration(
              color: ThaliColors.primary,
              borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
            ),
            child: Row(
              children: [
                const CircleAvatar(
                  backgroundColor: Colors.white24,
                  child: Icon(Icons.auto_awesome_rounded, color: Colors.white, size: 18),
                ),
                const SizedBox(width: 10),
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Thali Partner AI Desk', style: TextStyle(color: Colors.white, fontSize: 15.5, fontWeight: FontWeight.w800)),
                      Text('Gemini Operations & Support Helper', style: TextStyle(color: Colors.white70, fontSize: 11.5)),
                    ],
                  ),
                ),
                IconButton(
                  onPressed: () => Navigator.pop(context),
                  icon: const Icon(Icons.close_rounded, color: Colors.white),
                ),
              ],
            ),
          ),
          Expanded(
            child: Container(
              color: context.scaffold,
              child: ListView.builder(
                controller: _scrollCtrl,
                padding: const EdgeInsets.all(14),
                itemCount: _msgs.length + (_sending ? 1 : 0),
                itemBuilder: (_, idx) {
                  if (idx == _msgs.length) {
                    return Align(
                      alignment: Alignment.centerLeft,
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 6),
                        child: Text('Thinking...', style: TextStyle(fontSize: 12, color: context.muted)),
                      ),
                    );
                  }
                  final m = _msgs[idx];
                  final isUser = m.role == 'user';
                  return Align(
                    alignment: isUser ? Alignment.centerRight : Alignment.centerLeft,
                    child: Container(
                      margin: const EdgeInsets.only(bottom: 10),
                      constraints: BoxConstraints(maxWidth: MediaQuery.of(context).size.width * 0.78),
                      child: Column(
                        crossAxisAlignment: isUser ? CrossAxisAlignment.end : CrossAxisAlignment.start,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 10),
                            decoration: BoxDecoration(
                              color: isUser ? ThaliColors.primary : context.card,
                              borderRadius: BorderRadius.circular(14),
                              border: isUser ? null : Border.all(color: context.stroke),
                            ),
                            child: Text(
                              m.content,
                              style: TextStyle(fontSize: 13, height: 1.4, color: isUser ? Colors.white : context.ink),
                            ),
                          ),
                          if (!isUser && m.actions.isNotEmpty) ...[
                            const SizedBox(height: 6),
                            Wrap(
                              spacing: 6,
                              children: m.actions
                                  .where((a) => a['route'] == 'create_ticket' && widget.onRaiseTicket != null)
                                  .map((a) => ActionChip(
                                        avatar: const Icon(Icons.support_agent_rounded, size: 14, color: ThaliColors.primary),
                                        label: Text(a['label']?.toString() ?? 'Raise Ticket', style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700)),
                                        onPressed: () {
                                          Navigator.pop(context);
                                          widget.onRaiseTicket!();
                                        },
                                      ))
                                  .toList(),
                            ),
                          ],
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
          Container(
            padding: const EdgeInsets.fromLTRB(12, 8, 12, 14),
            decoration: BoxDecoration(
              color: context.card,
              border: Border(top: BorderSide(color: context.stroke)),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                SizedBox(
                  height: 32,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: _quickPrompts.length,
                    separatorBuilder: (_, __) => const SizedBox(width: 6),
                    itemBuilder: (_, i) => ActionChip(
                      label: Text(_quickPrompts[i], style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600)),
                      onPressed: () => _send(_quickPrompts[i]),
                    ),
                  ),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _ctrl,
                        textInputAction: TextInputAction.send,
                        onSubmitted: _send,
                        decoration: const InputDecoration(
                          hintText: 'Ask Partner AI...',
                          isDense: true,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    IconButton.filled(
                      style: IconButton.styleFrom(backgroundColor: ThaliColors.primary),
                      onPressed: _sending ? null : () => _send(_ctrl.text),
                      icon: const Icon(Icons.send_rounded, color: Colors.white, size: 18),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
