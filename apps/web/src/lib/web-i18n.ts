export type WebLang = 'en' | 'hi' | 'te' | 'kn' | 'ta' | 'mr' | 'bn';

export const WEB_LANG_META: { code: WebLang; label: string; native: string }[] = [
  { code: 'en', label: 'EN', native: 'English' },
  { code: 'hi', label: 'HI', native: 'हिन्दी (Hindi)' },
  { code: 'te', label: 'TE', native: 'తెలుగు (Telugu)' },
  { code: 'kn', label: 'KN', native: 'ಕನ್ನಡ (Kannada)' },
  { code: 'ta', label: 'TA', native: 'தமிழ் (Tamil)' },
  { code: 'mr', label: 'MR', native: 'मराठी (Marathi)' },
  { code: 'bn', label: 'BN', native: 'বাংলা (Bengali)' },
];

export interface WebDictionary {
  tagline: string;
  nav_home: string;
  nav_explore: string;
  nav_onboarding: string;
  nav_pricing: string;
  nav_faq: string;
  nav_contact: string;
  nav_login: string;
  nav_register: string;
  hero_badge: string;
  hero_title: string;
  hero_subtitle: string;
  hero_cta_explore: string;
  hero_cta_partner: string;
  card_title: string;
  card_subtitle: string;
  card_video: string;
  card_cta: string;
  card_register_btn: string;
  steps_heading: string;
  steps_sub: string;
  apps_heading: string;
  apps_sub: string;
  tools_heading: string;
  tools_sub: string;
  roles_heading: string;
  roles_sub: string;
  pricing_heading: string;
  pricing_sub: string;
  faq_heading: string;
  cta_heading: string;
  cta_sub: string;
  explore_title: string;
  explore_sub: string;
  explore_placeholder: string;
  filter_all: string;
  filter_veg: string;
  filter_jain: string;
  filter_non_veg: string;
  filter_delivery: string;
  footer_platform: string;
  footer_resources: string;
  footer_updates: string;
  workspace_diner: string;
  workspace_partner: string;
  workspace_help: string;
  workspace_signout: string;
}

const EN: WebDictionary = {
  tagline: 'Mess & Tiffin',
  nav_home: 'Home',
  nav_explore: 'Explore Messes',
  nav_onboarding: 'Onboarding',
  nav_pricing: 'Plans',
  nav_faq: 'FAQ',
  nav_contact: 'Contact',
  nav_login: 'Sign In',
  nav_register: 'Partner With Us',
  hero_badge: 'Thali Platform · Customers & Mess Partners',
  hero_title: 'Partner with Thali and grow your daily meal business',
  hero_subtitle:
    'Launch your mess online in minutes with 0% commission for the first month — or discover verified nearby messes with counter QR passes, transparent menus, and flexible delivery.',
  hero_cta_explore: 'Explore Nearby Messes',
  hero_cta_partner: 'Register Your Mess',
  card_title: '10-minute kitchen onboarding',
  card_subtitle: 'Keep these handy to go live fast:',
  card_video: 'Watch onboarding overview (2 min)',
  card_cta: 'Open Partner Portal',
  card_register_btn: 'Register Your Kitchen Free',
  steps_heading: 'How to go live with Thali',
  steps_sub: 'Everything your mess needs from daily menu scheduling to verified UPI settlements.',
  apps_heading: 'Dedicated Customer & Partner Portals',
  apps_sub: 'Smooth web & mobile experiences built specifically for diners and kitchen operators.',
  tools_heading: 'Powerful tools for your mess',
  tools_sub: 'Replace paper registers with real-time digital passes, heatmaps, and analytics.',
  roles_heading: 'Built for every daily meal routine',
  roles_sub: 'Designed around real Indian hostel, PG, office tiffin, and mess workflows.',
  pricing_heading: 'Clear plans & transparent partner terms',
  pricing_sub: 'Start free as a kitchen partner or pick a student-friendly meal pass anytime.',
  faq_heading: 'Frequently asked questions',
  cta_heading: 'Ready to upgrade your daily meals or mess operations?',
  cta_sub: 'Explore nearby verified kitchens or talk to our onboarding desk for quick setup help.',
  explore_title: 'Explore Verified Kitchen Partners',
  explore_sub: 'Search kitchens, localities, or Hinglish dishes across Thali’s live network.',
  explore_placeholder: 'Try "aalo paratha", "paneer lunch under 100 veg", or a locality…',
  filter_all: 'All Diets',
  filter_veg: 'Pure Veg',
  filter_jain: 'Jain',
  filter_non_veg: 'Non-Veg',
  filter_delivery: 'Self Delivery',
  footer_platform: 'Platform',
  footer_resources: 'Resources & Legal',
  footer_updates: 'Partner Updates',
  workspace_diner: 'Diner Workspace',
  workspace_partner: 'Partner Workspace',
  workspace_help: 'Help',
  workspace_signout: 'Sign Out',
};

