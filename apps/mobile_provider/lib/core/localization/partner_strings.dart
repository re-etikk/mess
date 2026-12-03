import 'package:flutter/material.dart';

class PartnerStrings {
  PartnerStrings._();

  static const List<Map<String, String>> supportedLocales = [
    {'code': 'en', 'label': 'English', 'sub': 'Default English'},
    {'code': 'hi', 'label': 'हिन्दी', 'sub': 'Hindi (Devanagari)'},
    {'code': 'en_IN', 'label': 'Hinglish', 'sub': 'Conversational Hindi + English'},
  ];

  static String labelForLocale(String code) {
    for (final item in supportedLocales) {
      if (item['code'] == code) return item['label']!;
    }
    return 'English';
  }

  static String labelForTheme(ThemeMode mode) {
    switch (mode) {
      case ThemeMode.light:
        return 'Light Mode';
      case ThemeMode.dark:
        return 'Dark Mode';
      case ThemeMode.system:
        return 'System Default';
    }
  }

  static const Map<String, Map<String, String>> _strings = {
    'en': {
      'overview': 'Overview',
      'menu': 'Menu',
      'plans': 'Plans & QR',
      'more': 'Kitchen Hub',
      'settings_hub': 'Kitchen Hub & Settings',
      'operations': 'Operations',
      'earnings_engagement': 'Earnings & Engagement',
      'appearance_language': 'Appearance & Language',
      'theme': 'Theme Mode',
      'language': 'Language',
      'subscribers': 'Active Subscribers',
      'cash_approvals': 'Counter Cash Approvals',
      'kitchen_queue': 'Live Kitchen Queue',
      'delivery_staff': 'My Delivery Staff',
      'customer_messages': 'Customer Messages',
      'sign_out': 'Sign Out',
    },
    'hi': {
      'overview': 'ओवरव्यू',
      'menu': 'मेन्यू',
      'plans': 'प्लान और QR',
      'more': 'किचन हब',
      'settings_hub': 'किचन हब और सेटिंग्स',
      'operations': 'संचालन',
      'earnings_engagement': 'कमाई और ग्राहक',
      'appearance_language': 'थीम और भाषा',
      'theme': 'थीम मोड',
      'language': 'भाषा',
      'subscribers': 'सक्रिय ग्राहक',
      'cash_approvals': 'काउंटर कैश स्वीकृति',
      'kitchen_queue': 'लाइव किचन क्यू',
      'delivery_staff': 'डिलीवरी स्टाफ',
      'customer_messages': 'ग्राहक संदेश',
      'sign_out': 'साइन आउट',
    },
    'en_IN': {
      'overview': 'Overview',
      'menu': 'Menu',
      'plans': 'Plans & QR',
      'more': 'Kitchen Hub',
      'settings_hub': 'Kitchen Hub & Settings',
      'operations': 'Kitchen Operations',
      'earnings_engagement': 'Earnings & Chats',
      'appearance_language': 'Theme & Bhaasha',
      'theme': 'Theme Mode',
      'language': 'Bhaasha',
      'subscribers': 'Active Subscribers',
      'cash_approvals': 'Counter Cash Approvals',
      'kitchen_queue': 'Live Kitchen Queue',
      'delivery_staff': 'Delivery Staff',
      'customer_messages': 'Customer Messages',
      'sign_out': 'Sign Out',
    },
  };

  static String get(String key, String locale) {
    return _strings[locale]?[key] ?? _strings['en']?[key] ?? key;
  }
}
