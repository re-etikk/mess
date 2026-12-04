import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/localization/thali_strings.dart';
import '../../core/models/app_notification.dart';
import '../../core/repositories/mess_repository.dart';
import '../../core/services/local_notification_service.dart';
import '../../core/state/app_state.dart';
import '../../core/theme/thali_semantic_colors.dart';
import '../../core/theme/thali_theme.dart';
import '../../core/widgets/app_state_scope.dart';
import '../../core/widgets/mess_widgets.dart';
import '../chat/ai_assistant_sheet.dart';
import '../history/history_screen.dart';
import '../plans/plans_screen.dart';
import '../setup/profile_location_setup_screen.dart';
import 'legal_screen.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final state = AppStateScope.of(context);
    return AnimatedBuilder(
      animation: state,
      builder: (context, _) {
        final subscription = state.activeSubscription;
        final unreadCount = state.unreadNotificationsCount;

        return Scaffold(
          backgroundColor: Theme.of(context).scaffoldBackgroundColor,
          appBar: AppBar(
            leading: IconButton(
              onPressed: () => Navigator.maybePop(context),
              icon: const Icon(Icons.chevron_left_rounded, size: 26),
            ),
            title: Text(state.t('profile')),
          ),
          body: ListView(
            physics: const BouncingScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 36),
            children: [
              // Profile Identity Card
              CardSurface(
                padding: const EdgeInsets.all(16),
                child: Row(
                  children: [
                    _buildAvatar(context, state.customerAvatar, size: 58),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            state.customerName.isNotEmpty ? state.customerName : 'Thali Member',
                            style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: context.ink),
                          ),
                          if (state.customerEmail.isNotEmpty) ...[
                            const SizedBox(height: 3),
                            Text(
                              state.customerEmail,
                              style: TextStyle(fontSize: 12.5, color: context.muted),
                            ),
                          ],
                          if (state.customerPhone.isNotEmpty) ...[
                            const SizedBox(height: 2),
                            Text(
                              state.customerPhone,
                              style: TextStyle(fontSize: 12.5, color: context.muted),
                            ),
                          ],
                          const SizedBox(height: 6),
                          Wrap(
                            spacing: 6,
                            runSpacing: 4,
                            children: [
                              if (state.location.isNotEmpty)
                                _pill(state.location, context.primarySoft, ThaliColors.primary),
                              _pill(
                                state.foodPreference == 'non_veg' ? 'Non-Veg' : 'Veg',
                                state.foodPreference == 'non_veg' ? context.redSoft : context.greenSoft,
                                state.foodPreference == 'non_veg' ? context.redInk : context.greenInk,
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      tooltip: 'Edit profile',
                      onPressed: () => Navigator.push(
                        context,
                        messRoute(const CustomerEditProfileScreen()),
                      ),
                      icon: Icon(Icons.edit_outlined, color: context.muted),
                    ),
                  ],
                ),
              ),

              if (subscription != null && subscription.isValidToday) ...[
                const SizedBox(height: 14),
                CardSurface(
                  color: context.isDark ? const Color(0xFF1F2330) : ThaliColors.ink,
                  borderColor: context.isDark ? context.stroke : ThaliColors.ink,
                  padding: const EdgeInsets.all(16),
                  onTap: () => Navigator.push(
                    context,
                    messRoute(ManageSubscriptionScreen(subscription: subscription)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(
                              color: ThaliColors.green.withValues(alpha: 0.22),
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              subscription.isPaused ? 'PAUSED PLAN' : 'ACTIVE PLAN',
                              style: const TextStyle(color: ThaliColors.greenBorder, fontSize: 10.5, fontWeight: FontWeight.w800),
                            ),
                          ),
                          Text(
                            '${subscription.daysRemaining}d remaining',
                            style: const TextStyle(color: Colors.white70, fontSize: 12, fontWeight: FontWeight.w600),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Text(
                        subscription.providerName,
                        style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: Colors.white),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '${subscription.planName} · Valid until ${formatDate(subscription.endDate)}',
                        style: const TextStyle(fontSize: 12.5, color: Colors.white70),
                      ),
                    ],
                  ),
                ),
              ],

              const SizedBox(height: 16),
              const SectionHeader(title: 'Preferences & Activity'),
              const SizedBox(height: 8),

              CardSurface(
                padding: EdgeInsets.zero,
                child: Column(
                  children: [
                    _row(
                      context,
                      icon: Icons.location_on_outlined,
                      title: state.t('delivery_locality'),
                      subtitle: state.location.isNotEmpty ? state.location : null,
                      onTap: () => Navigator.push(
                        context,
                        messRoute(const ProfileLocationSetupScreen(locationOnly: true)),
                      ),
                    ),
                    const Divider(height: 1),
                    _row(
                      context,
                      icon: Icons.bookmark_border_rounded,
                      title: state.t('saved_addresses'),
                      onTap: () => _openAddressesSheet(context, state),
                    ),
                    const Divider(height: 1),
                    _row(
                      context,
                      icon: Icons.history_rounded,
                      title: state.t('meal_history'),
                      subtitle: state.history.isNotEmpty ? '${state.history.length} check-ins' : null,
                      onTap: () => Navigator.push(context, messRoute(const HistoryScreen())),
                    ),
                    const Divider(height: 1),
                    _row(
                      context,
                      icon: Icons.notifications_none_rounded,
                      title: state.t('notifications'),
                      trailing: unreadCount > 0
                          ? Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                              decoration: BoxDecoration(
                                color: ThaliColors.primary,
                                borderRadius: BorderRadius.circular(99),
                              ),
                              child: Text(
                                '$unreadCount',
                                style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w800),
                              ),
                            )
                          : null,
                      onTap: () => _showNotificationsSheet(context, state),
                    ),
                    const Divider(height: 1),
                    _row(
                      context,
                      icon: Icons.brightness_6_outlined,
                      title: state.t('theme'),
                      subtitle: ThaliStrings.labelForTheme(state.themeMode),
                      onTap: () => _openThemeSheet(context, state),
                    ),
                    const Divider(height: 1),
                    _row(
                      context,
                      icon: Icons.translate_rounded,
                      title: state.t('language'),
                      subtitle: ThaliStrings.labelForLocale(state.localeCode),
                      onTap: () => _openLanguageSheet(context, state),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 16),
              SectionHeader(title: state.t('support_policies')),
              const SizedBox(height: 8),

              CardSurface(
                padding: EdgeInsets.zero,
                child: Column(
                  children: [
                    _row(
                      context,
                      icon: Icons.auto_awesome_rounded,
                      title: 'Thali AI Assistant',
                      subtitle: 'Instant answers on passes, QR & invoices',
                      onTap: () => ThaliAiAssistantSheet.show(
                        context,
                        onRaiseTicket: () => _showSupportSheet(context, state),
                      ),
                    ),
                    const Divider(height: 1),
                    _row(
                      context,
                      icon: Icons.support_agent_outlined,
                      title: 'Customer Support',
                      onTap: () => _showSupportSheet(context, state),
                    ),
                    const Divider(height: 1),
                    _row(
                      context,
                      icon: Icons.confirmation_number_outlined,
                      title: 'My Support Tickets',
                      onTap: () => _showSupportTicketsSheet(context, state),
                    ),
                    const Divider(height: 1),
                    _row(
                      context,
                      icon: Icons.description_outlined,
                      title: 'Terms of Service',
                      onTap: () => Navigator.push(context, messRoute(const LegalScreen(isPrivacy: false))),
                    ),
                    const Divider(height: 1),
                    _row(
                      context,
                      icon: Icons.privacy_tip_outlined,
                      title: 'Privacy Policy',
                      onTap: () => Navigator.push(context, messRoute(const LegalScreen(isPrivacy: true))),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 20),
              MessActionButton(
                label: state.t('sign_out'),
                secondary: true,
                onPressed: () => _confirmSignOut(context, state),
              ),
              const SizedBox(height: 10),
              TextButton(
                onPressed: () => _confirmDeleteAccount(context, state),
                child: const Text(
                  'Delete Account & Data',
                  style: TextStyle(color: ThaliColors.red, fontWeight: FontWeight.w700, fontSize: 13),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _pill(String label, Color bg, Color fg) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(99)),
        child: Text(label, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: fg)),
      );

  Widget _row(
    BuildContext context, {
    required IconData icon,
    required String title,
    String? subtitle,
    required VoidCallback onTap,
    Widget? trailing,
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
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                color: isDark ? theme.colorScheme.surfaceContainerHighest : ThaliColors.subtle,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(icon, size: 19, color: inkColor),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: inkColor)),
                  if (subtitle != null && subtitle.isNotEmpty) ...[
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 12, color: context.muted),
                    ),
                  ],
                ],
              ),
            ),
            trailing ?? Icon(Icons.chevron_right_rounded, size: 20, color: context.muted),
          ],
        ),
      ),
    );
  }

  Future<void> _openThemeSheet(BuildContext context, AppState state) async {
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: Theme.of(context).cardColor,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(height: 14),
            Text(state.t('theme'), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            for (final mode in [ThemeMode.light, ThemeMode.dark, ThemeMode.system])
              RadioListTile<ThemeMode>(
                value: mode,
                groupValue: state.themeMode,
                activeColor: ThaliColors.primary,
                title: Text(ThaliStrings.labelForTheme(mode), style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
                onChanged: (v) {
                  if (v != null) state.setThemeMode(v);
                  Navigator.pop(ctx);
                },
              ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }

  Future<void> _openLanguageSheet(BuildContext context, AppState state) async {
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: Theme.of(context).cardColor,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(height: 14),
            Text(state.t('language'), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            for (final item in ThaliStrings.supportedLocales)
              RadioListTile<String>(
                value: item['code']!,
                groupValue: state.localeCode,
                activeColor: ThaliColors.primary,
                title: Text(item['label']!, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                subtitle: Text(item['sub']!, style: const TextStyle(fontSize: 12)),
                onChanged: (v) {
                  if (v != null) state.setLocale(v);
                  Navigator.pop(ctx);
                },
              ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }

  static Widget _buildAvatar(BuildContext context, String avatarData, {double size = 58}) {
    if (avatarData.startsWith('data:image')) {
      try {
        final idx = avatarData.indexOf(',');
        final raw = idx != -1 ? avatarData.substring(idx + 1) : avatarData;
        return ClipOval(
          child: Image.memory(base64Decode(raw), width: size, height: size, fit: BoxFit.cover),
        );
      } catch (_) {}
    } else if (avatarData.startsWith('http')) {
      return ClipOval(
        child: Image.network(avatarData, width: size, height: size, fit: BoxFit.cover),
      );
    }
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(color: context.primarySoft, shape: BoxShape.circle),
      child: Icon(Icons.person_rounded, color: ThaliColors.primary, size: size * 0.5),
    );
  }

  Future<void> _openAddressesSheet(BuildContext context, AppState state) async {
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: context.card,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => _SavedAddressesSheet(state: state),
    );
  }

  Future<void> _confirmSignOut(BuildContext context, AppState state) async {
    final yes = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: ctx.card,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: Text('Sign Out', style: TextStyle(fontWeight: FontWeight.w800, color: ctx.ink)),
        content: Text('You can sign back in anytime using your email or phone OTP.', style: TextStyle(color: ctx.body)),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: ThaliColors.primary),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Sign Out'),
          ),
        ],
      ),
    );
    if (yes == true) {
      await state.signOut();
      if (context.mounted) {
        Navigator.of(context).popUntil((route) => route.isFirst);
      }
    }
  }

  Future<void> _confirmDeleteAccount(BuildContext context, AppState state) async {
    final yes = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: ctx.card,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: Text('Delete Account Permanently?', style: TextStyle(fontWeight: FontWeight.w800, color: ctx.ink)),
        content: Text(
          'Your profile, saved addresses, and active session will be permanently deleted and active passes cancelled.',
          style: TextStyle(color: ctx.body),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: ThaliColors.red),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Delete Forever'),
          ),
        ],
      ),
    );
    if (yes == true) {
      await state.deleteAccount();
      if (context.mounted) {
        Navigator.of(context).popUntil((route) => route.isFirst);
      }
    }
  }

  void _showSupportSheet(BuildContext context, AppState state) {
    final subjectCtrl = TextEditingController();
    final msgCtrl = TextEditingController();
    String category = 'Meal & Delivery';
    bool submitting = false;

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
            bottom: MediaQuery.of(ctx).viewInsets.bottom + 22,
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
                Text(
                  'Thali Support Desk',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: ctx.ink),
                ),
                const SizedBox(height: 4),
                Text(
                  'Submit a ticket to get a 6-digit support token routed to Admin Console & ${state.supportEmail}.',
                  style: TextStyle(fontSize: 12.5, color: ctx.muted),
                ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    ActionChip(
                      avatar: const Icon(Icons.mail_outline_rounded, size: 15, color: ThaliColors.primary),
                      label: Text(state.supportEmail, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700)),
                      onPressed: () => launchUrl(Uri.parse('mailto:${state.supportEmail}')),
                    ),
                    if (state.supportPhone.trim().isNotEmpty)
                      ActionChip(
                        avatar: const Icon(Icons.call_rounded, size: 15, color: ThaliColors.green),
                        label: Text(state.supportPhone, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700)),
                        onPressed: () => launchUrl(Uri.parse('tel:${state.supportPhone.replaceAll(RegExp(r"\s+"), "")}')),
                      ),
                    if (AppState.buildWhatsAppUri(
                          state.supportWhatsapp.trim().isNotEmpty ? state.supportWhatsapp : state.supportPhone,
                          message: 'Hi Thali Support! I need help with my meal pass or order.',
                        ) !=
                        null)
                      ActionChip(
                        avatar: const Icon(Icons.chat_rounded, size: 15, color: Color(0xFF25D366)),
                        label: const Text('Chat on WhatsApp', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700)),
                        onPressed: () {
                          final wa = AppState.buildWhatsAppUri(
                            state.supportWhatsapp.trim().isNotEmpty ? state.supportWhatsapp : state.supportPhone,
                            message: 'Hi Thali Support! I need help with my meal pass or order.',
                          );
                          if (wa != null) {
                            launchUrl(wa, mode: LaunchMode.externalApplication);
                          }
                        },
                      ),
                  ],
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: ['Meal & Delivery', 'Subscription & Billing', 'QR Check-in', 'Account']
                      .map((c) => ChoiceChip(
                            label: Text(c),
                            selected: category == c,
                            selectedColor: ctx.primarySoft,
                            onSelected: (_) => setSheetState(() => category = c),
                          ))
                      .toList(),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: subjectCtrl,
                  decoration: const InputDecoration(hintText: 'Subject'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: msgCtrl,
                  maxLines: 4,
                  decoration: const InputDecoration(hintText: 'Describe the details cleanly...'),
                ),
                const SizedBox(height: 14),
                MessActionButton(
                  label: 'Send Request & Get 6-Digit Token',
                  loading: submitting,
                  onPressed: () async {
                    final sub = subjectCtrl.text.trim();
                    final msg = msgCtrl.text.trim();
                    if (sub.isEmpty || msg.isEmpty) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Please enter subject and message.')),
                      );
                      return;
                    }
                    setSheetState(() => submitting = true);
                    try {
                      final resp = await state.repository.submitSupportTicket(
                        name: state.customerName,
                        email: state.customerEmail,
                        phone: state.customerPhone.isNotEmpty ? state.customerPhone : state.customerId,
                        category: category,
                        subject: sub,
                        message: msg,
                      );
                      final ticketCode = resp['ticket_code']?.toString() ?? '';
                      if (ctx.mounted) Navigator.pop(ctx);
                      if (context.mounted) {
                        if (ticketCode.isNotEmpty) {
                          await showDialog<void>(
                            context: context,
                            builder: (dCtx) => AlertDialog(
                              title: const Text('Support Token Issued'),
                              content: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text(
                                    'Routed to Admin Console & ${resp['support_email'] ?? state.supportEmail}. Keep this 6-digit token to track your request:',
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
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(content: Text('Copied support token #$ticketCode')),
                                    );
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
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Support request sent successfully.')),
                          );
                        }
                      }
                    } catch (e) {
                      setSheetState(() => submitting = false);
                      if (context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$e')));
                      }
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

  void _showSupportTicketsSheet(BuildContext context, AppState state) {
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
              final rows = await state.repository.fetchSupportTickets(ticketCode: code);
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
                  Text('My Support Tickets', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: ctx.ink)),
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
                      padding: EdgeInsets.symmetric(vertical: 32),
                      child: Center(child: ThaliLoadingView(label: 'Loading tickets...')),
                    )
                  else if (tickets.isEmpty)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 32),
                      child: Center(child: Text('No matching support tickets found.', style: TextStyle(color: ctx.muted))),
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
                          final promo = t['promo_code_granted']?.toString() ?? '';
                          final resNote = t['resolution_note']?.toString() ?? '';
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
                                            ScaffoldMessenger.of(context).showSnackBar(
                                              SnackBar(content: Text('Copied token #$code')),
                                            );
                                          },
                                          child: Container(
                                            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                                            decoration: BoxDecoration(color: ctx.card, borderRadius: BorderRadius.circular(6), border: Border.all(color: ctx.stroke)),
                                            child: Text('#$code', style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, fontFamily: 'monospace')),
                                          ),
                                        ),
                                      ),
                                    Expanded(
                                      child: Text(
                                        t['subject']?.toString() ?? 'Support Request',
                                        style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: ctx.ink),
                                      ),
                                    ),
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                      decoration: BoxDecoration(color: ctx.primarySoft, borderRadius: BorderRadius.circular(99)),
                                      child: Text(status, style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: ThaliColors.primary)),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 6),
                                Text(t['description']?.toString() ?? '', style: TextStyle(fontSize: 12, color: ctx.body)),
                                if (promo.isNotEmpty) ...[
                                  const SizedBox(height: 6),
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                    decoration: BoxDecoration(color: ctx.amberSoft, borderRadius: BorderRadius.circular(8)),
                                    child: Text('Apology Coupon: $promo', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: ctx.amberInk)),
                                  ),
                                ],
                                if (resNote.isNotEmpty) ...[
                                  const SizedBox(height: 6),
                                  Text('Resolution: $resNote', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: ctx.greenInk)),
                                ],
                                for (final m in msgs) ...[
                                  const SizedBox(height: 6),
                                  Container(
                                    width: double.infinity,
                                    padding: const EdgeInsets.all(8),
                                    decoration: BoxDecoration(
                                      color: m['sender_role'] == 'admin' ? ctx.primarySoft : ctx.card,
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                    child: Text(
                                      '${m['sender_role'] == 'admin' ? 'Thali Team' : 'You'}: ${m['message'] ?? ''}',
                                      style: TextStyle(fontSize: 11.5, color: ctx.ink),
                                    ),
                                  ),
                                ],
                                if (t['status'] != 'resolved' && t['status'] != 'closed') ...[
                                  const SizedBox(height: 8),
                                  Row(
                                    children: [
                                      Expanded(
                                        child: TextField(
                                          controller: ctrl,
                                          decoration: const InputDecoration(hintText: 'Write reply...', isDense: true),
                                        ),
                                      ),
                                      const SizedBox(width: 6),
                                      TextButton(
                                        onPressed: () async {
                                          if (ctrl.text.trim().isEmpty || id.isEmpty) return;
                                          await state.repository.replySupportTicket(ticketId: id, message: ctrl.text.trim());
                                          ctrl.clear();
                                          final refreshed = await state.repository.fetchSupportTickets();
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

  void _showNotificationsSheet(BuildContext context, AppState state) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: context.card,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => AnimatedBuilder(
        animation: state,
        builder: (context, _) {
          final notifs = state.notifications;
          final unread = state.unreadNotificationsCount;
          return SafeArea(
            child: Container(
              constraints: BoxConstraints(maxHeight: MediaQuery.of(context).size.height * 0.72),
              padding: const EdgeInsets.fromLTRB(20, 14, 20, 20),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(
                    child: Container(
                      width: 40,
                      height: 4,
                      decoration: BoxDecoration(color: context.stroke, borderRadius: BorderRadius.circular(99)),
                    ),
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          'Notifications',
                          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: context.ink),
                        ),
                      ),
                      if (unread > 0)
                        TextButton(
                          onPressed: () => state.markAllNotificationsRead(),
                          child: const Text('Mark all read', style: TextStyle(color: ThaliColors.primary, fontWeight: FontWeight.w700)),
                        ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  FutureBuilder<List<bool>>(
                    future: Future.wait([
                      ThaliNotificationService.instance.isDailyRemindersEnabled(),
                      ThaliNotificationService.instance.areNotificationsEnabled(),
                    ]),
                    builder: (fCtx, snap) {
                      bool remindersEnabled = (snap.data != null && snap.data!.isNotEmpty) ? snap.data![0] : true;
                      bool osEnabled = (snap.data != null && snap.data!.length > 1) ? snap.data![1] : true;
                      return StatefulBuilder(
                        builder: (sCtx, setAlertState) => Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                          decoration: BoxDecoration(
                            color: context.primarySoft,
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: context.stroke),
                          ),
                          child: Column(
                            children: [
                              Row(
                                children: [
                                  const Icon(Icons.notifications_active_rounded, color: ThaliColors.primary, size: 18),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      'Meal Timing & Offer Alerts (Even when closed)',
                                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: context.ink),
                                    ),
                                  ),
                                  Switch.adaptive(
                                    value: remindersEnabled,
                                    activeTrackColor: ThaliColors.primary,
                                    onChanged: (val) async {
                                      setAlertState(() => remindersEnabled = val);
                                      await ThaliNotificationService.instance.scheduleDailyMealReminders(enabled: val);
                                      if (val) {
                                        final ok = await ThaliNotificationService.instance.requestPermission();
                                        setAlertState(() => osEnabled = ok);
                                      }
                                    },
                                  ),
                                ],
                              ),
                              const SizedBox(height: 6),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  if (!osEnabled)
                                    TextButton.icon(
                                      onPressed: () async {
                                        final ok = await ThaliNotificationService.instance.requestPermission();
                                        setAlertState(() => osEnabled = ok);
                                      },
                                      icon: const Icon(Icons.verified_user_outlined, size: 14, color: ThaliColors.primary),
                                      label: const Text('Allow Notification Access', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700)),
                                    )
                                  else
                                    Row(
                                      children: [
                                        Icon(Icons.check_circle_rounded, size: 14, color: context.greenInk),
                                        const SizedBox(width: 4),
                                        Text('OS Access Granted', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: context.greenInk)),
                                      ],
                                    ),
                                  OutlinedButton.icon(
                                    onPressed: () async {
                                      final ok = await ThaliNotificationService.instance.sendTestAlert();
                                      setAlertState(() => osEnabled = ok);
                                      if (!context.mounted) return;
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        SnackBar(
                                          content: Text(
                                            ok
                                                ? 'Heads-up test notification triggered!'
                                                : 'Enable notifications in OS settings if prompted.',
                                          ),
                                        ),
                                      );
                                    },
                                    icon: const Icon(Icons.send_rounded, size: 14),
                                    label: const Text('Test Alert', style: TextStyle(fontSize: 11.5)),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                  const SizedBox(height: 10),
                  if (notifs.isEmpty)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 36),
                      child: Center(
                        child: Text('No notifications yet.', style: TextStyle(color: context.muted)),
                      ),
                    )
                  else
                    Expanded(
                      child: ListView.separated(
                        itemCount: notifs.length,
                        separatorBuilder: (_, __) => const Divider(height: 1),
                        itemBuilder: (_, i) {
                          final n = notifs[i];
                          return ListTile(
                            contentPadding: EdgeInsets.zero,
                            leading: CircleAvatar(
                              backgroundColor: n.type == NotificationType.subscription
                                  ? context.greenSoft
                                  : context.primarySoft,
                              child: Icon(
                                n.type == NotificationType.subscription
                                    ? Icons.verified_rounded
                                    : Icons.notifications_none_rounded,
                                color: n.type == NotificationType.subscription ? ThaliColors.green : ThaliColors.primary,
                                size: 20,
                              ),
                            ),
                            title: Text(
                              n.title,
                              style: TextStyle(
                                fontSize: 14,
                                fontWeight: n.isRead ? FontWeight.w600 : FontWeight.w800,
                                color: context.ink,
                              ),
                            ),
                            subtitle: Text(n.message, style: TextStyle(fontSize: 12.5, color: context.muted)),
                            onTap: () => state.markNotificationRead(n.id),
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

class _SavedAddressesSheet extends StatefulWidget {
  const _SavedAddressesSheet({required this.state});
  final AppState state;

  @override
  State<_SavedAddressesSheet> createState() => _SavedAddressesSheetState();
}

class _SavedAddressesSheetState extends State<_SavedAddressesSheet> {
  List<Map<String, dynamic>> _addresses = const [];
  bool _loading = true;
  final _labelCtrl = TextEditingController(text: 'Home');
  final _lineCtrl = TextEditingController();
  final _localityCtrl = TextEditingController();
  bool _adding = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _labelCtrl.dispose();
    _lineCtrl.dispose();
    _localityCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    if (widget.state.customerId.isEmpty) {
      setState(() => _loading = false);
      return;
    }
    try {
      final list = await widget.state.repository.fetchAddresses(widget.state.customerId);
      if (mounted) {
        setState(() {
          _addresses = list;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _addAddress() async {
    final line = _lineCtrl.text.trim();
    final loc = _localityCtrl.text.trim();
    if (line.isEmpty || loc.isEmpty) return;
    setState(() => _adding = true);
    try {
      await widget.state.repository.saveAddress({
        'customer_id': widget.state.customerId,
        'label': _labelCtrl.text.trim().isNotEmpty ? _labelCtrl.text.trim() : 'Home',
        'address_line1': line,
        'locality': loc,
        'city': widget.state.selectedCity,
        'is_default': _addresses.isEmpty,
      });
      _lineCtrl.clear();
      _localityCtrl.clear();
      await _load();
    } finally {
      if (mounted) setState(() => _adding = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(
        left: 20,
        right: 20,
        top: 14,
        bottom: MediaQuery.of(context).viewInsets.bottom + 20,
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
                decoration: BoxDecoration(color: context.stroke, borderRadius: BorderRadius.circular(99)),
              ),
            ),
            const SizedBox(height: 14),
            Text('Saved Addresses', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: context.ink)),
            const SizedBox(height: 12),
            if (_loading)
              const Padding(
                padding: EdgeInsets.all(20),
                child: ThaliLoadingView(label: 'Loading addresses...'),
              )
            else ...[
              if (_addresses.isEmpty)
                Padding(
                  padding: const EdgeInsets.only(bottom: 14),
                  child: Text('No saved addresses yet. Add one below.', style: TextStyle(color: context.muted, fontSize: 13)),
                )
              else
                ..._addresses.map((a) {
                  final loc = a['locality']?.toString() ?? '';
                  final line = (a['address_line1'] ?? a['address_line'])?.toString() ?? '';
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: CardSurface(
                      onTap: () {
                        if (loc.isNotEmpty) {
                          widget.state.updateLocation(loc, city: a['city']?.toString() ?? '');
                          Navigator.pop(context);
                        }
                      },
                      padding: const EdgeInsets.all(12),
                      child: Row(
                        children: [
                          const Icon(Icons.home_outlined, color: ThaliColors.primary, size: 20),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(a['label']?.toString() ?? 'Address', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5, color: context.ink)),
                                Text('$line · $loc', style: TextStyle(fontSize: 12, color: context.muted)),
                              ],
                            ),
                          ),
                          IconButton(
                            onPressed: () async {
                              final id = a['id']?.toString() ?? '';
                              if (id.isNotEmpty) {
                                await widget.state.repository.deleteAddress(id, widget.state.customerId);
                                await _load();
                              }
                            },
                            icon: Icon(Icons.delete_outline_rounded, size: 19, color: context.muted),
                          ),
                        ],
                      ),
                    ),
                  );
                }),
              const Divider(height: 20),
              Text('Add New Address', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: context.ink)),
              const SizedBox(height: 8),
              TextField(controller: _labelCtrl, decoration: const InputDecoration(hintText: 'Label (Home / Hostel / Office)')),
              const SizedBox(height: 8),
              TextField(controller: _lineCtrl, decoration: const InputDecoration(hintText: 'Flat / Hostel Room / Building')),
              const SizedBox(height: 8),
              TextField(controller: _localityCtrl, decoration: const InputDecoration(hintText: 'Area / Sector / Landmark')),
              const SizedBox(height: 12),
              MessActionButton(label: 'Save Address', loading: _adding, height: 46, onPressed: _addAddress),
            ],
          ],
        ),
      ),
    );
  }
}

class CustomerEditProfileScreen extends StatefulWidget {
  const CustomerEditProfileScreen({super.key});

  @override
  State<CustomerEditProfileScreen> createState() => _CustomerEditProfileScreenState();
}

class _CustomerEditProfileScreenState extends State<CustomerEditProfileScreen> {
  late final TextEditingController _nameCtrl;
  late final TextEditingController _emailCtrl;
  late final TextEditingController _phoneCtrl;
  String _foodPref = 'veg';
  String _avatarData = '';
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final state = AppStateScope.of(context, listen: false);
    _nameCtrl = TextEditingController(text: state.customerName);
    _emailCtrl = TextEditingController(text: state.customerEmail);
    _phoneCtrl = TextEditingController(text: state.customerPhone);
    _foodPref = state.foodPreference.isNotEmpty ? state.foodPreference : 'veg';
    _avatarData = state.customerAvatar;

    SharedPreferences.getInstance().then((prefs) {
      final savedAvatar = prefs.getString('thali_customer_avatar_${state.customerId}') ??
          prefs.getString('thali_customer_avatar_global');
      if (savedAvatar != null && savedAvatar.isNotEmpty && mounted && _avatarData.isEmpty) {
        setState(() => _avatarData = savedAvatar);
        state.updateProfile(avatar: savedAvatar);
      }
    });
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _phoneCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickImage() async {
    try {
      final picker = ImagePicker();
      final picked = await picker.pickImage(source: ImageSource.gallery, imageQuality: 75, maxWidth: 600);
      if (picked != null && mounted) {
        final bytes = await picked.readAsBytes();
        final dataUri = 'data:image/jpeg;base64,${base64Encode(bytes)}';
        setState(() => _avatarData = dataUri);
        final state = AppStateScope.of(context, listen: false);
        state.updateProfile(avatar: dataUri);
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString('thali_customer_avatar_${state.customerId}', dataUri);
        await prefs.setString('thali_customer_avatar_global', dataUri);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Profile photo updated.')),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(friendlyCustomerError(e, action: 'update photo'))),
        );
      }
    }
  }

  Future<void> _save() async {
    final name = _nameCtrl.text.trim();
    if (name.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Enter your full name.')),
      );
      return;
    }

    setState(() => _saving = true);
    final state = AppStateScope.of(context, listen: false);
    final email = _emailCtrl.text.trim().toLowerCase();
    final phone = _phoneCtrl.text.trim();

    try {
      state.updateProfile(
        name: name,
        email: email.isNotEmpty ? email : null,
        phone: phone,
        avatar: _avatarData,
        foodPref: _foodPref,
      );
      if (state.customerId.isNotEmpty) {
        await state.repository.saveProfile(
          userId: state.customerId,
          displayName: name,
          foodPreference: _foodPref,
          email: email.isNotEmpty ? email : null,
          phone: phone.isNotEmpty ? phone : null,
        );
      }
      if (!mounted) return;
      Navigator.pop(context);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Profile saved.')),
      );
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(friendlyCustomerError(e, action: 'save profile'))),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: context.scaffold,
      appBar: AppBar(title: const Text('Edit Profile')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 18, 16, 32),
        children: [
          Center(
            child: PressScale(
              onTap: _pickImage,
              child: Stack(
                children: [
                  ProfileScreen._buildAvatar(context, _avatarData, size: 88),
                  Positioned(
                    right: 0,
                    bottom: 0,
                    child: Container(
                      width: 28,
                      height: 28,
                      decoration: BoxDecoration(
                        color: ThaliColors.primary,
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 2),
                      ),
                      child: const Icon(Icons.camera_alt_outlined, size: 14, color: Colors.white),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 20),
          CardSurface(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Full Name', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                const SizedBox(height: 6),
                TextField(controller: _nameCtrl, decoration: const InputDecoration(hintText: 'Your full name')),
                const SizedBox(height: 14),
                const Text('Email Address', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                const SizedBox(height: 6),
                TextField(
                  controller: _emailCtrl,
                  keyboardType: TextInputType.emailAddress,
                  decoration: const InputDecoration(hintText: 'name@example.com'),
                ),
                const SizedBox(height: 14),
                const Text('Phone Number', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                const SizedBox(height: 6),
                TextField(
                  controller: _phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(hintText: '10-digit mobile number'),
                ),
                const SizedBox(height: 14),
                const Text('Food Preference', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: CardSurface(
                        onTap: () => setState(() => _foodPref = 'veg'),
                        color: _foodPref == 'veg' ? context.greenSoft : context.card,
                        borderColor: _foodPref == 'veg' ? ThaliColors.green : context.stroke,
                        padding: const EdgeInsets.symmetric(vertical: 12),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const VegIndicator(isVeg: true),
                            const SizedBox(width: 8),
                            Text('Veg', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5, color: context.ink)),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: CardSurface(
                        onTap: () => setState(() => _foodPref = 'non_veg'),
                        color: _foodPref == 'non_veg' ? context.primarySoft : context.card,
                        borderColor: _foodPref == 'non_veg' ? ThaliColors.primary : context.stroke,
                        padding: const EdgeInsets.symmetric(vertical: 12),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const VegIndicator(isVeg: false),
                            const SizedBox(width: 8),
                            Text('Non-Veg', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5, color: context.ink)),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          MessActionButton(label: 'Save Profile', loading: _saving, onPressed: _save),
        ],
      ),
    );
  }
}
