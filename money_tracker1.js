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
    Income: ['Salary','Freelance','Business','Gift','Other Income'],
    Expense: ['Groceries','Eating Out','Transport','Rent','Utilities','Health','Shopping','Entertainment','Education','Misc'],
    Transfer: ['Transfer']
  };

  const MT = {};
  window.MT = MT;
  MT.CATEGORIES = CATEGORIES;
  MT.txns = [];
  MT.budgets = {};
  MT.goals = {};
  MT.currentType = 'Expense';
  MT.editingId = null;
  MT.user = null;

  MT.fmt = function(n){
    return 'Rs ' + Number(n || 0).toLocaleString('en-IN', {maximumFractionDigits: 2});
  };

  MT.todayStr = function(){
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  };

  MT.monthStr = function(){ return MT.todayStr().slice(0,7); };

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
      } else {
        MT.txns = []; MT.budgets = {}; MT.goals = {};
      }
    }catch(e){ console.error("Load error", e); }
    MT.render();
  };

  MT.save = function(){
    if(!MT.user) return;
    db.collection('users').doc(MT.user.uid).set({
      txns: MT.txns,
      budgets: MT.budgets,
      goals: MT.goals
    }, { merge: true }).catch(e => console.error("Save error", e));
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

    let income = 0, expense = 0;
    MT.txns.forEach(t => {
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

    MT.renderTransactions();
    MT.renderSpending();
    MT.renderIncome();
    MT.renderBudgets();
    MT.renderGoals();
    if(MT.updateSettingsUI) MT.updateSettingsUI();
  };
})();