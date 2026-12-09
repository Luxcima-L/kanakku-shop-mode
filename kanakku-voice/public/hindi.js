// Kanakku app language: Hindi (हिन्दी) © 2026 Luxcima L.
// When Hindi is chosen, the app shows its English text and this file swaps each known phrase for Hindi.
// Only the app's own words change: saved entries and what people said stay in the language they were spoken in.
(() => {
  'use strict';
  const HI = {
    'Home': 'होम', 'History': 'इतिहास', 'Settings': 'सेटिंग्स', 'Tap to talk': 'बोलें', 'Shop Mode': 'शॉप मोड',
    'Speak, know your profit': 'बोलिए, मुनाफ़ा जानिए', 'Good morning': 'सुप्रभात', 'Good afternoon': 'नमस्ते', 'Good evening': 'शुभ संध्या',
    'Today': 'आज', 'This week': 'इस हफ़्ते', 'This month': 'इस महीने', 'Yesterday': 'कल',
    "Today's profit": 'आज का मुनाफ़ा', "Today's loss": 'आज का नुकसान', "This week's profit": 'इस हफ़्ते का मुनाफ़ा', "This week's loss": 'इस हफ़्ते का नुकसान',
    "This month's profit": 'इस महीने का मुनाफ़ा', "This month's loss": 'इस महीने का नुकसान', 'vs yesterday': 'कल से',
    'Sales': 'बिक्री', 'Expenses': 'खर्च', 'Sale': 'बिक्री', 'Expense': 'खर्च', 'Price list': 'दाम सूची', 'Advice': 'सलाह', 'How did today go?': 'आज कैसा रहा?',
    'Recent entries': 'हाल की एंट्री', 'See all': 'सब देखें', 'No entries yet. Tap the mic below and tell a sale.': 'अभी कोई एंट्री नहीं। नीचे माइक दबाकर बिक्री बताइए।',
    'Go': 'जाएँ', 'App language': 'ऐप की भाषा', 'Changes buttons and menus only. You can still speak in any language.': 'सिर्फ़ बटन और मेन्यू बदलते हैं। आप किसी भी भाषा में बोल सकते हैं।',
    'Theme': 'थीम', 'Phone': 'फ़ोन जैसा', 'Light': 'लाइट', 'Dark': 'डार्क', 'How to talk': 'कैसे बोलें', 'Live conversation': 'लाइव बातचीत', 'Like a phone call': 'फ़ोन कॉल जैसा',
    'Record and send': 'रिकॉर्ड करके भेजें', 'Like a voice note': 'वॉइस नोट जैसा', 'Account': 'खाता', 'Log out': 'लॉग आउट', 'Data': 'डेटा', 'About': 'जानकारी',
    'Download my data (Excel)': 'मेरा डेटा डाउनलोड करें (Excel)', 'Developer details': 'डेवलपर जानकारी',
    'All': 'सभी', 'Voice': 'आवाज़', 'Download all (Excel)': 'सब डाउनलोड करें (Excel)', 'Download': 'डाउनलोड', 'Nothing saved yet.': 'अभी कुछ सेव नहीं है।',
    'Credit (who owes)': 'उधार (किसे देना है)', 'Money in and out': 'पैसा आया, गया', 'Notes': 'नोट्स', 'Credit': 'उधार', 'Payment received': 'पैसा मिला', 'Stock bought': 'माल ख़रीदा', 'Return': 'वापसी', 'Note': 'नोट',
    'Profit': 'मुनाफ़ा', 'Loss': 'नुकसान', 'profit': 'मुनाफ़ा', 'cost unknown': 'लागत पता नहीं', 'Saved': 'सेव हो गया', 'Not saved': 'सेव नहीं किया', 'Waiting for review': 'जाँच बाकी',
    'Other talk · by topic': 'दूसरी बातें · विषय के हिसाब से', 'Gemini notes': 'Gemini नोट्स', 'Full summary and everything heard': 'पूरा सारांश और सब सुना हुआ', 'Review and save': 'जाँचें और सेव करें',
    'Nothing here for this filter.': 'इस फ़िल्टर में कुछ नहीं।', 'Edit entry': 'एंट्री बदलें', 'Item': 'सामान', 'Qty': 'मात्रा', 'Price each (₹)': 'एक का दाम (₹)', 'Amount (₹)': 'रक़म (₹)',
    'Time': 'समय', 'Detail': 'विवरण', 'Name or item': 'नाम या सामान', 'Cancel': 'रद्द करें', 'Save': 'सेव करें', 'Delete': 'हटाएँ', 'Delete this entry?': 'यह एंट्री हटाएँ?', "This can't be undone.": 'इसे वापस नहीं लाया जा सकता।',
    'Off': 'बंद', 'Listening': 'सुन रहा है', 'Timer': 'समय', 'Found': 'मिला', 'Shop Mode is off': 'शॉप मोड बंद है',
    'Kanakku listens to the shop and finds sales for you. Nothing is saved until you check and tap Save.': 'Kanakku दुकान की बातें सुनकर बिक्री ढूँढता है। जब तक आप जाँचकर सेव नहीं दबाते, कुछ सेव नहीं होता।',
    'Nothing is saved yet. Turn off Shop Mode when you are ready to review.': 'अभी कुछ सेव नहीं हुआ। जाँचने के लिए शॉप मोड बंद करें।', 'Open last summary': 'पिछला सारांश खोलें',
    'Listen to the summary': 'सारांश सुनें', 'Stop': 'रोकें', 'Close': 'बंद करें', "Don't save": 'सेव न करें', 'Everything Gemini heard': 'Gemini ने जो सुना', 'Try again': 'फिर कोशिश करें',
    'Total sales': 'कुल बिक्री', 'Profit (known cost)': 'मुनाफ़ा (पता लागत)', 'Purchases': 'ख़रीद', 'Payments received': 'मिला पैसा', 'Credit owed': 'बाकी उधार', 'Please check': 'कृपया जाँचें',
    'Sign in to your shop': 'अपनी दुकान में साइन इन करें', 'Enter your mobile number and 4-digit PIN': 'मोबाइल नंबर और 4 अंकों का PIN डालें', 'Enter your username and password': 'यूज़रनेम और पासवर्ड डालें',
    'Mobile number': 'मोबाइल नंबर', 'Username': 'यूज़रनेम', 'Password': 'पासवर्ड', 'Sign in': 'साइन इन', 'Forgot PIN?': 'PIN भूल गए?', 'Use username instead': 'यूज़रनेम से साइन इन', 'Use mobile number instead': 'मोबाइल नंबर से साइन इन',
    'Voice profit assistant for your shop': 'आपकी दुकान का आवाज़ वाला मुनाफ़ा सहायक', 'You can change the app language in Settings after you sign in.': 'साइन इन के बाद सेटिंग्स में ऐप की भाषा बदल सकते हैं।',
    'Listening… go ahead': 'सुन रहा हूँ… बोलिए', 'Listening…': 'सुन रहा हूँ…', 'Connecting…': 'जुड़ रहा है…', 'Connecting to Gemini…': 'Gemini से जुड़ रहा है…', 'Microphone permission…': 'माइक्रोफ़ोन की अनुमति…',
    'Kanakku is speaking… (tap to interrupt)': 'Kanakku बोल रहा है… (रोकने के लिए टैप करें)', 'End': 'ख़त्म करें', 'You': 'आप',
    'Talk like a phone call. To interrupt Kanakku while it speaks, tap this box. Nothing is saved until you say yes.': 'फ़ोन कॉल की तरह बोलिए। Kanakku को बीच में रोकने के लिए यह बॉक्स टैप करें। जब तक आप “हाँ” नहीं कहते, कुछ सेव नहीं होता।',
    'Add product': 'नया सामान जोड़ें', 'Cost': 'लागत', 'Selling': 'बिक्री दाम', 'Say the prices once. After that, just say “5 laddu”.': 'एक बार दाम बता दीजिए। फिर बस “5 लड्डू” कहिए।',
    'Your sales stay on this device': 'आपकी बिक्री इसी फ़ोन में रहती है', 'Voice is processed securely by Google Gemini and not stored by Kanakku.': 'आवाज़ Google Gemini सुरक्षित रूप से समझता है; Kanakku उसे सेव नहीं करता।',
    'Type here': 'यहाँ लिखें', 'Cloud sync': 'क्लाउड सिंक', 'Sync now': 'अभी सिंक करें', 'Log in on any phone and see the same sales, History and Shop Mode. Data is kept safely in India (Mumbai).': 'किसी भी फ़ोन पर लॉग इन करें और वही बिक्री, इतिहास और शॉप मोड देखें। डेटा भारत (मुंबई) में सुरक्षित रहता है।', 'Hear what was heard so far': 'अब तक जो सुना, वह सुनें', 'Shop Mode keeps listening. Nothing is saved yet: turn it off when you are ready to review and save.': 'शॉप मोड सुनता रहेगा। अभी कुछ सेव नहीं हुआ: जाँचकर सेव करने के लिए इसे बंद करें।', 'This is a preview. When you turn Shop Mode off, you get the full list to check and save.': 'यह सिर्फ़ झलक है। शॉप मोड बंद करने पर जाँचने और सेव करने के लिए पूरी सूची मिलेगी।', 'Nothing clear has been heard yet. Shop Mode is still listening.': 'अभी कुछ साफ़ नहीं सुना। शॉप मोड सुन रहा है।', 'SO FAR · STILL LISTENING': 'अब तक · अभी सुन रहा है', 'Create your shop account': 'अपनी दुकान का खाता बनाएँ', 'Enter your mobile number and create a 4-digit PIN': 'मोबाइल नंबर डालें और 4 अंकों का PIN बनाएँ', 'Create a PIN': 'PIN बनाएँ', 'Type the PIN again': 'PIN फिर से डालें', 'Shop invite code': 'दुकान का इनवाइट कोड', 'Create account': 'खाता बनाएँ', 'New shop? Create an account': 'नई दुकान? खाता बनाएँ', 'Already have an account? Sign in': 'पहले से खाता है? साइन इन करें', 'Conversations': 'बातचीत', 'Everything heard': 'जो सुना', 'Done': 'ठीक है', 'Name': 'नाम', 'Show in the spoken language': 'बोली गई भाषा में दिखाएँ', 'Older session: the full transcript is no longer kept.': 'पुराना सत्र: पूरी बातचीत अब नहीं रखी गई।', 'Start fresh': 'नए सिरे से शुरू करें', 'Voice is off. API key not set.': 'आवाज़ बंद है। API key सेट नहीं है।', 'Sure? Tap again to delete everything': 'पक्का? सब मिटाने के लिए फिर दबाएँ', 'Undo': 'वापस लें', 'Next': 'अगला', 'Sure? Tap again': 'पक्का? फिर दबाएँ',
  };
  const PAT = [
    [/^Save (\d+)$/, (m) => `${m[1]} सेव करें`], [/^Saved (\d+) items?\. See them in History\.$/, (m) => `${m[1]} एंट्री सेव हुईं। इतिहास में देखें।`],
    [/^Detected items \((\d+)\)$/, (m) => `मिली चीज़ें (${m[1]})`], [/^(\d+) items?$/, (m) => `${m[1]} सामान`], [/^(\d+) entr(y|ies)$/, (m) => `${m[1]} एंट्री`],
  ];
  // Phrases inside longer lines ("Sales ₹40 • 1 entry", "+₹144 vs yesterday", "Good evening, Murugan").
  const PART = [['Good morning', 'सुप्रभात'], ['Good afternoon', 'नमस्ते'], ['Good evening', 'शुभ संध्या'], ['vs yesterday', 'कल से'], ['Payment received', 'पैसा मिला'], ['Stock bought', 'माल ख़रीदा'],
    ['cost unknown', 'लागत पता नहीं'], ['Yesterday', 'कल'], ['Today', 'आज'], ['Sales', 'बिक्री'], ['Sale', 'बिक्री'], ['Expense', 'खर्च'], ['Credit', 'उधार'], ['entries', 'एंट्री'], ['entry', 'एंट्री'],
    ['conversations', 'बातचीत'], ['conversation', 'बातचीत'], ['edited', 'बदला गया'], ['items', 'सामान'], ['item', 'सामान'], ['profit', 'मुनाफ़ा'], ['Shop Mode', 'शॉप मोड']].map(([e, h]) => [new RegExp('(^|[^A-Za-z])' + e + '(?![A-Za-z])', 'g'), h]);
  const ORIG = new WeakMap();
  let busy = false;
  const on = () => document.documentElement.lang === 'hi';
  function swap(n) {
    if (n.parentElement && n.parentElement.closest('[data-keep],script,style,textarea,pre')) return;
    const o = ORIG.has(n) ? ORIG.get(n) : n.nodeValue, t = o.trim();
    if (!t) return;
    let v = HI[t];
    if (v == null) for (const [re, f] of PAT) { const m = re.exec(t); if (m) { v = f(m); break; } }
    let nv;
    if (v != null) nv = o.replace(t, v);
    else { nv = o; for (const [re, h] of PART) nv = nv.replace(re, (m, pre) => pre + h); if (nv === o) return; }
    ORIG.set(n, o);
    if (n.nodeValue !== nv) n.nodeValue = nv;
  }
  function restore(root) { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; if (ORIG.has(n) && n.nodeValue !== ORIG.get(n)) n.nodeValue = ORIG.get(n); } }
  function run(root = document.body) {
    if (busy) return; busy = true;
    try {
      if (!on()) { restore(root); return; }
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const list = []; while (w.nextNode()) list.push(w.currentNode); list.forEach(swap);
      document.querySelectorAll('[placeholder="Type here"]').forEach((i) => { i.placeholder = HI['Type here']; });
    } finally { busy = false; }
  }
  let queued = false;
  const later = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; run(); }); };
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true, characterData: true });
  new MutationObserver(() => run()).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  run();
})();