const HI: WebDictionary = {
  ...EN,
  tagline: 'मेस और टिफिन',
  nav_home: 'होम',
  nav_explore: 'मेस खोजें',
  nav_onboarding: 'ऑनबोर्डिंग',
  nav_pricing: 'प्लान्स',
  nav_faq: 'सवाल-जवाब',
  nav_contact: 'संपर्क',
  nav_login: 'लॉग इन',
  nav_register: 'मेस जोड़ें',
  hero_badge: 'थाली प्लेटफॉर्म · ग्राहक और मेस पार्टनर',
  hero_title: 'थाली से जुड़ें और अपने मेस व्यवसाय को बढ़ाएं',
  hero_subtitle:
    'पहले महीने 0% कमीशन के साथ अपने मेस को ऑनलाइन लाएं — या नज़दीकी भरोसेमंद मेस, सिंगल प्लेट ऑर्डर, काउंटर QR पास और फ्लेक्सिबल टिफिन प्लान खोजें।',
  hero_cta_explore: 'नज़दीकी मेस देखें',
  hero_cta_partner: 'अपना मेस रजिस्टर करें',
  card_title: '10 मिनट में किचन ऑनबोर्डिंग',
  card_subtitle: 'तेज़ सेटअप के लिए ये दस्तावेज़ तैयार रखें:',
  card_video: 'सेटअप गाइड देखें (2 मिनट)',
  card_cta: 'पार्टनर पोर्टल खोलें',
  card_register_btn: 'अपना किचन मुफ़्त रजिस्टर करें',
  steps_heading: 'थाली पर शुरुआत कैसे करें',
  steps_sub: 'दैनिक मेन्यू से लेकर वेरिफ़ाइड UPI सेटलमेंट तक आपके मेस के लिए सब कुछ।',
  apps_heading: 'कस्टमर और पार्टनर दोनों के लिए स्मार्ट ऐप',
  apps_sub: 'ग्राहकों और किचन संचालकों के लिए तेज़ वेब और मोबाइल अनुभव।',
  tools_heading: 'आपके मेस के लिए दमदार टूल्स',
  tools_sub: 'कागज़ी रजिस्टर हटाएं और रियल-टाइम डिजिटल पास व एनालिटिक्स अपनाएं।',
  roles_heading: 'हर रोज़ाना भोजन रूटीन के लिए तैयार',
  roles_sub: 'भारतीय हॉस्टल, पीजी, ऑफिस टिफिन और मेस के अनुसार डिज़ाइन किया गया।',
  pricing_heading: 'स्पष्ट प्लान और पारदर्शी पार्टनर शर्तें',
  pricing_sub: 'किचन पार्टनर के रूप में मुफ़्त शुरुआत करें या सिंगल मील व मंथली पास चुनें।',
  faq_heading: 'अक्सर पूछे जाने वाले सवाल',
  cta_heading: 'अपने मेस या रोज़ाना टिफिन को अपग्रेड करने के लिए तैयार हैं?',
  cta_sub: 'नज़दीकी वेरिफ़ाइड किचन खोजें या तेज़ सेटअप मदद के लिए हमारी टीम से बात करें।',
  explore_title: 'वेरिफ़ाइड किचन पार्टनर्स खोजें',
  explore_sub: 'थाली नेटवर्क पर किचन, इलाका या अपनी पसंदीदा डिश खोजें।',
  explore_placeholder: 'खोजें जैसे "aalo paratha", "paneer lunch under 100" या इलाका…',
  filter_all: 'सभी भोजन',
  filter_veg: 'शुद्ध शाकाहारी',
  filter_jain: 'जैन',
  filter_non_veg: 'नॉन-वेज',
  filter_delivery: 'होम डिलीवरी',
  footer_platform: 'प्लेटफॉर्म',
  footer_resources: 'सहायता और नीतियां',
  footer_updates: 'पार्टनर अपडेट्स',
  workspace_diner: 'डाइनर वर्कस्पेस',
  workspace_partner: 'पार्टनर वर्कस्पेस',
  workspace_help: 'मदद',
  workspace_signout: 'साइन आउट',
};

