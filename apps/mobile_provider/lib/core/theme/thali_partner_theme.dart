import 'package:flutter/material.dart';

class ThaliColors {
  ThaliColors._();

  // Brand Primary Orange Scale (Behance Spec)
  static const Color primary = Color(0xFFE95F35);
  static const Color primaryDark = Color(0xFFCC4A22);
  static const Color primaryPressed = Color(0xFFA83B1C);
  static const Color primarySoft = Color(0xFFFFF3EE);
  static const Color heroSubtle = Color(0xFFFDF1ED);

  // Neutral Surfaces & Borders
  static const Color card = Color(0xFFFFFFFF);
  static const Color scaffold = Color(0xFFFAFAFA);
  static const Color subtle = Color(0xFFF4F4F5);
  static const Color stroke = Color(0xFFE4E4E7);
  static const Color border = Color(0xFFD4D4D8);

  // Ink Scale
  static const Color ink = Color(0xFF18181B);
  static const Color body = Color(0xFF52525C);
  static const Color muted = Color(0xFF71717B);
  static const Color hint = Color(0xFF9F9FA9);

  // Semantics & Meal Status Tokens
  static const Color green = Color(0xFF16A34A);
  static const Color greenDark = Color(0xFF15803D);
  static const Color greenSoft = Color(0xFFF0FDF4);
  static const Color greenBorder = Color(0xFF86EFAC);

  static const Color blue = Color(0xFF0284C7);
  static const Color blueSoft = Color(0xFFF0F9FF);
  static const Color blueBorder = Color(0xFF7DD3FC);

  static const Color amber = Color(0xFFD97706);
  static const Color amberDark = Color(0xFFB45309);
  static const Color amberSoft = Color(0xFFFFFBEB);
  static const Color amberBorder = Color(0xFFFCD34D);

  static const Color red = Color(0xFFDC2626);
  static const Color redSoft = Color(0xFFFEF2F2);
  static const Color redBorder = Color(0xFFFCA5A5);

  static const Color breakfastTile = Color(0xFFFFF5EB);
  static const Color lunchTile = Color(0xFFFEF9E7);
  static const Color snacksTile = Color(0xFFFFF1E6);
  static const Color dinnerTile = Color(0xFFEFF6FF);
}

class ThaliPartnerTheme {
  ThaliPartnerTheme._();

