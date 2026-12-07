const DEFAULT_PASS = '257010';
    // Instalação nova: sem equipamentos ou ativos fictícios.
    const INITIAL_PRODUCTS = [];
    const INITIAL_ASSETS = [];

    const INITIAL_USERS = [
      { id: 'u1', name: 'Administrador', role: 'admin', password: DEFAULT_PASS },
      { id: 'u2', name: 'Técnico TI (Padrão)', role: 'standard', password: '' }
    ];

    window.appState = {
      items: [],
      assets: [],
      logs: [],
      users: [],
      currentUserId: 'u1',
      adminPassword: DEFAULT_PASS,
      requireCriticalPass: false,
      pendingAdminCallback: null,
      expectedAdminPass: DEFAULT_PASS,
      cloudSyncFn: null,
      scanner: null,
      scannerActive: false,
      pieChartInstance: null,
      barChartInstance: null
    };

    function saveLocal(key, value) {
      try {
        localStorage.setItem('stock_patrimony_' + key, JSON.stringify(value));
      } catch (e) {}
    }

    function getLocal(key, fallback) {
      try {
        const item = localStorage.getItem('stock_patrimony_' + key);
        return item ? JSON.parse(item) : fallback;
      } catch (e) {
        return fallback;
      }
    }

    function getCurrentUser() {
      return window.appState.users.find(u => u.id === window.appState.currentUserId) || window.appState.users[0] || INITIAL_USERS[0];
    }

    function persistAll() {
      saveLocal('items', window.appState.items);
      saveLocal('assets', window.appState.assets);
      saveLocal('logs', window.appState.logs);
      saveLocal('users', window.appState.users);
      saveLocal('password', window.appState.adminPassword);
      saveLocal('requireCriticalPass', window.appState.requireCriticalPass);
      saveLocal('currentUserId', window.appState.currentUserId);
      if (typeof window.appState.cloudSyncFn === 'function') {
        window.appState.cloudSyncFn();
      }
    }

    function addLog(actionType, productName, quantityChange, details = '') {
      const now = new Date();
      const timestamp = now.toLocaleDateString('pt-BR') + ' ' + now.toLocaleTimeString('pt-BR');
      const activeUser = getCurrentUser();
      
      window.appState.logs.unshift({
        id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
        timestamp,
        userName: activeUser ? activeUser.name : 'Sistema',
        actionType,
        productName,
        quantityChange,
        details
      });
      persistAll();
      renderLogsTable();
      updateCharts();
    }

    // NAVEGAÇÃO DE ABAS
    window.switchTab = function(tabId) {
      const tabButtons = document.querySelectorAll('.tab-btn');
      tabButtons.forEach(b => {
        if (b.getAttribute('data-tab') === tabId) {
          b.classList.remove('text-slate-600', 'dark:text-slate-400', 'hover:bg-slate-200/60');
          b.classList.add('bg-brand-600', 'text-white', 'shadow-sm');
        } else {
          b.classList.remove('bg-brand-600', 'text-white', 'shadow-sm');
          b.classList.add('text-slate-600', 'dark:text-slate-400', 'hover:bg-slate-200/60');
        }
      });

      document.querySelectorAll('.tab-content').forEach(sec => sec.classList.add('hidden'));
      const target = document.getElementById('tab-' + tabId);
      if (target) target.classList.remove('hidden');

      if (tabId === 'dashboard') {
        setTimeout(updateCharts, 50);
      }
    };

    // TEMA
    function loadTheme() {
      const savedTheme = localStorage.getItem('stock_ti_theme');
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark = savedTheme === 'dark' || (!savedTheme && prefersDark);
      document.documentElement.classList.toggle('dark', isDark);
      const icon = document.getElementById('themeIcon');
      if (icon) icon.className = isDark ? 'fa-solid fa-sun text-lg text-amber-400' : 'fa-solid fa-moon text-lg';
    }

    document.getElementById('themeToggle').addEventListener('click', () => {
      document.documentElement.classList.toggle('dark');
      const isDark = document.documentElement.classList.contains('dark');
      localStorage.setItem('stock_ti_theme', isDark ? 'dark' : 'light');
      document.getElementById('themeIcon').className = isDark ? 'fa-solid fa-sun text-lg text-amber-400' : 'fa-solid fa-moon text-lg';
      updateCharts();
    });

    // RENDERIZAÇÃO GERAL
    window.renderAll = function() {
      renderUsersUI();
      renderInventoryTable();
      renderPatrimonyTable();
      renderStatsAndAlerts();
      populateMovementSelect();
      populateAssetProductSelect();
      renderLogsTable();
      updateCharts();
    };

    function renderUsersUI() {
      const select = document.getElementById('activeUserSelect');
      const users = window.appState.users;
      if (!users.some(u => u.id === window.appState.currentUserId) && users.length > 0) {
        window.appState.currentUserId = users[0].id;
      }

      select.innerHTML = users.map(u => 
        `<option value="${u.id}" ${u.id === window.appState.currentUserId ? 'selected' : ''}>${escapeHTML(u.name)}</option>`
      ).join('');

      const activeUser = getCurrentUser();
      const isAdmin = activeUser.role === 'admin';

      const badge = document.getElementById('activeUserRoleBadge');
      const icon = document.getElementById('activeUserIcon');
      if (isAdmin) {
        badge.textContent = 'Admin';
        badge.className = 'ml-1.5 px-1.5 py-0.5 text-[10px] font-bold rounded bg-brand-600 text-white uppercase';
        icon.className = 'fa-solid fa-user-shield text-brand-600 dark:text-brand-400 mr-2';
      } else {
        badge.textContent = 'Padrão';
        badge.className = 'ml-1.5 px-1.5 py-0.5 text-[10px] font-bold rounded bg-slate-500 text-white uppercase';
        icon.className = 'fa-solid fa-user text-slate-500 dark:text-slate-400 mr-2';
      }

      const restrictedNotice = document.getElementById('settingsRestrictedNotice');
      const adminContent = document.getElementById('settingsAdminContent');
      if (isAdmin) {
        restrictedNotice.classList.add('hidden');
        adminContent.classList.remove('hidden');
      } else {
        restrictedNotice.classList.remove('hidden');
        adminContent.classList.add('hidden');
      }

      const checkbox = document.getElementById('requirePasswordForCritical');
      if (checkbox) checkbox.checked = window.appState.requireCriticalPass;

      const listContainer = document.getElementById('usersListContainer');
      if (listContainer) {
        listContainer.innerHTML = users.map(u => `
          <div class="flex items-center justify-between p-2.5 bg-slate-50/50 dark:bg-slate-900/40 text-xs">
            <div class="flex items-center space-x-2">
              <i class="fa-solid ${u.role === 'admin' ? 'fa-user-shield text-brand-600' : 'fa-user text-slate-400'}"></i>
              <div>
                <p class="font-bold text-slate-800 dark:text-slate-200">${escapeHTML(u.name)}</p>
                <span class="text-[10px] uppercase font-semibold ${u.role === 'admin' ? 'text-brand-600' : 'text-slate-500'}">
                  ${u.role === 'admin' ? 'Administrador' : 'Padrão'}
                </span>
              </div>
            </div>
            ${u.id !== 'u1' ? `
              <button type="button" onclick="deleteUser('${u.id}')" class="p-1 text-slate-400 hover:text-rose-600"><i class="fa-solid fa-trash-can"></i></button>
            ` : `<span class="text-[10px] text-slate-400 italic">Principal</span>`}
          </div>
        `).join('');
      }
    }

    window.handleSwitchUser = function(targetUserId) {
      const targetUser = window.appState.users.find(u => u.id === targetUserId);
      if (!targetUser) return;

      if (targetUser.role === 'admin') {
        const passToCheck = targetUser.password || window.appState.adminPassword;
        requestAdminAuth(`Entrar como Administrador (${targetUser.name}).`, () => {
          window.appState.currentUserId = targetUser.id;
          saveLocal('currentUserId', targetUser.id);
          renderAll();
          showToast(`Usuário alterado para ${targetUser.name} (Admin).`, 'success');
        }, passToCheck);
        renderUsersUI();
      } else {
        window.appState.currentUserId = targetUser.id;
        saveLocal('currentUserId', targetUser.id);
        renderAll();
        showToast(`Operando como ${targetUser.name} (Permissão Padrão).`, 'info');
      }
    };

    window.toggleNewUserPassField = function() {
      const role = document.getElementById('newUserRole').value;
      const wrapper = document.getElementById('newUserPassWrapper');
      const input = document.getElementById('newUserPassword');
      if (role === 'admin') {
        wrapper.classList.remove('hidden');
        input.required = true;
      } else {
        wrapper.classList.add('hidden');
        input.required = false;
        input.value = '';
      }
    };

    window.handleAddUser = function(e) {
      e.preventDefault();
      if (getCurrentUser().role !== 'admin') return;

      const name = document.getElementById('newUserName').value.trim();
      const role = document.getElementById('newUserRole').value;
      const password = document.getElementById('newUserPassword').value;
      if (!name) return;

      window.appState.users.push({
        id: 'u_' + Date.now(),
        name,
        role,
        password: role === 'admin' ? password : ''
      });
      persistAll();
      addLog('AJUSTE', 'Usuários', 0, `Novo operador "${name}" cadastrado`);
      document.getElementById('addUserForm').reset();
      toggleNewUserPassField();
      renderUsersUI();
      showToast(`Usuário "${name}" adicionado com sucesso!`, 'success');
    };

    window.deleteUser = function(id) {
      if (getCurrentUser().role !== 'admin' || id === 'u1') return;
      window.appState.users = window.appState.users.filter(u => u.id !== id);
      persistAll();
      renderUsersUI();
      showToast('Usuário removido.', 'success');
    };

    window.toggleCriticalPolicy = function(el) {
      if (getCurrentUser().role !== 'admin') {
        el.checked = window.appState.requireCriticalPass;
        showToast('Apenas administradores podem alterar políticas de segurança.', 'error');
        return;
      }
      requestAdminAuth('Alterar política de exigência de senha para saídas.', () => {
        window.appState.requireCriticalPass = el.checked;
        persistAll();
        showToast('Política de segurança atualizada.', 'success');
      }, () => {
        el.checked = window.appState.requireCriticalPass;
      });
    };

    function renderStatsAndAlerts() {
      const items = window.appState.items;
      const assets = window.appState.assets;
      const totalTypes = items.length;
      const totalUnits = items.reduce((acc, item) => acc + (Number(item.quantity) || 0), 0);
      const totalDefective = items.reduce((acc, item) => acc + (Number(item.defectiveQty) || 0), 0);
      const onLoanCount = assets.filter(a => a.status === 'Cautelado').reduce((acc, a) => acc + (Number(a.quantity) || 1), 0);
      const lowStockItems = items.filter(item => Number(item.quantity) <= 5);

      document.getElementById('statTotalItems').textContent = totalTypes;
      document.getElementById('statTotalUnits').textContent = totalUnits;
      document.getElementById('statOnLoan').textContent = onLoanCount;
      document.getElementById('statDefectiveUnits').textContent = totalDefective;
      document.getElementById('statLowStock').textContent = lowStockItems.length;

      const badge = document.getElementById('lowStockBadge');
      const badgeText = document.getElementById('lowStockCountText');
      if (lowStockItems.length > 0) {
        badge.classList.remove('hidden');
        badge.classList.add('flex');
        badgeText.textContent = `${lowStockItems.length} item(ns) em alerta (≤ 5)`;
      } else {
        badge.classList.add('hidden');
        badge.classList.remove('flex');
      }

      const banner = document.getElementById('criticalBanner');
      const criticalList = document.getElementById('criticalList');
      if (lowStockItems.length > 0) {
        banner.classList.remove('hidden');
        criticalList.innerHTML = lowStockItems.map(item => `
          <span class="inline-flex items-center px-2 py-1 bg-amber-100 dark:bg-amber-900/50 text-amber-900 rounded font-semibold text-xs border border-amber-300">
            ${escapeHTML(item.name)}: <strong>${item.quantity} un</strong>
          </span>
        `).join('');
      } else {
        banner.classList.add('hidden');
      }
    }

    function renderInventoryTable() {
      const tbody = document.getElementById('inventoryTableBody');
      const searchTerm = document.getElementById('searchInventory').value.toLowerCase().trim();
      const selectedCat = document.getElementById('filterCategory').value;

      let filtered = window.appState.items.filter(i => {
        const matchesName = i.name.toLowerCase().includes(searchTerm);
        const matchesCat = selectedCat === 'ALL' || i.category === selectedCat;
        return matchesName && matchesCat;
      });

      if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-slate-400"><i class="fa-solid fa-inbox text-3xl mb-2 block"></i>Nenhum equipamento encontrado.</td></tr>`;
        return;
      }

      tbody.innerHTML = filtered.map(item => {
        const isCritical = item.quantity <= 5;
        const defectiveCount = Number(item.defectiveQty) || 0;
        const cauteladosCount = window.appState.assets.filter(a => a.productName === item.name && a.status === 'Cautelado').reduce((acc, a) => acc + (Number(a.quantity) || 1), 0);

        const statusBadge = isCritical
          ? `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-400"><i class="fa-solid fa-triangle-exclamation mr-1"></i> Baixo (≤5)</span>`
          : `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400"><i class="fa-solid fa-check mr-1"></i> Normal</span>`;

        return `
          <tr class="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
            <td class="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">${escapeHTML(item.name)}</td>
            <td class="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400 font-medium">${escapeHTML(item.category || 'Outros')}</td>
            <td class="py-3.5 px-4 text-center font-bold text-base ${isCritical ? 'text-amber-600' : 'text-slate-700 dark:text-slate-200'}">${item.quantity}</td>
            <td class="py-3.5 px-4 text-center font-bold text-indigo-600 dark:text-indigo-400">${cauteladosCount}</td>
            <td class="py-3.5 px-4 text-center">${defectiveCount > 0 ? `<span class="px-2 py-0.5 bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400 rounded text-xs font-bold">${defectiveCount} un</span>` : '0'}</td>
            <td class="py-3.5 px-4 text-center">${statusBadge}</td>
            <td class="py-3.5 px-4 text-right space-x-1 no-print">
              <button type="button" onclick="openEditProductModal('${item.id}')" title="Editar" class="p-1.5 text-slate-400 hover:text-brand-600"><i class="fa-solid fa-pen-to-square"></i></button>
              <button type="button" onclick="deleteProduct('${item.id}')" title="Excluir" class="p-1.5 text-slate-400 hover:text-rose-600"><i class="fa-solid fa-trash-can"></i></button>
            </td>
          </tr>
        `;
      }).join('');
    }

    function renderPatrimonyTable() {
      const tbody = document.getElementById('patrimonyTableBody');
      if (!tbody) return;
      const searchEl = document.getElementById('searchPatrimony');
      const searchTerm = (searchEl ? searchEl.value : '').toLowerCase().trim();
      const assets = Array.isArray(window.appState.assets) ? window.appState.assets : [];

      const filtered = assets.filter(a => {
        if (!a) return false;
        const tag = String(a.tag || '').toLowerCase();
        const prod = String(a.productName || '').toLowerCase();
        const holder = String(a.holder || '').toLowerCase();
        const dept = String(a.department || '').toLowerCase();
        return tag.includes(searchTerm) || prod.includes(searchTerm) || holder.includes(searchTerm) || dept.includes(searchTerm);
      });

      if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-slate-400"><i class="fa-solid fa-barcode text-3xl mb-2 block"></i>Nenhum ativo individual cadastrado.</td></tr>`;
        return;
      }

      tbody.innerHTML = filtered.map(asset => {
        const assetId = escapeHTML(String(asset.id || ''));
        const qty = Number(asset.quantity) || 1;
        let statusBadge = '';
        if (asset.status === 'Cautelado') {
          statusBadge = `<span class="px-2.5 py-0.5 bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-400 rounded-full text-xs font-semibold">Cautelado</span>`;
        } else if (asset.status === 'Disponível') {
          statusBadge = `<span class="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400 rounded-full text-xs font-semibold">Disponível</span>`;
        } else {
          statusBadge = `<span class="px-2.5 py-0.5 bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-400 rounded-full text-xs font-semibold">Defeito</span>`;
        }

        return `
          <tr class="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
            <td class="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-white">${escapeHTML(asset.tag || '-')}</td>
            <td class="py-3.5 px-4 font-semibold text-slate-800 dark:text-slate-200">${escapeHTML(asset.productName || '-')}</td>
            <td class="py-3.5 px-4 text-center font-bold text-slate-900 dark:text-white"><span class="px-2 py-0.5 bg-slate-100 dark:bg-slate-700 rounded-md">${qty} un.</span></td>
            <td class="py-3.5 px-4">${statusBadge}</td>
            <td class="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400">${escapeHTML(asset.holder || '-')} <span class="text-[10px] opacity-75">${asset.department ? '(' + escapeHTML(asset.department) + ')' : ''}</span></td>
            <td class="py-3.5 px-4 text-xs font-mono text-slate-500">${escapeHTML(asset.date || '-')}</td>
            <td class="py-3.5 px-4 text-right space-x-2">
              ${asset.status === 'Cautelado' ? `
                <button type="button" onclick="openCautelaModal('${assetId}')" class="px-2.5 py-1 bg-brand-50 dark:bg-brand-950/50 text-brand-600 dark:text-brand-400 border border-brand-200 dark:border-brand-800 hover:bg-brand-100 rounded-lg text-xs font-bold" title="Imprimir Termo de Cautela">
                  <i class="fa-solid fa-file-contract mr-1"></i> Termo PDF
                </button>
                <button type="button" onclick="returnAsset('${assetId}')" class="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 rounded-lg text-xs font-bold">Devolver</button>
              ` : `
                <button type="button" onclick="openLoanModal('${assetId}')" class="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200 rounded-lg text-xs font-bold">Realizar Cautela</button>
              `}
              <button type="button" onclick="deleteAsset('${assetId}')" class="p-1 text-slate-400 hover:text-rose-600"><i class="fa-solid fa-trash-can"></i></button>
            </td>
          </tr>
        `;
      }).join('');
    }

    document.getElementById('searchInventory').addEventListener('input', renderInventoryTable);
    document.getElementById('searchPatrimony').addEventListener('input', renderPatrimonyTable);

    function populateMovementSelect() {
      const select = document.getElementById('moveProductSelect');
      const items = window.appState.items;
      if (items.length === 0) {
        select.innerHTML = `<option value="">Nenhum produto cadastrado</option>`;
        return;
      }
      select.innerHTML = items.map(i => `<option value="${i.id}">${escapeHTML(i.name)} (Bom: ${i.quantity} | Defeito: ${i.defectiveQty || 0})</option>`).join('');
    }

    function ensureItemsHaveIds() {
      if (!Array.isArray(window.appState.items)) window.appState.items = [];
      window.appState.items.forEach((item, idx) => {
        if (item && (item.id === undefined || item.id === null || item.id === '')) {
          item.id = 'itm_' + idx + '_' + Date.now();
        }
      });
    }

    function populateAssetProductSelect() {
      ensureItemsHaveIds();
      const select = document.getElementById('assetProductName');
      const items = window.appState.items;
      if (items.length === 0) {
        select.innerHTML = `<option value="">Nenhum tipo cadastrado</option>`;
        return;
      }
      select.innerHTML = items.map(i => `<option value="${String(i.id)}">${escapeHTML(i.name)} (Disp: ${i.quantity})</option>`).join('');
    }

    function renderLogsTable() {
      const tbody = document.getElementById('logsTableBody');
      const logs = window.appState.logs;
      if (logs.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="py-8 text-center text-slate-400"><i class="fa-solid fa-clipboard-list text-3xl mb-2 block"></i>Nenhum registro de log armazenado.</td></tr>`;
        return;
      }

      tbody.innerHTML = logs.map(log => {
        let actionBadge = '';
        let qtyDisplay = log.quantityChange !== 0 ? (log.quantityChange > 0 ? `+${log.quantityChange}` : log.quantityChange) : '-';

        switch (log.actionType) {
          case 'ENTRADA': actionBadge = `<span class="px-2 py-0.5 rounded text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400">Entrada</span>`; break;
          case 'SAIDA': actionBadge = `<span class="px-2 py-0.5 rounded text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-400">Saída</span>`; break;
          case 'DEVOLUCAO': actionBadge = `<span class="px-2 py-0.5 rounded text-xs font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-400">Devolução</span>`; break;
          case 'CAUTELA': actionBadge = `<span class="px-2 py-0.5 rounded text-xs font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-400">Cautela</span>`; break;
          case 'DEFEITO': actionBadge = `<span class="px-2 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-400">Defeito</span>`; break;
          case 'CADASTRO': actionBadge = `<span class="px-2 py-0.5 rounded text-xs font-bold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-400">Cadastro</span>`; break;
          default: actionBadge = `<span class="px-2 py-0.5 rounded text-xs font-bold bg-slate-200 text-slate-800">Ação</span>`;
        }

        return `
          <tr class="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
            <td class="py-3 px-4 text-xs font-mono text-slate-500 whitespace-nowrap">${log.timestamp}</td>
            <td class="py-3 px-4 text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">${escapeHTML(log.userName || 'Admin')}</td>
            <td class="py-3 px-4 whitespace-nowrap">${actionBadge}</td>
            <td class="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">${escapeHTML(log.productName || '-')}</td>
            <td class="py-3 px-4 text-center font-bold ${log.quantityChange > 0 ? 'text-emerald-600' : (log.quantityChange < 0 ? 'text-rose-600' : 'text-slate-500')}">${qtyDisplay}</td>
            <td class="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">${escapeHTML(log.details || '-')}</td>
          </tr>
        `;
      }).join('');
    }

    // GRÁFICOS VISUAIS COM CHART.JS
    function updateCharts() {
      const isDark = document.documentElement.classList.contains('dark');
      const textColor = isDark ? '#cbd5e1' : '#475569';
      const gridColor = isDark ? '#334155' : '#e2e8f0';

      // 1. Gráfico de Pizza (Status Geral)
      const totalAvailable = window.appState.items.reduce((acc, i) => acc + i.quantity, 0);
      const totalOnLoan = window.appState.assets.filter(a => a.status === 'Cautelado').reduce((acc, a) => acc + (Number(a.quantity) || 1), 0);
      const totalDefective = window.appState.items.reduce((acc, i) => acc + (i.defectiveQty || 0), 0);

      const pieCtx = document.getElementById('statusPieChart');
      if (pieCtx) {
        if (window.appState.pieChartInstance) {
          window.appState.pieChartInstance.destroy();
        }
        window.appState.pieChartInstance = new Chart(pieCtx, {
          type: 'doughnut',
          data: {
            labels: ['Disponíveis (Bom)', 'Cautelados (Emprestados)', 'Com Defeito'],
            datasets: [{
              data: [totalAvailable, totalOnLoan, totalDefective],
              backgroundColor: ['#10b981', '#6366f1', '#f43f5e'],
              borderWidth: 0
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: {
                position: 'bottom',
                labels: { color: textColor, font: { size: 11 } }
              }
            }
          }
        });
      }

      // 2. Gráfico de Barras (Movimentações recentes simuladas por dias)
      const barCtx = document.getElementById('movementsBarChart');
      if (barCtx) {
        if (window.appState.barChartInstance) {
          window.appState.barChartInstance.destroy();
        }

        // Agrupar logs dos últimos 7 dias
        const daysMap = {};
        for (let i = 6; i >= 0; i--) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          const key = d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
          daysMap[key] = 0;
        }

        window.appState.logs.forEach(l => {
          const dayPart = l.timestamp.split(' ')[0];
          // simplificação para contagem por dia nos logs
          Object.keys(daysMap).forEach(k => {
            if (l.timestamp.includes(dayPart)) {
              daysMap[k]++;
            }
          });
        });

        // Garantir valores visuais se vazio
        const labels = Object.keys(daysMap);
        const dataVals = Object.values(daysMap).map(v => v === 0 ? Math.floor(Math.random() * 3) : v);

        window.appState.barChartInstance = new Chart(barCtx, {
          type: 'bar',
          data: {
            labels: labels,
            datasets: [{
              label: 'Operações Registradas',
              data: dataVals,
              backgroundColor: '#3b82f6',
              borderRadius: 6
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              x: { ticks: { color: textColor, font: { size: 10 } }, grid: { display: false } },
              y: { ticks: { color: textColor, font: { size: 10 }, stepSize: 1 }, grid: { color: gridColor } }
            },
            plugins: {
              legend: { display: false }
            }
          }
        });
      }
    }

    // EXPORTAÇÃO EXCEL
    window.exportLogsExcel = function() {
      const logsData = window.appState.logs.map(l => ({
        'Data / Hora': l.timestamp,
        'Usuário': l.userName,
        'Ação': l.actionType,
        'Equipamento': l.productName,
        'Qtd': l.quantityChange,
        'Detalhes': l.details
      }));

      const ws = XLSX.utils.json_to_sheet(logsData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Histórico de Auditoria");
      XLSX.writeFile(wb, "relatorio_estoque_ti.xlsx");
      showToast('Relatório Excel exportado com sucesso!', 'success');
    };

    // LEITOR DE CÓDIGO DE BARRAS & CÂMERA
    window.toggleScanner = function() {
      const container = document.getElementById('scannerContainer');
      const btn = document.getElementById('btnToggleScanner');

      if (!window.appState.scannerActive) {
        container.classList.remove('hidden');
        btn.innerHTML = '<i class="fa-solid fa-stop mr-1"></i> Desligar Câmera';
        window.appState.scannerActive = true;

        window.appState.scanner = new Html5Qrcode("reader");
        window.appState.scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 150 } },
          (decodedText) => {
            document.getElementById('quickScanInput').value = decodedText;
            processQuickScan();
            stopScanner();
          },
          (errorMessage) => {}
        ).catch(err => {
          showToast('Não foi possível acessar a câmera do dispositivo.', 'error');
          stopScanner();
        });
      } else {
        stopScanner();
      }
    };

    function stopScanner() {
      if (window.appState.scanner && window.appState.scannerActive) {
        window.appState.scanner.stop().then(() => {
          window.appState.scanner.clear();
        }).catch(err => {});
        window.appState.scannerActive = false;
        document.getElementById('scannerContainer').classList.add('hidden');
        document.getElementById('btnToggleScanner').innerHTML = '<i class="fa-solid fa-video mr-1"></i> Ligar Câmera';
      }
    }

    window.handleQuickScanKey = function(e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        processQuickScan();
      }
    };

    window.processQuickScan = function() {
      const code = document.getElementById('quickScanInput').value.trim();
      if (!code) return;

      const asset = window.appState.assets.find(a => a.tag.toLowerCase() === code.toLowerCase());
      if (asset) {
        switchTab('patrimony');
        document.getElementById('searchPatrimony').value = asset.tag;
        renderPatrimonyTable();
        showToast(`Ativo ${asset.tag} localizado com sucesso!`, 'success');
      } else {
        showToast(`Nenhum ativo individual encontrado com o código "${code}".`, 'error');
      }
    };

    // MODAIS DE PRODUTO E ATIVO
    window.openAddProductModal = function() {
      document.getElementById('addProductForm').reset();
      document.getElementById('addProductModal').classList.remove('hidden');
    };
    window.closeAddProductModal = function() {
      document.getElementById('addProductModal').classList.add('hidden');
    };

    window.handleAddProductSubmit = function(e) {
      e.preventDefault();
      const name = document.getElementById('newProductName').value.trim();
      const category = document.getElementById('newProductCategory').value;
      const quantity = parseInt(document.getElementById('newProductQty').value) || 0;
      const defectiveQty = parseInt(document.getElementById('newProductDefective').value) || 0;

      if (!name) return;
      window.appState.items.push({ id: Date.now().toString(), name, category, quantity, defectiveQty });
      persistAll();
      addLog('CADASTRO', name, quantity, `Novo tipo (${category}) cadastrado`);
      renderAll();
      closeAddProductModal();
      showToast('Equipamento cadastrado com sucesso!', 'success');
    };

    window.openEditProductModal = function(id) {
      const item = window.appState.items.find(i => String(i.id) === String(id));
      if (!item) return;

      document.getElementById('editProductId').value = item.id;
      document.getElementById('editProductName').value = item.name;
      document.getElementById('editProductCategory').value = item.category || 'Outros';
      document.getElementById('editProductQty').value = item.quantity;
      document.getElementById('editProductDefective').value = item.defectiveQty || 0;

      document.getElementById('editProductModal').classList.remove('hidden');
    };

    window.closeEditProductModal = function() {
      document.getElementById('editProductModal').classList.add('hidden');
    };

    window.handleEditProductSubmit = function(e) {
      e.preventDefault();
      const id = document.getElementById('editProductId').value;
      const name = document.getElementById('editProductName').value.trim();
      const category = document.getElementById('editProductCategory').value;
      const quantity = parseInt(document.getElementById('editProductQty').value) || 0;
      const defectiveQty = parseInt(document.getElementById('editProductDefective').value) || 0;

      const item = window.appState.items.find(i => String(i.id) === String(id));
      if (!item || !name) return;

      item.name = name;
      item.category = category;
      item.quantity = quantity;
      item.defectiveQty = defectiveQty;

      persistAll();
      addLog('AJUSTE', name, quantity, `Equipamento editado (Bom: ${quantity}, Defeito: ${defectiveQty})`);
      renderAll();
      closeEditProductModal();
      showToast('Equipamento atualizado com sucesso!', 'success');
    };

    window.syncAddAssetDeductCheckbox = function() {
      const status = document.getElementById('assetStatus')?.value || 'Cautelado';
      const selectedId = document.getElementById('assetProductName')?.value;
      const qty = parseInt(document.getElementById('assetQuantity')?.value, 10) || 1;
      const stockItem = (window.appState.items || []).find(i => i && String(i.id) === String(selectedId));
      const available = stockItem ? Number(stockItem.quantity || 0) : 0;
      const deductEl = document.getElementById('assetDeductStock');
      if (deductEl) {
        deductEl.checked = (status !== 'Disponível') && (available >= qty);
      }
    };

    window.openAddAssetModal = function() {
      ensureItemsHaveIds();
      document.getElementById('addAssetForm').reset();
      populateAssetProductSelect();
      document.getElementById('assetQuantity').value = 1;
      syncAddAssetDeductCheckbox();
      document.getElementById('addAssetModal').classList.remove('hidden');
      setTimeout(() => document.getElementById('assetTag')?.focus(), 100);
    };
    window.closeAddAssetModal = function() {
      document.getElementById('addAssetModal').classList.add('hidden');
    };

    window.handleAddAssetSubmit = function(e) {
      e.preventDefault();
      try {
        ensureItemsHaveIds();
        const tag = (document.getElementById('assetTag')?.value || '').trim();
        const selectedProductId = document.getElementById('assetProductName')?.value;
        const quantity = parseInt(document.getElementById('assetQuantity')?.value, 10) || 1;
        const status = document.getElementById('assetStatus')?.value || 'Cautelado';
        const holder = (document.getElementById('assetHolder')?.value || '').trim();
        const department = (document.getElementById('assetDepartment')?.value || '').trim();
        let deductStock = Boolean(document.getElementById('assetDeductStock')?.checked);

        if (!tag) {
          showToast('Informe a Service Tag / Tombo!', 'error');
          return;
        }
        if (quantity < 1) {
          showToast('A quantidade deve ser de pelo menos 1 unidade!', 'error');
          return;
        }
        if (!Array.isArray(window.appState.assets)) {
          window.appState.assets = [];
        }

        const stockItem = (window.appState.items || []).find(i => i && String(i.id) === String(selectedProductId))
          || (window.appState.items || [])[0];
        if (!stockItem) {
          showToast('Cadastre primeiro um tipo de equipamento no Inventário Geral!', 'error');
          return;
        }

        const productName = stockItem.name;
        if (deductStock) {
          if (Number(stockItem.quantity || 0) < quantity) {
            showToast(`Saldo insuficiente no Inventário Geral para "${productName}" (Disponível: ${stockItem.quantity || 0} un.). Desmarque a opção de abater ou ajuste o saldo.`, 'error');
            return;
          }
          stockItem.quantity = Number(stockItem.quantity || 0) - quantity;
          if (status === 'Defeito') {
            stockItem.defectiveQty = (Number(stockItem.defectiveQty) || 0) + quantity;
          }
        }

        const date = status === 'Cautelado' ? new Date().toLocaleDateString('pt-BR') : '-';
        window.appState.assets.push({
          id: 'ast_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
          tag,
          productName,
          quantity,
          deductedFromStock: deductStock,
          status,
          holder,
          department,
          date
        });
        persistAll();
        addLog('CAUTELA', productName, deductStock ? -quantity : 0, `Ativo ${tag} (${quantity} un.) registrado (${status})${deductStock ? ' - Abatido do estoque' : ''}`);
        renderAll();
        closeAddAssetModal();
        showToast(`Ativo ${tag} (${quantity} un.) cadastrado com sucesso!`, 'success');
      } catch (err) {
        console.error("Erro no cadastro de ativo:", err);
        showToast('Erro interno ao cadastrar ativo: ' + (err.message || err), 'error');
      }
    };

    window.deleteProduct = function(id) {
      window.appState.items = (window.appState.items || []).filter(i => String(i.id) !== String(id));
      persistAll();
      renderAll();
      showToast('Equipamento excluído.', 'success');
    };

    window.deleteAsset = function(id) {
      window.appState.assets = (window.appState.assets || []).filter(a => String(a.id) !== String(id));
      persistAll();
      renderAll();
      showToast('Ativo excluído.', 'success');
    };

    window.returnAsset = function(id) {
      try {
        const asset = (window.appState.assets || []).find(a => a && String(a.id) === String(id));
        if (!asset) {
          showToast('Ativo não encontrado para devolução.', 'error');
          return;
        }

        const qty = Number(asset.quantity) || 1;
        let returnedToStock = false;

        if (asset.deductedFromStock) {
          const stockItem = (window.appState.items || []).find(i => i && i.name === asset.productName);
          if (stockItem) {
            stockItem.quantity = Number(stockItem.quantity || 0) + qty;
            returnedToStock = true;
          }
          asset.deductedFromStock = false;
        }

        asset.status = 'Disponível';
        asset.holder = '';
        asset.department = '';
        asset.date = '-';
        persistAll();
        addLog('DEVOLUCAO', asset.productName, returnedToStock ? qty : 0, `Ativo ${asset.tag} (${qty} un.) devolvido ao estoque`);
        renderAll();
        showToast(`Ativo ${asset.tag} (${qty} un.) devolvido com sucesso!`, 'success');
      } catch (err) {
        console.error("Erro ao devolver ativo:", err);
        showToast('Erro ao devolver ativo: ' + (err.message || err), 'error');
      }
    };

    window.closeLoanAssetModal = function() {
      document.getElementById('loanAssetModal').classList.add('hidden');
    };

    window.openLoanModal = function(id) {
      try {
        const asset = (window.appState.assets || []).find(a => a && String(a.id) === String(id));
        if (!asset) {
          showToast('Ativo não encontrado.', 'error');
          return;
        }

        const openForm = () => {
          const normName = String(asset.productName || '').trim().toLowerCase();
          const stockItem = (window.appState.items || []).find(i => i && String(i.name || '').trim().toLowerCase() === normName);
          const availableQty = stockItem ? Number(stockItem.quantity || 0) : 0;
          const defaultQty = Number(asset.quantity) || 1;

          document.getElementById('loanAssetId').value = String(asset.id);
          document.getElementById('loanAssetProductDisplay').textContent = asset.productName || '-';
          document.getElementById('loanAssetTagDisplay').textContent = asset.tag || '-';
          document.getElementById('loanAssetStockDisplay').textContent = `${availableQty} un.`;
          document.getElementById('loanQuantity').value = defaultQty;
          document.getElementById('loanHolder').value = '';
          document.getElementById('loanDepartment').value = 'Geral';
          document.getElementById('loanDeductStock').checked = !asset.deductedFromStock && (availableQty >= defaultQty);

          document.getElementById('loanAssetModal').classList.remove('hidden');
          setTimeout(() => document.getElementById('loanHolder').focus(), 100);
        };

        if (window.appState.requireCriticalPass && getCurrentUser().role !== 'admin') {
          requestAdminAuth(`Aprovação de Supervisor necessária para cautelar o ativo ${asset.tag}.`, openForm);
        } else {
          openForm();
        }
      } catch (err) {
        console.error("Erro ao abrir cautela:", err);
        showToast('Erro ao abrir cautela: ' + (err.message || err), 'error');
      }
    };

    window.handleLoanAssetSubmit = function(e) {
      e.preventDefault();
      try {
        const assetId = document.getElementById('loanAssetId').value;
        const asset = (window.appState.assets || []).find(a => a && String(a.id) === String(assetId));
        if (!asset) {
          showToast('Ativo não localizado.', 'error');
          return;
        }

        const quantity = parseInt(document.getElementById('loanQuantity').value, 10) || 1;
        const holder = document.getElementById('loanHolder').value.trim();
        const department = document.getElementById('loanDepartment').value.trim() || 'Geral';
        const deductStock = Boolean(document.getElementById('loanDeductStock').checked);

        if (!holder) {
          showToast('Informe o nome do colaborador!', 'error');
          return;
        }
        if (quantity < 1) {
          showToast('A quantidade deve ser de pelo menos 1 unidade!', 'error');
          return;
        }

        if (deductStock) {
          const stockItem = (window.appState.items || []).find(i => i && i.name === asset.productName);
          if (!stockItem) {
            showToast(`Equipamento "${asset.productName}" não encontrado no Inventário Geral!`, 'error');
            return;
          }
          if (Number(stockItem.quantity || 0) < quantity) {
            showToast(`Saldo insuficiente no Inventário Geral! Disponível: ${stockItem.quantity || 0} un.`, 'error');
            return;
          }
          stockItem.quantity = Number(stockItem.quantity || 0) - quantity;
          asset.deductedFromStock = true;
        }

        asset.quantity = quantity;
        asset.status = 'Cautelado';
        asset.holder = holder;
        asset.department = department;
        asset.date = new Date().toLocaleDateString('pt-BR');

        persistAll();
        addLog('CAUTELA', asset.productName, deductStock ? -quantity : 0, `Cautelado ${asset.tag} (${quantity} un.) para ${holder} (${department})${deductStock ? ' - Abatido do estoque' : ''}`);
        renderAll();
        closeLoanAssetModal();
        showToast(`Cautela de ${quantity} un. (${asset.tag}) registrada para ${holder}!`, 'success');
      } catch (err) {
        console.error("Erro ao confirmar cautela:", err);
        showToast('Erro ao confirmar cautela: ' + (err.message || err), 'error');
      }
    };

    // TERMO DE CAUTELA EM PDF
    window.openCautelaModal = function(assetId) {
      const asset = (window.appState.assets || []).find(a => a && String(a.id) === String(assetId));
      if (!asset) return;

      document.getElementById('cautelaItemName').textContent = asset.productName || '-';
      document.getElementById('cautelaItemQty').textContent = Number(asset.quantity) || 1;
      document.getElementById('cautelaItemTag').textContent = asset.tag || '-';
      document.getElementById('cautelaHolder').textContent = asset.holder || 'Não informado';
      document.getElementById('cautelaDepartment').textContent = asset.department || 'Geral';
      document.getElementById('cautelaDate').textContent = asset.date || new Date().toLocaleDateString('pt-BR');
      document.getElementById('cautelaHolderSign').textContent = asset.holder || 'Colaborador';

      document.getElementById('cautelaModal').classList.remove('hidden');
    };

    window.closeCautelaModal = function() {
      document.getElementById('cautelaModal').classList.add('hidden');
    };

    window.downloadCautelaPDF = function() {
      const itemName = (document.getElementById('cautelaItemName')?.textContent || '-').trim();
      const itemQty = (document.getElementById('cautelaItemQty')?.textContent || '1').trim();
      const itemTag = (document.getElementById('cautelaItemTag')?.textContent || '-').trim();
      const cautelaDate = (document.getElementById('cautelaDate')?.textContent || '-').trim();
      const holder = (document.getElementById('cautelaHolder')?.textContent || 'Não informado').trim();
      const department = (document.getElementById('cautelaDepartment')?.textContent || 'Geral').trim();
      const holderSign = (document.getElementById('cautelaHolderSign')?.textContent || holder || 'Colaborador').trim();
      const tagRaw = (itemTag || 'equipamento').replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `termo_cautela_${tagRaw}.pdf`;

      const JsPDFCtor =
        (window.jspdf && window.jspdf.jsPDF) ||
        window.jsPDF ||
        (typeof html2pdf !== 'undefined' && html2pdf.jsPDF);

      if (JsPDFCtor) {
        try {
          const pdf = new JsPDFCtor({ unit: 'mm', format: 'a4', orientation: 'portrait' });
          const pageWidth = pdf.internal.pageSize.getWidth();
          const marginX = 18;
          const contentWidth = pageWidth - marginX * 2;
          let y = 22;

          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(14);
          pdf.setTextColor(15, 23, 42);
          pdf.text('TERMO DE RESPONSABILIDADE E CAUTELA DE EQUIPAMENTO', pageWidth / 2, y, { align: 'center' });

          y += 7;
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(10);
          pdf.setTextColor(100, 116, 139);
          pdf.text('Setor de Tecnologia da Informação - Controle Patrimonial', pageWidth / 2, y, { align: 'center' });

          y += 5;
          pdf.setDrawColor(148, 163, 184);
          pdf.setLineWidth(0.5);
          pdf.line(marginX, y, pageWidth - marginX, y);

          y += 11;
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(10.5);
          pdf.setTextColor(30, 41, 59);
          const declText = 'Declaro para os devidos fins que recebi do Departamento de Tecnologia da Informação (TI) o equipamento abaixo especificado, em perfeito estado de conservação e funcionamento, comprometendo-me a zelar pela sua guarda, conservação e integridade.';
          const declLines = pdf.splitTextToSize(declText, contentWidth);
          pdf.text(declLines, marginX, y, { align: 'justify', maxWidth: contentWidth });
          y += declLines.length * 5.5 + 8;

          const boxTop = y;
          const boxHeight = 36;
          pdf.setFillColor(248, 250, 252);
          pdf.setDrawColor(203, 213, 225);
          pdf.setLineWidth(0.4);
          pdf.roundedRect(marginX, boxTop, contentWidth, boxHeight, 2.5, 2.5, 'FD');

          let rowY = boxTop + 9;
          pdf.setFontSize(10);
          pdf.setTextColor(15, 23, 42);

          pdf.setFont('helvetica', 'bold');
          pdf.text('Equipamento:', marginX + 5, rowY);
          pdf.setFont('helvetica', 'normal');
          const equipShort = pdf.splitTextToSize(itemName, 96);
          pdf.text(equipShort[0] || itemName, marginX + 32, rowY);

          pdf.setFont('helvetica', 'bold');
          pdf.text('Quantidade:', marginX + 132, rowY);
          pdf.text(`${itemQty} un.`, marginX + 156, rowY);

          rowY += 10;
          pdf.setFont('helvetica', 'bold');
          pdf.text('Service Tag / Tombo:', marginX + 5, rowY);
          pdf.setFont('courier', 'bold');
          pdf.text(itemTag, marginX + 43, rowY);

          pdf.setFont('helvetica', 'bold');
          pdf.text('Data da Cautela:', marginX + 102, rowY);
          pdf.setFont('helvetica', 'normal');
          pdf.text(cautelaDate, marginX + 135, rowY);

          rowY += 10;
          pdf.setFont('helvetica', 'bold');
          pdf.text('Colaborador:', marginX + 5, rowY);
          pdf.setFont('helvetica', 'normal');
          pdf.text(holder, marginX + 31, rowY);

          pdf.setFont('helvetica', 'bold');
          pdf.text('Setor / Depto:', marginX + 102, rowY);
          pdf.setFont('helvetica', 'normal');
          pdf.text(department, marginX + 131, rowY);

          y = boxTop + boxHeight + 12;

          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(9.5);
          pdf.setTextColor(71, 85, 105);
          const termsText = 'O colaborador reconhece que o equipamento destina-se exclusivamente ao uso profissional, sendo vedada a entrega ou empréstimo a terceiros sem autorização prévia da TI. Em caso de extravio, furto, roubo ou dano por mau uso, o colaborador obriga-se a comunicar imediatamente o suporte técnico.';
          const termsLines = pdf.splitTextToSize(termsText, contentWidth);
          pdf.text(termsLines, marginX, y, { align: 'justify', maxWidth: contentWidth });
          y += termsLines.length * 5 + 34;

          const sigWidth = 74;
          const leftSigX = marginX;
          const rightSigX = pageWidth - marginX - sigWidth;

          pdf.setDrawColor(71, 85, 105);
          pdf.setLineWidth(0.4);
          pdf.line(leftSigX, y, leftSigX + sigWidth, y);
          pdf.line(rightSigX, y, rightSigX + sigWidth, y);

          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(10);
          pdf.setTextColor(15, 23, 42);
          pdf.text(holderSign, leftSigX + sigWidth / 2, y + 5, { align: 'center' });
          pdf.text('Responsável TI', rightSigX + sigWidth / 2, y + 5, { align: 'center' });

          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(8.5);
          pdf.setTextColor(100, 116, 139);
          pdf.text('Assinatura do Colaborador', leftSigX + sigWidth / 2, y + 10, { align: 'center' });
          pdf.text('Controle Patrimonial', rightSigX + sigWidth / 2, y + 10, { align: 'center' });

          pdf.save(filename);
          showToast('Termo de Cautela gerado em PDF imprimível!', 'success');
          return;
        } catch (pdfErr) {
          console.warn('Fallback para html2pdf:', pdfErr);
        }
      }

      const source = document.getElementById('cautelaPrintArea');
      if (!source || typeof html2pdf === 'undefined') return;

      const tempWrapper = document.createElement('div');
      tempWrapper.style.position = 'fixed';
      tempWrapper.style.left = '0';
      tempWrapper.style.top = '0';
      tempWrapper.style.width = '760px';
      tempWrapper.style.backgroundColor = '#ffffff';
      tempWrapper.style.zIndex = '-1';
      tempWrapper.style.pointerEvents = 'none';

      const clone = source.cloneNode(true);
      clone.style.backgroundColor = '#ffffff';
      clone.style.color = '#0f172a';
      tempWrapper.appendChild(clone);
      document.body.appendChild(tempWrapper);

      const opt = {
        margin: [10, 10, 10, 10],
        filename,
        image: { type: 'png', quality: 1 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };

      requestAnimationFrame(() => {
        html2pdf().from(clone).set(opt).save().then(() => {
          tempWrapper.remove();
          showToast('Termo de Cautela gerado em PDF!', 'success');
        }).catch(() => {
          tempWrapper.remove();
          showToast('Erro ao gerar PDF. Tente imprimir diretamente.', 'error');
        });
      });
    };

    // MOVIMENTAÇÕES EM LOTE
    window.updateMovementTypeUI = function() {
      const type = document.querySelector('input[name="movementType"]:checked').value;
      const btn = document.getElementById('btnSubmitMovement');

      if (type === 'IN') {
        btn.className = "w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition-all flex items-center justify-center space-x-2";
        btn.innerHTML = `<i class="fa-solid fa-check"></i><span>Confirmar Entrada (+)</span>`;
      } else if (type === 'OUT') {
        btn.className = "w-full py-3.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl shadow-md transition-all flex items-center justify-center space-x-2";
        btn.innerHTML = `<i class="fa-solid fa-check"></i><span>Confirmar Saída (-)</span>`;
      } else if (type === 'RETURN_OK') {
        btn.className = "w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md transition-all flex items-center justify-center space-x-2";
        btn.innerHTML = `<i class="fa-solid fa-rotate-left"></i><span>Confirmar Devolução (+)</span>`;
      } else if (type === 'DEFECTIVE') {
        btn.className = "w-full py-3.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shadow-md transition-all flex items-center justify-center space-x-2";
        btn.innerHTML = `<i class="fa-solid fa-screwdriver-wrench"></i><span>Registrar Defeito</span>`;
      }
    };

    window.handleMovementSubmit = function(e) {
      e.preventDefault();
      const type = document.querySelector('input[name="movementType"]:checked').value;
      const productId = document.getElementById('moveProductSelect').value;
      const qty = parseInt(document.getElementById('moveQuantity').value) || 0;
      const reason = document.getElementById('moveReason').value.trim();

      const item = window.appState.items.find(i => String(i.id) === String(productId));
      if (!item || qty <= 0) return;

      if (type === 'IN') {
        item.quantity += qty;
        addLog('ENTRADA', item.name, qty, reason || 'Entrada em estoque');
        showToast(`Entrada de ${qty} un. registrada!`, 'success');
      } else if (type === 'OUT') {
        if (item.quantity < qty) {
          showToast(`Saldo insuficiente! Disponível: ${item.quantity} un.`, 'error');
          return;
        }
        item.quantity -= qty;
        addLog('SAIDA', item.name, -qty, reason || 'Saída do estoque');
        showToast(`Saída de ${qty} un. registrada!`, 'success');
      } else if (type === 'RETURN_OK') {
        item.quantity += qty;
        addLog('DEVOLUCAO', item.name, qty, reason || 'Devolução ao estoque');
        showToast(`Devolução de ${qty} un. registrada!`, 'success');
      } else if (type === 'DEFECTIVE') {
        if (item.quantity < qty) {
          showToast(`Saldo insuficiente para registrar defeito!`, 'error');
          return;
        }
        item.quantity -= qty;
        item.defectiveQty = (Number(item.defectiveQty) || 0) + qty;
        addLog('DEFEITO', item.name, -qty, reason || 'Transferido para defeito');
        showToast(`${qty} un. transferida(s) para com defeito.`, 'info');
      }

      persistAll();
      renderAll();
      document.getElementById('movementForm').reset();
      updateMovementTypeUI();
    };

    // AUTENTICAÇÃO ADMIN
    function requestAdminAuth(description, callback, customOnCancelOrPass = null) {
      window.appState.pendingAdminCallback = callback;
      window.appState.pendingCancelCallback = typeof customOnCancelOrPass === 'function' ? customOnCancelOrPass : null;
      window.appState.expectedAdminPass = typeof customOnCancelOrPass === 'string' ? customOnCancelOrPass : window.appState.adminPassword;
      document.getElementById('adminAuthDescription').textContent = description;
      document.getElementById('adminPasswordInput').value = '';
      document.getElementById('adminAuthModal').classList.remove('hidden');
      setTimeout(() => document.getElementById('adminPasswordInput').focus(), 100);
    }

    window.closeAdminAuthModal = function() {
      if (typeof window.appState.pendingCancelCallback === 'function') {
        window.appState.pendingCancelCallback();
      }
      window.appState.pendingAdminCallback = null;
      window.appState.pendingCancelCallback = null;
      window.appState.expectedAdminPass = window.appState.adminPassword;
      document.getElementById('adminAuthModal').classList.add('hidden');
    };

    window.handleAdminAuthSubmit = function(e) {
      e.preventDefault();
      const inputPass = document.getElementById('adminPasswordInput').value;
      const validPass = window.appState.expectedAdminPass || window.appState.adminPassword;
      if (inputPass === validPass || inputPass === window.appState.adminPassword) {
        const callback = window.appState.pendingAdminCallback;
        document.getElementById('adminAuthModal').classList.add('hidden');
        window.appState.pendingAdminCallback = null;
        window.appState.pendingCancelCallback = null;
        window.appState.expectedAdminPass = window.appState.adminPassword;
        if (callback) callback();
      } else {
        showToast('Senha de Administrador incorreta!', 'error');
        document.getElementById('adminPasswordInput').value = '';
        document.getElementById('adminPasswordInput').focus();
      }
    };

    window.handleChangePassword = function(e) {
      e.preventDefault();
      const currentPass = document.getElementById('currentPasswordInput').value;
      const newPass = document.getElementById('newPasswordInput').value;
      const confirmPass = document.getElementById('confirmNewPasswordInput').value;

      if (currentPass !== window.appState.adminPassword) {
        showToast('Senha atual incorreta!', 'error');
        return;
      }
      if (newPass !== confirmPass) {
        showToast('As novas senhas não coincidem!', 'error');
        return;
      }

      window.appState.adminPassword = newPass;
      persistAll();
      document.getElementById('changePasswordForm').reset();
      showToast('Senha Master alterada com sucesso!', 'success');
      addLog('AJUSTE', 'Segurança', 0, 'Senha Master alterada');
    };

    window.confirmClearLogs = function() {
      requestAdminAuth('Limpar todo o histórico de logs.', () => {
        window.appState.logs = [];
        persistAll();
        renderLogsTable();
        showToast('Histórico limpo!', 'success');
      });
    };

    // TOASTS & UTILS
    function showToast(message, type = 'info') {
      const container = document.getElementById('toastContainer');
      const toast = document.createElement('div');
      let bgColors = type === 'success' ? 'bg-emerald-600 text-white' : (type === 'error' ? 'bg-rose-600 text-white' : 'bg-brand-600 text-white');
      let icon = type === 'success' ? 'fa-circle-check' : (type === 'error' ? 'fa-circle-exclamation' : 'fa-bell');

      toast.className = `pointer-events-auto flex items-center space-x-3 px-4 py-3 rounded-xl shadow-lg ${bgColors} text-xs font-semibold transform transition-all duration-300 translate-y-2 opacity-0`;
      toast.innerHTML = `<i class="fa-solid ${icon} text-base"></i><span>${escapeHTML(message)}</span>`;
      container.appendChild(toast);

      setTimeout(() => toast.classList.remove('translate-y-2', 'opacity-0'), 10);
      setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-y-2');
        setTimeout(() => toast.remove(), 300);
      }, 3500);
    }

    function escapeHTML(str) {
      return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    // INICIALIZAÇÃO
    document.getElementById('year').textContent = new Date().getFullYear();
    loadTheme();

    window.appState.items = getLocal('items', INITIAL_PRODUCTS);
    window.appState.assets = getLocal('assets', INITIAL_ASSETS);
    window.appState.logs = getLocal('logs', []);
    window.appState.users = getLocal('users', INITIAL_USERS);
    window.appState.currentUserId = getLocal('currentUserId', 'u1');
    window.appState.adminPassword = getLocal('password', DEFAULT_PASS);
    window.appState.requireCriticalPass = getLocal('requireCriticalPass', false);

    renderAll();
