import 'package:flutter/material.dart';

class ThaliStrings {
  ThaliStrings._();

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
      'explore': 'Explore',
      'my_meals': 'My meals',
      'subscriptions': 'Subscriptions',
      'profile': 'Account & Profile',
      'scan_qr': 'Scan QR',
      'no_meals': 'No meals today',
      'view_plans': 'View Plans & Subscribe',
      'sign_out': 'Sign Out',
      'dark_mode': 'Dark Mode',
      'light_mode': 'Light Mode',
      'system_mode': 'System Default',
      'language': 'App Language',
      'theme': 'Appearance & Theme',
      'search_hint': 'Search mess, dish, area...',
      'today_menu': "Today's Menu",
      'order_today': 'Order Today',
      'choose_pass': 'Choose Pass',
      'upgrade': 'Upgrade Plan',
      'no_subscription': 'No Active Subscription',
      'manage_subscription': 'Manage Subscription',
      'greeting': 'Discover homemade meals near you',
      'preferences_activity': 'Preferences & Activity',
      'support_policies': 'Support & Policies',
      'notifications': 'Notifications',
      'saved_addresses': 'Saved Addresses',
      'meal_history': 'Meal Redemption History',
      'delivery_locality': 'Delivery Locality & Pin',
    },
    'hi': {
      'explore': 'खोजें',
      'my_meals': 'मेरा खाना',
      'subscriptions': 'सदस्यताएं',
      'profile': 'अकाउंट और प्रोफ़ाइल',
      'scan_qr': 'QR स्कैन करें',
      'no_meals': 'आज कोई खाना नहीं',
      'view_plans': 'प्लान देखें और जुड़ें',
      'sign_out': 'साइन आउट',
      'dark_mode': 'डार्क मोड',
      'light_mode': 'लाइट मोड',
      'system_mode': 'सिस्टम डिफ़ॉल्ट',
      'language': 'ऐप की भाषा',
      'theme': 'थीम और दिखावट',
      'search_hint': 'मेस, डिश, एरिया खोजें...',
      'today_menu': 'आज का मेन्यू',
      'order_today': 'आज ऑर्डर करें',
      'choose_pass': 'पास चुनें',
      'upgrade': 'प्लान अपग्रेड करें',
      'no_subscription': 'कोई एक्टिव प्लान नहीं',
      'manage_subscription': 'प्लान मैनेज करें',
      'greeting': 'अपने पास का घर जैसा खाना खोजें',
      'preferences_activity': 'प्राथमिकताएं और गतिविधि',
      'support_policies': 'सहायता और नीतियां',
      'notifications': 'नोटिफ़िकेशन',
      'saved_addresses': 'सेव किए गए पते',
      'meal_history': 'मील चेक-इन इतिहास',
      'delivery_locality': 'डिलीवरी लोकेलिटी और पिन',
    },
    'en_IN': {
      'explore': 'Explore',
      'my_meals': 'Mera Khana',
      'subscriptions': 'Passes',
      'profile': 'Account & Profile',
      'scan_qr': 'QR Scan Karo',
      'no_meals': 'Aaj koi meal nahi hai',
      'view_plans': 'Plans Dekho aur Subscribe Karo',
      'sign_out': 'Sign Out',
      'dark_mode': 'Dark Mode',
      'light_mode': 'Light Mode',
      'system_mode': 'System Default',
      'language': 'App Bhaasha',
      'theme': 'Theme & Look',
      'search_hint': 'Mess, dish, ya area search karo...',
      'today_menu': 'Aaj ka Menu',
      'order_today': 'Aaj Order Karo',
      'choose_pass': 'Pass Chuno',
      'upgrade': 'Plan Upgrade Karo',
      'no_subscription': 'Koi Active Plan Nahi Hai',
      'manage_subscription': 'Pass Manage Karo',
      'greeting': 'Apne aas-paas ghar jaisa khana dhoondo',
      'preferences_activity': 'Settings & Activity',
      'support_policies': 'Help & Policies',
      'notifications': 'Notifications',
      'saved_addresses': 'Saved Addresses',
      'meal_history': 'Meal Check-in History',
      'delivery_locality': 'Delivery Area & Pin',
    },
  };

  static String get(String key, String locale) {
    return _strings[locale]?[key] ?? _strings['en']?[key] ?? key;
  }
}
