import 'package:flutter/material.dart';

import '../../core/theme/thali_semantic_colors.dart';
import '../../core/theme/thali_theme.dart';
import '../../core/widgets/mess_widgets.dart';

class ForgotPasswordScreen extends StatelessWidget {
  const ForgotPasswordScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: context.card,
      appBar: AppBar(title: const Text('Account Access')),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(22, 28, 22, 28),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                width: 60,
                height: 60,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: context.primarySoft,
                  borderRadius: BorderRadius.circular(18),
                ),
                child: const Icon(Icons.mark_email_read_outlined,
                    size: 30, color: ThaliColors.primary),
              ),
              const SizedBox(height: 20),
              Text(
                'Instant Email Code Sign-In',
                style: TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w800,
                    color: context.ink),
              ),
              const SizedBox(height: 8),
              Text(
                'No reset link needed. Switch to the Email OTP tab on Sign In and verify with your 6-digit code.',
                style: TextStyle(
                    fontSize: 13.5, color: context.muted, height: 1.5),
              ),
              const SizedBox(height: 24),
              MessActionButton(
                label: 'Back to Email OTP',
                onPressed: () => Navigator.maybePop(context),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
