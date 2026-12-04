import 'package:flutter/material.dart';

class PartnerStrings {
  PartnerStrings._();

  static const List<Map<String, String>> supportedLocales = [
    {'code': 'en', 'label': 'English', 'sub': 'Default English'},
    {'code': 'hi', 'label': 'हिन्दी', 'sub': 'Hindi (Devanagari)'},
    {'code': 'en_IN', 'label': 'Hinglish', 'sub': 'Conversational Hindi + English'},
    {'code': 'mr', 'label': 'मराठी', 'sub': 'Marathi'},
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
      'checkin': 'Check-In',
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
      'reviews': 'Diner Reviews',
      'settlements': 'Settlements & Payouts',
      'payment_settings': 'UPI & Bank Payouts',
      'notifications': 'Notifications',
      'support_care': 'Support & Care',
      'kitchen_open': 'Kitchen Open Today',
      'kitchen_closed': 'Closed Today',
      'today_summary': "Today's Kitchen Summary",
      'sign_out': 'Sign Out',
    },
    'hi': {
      'overview': 'ओवरव्यू',
      'menu': 'मेन्यू',
      'plans': 'प्लान और QR',
      'checkin': 'चेक-इन',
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
      'reviews': 'ग्राहक समीक्षाएं',
      'settlements': 'भुगतान और सेटलमेंट',
      'payment_settings': 'UPI और बैंक विवरण',
      'notifications': 'नोटिफ़िकेशन',
      'support_care': 'सहायता केंद्र',
      'kitchen_open': 'आज किचन खुला है',
      'kitchen_closed': 'आज किचन बंद है',
      'today_summary': 'आज का किचन सारांश',
      'sign_out': 'साइन आउट',
    },
    'en_IN': {
      'overview': 'Overview',
      'menu': 'Menu',
      'plans': 'Plans & QR',
      'checkin': 'Check-In',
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
      'reviews': 'Diner Reviews',
      'settlements': 'Payouts & Settlements',
      'payment_settings': 'UPI & Bank Settings',
      'notifications': 'Notifications',
      'support_care': 'Support & Help',
      'kitchen_open': 'Aaj Kitchen Open Hai',
      'kitchen_closed': 'Aaj Kitchen Band Hai',
      'today_summary': 'Aaj ka Kitchen Summary',
      'sign_out': 'Sign Out',
    },
    'mr': {
      'overview': 'आढावा',
      'menu': 'मेनू',
      'plans': 'प्लॅन आणि QR',
      'checkin': 'चेक-इन',
      'more': 'किचन हब',
      'settings_hub': 'किचन हब आणि सेटिंग्ज',
      'operations': 'कामकाज',
      'earnings_engagement': 'कमाई आणि ग्राहक',
      'appearance_language': 'थीम आणि भाषा',
      'theme': 'थीम मोड',
      'language': 'भाषा',
      'subscribers': 'सक्रिय ग्राहक',
      'cash_approvals': 'रोख मंजूरी',
      'kitchen_queue': 'लाइव्ह किचन रांग',
      'delivery_staff': 'डिलिव्हरी कर्मचारी',
      'customer_messages': 'ग्राहक संदेश',
      'reviews': 'ग्राहक पुनरावलोकने',
      'settlements': 'पेमेंट आणि सेटलमेंट',
      'payment_settings': 'UPI आणि बँक तपशील',
      'notifications': 'सूचना',
      'support_care': 'मदत केंद्र',
      'kitchen_open': 'आज किचन सुरू आहे',
      'kitchen_closed': 'आज किचन बंद आहे',
      'today_summary': 'आजचा किचन सारांश',
      'sign_out': 'साइन आउट',
    },
  };

  static String get(String key, String locale) {
    return _strings[locale]?[key] ?? _strings['en']?[key] ?? key;
  }
}