  static ThemeData get light => ThemeData(
        useMaterial3: true,
        fontFamily: 'Urbanist',
        scaffoldBackgroundColor: ThaliColors.scaffold,
        colorScheme: ColorScheme.fromSeed(
          seedColor: ThaliColors.primary,
          primary: ThaliColors.primary,
          onPrimary: Colors.white,
          surface: ThaliColors.card,
          onSurface: ThaliColors.ink,
          error: ThaliColors.red,
        ),
        appBarTheme: const AppBarTheme(
          backgroundColor: ThaliColors.card,
          foregroundColor: ThaliColors.ink,
          surfaceTintColor: Colors.transparent,
          elevation: 0,
          scrolledUnderElevation: 0,
          centerTitle: true,
          titleTextStyle: TextStyle(
            fontFamily: 'Urbanist',
            fontSize: 16,
            fontWeight: FontWeight.w700,
            color: ThaliColors.ink,
            letterSpacing: -0.2,
          ),
        ),
        textTheme: const TextTheme(
          displaySmall: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: ThaliColors.ink, letterSpacing: -0.5),
          headlineMedium: TextStyle(fontSize: 21, fontWeight: FontWeight.w800, color: ThaliColors.ink, letterSpacing: -0.4),
          headlineSmall: TextStyle(fontSize: 19, fontWeight: FontWeight.w700, color: ThaliColors.ink, letterSpacing: -0.3),
          titleLarge: TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: ThaliColors.ink),
          titleMedium: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: ThaliColors.ink),
          bodyLarge: TextStyle(fontSize: 14, fontWeight: FontWeight.w500, color: ThaliColors.body),
          bodyMedium: TextStyle(fontSize: 13, fontWeight: FontWeight.w500, color: ThaliColors.body),
          bodySmall: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w500, color: ThaliColors.muted),
          labelLarge: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: Colors.white),
        ),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: ThaliColors.card,
          hintStyle: const TextStyle(color: ThaliColors.hint, fontSize: 13.5, fontWeight: FontWeight.w500),
          contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: const BorderSide(color: ThaliColors.stroke),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: const BorderSide(color: ThaliColors.stroke),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: const BorderSide(color: ThaliColors.primary, width: 1.5),
          ),
        ),
        dividerTheme: const DividerThemeData(color: ThaliColors.stroke, thickness: 1, space: 1),
        cardTheme: CardThemeData(
          color: ThaliColors.card,
          surfaceTintColor: Colors.transparent,
          elevation: 0,
          margin: EdgeInsets.zero,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
            side: const BorderSide(color: ThaliColors.stroke),
          ),
        ),
        snackBarTheme: SnackBarThemeData(
          behavior: SnackBarBehavior.floating,
          backgroundColor: ThaliColors.ink,
          contentTextStyle: const TextStyle(fontFamily: 'Urbanist', color: Colors.white, fontSize: 13, fontWeight: FontWeight.w600),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        ),
      );

  static ThemeData get dark => ThemeData(
        useMaterial3: true,
        brightness: Brightness.dark,
        fontFamily: 'Urbanist',
        scaffoldBackgroundColor: const Color(0xFF0F1117),
        cardColor: const Color(0xFF1A1C24),
        dividerColor: const Color(0xFF2B2E3B),
        colorScheme: ColorScheme.fromSeed(
          seedColor: ThaliColors.primary,
          brightness: Brightness.dark,
          primary: ThaliColors.primary,
          onPrimary: Colors.white,
          secondary: ThaliColors.ink,
          surface: const Color(0xFF1A1C24),
          onSurface: const Color(0xFFF3F4F8),
          surfaceContainerHighest: const Color(0xFF232632),
          outline: const Color(0xFF2B2E3B),
          error: ThaliColors.red,
        ),
        appBarTheme: const AppBarTheme(
          backgroundColor: Color(0xFF15171F),
          foregroundColor: Color(0xFFF3F4F8),
          elevation: 0,
          scrolledUnderElevation: 0.4,
          centerTitle: false,
          iconTheme: IconThemeData(color: Color(0xFFF3F4F8)),
          titleTextStyle: TextStyle(
            fontFamily: 'Urbanist',
            fontSize: 18,
            fontWeight: FontWeight.w700,
            color: Color(0xFFF3F4F8),
            letterSpacing: -0.2,
          ),
        ),
        textTheme: const TextTheme(
          displaySmall: TextStyle(fontSize: 28, fontWeight: FontWeight.w800, color: Color(0xFFF3F4F8), letterSpacing: -0.6),
          headlineSmall: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: Color(0xFFF3F4F8), letterSpacing: -0.4),
          titleLarge: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: Color(0xFFF3F4F8), letterSpacing: -0.2),
          titleMedium: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: Color(0xFFF3F4F8)),
          bodyLarge: TextStyle(fontSize: 14, fontWeight: FontWeight.w500, color: Color(0xFFD0D4E0)),
          bodyMedium: TextStyle(fontSize: 13, fontWeight: FontWeight.w500, color: Color(0xFFC4C8D6)),
          bodySmall: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w500, color: Color(0xFF98A0B5)),
          labelLarge: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: Colors.white),
        ),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: const Color(0xFF1A1C24),
          hintStyle: const TextStyle(color: Color(0xFF838AA0), fontSize: 13.5, fontWeight: FontWeight.w500),
          contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: const BorderSide(color: Color(0xFF2B2E3B)),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: const BorderSide(color: Color(0xFF2B2E3B)),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: const BorderSide(color: ThaliColors.primary, width: 1.5),
          ),
        ),
        dividerTheme: const DividerThemeData(color: Color(0xFF2B2E3B), thickness: 1, space: 1),
        cardTheme: CardThemeData(
          color: const Color(0xFF1A1C24),
          surfaceTintColor: Colors.transparent,
          elevation: 0,
          margin: EdgeInsets.zero,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
            side: const BorderSide(color: Color(0xFF2B2E3B)),
          ),
        ),
        bottomSheetTheme: const BottomSheetThemeData(
          backgroundColor: Color(0xFF1A1C24),
          surfaceTintColor: Colors.transparent,
        ),
        snackBarTheme: SnackBarThemeData(
          behavior: SnackBarBehavior.floating,
          backgroundColor: const Color(0xFF232632),
          contentTextStyle: const TextStyle(fontFamily: 'Urbanist', color: Colors.white, fontSize: 13, fontWeight: FontWeight.w600),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        ),
        dialogTheme: const DialogThemeData(
          backgroundColor: Color(0xFF1A1C24),
          surfaceTintColor: Colors.transparent,
        ),
        popupMenuTheme: const PopupMenuThemeData(
          color: Color(0xFF1A1C24),
          surfaceTintColor: Colors.transparent,
        ),
      );
}

extension ThaliPartnerThemeContext on BuildContext {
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
