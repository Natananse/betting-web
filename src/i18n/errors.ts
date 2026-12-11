import type { Lang } from '../shell'

const messages: Record<string, string> = {
  'Invalid request fields.': 'የላኩት መረጃ ትክክል አይደለም።',
  'Enter a valid phone number or email.': 'ትክክለኛ የስልክ ቁጥር ወይም ኢሜይል ያስገቡ።',
  'Enter a valid email address.': 'ትክክለኛ የኢሜይል አድራሻ ያስገቡ።',
  'Choose phone or email.': 'ስልክ ወይም ኢሜይል ይምረጡ።',
  'Enter a phone number with its country code.': 'የስልክ ቁጥርዎን ከአገር መለያ ቁጥሩ ጋር ያስገቡ።',
  'Sign in or continue as a guest.': 'ይግቡ ወይም በእንግድነት ይቀጥሉ።',
  'This account is restricted.': 'በዚህ መለያ ላይ ገደብ ተጥሏል።',
  'Administrator access required.': 'በአስተዳዳሪ መለያ ይግቡ።',
  'Your daily play-time limit has been reached.': 'ለዛሬ የመደቡት የጨዋታ ጊዜ አልቋል።',
  'You must confirm you are 18 or older.': 'ዕድሜዎ 18 ወይም ከዚያ በላይ መሆኑን ያረጋግጡ።',
  'Code delivery is unavailable. Guest play is available.': 'በአሁኑ ጊዜ ኮድ መላክ አይቻልም። በእንግድነት መጫወት ይችላሉ።',
  'Development codes require localhost.': 'የሙከራ ኮዶችን በlocalhost ላይ ብቻ መጠቀም ይቻላል።',
  'Please wait before requesting another code.': 'ሌላ ኮድ ከመጠየቅዎ በፊት ትንሽ ይጠብቁ።',
  'Code delivery failed. Try again later.': 'ኮዱን መላክ አልተቻለም። ቆይተው እንደገና ይሞክሩ።',
  'Enter the six-digit code.': 'ስድስት አሃዝ ያለውን ኮድ ያስገቡ።',
  'Invalid or expired code.': 'ኮዱ ትክክል አይደለም ወይም የአገልግሎት ጊዜው አልፏል።',
  'Account access denied.': 'ወደዚህ መለያ የመግባት ፈቃድ የለዎትም።',
  'Enter a daily limit from 1 to 1,440 minutes.': 'ዕለታዊ የጨዋታ ጊዜዎን ከ1 እስከ 1,440 ደቂቃ ይወስኑ።',
  'Invalid game or favorite setting.': 'የጨዋታውን ስምና የተወዳጅ ጨዋታ ምርጫዎን ያረጋግጡ።',
  'Choose daily or weekly.': 'ዕለታዊ ወይም ሳምንታዊ ይምረጡ።',
  'Invalid search.': 'የፍለጋ ቃልዎን ያረጋግጡ።',
  'Provide an amount, reason, and valid request key.': 'መጠኑን፣ ምክንያቱንና ትክክለኛ የጥያቄ መለያ ያስገቡ።',
  'Unknown user.': 'ተጠቃሚው አልተገኘም።',
  'Request key already used for a different adjustment.': 'ይህ የጥያቄ መለያ ለሌላ ማስተካከያ አገልግሏል።',
  'Provide a ban setting and reason.': 'የመለያ ገደቡን ይምረጡና ምክንያቱን ያስገቡ።',
  'You cannot restrict your own account.': 'በራስዎ መለያ ላይ ገደብ መጣል አይችሉም።',
  'Reset is available at zero coins': 'ሳንቲሞችዎ ዜሮ ሲሆኑ ቦርሳዎን እንደገና መሙላት ይችላሉ።',
  'Finish your open rounds before resetting': 'ቦርሳዎን ከመሙላትዎ በፊት የጀመሯቸውን ዙሮች ያጠናቅቁ።',
  'Wallet unavailable': 'ቦርሳዎን መክፈት አልተቻለም።',
  'Invalid coin amount': 'ትክክለኛ የሳንቲም መጠን ያስገቡ።',
  'Wallet entry already recorded': 'ይህ የቦርሳ እንቅስቃሴ አስቀድሞ ተመዝግቧል።',
  'Insufficient play coins': 'በቦርሳዎ ውስጥ በቂ የጨዋታ ሳንቲሞች የሉም።',
  'Wallet limit reached': 'ቦርሳዎ ሊይዝ የሚችለውን ከፍተኛ የሳንቲም መጠን ደርሷል።',
  'Round not found': 'ዙሩ አልተገኘም።',
  'A unique request ID is required': 'ለዚህ ጥያቄ አዲስ መለያ ያስፈልጋል።',
  'Request ID reused with different input': 'ይህ የጥያቄ መለያ ለሌላ ጥያቄ አገልግሏል።',
  'Invalid game, wager, options or seed': 'የጨዋታውን ስም፣ የውርርድ መጠን፣ ምርጫዎችና የደንበኛ ዘር ያረጋግጡ።',
  'Invalid roulette selection': 'የሩሌት ምርጫዎን ያረጋግጡ።',
  'Commitment already used or missing': 'የዙሩ ቅድመ ማረጋገጫ አልተገኘም ወይም አስቀድሞ አገልግሏል።',
  'Finish your active round first': 'መጀመሪያ የጀመሩትን ዙር ያጠናቅቁ።',
  'Invalid action': 'በዚህ ዙር የተፈቀደ እርምጃ ይምረጡ።',
  'Round has already advanced': 'ዙሩ ወደ ቀጣዩ ደረጃ ተላልፏል። የአሁኑን ውጤት ይመልከቱ።',
  'The seed is revealed after settlement': 'ዙሩ ሲጠናቀቅ የአገልጋዩ ዘር ይገለጻል።',
  'Unknown game': 'ጨዋታው አልተገኘም።',
  'Choose over or under and a whole win chance of 2–98%':
    'ከቁጥሩ በላይ ወይም በታች ይምረጡ። የማሸነፍ ዕድሉን ከ2% እስከ 98% በሙሉ ቁጥር ያስገቡ።',
  'Choose 1 to 24 mines': 'ከ1 እስከ 24 ፈንጂዎች ይምረጡ።',
  'Reveal a gem before collecting': 'ሳንቲሞቹን ከመሰብሰብዎ በፊት አንድ ዕንቁ ያግኙ።',
  'Choose a covered tile': 'ያልተከፈተ ሳጥን ይምረጡ።',
  'Choose cash-out': 'ሳንቲሞቹን ለመሰብሰብ ይምረጡ።',
  'The flight must reach 1.01× to collect': 'ሳንቲሞቹን ለመሰብሰብ የበረራው ብዜት ቢያንስ 1.01× መድረስ አለበት።',
  'Enter a numeric multiplier': 'ብዜቱን በቁጥር ያስገቡ።',
  'Choose a multiplier from 1.01 to 1000 in 0.01 increments': 'ከ1.01 እስከ 1,000 ያለ ብዜት በ0.01 ልዩነት ይምረጡ።',
  'Choose 8 to 16 rows and a risk level': 'ከ8 እስከ 16 ረድፎችና የስጋት ደረጃ ይምረጡ።',
  'Pick 1 to 10 different numbers from 1 to 40': 'ከ1 እስከ 40 ካሉት ቁጥሮች መካከል ከ1 እስከ 10 የተለያዩ ቁጥሮች ይምረጡ።',
  'Choose a roulette position': 'በሩሌት ጠረጴዛው ላይ ቦታ ይምረጡ።',
  'Choose 1, 2 or 3': '1፣ 2 ወይም 3 ይምረጡ።',
  'Select valid roulette numbers': 'ትክክለኛ የሩሌት ቁጥሮችን ይምረጡ።',
  'The selected numbers must form a valid table position':
    'የመረጧቸው ቁጥሮች በሩሌት ጠረጴዛው ላይ ለመረጡት ዓይነት የሚፈቀድ አቀማመጥ ሊኖራቸው ይገባል።',
  'Use an even blackjack stake of at least 2 coins':
    'ለብላክጃክ በ2 የሚካፈል የሳንቲም መጠን ይምረጡ። ዝቅተኛው መጠን 2 ሳንቲሞች ነው።',
  'Choose an available blackjack action': 'በዚህ የብላክጃክ ዙር የተፈቀደ እርምጃ ይምረጡ።',
  'Choose an available prediction or collect': 'ከሚቻሉት ግምቶች አንዱን ይምረጡ ወይም ሳንቲሞቹን ይሰብስቡ።',
  'Choose heads or tails': 'የሳንቲሙን ፊት ወይም ጀርባ ይምረጡ።',
  'Cross-site request rejected.': 'ከሌላ ድረ ገጽ የመጣው ጥያቄ ውድቅ ተደርጓል።',
  'Invalid origin.': 'የጥያቄው ምንጭ አልታወቀም።',
  'Send an application/json request.': 'ጥያቄውን በJSON ቅርጽ ይላኩ።',
  'Endpoint not found': 'የጠየቁት አገልግሎት አልተገኘም።',
  'Too many requests. Try again in a minute.': 'ብዙ ጥያቄዎች ተልከዋል። ከአንድ ደቂቃ በኋላ እንደገና ይሞክሩ።',
  'Server error': 'አገልጋዩ ጥያቄዎን ማጠናቀቅ አልቻለም።',
  'request entity too large': 'የተላከው መረጃ ከተፈቀደው መጠን በላይ ነው።',
  'The service returned an unreadable response. Please reconnect.':
    'ከአገልጋዩ የመጣውን ምላሽ ማንበብ አልተቻለም። እንደገና ይገናኙ።',
}

