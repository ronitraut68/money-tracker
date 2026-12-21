(function(){
  const firebaseConfig = {
    apiKey: "AIzaSyAcX774565FhJnKEJALYg0dogZUC-33uEY",
    authDomain: "money-tracker-c4f71.firebaseapp.com",
    projectId: "money-tracker-c4f71",
    storageBucket: "money-tracker-c4f71.firebasestorage.app",
    messagingSenderId: "854083740503",
    appId: "1:854083740503:web:e9a502db7ef7e57e1f5412"
  };

  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  const db = firebase.firestore();

  const CATEGORIES = {
    Income: ['Personal','Salary','Freelance','Business','Gift','Other Income'],
    Expense: ['Groceries','Eating Out','Transport','Rent','Utilities','Health','Shopping','Entertainment','Education','Misc'],
    Transfer: ['Transfer']
  };

  const CATEGORY_ICONS = {
    'Personal':'👤','Salary':'💼','Freelance':'🧑‍💻','Business':'🏢','Gift':'🎁','Other Income':'💰',
    'Groceries':'🛒','Eating Out':'🍔','Transport':'🚌','Rent':'🏠','Utilities':'💡',
    'Health':'🏥','Shopping':'🛍️','Entertainment':'🎬','Education':'📚','Misc':'📦',
    'Transfer':'⇄'
  };

  const CURRENCIES = [
    {code:'AFN', symbol:'؋', name:'Afghan Afghani'},
    {code:'ALL', symbol:'L', name:'Albanian Lek'},
    {code:'DZD', symbol:'د.ج', name:'Algerian Dinar'},
    {code:'USD', symbol:'$', name:'US Dollar'},
    {code:'EUR', symbol:'€', name:'Euro'},
    {code:'AOA', symbol:'Kz', name:'Angolan Kwanza'},
    {code:'XCD', symbol:'EC$', name:'East Caribbean Dollar'},
    {code:'ARS', symbol:'$', name:'Argentine Peso'},
    {code:'AMD', symbol:'֏', name:'Armenian Dram'},
    {code:'AWG', symbol:'ƒ', name:'Aruban Florin'},
    {code:'AUD', symbol:'A$', name:'Australian Dollar'},
    {code:'AZN', symbol:'₼', name:'Azerbaijani Manat'},
    {code:'BSD', symbol:'$', name:'Bahamian Dollar'},
    {code:'BHD', symbol:'.د.ب', name:'Bahraini Dinar'},
    {code:'BDT', symbol:'৳', name:'Bangladeshi Taka'},
    {code:'BBD', symbol:'$', name:'Barbadian Dollar'},
    {code:'BYN', symbol:'Br', name:'Belarusian Ruble'},
    {code:'BZD', symbol:'BZ$', name:'Belize Dollar'},
    {code:'XOF', symbol:'CFA', name:'West African CFA Franc'},
    {code:'BMD', symbol:'$', name:'Bermudian Dollar'},
    {code:'BTN', symbol:'Nu.', name:'Bhutanese Ngultrum'},
    {code:'BOB', symbol:'Bs.', name:'Bolivian Boliviano'},
    {code:'BAM', symbol:'KM', name:'Bosnia-Herzegovina Convertible Mark'},
    {code:'BWP', symbol:'P', name:'Botswana Pula'},
    {code:'BRL', symbol:'R$', name:'Brazilian Real'},
    {code:'BND', symbol:'$', name:'Brunei Dollar'},
    {code:'BGN', symbol:'лв', name:'Bulgarian Lev'},
    {code:'BIF', symbol:'FBu', name:'Burundian Franc'},
    {code:'KHR', symbol:'៛', name:'Cambodian Riel'},
    {code:'XAF', symbol:'FCFA', name:'Central African CFA Franc'},
    {code:'CAD', symbol:'C$', name:'Canadian Dollar'},
    {code:'CVE', symbol:'$', name:'Cape Verdean Escudo'},
    {code:'KYD', symbol:'$', name:'Cayman Islands Dollar'},
    {code:'CLP', symbol:'$', name:'Chilean Peso'},
    {code:'CNY', symbol:'¥', name:'Chinese Yuan'},
    {code:'COP', symbol:'$', name:'Colombian Peso'},
    {code:'KMF', symbol:'CF', name:'Comorian Franc'},
    {code:'CDF', symbol:'FC', name:'Congolese Franc'},
    {code:'CRC', symbol:'₡', name:'Costa Rican Colón'},
    {code:'HRK', symbol:'kn', name:'Croatian Kuna'},
    {code:'CUP', symbol:'$', name:'Cuban Peso'},
    {code:'CZK', symbol:'Kč', name:'Czech Koruna'},
    {code:'DKK', symbol:'kr', name:'Danish Krone'},
    {code:'DJF', symbol:'Fdj', name:'Djiboutian Franc'},
    {code:'DOP', symbol:'RD$', name:'Dominican Peso'},
    {code:'EGP', symbol:'E£', name:'Egyptian Pound'},
    {code:'ERN', symbol:'Nfk', name:'Eritrean Nakfa'},
    {code:'ETB', symbol:'Br', name:'Ethiopian Birr'},
    {code:'FJD', symbol:'$', name:'Fijian Dollar'},
    {code:'GMD', symbol:'D', name:'Gambian Dalasi'},
    {code:'GEL', symbol:'₾', name:'Georgian Lari'},
    {code:'GHS', symbol:'₵', name:'Ghanaian Cedi'},
    {code:'GIP', symbol:'£', name:'Gibraltar Pound'},
    {code:'GTQ', symbol:'Q', name:'Guatemalan Quetzal'},
    {code:'GNF', symbol:'FG', name:'Guinean Franc'},
    {code:'GYD', symbol:'$', name:'Guyanese Dollar'},
    {code:'HTG', symbol:'G', name:'Haitian Gourde'},
    {code:'HNL', symbol:'L', name:'Honduran Lempira'},
    {code:'HKD', symbol:'HK$', name:'Hong Kong Dollar'},
    {code:'HUF', symbol:'Ft', name:'Hungarian Forint'},
    {code:'ISK', symbol:'kr', name:'Icelandic Króna'},
    {code:'INR', symbol:'₹', name:'Indian Rupee'},
    {code:'IDR', symbol:'Rp', name:'Indonesian Rupiah'},
    {code:'IRR', symbol:'﷼', name:'Iranian Rial'},
    {code:'IQD', symbol:'ع.د', name:'Iraqi Dinar'},
    {code:'ILS', symbol:'₪', name:'Israeli New Shekel'},
    {code:'JMD', symbol:'J$', name:'Jamaican Dollar'},
    {code:'JPY', symbol:'¥', name:'Japanese Yen'},
    {code:'JOD', symbol:'د.ا', name:'Jordanian Dinar'},
    {code:'KZT', symbol:'₸', name:'Kazakhstani Tenge'},
    {code:'KES', symbol:'KSh', name:'Kenyan Shilling'},
    {code:'KWD', symbol:'د.ك', name:'Kuwaiti Dinar'},
    {code:'KGS', symbol:'с', name:'Kyrgyzstani Som'},
    {code:'LAK', symbol:'₭', name:'Lao Kip'},
    {code:'LBP', symbol:'ل.ل', name:'Lebanese Pound'},
    {code:'LSL', symbol:'L', name:'Lesotho Loti'},
    {code:'LRD', symbol:'$', name:'Liberian Dollar'},
    {code:'LYD', symbol:'ل.د', name:'Libyan Dinar'},
    {code:'CHF', symbol:'Fr', name:'Swiss Franc'},
    {code:'MOP', symbol:'MOP$', name:'Macanese Pataca'},
    {code:'MKD', symbol:'ден', name:'Macedonian Denar'},
    {code:'MGA', symbol:'Ar', name:'Malagasy Ariary'},
    {code:'MWK', symbol:'MK', name:'Malawian Kwacha'},
    {code:'MYR', symbol:'RM', name:'Malaysian Ringgit'},
    {code:'MVR', symbol:'Rf', name:'Maldivian Rufiyaa'},
    {code:'MRU', symbol:'UM', name:'Mauritanian Ouguiya'},
    {code:'MUR', symbol:'₨', name:'Mauritian Rupee'},
    {code:'MXN', symbol:'Mex$', name:'Mexican Peso'},
    {code:'MDL', symbol:'L', name:'Moldovan Leu'},
    {code:'MNT', symbol:'₮', name:'Mongolian Tögrög'},
    {code:'MAD', symbol:'د.م.', name:'Moroccan Dirham'},
    {code:'MZN', symbol:'MT', name:'Mozambican Metical'},
    {code:'MMK', symbol:'K', name:'Burmese Kyat'},
    {code:'NAD', symbol:'$', name:'Namibian Dollar'},
    {code:'NPR', symbol:'Rs', name:'Nepalese Rupee'},
    {code:'NZD', symbol:'NZ$', name:'New Zealand Dollar'},
    {code:'NIO', symbol:'C$', name:'Nicaraguan Córdoba'},
    {code:'NGN', symbol:'₦', name:'Nigerian Naira'},
    {code:'KPW', symbol:'₩', name:'North Korean Won'},
    {code:'NOK', symbol:'kr', name:'Norwegian Krone'},
    {code:'OMR', symbol:'ر.ع.', name:'Omani Rial'},
    {code:'PKR', symbol:'₨', name:'Pakistani Rupee'},
    {code:'PAB', symbol:'B/.', name:'Panamanian Balboa'},
    {code:'PGK', symbol:'K', name:'Papua New Guinean Kina'},
    {code:'PYG', symbol:'₲', name:'Paraguayan Guaraní'},
    {code:'PEN', symbol:'S/', name:'Peruvian Sol'},
    {code:'PHP', symbol:'₱', name:'Philippine Peso'},
    {code:'PLN', symbol:'zł', name:'Polish Złoty'},
    {code:'QAR', symbol:'ر.ق', name:'Qatari Riyal'},
    {code:'RON', symbol:'lei', name:'Romanian Leu'},
    {code:'RUB', symbol:'₽', name:'Russian Ruble'},
    {code:'RWF', symbol:'FRw', name:'Rwandan Franc'},
    {code:'SHP', symbol:'£', name:'Saint Helena Pound'},
    {code:'WST', symbol:'T', name:'Samoan Tala'},
    {code:'STN', symbol:'Db', name:'São Tomé and Príncipe Dobra'},
    {code:'SAR', symbol:'﷼', name:'Saudi Riyal'},
    {code:'RSD', symbol:'дин', name:'Serbian Dinar'},
    {code:'SCR', symbol:'₨', name:'Seychellois Rupee'},
    {code:'SLL', symbol:'Le', name:'Sierra Leonean Leone'},
    {code:'SGD', symbol:'S$', name:'Singapore Dollar'},
    {code:'SBD', symbol:'$', name:'Solomon Islands Dollar'},
    {code:'SOS', symbol:'Sh', name:'Somali Shilling'},
    {code:'ZAR', symbol:'R', name:'South African Rand'},
    {code:'KRW', symbol:'₩', name:'South Korean Won'},
    {code:'SSP', symbol:'£', name:'South Sudanese Pound'},
    {code:'LKR', symbol:'Rs', name:'Sri Lankan Rupee'},
    {code:'SDG', symbol:'ج.س.', name:'Sudanese Pound'},
    {code:'SRD', symbol:'$', name:'Surinamese Dollar'},
    {code:'SEK', symbol:'kr', name:'Swedish Krona'},
    {code:'SYP', symbol:'£', name:'Syrian Pound'},
    {code:'TWD', symbol:'NT$', name:'New Taiwan Dollar'},
    {code:'TJS', symbol:'ЅМ', name:'Tajikistani Somoni'},
    {code:'TZS', symbol:'Sh', name:'Tanzanian Shilling'},
    {code:'THB', symbol:'฿', name:'Thai Baht'},
    {code:'TOP', symbol:'T$', name:'Tongan Paʻanga'},
    {code:'TTD', symbol:'TT$', name:'Trinidad and Tobago Dollar'},
    {code:'TND', symbol:'د.ت', name:'Tunisian Dinar'},
    {code:'TRY', symbol:'₺', name:'Turkish Lira'},
    {code:'TMT', symbol:'m', name:'Turkmenistan Manat'},
    {code:'UGX', symbol:'USh', name:'Ugandan Shilling'},
    {code:'UAH', symbol:'₴', name:'Ukrainian Hryvnia'},
    {code:'AED', symbol:'د.إ', name:'UAE Dirham'},
    {code:'GBP', symbol:'£', name:'British Pound'},
    {code:'UYU', symbol:'$U', name:'Uruguayan Peso'},
    {code:'UZS', symbol:"so'm", name:'Uzbekistani Som'},
    {code:'VUV', symbol:'VT', name:'Vanuatu Vatu'},
    {code:'VES', symbol:'Bs.', name:'Venezuelan Bolívar'},
    {code:'VND', symbol:'₫', name:'Vietnamese Đồng'},
    {code:'YER', symbol:'﷼', name:'Yemeni Rial'},
    {code:'ZMW', symbol:'ZK', name:'Zambian Kwacha'}
  ];

  const MT = {};
  window.MT = MT;
  MT.CATEGORIES = CATEGORIES;
  MT.CATEGORY_ICONS = CATEGORY_ICONS;
  MT.CURRENCIES = CURRENCIES;
  MT.txns = [];
  MT.budgets = {};
  MT.goals = {};
  MT.currency = 'NPR';
  MT.currentType = 'Expense';
  MT.editingId = null;
  MT.user = null;
  MT.range = 'month';
  MT.lastDeleted = null;
  MT.undoTimer = null;

  MT.getCurrencyObj = function(){
    return CURRENCIES.find(c => c.code === MT.currency) || CURRENCIES.find(c => c.code === 'NPR') || CURRENCIES[0];
  };

  MT.fmt = function(n){
    const c = MT.getCurrencyObj();
    const num = Math.round((Number(n) || 0) * 100) / 100;
    return c.symbol + ' ' + num.toLocaleString('en-IN', {maximumFractionDigits: 2});
  };

  MT.todayStr = function(){
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  };
  MT.monthStr = function(){ return MT.todayStr().slice(0,7); };
  MT.yearStr = function(){ return MT.todayStr().slice(0,4); };
  MT.weekStartStr = function(){
    const now = new Date();
    const d = new Date(now);
    d.setDate(now.getDate() - now.getDay());
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  };
  MT.esc = function(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  };

  MT.load = async function(){
    if(!MT.user) return;
    try{
      const doc = await db.collection('users').doc(MT.user.uid).get();
      if(doc.exists){
        const data = doc.data();
        MT.txns = data.txns || [];
        MT.budgets = data.budgets || {};
        MT.goals = data.goals || {};
        MT.currency = data.currency || 'NPR';
      } else {
        MT.txns = []; MT.budgets = {}; MT.goals = {};
        MT.currency = 'NPR';
      }
    }catch(e){ console.error("Load error", e); }
    MT.render();
  };

  MT.save = function(){
    if(!MT.user) return;
    const payload = {
      txns: MT.txns,
      budgets: MT.budgets,
      goals: MT.goals,
      currency: MT.currency
    };
    db.collection('users').doc(MT.user.uid).set(payload, { merge: true }).catch(e => {
      console.error("Save error", e);
      localStorage.setItem('moneyTrackerPendingSave', JSON.stringify(payload));
    });
  };

  MT.retryPendingSave = function(){
    if(!MT.user) return;
    const raw = localStorage.getItem('moneyTrackerPendingSave');
    if(!raw) return;
    try{
      const payload = JSON.parse(raw);
      db.collection('users').doc(MT.user.uid).set(payload, { merge: true }).then(() => {
        localStorage.removeItem('moneyTrackerPendingSave');
      }).catch(()=>{});
    }catch(e){}
  };

  MT.calcBalances = function(){
    const bal = {Cash:0, Online:0, Savings:0};
    MT.txns.forEach(t => {
      const amt = Number(t.amount) || 0;
      if(t.type === 'Income'){
        if(bal[t.account] !== undefined) bal[t.account] += amt;
      } else if(t.type === 'Expense'){
        if(bal[t.account] !== undefined) bal[t.account] -= amt;
      } else if(t.type === 'Transfer'){
        if(bal[t.account] !== undefined) bal[t.account] -= amt;
        if(bal[t.toAccount] !== undefined) bal[t.toAccount] += amt;
      }
    });
    return bal;
  };

  MT.inSelectedRange = function(t){
    if(!t.date) return false;
    if(MT.range === 'all') return true;
    if(MT.range === 'year') return t.date.slice(0,4) === MT.yearStr();
    if(MT.range === 'week'){
      const start = MT.weekStartStr();
      const today = MT.todayStr();
      return t.date >= start && t.date <= today;
    }
    return t.date.slice(0,7) === MT.monthStr();
  };

  MT.render = function(){
    if(!document.getElementById('netWorth')) return;
    const bal = MT.calcBalances();
    const net = bal.Cash + bal.Online + bal.Savings;
    document.getElementById('netWorth').textContent = MT.fmt(net);
    document.getElementById('netWorth').className = 'balance-amount ' + (net >= 0 ? 'positive' : 'negative');
    document.getElementById('balCash').textContent = MT.fmt(bal.Cash);
    document.getElementById('balOnline').textContent = MT.fmt(bal.Online);
    document.getElementById('balSavings').textContent = MT.fmt(bal.Savings);
    const vals = [bal.Cash, bal.Online, bal.Savings];
    ['balCash','balOnline','balSavings'].forEach((id,i)=>{
      document.getElementById(id).className = 'val' + (vals[i] < 0 ? ' neg' : '');
    });

    const badge = document.getElementById('currencyBadge');
    if(badge){
      const c = MT.getCurrencyObj();
      badge.textContent = '(' + c.code + ')';
    }

    let income = 0, expense = 0;
    MT.txns.forEach(t => {
      if(!MT.inSelectedRange(t)) return;
      const a = Number(t.amount)||0;
      if(t.type === 'Income') income += a;
      if(t.type === 'Expense') expense += a;
    });
    document.getElementById('totalIncome').textContent = MT.fmt(income);
    document.getElementById('totalExpense').textContent = MT.fmt(expense);
    const saved = income - expense;
    document.getElementById('netSaved').textContent = MT.fmt(saved);
    document.getElementById('netSaved').className = 'num ' + (saved >= 0 ? 'green' : 'red');
    document.getElementById('savingsRate').textContent = (income > 0 ? Math.round((saved/income)*100) : 0) + '%';

    const today = MT.todayStr();
    const startWeekStr = MT.weekStartStr();
    let todayNet = 0, weekNet = 0;
    MT.txns.forEach(t => {
      const a = Number(t.amount)||0;
      const signed = t.type === 'Income' ? a : (t.type === 'Expense' ? -a : 0);
      if(t.date === today) todayNet += signed;
      if(t.date && t.date >= startWeekStr && t.date <= today) weekNet += signed;
    });
    const tn = document.getElementById('todayNet');
    const wn = document.getElementById('weekNet');
    if(tn) tn.textContent = MT.fmt(todayNet);
    if(wn) wn.textContent = MT.fmt(weekNet);

    MT.renderTransactions();
    MT.renderSpending();
    MT.renderIncome();
    MT.renderBudgets();
    MT.renderGoals();
    if(MT.updateSettingsUI) MT.updateSettingsUI();
  };
})();