(function(){
  const MT = window.MT;
  const auth = firebase.auth();

  MT.renderTransactions = function(){
    const list = document.getElementById('txnList');
    if(!list) return;
    const q = (document.getElementById('filterSearch').value || '').toLowerCase().trim();
    const fType = document.getElementById('filterType').value;
    const fAcc = document.getElementById('filterAccount').value;

    let filtered = [...MT.txns].sort((a,b) => (b.date||'').localeCompare(a.date||'') || (b.id||0)-(a.id||0));
    if(q) filtered = filtered.filter(t => (t.category||'').toLowerCase().includes(q) || (t.note||'').toLowerCase().includes(q));
    if(fType) filtered = filtered.filter(t => t.type === fType);
    if(fAcc) filtered = filtered.filter(t => t.account === fAcc || t.toAccount === fAcc);

    if(filtered.length === 0){
      list.innerHTML = '<div class="empty">No transactions match.</div>';
      return;
    }

    list.innerHTML = filtered.slice(0,200).map(t => {
      const icon = t.type === 'Income' ? '↓' : t.type === 'Expense' ? '↑' : '⇄';
      const sign = t.type === 'Income' ? '+' : t.type === 'Expense' ? '-' : '';
      let meta = t.account + (t.date ? ' · ' + t.date : '');
      if(t.type === 'Transfer') meta = (t.account + ' → ' + t.toAccount) + (t.date ? ' · ' + t.date : '');
      if(t.type === 'Income' && t.incomeSource) meta = MT.sourceLabel(t.incomeSource) + ' · ' + meta;
      if(t.note) meta += ' · ' + t.note;
      return '<div class="txn">' +
        '<div class="txn-left">' +
          '<div class="txn-icon ' + t.type.toLowerCase() + '">' + icon + '</div>' +
          '<div class="txn-info">' +
            '<div class="txn-cat">' + MT.esc(t.category) + '</div>' +
            '<div class="txn-meta">' + MT.esc(meta) + '</div>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;align-items:center">' +
          '<div class="txn-amt ' + t.type.toLowerCase() + '">' + sign + MT.amtDisplay(t) + '</div>' +
          '<button class="txn-edit" data-id="' + t.id + '">✎</button>' +
          '<button class="txn-del" data-id="' + t.id + '">✕</button>' +
        '</div>' +
      '</div>';
    }).join('');

    list.querySelectorAll('.txn-del').forEach(btn => {
      btn.addEventListener('click', () => {
        if(confirm('Delete this transaction?')){
          const id = Number(btn.dataset.id);
          MT.txns = MT.txns.filter(t => t.id !== id);
          MT.save(); MT.render();
        }
      });
    });
    list.querySelectorAll('.txn-edit').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.id);
        const t = MT.txns.find(x => x.id === id);
        if(t && MT.openEditModal) MT.openEditModal(t);
      });
    });
  };

  MT.renderSpending = function(){
    const byCat = {};
    let totalExp = 0;
    MT.txns.forEach(t => {
      if(t.type === 'Expense'){
        const a = Number(t.amount)||0;
        byCat[t.category] = (byCat[t.category]||0) + a;
        totalExp += a;
      }
    });
    const entries = Object.entries(byCat).sort((a,b) => b[1]-a[1]);
    const chart = document.getElementById('spendChart');
    if(entries.length === 0){
      chart.innerHTML = '<div class="empty">No expenses yet.</div>';
    } else {
      const colors = ['#3b82f6','#8b5cf6','#ec4899','#f59e0b','#10b981','#ef4444','#06b6d4','#84cc16','#f97316','#6366f1'];
      chart.innerHTML = entries.map((e,i) => {
        const pct = totalExp > 0 ? (e[1]/totalExp)*100 : 0;
        return '<div class="chart-row">' +
          '<div class="chart-label">' + MT.esc(e[0]) + '</div>' +
          '<div class="chart-bar-bg"><div class="chart-bar" style="width:' + pct.toFixed(1) + '%;background:' + colors[i%colors.length] + '"></div></div>' +
          '<div class="chart-val">' + MT.fmt(e[1]) + '</div>' +
        '</div>';
      }).join('');
    }

    const byMonth = {};
    MT.txns.forEach(t => {
      if(!t.date) return;
      const m = t.date.slice(0,7);
      if(!byMonth[m]) byMonth[m] = {income:0, expense:0};
      if(t.type === 'Income') byMonth[m].income += Number(t.amount)||0;
      if(t.type === 'Expense') byMonth[m].expense += Number(t.amount)||0;
    });
    const months = Object.keys(byMonth).sort().reverse();
    const ms = document.getElementById('monthlySummary');
    if(months.length === 0){
      ms.innerHTML = '<div class="empty">No data yet.</div>';
    } else {
      ms.innerHTML = months.map(m => {
        const d = byMonth[m];
        const saved = d.income - d.expense;
        return '<div class="txn">' +
          '<div class="txn-info">' +
            '<div class="txn-cat">' + m + '</div>' +
            '<div class="txn-meta">In ' + MT.fmt(d.income) + ' · Out ' + MT.fmt(d.expense) + '</div>' +
          '</div>' +
          '<div class="txn-amt ' + (saved >= 0 ? 'income' : 'expense') + '">' + MT.fmt(saved) + '</div>' +
        '</div>';
      }).join('');
    }
  };

  MT.renderIncome = function(){
    const bySource = {Personal:0, Shop:0, Online:0, Other:0};
    const byCat = {};
    let total = 0;
    MT.txns.forEach(t => {
      if(t.type === 'Income'){
        const a = Number(t.amount)||0;
        total += a;
        const src = t.incomeSource || 'Personal';
        if(bySource[src] !== undefined) bySource[src] += a;
        byCat[t.category] = (byCat[t.category]||0) + a;
      }
    });

    const srcLabels = {Personal:'💼 Personal', Shop:'🏪 Shop (Father)', Online:'📱 Online Payment', Other:'💵 Other'};
    const srcColors = {Personal:'#3b82f6', Shop:'#f59e0b', Online:'#10b981', Other:'#8b5cf6'};
    const chart = document.getElementById('incomeChart');
    const entries = Object.entries(bySource).filter(e => e[1] > 0).sort((a,b) => b[1]-a[1]);
    if(entries.length === 0){
      chart.innerHTML = '<div class="empty">No income yet.</div>';
    } else {
      chart.innerHTML = entries.map(e => {
        const pct = total > 0 ? (e[1]/total)*100 : 0;
        return '<div class="chart-row">' +
          '<div class="chart-label">' + srcLabels[e[0]] + '</div>' +
          '<div class="chart-bar-bg"><div class="chart-bar" style="width:' + pct.toFixed(1) + '%;background:' + srcColors[e[0]] + '"></div></div>' +
          '<div class="chart-val">' + MT.fmt(e[1]) + '</div>' +
        '</div>';
      }).join('');
    }

    const catEntries = Object.entries(byCat).sort((a,b) => b[1]-a[1]);
    const catList = document.getElementById('incomeCatList');
    if(catEntries.length === 0){
      catList.innerHTML = '<div class="empty">No income yet.</div>';
    } else {
      catList.innerHTML = catEntries.map(e =>
        '<div class="txn">' +
          '<div class="txn-info"><div class="txn-cat">' + MT.esc(e[0]) + '</div></div>' +
          '<div class="txn-amt income">' + MT.fmt(e[1]) + '</div>' +
        '</div>'
      ).join('');
    }

    const m = MT.monthStr();
    let shopInc = 0, shopExp = 0;
    MT.txns.forEach(t => {
      if((t.date||'').slice(0,7) !== m) return;
      const a = Number(t.amount)||0;
      if(t.type === 'Income' && t.incomeSource === 'Shop') shopInc += a;
      if(t.type === 'Expense' && t.shopExpense) shopExp += a;
    });
    const sp = document.getElementById('shopProfit');
    if(sp){
      const profit = shopInc - shopExp;
      sp.innerHTML = '<div class="txn">' +
        '<div class="txn-info"><div class="txn-cat">Shop Income</div></div>' +
        '<div class="txn-amt income">' + MT.fmt(shopInc) + '</div>' +
      '</div>' +
      '<div class="txn">' +
        '<div class="txn-info"><div class="txn-cat">Shop Expenses</div></div>' +
        '<div class="txn-amt expense">' + MT.fmt(shopExp) + '</div>' +
      '</div>' +
      '<div class="txn">' +
        '<div class="txn-info"><div class="txn-cat" style="color:#f8fafc">Profit</div></div>' +
        '<div class="txn-amt ' + (profit >= 0 ? 'income' : 'expense') + '">' + MT.fmt(profit) + '</div>' +
      '</div>';
    }
  };

  MT.renderBudgets = function(){
    const list = document.getElementById('budgetList');
    const sel = document.getElementById('budgetCatSel');
    if(!list) return;
    if(sel && sel.options.length === 0){
      sel.innerHTML = MT.CATEGORIES.Expense.map(c => '<option>' + c + '</option>').join('');
    }
    const m = MT.monthStr();
    const spent = {};
    MT.txns.forEach(t => {
      if(t.type === 'Expense' && (t.date||'').slice(0,7) === m){
        spent[t.category] = (spent[t.category]||0) + (Number(t.amount)||0);
      }
    });
    const cats = Object.keys(MT.budgets).filter(c => MT.budgets[c] > 0);
    if(cats.length === 0){
      list.innerHTML = '<div class="empty">No budgets set. Add one below.</div>';
      return;
    }
    list.innerHTML = cats.map(c => {
      const b = MT.budgets[c];
      const s = spent[c] || 0;
      const pct = b > 0 ? Math.min((s/b)*100, 100) : 0;
      const cls = s > b ? 'over' : (pct > 80 ? 'warn' : '');
      const nums = s > b ? '<span class="over">' + MT.fmt(s) + ' / ' + MT.fmt(b) + '</span>' : MT.fmt(s) + ' / ' + MT.fmt(b);
      return '<div class="budget-row">' +
        '<div class="budget-head">' +
          '<div class="budget-name">' + MT.esc(c) + '</div>' +
          '<div class="budget-nums">' + nums + '</div>' +
        '</div>' +
        '<div class="budget-bar-bg"><div class="budget-bar ' + cls + '" style="width:' + pct.toFixed(1) + '%"></div></div>' +
      '</div>';
    }).join('');
  };

  MT.renderGoals = function(){
    const list = document.getElementById('goalsList');
    if(!list) return;
    const entries = Object.entries(MT.goals).filter(e => e[1] && e[1].target > 0);
    if(entries.length === 0){
      list.innerHTML = '<div class="empty">No goals yet. Add one below.</div>';
      return;
    }
    list.innerHTML = entries.map(([name, g]) => {
      const pct = Math.min((g.saved / g.target) * 100, 100);
      return '<div class="goal-card">' +
        '<div class="goal-head">' +
          '<div class="goal-name">' + MT.esc(name) + '</div>' +
          '<div class="goal-actions">' +
            '<button class="goal-btn" data-goal="' + MT.esc(name) + '" data-act="add">+ Add</button>' +
            '<button class="goal-btn danger" data-goal="' + MT.esc(name) + '" data-act="del">✕</button>' +
          '</div>' +
        '</div>' +
        '<div class="goal-progress">' +
          '<span>' + MT.fmt(g.saved) + ' / ' + MT.fmt(g.target) + '</span>' +
          '<span>' + pct.toFixed(0) + '%</span>' +
        '</div>' +
        '<div class="budget-bar-bg"><div class="budget-bar" style="width:' + pct.toFixed(1) + '%;background:#10b981"></div></div>' +
      '</div>';
    }).join('');
    list.querySelectorAll('.goal-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const name = btn.dataset.goal;
        const act = btn.dataset.act;
        if(act === 'del'){
          if(confirm('Delete goal "' + name + '"?')){
            delete MT.goals[name];
            MT.save(); MT.render();
          }
        } else if(act === 'add'){
          const v = prompt('Add amount to "' + name + '" (Rs):');
          if(v !== null && !isNaN(parseFloat(v))){
            MT.goals[name].saved += parseFloat(v);
            MT.save(); MT.render();
          }
        }
      });
    });
  };

  MT.updateSettingsUI = function(){
    const hasPin = !!localStorage.getItem('moneyTrackerPIN');
    const t = document.getElementById('togglePin');
    if(t) t.classList.toggle('on', hasPin);
    const row = document.getElementById('pinManageRow');
    if(row) row.style.display = hasPin ? 'block' : 'none';
  };

  MT.setType = function(type){
    MT.currentType = type;
    document.querySelectorAll('.type-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.type === type);
    });
    const catSel = document.getElementById('inpCategory');
    catSel.innerHTML = MT.CATEGORIES[type].map(c => '<option>' + c + '</option>').join('');
    document.getElementById('toAccountField').classList.toggle('show', type === 'Transfer');
    document.getElementById('incomeSourceField').style.display = type === 'Income' ? 'block' : 'none';
  };

  MT.openModal = function(){
    MT.editingId = null;
    document.getElementById('modalTitle').textContent = 'Add Transaction';
    document.getElementById('inpAmount').value = '';
    document.getElementById('inpNote').value = '';
    document.getElementById('inpDate').value = MT.todayStr();
    MT.setType('Expense');
    document.getElementById('modalOverlay').classList.add('open');
  };

  MT.openEditModal = function(t){
    MT.editingId = t.id;
    document.getElementById('modalTitle').textContent = 'Edit Transaction';
    document.getElementById('inpAmount').value = t.amount;
    document.getElementById('inpDate').value = t.date || MT.todayStr();
    document.getElementById('inpNote').value = t.note || '';
    document.getElementById('inpAccount').value = t.account;
    MT.setType(t.type);
    if(t.type === 'Income' && t.incomeSource) document.getElementById('inpIncomeSource').value = t.incomeSource;
    if(t.type === 'Transfer' && t.toAccount) document.getElementById('inpToAccount').value = t.toAccount;
    if(t.type !== 'Transfer') document.getElementById('inpCategory').value = t.category;
    document.getElementById('modalOverlay').classList.add('open');
  };

  MT.closeModal = function(){
    document.getElementById('modalOverlay').classList.remove('open');
  };

  MT.addTransaction = function(){
    const amount = parseFloat(document.getElementById('inpAmount').value);
    if(!amount || amount <= 0){ alert('Enter a valid amount'); return; }
    const cat = document.getElementById('inpCategory').value;
    const acc = document.getElementById('inpAccount').value;
    let toAcc = null, incomeSource = null;
    if(MT.currentType === 'Transfer'){
      toAcc = document.getElementById('inpToAccount').value;
      if(toAcc === acc){ alert('From and To account must be different'); return; }
    }
    if(MT.currentType === 'Income'){
      incomeSource = document.getElementById('inpIncomeSource').value;
    }
    const t = {
      id: MT.editingId || Date.now(),
      type: MT.currentType,
      amount: amount,
      category: MT.currentType === 'Transfer' ? 'Transfer' : cat,
      account: acc,
      toAccount: toAcc,
      incomeSource: incomeSource,
      date: document.getElementById('inpDate').value || MT.todayStr(),
      note: document.getElementById('inpNote').value.trim()
    };
    if(MT.editingId){
      MT.txns = MT.txns.map(x => x.id === MT.editingId ? t : x);
    } else {
      MT.txns.push(t);
    }
    MT.save(); MT.render(); MT.closeModal();
  };

  MT.exportData = function(){
    const data = { txns: MT.txns, budgets: MT.budgets, goals: MT.goals, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'money-tracker-backup-' + MT.todayStr() + '.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  MT.importData = function(file){
    const reader = new FileReader();
    reader.onload = function(e){
      try{
        const data = JSON.parse(e.target.result);
        if(!data.txns) throw new Error('bad');
        MT.txns = data.txns || [];
        MT.budgets = data.budgets || {};
        MT.goals = data.goals || {};
        MT.save(); MT.render();
        alert('Data imported successfully');
      }catch(err){
        alert('Invalid backup file');
      }
    };
    reader.readAsText(file);
  };

  let pinBuffer = '';
  let pinMode = 'unlock';

  MT.showPinPad = function(){
    const pad = document.getElementById('pinPad');
    if(!pad) return;
    pad.innerHTML = '';
    const keys = ['1','2','3','4','5','6','7','8','9','','0','⌫'];
    keys.forEach(k => {
      const b = document.createElement('button');
      b.className = 'pin-key' + (k === '' ? ' empty' : '');
      b.textContent = k;
      b.type = 'button';
      if(k !== '') b.addEventListener('click', () => MT.pinKey(k));
      pad.appendChild(b);
    });
  };

  MT.pinKey = function(k){
    if(k === '⌫'){ pinBuffer = pinBuffer.slice(0,-1); MT.updatePinDots(); return; }
    if(pinBuffer.length >= 4) return;
    pinBuffer += k;
    MT.updatePinDots();
    if(pinBuffer.length === 4){
      setTimeout(() => {
        if(pinMode === 'unlock'){
          const stored = localStorage.getItem('moneyTrackerPIN');
          if(pinBuffer === stored){
            document.getElementById('pinOverlay').classList.remove('show');
            pinBuffer = '';
          } else {
            document.getElementById('pinError').textContent = 'Wrong PIN';
            pinBuffer = '';
            MT.updatePinDots();
          }
        } else if(pinMode === 'set'){
          localStorage.setItem('moneyTrackerPIN', pinBuffer);
          document.getElementById('pinOverlay').classList.remove('show');
          pinBuffer = '';
          MT.updateSettingsUI();
        }
      }, 150);
    }
  };

  MT.updatePinDots = function(){
    document.querySelectorAll('#pinDots .pin-dot').forEach((d,i) => {
      d.classList.toggle('filled', i < pinBuffer.length);
    });
  };

  MT.promptSetPin = function(){
    pinBuffer = '';
    pinMode = 'set';
    document.getElementById('pinSub').textContent = 'Choose a 4-digit PIN';
    document.getElementById('pinError').textContent = '';
    MT.updatePinDots();
    document.getElementById('pinOverlay').classList.add('show');
  };

  document.addEventListener('DOMContentLoaded', function(){
    const authScreen = document.getElementById('authScreen');
    const appContent = document.getElementById('appContent');
    const fab = document.getElementById('fab');
    const rememberBox = document.getElementById('rememberMe');

    async function setAuthPersistence(){
      const remember = rememberBox ? rememberBox.checked : true;
      await auth.setPersistence(
        remember
          ? firebase.auth.Auth.Persistence.LOCAL
          : firebase.auth.Auth.Persistence.SESSION
      );
    }

    document.getElementById('btnLogin').addEventListener('click', async () => {
      const email = document.getElementById('authEmail').value.trim();
      const pass = document.getElementById('authPassword').value;
      document.getElementById('authError').textContent = '';
      try{
        await setAuthPersistence();
        await auth.signInWithEmailAndPassword(email, pass);
      }catch(e){ document.getElementById('authError').textContent = e.message; }
    });

    document.getElementById('btnSignup').addEventListener('click', async () => {
      const email = document.getElementById('authEmail').value.trim();
      const pass = document.getElementById('authPassword').value;
      document.getElementById('authError').textContent = '';
      try{
        await setAuthPersistence();
        await auth.createUserWithEmailAndPassword(email, pass);
      }catch(e){ document.getElementById('authError').textContent = e.message; }
    });

    document.getElementById('btnLogout').addEventListener('click', () => {
      auth.signOut();
    });

    auth.onAuthStateChanged(async (user) => {
      if(user){
        MT.user = user;
        authScreen.style.display = 'none';
        appContent.style.display = 'block';
        fab.style.display = 'flex';
        const ue = document.getElementById('userEmail');
        if(ue) ue.textContent = user.email;

        await MT.load();
        MT.showPinPad();
        document.getElementById('todayDate').textContent = new Date().toLocaleDateString('en-US', {weekday:'long', year:'numeric', month:'long', day:'numeric'});

        document.getElementById('fab').addEventListener('click', MT.openModal);
        document.getElementById('btnCancel').addEventListener('click', MT.closeModal);
        document.getElementById('btnSave').addEventListener('click', MT.addTransaction);
        document.getElementById('modalOverlay').addEventListener('click', e => {
          if(e.target === e.currentTarget) MT.closeModal();
        });
        document.querySelectorAll('.type-btn').forEach(b => {
          b.addEventListener('click', () => MT.setType(b.dataset.type));
        });
        document.querySelectorAll('.tab').forEach(tab => {
          tab.addEventListener('click', () => {
            document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            const name = tab.dataset.tab;
            document.getElementById('transactionsTab').style.display = name === 'transactions' ? 'block' : 'none';
            document.getElementById('spendingTab').style.display = name === 'spending' ? 'block' : 'none';
            document.getElementById('incomeTab').style.display = name === 'income' ? 'block' : 'none';
            document.getElementById('budgetTab').style.display = name === 'budget' ? 'block' : 'none';
            document.getElementById('goalsTab').style.display = name === 'goals' ? 'block' : 'none';
            document.getElementById('settingsTab').style.display = name === 'settings' ? 'block' : 'none';
          });
        });

        ['filterSearch','filterType','filterAccount'].forEach(id => {
          document.getElementById(id).addEventListener('input', MT.renderTransactions);
          document.getElementById(id).addEventListener('change', MT.renderTransactions);
        });

        document.getElementById('btnSetBudget').addEventListener('click', () => {
          const cat = document.getElementById('budgetCatSel').value;
          const amt = parseFloat(document.getElementById('budgetAmtInp').value);
          if(!amt || amt <= 0){ alert('Enter valid budget'); return; }
          MT.budgets[cat] = amt;
          document.getElementById('budgetAmtInp').value = '';
          MT.save(); MT.render();
        });

        document.getElementById('btnAddGoal').addEventListener('click', () => {
          const name = document.getElementById('goalNameInp').value.trim();
          const amt = parseFloat(document.getElementById('goalAmtInp').value);
          if(!name || !amt || amt <= 0){ alert('Enter goal name and target'); return; }
          MT.goals[name] = {target: amt, saved: 0};
          document.getElementById('goalNameInp').value = '';
          document.getElementById('goalAmtInp').value = '';
          MT.save(); MT.render();
        });

        document.getElementById('togglePin').addEventListener('click', () => {
          const has = !!localStorage.getItem('moneyTrackerPIN');
          if(has){
            if(confirm('Disable PIN lock?')){
              localStorage.removeItem('moneyTrackerPIN');
              MT.updateSettingsUI();
            }
          } else {
            MT.promptSetPin();
          }
        });

        document.getElementById('btnChangePin').addEventListener('click', MT.promptSetPin);
        document.getElementById('btnExport').addEventListener('click', MT.exportData);
        document.getElementById('btnImport').addEventListener('click', () => document.getElementById('importFile').click());
        document.getElementById('importFile').addEventListener('change', e => {
          const f = e.target.files[0];
          if(f) MT.importData(f);
          e.target.value = '';
        });
        document.getElementById('btnReset').addEventListener('click', () => {
          if(confirm('Delete ALL data? This cannot be undone.')){
            MT.txns = []; MT.budgets = {}; MT.goals = {};
            MT.save(); MT.render();
          }
        });

        if(localStorage.getItem('moneyTrackerPIN')){
          pinMode = 'unlock';
          pinBuffer = '';
          document.getElementById('pinSub').textContent = 'Enter your 4-digit PIN';
          document.getElementById('pinError').textContent = '';
          MT.updatePinDots();
          document.getElementById('pinOverlay').classList.add('show');
        }
      } else {
        MT.user = null;
        authScreen.style.display = 'block';
        appContent.style.display = 'none';
        fab.style.display = 'none';
      }
    });
  });
})();