const statusMessages: Record<number, [string, string]> = {
  400: ['Check your input and try again.', 'ያስገቡትን መረጃ ያረጋግጡና እንደገና ይሞክሩ።'],
  401: ['Sign in or continue as a guest.', 'ይግቡ ወይም በእንግድነት ይቀጥሉ።'],
  403: ['Access denied.', 'ለዚህ እርምጃ ፈቃድ የለዎትም።'],
  404: ['The requested item could not be found.', 'የጠየቁት አልተገኘም።'],
  408: ['The request timed out. Please reconnect.', 'ለጥያቄው የተሰጠው ጊዜ አልቋል። እንደገና ይገናኙ።'],
  409: ['The request conflicts with an earlier change.', 'ጥያቄው ቀደም ሲል ከተደረገ ለውጥ ጋር ይጋጫል።'],
  413: ['The request is too large.', 'የተላከው መረጃ ከተፈቀደው መጠን በላይ ነው።'],
  415: ['The request format is unsupported.', 'የጥያቄው ቅርጽ አይደገፍም።'],
  429: ['Too many requests. Try again in a minute.', 'ብዙ ጥያቄዎች ተልከዋል። ከአንድ ደቂቃ በኋላ እንደገና ይሞክሩ።'],
  500: ['The service could not complete your request.', 'አገልጋዩ ጥያቄዎን ማጠናቀቅ አልቻለም።'],
  502: ['The service is temporarily unreachable.', 'ለጊዜው አገልጋዩን ማግኘት አልተቻለም።'],
  503: ['The service is temporarily unavailable.', 'አገልግሎቱ ለጊዜው አይገኝም።'],
  504: ['The service took too long to respond.', 'አገልጋዩ በተሰጠው ጊዜ ውስጥ ምላሽ አልሰጠም።'],
}

export function apiError(lang: Lang, status: number, message?: string, path?: string): string {
  if (path === '/wallet/bonus' && message === 'Wallet entry already recorded') {
    return lang === 'am' ? 'የዛሬውን ነፃ ስጦታ አስቀድመው ተቀብለዋል።' : "You've already claimed today's free bonus."
  }
  if (message) return lang === 'am' && Object.hasOwn(messages, message) ? messages[message] : message
  const fallback = statusMessages[status]
  return fallback ? fallback[lang === 'am' ? 1 : 0] : `HTTP ${status}`
}
