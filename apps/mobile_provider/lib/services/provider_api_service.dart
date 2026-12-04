import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../models/models.dart';

class ProviderApiService {
  static const String baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://www.thali.store',
  );

  static String friendlyError(
    Object error, {
    int? statusCode,
    String? body,
    String action = 'complete request',
  }) {
    final raw = error.toString();
    final cleaned = raw.replaceFirst('Exception: ', '').trim();
    final lower = cleaned.toLowerCase();

    if (lower.contains('socketexception') ||
        lower.contains('failed host lookup') ||
        lower.contains('network is unreachable') ||
        lower.contains('connection refused') ||
        lower.contains('connection reset') ||
        lower.contains('clientexception')) {
      return 'No internet connection. Check your network and try again.';
    }
    if (lower.contains('timeoutexception') || lower.contains('timed out')) {
      return 'Request took too long. Please try again.';
    }

    final bodyTrim = (body ?? '').trimLeft().toLowerCase();
    final looksTechnical = statusCode == 404 ||
        lower.contains('formatexception') ||
        bodyTrim.startsWith('<!doctype') ||
        bodyTrim.startsWith('<html') ||
        lower.contains('permission denied') ||
        lower.contains('postgres') ||
        lower.contains('42501') ||
        lower.contains('42p01') ||
        lower.contains('pgrst') ||
        lower.contains('violates') ||
        lower.contains('relation ') ||
        lower.contains('column ') ||
        lower.contains('supabase') ||
        lower.contains('sql') ||
        lower.contains("type '") ||
        lower.contains('rangeerror') ||
        lower.contains('nosuchmethod') ||
        lower.contains('null check') ||
        lower.contains('http ');

    if (looksTechnical) {
      return 'Something went wrong while trying to $action. Please try again.';
    }
    if (statusCode == 401) {
      return 'Session expired. Please sign in again.';
    }
    if (statusCode == 403) {
      return 'You do not have permission for this kitchen action.';
    }
    if (statusCode == 503 || (statusCode != null && statusCode >= 500)) {
      return 'Service is temporarily busy. Please try again.';
    }
    if (raw.startsWith('Exception: ') && cleaned.isNotEmpty) {
      return cleaned;
    }
    return 'Something went wrong. Please try again.';
  }

  static Map<String, dynamic> _decodeResponse(http.Response response, {String action = 'load data'}) {
    if (response.statusCode >= 300 && response.statusCode < 400) {
      throw Exception('The server redirected the request while trying to $action. Please update the app.');
    }
    final trimmed = response.body.trimLeft().toLowerCase();
    if (response.statusCode == 404 || trimmed.startsWith('<!doctype') || trimmed.startsWith('<html')) {
      throw Exception(friendlyError('HTML/404', statusCode: response.statusCode, body: response.body, action: action));
    }
    try {
      final decoded = jsonDecode(response.body);
      if (decoded is Map<String, dynamic>) return decoded;
    } on FormatException catch (e) {
      throw Exception(friendlyError(e, statusCode: response.statusCode, body: response.body, action: action));
    }
    throw Exception('Server could not process $action (HTTP ${response.statusCode}). Please try again.');
  }

  static ProviderSession? currentSession;
  static const String _sessionKey = 'mess_provider_saved_session';

  static Map<String, String> _authHeaders({bool json = false}) => {
    if (json) 'Content-Type': 'application/json',
    if (currentSession?.token.isNotEmpty == true) 'Authorization': 'Bearer ${currentSession!.token}',
  };

  static Future<void> saveSession(ProviderSession session) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_sessionKey, jsonEncode(session.toJson()));
      currentSession = session;
    } catch (_) {}
  }

  static Future<ProviderSession?> loadSavedSession() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final str = prefs.getString(_sessionKey);
      if (str != null && str.isNotEmpty) {
        final json = jsonDecode(str) as Map<String, dynamic>;
        final session = ProviderSession.fromJson(json);
        currentSession = session;
        if (session.refreshToken.isNotEmpty) {
          try {
            final refreshed = await refreshSession(session.refreshToken);
            await saveSession(refreshed);
            return refreshed;
          } catch (_) {
            if (session.token.isEmpty) return null;
          }
        }
        return session.token.isEmpty ? null : session;
      }
    } catch (_) {}
    return null;
  }

  static Future<ProviderSession> refreshSession(String refreshToken) async {
    final response = await http.post(
      Uri.parse('$baseUrl/api/auth/refresh'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'refresh_token': refreshToken}),
    ).timeout(const Duration(seconds: 12));
    final data = _decodeResponse(response);
    if (response.statusCode < 200 || response.statusCode >= 300 || data['success'] != true) {
      throw Exception(data['error'] ?? 'Session refresh failed.');
    }
    final previous = currentSession;
    final user = data['user'] as Map<String, dynamic>? ?? {};
    final refreshedSession = ProviderSession(
      token: data['token']?.toString() ?? '',
      refreshToken: data['refresh_token']?.toString() ?? refreshToken,
      userId: user['id']?.toString() ?? previous?.userId ?? '',
      email: user['email']?.toString() ?? previous?.email ?? '',
      providerId: previous?.providerId ?? '',
      businessName: previous?.businessName ?? 'My Mess',
    );
    await saveSession(refreshedSession);
    return refreshedSession;
  }

  static Future<void> clearSession() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_sessionKey);
      currentSession = null;
    } catch (_) {}
  }

  static Future<ProviderSession> login({
    required String email,
    required String password,
  }) async {
    final uri = Uri.parse('$baseUrl/api/auth/login');
    final response = await http
        .post(
          uri,
          headers: _authHeaders(json: true),
          body: jsonEncode({
            'email': email.trim(),
            'password': password,
            'role': 'provider',
          }),
        )
        .timeout(const Duration(seconds: 12));

    final data = _decodeResponse(response);
    if (response.statusCode >= 200 && response.statusCode < 300 && data['success'] == true) {
      final user = data['user'] as Map<String, dynamic>? ?? {};
      final provider = data['provider'] as Map<String, dynamic>?;
      final providerId = user['provider_id'] ?? provider?['id'];
      final businessName = user['provider_name'] ?? provider?['display_name'] ?? 'My Mess';

      if (providerId == null || providerId.toString().isEmpty) {
        throw Exception('No approved mess found for this login. Please register your mess and await admin approval.');
      }

      final session = ProviderSession(
        token: data['token'] as String? ?? '',
        refreshToken: data['refresh_token'] as String? ?? '',
        userId: user['id'] as String? ?? 'usr-provider',
        email: email.trim(),
        providerId: providerId.toString(),
        businessName: businessName.toString(),
      );
      await saveSession(session);
      return session;
    } else {
      throw Exception(data['error'] ?? data['message'] ?? 'Login failed. Please verify credentials.');
    }
  }

  static Future<List<Map<String, dynamic>>> fetchApprovedProviders() async {
    try {
      final uri = Uri.parse('$baseUrl/api/providers');
      final response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 10));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final list = (data is Map && data['providers'] is List)
            ? (data['providers'] as List)
            : (data is List ? data : []);
        return list.map((item) => item as Map<String, dynamic>).toList();
      }
    } catch (_) {}
    return [];
  }

  static Future<ProviderSession> register({
    required String businessName,
    required String ownerName,
    required String phone,
    required String email,
    required String password,
    required String address,
    required String city,
    String state = 'India',
    String pincode = '',
    String locality = '',
    double? latitude,
    double? longitude,
    bool supportsDelivery = false,
    bool supportsPickup = true,
  }) async {
    if (!email.trim().contains('@') || password.trim().length < 8) {
      throw Exception('Valid partner email and password (min 8 characters) are required.');
    }
    final uri = Uri.parse('$baseUrl/api/provider/register');
    http.Response response;
    try {
      response = await http
          .post(
            uri,
            headers: _authHeaders(json: true),
            body: jsonEncode({
              'email': email.trim(),
              'password': password,
              'business_name': businessName.trim(),
              'name': ownerName.trim(),
              'phone': phone.trim(),
              'address': address.trim(),
              if (locality.trim().isNotEmpty) 'locality': locality.trim(),
              'city': city.trim(),
              'state': state.trim().isNotEmpty ? state.trim() : 'India',
              if (pincode.trim().isNotEmpty) 'pincode': pincode.trim(),
              if (latitude != null) 'latitude': latitude,
              if (longitude != null) 'longitude': longitude,
              'supports_delivery': supportsDelivery,
              'supports_pickup': supportsPickup,
            }),
          )
          .timeout(const Duration(seconds: 15));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'register your kitchen'));
    }

    final data = _decodeResponse(response, action: 'register your kitchen');
    if (response.statusCode >= 200 && response.statusCode < 300 && data['success'] == true) {
      final user = data['user'] as Map<String, dynamic>? ?? {};
      final provider = data['provider'] as Map<String, dynamic>?;
      final providerId = user['provider_id'] ?? provider?['id'] ?? 'prov-new';
      final name = user['provider_name'] ?? provider?['display_name'] ?? businessName;

      final session = ProviderSession(
        token: data['token'] as String? ?? '',
        userId: user['id'] as String? ?? 'usr-provider',
        email: email.trim(),
        providerId: providerId.toString(),
        businessName: name.toString(),
      );
      await saveSession(session);
      return session;
    } else {
      throw Exception(data['error'] ?? data['message'] ?? 'Registration failed. Please check inputs.');
    }
  }

  static Future<DashboardMetrics> fetchDashboard(String providerId) async {
    final uri = Uri.parse('$baseUrl/api/provider/dashboard?provider_id=$providerId');
    final response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 12));
    if (response.statusCode == 200) {
      final data = jsonDecode(response.body) as Map<String, dynamic>;
      final metrics = data['metrics'] as Map<String, dynamic>? ?? {};
      final redemptions = (data['today_redemptions'] as List<dynamic>? ?? [])
          .map((item) => item as Map<String, dynamic>)
          .toList();

      final int activePlansCount = (metrics['active_plans_count'] as num?)?.toInt() ?? 0;

      final providerObj = data['provider'] as Map<String, dynamic>? ?? {};
      final rawAvg = metrics['average_rating'];
      return DashboardMetrics(
        todayScans: (metrics['today_scans_count'] as num?)?.toInt() ?? 0,
        totalScans: (metrics['total_scans'] as num?)?.toInt() ?? 0,
        unbilledScans: (metrics['unbilled_scans'] as num?)?.toInt() ?? 0,
        activeSubscribers: (metrics['active_subscribers'] as num?)?.toInt() ?? 0,
        activePlans: activePlansCount,
        currentSlot: (data['current_slot'] as String?) ?? 'LUNCH',
        todayDate: (data['today_date'] as String?) ?? '',
        recentRedemptions: redemptions,
        pendingCashCount: (metrics['pending_cash_count'] as num?)?.toInt() ?? 0,
        pendingCashInr: (metrics['pending_cash_inr'] as num?)?.toInt() ?? 0,
        onlineSettledInr: (metrics['online_settled_inr'] as num?)?.toInt() ?? 0,
        averageRating: rawAvg != null ? (rawAvg as num).toDouble() : null,
        reviewsCount: (metrics['reviews_count'] as num?)?.toInt() ?? 0,
        locality: providerObj['locality']?.toString() ?? '',
        city: providerObj['city']?.toString() ?? '',
        coverPath: providerObj['cover_path']?.toString() ?? '',
      );
    }
    final data = _decodeResponse(response);
    throw Exception(data['error'] ?? 'Failed to load dashboard metrics (HTTP ${response.statusCode}).');
  }

  static Future<Map<String, String>> fetchDailyQrDetails(String providerId, {String? slot, String? token}) async {
    final now = DateTime.now();
    final todayStr = '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    final slotVal = (slot != null && slot.isNotEmpty)
        ? slot.toUpperCase()
        : (now.hour < 11 ? 'BREAKFAST' : (now.hour < 16 ? 'LUNCH' : 'DINNER'));

    try {
      final slotQuery = '&slot=$slotVal';
      final uri = Uri.parse('$baseUrl/api/provider/qr/generate?provider_id=$providerId$slotQuery');
      String? authToken = (token != null && token.isNotEmpty) ? token : currentSession?.token;

      final response = await http.get(uri, headers: {
        'Content-Type': 'application/json',
        if (authToken != null && authToken.isNotEmpty) 'Authorization': 'Bearer $authToken',
      }).timeout(const Duration(seconds: 8));

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        final tok = (data['token'] as String?) ?? '';
        final shortCode = (data['short_code'] as String?) ?? '';
        if (tok.isNotEmpty) {
          try {
            final prefs = await SharedPreferences.getInstance();
            await prefs.setString('daily_qr_token_$providerId', tok);
            await prefs.setString('daily_qr_code_${providerId}_$slotVal', shortCode);
            await prefs.setString('daily_qr_date_$providerId', todayStr);
          } catch (_) {}
          return {'token': tok, 'short_code': shortCode};
        }
      }
    } catch (_) {}

    try {
      final prefs = await SharedPreferences.getInstance();
      final savedDate = prefs.getString('daily_qr_date_$providerId');
      if (savedDate == todayStr) {
        final cached = prefs.getString('daily_qr_token_$providerId') ?? '';
        final cachedCode = prefs.getString('daily_qr_code_${providerId}_$slotVal') ?? '';
        if (cached.isNotEmpty) return {'token': cached, 'short_code': cachedCode};
      }
    } catch (_) {}

    return const {'token': '', 'short_code': ''};
  }

  static Future<String> fetchDailyQrToken(String providerId, {String? slot, String? token}) async {
    final details = await fetchDailyQrDetails(providerId, slot: slot, token: token);
    final tok = details['token'] ?? '';
    if (tok.isNotEmpty) return tok;
    throw Exception('Counter QR could not be fetched. Check internet connection and retry.');
  }

  static Future<List<Map<String, dynamic>>> fetchPendingSubscriptions(String providerId) async {
    final uri = Uri.parse('$baseUrl/api/provider/subscriptions/pending?provider_id=$providerId');
    http.Response response;
    try {
      response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 12));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'load counter cash approvals'));
    }
    final data = _decodeResponse(response, action: 'load counter cash approvals');
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Could not load pending approvals.');
    }
    return (data['pending'] as List<dynamic>? ?? [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
  }

  static Future<void> approveSubscription({
    required String providerId,
    required String subscriptionId,
  }) async {
    final uri = Uri.parse('$baseUrl/api/provider/subscriptions/approve');
    final response = await http.post(
      uri,
      headers: _authHeaders(json: true),
      body: jsonEncode({
        'provider_id': providerId,
        'subscription_id': subscriptionId,
      }),
    ).timeout(const Duration(seconds: 12));

    final data = _decodeResponse(response);
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to approve subscription');
    }
  }

  static Future<void> rejectSubscription({
    required String providerId,
    required String subscriptionId,
    String? reason,
  }) async {
    final uri = Uri.parse('$baseUrl/api/provider/subscriptions/reject');
    final response = await http.post(
      uri,
      headers: _authHeaders(json: true),
      body: jsonEncode({
        'provider_id': providerId,
        'subscription_id': subscriptionId,
        if (reason != null && reason.isNotEmpty) 'reason': reason,
      }),
    ).timeout(const Duration(seconds: 12));

    final data = _decodeResponse(response);
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to reject subscription');
    }
  }

  static Future<Map<String, dynamic>> fetchPaymentSettings(String providerId) async {
    Map<String, dynamic> localCached = {};
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString('thali_provider_payment_settings_$providerId');
      if (raw != null && raw.isNotEmpty) {
        localCached = jsonDecode(raw) as Map<String, dynamic>;
      }
    } catch (_) {}

    try {
      final uri = Uri.parse('$baseUrl/api/provider/payment-settings?provider_id=$providerId');
      final response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 10));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        final serverSettings = data['settings'] as Map<String, dynamic>? ?? {};
        if (serverSettings['upi_id'] != null && serverSettings['upi_id'].toString().isNotEmpty) {
          final merged = {...localCached, ...serverSettings};
          try {
            final prefs = await SharedPreferences.getInstance();
            await prefs.setString('thali_provider_payment_settings_$providerId', jsonEncode(merged));
          } catch (_) {}
          return merged;
        }
      }
    } catch (_) {}

    if (localCached.isNotEmpty) return localCached;
    return {'upi_id': '', 'upi_name': '', 'upi_qr_url': ''};
  }

  static Future<void> savePaymentSettings({
    required String providerId,
    required String upiId,
    required String upiName,
    String? upiQrUrl,
    String? accountNumber,
    String? ifscCode,
    String? bankName,
    String? branchName,
    String? accountHolderName,
  }) async {
    final settingsMap = {
      'upi_id': upiId,
      'upi_name': upiName,
      'upi_qr_url': upiQrUrl ?? '',
      'account_number': accountNumber ?? '',
      'ifsc_code': ifscCode ?? '',
      'bank_name': bankName ?? '',
      'branch_name': branchName ?? '',
      'account_holder_name': accountHolderName ?? '',
    };

    // 1. Immediately persist locally in SharedPreferences so settings never reset
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('thali_provider_payment_settings_$providerId', jsonEncode(settingsMap));
    } catch (_) {}

    // 2. Synchronize to server API
    try {
      final uri = Uri.parse('$baseUrl/api/provider/payment-settings');
      await http.post(
        uri,
        headers: _authHeaders(json: true),
        body: jsonEncode({
          'provider_id': providerId,
          ...settingsMap,
        }),
      ).timeout(const Duration(seconds: 12));
    } catch (_) {}
  }

  static Future<Map<String, dynamic>> lookupUpi(String upiId) async {
    try {
      final uri = Uri.parse('$baseUrl/api/upi/lookup?upi_id=${Uri.encodeComponent(upiId.trim())}');
      final response = await http.get(uri).timeout(const Duration(seconds: 6));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        if (data['success'] == true) return data;
      }
    } catch (_) {}
    return {};
  }

  static Future<Map<String, dynamic>> lookupIfsc(String ifsc) async {
    try {
      final uri = Uri.parse('$baseUrl/api/bank/ifsc?code=${Uri.encodeComponent(ifsc.trim().toUpperCase())}');
      final response = await http.get(uri).timeout(const Duration(seconds: 6));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        if (data['success'] == true) return data;
      }
    } catch (_) {}
    return {};
  }

  static Future<List<Map<String, dynamic>>> fetchChatMessages({
    required String providerId,
    required String customerId,
  }) async {
    try {
      final uri = Uri.parse('$baseUrl/api/chat/messages?provider_id=$providerId&customer_id=$customerId');
      final response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 10));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        return (data['messages'] as List<dynamic>? ?? []).map((e) => e as Map<String, dynamic>).toList();
      }
    } catch (_) {}
    return [];
  }

  static Future<String> uploadChatImage({
    required String providerId,
    required String customerId,
    required List<int> bytes,
    String fileName = 'photo.jpg',
    String contentType = 'image/jpeg',
  }) async {
    final uri = Uri.parse('$baseUrl/api/chat/upload');
    final request = http.MultipartRequest('POST', uri);
    request.headers.addAll(_authHeaders());
    request.fields['provider_id'] = providerId;
    request.fields['customer_id'] = customerId;
    request.files.add(http.MultipartFile.fromBytes('file', bytes, filename: fileName));
    final streamed = await request.send().timeout(const Duration(seconds: 20));
    final response = await http.Response.fromStream(streamed);
    final data = _decodeResponse(response);
    if (response.statusCode >= 400 || data['success'] == false || (data['url']?.toString() ?? '').isEmpty) {
      throw Exception(data['error'] ?? 'Failed to upload image');
    }
    return data['url'].toString();
  }

  static Future<Map<String, dynamic>> sendChatMessage({
    required String providerId,
    required String customerId,
    required String message,
    required String senderRole,
    required String senderName,
    required String senderId,
    String? attachmentUrl,
  }) async {
    final uri = Uri.parse('$baseUrl/api/chat/messages');
    final response = await http.post(
      uri,
      headers: _authHeaders(json: true),
      body: jsonEncode({
        'provider_id': providerId,
        'customer_id': customerId,
        'message': message,
        'sender_role': senderRole,
        'sender_name': senderName,
        'sender_id': senderId,
        'attachment_url': attachmentUrl,
      }),
    ).timeout(const Duration(seconds: 10));
    final data = _decodeResponse(response);
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to send message');
    }
    return data['message'] as Map<String, dynamic>? ?? {};
  }

  static Future<List<Map<String, dynamic>>> fetchChatConversations(String providerId) async {
    try {
      final uri = Uri.parse('$baseUrl/api/chat/conversations?provider_id=$providerId');
      final response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 10));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        return (data['conversations'] as List<dynamic>? ?? []).map((e) => e as Map<String, dynamic>).toList();
      }
    } catch (_) {}
    return [];
  }

  static Future<Map<String, dynamic>> fetchNotifications(String providerId) async {
    try {
      final uri = Uri.parse('$baseUrl/api/provider/notifications?provider_id=$providerId');
      final response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 10));
      if (response.statusCode == 200) {
        return jsonDecode(response.body) as Map<String, dynamic>;
      }
    } catch (_) {}
    return {'notifications': [], 'unread_count': 0};
  }

  static Future<void> markNotificationsRead(String providerId, {String? notificationId}) async {
    try {
      final uri = Uri.parse('$baseUrl/api/provider/notifications');
      await http.post(
        uri,
        headers: _authHeaders(json: true),
        body: jsonEncode({
          'provider_id': providerId,
          if (notificationId != null) 'notification_id': notificationId,
        }),
      ).timeout(const Duration(seconds: 8));
    } catch (_) {}
  }

  static Future<Map<String, dynamic>> fetchAppConfig() async {
    try {
      final uri = Uri.parse('$baseUrl/api/app-config');
      final response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 8));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        if (data is Map && data['config'] is Map) {
          return Map<String, dynamic>.from(data['config'] as Map);
        }
      }
    } catch (_) {}
    return {};
  }

  static Uri? buildWhatsAppUri(String? rawPhone, {String message = ''}) {
    final digits = (rawPhone ?? '').replaceAll(RegExp(r'[^0-9]'), '');
    if (digits.isEmpty) return null;
    final String normalized;
    if (digits.length == 10) {
      normalized = '91$digits';
    } else if (digits.length == 11 && digits.startsWith('0')) {
      normalized = '91${digits.substring(1)}';
    } else if (digits.length >= 11 && digits.length <= 15) {
      normalized = digits;
    } else {
      return null;
    }
    final cleanMsg = message.trim();
    return Uri.https(
      'wa.me',
      '/$normalized',
      cleanMsg.isEmpty ? null : <String, String>{'text': cleanMsg},
    );
  }

  static Future<List<Map<String, dynamic>>> fetchSubscribers(String providerId) async {
    final uri = Uri.parse('$baseUrl/api/provider/subscriptions?provider_id=$providerId');
    final response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 12));
    if (response.statusCode == 200) {
      final data = jsonDecode(response.body) as Map<String, dynamic>;
      final list = (data['subscriptions'] as List<dynamic>? ?? [])
          .map((e) => e as Map<String, dynamic>)
          .toList();
      return list;
    }
    return [];
  }

  static Future<List<Map<String, dynamic>>> fetchAttendance(String providerId, {String? date}) async {
    final dateQuery = date != null ? '&date=$date' : '';
    final uri = Uri.parse('$baseUrl/api/provider/redemptions?provider_id=$providerId$dateQuery');
    final response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 12));
    if (response.statusCode == 200) {
      final data = jsonDecode(response.body) as Map<String, dynamic>;
      final list = (data['redemptions'] as List<dynamic>? ?? [])
          .map((e) => e as Map<String, dynamic>)
          .toList();
      return list;
    }
    return [];
  }

  static Future<List<Map<String, dynamic>>> fetchProviderPlans(String providerId) async {
    try {
      final uri = Uri.parse('$baseUrl/api/provider/plans?provider_id=$providerId');
      final response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 10));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final list = (data is Map && data['plans'] is List)
            ? (data['plans'] as List)
            : [];
        return list.map((item) => item as Map<String, dynamic>).toList();
      }
    } catch (_) {}
    return [];
  }

  static Future<Map<String, dynamic>> createManualSubscriber({
    required String providerId,
    required String customerName,
    required String customerPhone,
    String? customerEmail,
    String? planId,
    String paymentMode = 'cash',
    double? amountPaid,
    int? customDays,
    int? customCredits,
    String? notes,
  }) async {
    final uri = Uri.parse('$baseUrl/api/provider/subscribers/manual');
    final response = await http
        .post(
          uri,
          headers: _authHeaders(json: true),
          body: jsonEncode({
            'provider_id': providerId,
            'customer_name': customerName.trim(),
            'customer_phone': customerPhone.trim(),
            if (customerEmail != null && customerEmail.isNotEmpty) 'customer_email': customerEmail.trim(),
            if (planId != null && planId.isNotEmpty) 'plan_id': planId,
            'payment_mode': paymentMode,
            if (amountPaid != null) 'amount_paid_inr': amountPaid,
            if (customDays != null) 'custom_days': customDays,
            if (customCredits != null) 'custom_credits': customCredits,
            if (notes != null && notes.isNotEmpty) 'notes': notes,
          }),
        )
        .timeout(const Duration(seconds: 12));

    final data = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode >= 200 && response.statusCode < 300 && data['success'] == true) {
      return data;
    }
    throw Exception(data['error'] ?? 'Failed to add manual member.');
  }

  static Future<Map<String, dynamic>> reactivateSubscription({
    required String providerId,
    required String subscriptionId,
    String action = 'renew',
    int days = 30,
    int credits = 30,
    String paymentMode = 'cash',
  }) async {
    final uri = Uri.parse('$baseUrl/api/provider/subscribers/reactivate');
    final response = await http
        .post(
          uri,
          headers: _authHeaders(json: true),
          body: jsonEncode({
            'provider_id': providerId,
            'subscription_id': subscriptionId,
            'action': action,
            'days': days,
            'credits': credits,
            'payment_mode': paymentMode,
          }),
        )
        .timeout(const Duration(seconds: 12));

    final data = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode >= 200 && response.statusCode < 300 && data['success'] == true) {
      return data;
    }
    throw Exception(data['error'] ?? 'Failed to renew subscription.');
  }

  static Future<List<Map<String, dynamic>>> fetchSubscriberHistory(String providerId, String subscriberId) async {
    try {
      final uri = Uri.parse('$baseUrl/api/provider/subscribers/$subscriberId/history?provider_id=$providerId');
      final response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 10));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        final list = (data['history'] as List<dynamic>? ?? [])
            .map((e) => e as Map<String, dynamic>)
            .toList();
        return list;
      }
    } catch (_) {}
    return [];
  }

  static Future<Map<String, dynamic>> fetchMenu(String providerId) async {
    try {
      final uri = Uri.parse('$baseUrl/api/provider/menu?provider_id=$providerId');
      final response = await http
          .get(uri, headers: {..._authHeaders(), 'Cache-Control': 'no-cache, no-store'})
          .timeout(const Duration(seconds: 10));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        final menuList = (data['menus'] as List<dynamic>? ?? data['menu'] as List<dynamic>? ?? []);
        return {'menus': menuList, 'menu': menuList};
      }
    } catch (_) {}
    return {'menus': [], 'menu': []};
  }

  static Future<void> setSlotPrice({
    required String providerId,
    required String slot,
    required int? priceInr,
  }) async {
    final uri = Uri.parse('$baseUrl/api/provider/menu');
    http.Response response;
    try {
      response = await http
          .post(
            uri,
            headers: _authHeaders(json: true),
            body: jsonEncode({
              'provider_id': providerId,
              'action': 'set_slot_price',
              'slot': slot.toLowerCase(),
              'single_meal_price_inr': priceInr ?? 0,
            }),
          )
          .timeout(const Duration(seconds: 10));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'update meal rate'));
    }

    final data = _decodeResponse(response, action: 'update meal rate');
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? friendlyError('HTTP ${response.statusCode}', statusCode: response.statusCode, action: 'update meal rate'));
    }
  }

  static Future<void> updateMenuItem({
    required String providerId,
    String? itemId,
    required String name,
    required int price,
    String? itemKind,
  }) async {
    final uri = Uri.parse('$baseUrl/api/provider/menu');
    http.Response response;
    try {
      response = await http
          .post(
            uri,
            headers: _authHeaders(json: true),
            body: jsonEncode({
              'provider_id': providerId,
              'action': 'update_item',
              if (itemId != null && itemId.isNotEmpty) 'item_id': itemId,
              'name': name,
              'price': price,
              if (itemKind != null && itemKind.isNotEmpty) 'item_kind': itemKind,
            }),
          )
          .timeout(const Duration(seconds: 10));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'update dish price'));
    }

    final data = _decodeResponse(response, action: 'update dish price');
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? friendlyError('HTTP ${response.statusCode}', statusCode: response.statusCode, action: 'update dish price'));
    }
  }

  static Future<void> addMenuItem({
    required String providerId,
    required String name,
    required String slot,
    int price = 0,
    bool isExtra = false,
    String dayOfWeek = 'Daily',
    String itemKind = '',
  }) async {
    final uri = Uri.parse('$baseUrl/api/provider/menu');
    final resolvedKind = itemKind.isNotEmpty ? itemKind : (isExtra ? 'addon' : 'included');
    final headers = {
      'Content-Type': 'application/json',
      if (currentSession?.token.isNotEmpty == true) 'Authorization': 'Bearer ${currentSession!.token}',
    };
    var response = await http.post(
      uri,
      headers: headers,
      body: jsonEncode({
        'provider_id': providerId,
        'action': 'add_item',
        'name': name,
        'item_name': name,
        'slot': slot.toLowerCase(),
        'price': price,
        'is_extra': isExtra || resolvedKind == 'addon',
        'day_of_week': dayOfWeek,
        'item_kind': resolvedKind,
      }),
    ).timeout(const Duration(seconds: 10));

    if (response.statusCode == 401 && currentSession != null && currentSession!.refreshToken.isNotEmpty) {
      try {
        final refreshed = await refreshSession(currentSession!.refreshToken);
        headers['Authorization'] = 'Bearer ${refreshed.token}';
        response = await http.post(
          uri,
          headers: headers,
          body: jsonEncode({
            'provider_id': providerId,
            'action': 'add_item',
            'name': name,
            'item_name': name,
            'slot': slot.toLowerCase(),
            'price': price,
            'is_extra': isExtra || resolvedKind == 'addon',
            'day_of_week': dayOfWeek,
            'item_kind': resolvedKind,
          }),
        ).timeout(const Duration(seconds: 10));
      } catch (_) {}
    }

    final data = jsonDecode(response.body);
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to add menu item');
    }
  }

  static Future<void> removeMenuItem({
    required String providerId,
    required String name,
    required String slot,
  }) async {
    final uri = Uri.parse('$baseUrl/api/provider/menu');
    final response = await http.post(
      uri,
      headers: {
        'Content-Type': 'application/json',
        if (currentSession?.token.isNotEmpty == true) 'Authorization': 'Bearer ${currentSession!.token}',
      },
      body: jsonEncode({
        'provider_id': providerId,
        'action': 'remove_item',
        'name': name,
        'item_name': name,
        'slot': slot.toLowerCase(),
      }),
    ).timeout(const Duration(seconds: 10));
    final data = jsonDecode(response.body);
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to remove menu item');
    }
  }

  static Future<void> toggleMenuAvailability({
    required String providerId,
    required String name,
    required bool isAvailable,
  }) async {
    final uri = Uri.parse('$baseUrl/api/provider/menu');
    final response = await http.post(
      uri,
      headers: {
        'Content-Type': 'application/json',
        if (currentSession?.token.isNotEmpty == true) 'Authorization': 'Bearer ${currentSession!.token}',
      },
      body: jsonEncode({
        'provider_id': providerId,
        'action': 'toggle_availability',
        'name': name,
        'item_name': name,
        'is_available': isAvailable,
      }),
    ).timeout(const Duration(seconds: 10));
    final data = jsonDecode(response.body);
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to toggle availability');
    }
  }

  static Future<void> savePlan({
    required String providerId,
    String? planId,
    required String name,
    required String description,
    required String planType,
    required int durationDays,
    required int priceInr,
    int? mealCredits,
    int? discountPercent,
    bool published = true,
  }) async {
    final uri = Uri.parse('$baseUrl/api/provider/plans');
    final response = await http.post(
      uri,
      headers: {
        'Content-Type': 'application/json',
        if (currentSession?.token.isNotEmpty == true) 'Authorization': 'Bearer ${currentSession!.token}',
      },
      body: jsonEncode({
        'provider_id': providerId,
        if (planId != null) 'id': planId,
        'name': name,
        'description': description,
        'plan_type': planType,
        'duration_days': durationDays,
        'price_inr': priceInr,
        if (mealCredits != null) 'meal_credits': mealCredits,
        if (discountPercent != null) 'discount_percent': discountPercent,
        'published': published,
      }),
    ).timeout(const Duration(seconds: 10));

    final data = jsonDecode(response.body);
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to save plan');
    }
  }

  static Future<void> deletePlan({
    required String providerId,
    required String planId,
  }) async {
    final uri = Uri.parse('$baseUrl/api/provider/plan?provider_id=$providerId&plan_id=$planId');
    final response = await http.delete(
      uri,
      headers: {
        if (currentSession?.token.isNotEmpty == true) 'Authorization': 'Bearer ${currentSession!.token}',
      },
    ).timeout(const Duration(seconds: 10));
    final data = jsonDecode(response.body);
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to delete plan');
    }
  }

  static Future<List<Map<String, dynamic>>> fetchOrders(String providerId) async {
    try {
      final uri = Uri.parse('$baseUrl/api/provider/orders?provider_id=$providerId');
      final response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 10));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        final list = (data['orders'] as List<dynamic>? ?? [])
            .map((e) => e as Map<String, dynamic>)
            .toList();
        return list;
      }
    } catch (_) {}
    return [];
  }

  static Future<void> createOrder({
    required String providerId,
    required String customerName,
    String? customerPhone,
    required String itemsSummary,
    required double totalAmount,
    String paymentMode = 'cash',
  }) async {
    final uri = Uri.parse('$baseUrl/api/provider/orders');
    final response = await http.post(
      uri,
      headers: _authHeaders(json: true),
      body: jsonEncode({
        'provider_id': providerId,
        'customer_name': customerName,
        'customer_phone': customerPhone ?? '',
        'items_summary': itemsSummary,
        'total_amount_inr': totalAmount,
        'payment_mode': paymentMode,
      }),
    ).timeout(const Duration(seconds: 10));
    final data = jsonDecode(response.body);
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to record order');
    }
  }

  static Future<Map<String, dynamic>> fetchTimings(String providerId) async {
    try {
      final uri = Uri.parse('$baseUrl/api/provider/timings?provider_id=$providerId');
      final response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 10));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        return data['timings'] as Map<String, dynamic>? ?? {};
      }
    } catch (_) {}
    return {};
  }

  static Future<void> updateTimings({
    required String providerId,
    required Map<String, dynamic> timings,
    bool? supportsDelivery,
    bool? supportsPickup,
  }) async {
    final uri = Uri.parse('$baseUrl/api/provider/timings');
    http.Response response;
    try {
      response = await http
          .post(
            uri,
            headers: _authHeaders(json: true),
            body: jsonEncode({
              'provider_id': providerId,
              if (supportsDelivery != null) 'supports_delivery': supportsDelivery,
              if (supportsPickup != null) 'supports_pickup': supportsPickup,
              ...timings,
            }),
          )
          .timeout(const Duration(seconds: 12));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'save meal timings'));
    }

    final data = _decodeResponse(response, action: 'save meal timings');
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? friendlyError('HTTP ${response.statusCode}', statusCode: response.statusCode, action: 'save meal timings'));
    }
  }

  static Future<Map<String, dynamic>> submitSupportTicket({
    required String name,
    required String email,
    required String phone,
    required String role,
    required String subject,
    required String message,
    String category = 'general',
    String? providerId,
  }) async {
    final uri = Uri.parse('$baseUrl/api/support/ticket');
    final response = await http.post(
      uri,
      headers: _authHeaders(json: true),
      body: jsonEncode({
        'name': name,
        'email': email,
        'phone': phone,
        'role': role,
        if ((providerId ?? currentSession?.providerId ?? '').isNotEmpty)
          'provider_id': providerId ?? currentSession!.providerId,
        'subject': subject,
        'message': message,
        'category': category,
      }),
    ).timeout(const Duration(seconds: 12));
    final data = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to submit support ticket');
    }
    return data;
  }

  static Future<List<Map<String, dynamic>>> fetchSupportTickets({String? ticketCode}) async {
    try {
      final clean = (ticketCode ?? '').replaceAll(RegExp(r'\D'), '');
      final qp = clean.length == 6 ? '?ticket_code=$clean' : '';
      final uri = Uri.parse('$baseUrl/api/support/ticket$qp');
      final response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 12));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        return (data['tickets'] as List<dynamic>? ?? [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
      }
    } catch (_) {}
    return [];
  }

  static Future<void> replySupportTicket({required String ticketId, required String message}) async {
    final uri = Uri.parse('$baseUrl/api/support/ticket');
    final response = await http.patch(
      uri,
      headers: _authHeaders(json: true),
      body: jsonEncode({'ticket_id': ticketId, 'message': message.trim()}),
    ).timeout(const Duration(seconds: 10));
    final data = jsonDecode(response.body);
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to send reply');
    }
  }

  static Future<Map<String, dynamic>> askPartnerAiAssistant({
    required String message,
    List<Map<String, String>> history = const [],
    String? providerId,
  }) async {
    final uri = Uri.parse('$baseUrl/api/ai/support-chat');
    final response = await http
        .post(
          uri,
          headers: _authHeaders(json: true),
          body: jsonEncode({
            'message': message.trim(),
            'role': 'provider',
            if ((providerId ?? currentSession?.providerId ?? '').isNotEmpty)
              'provider_id': providerId ?? currentSession!.providerId,
            'history': history,
          }),
        )
        .timeout(const Duration(seconds: 12));
    final data = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Assistant is temporarily unavailable');
    }
    return data;
  }

  static Future<List<Map<String, dynamic>>> fetchPartnerAnnouncements() async {
    try {
      final uri = Uri.parse('$baseUrl/api/announcements?audience=provider');
      final response = await http
          .get(uri, headers: {'Cache-Control': 'no-cache, no-store'})
          .timeout(const Duration(seconds: 8));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        if (data is Map<String, dynamic> && data['announcements'] is List) {
          return (data['announcements'] as List)
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList();
        }
      }
    } catch (_) {}
    return [];
  }

  static bool? staticKitchenStatus;

  static Future<bool> fetchKitchenStatus(String providerId) async {
    // 1. Always query server first so status stays synced across DB and customer discovery
    try {
      final uri = Uri.parse('$baseUrl/api/provider/status?provider_id=${Uri.encodeComponent(providerId)}');
      final response = await http
          .get(uri, headers: {..._authHeaders(), 'Cache-Control': 'no-cache, no-store'})
          .timeout(const Duration(seconds: 8));
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        final isOpen = (data['is_open_today'] as bool?) ?? true;
        staticKitchenStatus = isOpen;
        try {
          final prefs = await SharedPreferences.getInstance();
          await prefs.setBool('thali_kitchen_manual_status_$providerId', isOpen);
          await prefs.setBool('thali_kitchen_open_$providerId', isOpen);
        } catch (_) {}
        return isOpen;
      }
    } catch (_) {}

    // 2. Fallback to session/local cache only if network/server unavailable
    if (staticKitchenStatus != null) return staticKitchenStatus!;
    try {
      final prefs = await SharedPreferences.getInstance();
      if (prefs.containsKey('thali_kitchen_manual_status_$providerId')) {
        final val = prefs.getBool('thali_kitchen_manual_status_$providerId')!;
        staticKitchenStatus = val;
        return val;
      }
      if (prefs.containsKey('thali_kitchen_open_$providerId')) {
        final val = prefs.getBool('thali_kitchen_open_$providerId')!;
        staticKitchenStatus = val;
        return val;
      }
    } catch (_) {}

    return true;
  }

  static Future<bool> toggleKitchenStatus({
    required String providerId,
    required bool isOpen,
  }) async {
    final uri = Uri.parse('$baseUrl/api/provider/status');
    final headers = _authHeaders(json: true);
    final response = await http
        .post(
          uri,
          headers: headers,
          body: jsonEncode({
            'provider_id': providerId,
            'is_open': isOpen,
          }),
        )
        .timeout(const Duration(seconds: 10));

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception(
        friendlyError(
          'status_failed',
          statusCode: response.statusCode,
          body: response.body,
          action: 'update kitchen status',
        ),
      );
    }

    final data = jsonDecode(response.body);
    if (data is Map && data['success'] == false) {
      throw Exception(friendlyError(data['error'] ?? 'Unable to update kitchen status.', action: 'update kitchen status'));
    }

    final confirmedOpen = (data is Map && data['is_open_today'] is bool) ? (data['is_open_today'] as bool) : isOpen;
    staticKitchenStatus = confirmedOpen;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool('thali_kitchen_manual_status_$providerId', confirmedOpen);
      await prefs.setBool('thali_kitchen_open_$providerId', confirmedOpen);
    } catch (_) {}

    return confirmedOpen;
  }

  static Future<Map<String, dynamic>> fetchSettlements(String providerId) async {
    Map<String, dynamic> localData = {};
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString('thali_settlements_$providerId');
      if (raw != null && raw.isNotEmpty) {
        localData = jsonDecode(raw) as Map<String, dynamic>;
      }
    } catch (_) {}

    try {
      final uri = Uri.parse('$baseUrl/api/provider/settlements?provider_id=$providerId');
      final response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 10));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        if (data['success'] == true) {
          try {
            final prefs = await SharedPreferences.getInstance();
            await prefs.setString('thali_settlements_$providerId', jsonEncode(data));
          } catch (_) {}
          return data;
        }
      }
    } catch (_) {}

    return localData.isNotEmpty ? localData : {
      'summary': {
        'total_collected_inr': 0,
        'upi_collected_inr': 0,
        'cash_collected_inr': 0,
        'active_subscribers': 0,
        'total_transactions': 0,
      },
      'paid': <Map<String, dynamic>>[],
      'history': <Map<String, dynamic>>[],
      'monthly_summary': <Map<String, dynamic>>[],
    };
  }

  static Future<Map<String, dynamic>> sendOtp({
    required String identifier,
    String purpose = 'signin',
  }) async {
    final uri = Uri.parse('$baseUrl/api/auth/otp/send');
    final response = await http.post(
      uri,
      headers: _authHeaders(json: true),
      body: jsonEncode({
        'identifier': identifier.trim(),
        'purpose': purpose,
      }),
    ).timeout(const Duration(seconds: 12));
    final data = _decodeResponse(response);
    if (response.statusCode >= 200 && response.statusCode < 300 && data['success'] == true) {
      return data;
    }
    throw Exception(data['error'] ?? 'Could not send OTP.');
  }

  static Future<ProviderSession> verifyOtpSignIn({
    required String identifier,
    required String otp,
  }) async {
    final uri = Uri.parse('$baseUrl/api/auth/otp/verify');
    final response = await http.post(
      uri,
      headers: _authHeaders(json: true),
      body: jsonEncode({
        'identifier': identifier.trim(),
        'otp': otp.trim(),
        'create_session': true,
        'role': 'provider',
      }),
    ).timeout(const Duration(seconds: 12));
    final data = _decodeResponse(response);
    if (response.statusCode < 200 || response.statusCode >= 300 || data['success'] != true) {
      throw Exception(data['error'] ?? 'Invalid or expired OTP.');
    }
    final user = data['user'] as Map<String, dynamic>? ?? {};
    final prov = data['provider'] as Map<String, dynamic>?;
    final providerId = (prov?['id'] ?? user['provider_id'] ?? '').toString().trim();
    if (providerId.isEmpty) {
      throw Exception('No registered kitchen is linked to this email or mobile. Please register your kitchen.');
    }
    final session = ProviderSession(
      token: data['token']?.toString() ?? '',
      userId: user['id']?.toString() ?? '',
      email: user['email']?.toString() ?? identifier.trim(),
      providerId: providerId,
      businessName: (prov?['display_name'] ?? user['provider_name'] ?? 'Kitchen Partner').toString(),
      locality: prov?['locality']?.toString() ?? '',
      city: prov?['city']?.toString() ?? '',
    );
    await saveSession(session);
    return session;
  }

  static Future<KitchenQueueResponse> fetchKitchenQueue({
    required String providerId,
    String? date,
    String slot = 'LUNCH',
  }) async {
    final dQuery = (date != null && date.isNotEmpty) ? '&date=$date' : '';
    final uri = Uri.parse('$baseUrl/api/provider/kitchen-queue?provider_id=$providerId&slot=${slot.toUpperCase()}$dQuery');
    http.Response response;
    try {
      response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 12));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'load live kitchen queue'));
    }
    final data = _decodeResponse(response, action: 'load live kitchen queue');
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? friendlyError('HTTP ${response.statusCode}', statusCode: response.statusCode, action: 'load live kitchen queue'));
    }
    return KitchenQueueResponse.fromJson(data);
  }

  static Future<void> updateKitchenQueueStatus({
    required String providerId,
    required String subscriptionId,
    required String customerId,
    required String serviceDate,
    required String slot,
    required String status,
    int? etaMinutes,
  }) async {
    final uri = Uri.parse('$baseUrl/api/provider/kitchen-queue');
    http.Response response;
    try {
      response = await http
          .post(
            uri,
            headers: _authHeaders(json: true),
            body: jsonEncode({
              'provider_id': providerId,
              'subscription_id': subscriptionId,
              'customer_id': customerId,
              'service_date': serviceDate,
              'slot': slot.toUpperCase(),
              'status': status,
              if (etaMinutes != null) 'eta_minutes': etaMinutes,
            }),
          )
          .timeout(const Duration(seconds: 12));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'update meal status'));
    }
    final data = _decodeResponse(response, action: 'update meal status');
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to update meal status.');
    }
  }

  static Future<Map<String, dynamic>> fetchReviews(String providerId) async {
    final uri = Uri.parse('$baseUrl/api/mess/reviews?provider_id=$providerId');
    http.Response response;
    try {
      response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 10));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'load customer reviews'));
    }
    final data = _decodeResponse(response, action: 'load customer reviews');
    if (response.statusCode >= 400 || data['success'] == false) {
      final rawErr = data['error']?.toString() ?? '';
      if (rawErr.toLowerCase().contains('persisted provider review table')) {
        throw Exception('Reviews database table is missing or backend update is not deployed yet.');
      }
      throw Exception(rawErr.isNotEmpty ? rawErr : 'Failed to load reviews.');
    }
    return data;
  }

  static Future<void> replyToReview({
    required String providerId,
    required String reviewId,
    required String reply,
  }) async {
    final uri = Uri.parse('$baseUrl/api/mess/reviews');
    http.Response response;
    try {
      response = await http
          .patch(
            uri,
            headers: _authHeaders(json: true),
            body: jsonEncode({
              'provider_id': providerId,
              'review_id': reviewId,
              'partner_reply': reply,
            }),
          )
          .timeout(const Duration(seconds: 12));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'post reply'));
    }
    final data = _decodeResponse(response, action: 'post reply');
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to post reply.');
    }
  }

  static Future<Map<String, dynamic>> fetchProviderProfile(String providerId) async {
    final uri = Uri.parse('$baseUrl/api/provider/profile?provider_id=$providerId');
    http.Response response;
    try {
      response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 10));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'load kitchen settings'));
    }
    final data = _decodeResponse(response, action: 'load kitchen settings');
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(
        friendlyError(
          data['error'] ?? 'HTTP ${response.statusCode}',
          statusCode: response.statusCode,
          body: response.body,
          action: 'load kitchen settings',
        ),
      );
    }
    return data['provider'] as Map<String, dynamic>? ?? {};
  }

  static Future<Map<String, dynamic>> updateProviderProfile({
    required String providerId,
    String? displayName,
    String? description,
    String? addressLine1,
    String? locality,
    String? city,
    bool? supportsDelivery,
    bool? supportsPickup,
    bool? allowsTakeaway,
    String? coverImageBase64,
    String? logoImageBase64,
    String? publicPhone,
    String? publicEmail,
    String? otpCode,
    String? verificationEmail,
  }) async {
    final uri = Uri.parse('$baseUrl/api/provider/profile');
    http.Response response;
    try {
      response = await http
          .post(
            uri,
            headers: _authHeaders(json: true),
            body: jsonEncode({
              'provider_id': providerId,
              if (displayName != null) 'display_name': displayName,
              if (description != null) 'description': description,
              if (addressLine1 != null) 'address_line1': addressLine1,
              if (locality != null) 'locality': locality,
              if (city != null) 'city': city,
              if (supportsDelivery != null) 'supports_delivery': supportsDelivery,
              if (supportsPickup != null) 'supports_pickup': supportsPickup,
              if (allowsTakeaway != null) 'allows_takeaway': allowsTakeaway,
              if (coverImageBase64 != null) 'cover_image_base64': coverImageBase64,
              if (logoImageBase64 != null) 'logo_image_base64': logoImageBase64,
              if (publicPhone != null) 'public_phone': publicPhone,
              if (publicEmail != null) 'public_email': publicEmail,
              if (otpCode != null && otpCode.isNotEmpty) 'otp_code': otpCode,
              if (verificationEmail != null && verificationEmail.isNotEmpty) 'verification_email': verificationEmail,
            }),
          )
          .timeout(const Duration(seconds: 25));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'update kitchen profile'));
    }
    final data = _decodeResponse(response, action: 'update kitchen profile');
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(
        friendlyError(
          data['error'] ?? 'HTTP ${response.statusCode}',
          statusCode: response.statusCode,
          body: response.body,
          action: 'update kitchen profile',
        ),
      );
    }
    return data;
  }

  static Future<Map<String, dynamic>> fetchKitchenForecast(String providerId, {String? date}) async {
    final qp = <String, String>{'provider_id': providerId};
    if (date != null && date.isNotEmpty) qp['date'] = date;
    final uri = Uri.parse('$baseUrl/api/ai/kitchen-forecast').replace(queryParameters: qp);
    http.Response response;
    try {
      response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 12));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'load kitchen forecast'));
    }
    final data = _decodeResponse(response, action: 'load kitchen forecast');
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to load kitchen forecast.');
    }
    return data;
  }

  static Future<Map<String, dynamic>> parseMenuAi({
    required String providerId,
    required String slot,
    String? textInput,
    String? imageBase64,
  }) async {
    final uri = Uri.parse('$baseUrl/api/ai/parse-menu');
    http.Response response;
    try {
      response = await http
          .post(
            uri,
            headers: _authHeaders(json: true),
            body: jsonEncode({
              'provider_id': providerId,
              'slot': slot.toUpperCase(),
              if (textInput != null && textInput.trim().isNotEmpty) 'text_input': textInput.trim(),
              if (imageBase64 != null && imageBase64.isNotEmpty) 'image_base64': imageBase64,
            }),
          )
          .timeout(const Duration(seconds: 25));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'parse menu'));
    }
    final data = _decodeResponse(response, action: 'parse menu');
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to parse menu.');
    }
    return data;
  }

  static Future<Map<String, dynamic>> fetchReviewInsights(String providerId) async {
    final uri = Uri.parse('$baseUrl/api/ai/review-insights');
    http.Response response;
    try {
      response = await http
          .post(
            uri,
            headers: _authHeaders(json: true),
            body: jsonEncode({'provider_id': providerId, 'mode': 'summary'}),
          )
          .timeout(const Duration(seconds: 15));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'load review insights'));
    }
    final data = _decodeResponse(response, action: 'load review insights');
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to load review insights.');
    }
    return data;
  }

  static Future<String> draftReviewReply({
    required String providerId,
    required String customerName,
    required int rating,
    required String reviewText,
  }) async {
    final uri = Uri.parse('$baseUrl/api/ai/review-insights');
    http.Response response;
    try {
      response = await http
          .post(
            uri,
            headers: _authHeaders(json: true),
            body: jsonEncode({
              'provider_id': providerId,
              'mode': 'draft_reply',
              'customer_name': customerName,
              'rating': rating,
              'review_text': reviewText,
            }),
          )
          .timeout(const Duration(seconds: 15));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'draft reply'));
    }
    final data = _decodeResponse(response, action: 'draft reply');
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to draft reply.');
    }
    return data['reply']?.toString() ?? '';
  }

  static Future<List<Map<String, dynamic>>> fetchRiders(String providerId) async {
    final uri = Uri.parse('$baseUrl/api/delivery/riders?provider_id=$providerId');
    http.Response response;
    try {
      response = await http.get(uri, headers: _authHeaders()).timeout(const Duration(seconds: 12));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'load delivery staff'));
    }
    final data = _decodeResponse(response, action: 'load delivery staff');
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to load delivery staff.');
    }
    return ((data['riders'] as List?) ?? const [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
  }

  static Future<Map<String, dynamic>> saveRider({
    required String providerId,
    required String name,
    required String phone,
    String? pinCode,
  }) async {
    final uri = Uri.parse('$baseUrl/api/delivery/riders');
    http.Response response;
    try {
      response = await http
          .post(
            uri,
            headers: _authHeaders(json: true),
            body: jsonEncode({
              'provider_id': providerId,
              'name': name,
              'phone': phone,
              if (pinCode != null && pinCode.trim().isNotEmpty) 'pin_code': pinCode.trim(),
            }),
          )
          .timeout(const Duration(seconds: 12));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'save delivery staff'));
    }
    final data = _decodeResponse(response, action: 'save delivery staff');
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to save delivery staff.');
    }
    return Map<String, dynamic>.from(data['rider'] as Map? ?? const {});
  }

  static Future<void> assignRider({
    required String providerId,
    required String riderId,
    required String subscriptionId,
    required String customerId,
    required String slot,
    required String serviceDate,
  }) async {
    final uri = Uri.parse('$baseUrl/api/delivery/riders');
    http.Response response;
    try {
      response = await http
          .patch(
            uri,
            headers: _authHeaders(json: true),
            body: jsonEncode({
              'provider_id': providerId,
              'rider_id': riderId,
              'subscription_id': subscriptionId,
              'customer_id': customerId,
              'slot': slot,
              'service_date': serviceDate,
            }),
          )
          .timeout(const Duration(seconds: 12));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'assign delivery rider'));
    }
    final data = _decodeResponse(response, action: 'assign delivery rider');
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to assign delivery rider.');
    }
  }

  static Future<List<Map<String, dynamic>>> searchLocations(String query) async {
    if (query.trim().length < 2) return [];
    try {
      final uri = Uri.parse('$baseUrl/api/location/autocomplete?input=${Uri.encodeComponent(query.trim())}');
      final response = await http.get(uri).timeout(const Duration(seconds: 8));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        return ((data['predictions'] as List?) ?? const [])
            .map((e) => Map<String, dynamic>.from(e as Map))
            .toList();
      }
    } catch (_) {}
    return [];
  }

  static Future<Map<String, dynamic>> fetchPlaceDetails(String placeId) async {
    if (placeId.trim().isEmpty) return {};
    try {
      final uri = Uri.parse('$baseUrl/api/location/autocomplete?place_id=${Uri.encodeComponent(placeId.trim())}');
      final response = await http.get(uri).timeout(const Duration(seconds: 8));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        return Map<String, dynamic>.from(data['address'] as Map? ?? const {});
      }
    } catch (_) {}
    return {};
  }

  static Future<Map<String, dynamic>> reverseGeocode(double lat, double lng) async {
    try {
      final uri = Uri.parse('$baseUrl/api/location/autocomplete?lat=$lat&lng=$lng');
      final response = await http.get(uri).timeout(const Duration(seconds: 8));
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        return Map<String, dynamic>.from(data['address'] as Map? ?? const {});
      }
    } catch (_) {}
    return {};
  }

  static Future<Map<String, dynamic>> submitCompliance({
    required String providerId,
    String? fssaiNumber,
    String? gstin,
    required List<Map<String, dynamic>> documents,
  }) async {
    final uri = Uri.parse('$baseUrl/api/provider/compliance');
    http.Response response;
    try {
      response = await http
          .post(
            uri,
            headers: _authHeaders(json: true),
            body: jsonEncode({
              'provider_id': providerId,
              if (fssaiNumber != null && fssaiNumber.trim().isNotEmpty) 'fssai_number': fssaiNumber.trim(),
              if (gstin != null && gstin.trim().isNotEmpty) 'gstin': gstin.trim(),
              'documents': documents,
            }),
          )
          .timeout(const Duration(seconds: 25));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'submit verification documents'));
    }
    final data = _decodeResponse(response, action: 'submit verification documents');
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Could not save verification documents. Check your inputs and retry.');
    }
    return data;
  }

  static Future<void> removeRider({
    required String providerId,
    required String riderId,
  }) async {
    final uri = Uri.parse('$baseUrl/api/delivery/riders?provider_id=$providerId&rider_id=$riderId');
    http.Response response;
    try {
      response = await http.delete(uri, headers: _authHeaders()).timeout(const Duration(seconds: 10));
    } catch (e) {
      throw Exception(friendlyError(e, action: 'remove delivery staff'));
    }
    final data = _decodeResponse(response, action: 'remove delivery staff');
    if (response.statusCode >= 400 || data['success'] == false) {
      throw Exception(data['error'] ?? 'Failed to remove delivery staff.');
    }
  }
}
