import 'package:flutter/material.dart';

import 'thali_theme.dart';

/// Adaptive semantic palette so customer screens maintain >= 4.5:1 contrast
/// across Light Mode, Dark Mode, and System Theme without hardcoded ink/card leaks.
extension ThaliThemeContext on BuildContext {
  bool get isDark => Theme.of(this).brightness == Brightness.dark;

  Color get ink => isDark ? const Color(0xFFF3F4F8) : ThaliColors.ink;
  Color get body => isDark ? const Color(0xFFD0D4E0) : ThaliColors.body;
  Color get muted => isDark ? const Color(0xFF9CA3B8) : ThaliColors.muted;
  Color get hint => isDark ? const Color(0xFF7D859B) : ThaliColors.hint;

  Color get card => isDark ? const Color(0xFF1A1C24) : ThaliColors.card;
  Color get scaffold => isDark ? const Color(0xFF0F1117) : ThaliColors.scaffold;
  Color get subtle => isDark ? const Color(0xFF232632) : ThaliColors.subtle;
  Color get stroke => isDark ? const Color(0xFF2E3242) : ThaliColors.stroke;
  Color get border => isDark ? const Color(0xFF3A3F52) : ThaliColors.border;

  Color get primarySoft => isDark ? const Color(0xFF331C16) : ThaliColors.primarySoft;
  Color get heroSubtle => isDark ? const Color(0xFF2A1814) : ThaliColors.heroSubtle;

  Color get greenSoft => isDark ? const Color(0xFF132D1E) : ThaliColors.greenSoft;
  Color get greenBorder => isDark ? const Color(0xFF1F5134) : ThaliColors.greenBorder;
  Color get greenInk => isDark ? const Color(0xFF6EE7B7) : ThaliColors.greenDark;

  Color get blueSoft => isDark ? const Color(0xFF13283B) : ThaliColors.blueSoft;
  Color get blueBorder => isDark ? const Color(0xFF1F4E73) : ThaliColors.blueBorder;
  Color get blueInk => isDark ? const Color(0xFF7DD3FC) : ThaliColors.blue;

  Color get amberSoft => isDark ? const Color(0xFF332610) : ThaliColors.amberSoft;
  Color get amberBorder => isDark ? const Color(0xFF664B1C) : ThaliColors.amberBorder;
  Color get amberInk => isDark ? const Color(0xFFFCD34D) : ThaliColors.amberDark;

  Color get redSoft => isDark ? const Color(0xFF361619) : ThaliColors.redSoft;
  Color get redBorder => isDark ? const Color(0xFF6E242B) : ThaliColors.redBorder;
  Color get redInk => isDark ? const Color(0xFFFCA5A5) : ThaliColors.red;

  Color get breakfastTile => isDark ? const Color(0xFF2B2016) : ThaliColors.breakfastTile;
  Color get lunchTile => isDark ? const Color(0xFF2A2414) : ThaliColors.lunchTile;
  Color get snacksTile => isDark ? const Color(0xFF2C1E17) : ThaliColors.snacksTile;
  Color get dinnerTile => isDark ? const Color(0xFF172233) : ThaliColors.dinnerTile;
}
