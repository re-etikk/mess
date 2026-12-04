import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/localization/partner_strings.dart';
import '../core/state/partner_prefs.dart';
import '../core/theme/thali_partner_theme.dart';
import '../core/utils/cover_image_cropper.dart';
import '../core/widgets/partner_widgets.dart';
import '../models/models.dart';
import '../services/provider_api_service.dart';
import 'customer_chats_screen.dart';
import 'delivery_staff_screen.dart';
import 'edit_kitchen_profile_screen.dart';
import 'kitchen_queue_screen.dart';
import 'notifications_screen.dart';
import 'partner_ai_assistant_sheet.dart';
import 'payment_settings_screen.dart';
import 'pending_approvals_screen.dart';
import 'reviews_screen.dart';
import 'settlements_screen.dart';

class PartnerMoreScreen extends StatefulWidget {
  const PartnerMoreScreen({
    super.key,
    required this.session,
    required this.onSignOut,
    this.onSessionUpdated,
  });
  final ProviderSession session;
  final VoidCallback onSignOut;
  final ValueChanged<ProviderSession>? onSessionUpdated;

  @override
  State<PartnerMoreScreen> createState() => _PartnerMoreScreenState();
}

class _PartnerMoreScreenState extends State<PartnerMoreScreen> {
  late ProviderSession _session;
  String? _logoPath;

  @override
  void initState() {
    super.initState();
    _session = widget.session;
    _loadLogo();
  }

  Future<void> _loadLogo() async {
    try {
      final prof = await ProviderApiService.fetchProviderProfile(_session.providerId);
      if (!mounted) return;
      final logo = prof['logo_path']?.toString();
      if (logo != null && logo.isNotEmpty) {
        setState(() => _logoPath = logo);
      }
    } catch (_) {}
  }

  Future<void> _openEditProfile() async {
    final res = await Navigator.push<Map<String, dynamic>>(
      context,
      partnerRoute(EditKitchenProfileScreen(session: _session)),
    );
    if (res != null && mounted) {
      final updated = ProviderSession(
        token: _session.token,
        refreshToken: _session.refreshToken,
        userId: _session.userId,
        email: res['public_email']?.toString().isNotEmpty == true ? res['public_email'].toString() : _session.email,
        providerId: _session.providerId,
        businessName: res['display_name']?.toString().isNotEmpty == true ? res['display_name'].toString() : _session.businessName,
        locality: res['locality']?.toString() ?? _session.locality,
        city: res['city']?.toString() ?? _session.city,
      );
      setState(() {
        _session = updated;
        final lp = res['logo_path']?.toString();
        if (lp != null && lp.isNotEmpty) _logoPath = lp;
      });
      widget.onSessionUpdated?.call(updated);
    }
  }

  Widget _kitchenAvatar() {
    final p = (_logoPath ?? '').trim();
    if (p.startsWith('data:image/')) {
      try {
        return ClipOval(
          child: SizedBox(width: 52, height: 52, child: Image.memory(base64Decode(p.split(',').last), fit: BoxFit.cover)),
        );
      } catch (_) {}
    } else if (p.startsWith('http')) {
      return ClipOval(
        child: SizedBox(
          width: 52,
          height: 52,
          child: Image.network(p, fit: BoxFit.cover, errorBuilder: (_, __, ___) => const ThaliLogoMark(size: 46, whiteContainer: true)),
        ),
      );
    }
    return const ThaliLogoMark(size: 46, whiteContainer: true);
  }

