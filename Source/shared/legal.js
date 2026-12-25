// The site's legal text, in one place. The Privacy and Terms pages, the footer notice and
// the checkout consent line all read from here. Written from what the code really does:
// keep it in step with the code when a form, a tracker or a server feature is added.
// Left for the store owner (not invented here): legal entity name, returns and warranty
// periods, delivery fee, payment methods, how long orders are kept.
export const LAST_UPDATED = '2026-12-24';

export function trademarkNotice(lang, brands = []) {
  const list = brands.join(lang === 'ar' ? ' أو ' : ', ');
  return lang === 'ar'
    ? `دريم هوم متجر مستقل، ${list ? `غير تابع لشركات ${list} أو أي شركة مصنّعة أخرى` : 'غير تابع لأي شركة مصنّعة'}. الأسماء والعلامات التجارية مملوكة لأصحابها.`
    : `Dream Home is an independent store, not affiliated with ${list ? `${list} or any other manufacturer` : 'any manufacturer'}. Names and trademarks belong to their owners.`;
}

// Each section: [Arabic heading, English heading, [Arabic paragraphs], [English paragraphs]].
// A paragraph that starts with "- " is shown as a list item.
export const PRIVACY = {
  title: ['سياسة الخصوصية', 'Privacy Policy'],
  intro: ['تشرح هذه الصفحة ما يجمعه موقع دريم هوم من بيانات، ولماذا، وأين تُحفظ، وما هي حقوقك.', 'This page explains what the Dream Home website collects, why, where it is kept, and what your rights are.'],
  sections: [
    ['ما تكتبه عند الطلب', 'What you enter when you order',
      ['الاسم ورقم الموبايل وطريقة الاستلام، والمحافظة والعنوان عند اختيار التوصيل، وملاحظاتك إن كتبتها.', 'نستخدم هذه البيانات لتجهيز طلبك والتواصل معك بشأنه وتوصيله فقط.'],
      ['Your name, mobile number and how you want to receive the order, your governorate and address when you choose delivery, and any notes you write.', 'We use these details only to prepare your order, contact you about it and deliver it.']],
    ['أين يُحفظ طلبك', 'Where your order is kept',
      ['عند الضغط على «تأكيد الطلب» يصل الطلب إلى المتجر مباشرة ويُحفظ في قاعدة بيانات الموقع لدى شركة الاستضافة Cloudflare. لا يطّلع عليه إلا المتجر.', 'قد يصل المتجر تنبيه مختصر على تيليغرام فيه رقم الطلب والمنتجات والمجموع، دون اسمك أو رقمك أو عنوانك.', 'إذا فعّل المتجر التنبيهات على أجهزته، يمرّ رقم الطلب وعدد القطع والمجموع وطريقة الاستلام عبر خدمات الإشعارات في المتصفحات (Google أو Apple أو Mozilla أو Microsoft)، دون اسمك أو رقمك أو عنوانك. وإذا فعّل البريد، تصل نسخة كاملة من الطلب إلى بريد المتجر نفسه عبر خدمة Resend.', 'إذا اخترت إرسال نسخة عبر واتساب فإنها تمرّ عبر خدمة واتساب (شركة Meta) وتخضع لسياستها.'],
      ['When you press “Confirm order”, the order goes straight to the shop and is stored in the site’s database at the hosting company, Cloudflare. Only the shop can read it.', 'The shop may receive a short Telegram alert with the order number, products and total, without your name, number or address.', 'If the shop turns on alerts for its own phones, the order number, number of pieces, total and delivery method pass through the browsers’ notification services (Google, Apple, Mozilla or Microsoft), without your name, number or address. If it turns email on, a full copy of the order goes to the shop’s own inbox through Resend.', 'If you choose to send a copy on WhatsApp, it goes through WhatsApp (Meta) and is covered by its own policy.']],
    ['الدفع', 'Payment',
      ['لا يوجد دفع إلكتروني على الموقع، ولا نطلب بيانات أي بطاقة أو نحفظها. يؤكّد المتجر طريقة الدفع معك.'],
      ['There is no online payment on this site, and we never ask for or store card details. The shop confirms the payment method with you.']],
    ['ما يُحفظ على جهازك', 'What is kept on your device',
      ['يحفظ الموقع في متصفحك ما يلزم لعمله: محتويات السلة، المنتجات المحفوظة، ونسخة من آخر طلباتك من هذا الجهاز، واختيارك بشأن القياس إن سُئلت عنه. يمكنك حذفها في أي وقت بمسح بيانات الموقع من إعدادات المتصفح.', 'لا يضع الموقع نفسه ملفات تعريف ارتباط (cookies) للمتسوّقين إلا عند تسجيل الدخول إلى حساب. لوحة المتجر تستخدم ملفاً واحداً لتسجيل دخول صاحب المتجر.'],
      ['The site keeps in your browser what it needs to work: your bag, your saved products, a copy of your latest orders from this device, and your choice about measurement if you were asked. You can delete them at any time by clearing the site’s data in your browser settings.', 'The site itself sets no cookies for shoppers unless they sign in to an account. The shop’s own admin panel uses one to keep the owner signed in.']],
    ['إذا أنشأت حساباً', 'If you create an account',
      ['الحساب اختياري، والطلب كضيف يعمل دائماً. نحفظ الاسم والبريد الإلكتروني ورقم الموبايل إن أدخلته، والطلبات التي ترسلها وأنت مسجّل الدخول، في قاعدة بيانات الموقع على خدمات Cloudflare. يرى المتجر هذه البيانات في لوحة التحكم.', 'كلمة السر لا تُحفظ كما كتبتها، بل بصيغة مشفّرة لا يمكن قراءتها. وإذا طلبت كلمة سر جديدة، يصلك الرابط على بريدك عبر خدمة Resend إن كان المتجر قد فعّلها.', 'عند تسجيل الدخول فقط يُنشأ ملف تعريف ارتباط (cookie) واحد مدته 7 أيام، ويُحذف عند تسجيل الخروج. يبقى حسابك إلى أن تطلب حذفه.'],
      ['An account is optional, and ordering as a guest always works. We keep your name, email, mobile number if you enter one, and the orders you send while signed in, in the site’s database on Cloudflare. The shop sees these details in its admin panel.', 'Your password is never kept as you typed it, only in a one-way scrambled form that cannot be read back. If you ask for a new password, the link reaches your email through Resend, when the shop has turned that on.', 'One cookie is created, only when you sign in. It lasts 7 days and is deleted when you sign out. Your account stays until you ask for it to be deleted.']],
    ['التتبع والإعلانات', 'Tracking and advertising',
      ['لا تعمل على الموقع أي أداة قياس قبل موافقتك. إذا فعّل المتجر قياس Google يظهر لك سؤال، ولا يُحمَّل شيء من Google إلا إذا ضغطت «موافق».', 'عند موافقتك تستخدم أدوات Google Analytics وGoogle Ads ملفات تعريف ارتباط خاصة بها، وتصلها الصفحات التي تزورها، ونقرات واتساب والاتصال، ورقم الطلب ومنتجاته ومجموعه. لا نرسل اسمك أو رقمك أو عنوانك، والإعلانات المخصّصة موقوفة دائماً. ولهذه الأدوات سياستها.', 'يمكنك تغيير اختيارك في أي وقت من رابط «خيارات القياس» أسفل الموقع عندما يكون القياس مفعّلاً. والخطوط وصور المنتجات محفوظة ضمن الموقع نفسه.'],
      ['No measuring tool runs on this site before you agree. If the shop turns on Google measurement you are asked first, and nothing is loaded from Google unless you press “Accept”.', 'If you agree, Google Analytics and Google Ads use cookies of their own and receive the pages you visit, taps on WhatsApp and phone links, and the number, products and total of an order. We never send your name, number or address, and personalised ads are always off. These tools have their own policy.', 'You can change your choice at any time from the “Measurement choices” link at the foot of the site while measurement is on. The fonts and product photos are served from the site itself.']],
    ['الحماية وبيانات الاتصال', 'Security and connection data',
      ['لمنع الطلبات الوهمية يحفظ الموقع لمدة قصيرة (نحو يوم واحد) رمزاً مشفّراً مشتقاً من عنوان الإنترنت، لا العنوان نفسه. وقد تسجّل شركة الاستضافة بيانات تقنية اعتيادية لأغراض الأمان والتشغيل.', 'روابط واتساب وإنستغرام وفيسبوك وسناب شات والخرائط تفتح خدمات خارجية لها سياساتها.'],
      ['To stop fake orders, the site keeps for a short time (about a day) a scrambled code made from the internet address, not the address itself. The hosting company may record routine technical data for security and operation.', 'The WhatsApp, Instagram, Facebook, Snapchat and map links open outside services with their own policies.']],
    ['مدة الاحتفاظ', 'How long data is kept',
      ['يحتفظ المتجر ببيانات الطلب للمدة اللازمة لخدمته وللالتزامات القانونية، ويمكنه حذفها من لوحة التحكم.'],
      ['The shop keeps order details for as long as needed to serve the order and meet its legal duties, and can delete them from its admin panel.']],
    ['حقوقك', 'Your rights',
      ['يحق لك طلب الاطلاع على بياناتك أو تصحيحها أو حذفها، وسحب موافقتك، وفق قانون حماية البيانات الشخصية الأردني رقم 24 لسنة 2023.', 'للشكاوى يمكنك مراجعة وحدة حماية البيانات الشخصية في وزارة الاقتصاد الرقمي والريادة.'],
      ['You may ask to see, correct or delete your data, and withdraw your consent, under Jordan’s Personal Data Protection Law No. 24 of 2023.', 'For complaints you may contact the Personal Data Protection Unit at the Ministry of Digital Economy and Entrepreneurship.']],
    ['التواصل', 'Contact', ['لأي طلب يخص بياناتك تواصل مع المتجر عبر الأرقام المذكورة في صفحة «فروعنا».'], ['For any request about your data, contact the shop on the numbers shown on the “Branches” page.']],
  ],
};