const TE: WebDictionary = {
  ...EN,
  tagline: 'మెస్ & టిఫిన్',
  nav_home: 'హోమ్',
  nav_explore: 'మెస్‌లు చూడండి',
  nav_onboarding: 'ఆన్‌బోర్డింగ్',
  nav_pricing: 'ప్లాన్‌లు',
  nav_faq: 'ప్రశ్నలు',
  nav_contact: 'సంప్రదించండి',
  nav_login: 'లాగిన్',
  nav_register: 'మెస్ నమోదు',
  hero_badge: 'థాలీ ప్లాట్‌ఫారమ్ · కస్టమర్లు & మెస్ భాగస్వాములు',
  hero_title: 'థాలీతో భాగస్వామ్యం చేసి మీ మెస్ వ్యాపారాన్ని పెంచుకోండి',
  hero_subtitle: 'మొదటి నెల 0% కమీషన్‌తో మీ మెస్‌ను ఆన్‌లైన్‌లో ప్రారంభించండి లేదా సమీపంలోని నమ్మకమైన మెస్‌లు, సింగిల్ మీల్ ఆర్డర్లు మరియు QR పాస్‌లను కనుగొనండి.',
  hero_cta_explore: 'దగ్గరలో మెస్‌లు చూడండి',
  hero_cta_partner: 'మీ మెస్ నమోదు చేయండి',
  card_title: '10 నిమిషాల్లో కిచెన్ ఆన్‌బోర్డింగ్',
  card_register_btn: 'ఉచితంగా కిచెన్ నమోదు చేయండి',
  steps_heading: 'థాలీలో ఎలా ప్రారంభించాలి',
  apps_heading: 'కస్టమర్ మరియు పార్ట్‌నర్ పోర్టల్స్',
  tools_heading: 'మీ మెస్ కోసం శక్తివంతమైన టూల్స్',
  roles_heading: 'ప్రతి రోజువారీ భోజన అవసరానికి అనుకూలం',
  pricing_heading: 'స్పష్టమైన ప్లాన్లు & పారదర్శక నిబంధనలు',
  faq_heading: 'తరచుగా అడిగే ప్రశ్నలు',
  explore_title: 'ధృవీకరించబడిన కిచెన్ భాగస్వాములను చూడండి',
  filter_all: 'అన్ని ఆహారాలు',
  filter_veg: 'శాకాహారం',
  filter_delivery: 'హోమ్ డెలివరీ',
  workspace_help: 'సహాయం',
  workspace_signout: 'సైన్ అవుట్',
};

