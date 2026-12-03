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
};

const HI: WebDictionary = {
  ...EN,
  tagline: 'मेस पार्टनर',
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
    'पहले महीने 0% कमीशन के साथ अपने मेस को ऑनलाइन लाएं — या नज़दीकी भरोसेमंद मेस, काउंटर QR पास और फ्लेक्सिबल टिफिन प्लान खोजें।',
  hero_cta_explore: 'नज़दीकी मेस देखें',
  hero_cta_partner: 'अपना मेस रजिस्टर करें',
  card_title: '10 मिनट में किचन ऑनबोर्डिंग',
  card_subtitle: 'तेज़ सेटअप के लिए ये दस्तावेज़ तैयार रखें:',
  card_video: 'सेटअप गाइड देखें (2 मिनट)',
  card_cta: 'पार्टनर पोर्टल खोलें',
  steps_heading: 'थाली पर शुरुआत कैसे करें',
  apps_heading: 'कस्टमर और पार्टनर दोनों के लिए स्मार्ट ऐप',
  tools_heading: 'आपके मेस के लिए दमदार टूल्स',
  faq_heading: 'अक्सर पूछे जाने वाले सवाल',
  cta_heading: 'अपने मेस या रोज़ाना टिफिन को अपग्रेड करने के लिए तैयार हैं?',
};

const TE: WebDictionary = {
  ...EN,
  tagline: 'మెస్ భాగస్వామి',
  nav_home: 'హోమ్',
  nav_explore: 'మెస్‌లు చూడండి',
  nav_login: 'లాగిన్',
  nav_register: 'మెస్ నమోదు',
  hero_title: 'థాలీతో భాగస్వామ్యం చేసి మీ మెస్ వ్యాపారాన్ని పెంచుకోండి',
  hero_cta_explore: 'దగ్గరలో మెస్‌లు చూడండి',
  hero_cta_partner: 'మీ మెస్ నమోదు చేయండి',
};

const KN: WebDictionary = {
  ...EN,
  tagline: 'ಮೆಸ್ ಪಾಲುದಾರ',
  nav_home: 'ಮುಖಪುಟ',
  nav_explore: 'ಮೆಸ್ ಹುಡುಕಿ',
  nav_login: 'ಲಾಗಿನ್',
  nav_register: 'ಮೆಸ್ ನೋಂದಣಿ',
  hero_title: 'ಥಾಲಿಯೊಂದಿಗೆ ಪಾಲುದಾರರಾಗಿ ನಿಮ್ಮ ಮೆಸ್ ವ್ಯಾಪಾರವನ್ನು ಬೆಳೆಸಿ',
  hero_cta_explore: 'ಹತ್ತಿರದ ಮೆಸ್ ನೋಡಿ',
  hero_cta_partner: 'ನಿಮ್ಮ ಮೆಸ್ ನೋಂದಾಯಿಸಿ',
};

const TA: WebDictionary = {
  ...EN,
  tagline: 'மெஸ் கூட்டாளர்',
  nav_home: 'முகப்பு',
  nav_explore: 'மெஸ்களை காண்க',
  nav_login: 'உள்நுழைக',
  nav_register: 'மெஸ் பதிவு',
  hero_title: 'தாலியுடன் இணைந்து உங்கள் மெஸ் தொழிலை வளர்க்கவும்',
  hero_cta_explore: 'அருகிலுள்ள மெஸ்களை காண்க',
  hero_cta_partner: 'உங்கள் மெஸை பதிவு செய்க',
};

const MR: WebDictionary = {
  ...EN,
  tagline: 'मेस पार्टनर',
  nav_home: 'होम',
  nav_explore: 'मेस पहा',
  nav_login: 'लॉगिन',
  nav_register: 'मेस नोंदवा',
  hero_title: 'थालीसोबत तुमचा मेस आणि टिफिन व्यवसाय वाढवा',
  hero_cta_explore: 'जवळचे मेस पहा',
  hero_cta_partner: 'तुमची मेस नोंदवा',
};

const BN: WebDictionary = {
  ...EN,
  tagline: 'মেস পার্টনার',
  nav_home: 'হোম',
  nav_explore: 'মেস খুঁজুন',
  nav_login: 'লগইন',
  nav_register: 'মেস যোগ করুন',
  hero_title: 'থালির সাথে আপনার মেস ও টিফিন ব্যবসা বৃদ্ধি করুন',
  hero_cta_explore: 'কাছের মেস দেখুন',
  hero_cta_partner: 'আপনার মেস নিবন্ধন করুন',
};

const DICTS: Record<WebLang, WebDictionary> = { en: EN, hi: HI, te: TE, kn: KN, ta: TA, mr: MR, bn: BN };

export function getWebDictionary(lang: WebLang): WebDictionary {
  return DICTS[lang] ?? EN;
}
