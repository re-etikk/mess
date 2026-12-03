import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

class PartnerPrefs extends ChangeNotifier {
  PartnerPrefs._();
  static final PartnerPrefs instance = PartnerPrefs._();

  static const String _themeKey = 'thali_partner_theme_mode';
  static const String _localeKey = 'thali_partner_locale';

  ThemeMode themeMode = ThemeMode.system;
  String localeCode = 'en';

  Future<void> load() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final savedTheme = prefs.getString(_themeKey);
      if (savedTheme == 'light') {
        themeMode = ThemeMode.light;
      } else if (savedTheme == 'dark') {
        themeMode = ThemeMode.dark;
      } else {
        themeMode = ThemeMode.system;
      }
      localeCode = prefs.getString(_localeKey) ?? 'en';
      notifyListeners();
    } catch (_) {}
  }

  Future<void> setThemeMode(ThemeMode mode) async {
    themeMode = mode;
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      final value = mode == ThemeMode.light
          ? 'light'
          : mode == ThemeMode.dark
              ? 'dark'
              : 'system';
      await prefs.setString(_themeKey, value);
    } catch (_) {}
  }

  Future<void> setLocale(String code) async {
    localeCode = code;
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_localeKey, code);
    } catch (_) {}
  }
}