const KN: WebDictionary = {
  ...EN,
  tagline: 'ಮೆಸ್ ಮತ್ತು ಟಿಫಿನ್',
  nav_home: 'ಮುಖಪುಟ',
  nav_explore: 'ಮೆಸ್ ಹುಡುಕಿ',
  nav_onboarding: 'ಆನ್‌ಬೋರ್ಡಿಂಗ್',
  nav_pricing: 'ಯೋಜನೆಗಳು',
  nav_faq: 'ಪ್ರಶ್ನೋತ್ತರ',
  nav_contact: 'ಸಂಪರ್ಕಿಸಿ',
  nav_login: 'ಲಾಗಿನ್',
  nav_register: 'ಮೆಸ್ ನೋಂದಣಿ',
  hero_badge: 'ಥಾಲಿ ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ · ಗ್ರಾಹಕರು ಮತ್ತು ಮೆಸ್ ಪಾಲುದಾರರು',
  hero_title: 'ಥಾಲಿಯೊಂದಿಗೆ ಪಾಲುದಾರರಾಗಿ ನಿಮ್ಮ ಮೆಸ್ ವ್ಯಾಪಾರವನ್ನು ಬೆಳೆಸಿ',
  hero_subtitle: 'ಮೊದಲ ತಿಂಗಳು 0% ಕಮಿಷನ್‌ನೊಂದಿಗೆ ನಿಮ್ಮ ಮೆಸ್ ಅನ್ನು ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ ಆರಂಭಿಸಿ ಅಥವಾ ಹತ್ತಿರದ ನಂಬಿಕಸ್ತ ಮೆಸ್‌ಗಳು, ಸಿಂಗಲ್ ಪ್ಲೇಟ್ ಮತ್ತು QR ಪಾಸ್‌ಗಳನ್ನು ಪಡೆಯಿರಿ.',
  hero_cta_explore: 'ಹತ್ತಿರದ ಮೆಸ್ ನೋಡಿ',
  hero_cta_partner: 'ನಿಮ್ಮ ಮೆಸ್ ನೋಂದಾಯಿಸಿ',
  card_title: '10 ನಿಮಿಷಗಳಲ್ಲಿ ಕಿಚನ್ ಆನ್‌ಬೋರ್ಡಿಂಗ್',
  card_register_btn: 'ಉಚಿತವಾಗಿ ಕಿಚನ್ ನೋಂದಾಯಿಸಿ',
  steps_heading: 'ಥಾಲಿಯಲ್ಲಿ ಪ್ರಾರಂಭಿಸುವುದು ಹೇಗೆ',
  apps_heading: 'ಗ್ರಾಹಕ ಮತ್ತು ಪಾಲುದಾರ ಪೋರ್ಟಲ್‌ಗಳು',
  tools_heading: 'ನಿಮ್ಮ ಮೆಸ್‌ಗೆ ಶಕ್ತಿಶಾಲಿ ಸಾಧನಗಳು',
  faq_heading: 'ಪದೇ ಪದೇ ಕೇಳಲಾಗುವ ಪ್ರಶ್ನೆಗಳು',
  explore_title: 'ದೃಢೀಕೃತ ಕಿಚನ್ ಪಾಲುದಾರರನ್ನು ಹುಡುಕಿ',
  filter_all: 'ಎಲ್ಲಾ ಆಹಾರಗಳು',
  filter_veg: 'ಶುದ್ಧ ಸಸ್ಯಾಹಾರಿ',
  filter_delivery: 'ಹೋಮ್ ಡೆಲಿವರಿ',
  workspace_help: 'ಸಹಾಯ',
  workspace_signout: 'ಸೈನ್ ಔಟ್',
};

const TA: WebDictionary = {
  ...EN,
  tagline: 'மெஸ் & டிஃபின்',
  nav_home: 'முகப்பு',
  nav_explore: 'மெஸ்களை காண்க',
  nav_onboarding: 'இணைதல்',
  nav_pricing: 'திட்டங்கள்',
  nav_faq: 'கேள்விகள்',
  nav_contact: 'தொடர்பு',
  nav_login: 'உள்நுழைக',
  nav_register: 'மெஸ் பதிவு',
  hero_badge: 'தாலி தளம் · வாடிக்கையாளர்கள் & மெஸ் கூட்டாளர்கள்',
  hero_title: 'தாலியுடன் இணைந்து உங்கள் மெஸ் தொழிலை வளர்க்கவும்',
  hero_subtitle: 'முதல் மாதத்தில் 0% கமிஷனுடன் உங்கள் மெஸை ஆன்லைனில் தொடங்குங்கள் அல்லது அருகிலுள்ள நம்பகமான மெஸ்கள் மற்றும் QR பாஸ்களை கண்டறியுங்கள்.',
  hero_cta_explore: 'அருகிலுள்ள மெஸ்களை காண்க',
  hero_cta_partner: 'உங்கள் மெஸை பதிவு செய்க',
  card_title: '10 நிமிடத்தில் கிச்சன் பதிவு',
  card_register_btn: 'இலவசமாக கிச்சன் பதிவு செய்க',
  steps_heading: 'தாலியில் தொடங்குவது எப்படி',
  apps_heading: 'வாடிக்கையாளர் மற்றும் கூட்டாளர் தளங்கள்',
  tools_heading: 'உங்கள் மெஸுக்கான சிறந்த கருவிகள்',
  faq_heading: 'அடிக்கடி கேட்கப்படும் கேள்விகள்',
  explore_title: 'சரிபார்க்கப்பட்ட கிச்சன்களை காண்க',
  filter_all: 'அனைத்து உணவுகள்',
  filter_veg: 'சைவம்',
  filter_delivery: 'டெலிவரி',
  workspace_help: 'உதவி',
  workspace_signout: 'வெளியேறு',
};