export const TERMS = {
  title: ['الشروط والأحكام', 'Terms & Conditions'],
  intro: ['باستخدامك الموقع أو إرسال طلب فأنت توافق على هذه الشروط.', 'By using the site or sending an order you agree to these terms.'],
  sections: [
    ['متجر مستقل وعلامات تجارية', 'Independent store and trademarks', ['{notice}', 'تُذكر أسماء المنتجات والعلامات لوصف المنتج فقط.'], ['{notice}', 'Product and brand names are used only to describe the product.']],
    ['المنتجات والأسعار', 'Products and prices',
      ['الأسعار بالدينار الأردني كما وضعها المتجر، وقد تتغير أو ينتهي العرض دون إشعار مسبق. السعر المعتمد هو ما يؤكّده المتجر عند تأكيد طلبك.', 'صور المنتجات توضيحية، وقد يختلف اللون أو التفاصيل عن المنتج الفعلي.'],
      ['Prices are in Jordanian dinars as set by the shop and may change, or an offer may end, without notice. The price that applies is the one the shop confirms with your order.', 'Product photos are illustrative; colour and details may differ from the actual product.']],
    ['الطلبات', 'Orders',
      ['ما ترسله عبر الموقع هو طلب شراء وليس عقداً نهائياً. يصبح الطلب مؤكداً عندما يتواصل معك المتجر ويؤكّد التوفر والسعر والتوصيل.'],
      ['What you send through the site is a request to buy, not a final contract. The order is confirmed when the shop contacts you and confirms availability, price and delivery.']],
    ['الدفع', 'Payment', ['لا يوجد دفع إلكتروني على الموقع. طريقة الدفع كما يؤكّدها المتجر.'], ['There is no online payment on the site. The payment method is as confirmed by the shop.']],
    ['التوصيل والاستلام', 'Delivery and pickup',
      ['أعلن المتجر أن التوصيل متاح لكافة أنحاء المملكة. الرسوم والموعد كما يؤكّدهما المتجر عند تأكيد الطلب. ويمكن الاستلام من أحد الفروع.'],
      ['The shop has announced delivery across Jordan. The fee and the time are as confirmed by the shop with your order. You may also collect from a branch.']],
    ['الاستبدال والإرجاع والكفالة', 'Exchange, returns and warranty',
      ['بحسب ما يؤكّده المتجر وبحسب الفاتورة وقوانين حماية المستهلك النافذة في الأردن.'],
      ['As confirmed by the shop, and according to the invoice and the consumer protection laws in force in Jordan.']],
    ['الاستخدام المقبول', 'Acceptable use', ['يُمنع استخدام الموقع لإرسال طلبات وهمية أو بيانات غير صحيحة أو لأي غرض مخالف للقانون.'], ['The site must not be used to send fake orders, false details, or for any unlawful purpose.']],
    ['حدود المسؤولية', 'Limitation of liability', ['نحرص على دقة المعلومات، لكن قد تقع أخطاء في الأسعار أو الأوصاف. في هذه الحالة يُبلغك المتجر قبل تأكيد الطلب ولك أن تلغيه.'], ['We take care to keep information accurate, but errors in prices or descriptions can happen. In that case the shop tells you before confirming the order and you may cancel it.']],
    ['القانون المطبّق', 'Governing law', ['تخضع هذه الشروط لقوانين المملكة الأردنية الهاشمية.'], ['These terms are governed by the laws of the Hashemite Kingdom of Jordan.']],
    ['التواصل', 'Contact', ['عبر الأرقام المذكورة في صفحة «فروعنا».'], ['On the numbers shown on the “Branches” page.']],
  ],
};
