import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

    const SUPABASE_URL = 'https://bnlbgtqrewepqnlswjai.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_ZNDMse00F1fLNYVwCWOt5g_0evCBhhj';
    const TABLE = 'speedmais_app_state';
    const ROW_ID = 'main';

    const dot = document.getElementById('cloudStatusDot');
    const textEl = document.getElementById('cloudStatusText');
    const setStatus = (message, color = 'emerald') => {
      if (textEl) textEl.textContent = message;
      if (dot) dot.className = `w-2 h-2 rounded-full bg-${color}-500`;
    };

    const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
    let applyingRemote = false;
    let saveTimer = null;
    let saveQueue = Promise.resolve();

    function collectState() {
      return {
        items: window.appState.items || [],
        assets: window.appState.assets || [],
        logs: window.appState.logs || [],
        users: window.appState.users || [],
        currentUserId: window.appState.currentUserId || 'u1',
        adminPassword: window.appState.adminPassword || '257010',
        requireCriticalPass: !!window.appState.requireCriticalPass,
        theme: localStorage.getItem('stock_patrimony_theme') || 'light'
      };
    }

    function applyState(state) {
      applyingRemote = true;
      window.appState.items = Array.isArray(state.items) ? state.items : [];
      window.appState.assets = Array.isArray(state.assets) ? state.assets : [];
      window.appState.logs = Array.isArray(state.logs) ? state.logs : [];
      if (Array.isArray(state.users) && state.users.length) window.appState.users = state.users;
      if (state.currentUserId) window.appState.currentUserId = state.currentUserId;
      if (state.adminPassword) window.appState.adminPassword = state.adminPassword;
      if (typeof state.requireCriticalPass === 'boolean') window.appState.requireCriticalPass = state.requireCriticalPass;
      saveLocal('items', window.appState.items);
      saveLocal('assets', window.appState.assets);
      saveLocal('logs', window.appState.logs);
      saveLocal('users', window.appState.users);
      saveLocal('currentUserId', window.appState.currentUserId);
      saveLocal('password', window.appState.adminPassword);
      saveLocal('requireCriticalPass', window.appState.requireCriticalPass);
      if (state.theme) localStorage.setItem('stock_patrimony_theme', state.theme);
      try { window.renderAll(); } catch (e) { console.error('Falha ao atualizar a tela:', e); }
      applyingRemote = false;
    }

    async function saveCloudState() {
      if (applyingRemote) return;
      const payload = { id: ROW_ID, state: collectState(), updated_at: new Date().toISOString() };
      saveQueue = saveQueue.catch(() => {}).then(async () => {
        const { error } = await supabase.from(TABLE).upsert(payload, { onConflict: 'id' });
        if (error) throw error;
      });
      try {
        await saveQueue;
        setStatus('Conectado ao Supabase (Sincronizado)', 'emerald');
      } catch (error) {
        console.error('Erro ao salvar no Supabase:', error);
        setStatus('Erro ao salvar na nuvem: ' + (error.message || 'verifique a tabela e as permissões'), 'rose');
      }
    }

    window.appState.cloudSyncFn = () => {
      if (applyingRemote) return;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveCloudState, 300);
    };

    async function startCloud() {
      setStatus('Conectando ao Supabase...', 'amber');
      const { data, error } = await supabase.from(TABLE).select('state').eq('id', ROW_ID).maybeSingle();
      if (error) throw error;
      if (data && data.state) {
        applyState(data.state);
      } else {
        // Primeiro acesso: inicia vazio, sem dados de demonstração.
        window.appState.items = [];
        window.appState.assets = [];
        window.appState.logs = [];
        saveLocal('items', []);
        saveLocal('assets', []);
        saveLocal('logs', []);
        await saveCloudState();
        window.renderAll();
      }

      supabase.channel('speedmais-app-state')
        .on('postgres_changes', { event: '*', schema: 'public', table: TABLE, filter: `id=eq.${ROW_ID}` }, payload => {
          if (payload.new && payload.new.state) applyState(payload.new.state);
        })
        .subscribe(status => {
          if (status === 'SUBSCRIBED') setStatus('Conectado ao Supabase (Sincronização ativa)', 'emerald');
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setStatus('Supabase conectado; atualização em tempo real indisponível', 'amber');
        });
    }

    startCloud().catch(error => {
      console.error('Erro na conexão Supabase:', error);
      setStatus('Falha na conexão Supabase: ' + (error.message || 'verifique URL, chave e SQL'), 'rose');
      if (typeof window.showToast === 'function') window.showToast('Não foi possível conectar ao Supabase. Confira a conexão.', 'error');
    });
