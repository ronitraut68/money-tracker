(function(){
  const MT = window.MT;
  const auth = firebase.auth();
  const db = firebase.firestore();
  let deleteMode = false;

  function populateCurrencySelect(sel, includeDefault){
    if(!sel) return;
    let html = '';
    if(includeDefault) html += '<option value="">-- Select currency --</option>';
    MT.CURRENCIES.forEach(c => {
      html += '<option value="' + c.code + '">' + c.code + ' — ' + c.name + ' (' + c.symbol + ')</option>';
    });
    sel.innerHTML = html;
  }

  MT.renderTransactions = function(){
    const list = document.getElementById('txnList');
    if(!list) return;
    const q = (document.getElementById('filterSearch').value || '').toLowerCase().trim();
    const fType = document.getElementById('filterType').value;
    const fAcc = document.getElementById('filterAccount').value;
    const fFrom = document.getElementById('filterFrom').value;
    const fTo = document.getElementById('filterTo').value;

    let filtered = [...MT.txns].sort((a,b) => (b.date||'').localeCompare(a.date||'') || (b.id||0)-(a.id||0));
    if(q) filtered = filtered.filter(t => (t.category||'').toLowerCase().includes(q) || (t.note||'').toLowerCase().includes(q));
    if(fType) filtered = filtered.filter(t => t.type === fType);
    if(fAcc) filtered = filtered.filter(t => t.account === fAcc || t.toAccount === fAcc);
    if(fFrom) filtered = filtered.filter(t => (t.date||'') >= fFrom);
    if(fTo) filtered = filtered.filter(t => (t.date||'') <= fTo);

    if(filtered.length === 0){
      list.innerHTML = '<div class="empty">No transactions match.</div>';
      return;
    }

    list.innerHTML = filtered.slice(0,200).map(t => {
      const icon = MT.CATEGORY_ICONS[t.category] || (t.type === 'Income' ? '↓' : t.type === 'Expense' ? '↑' : '⇄');
      const sign = t.type === 'Income' ? '+' : t.type === 'Expense' ? '-' : '';
      let meta = t.account + (t.date ? ' · ' + t.date : '');
      if(t.type === 'Transfer') meta = (t.account + ' → ' + t.toAccount) + (t.date ? ' · ' + t.date : '');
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
          '<div class="txn-amt ' + t.type.toLowerCase() + '">' + sign + MT.fmt(Number(t.amount)||0) + '</div>' +
          '<button class="txn-edit" data-id="' + t.id + '">✎</button>' +
          (deleteMode ? '<button class="txn-del" data-id="' + t.id + '">✕</button>' : '') +
        '</div>' +
      '</div>';
    }).join('');

    list.querySelectorAll('.txn-del').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.id);
        MT.lastDeleted = MT.txns.find(t => t.id === id);
        MT.txns = MT.txns.filter(t => t.id !== id);
        MT.save(); MT.render();
        showUndo('Transaction deleted');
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

  function showUndo(msg){
    const bar = document.getElementById('undoBar');
    const text = document.getElementById('undoText');
    if(!bar || !text) return;
    text.textContent = msg;
    bar.style.display = 'block';
    clearTimeout(MT.undoTimer);
    MT.undoTimer = setTimeout(() => {
      bar.style.display = 'none';
      MT.lastDeleted = null;
    }, 5000);
  }

  function restoreUndo(){
    const bar = document.getElementById('undoBar');
    if(MT.lastDeleted){
      MT.txns.push(MT.lastDeleted);
      MT.lastDeleted = null;
      MT.save(); MT.render();
    }
    if(bar) bar.style.display = 'none';
    clearTimeout(MT.undoTimer);
  }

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
        const icon = MT.CATEGORY_ICONS[e[0]] || '';
        return '<div class="chart-row">' +
          '<div class="chart-label">' + icon + ' ' + MT.esc(e[0]) + '</div>' +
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

    const mbChart = document.getElementById('monthlyBarChart');
    if(mbChart){
      const months = Object.keys(byMonth).sort().slice(-6);
      if(months.length === 0){
        mbChart.innerHTML = '<div class="empty">No data yet.</div>';
      } else {
        const maxVal = Math.max(...months.map(m => Math.max(byMonth[m].income, byMonth[m].expense)), 1);
        mbChart.innerHTML = months.map(m => {
          const incPct = (byMonth[m].income / maxVal) * 100;
          const expPct = (byMonth[m].expense / maxVal) * 100;
          return '<div style="margin-bottom:12px">' +
            '<div style="font-size:11px;color:#94a3b8;margin-bottom:4px">' + m + '</div>' +
            '<div style="display:flex;align-items:center;gap:6px;margin-bottom:3px">' +
              '<span style="font-size:10px;color:#4ade80;width:45px">In</span>' +
              '<div class="chart-bar-bg"><div class="chart-bar" style="width:' + incPct.toFixed(1) + '%;background:#4ade80"></div></div>' +
              '<span style="font-size:11px;font-weight:600;width:65px;text-align:right">' + MT.fmt(byMonth[m].income) + '</span>' +
            '</div>' +
            '<div style="display:flex;align-items:center;gap:6px">' +
              '<span style="font-size:10px;color:#f87171;width:45px">Out</span>' +
              '<div class="chart-bar-bg"><div class="chart-bar" style="width:' + expPct.toFixed(1) + '%;background:#f87171"></div></div>' +
              '<span style="font-size:11px;font-weight:600;width:65px;text-align:right">' + MT.fmt(byMonth[m].expense) + '</span>' +
            '</div>' +
          '</div>';
        }).join('');
      }
    }

    const stChart = document.getElementById('savingsTrendChart');
    if(stChart){
      const months = Object.keys(byMonth).sort().slice(-6);
      if(months.length === 0){
        stChart.innerHTML = '<div class="empty">No data yet.</div>';
      } else {
        const nets = months.map(m => byMonth[m].income - byMonth[m].expense);
        const maxAbs = Math.max(...nets.map(Math.abs), 1);
        stChart.innerHTML = months.map((m,i) => {
          const val = nets[i];
          const pct = (Math.abs(val) / maxAbs) * 100;
          const col = val >= 0 ? '#10b981' : '#f87171';
          return '<div class="chart-row">' +
            '<div class="chart-label">' + m + '</div>' +
            '<div class="chart-bar-bg"><div class="chart-bar" style="width:' + pct.toFixed(1) + '%;background:' + col + '"></div></div>' +
            '<div class="chart-val">' + MT.fmt(val) + '</div>' +
          '</div>';
        }).join('');
      }
    }

    const monthsList = Object.keys(byMonth).sort().reverse();
    const ms = document.getElementById('monthlySummary');
    if(monthsList.length === 0){
      ms.innerHTML = '<div class="empty">No data yet.</div>';
    } else {
      ms.innerHTML = monthsList.map(m => {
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
    const byCat = {};
    let total = 0;
    MT.txns.forEach(t => {
      if(t.type === 'Income'){
        const a = Number(t.amount)||0;
        total += a;
        byCat[t.category] = (byCat[t.category]||0) + a;
      }
    });

    const chart = document.getElementById('incomeChart');
    const entries = Object.entries(byCat).sort((a,b) => b[1]-a[1]);
    if(entries.length === 0){
      chart.innerHTML = '<div class="empty">No income yet.</div>';
    } else {
      const colors = ['#3b82f6','#8b5cf6','#ec4899','#f59e0b','#10b981','#ef4444','#06b6d4','#84cc16','#f97316','#6366f1'];
      chart.innerHTML = entries.map((e,i) => {
        const pct = total > 0 ? (e[1]/total)*100 : 0;
        const icon = MT.CATEGORY_ICONS[e[0]] || '';
        return '<div class="chart-row">' +
          '<div class="chart-label">' + icon + ' ' + MT.esc(e[0]) + '</div>' +
          '<div class="chart-bar-bg"><div class="chart-bar" style="width:' + pct.toFixed(1) + '%;background:' + colors[i%colors.length] + '"></div></div>' +
          '<div class="chart-val">' + MT.fmt(e[1]) + '</div>' +
        '</div>';
      }).join('');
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
      const icon = MT.CATEGORY_ICONS[c] || '';
      return '<div class="budget-row">' +
        '<div class="budget-head">' +
          '<div class="budget-name">' + icon + ' ' + MT.esc(c) + '</div>' +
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
          const v = prompt('Add amount to "' + name + '" (' + MT.getCurrencyObj().symbol + '):');
          if(v !== null && !isNaN(parseFloat(v))){
            MT.goals[name].saved += Math.round(parseFloat(v)*100)/100;
            MT.save(); MT.render();
          }
        }
      });
    });
  };

  MT.updateSettingsUI = function(){
    const sc = document.getElementById('settingsCurrency');
    if(sc && sc.value !== MT.currency) sc.value = MT.currency;
  };

  MT.setType = function(type){
    MT.currentType = type;
    const typeSel = document.getElementById('inpType');
    if(typeSel && typeSel.value !== type) typeSel.value = type;
    const catSel = document.getElementById('inpCategory');
    const catField = document.getElementById('categoryField');
    if(type === 'Transfer'){
      if(catField) catField.style.display = 'none';
    } else {
      if(catField) catField.style.display = 'block';
      catSel.innerHTML = MT.CATEGORIES[type].map(c => '<option>' + c + '</option>').join('');
    }
    document.getElementById('toAccountField').classList.toggle('show', type === 'Transfer');
    const al = document.getElementById('amountLabel');
    if(al) al.textContent = 'Amount (' + MT.getCurrencyObj().symbol + ')';
  };

  MT.openModal = function(preType){
    MT.editingId = null;
    document.getElementById('modalTitle').textContent = 'Add Transaction';
    document.getElementById('inpAmount').value = '';
    document.getElementById('inpNote').value = '';
    document.getElementById('inpDate').value = MT.todayStr();
    MT.setType(preType || 'Expense');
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
    const rounded = Math.round(amount * 100) / 100;
    const acc = document.getElementById('inpAccount').value;
    const typeSel = document.getElementById('inpType');
    const type = typeSel ? typeSel.value : MT.currentType;
    let toAcc = null;
    let cat = 'Transfer';
    if(type === 'Transfer'){
      toAcc = document.getElementById('inpToAccount').value;
      if(toAcc === acc){ alert('From and To account must be different'); return; }
    } else {
      cat = document.getElementById('inpCategory').value;
    }
    const t = {
      id: MT.editingId || Date.now(),
      type: type,
      amount: rounded,
      category: cat,
      account: acc,
      toAccount: toAcc,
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
    const data = { txns: MT.txns, budgets: MT.budgets, goals: MT.goals, currency: MT.currency, exportedAt: new Date().toISOString() };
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
        if(data.currency) MT.currency = data.currency;
        MT.save(); MT.render();
        alert('Data imported successfully');
      }catch(err){
        alert('Invalid backup file');
      }
    };
    reader.readAsText(file);
  };

  function shakeBox(el){
    if(!el) return;
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
  }

  function switchAuthTab(tab){
    const authScreen = document.getElementById('authScreen');
    const signupScreen = document.getElementById('signupScreen');
    const slider = document.getElementById('pillSlider');
    const btns = document.querySelectorAll('.auth-pill-btn');
    if(tab === 'signup'){
      authScreen.style.display = 'none';
      signupScreen.style.display = 'block';
      document.getElementById('signupError').textContent = '';
      if(slider) slider.classList.add('right');
      btns.forEach(b => b.classList.toggle('active', b.dataset.authTab === 'signup'));
    } else {
      signupScreen.style.display = 'none';
      authScreen.style.display = 'block';
      document.getElementById('authError').textContent = '';
      if(slider) slider.classList.remove('right');
      btns.forEach(b => b.classList.toggle('active', b.dataset.authTab === 'login'));
    }
  }

  document.addEventListener('DOMContentLoaded', function(){
    const splash = document.getElementById('splashScreen');
    const authWrapper = document.getElementById('authWrapper');
    const appContent = document.getElementById('appContent');
    const bottomNav = document.getElementById('bottomNav');
    const rememberBox = document.getElementById('rememberMe');

    setTimeout(() => {
      if(splash) splash.classList.add('hide');
      setTimeout(() => { if(splash) splash.style.display = 'none'; }, 500);
    }, 1200);

    const signupCur = document.getElementById('signupCurrency');
    const settingsCur = document.getElementById('settingsCurrency');
    populateCurrencySelect(signupCur, false);
    populateCurrencySelect(settingsCur, false);
    if(signupCur) signupCur.value = 'NPR';
    if(settingsCur) settingsCur.value = 'NPR';

    const signupTerms = document.getElementById('signupTerms');
    const btnSignup = document.getElementById('btnSignup');
    if(signupTerms && btnSignup){
      btnSignup.disabled = true;
      signupTerms.addEventListener('change', () => {
        btnSignup.disabled = !signupTerms.checked;
      });
    }

    document.querySelectorAll('[data-auth-tab]').forEach(btn => {
      btn.addEventListener('click', () => switchAuthTab(btn.dataset.authTab));
    });

    if(settingsCur){
      settingsCur.addEventListener('change', () => {
        MT.currency = settingsCur.value;
        MT.save();
        MT.render();
      });
    }

    document.getElementById('btnTheme').addEventListener('click', () => {
      document.body.classList.toggle('light');
      const isLight = document.body.classList.contains('light');
      localStorage.setItem('moneyTrackerTheme', isLight ? 'light' : 'dark');
      document.getElementById('btnTheme').textContent = isLight ? '☀️' : '🌙';
    });

    if(localStorage.getItem('moneyTrackerTheme') === 'light'){
      document.body.classList.add('light');
      document.getElementById('btnTheme').textContent = '☀️';
    }

    document.getElementById('btnUndo').addEventListener('click', restoreUndo);

    auth.setPersistence(firebase.auth.Auth.Persistence.SESSION).catch(()=>{});

    function typeValue(el, val, delay){
      if(!el || !val) return;
      el.value = '';
      let i = 0;
      const timer = setInterval(() => {
        if(i < val.length){
          el.value += val[i];
          i++;
        } else {
          clearInterval(timer);
        }
      }, delay);
    }
    const savedEmail = localStorage.getItem('moneyTrackerSavedEmail');
    const savedPass = localStorage.getItem('moneyTrackerSavedPass');
    if(savedEmail && savedPass){
      rememberBox.checked = true;
      setTimeout(() => {
        typeValue(document.getElementById('authEmail'), savedEmail, 30);
        typeValue(document.getElementById('authPassword'), savedPass, 30);
      }, 600);
    }

    document.getElementById('forgotPasswordLink').addEventListener('click', async (e) => {
      e.preventDefault();
      const email = document.getElementById('authEmail').value.trim();
      if(!email){
        document.getElementById('authError').textContent = '⚠️ Enter your email above first';
        shakeBox(document.getElementById('loginBox'));
        return;
      }
      try{
        await auth.sendPasswordResetEmail(email);
        document.getElementById('authError').textContent = '';
        alert('Password reset email sent to ' + email);
      }catch(err){
        document.getElementById('authError').textContent = '⚠️ Could not send reset email';
        shakeBox(document.getElementById('loginBox'));
      }
    });

    document.getElementById('btnLogin').addEventListener('click', async () => {
      const email = document.getElementById('authEmail').value.trim();
      const pass = document.getElementById('authPassword').value;
      document.getElementById('authError').textContent = '';
      const btn = document.getElementById('btnLogin');
      try{
        await auth.signInWithEmailAndPassword(email, pass);
        if(rememberBox && rememberBox.checked){
          localStorage.setItem('moneyTrackerSavedEmail', email);
          localStorage.setItem('moneyTrackerSavedPass', pass);
        } else {
          localStorage.removeItem('moneyTrackerSavedEmail');
          localStorage.removeItem('moneyTrackerSavedPass');
        }
        btn.innerHTML = '<span>✓</span>';
        btn.classList.add('success');
        setTimeout(() => {
          btn.innerHTML = '<span>Sign in</span> <span class="btn-arrow">→</span>';
          btn.classList.remove('success');
        }, 1000);
      }catch(e){
        document.getElementById('authError').textContent = '⚠️ Invalid username/password';
        shakeBox(document.getElementById('loginBox'));
      }
    });

    document.getElementById('btnSignup').addEventListener('click', async () => {
      if(!signupTerms.checked){
        document.getElementById('signupError').textContent = '⚠️ You must agree to Terms & Conditions';
        shakeBox(document.getElementById('signupBox'));
        return;
      }
      const name = document.getElementById('signupName').value.trim();
      const email = document.getElementById('signupEmail').value.trim();
      const pass = document.getElementById('signupPassword').value;
      const chosenCur = signupCur ? signupCur.value : '';
      document.getElementById('signupError').textContent = '';
      if(!name){ document.getElementById('signupError').textContent = '⚠️ Please enter your name'; shakeBox(document.getElementById('signupBox')); return; }
      if(!email){ document.getElementById('signupError').textContent = '⚠️ Please enter your email'; shakeBox(document.getElementById('signupBox')); return; }
      if(!pass || pass.length < 6){ document.getElementById('signupError').textContent = '⚠️ Password must be at least 6 characters'; shakeBox(document.getElementById('signupBox')); return; }
      const btn = document.getElementById('btnSignup');
      try{
        const cred = await auth.createUserWithEmailAndPassword(email, pass);
        await db.collection('users').doc(cred.user.uid).set({
          name: name,
          email: email,
          txns: [],
          budgets: {},
          goals: {},
          currency: chosenCur,
          termsAccepted: true
        }, { merge: true });
        MT.currency = chosenCur;
        btn.innerHTML = '<span>✓</span>';
        btn.classList.add('success');
      }catch(e){
        let msg = '⚠️ Something went wrong';
        if(e.code === 'auth/email-already-in-use') msg = '⚠️ Email already registered. Please Sign In.';
        else if(e.code === 'auth/invalid-email') msg = '⚠️ Invalid email address';
        else if(e.code === 'auth/weak-password') msg = '⚠️ Password must be at least 6 characters';
        document.getElementById('signupError').textContent = msg;
        shakeBox(document.getElementById('signupBox'));
      }
    });

    document.getElementById('btnLogout').addEventListener('click', () => {
      auth.signOut();
    });

    document.getElementById('btnDeleteAccount').addEventListener('click', async () => {
      if(!confirm('Delete your account and ALL data permanently? This cannot be undone.')) return;
      if(!MT.user) return;
      try{
        await db.collection('users').doc(MT.user.uid).delete();
        await MT.user.delete();
        alert('Account deleted.');
      }catch(e){
        alert('Please log out and log in again, then try deleting account. (' + e.message + ')');
      }
    });

    document.getElementById('btnDeleteMode').addEventListener('click', () => {
      deleteMode = !deleteMode;
      const btn = document.getElementById('btnDeleteMode');
      if(deleteMode){
        btn.textContent = '✓ Done';
        btn.classList.remove('danger');
        btn.classList.add('primary');
      } else {
        btn.textContent = '🗑️ Delete Mode';
        btn.classList.remove('primary');
        btn.classList.add('danger');
      }
      MT.renderTransactions();
    });

    function switchBottomTab(tab){
      document.querySelectorAll('.bn-item').forEach(x => x.classList.toggle('active', x.dataset.bn === tab));
      document.getElementById('homeTab').style.display = tab === 'home' ? 'block' : 'none';
      document.getElementById('statementTab').style.display = tab === 'statement' ? 'block' : 'none';
      document.getElementById('statsTab').style.display = tab === 'stats' ? 'block' : 'none';
      document.getElementById('profileTab').style.display = tab === 'profile' ? 'block' : 'none';
    }

    document.querySelectorAll('.bn-item').forEach(item => {
      item.addEventListener('click', () => switchBottomTab(item.dataset.bn));
    });

    const fab = document.getElementById('fab');
    const bnPopup = document.getElementById('bnPopup');
    fab.addEventListener('click', () => {
      const open = bnPopup.classList.toggle('open');
      fab.textContent = open ? '×' : '+';
      fab.classList.toggle('active-menu', open);
    });

    document.querySelectorAll('.bn-pop-item').forEach(item => {
      item.addEventListener('click', () => {
        bnPopup.classList.remove('open');
        fab.textContent = '+';
        fab.classList.remove('active-menu');
        MT.openModal(item.dataset.quick);
      });
    });

    document.addEventListener('click', (e) => {
      if(bnPopup.classList.contains('open') && !e.target.closest('.bn-center')){
        bnPopup.classList.remove('open');
        fab.textContent = '+';
        fab.classList.remove('active-menu');
      }
    });

    let ptrStartY = 0;
    let ptrPulling = false;
    const ptr = document.getElementById('ptrIndicator');
    const ptrText = document.getElementById('ptrText');
    function onTouchStart(e){
      if(window.scrollY === 0 && MT.user){
        ptrStartY = e.touches[0].clientY;
        ptrPulling = true;
      }
    }
    function onTouchMove(e){
      if(!ptrPulling) return;
      const dy = e.touches[0].clientY - ptrStartY;
      if(dy > 0){
        const dist = Math.min(dy * 0.5, 80);
        ptr.style.opacity = '1';
        ptr.style.transform = 'translateY(' + dist + 'px)';
        ptrText.textContent = dist >= 60 ? 'Release to refresh' : 'Pull to refresh';
      }
    }
    function onTouchEnd(){
      if(!ptrPulling) return;
      ptrPulling = false;
      const currentTransform = ptr.style.transform;
      const match = currentTransform.match(/translateY\(([0-9.]+)px\)/);
      const dist = match ? parseFloat(match[1]) : 0;
      if(dist >= 60){
        ptr.style.transform = 'translateY(56px)';
        ptrText.textContent = 'Refreshing...';
        MT.load().then(() => {
          setTimeout(() => {
            ptr.style.opacity = '0';
            ptr.style.transform = 'translateY(-64px)';
          }, 500);
        });
      } else {
        ptr.style.opacity = '0';
        ptr.style.transform = 'translateY(-64px)';
      }
    }
    document.addEventListener('touchstart', onTouchStart, {passive:true});
    document.addEventListener('touchmove', onTouchMove, {passive:true});
    document.addEventListener('touchend', onTouchEnd, {passive:true});

    window.addEventListener('online', () => {
      if(MT.retryPendingSave) MT.retryPendingSave();
    });

    let deferredPrompt = null;
    const installBanner = document.getElementById('installBanner');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      if(installBanner && !localStorage.getItem('moneyTrackerInstallDismissed')){
        installBanner.style.display = 'flex';
      }
    });
    document.getElementById('btnInstallPwa').addEventListener('click', async () => {
      if(deferredPrompt){
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
      }
      if(installBanner) installBanner.style.display = 'none';
    });
    document.getElementById('btnDismissInstall').addEventListener('click', () => {
      if(installBanner) installBanner.style.display = 'none';
      localStorage.setItem('moneyTrackerInstallDismissed', '1');
    });

    auth.onAuthStateChanged(async (user) => {
      if(user){
        MT.user = user;
        authWrapper.style.display = 'none';
        appContent.style.display = 'block';
        bottomNav.style.display = 'flex';
        const ue = document.getElementById('userEmail');
        if(ue) ue.textContent = user.email;

        await MT.load();
        if(MT.retryPendingSave) MT.retryPendingSave();
        if(settingsCur) settingsCur.value = MT.currency;
        document.getElementById('todayDate').textContent = new Date().toLocaleDateString('en-US', {weekday:'long', year:'numeric', month:'long', day:'numeric'});

        document.getElementById('btnCancel').addEventListener('click', MT.closeModal);
        document.getElementById('btnSave').addEventListener('click', MT.addTransaction);
        document.getElementById('modalOverlay').addEventListener('click', e => {
          if(e.target === e.currentTarget) MT.closeModal();
        });
        const typeSel = document.getElementById('inpType');
        if(typeSel){
          typeSel.addEventListener('change', () => {
            MT.setType(typeSel.value);
          });
        }
        document.querySelectorAll('.sub-tab').forEach(tab => {
          tab.addEventListener('click', () => {
            document.querySelectorAll('.sub-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            const sub = tab.dataset.sub;
            document.getElementById('subSpending').style.display = sub === 'spending' ? 'block' : 'none';
            document.getElementById('subIncome').style.display = sub === 'income' ? 'block' : 'none';
            document.getElementById('subBudget').style.display = sub === 'budget' ? 'block' : 'none';
            document.getElementById('subGoals').style.display = sub === 'goals' ? 'block' : 'none';
          });
        });
        document.querySelectorAll('.range-tab').forEach(tab => {
          tab.addEventListener('click', () => {
            document.querySelectorAll('.range-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            MT.range = tab.dataset.range;
            MT.render();
          });
        });

        ['filterSearch','filterType','filterAccount','filterFrom','filterTo'].forEach(id => {
          document.getElementById(id).addEventListener('input', MT.renderTransactions);
          document.getElementById(id).addEventListener('change', MT.renderTransactions);
        });
        document.getElementById('btnClearDates').addEventListener('click', () => {
          document.getElementById('filterFrom').value = '';
          document.getElementById('filterTo').value = '';
          MT.renderTransactions();
        });

        document.getElementById('btnSetBudget').addEventListener('click', () => {
          const cat = document.getElementById('budgetCatSel').value;
          const amt = parseFloat(document.getElementById('budgetAmtInp').value);
          if(!amt || amt <= 0){ alert('Enter valid budget'); return; }
          MT.budgets[cat] = Math.round(amt*100)/100;
          document.getElementById('budgetAmtInp').value = '';
          MT.save(); MT.render();
        });

        document.getElementById('btnAddGoal').addEventListener('click', () => {
          const name = document.getElementById('goalNameInp').value.trim();
          const amt = parseFloat(document.getElementById('goalAmtInp').value);
          if(!name || !amt || amt <= 0){ alert('Enter goal name and target'); return; }
          MT.goals[name] = {target: Math.round(amt*100)/100, saved: 0};
          document.getElementById('goalNameInp').value = '';
          document.getElementById('goalAmtInp').value = '';
          MT.save(); MT.render();
        });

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

        if('serviceWorker' in navigator){
          navigator.serviceWorker.register('sw.js').catch(()=>{});
        }
      } else {
        MT.user = null;
        authWrapper.style.display = 'flex';
        appContent.style.display = 'none';
        bottomNav.style.display = 'none';
        switchAuthTab('login');
      }
    });
  });
})();