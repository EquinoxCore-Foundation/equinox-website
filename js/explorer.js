/**
 * EquinoxScan — Live Equinox Core (EQX) L1 Block Explorer & Mempool Monitor
 * Zero dependencies, XSS-safe DOM rendering, rpc.json default loading, 5s auto-refresh.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'eqx_explorer_rpc_url';
  var REFRESH_MS = 5000;

  var state = {
    rpcUrl: '',
    defaultRpcUrl: 'https://testnet-rpc.equinoxfoundation.org/v1',
    timeoutMs: 4500,
    autoRefresh: true,
    timerId: null,
    isRefreshing: false
  };

  function el(id) {
    return document.getElementById(id);
  }

  function isValidHttpsUrl(value) {
    try {
      var parsed = new URL(value);
      return parsed.protocol === 'https:';
    } catch (_err) {
      return false;
    }
  }

  function formatTimestamp(ts) {
    if (typeof ts !== 'number' || !isFinite(ts) || ts <= 0) return '—';
    var ms = ts > 1e12 ? ts : ts * 1000;
    return new Date(ms).toLocaleString();
  }

  function shortHash(hash) {
    if (!hash || typeof hash !== 'string') return '—';
    if (hash.length <= 22) return hash;
    return hash.slice(0, 12) + '…' + hash.slice(-10);
  }

  function formatFee(feeAtomic) {
    if (typeof feeAtomic !== 'number' || !isFinite(feeAtomic)) return '—';
    var eqx = (feeAtomic / 1e8).toFixed(8);
    return feeAtomic.toLocaleString() + ' sat (' + eqx + ' EQX)';
  }

  function setStatus(isOnline, message) {
    var pill = el('expStatusPill');
    var text = el('expStatusText');
    if (pill) {
      pill.classList.toggle('is-online', isOnline);
      pill.classList.toggle('is-standby', !isOnline);
    }
    if (text) {
      text.textContent = message;
    }
  }

  function clearAndInsertRow(tbody, colSpan, message) {
    while (tbody.firstChild) {
      tbody.removeChild(tbody.firstChild);
    }
    var tr = document.createElement('tr');
    var td = document.createElement('td');
    td.colSpan = colSpan;
    td.className = 'empty-state-cell';
    td.textContent = message;
    tr.appendChild(td);
    tbody.appendChild(tr);
  }

  function renderBlocksTable(blocks, finalizedHeight) {
    var tbody = el('latestBlocksBody');
    if (!tbody) return;

    if (!blocks || blocks.length === 0) {
      clearAndInsertRow(
        tbody,
        6,
        'Testnet RPC Offline / Standby — Connect an active HTTPS RPC endpoint or run a local node to stream blocks.'
      );
      return;
    }

    while (tbody.firstChild) {
      tbody.removeChild(tbody.firstChild);
    }

    blocks.forEach(function (blk) {
      var tr = document.createElement('tr');

      var tdHeight = document.createElement('td');
      tdHeight.textContent = '#' + blk.height;
      tdHeight.style.fontWeight = '700';
      tdHeight.style.color = '#F5B731';

      var tdHash = document.createElement('td');
      tdHash.className = 'mono-truncate';
      tdHash.title = blk.hash || '';
      tdHash.textContent = shortHash(blk.hash);

      var tdTime = document.createElement('td');
      tdTime.textContent = formatTimestamp(blk.timestamp);

      var tdTx = document.createElement('td');
      tdTx.textContent = String(typeof blk.tx_count === 'number' ? blk.tx_count : 0);

      var tdNonce = document.createElement('td');
      tdNonce.textContent = typeof blk.nonce !== 'undefined' ? String(blk.nonce) : '—';

      var tdStatus = document.createElement('td');
      var badge = document.createElement('span');
      var isFinalized = typeof finalizedHeight === 'number' && blk.height <= finalizedHeight;
      badge.className = isFinalized ? 'badge badge-emerald' : 'badge badge-cyan';
      badge.textContent = isFinalized ? 'FINALIZED' : 'CONFIRMED';
      tdStatus.appendChild(badge);

      tr.appendChild(tdHeight);
      tr.appendChild(tdHash);
      tr.appendChild(tdTime);
      tr.appendChild(tdTx);
      tr.appendChild(tdNonce);
      tr.appendChild(tdStatus);
      tbody.appendChild(tr);
    });
  }

  function renderMempoolTable(entries, rpcOnline, pendingCount) {
    var tbody = el('liveMempoolBody');
    if (!tbody) return;

    if (!rpcOnline) {
      clearAndInsertRow(
        tbody,
        4,
        'Testnet RPC Offline / Standby — Pending mempool transactions appear here when connected.'
      );
      return;
    }

    if (!Array.isArray(entries) || entries.length === 0) {
      var msg =
        pendingCount > 0
          ? pendingCount + ' pending transaction(s) reported by node (detailed tx list endpoint unavailable).'
          : 'Mempool is currently empty (0 pending transactions).';
      clearAndInsertRow(tbody, 4, msg);
      return;
    }

    while (tbody.firstChild) {
      tbody.removeChild(tbody.firstChild);
    }

    entries.forEach(function (tx) {
      var tr = document.createElement('tr');
      var txid = typeof tx === 'string' ? tx : tx.txid || tx.hash || '—';
      var fee = typeof tx === 'object' && tx !== null ? tx.fee_atomic ?? tx.fee : null;
      var byteSize =
        typeof tx === 'object' && tx !== null ? tx.byte_size ?? tx.size ?? tx.bytes : null;

      var tdTx = document.createElement('td');
      tdTx.className = 'mono-truncate';
      tdTx.title = txid;
      tdTx.textContent = shortHash(txid);

      var tdFee = document.createElement('td');
      tdFee.textContent = typeof fee === 'number' ? formatFee(fee) : '—';

      var tdSize = document.createElement('td');
      tdSize.textContent = typeof byteSize === 'number' ? byteSize.toLocaleString() + ' B' : '—';

      var tdStatus = document.createElement('td');
      var badge = document.createElement('span');
      badge.className = 'badge badge-gold';
      badge.textContent = 'PENDING';
      tdStatus.appendChild(badge);

      tr.appendChild(tdTx);
      tr.appendChild(tdFee);
      tr.appendChild(tdSize);
      tr.appendChild(tdStatus);
      tbody.appendChild(tr);
    });
  }

  async function fetchMempoolEntries(rpcUrl, timeoutMs) {
    var methods = ['eqx_getMempool', 'eqx_getRawMempool'];
    for (var i = 0; i < methods.length; i++) {
      var res = await window.EQXSite.rpcPost(rpcUrl, methods[i], [], timeoutMs);
      if (Array.isArray(res)) {
        return res;
      }
      if (res && Array.isArray(res.transactions)) {
        return res.transactions;
      }
    }
    return [];
  }

  async function refreshExplorer() {
    if (state.isRefreshing) return;
    state.isRefreshing = true;

    var syncEl = el('expLastSync');
    try {
      var status = await window.EQXSite.rpcPost(
        state.rpcUrl,
        'eqx_getNodeStatus',
        [],
        state.timeoutMs
      );

      if (!status || typeof status.best_height !== 'number') {
        setStatus(false, 'Testnet RPC Offline / Standby');
        el('statChainId').textContent = '9333 (0x2475)';
        el('statBestHeight').textContent = 'Standby';
        el('statFinalized').textContent = '—';
        el('statPeers').textContent = '0';
        el('statMempool').textContent = '0 Pending';
        el('statUtxo').textContent = '21,000,000 EQX';
        renderBlocksTable([], 0);
        renderMempoolTable([], false, 0);
        if (syncEl) {
          syncEl.textContent = 'Last checked: ' + new Date().toLocaleTimeString() + ' (Offline/Standby)';
        }
        return;
      }

      var chainId = status.chain_id || 9333;
      var chainHex = '0x' + Number(chainId).toString(16);
      var bestH = status.best_height;
      var finH = typeof status.finalized_height === 'number' ? status.finalized_height : Math.max(0, bestH - 10);
      var mempoolCount = typeof status.mempool_tx_count === 'number' ? status.mempool_tx_count : 0;

      setStatus(true, 'Connected · Height #' + bestH.toLocaleString());
      el('statChainId').textContent = chainId + ' (' + chainHex + ')';
      el('statBestHeight').textContent = '#' + bestH.toLocaleString();
      el('statFinalized').textContent = '#' + finH.toLocaleString();
      el('statPeers').textContent = String(typeof status.active_peers === 'number' ? status.active_peers : 0);
      el('statMempool').textContent = mempoolCount + ' Pending';
      el('statUtxo').textContent =
        typeof status.utxo_count === 'number' ? status.utxo_count.toLocaleString() + ' UTXOs' : '21,000,000 EQX';

      // Fetch latest 10 blocks in parallel
      var blockHeights = [];
      var minH = Math.max(0, bestH - 9);
      for (var h = bestH; h >= minH; h--) {
        blockHeights.push(h);
      }

      var blockPromises = blockHeights.map(function (heightVal) {
        return window.EQXSite.rpcPost(state.rpcUrl, 'eqx_getBlockByHeight', [heightVal], state.timeoutMs);
      });
      var blockResults = await Promise.all(blockPromises);
      var validBlocks = blockResults.filter(function (b) {
        return b && typeof b.height === 'number';
      });
      renderBlocksTable(validBlocks, finH);

      var memEntries = await fetchMempoolEntries(state.rpcUrl, state.timeoutMs);
      renderMempoolTable(memEntries, true, mempoolCount);

      if (syncEl) {
        syncEl.textContent = 'Last synced: ' + new Date().toLocaleTimeString();
      }
    } finally {
      state.isRefreshing = false;
    }
  }

  async function handleSearch(event) {
    if (event) event.preventDefault();
    var input = el('explorerSearchInput');
    var out = el('explorerSearchResult');
    if (!input || !out) return;

    var q = input.value.trim();
    if (!q) {
      out.hidden = false;
      out.textContent = 'Enter a Block Height (e.g. 0), 64-char TxID (0x...), or Equinox Address (E... / eqx... / teqx...).';
      return;
    }

    out.hidden = false;
    out.textContent = 'Querying ' + state.rpcUrl + ' ...';

    if (/^\d+$/.test(q)) {
      var blk = await window.EQXSite.rpcPost(state.rpcUrl, 'eqx_getBlockByHeight', [Number(q)], state.timeoutMs);
      out.textContent = JSON.stringify(
        blk || {
          query_type: 'BLOCK_HEIGHT',
          height: Number(q),
          status: 'Block not found or Testnet RPC Offline / Standby',
          rpc_endpoint: state.rpcUrl
        },
        null,
        2
      );
      return;
    }

    if (/^(0x)?[0-9a-fA-F]{64}$/.test(q)) {
      var tx = await window.EQXSite.rpcPost(state.rpcUrl, 'eqx_getTransactionByHash', [q], state.timeoutMs);
      out.textContent = JSON.stringify(
        tx || {
          query_type: 'TRANSACTION_HASH',
          txid: q,
          status: 'Transaction not found in mempool/ledger or Testnet RPC Offline / Standby',
          rpc_endpoint: state.rpcUrl
        },
        null,
        2
      );
      return;
    }

    var results = await Promise.all([
      window.EQXSite.rpcPost(state.rpcUrl, 'eqx_validateAddress', [q], state.timeoutMs),
      window.EQXSite.rpcPost(state.rpcUrl, 'eqx_getBalance', [q], state.timeoutMs),
      window.EQXSite.rpcPost(state.rpcUrl, 'eqx_getAddressUtxos', [q], state.timeoutMs)
    ]);

    out.textContent = JSON.stringify(
      {
        query_type: 'ADDRESS_INSPECTION',
        address: q,
        rpc_endpoint: state.rpcUrl,
        validation: results[0] || 'RPC Offline / Unavailable',
        balance: results[1] || 'RPC Offline / Unavailable',
        utxos: results[2] || 'RPC Offline / Unavailable'
      },
      null,
      2
    );
  }

  function startAutoRefresh() {
    if (state.timerId) {
      window.clearInterval(state.timerId);
    }
    if (state.autoRefresh) {
      state.timerId = window.setInterval(refreshExplorer, REFRESH_MS);
    }
  }

  async function initExplorer() {
    var rpcInput = el('rpcUrlInput');
    var rpcForm = el('rpcConfigForm');
    var resetBtn = el('resetRpcBtn');
    var searchForm = el('explorerSearchForm');
    var toggleBtn = el('toggleAutoRefreshBtn');
    var refreshNowBtn = el('refreshNowBtn');

    if (window.EQXSite && window.EQXSite.loadEquinoxRpcCandidates) {
      var cfg = await window.EQXSite.loadEquinoxRpcCandidates();
      if (cfg.endpoints && cfg.endpoints.length > 0) {
        state.defaultRpcUrl = cfg.endpoints[0];
      }
      if (cfg.timeoutMs) {
        state.timeoutMs = cfg.timeoutMs;
      }
    }

    var savedUrl = '';
    try {
      savedUrl = window.localStorage.getItem(STORAGE_KEY) || '';
    } catch (_e) {}

    state.rpcUrl = isValidHttpsUrl(savedUrl) ? savedUrl : state.defaultRpcUrl;
    if (rpcInput) rpcInput.value = state.rpcUrl;

    if (rpcForm) {
      rpcForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var nextUrl = (rpcInput.value || '').trim();
        if (!isValidHttpsUrl(nextUrl)) {
          window.EQXSite.showToast('Please enter a valid HTTPS RPC URL (https://...)');
          rpcInput.focus();
          return;
        }
        state.rpcUrl = nextUrl;
        try {
          window.localStorage.setItem(STORAGE_KEY, nextUrl);
        } catch (_e) {}
        window.EQXSite.showToast('RPC endpoint updated: ' + nextUrl);
        refreshExplorer();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state.rpcUrl = state.defaultRpcUrl;
        if (rpcInput) rpcInput.value = state.defaultRpcUrl;
        try {
          window.localStorage.removeItem(STORAGE_KEY);
        } catch (_e) {}
        window.EQXSite.showToast('Reset to default rpc.json endpoint');
        refreshExplorer();
      });
    }

    if (searchForm) {
      searchForm.addEventListener('submit', handleSearch);
    }

    if (refreshNowBtn) {
      refreshNowBtn.addEventListener('click', function () {
        refreshExplorer();
      });
    }

    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        state.autoRefresh = !state.autoRefresh;
        toggleBtn.textContent = state.autoRefresh ? 'Auto-Refresh: 5s (ON)' : 'Auto-Refresh: PAUSED';
        toggleBtn.classList.toggle('btn-cyan', state.autoRefresh);
        toggleBtn.classList.toggle('btn-ghost', !state.autoRefresh);
        startAutoRefresh();
      });
    }

    refreshExplorer();
    startAutoRefresh();
  }

  document.addEventListener('DOMContentLoaded', initExplorer);
})();