const MR: WebDictionary = {
  ...EN,
  tagline: 'मेस आणि टिफिन',
  nav_home: 'होम',
  nav_explore: 'मेस पहा',
  nav_onboarding: 'ऑनबोर्डिंग',
  nav_pricing: 'प्लॅन्स',
  nav_faq: 'प्रश्नोत्तरे',
  nav_contact: 'संपर्क',
  nav_login: 'लॉगिन',
  nav_register: 'मेस नोंदवा',
  hero_badge: 'थाली प्लॅटफॉर्म · ग्राहक आणि मेस पार्टनर',
  hero_title: 'थालीसोबत तुमचा मेस आणि टिफिन व्यवसाय वाढवा',
  hero_subtitle: 'पहिल्या महिन्यात 0% कमिशनसह तुमची मेस ऑनलाइन सुरू करा किंवा जवळचे विश्वासू मेस, सिंगल मील ऑर्डर आणि QR पास शोधा.',
  hero_cta_explore: 'जवळचे मेस पहा',
  hero_cta_partner: 'तुमची मेस नोंदवा',
  card_title: '10 मिनिटांत किचन ऑनबोर्डिंग',
  card_register_btn: 'मोफत किचन नोंदणी करा',
  steps_heading: 'थालीवर कसे सुरू करावे',
  apps_heading: 'ग्राहक आणि पार्टनर पोर्टल्स',
  tools_heading: 'तुमच्या मेससाठी प्रभावी साधने',
  faq_heading: 'नेहमी विचारले जाणारे प्रश्न',
  explore_title: 'प्रमाणित किचन पार्टनर्स पहा',
  filter_all: 'सर्व प्रकार',
  filter_veg: 'शुद्ध शाकाहारी',
  filter_delivery: 'डिलिव्हरी',
  workspace_help: 'मदत',
  workspace_signout: 'साइन आउट',
};

const BN: WebDictionary = {
  ...EN,
  tagline: 'মেস ও টিফিন',
  nav_home: 'হোম',
  nav_explore: 'মেস খুঁজুন',
  nav_onboarding: 'অনবোর্ডিং',
  nav_pricing: 'প্ল্যান',
  nav_faq: 'জিজ্ঞাসা',
  nav_contact: 'যোগাযোগ',
  nav_login: 'লগইন',
  nav_register: 'মেস যোগ করুন',
  hero_badge: 'থালি প্ল্যাটফর্ম · গ্রাহক ও মেস পার্টনার',
  hero_title: 'থালির সাথে আপনার মেস ও টিফিন ব্যবসা বৃদ্ধি করুন',
  hero_subtitle: 'প্রথম মাসে 0% কমিশনে আপনার মেস অনলাইনে আনুন অথবা কাছাকাছি ভেরিফাইড মেস, সিঙ্গেল মিল অর্ডার ও QR পাস খুঁজুন।',
  hero_cta_explore: 'কাছের মেস দেখুন',
  hero_cta_partner: 'আপনার মেস নিবন্ধন করুন',
  card_title: '১০ মিনিটে কিচেন অনবোর্ডিং',
  card_register_btn: 'বিনামূল্যে কিচেন নিবন্ধন করুন',
  steps_heading: 'থালিতে কীভাবে শুরু করবেন',
  apps_heading: 'গ্রাহক ও পার্টনার পোর্টাল',
  tools_heading: 'আপনার মেসের জন্য স্মার্ট টুলস',
  faq_heading: 'সাধারণ জিজ্ঞাসিত প্রশ্ন',
  explore_title: 'যাচাইকৃত কিচেন পার্টনার খুঁজুন',
  filter_all: 'সব খাবার',
  filter_veg: 'সম্পূর্ণ নিরামিষ',
  filter_delivery: 'হোম ডেলিভারি',
  workspace_help: 'সহায়তা',
  workspace_signout: 'সাইন আউট',
};

const DICTS: Record<WebLang, WebDictionary> = { en: EN, hi: HI, te: TE, kn: KN, ta: TA, mr: MR, bn: BN };

export function getWebDictionary(lang: WebLang): WebDictionary {
  return DICTS[lang] ?? EN;
}