  @override
  Widget build(BuildContext context) {
    final session = _session;
    final theme = Theme.of(context);
    return AnimatedBuilder(
      animation: PartnerPrefs.instance,
      builder: (context, _) {
        final prefs = PartnerPrefs.instance;
        final loc = prefs.localeCode;
        return Scaffold(
          backgroundColor: theme.scaffoldBackgroundColor,
          appBar: AppBar(title: Text(PartnerStrings.get('settings_hub', loc))),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
            children: [
              CardSurface(
                padding: const EdgeInsets.all(16),
                onTap: _openEditProfile,
                child: Row(
                  children: [
                    _kitchenAvatar(),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            session.businessName,
                            style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: theme.colorScheme.onSurface),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            session.email,
                            style: TextStyle(fontSize: 12.5, color: context.muted),
                          ),
                          if (session.locality.isNotEmpty || session.city.isNotEmpty) ...[
                            const SizedBox(height: 4),
                            Text(
                              [session.locality, session.city].where((s) => s.isNotEmpty).join(', '),
                              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: ThaliColors.primary),
                            ),
                          ],
                        ],
                      ),
                    ),
                    IconButton(
                      tooltip: 'Edit Kitchen Profile',
                      onPressed: _openEditProfile,
                      icon: const Icon(Icons.edit_outlined, size: 20, color: ThaliColors.primary),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 12),
              _KitchenSettingsQuickCard(session: session),

              const SizedBox(height: 16),
              SectionHeader(title: PartnerStrings.get('appearance_language', loc)),
              const SizedBox(height: 8),
              CardSurface(
                padding: EdgeInsets.zero,
                child: Column(
                  children: [
                    _item(
                      icon: Icons.brightness_6_outlined,
                      title: '${PartnerStrings.get('theme', loc)} · ${PartnerStrings.labelForTheme(prefs.themeMode)}',
                      onTap: () => _openThemeSheet(context),
                    ),
                    const Divider(height: 1),
                    _item(
                      icon: Icons.translate_rounded,
                      title: '${PartnerStrings.get('language', loc)} · ${PartnerStrings.labelForLocale(prefs.localeCode)}',
                      onTap: () => _openLanguageSheet(context),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 16),
              SectionHeader(title: PartnerStrings.get('operations', loc)),
          const SizedBox(height: 8),
          CardSurface(
            padding: EdgeInsets.zero,
            child: Column(
              children: [
                _item(
                  icon: Icons.storefront_outlined,
                  title: 'Edit Kitchen Profile',
                  accent: true,
                  onTap: _openEditProfile,
                ),
                const Divider(height: 1),
                _item(
                  icon: Icons.kitchen_rounded,
                  title: PartnerStrings.get('kitchen_queue', loc),
                  accent: true,
                  onTap: () => Navigator.push(context, partnerRoute(KitchenQueueScreen(session: session))),
                ),
                const Divider(height: 1),
                _item(
                  icon: Icons.delivery_dining_rounded,
                  title: PartnerStrings.get('delivery_staff', loc),
                  accent: true,
                  onTap: () => Navigator.push(context, partnerRoute(DeliveryStaffScreen(session: session))),
                ),
                const Divider(height: 1),
                _item(
                  icon: Icons.groups_rounded,
                  title: PartnerStrings.get('subscribers', loc),
                  onTap: () => Navigator.push(context, partnerRoute(SubscribersScreen(session: session))),
                ),
                const Divider(height: 1),
                _item(
                  icon: Icons.pending_actions_rounded,
                  title: PartnerStrings.get('cash_approvals', loc),
                  onTap: () => Navigator.push(
                    context,
                    partnerRoute(PendingApprovalsScreen(session: session, onBack: () => Navigator.pop(context))),
                  ),
                ),
                const Divider(height: 1),
                _item(
                  icon: Icons.schedule_rounded,
                  title: 'Meal Timings',
                  onTap: () => Navigator.push(context, partnerRoute(OrderTimingsScreen(session: session))),
                ),
                const Divider(height: 1),
                _item(
                  icon: Icons.receipt_long_rounded,
                  title: 'Daily Walk-In Orders',
                  onTap: () => Navigator.push(context, partnerRoute(DailyOrdersScreen(session: session))),
                ),
              ],
            ),
          ),

          const SizedBox(height: 16),
          SectionHeader(title: PartnerStrings.get('earnings_engagement', loc)),
          const SizedBox(height: 8),
          CardSurface(
            padding: EdgeInsets.zero,
            child: Column(
              children: [
                _item(
                  icon: Icons.account_balance_wallet_rounded,
                  title: PartnerStrings.get('settlements', loc),
                  onTap: () => Navigator.push(
                    context,
                    partnerRoute(SettlementsPayoutScreen(session: session, onBack: () => Navigator.pop(context))),
                  ),
                ),
                const Divider(height: 1),
                _item(
                  icon: Icons.account_balance_rounded,
                  title: PartnerStrings.get('payment_settings', loc),
                  onTap: () => Navigator.push(
                    context,
                    partnerRoute(PaymentSettingsScreen(session: session, onBack: () => Navigator.pop(context))),
                  ),
                ),
                const Divider(height: 1),
                _item(
                  icon: Icons.star_rounded,
                  title: PartnerStrings.get('reviews', loc),
                  onTap: () => Navigator.push(context, partnerRoute(PartnerReviewsScreen(session: session))),
                ),
                const Divider(height: 1),
                _item(
                  icon: Icons.forum_rounded,
                  title: PartnerStrings.get('customer_messages', loc),
                  onTap: () => Navigator.push(
                    context,
                    partnerRoute(CustomerChatsScreen(session: session, onBack: () => Navigator.pop(context))),
                  ),
                ),
                const Divider(height: 1),
                _item(
                  icon: Icons.notifications_rounded,
                  title: PartnerStrings.get('notifications', loc),
                  onTap: () => Navigator.push(
                    context,
                    partnerRoute(NotificationsScreen(session: session, onBack: () => Navigator.pop(context))),
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(height: 16),
          CardSurface(
            padding: EdgeInsets.zero,
            child: Column(
              children: [
                _item(
                  icon: Icons.auto_awesome_rounded,
                  title: 'Thali Partner AI Desk',
                  accent: true,
                  onTap: () => PartnerAiAssistantSheet.show(
                    context,
                    session: _session,
                    onRaiseTicket: () => _openSupportSheet(context),
                  ),
                ),
                const Divider(height: 1),
                _item(
                  icon: Icons.support_agent_rounded,
                  title: 'Partner Support',
                  onTap: () => _openSupportSheet(context),
                ),
                const Divider(height: 1),
                _item(
                  icon: Icons.confirmation_number_outlined,
                  title: 'My Support Tickets',
                  onTap: () => _openSupportTicketsSheet(context),
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          PartnerActionButton(
            label: PartnerStrings.get('sign_out', loc),
            secondary: true,
            color: ThaliColors.red,
            onPressed: () {
              Navigator.pop(context);
              widget.onSignOut();
            },
          ),
        ],
      ),
    );
      },
    );
  }

  Future<void> _openThemeSheet(BuildContext context) async {
    final prefs = PartnerPrefs.instance;
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: Theme.of(context).cardColor,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(height: 14),
            Text(PartnerStrings.get('theme', prefs.localeCode), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            for (final mode in [ThemeMode.light, ThemeMode.dark, ThemeMode.system])
              RadioListTile<ThemeMode>(
                value: mode,
                groupValue: prefs.themeMode,
                activeColor: ThaliColors.primary,
                title: Text(PartnerStrings.labelForTheme(mode), style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
                onChanged: (v) {
                  if (v != null) prefs.setThemeMode(v);
                  Navigator.pop(ctx);
                },
              ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }

  Future<void> _openLanguageSheet(BuildContext context) async {
    final prefs = PartnerPrefs.instance;
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: Theme.of(context).cardColor,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(height: 14),
            Text(PartnerStrings.get('language', prefs.localeCode), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            for (final item in PartnerStrings.supportedLocales)
              RadioListTile<String>(
                value: item['code']!,
                groupValue: prefs.localeCode,
                activeColor: ThaliColors.primary,
                title: Text(item['label']!, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                subtitle: Text(item['sub']!, style: const TextStyle(fontSize: 12)),
                onChanged: (v) {
                  if (v != null) prefs.setLocale(v);
                  Navigator.pop(ctx);
                },
              ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }

  Widget _item({
    required IconData icon,
    required String title,
    required VoidCallback onTap,
    bool accent = false,
  }) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    final inkColor = theme.colorScheme.onSurface;
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
        child: Row(
          children: [
            Container(
              width: 36,
              height: 36,
              decoration: BoxDecoration(
                color: accent
                    ? context.primarySoft
                    : (isDark ? theme.colorScheme.surfaceContainerHighest : ThaliColors.subtle),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(icon, size: 18, color: accent ? ThaliColors.primary : inkColor),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700, color: inkColor),
              ),
            ),
            Icon(Icons.chevron_right_rounded, size: 20, color: context.muted),
          ],
        ),
      ),
    );
  }

  void _openSupportSheet(BuildContext context) {
    final subjectCtrl = TextEditingController();
    final msgCtrl = TextEditingController();
    final appConfigFuture = ProviderApiService.fetchAppConfig();
    bool sending = false;

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: context.card,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: EdgeInsets.only(
            left: 20,
            right: 20,
            top: 14,
            bottom: MediaQuery.of(ctx).viewInsets.bottom + 20,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(color: ctx.stroke, borderRadius: BorderRadius.circular(99)),
                ),
              ),
              const SizedBox(height: 16),
              const Text('Partner Support Request', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
              const SizedBox(height: 6),
              InkWell(
                onTap: () => launchUrl(Uri.parse('mailto:support@thali.store')),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: Row(
                    children: [
                      const Icon(Icons.mail_outline_rounded, size: 15, color: ThaliColors.primary),
                      const SizedBox(width: 6),
                      Text('Direct Desk: support@thali.store', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: ThaliColors.primary)),
                    ],
                  ),
                ),
              ),
              FutureBuilder<Map<String, dynamic>>(
                future: appConfigFuture,
                builder: (context, snapshot) {
                  final cfg = snapshot.data;
                  final waUri = ProviderApiService.buildWhatsAppUri(
                    cfg?['support_whatsapp']?.toString() ?? cfg?['support_phone']?.toString(),
                    message: 'Hi Thali Partner Desk, I need help with ${_session.businessName}.',
                  );
                  if (waUri == null) return const SizedBox.shrink();
                  return InkWell(
                    onTap: () => launchUrl(waUri, mode: LaunchMode.externalApplication),
                    child: const Padding(
                      padding: EdgeInsets.symmetric(vertical: 4),
                      child: Row(
                        children: [
                          Icon(Icons.chat_rounded, size: 15, color: Color(0xFF16A34A)),
                          SizedBox(width: 6),
                          Text(
                            'WhatsApp Partner Support',
                            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF16A34A)),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
              const SizedBox(height: 10),
              TextField(controller: subjectCtrl, decoration: const InputDecoration(hintText: 'Subject')),
              const SizedBox(height: 10),
              TextField(controller: msgCtrl, maxLines: 3, decoration: const InputDecoration(hintText: 'Describe your question...')),
              const SizedBox(height: 14),
              PartnerActionButton(
                label: 'Send Ticket & Get 6-Digit Token',
                loading: sending,
                onPressed: () async {
                  if (subjectCtrl.text.trim().isEmpty || msgCtrl.text.trim().isEmpty) return;
                  setSheetState(() => sending = true);
                  try {
                    final resp = await ProviderApiService.submitSupportTicket(
                      name: _session.businessName,
                      email: _session.email,
                      phone: '',
                      role: 'provider',
                      providerId: _session.providerId,
                      subject: subjectCtrl.text.trim(),
                      message: msgCtrl.text.trim(),
                    );
                    final ticketCode = resp['ticket_code']?.toString() ?? '';
                    if (ctx.mounted) Navigator.pop(ctx);
                    if (context.mounted) {
                      if (ticketCode.isNotEmpty) {
                        await showDialog<void>(
                          context: context,
                          builder: (dCtx) => AlertDialog(
                            title: const Text('Support Token Created'),
                            content: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  'Routed to Admin Console & ${resp['support_email'] ?? 'support@thali.store'}.',
                                  style: const TextStyle(fontSize: 13),
                                ),
                                const SizedBox(height: 14),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
                                  decoration: BoxDecoration(
                                    color: Theme.of(dCtx).colorScheme.primaryContainer.withValues(alpha: 0.2),
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Text(
                                    '#$ticketCode',
                                    style: const TextStyle(
                                      fontSize: 26,
                                      fontWeight: FontWeight.w900,
                                      fontFamily: 'monospace',
                                      letterSpacing: 4,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            actions: [
                              TextButton.icon(
                                onPressed: () {
                                  Clipboard.setData(ClipboardData(text: ticketCode));
                                  Navigator.pop(dCtx);
                                  showPartnerNotice(context, 'Copied support token #$ticketCode');
                                },
                                icon: const Icon(Icons.copy_rounded, size: 16),
                                label: const Text('Copy Token'),
                              ),
                              FilledButton(
                                onPressed: () => Navigator.pop(dCtx),
                                child: const Text('Done'),
                              ),
                            ],
                          ),
                        );
                      } else {
                        showPartnerNotice(context, 'Support ticket submitted.');
                      }
                    }
                  } catch (e) {
                    setSheetState(() => sending = false);
                    if (context.mounted) showPartnerNotice(context, ProviderApiService.friendlyError(e, action: 'submit ticket'), isError: true);
                  }
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _openSupportTicketsSheet(BuildContext context) {
    List<Map<String, dynamic>> tickets = [];
    bool loading = true;
    bool fetched = false;
    final replyCtrls = <String, TextEditingController>{};
    final searchCtrl = TextEditingController();

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: context.card,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) {
          Future<void> runLoad([String? code]) async {
            setSheetState(() => loading = true);
            try {
              final rows = await ProviderApiService.fetchSupportTickets(ticketCode: code);
              if (!ctx.mounted) return;
              setSheetState(() {
                tickets = rows;
                loading = false;
              });
            } catch (_) {
              if (!ctx.mounted) return;
              setSheetState(() => loading = false);
            }
          }

          if (!fetched) {
            fetched = true;
            runLoad();
          }

          return SafeArea(
            child: Container(
              constraints: BoxConstraints(maxHeight: MediaQuery.of(ctx).size.height * 0.8),
              padding: EdgeInsets.fromLTRB(20, 14, 20, MediaQuery.of(ctx).viewInsets.bottom + 20),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(
                    child: Container(
                      width: 40,
                      height: 4,
                      decoration: BoxDecoration(color: ctx.stroke, borderRadius: BorderRadius.circular(99)),
                    ),
                  ),
                  const SizedBox(height: 14),
                  const Text('My Support Tickets', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: searchCtrl,
                          keyboardType: TextInputType.number,
                          maxLength: 6,
                          decoration: const InputDecoration(
                            hintText: 'Lookup by 6-digit token',
                            counterText: '',
                            isDense: true,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      FilledButton(
                        onPressed: () => runLoad(searchCtrl.text.trim()),
                        child: const Text('Find'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  if (loading)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 28),
                      child: PartnerLoadingView(label: 'Loading tickets...'),
                    )
                  else if (tickets.isEmpty)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 28),
                      child: Center(child: Text('No support tickets found.', style: TextStyle(color: ctx.muted))),
                    )
                  else
                    Flexible(
                      child: ListView.separated(
                        shrinkWrap: true,
                        itemCount: tickets.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 10),
                        itemBuilder: (_, i) {
                          final t = tickets[i];
                          final id = t['id']?.toString() ?? '';
                          final code = t['ticket_code']?.toString() ?? '';
                          final status = (t['status']?.toString() ?? 'open').replaceAll('_', ' ').toUpperCase();
                          final msgs = (t['messages'] as List<dynamic>? ?? []).cast<Map<String, dynamic>>();
                          final ctrl = replyCtrls.putIfAbsent(id, TextEditingController.new);

                          return Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: ctx.scaffold,
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(color: ctx.stroke),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    if (code.isNotEmpty)
                                      Padding(
                                        padding: const EdgeInsets.only(right: 6),
                                        child: InkWell(
                                          onTap: () {
                                            Clipboard.setData(ClipboardData(text: code));
                                            showPartnerNotice(context, 'Copied token #$code');
                                          },
                                          child: Container(
                                            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                                            decoration: BoxDecoration(color: ctx.card, borderRadius: BorderRadius.circular(6), border: Border.all(color: ctx.stroke)),
                                            child: Text('#$code', style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, fontFamily: 'monospace')),
                                          ),
                                        ),
                                      ),
                                    Expanded(
                                      child: Text(t['subject']?.toString() ?? 'Support Ticket', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5)),
                                    ),
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                      decoration: BoxDecoration(color: ctx.primarySoft, borderRadius: BorderRadius.circular(99)),
                                      child: Text(status, style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: ThaliColors.primary)),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 5),
                                Text(t['description']?.toString() ?? '', style: TextStyle(fontSize: 12, color: ctx.body)),
                                if ((t['resolution_note']?.toString() ?? '').isNotEmpty) ...[
                                  const SizedBox(height: 5),
                                  Text('Resolution: ${t['resolution_note']}', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: ctx.greenInk)),
                                ],
                                for (final m in msgs) ...[
                                  const SizedBox(height: 5),
                                  Container(
                                    width: double.infinity,
                                    padding: const EdgeInsets.all(8),
                                    decoration: BoxDecoration(
                                      color: m['sender_role'] == 'admin' ? ctx.primarySoft : ctx.card,
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                    child: Text('${m['sender_role'] == 'admin' ? 'Thali Team' : 'You'}: ${m['message'] ?? ''}', style: TextStyle(fontSize: 11.5, color: ctx.ink)),
                                  ),
                                ],
                                if (t['status'] != 'resolved' && t['status'] != 'closed') ...[
                                  const SizedBox(height: 8),
                                  Row(
                                    children: [
                                      Expanded(
                                        child: TextField(controller: ctrl, decoration: const InputDecoration(hintText: 'Reply...', isDense: true)),
                                      ),
                                      const SizedBox(width: 6),
                                      TextButton(
                                        onPressed: () async {
                                          if (ctrl.text.trim().isEmpty || id.isEmpty) return;
                                          await ProviderApiService.replySupportTicket(ticketId: id, message: ctrl.text.trim());
                                          ctrl.clear();
                                          final refreshed = await ProviderApiService.fetchSupportTickets();
                                          if (ctx.mounted) setSheetState(() => tickets = refreshed);
                                        },
                                        child: const Text('Send', style: TextStyle(fontWeight: FontWeight.w800)),
                                      ),
                                    ],
                                  ),
                                ],
                              ],
                            ),
                          );
                        },
                      ),
                    ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

class SubscribersScreen extends StatefulWidget {
  const SubscribersScreen({super.key, required this.session});
  final ProviderSession session;

  @override
  State<SubscribersScreen> createState() => _SubscribersScreenState();
}

class _SubscribersScreenState extends State<SubscribersScreen> {
  bool _loading = true;
  List<Map<String, dynamic>> _subscribers = [];
  List<Map<String, dynamic>> _plans = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final subs = await ProviderApiService.fetchSubscribers(widget.session.providerId);
      final plans = await ProviderApiService.fetchProviderPlans(widget.session.providerId);
      if (mounted) {
        setState(() {
          _subscribers = subs;
          _plans = plans;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _addMemberSheet() async {
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final amountCtrl = TextEditingController();
    String? planId = _plans.isNotEmpty ? _plans.first['id']?.toString() : null;
    bool saving = false;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: context.card,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: EdgeInsets.only(
            left: 20,
            right: 20,
            top: 14,
            bottom: MediaQuery.of(ctx).viewInsets.bottom + 20,
          ),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Center(
                  child: Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(color: ctx.stroke, borderRadius: BorderRadius.circular(99)),
                  ),
                ),
                const SizedBox(height: 16),
                const Text('Add Counter Cash Subscriber', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                const SizedBox(height: 12),
                TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Customer Name')),
                const SizedBox(height: 10),
                TextField(
                  controller: phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: 'Mobile Number'),
                ),
                if (_plans.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    value: planId,
                    items: _plans
                        .map((p) => DropdownMenuItem(
                              value: p['id']?.toString(),
                              child: Text('${p['name']} (${rupee((p['price_inr'] as num?) ?? 0)})'),
                            ))
                        .toList(),
                    onChanged: (v) => setSheetState(() => planId = v),
                    decoration: const InputDecoration(labelText: 'Plan'),
                  ),
                ],
                const SizedBox(height: 10),
                TextField(
                  controller: amountCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Cash Paid (INR)', prefixText: 'â‚¹ '),
                ),
                const SizedBox(height: 16),
                PartnerActionButton(
                  label: 'Activate Subscriber',
                  loading: saving,
                  onPressed: () async {
                    if (nameCtrl.text.trim().isEmpty || phoneCtrl.text.trim().isEmpty) return;
                    setSheetState(() => saving = true);
                    try {
                      await ProviderApiService.createManualSubscriber(
                        providerId: widget.session.providerId,
                        customerName: nameCtrl.text.trim(),
                        customerPhone: phoneCtrl.text.trim(),
                        planId: planId,
                        paymentMode: 'counter_cash',
                        amountPaid: double.tryParse(amountCtrl.text.trim()),
                      );
                      if (ctx.mounted) Navigator.pop(ctx);
                      if (mounted) {
                        showPartnerNotice(context, 'Subscriber added.');
                        _load();
                      }
                    } catch (e) {
                      setSheetState(() => saving = false);
                      if (mounted) showPartnerNotice(context, ProviderApiService.friendlyError(e, action: 'add subscriber'), isError: true);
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
    return Scaffold(
      backgroundColor: context.scaffold,
      appBar: AppBar(
        title: const Text('Subscribers'),
        actions: [
          IconButton(icon: const Icon(Icons.person_add_alt_1_outlined), onPressed: _addMemberSheet),
        ],
      ),
      body: RefreshIndicator(
        color: ThaliColors.primary,
        onRefresh: _load,
        child: _loading
            ? const PartnerSkeletonList(itemCount: 3, cardHeight: 112)
            : _subscribers.isEmpty
                ? ListView(
                    physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
                    padding: const EdgeInsets.all(24),
                    children: [
                      const SizedBox(height: 40),
                      CardSurface(
                        padding: const EdgeInsets.all(22),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Text('No Subscribers Yet', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                            const SizedBox(height: 6),
                            Text(
                              'Diners subscribing online or approved at counter appear here.',
                              textAlign: TextAlign.center,
                              style: TextStyle(color: context.muted, fontSize: 13),
                            ),
                            const SizedBox(height: 14),
                            PartnerActionButton(label: 'Add Counter Subscriber', onPressed: _addMemberSheet),
                          ],
                        ),
                      ),
                    ],
                  )
                : ListView.separated(
                    physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
                    padding: const EdgeInsets.all(16),
                    itemCount: _subscribers.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (_, i) {
                      final s = _subscribers[i];
                      final name = s['customer_name']?.toString() ?? 'Subscriber';
                      final phone = s['customer_phone']?.toString() ?? '';
                      final plan = s['plan_name']?.toString() ?? s['plan_name_snapshot']?.toString() ?? 'Plan';
                      final status = s['status']?.toString() ?? 'active';
                      final subId = s['id']?.toString() ?? '';

                      return CardSurface(
                        padding: const EdgeInsets.all(14),
                        onTap: () => _openSubscriberDetail(s),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(name, style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: context.ink)),
                                      if (phone.isNotEmpty) Text(phone, style: TextStyle(fontSize: 12, color: context.muted)),
                                    ],
                                  ),
                                ),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                                  decoration: BoxDecoration(
                                    color: status == 'active' ? context.greenSoft : context.subtle,
                                    borderRadius: BorderRadius.circular(99),
                                  ),
                                  child: Text(
                                    status.toUpperCase(),
                                    style: TextStyle(
                                      fontSize: 10.5,
                                      fontWeight: FontWeight.w700,
                                      color: status == 'active' ? context.greenInk : context.muted,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Text(plan, style: TextStyle(fontSize: 12.5, color: context.body)),
                            const SizedBox(height: 4),
                            Row(
                              children: [
                                if ((s['starts_at']?.toString() ?? '').isNotEmpty) ...[
                                  Icon(Icons.calendar_today_outlined, size: 11, color: context.hint),
                                  const SizedBox(width: 4),
                                  Text(
                                    _formatShortDate(s['starts_at']?.toString() ?? ''),
                                    style: TextStyle(fontSize: 11, color: context.muted),
                                  ),
                                  const SizedBox(width: 10),
                                ],
                                if ((s['expires_at']?.toString() ?? '').isNotEmpty) ...[
                                  Icon(Icons.event_busy_outlined, size: 11, color: context.hint),
                                  const SizedBox(width: 4),
                                  Text(
                                    _formatShortDate(s['expires_at']?.toString() ?? ''),
                                    style: TextStyle(fontSize: 11, color: context.muted),
                                  ),
                                ],
                                if ((s['remaining_meal_credits'] as num?) != null) ...[
                                  const SizedBox(width: 10),
                                  Text(
                                    '${s['remaining_meal_credits']}/${s['initial_meal_credits'] ?? '?'} meals left',
                                    style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: ThaliColors.primary),
                                  ),
                                ],
                              ],
                            ),
                            if (status != 'active' && subId.isNotEmpty) ...[
                              const SizedBox(height: 10),
                              PartnerActionButton(
                                label: 'Renew Pass (30 Days Â· Cash)',
                                secondary: true,
                                height: 38,
                                onPressed: () async {
                                  await ProviderApiService.reactivateSubscription(
                                    providerId: widget.session.providerId,
                                    subscriptionId: subId,
                                    paymentMode: 'counter_cash',
                                  );
                                  if (mounted) {
                                    showPartnerNotice(context, 'Renewed $name');
                                    _load();
                                  }
                                },
                              ),
                            ],
                          ],
                        ),
                      );
                    },
                  ),
                ),
    );
  }

  String _formatShortDate(String isoDate) {
    if (isoDate.isEmpty) return '';
    try {
      final d = DateTime.parse(isoDate);
      const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      return '${d.day} ${months[d.month - 1]}';
    } catch (_) {
      return isoDate.length >= 10 ? isoDate.substring(0, 10) : isoDate;
    }
  }

  Future<void> _openSubscriberDetail(Map<String, dynamic> s) async {
    final name = s['customer_name']?.toString() ?? 'Subscriber';
    final phone = s['customer_phone']?.toString() ?? '';
    final plan = s['plan_name']?.toString() ?? 'Plan';
    final status = s['status']?.toString() ?? 'active';
    final customerId = s['customer_id']?.toString() ?? '';
    final subId = s['id']?.toString() ?? '';
    final remaining = s['remaining_meal_credits'] as num?;
    final initial = s['initial_meal_credits'] as num?;
    final startsAt = s['starts_at']?.toString() ?? '';
    final expiresAt = s['expires_at']?.toString() ?? '';
    final pricePaise = (s['price_paid_paise'] as num?)?.toInt() ?? 0;

    List<Map<String, dynamic>> history = [];
    bool loadingHistory = true;
    bool historyFetched = false;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: context.card,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) {
          if (!historyFetched) {
            historyFetched = true;
            ProviderApiService.fetchSubscriberHistory(
              widget.session.providerId,
              customerId.isNotEmpty ? customerId : subId,
            ).then((h) {
              if (ctx.mounted) setSheetState(() { history = h; loadingHistory = false; });
            }).catchError((_) {
              if (ctx.mounted) setSheetState(() => loadingHistory = false);
            });
          }

          return DraggableScrollableSheet(
            expand: false,
            initialChildSize: 0.65,
            maxChildSize: 0.9,
            minChildSize: 0.4,
            builder: (_, scrollCtrl) => ListView(
              controller: scrollCtrl,
              padding: const EdgeInsets.fromLTRB(20, 14, 20, 24),
              children: [
                Center(child: Container(width: 40, height: 4, decoration: BoxDecoration(color: ctx.stroke, borderRadius: BorderRadius.circular(99)))),
                const SizedBox(height: 16),
                Row(
                  children: [
                    CircleAvatar(
                      radius: 24,
                      backgroundColor: ctx.primarySoft,
                      child: Text(
                        name.isNotEmpty ? name[0].toUpperCase() : 'S',
                        style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: ThaliColors.primary),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(name, style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: ctx.ink)),
                          if (phone.isNotEmpty) Text(phone, style: TextStyle(fontSize: 12.5, color: ctx.muted)),
                        ],
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: status == 'active' ? ctx.greenSoft : ctx.subtle,
                        borderRadius: BorderRadius.circular(99),
                      ),
                      child: Text(
                        status.toUpperCase(),
                        style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: status == 'active' ? ctx.greenInk : ctx.muted),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                CardSurface(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(plan, style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: ctx.ink)),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        children: [
                          _detailChip('Paid', rupee(pricePaise ~/ 100)),
                          if (remaining != null) _detailChip('Left', '$remaining/${initial ?? '?'} meals'),
                          if (startsAt.isNotEmpty) _detailChip('From', _formatShortDate(startsAt)),
                          if (expiresAt.isNotEmpty) _detailChip('Until', _formatShortDate(expiresAt)),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    if (phone.isNotEmpty) ...[
                      Expanded(
                        child: PartnerActionButton(
                          label: 'Call',
                          icon: Icons.phone_outlined,
                          secondary: true,
                          height: 40,
                          onPressed: () => launchUrl(Uri.parse('tel:$phone')),
                        ),
                      ),
                      const SizedBox(width: 8),
                    ],
                    Expanded(
                      child: PartnerActionButton(
                        label: 'Chat',
                        icon: Icons.chat_outlined,
                        height: 40,
                        onPressed: () {
                          Navigator.pop(ctx);
                          Navigator.push(
                            context,
                            partnerRoute(CustomerChatsScreen(
                              session: widget.session,
                              initialCustomerId: customerId,
                              initialCustomerName: name,
                              onBack: () => Navigator.pop(context),
                            )),
                          );
                        },
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Text('Recent Check-ins', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: ctx.ink)),
                const SizedBox(height: 8),
                if (loadingHistory)
                  const Center(child: Padding(padding: EdgeInsets.all(20), child: CircularProgressIndicator(strokeWidth: 2)))
                else if (history.isEmpty)
                  Text('No check-in history yet.', style: TextStyle(fontSize: 12.5, color: ctx.muted))
                else
                  ...history.take(20).map((h) => Padding(
                    padding: const EdgeInsets.only(bottom: 6),
                    child: Row(
                      children: [
                        Container(
                          width: 32, height: 32,
                          decoration: BoxDecoration(color: ctx.greenSoft, borderRadius: BorderRadius.circular(8)),
                          child: Icon(Icons.check_circle_outline_rounded, size: 16, color: ctx.greenInk),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('${h['slot'] ?? 'MEAL'} · ${h['date'] ?? ''}', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: ctx.ink)),
                              Text(h['time_formatted']?.toString() ?? '', style: TextStyle(fontSize: 11, color: ctx.muted)),
                            ],
                          ),
                        ),
                      ],
                    ),
                  )),
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _detailChip(String label, String value) {
    return Builder(
      builder: (context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(color: context.subtle, borderRadius: BorderRadius.circular(8)),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('$label: ', style: TextStyle(fontSize: 11, color: context.muted)),
            Text(value, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: context.ink)),
          ],
        ),
      ),
    );
  }
}

class OrderTimingsScreen extends StatefulWidget {
  const OrderTimingsScreen({super.key, required this.session});
  final ProviderSession session;

  @override
  State<OrderTimingsScreen> createState() => _OrderTimingsScreenState();
}

class _OrderTimingsScreenState extends State<OrderTimingsScreen> {
  bool _loading = true;
  bool _saving = false;

  final Map<String, bool> _enabled = {'breakfast': true, 'lunch': true, 'snacks': false, 'dinner': true};
  final Map<String, TextEditingController> _startCtrls = {
    'breakfast': TextEditingController(text: '07:30 AM'),
    'lunch': TextEditingController(text: '12:00 PM'),
    'snacks': TextEditingController(text: '04:30 PM'),
    'dinner': TextEditingController(text: '07:30 PM'),
  };
  final Map<String, TextEditingController> _endCtrls = {
    'breakfast': TextEditingController(text: '10:00 AM'),
    'lunch': TextEditingController(text: '03:00 PM'),
    'snacks': TextEditingController(text: '06:30 PM'),
    'dinner': TextEditingController(text: '10:30 PM'),
  };
  final Map<String, TextEditingController> _priceCtrls = {
    'breakfast': TextEditingController(),
    'lunch': TextEditingController(),
    'snacks': TextEditingController(),
    'dinner': TextEditingController(),
  };

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    for (final c in _startCtrls.values) {
      c.dispose();
    }
    for (final c in _endCtrls.values) {
      c.dispose();
    }
    for (final c in _priceCtrls.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final t = await ProviderApiService.fetchTimings(widget.session.providerId);
      if (!mounted) return;
      for (final slot in ['breakfast', 'lunch', 'snacks', 'dinner']) {
        final cfg = t[slot];
        if (cfg is Map) {
          _enabled[slot] = cfg['enabled'] != false;
          if (cfg['start'] != null) _startCtrls[slot]!.text = cfg['start'].toString();
          if (cfg['end'] != null) _endCtrls[slot]!.text = cfg['end'].toString();
          final rate = (cfg['single_meal_price_inr'] as num?)?.toInt();
          _priceCtrls[slot]!.text = rate != null && rate > 0 ? '$rate' : '';
        }
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    try {
      await ProviderApiService.updateTimings(
        providerId: widget.session.providerId,
        timings: {
          for (final slot in ['breakfast', 'lunch', 'snacks', 'dinner'])
            slot: {
              'enabled': _enabled[slot] == true,
              'start': _startCtrls[slot]!.text.trim(),
              'end': _endCtrls[slot]!.text.trim(),
              'single_meal_price_inr': int.tryParse(_priceCtrls[slot]!.text.trim()) ?? 0,
            },
        },
      );
      if (mounted) showPartnerNotice(context, 'Meal timings & rates updated.');
    } catch (e) {
      if (mounted) showPartnerNotice(context, ProviderApiService.friendlyError(e, action: 'save timings'), isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  TimeOfDay _parseClock(String raw, TimeOfDay fallback) {
    final match = RegExp(r'^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$', caseSensitive: false).firstMatch(raw.trim());
    if (match == null) return fallback;
    int h = int.parse(match.group(1)!);
    final m = int.parse(match.group(2)!);
    final meridiem = match.group(3)?.toUpperCase();
    if (meridiem == 'AM' && h == 12) h = 0;
    if (meridiem == 'PM' && h < 12) h += 12;
    return TimeOfDay(hour: h.clamp(0, 23), minute: m.clamp(0, 59));
  }

  String _formatClock(TimeOfDay tod) {
    final hour12 = tod.hour % 12 == 0 ? 12 : tod.hour % 12;
    final suffix = tod.hour >= 12 ? 'PM' : 'AM';
    return '${hour12.toString().padLeft(2, '0')}:${tod.minute.toString().padLeft(2, '0')} $suffix';
  }

  Future<void> _pickClock(TextEditingController ctrl, TimeOfDay fallback) async {
    final picked = await showTimePicker(
      context: context,
      initialTime: _parseClock(ctrl.text, fallback),
      builder: (ctx, child) => Theme(
        data: Theme.of(ctx).copyWith(
          colorScheme: ctx.isDark
              ? ColorScheme.dark(
                  primary: ThaliColors.primary,
                  onPrimary: Colors.white,
                  surface: ctx.card,
                  onSurface: ctx.ink,
                )
              : const ColorScheme.light(
                  primary: ThaliColors.primary,
                  onPrimary: Colors.white,
                  onSurface: ThaliColors.ink,
                ),
        ),
        child: child ?? const SizedBox.shrink(),
      ),
    );
    if (picked != null && mounted) {
      setState(() => ctrl.text = _formatClock(picked));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: context.scaffold,
      appBar: AppBar(title: const Text('Meal Timings & Rates')),
      body: RefreshIndicator(
        color: ThaliColors.primary,
        onRefresh: _load,
        child: _loading
            ? const PartnerSkeletonList(itemCount: 3, cardHeight: 118)
            : ListView(
                physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
                children: [
                  ...['breakfast', 'lunch', 'snacks', 'dinner'].map((slot) {
                    final title = slot[0].toUpperCase() + slot.substring(1);
                    final defStart = slot == 'breakfast'
                        ? const TimeOfDay(hour: 7, minute: 30)
                        : slot == 'lunch'
                            ? const TimeOfDay(hour: 12, minute: 0)
                            : slot == 'snacks'
                                ? const TimeOfDay(hour: 16, minute: 30)
                                : const TimeOfDay(hour: 19, minute: 30);
                    final defEnd = slot == 'breakfast'
                        ? const TimeOfDay(hour: 10, minute: 0)
                        : slot == 'lunch'
                            ? const TimeOfDay(hour: 15, minute: 0)
                            : slot == 'snacks'
                                ? const TimeOfDay(hour: 18, minute: 30)
                                : const TimeOfDay(hour: 22, minute: 30);
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: CardSurface(
                        padding: const EdgeInsets.all(15),
                        child: Column(
                          children: [
                            Row(
                              children: [
                                SlotIconTile(slot: slot, size: 28),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                                ),
                                Switch.adaptive(
                                  activeColor: ThaliColors.primary,
                                  value: _enabled[slot] ?? true,
                                  onChanged: (v) => setState(() => _enabled[slot] = v),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                Expanded(
                                  child: InkWell(
                                    onTap: () => _pickClock(_startCtrls[slot]!, defStart),
                                    borderRadius: BorderRadius.circular(10),
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                                      decoration: BoxDecoration(
                                        color: context.scaffold,
                                        borderRadius: BorderRadius.circular(10),
                                        border: Border.all(color: context.stroke),
                                      ),
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text('Opens At', style: TextStyle(fontSize: 11, color: context.muted, fontWeight: FontWeight.w600)),
                                          const SizedBox(height: 3),
                                          Row(
                                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                            children: [
                                              Text(_startCtrls[slot]!.text, style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: context.ink)),
                                              const Icon(Icons.access_time_rounded, size: 16, color: ThaliColors.primary),
                                            ],
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: InkWell(
                                    onTap: () => _pickClock(_endCtrls[slot]!, defEnd),
                                    borderRadius: BorderRadius.circular(10),
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                                      decoration: BoxDecoration(
                                        color: context.scaffold,
                                        borderRadius: BorderRadius.circular(10),
                                        border: Border.all(color: context.stroke),
                                      ),
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text('Closes At', style: TextStyle(fontSize: 11, color: context.muted, fontWeight: FontWeight.w600)),
                                          const SizedBox(height: 3),
                                          Row(
                                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                            children: [
                                              Text(_endCtrls[slot]!.text, style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: context.ink)),
                                              const Icon(Icons.access_time_rounded, size: 16, color: ThaliColors.primary),
                                            ],
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            TextField(
                              controller: _priceCtrls[slot],
                              keyboardType: TextInputType.number,
                              decoration: const InputDecoration(
                                labelText: 'Single-Meal Rate (â‚¹, optional)',
                                hintText: 'Leave blank for subscription plans only',
                                prefixText: 'â‚¹ ',
                                isDense: true,
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  }),
                  const SizedBox(height: 8),
                  PartnerActionButton(label: 'Save Timings & Rates', loading: _saving, onPressed: _save),
                ],
              ),
      ),
    );
  }
}

class DailyOrdersScreen extends StatefulWidget {
  const DailyOrdersScreen({super.key, required this.session});
  final ProviderSession session;

  @override
  State<DailyOrdersScreen> createState() => _DailyOrdersScreenState();
}

class _DailyOrdersScreenState extends State<DailyOrdersScreen> {
  bool _loading = true;
  List<Map<String, dynamic>> _orders = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final list = await ProviderApiService.fetchOrders(widget.session.providerId);
      if (mounted) {
        setState(() {
          _orders = list;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _addOrderSheet() async {
    final nameCtrl = TextEditingController();
    final itemsCtrl = TextEditingController();
    final amtCtrl = TextEditingController();
    bool saving = false;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: context.card,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: EdgeInsets.only(
            left: 20,
            right: 20,
            top: 14,
            bottom: MediaQuery.of(ctx).viewInsets.bottom + 20,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text('Log Walk-In / Extra Order', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
              const SizedBox(height: 12),
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Customer Name')),
              const SizedBox(height: 10),
              TextField(controller: itemsCtrl, decoration: const InputDecoration(labelText: 'Items (e.g. Full Thali + Curd)')),
              const SizedBox(height: 10),
              TextField(
                controller: amtCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Amount (INR)', prefixText: 'â‚¹ '),
              ),
              const SizedBox(height: 16),
              PartnerActionButton(
                label: 'Save Walk-In Order',
                loading: saving,
                onPressed: () async {
                  final amt = double.tryParse(amtCtrl.text.trim()) ?? 0;
                  if (nameCtrl.text.trim().isEmpty || amt <= 0) return;
                  setSheetState(() => saving = true);
                  try {
                    await ProviderApiService.createOrder(
                      providerId: widget.session.providerId,
                      customerName: nameCtrl.text.trim(),
                      itemsSummary: itemsCtrl.text.trim().isNotEmpty ? itemsCtrl.text.trim() : 'Thali Meal',
                      totalAmount: amt,
                      paymentMode: 'counter_cash',
                    );
                    if (ctx.mounted) Navigator.pop(ctx);
                    if (mounted) {
                      showPartnerNotice(context, 'Order logged.');
                      _load();
                    }
                  } catch (e) {
                    setSheetState(() => saving = false);
                    if (mounted) showPartnerNotice(context, '$e', isError: true);
                  }
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: context.scaffold,
      appBar: AppBar(
        title: const Text('Walk-In & Extra Orders'),
        actions: [
          IconButton(icon: const Icon(Icons.add_circle_outline_rounded), onPressed: _addOrderSheet),
        ],
      ),
      body: RefreshIndicator(
        color: ThaliColors.primary,
        onRefresh: _load,
        child: _loading
            ? const PartnerSkeletonList(itemCount: 3, cardHeight: 86)
            : _orders.isEmpty
                ? ListView(
                    physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
                    padding: const EdgeInsets.all(24),
                    children: [
                      const SizedBox(height: 40),
                      CardSurface(
                        padding: const EdgeInsets.all(22),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Text('No Walk-In Orders Logged', style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w800)),
                            const SizedBox(height: 12),
                            PartnerActionButton(label: 'Log First Order', onPressed: _addOrderSheet),
                          ],
                        ),
                      ),
                    ],
                  )
                : ListView.separated(
                    physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
                    padding: const EdgeInsets.all(16),
                    itemCount: _orders.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (_, i) {
                      final o = _orders[i];
                      return CardSurface(
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(o['customer_name']?.toString() ?? 'Customer', style: const TextStyle(fontWeight: FontWeight.w800)),
                                  Text(o['items_summary']?.toString() ?? 'Meal', style: TextStyle(fontSize: 12, color: context.muted)),
                                ],
                              ),
                            ),
                            Text(rupee((o['total_amount_inr'] as num?) ?? 0), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: ThaliColors.primary)),
                          ],
                        ),
                      );
                    },
                  ),
      ),
    );
  }
}

class _KitchenSettingsQuickCard extends StatefulWidget {
  const _KitchenSettingsQuickCard({required this.session});
  final ProviderSession session;

  @override
  State<_KitchenSettingsQuickCard> createState() => _KitchenSettingsQuickCardState();
}

class _KitchenSettingsQuickCardState extends State<_KitchenSettingsQuickCard> {
  bool _supportsDelivery = false;
  String? _coverPath;
  bool _busy = false;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _loadProfile();
  }

  Future<void> _loadProfile() async {
    try {
      final prov = await ProviderApiService.fetchProviderProfile(widget.session.providerId);
      if (!mounted) return;
      setState(() {
        _supportsDelivery = prov['supports_delivery'] == true;
        final cp = prov['cover_path']?.toString();
        if (cp != null && cp.isNotEmpty) _coverPath = cp;
      });
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _toggleDelivery(bool v) async {
    final prev = _supportsDelivery;
    setState(() {
      _supportsDelivery = v;
      _busy = true;
    });
    try {
      await ProviderApiService.updateProviderProfile(
        providerId: widget.session.providerId,
        supportsDelivery: v,
      );
      if (mounted) {
        showPartnerNotice(context, v ? 'Self tiffin delivery enabled for customers.' : 'Switched to counter pickup & dine-in only.');
      }
    } catch (e) {
      if (mounted) {
        setState(() => _supportsDelivery = prev);
        showPartnerNotice(context, ProviderApiService.friendlyError(e, action: 'update delivery setting'), isError: true);
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _pickAndUploadPhoto() async {
    try {
      final picker = ImagePicker();
      final xfile = await picker.pickImage(source: ImageSource.gallery, maxWidth: 1600, imageQuality: 88);
      if (xfile == null) return;
      setState(() => _busy = true);
      final bytes = await xfile.readAsBytes();
      final cropped = await cropCoverBytes16x9(bytes);
      final res = await ProviderApiService.updateProviderProfile(
        providerId: widget.session.providerId,
        coverImageBase64: cropped.dataUrl,
      );
      if (!mounted) return;
      setState(() => _coverPath = res['cover_path']?.toString() ?? cropped.dataUrl);
      showPartnerNotice(context, 'Kitchen cover cropped to 16:9 (${cropped.width}x${cropped.height}) & updated.');
    } catch (e) {
      if (mounted) {
        showPartnerNotice(context, ProviderApiService.friendlyError(e, action: 'update cover photo'), isError: true);
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Widget _thumb(BuildContext context) {
    final p = (_coverPath ?? '').trim();
    if (p.startsWith('data:image/')) {
      try {
        return Image.memory(base64Decode(p.split(',').last), fit: BoxFit.cover);
      } catch (_) {}
    } else if (p.startsWith('http')) {
      return Image.network(p, fit: BoxFit.cover, errorBuilder: (_, __, ___) => _emptyThumb(context));
    }
    return _emptyThumb(context);
  }

  Widget _emptyThumb(BuildContext context) => Container(
        color: context.primarySoft,
        child: const Icon(Icons.restaurant_menu_rounded, color: ThaliColors.primary, size: 22),
      );

  @override
  Widget build(BuildContext context) {
    return CardSurface(
      padding: const EdgeInsets.all(14),
      child: Column(
        children: [
          Row(
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: SizedBox(width: 72, height: 40, child: _thumb(context)),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Kitchen Cover Photo', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: context.ink)),
                    Text(
                      (_coverPath == null || _coverPath!.trim().isEmpty)
                          ? 'Upload 16:9 landscape cover (1200×675)'
                          : '16:9 widescreen cover active',
                      style: TextStyle(fontSize: 11, color: context.muted),
                    ),
                  ],
                ),
              ),
              OutlinedButton(
                onPressed: _busy ? null : _pickAndUploadPhoto,
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  side: const BorderSide(color: ThaliColors.primary),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                ),
                child: Text(
                  _busy ? 'Saving...' : ((_coverPath == null || _coverPath!.trim().isEmpty) ? 'Upload 16:9' : 'Change'),
                  style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: ThaliColors.primary),
                ),
              ),
            ],
          ),
          const Divider(height: 20),
          Row(
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(color: context.subtle, borderRadius: BorderRadius.circular(10)),
                child: Icon(Icons.delivery_dining_rounded, size: 18, color: context.ink),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  _loading
                      ? 'Self Delivery'
                      : (_supportsDelivery ? 'Self Delivery · On' : 'Self Delivery · Pickup only'),
                  style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: context.ink),
                ),
              ),
              Switch.adaptive(
                activeColor: ThaliColors.primary,
                value: _supportsDelivery,
                onChanged: (_busy || _loading) ? null : _toggleDelivery,
              ),
            ],
          ),
        ],
      ),
    );
  }
}
