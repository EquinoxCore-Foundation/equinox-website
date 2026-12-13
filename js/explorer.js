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
    defaultRpcUrl: 'https://equinox-core.onrender.com',
    defaultChainId: 9333,
    timeoutMs: 15000,
    autoRefresh: true,
    timerId: null,
    isRefreshing: false
  };

  function el(id) {
    return document.getElementById(id);
  }

  function toNum(val) {
    if (window.EQXSite && window.EQXSite.toFiniteNumber) {
      return window.EQXSite.toFiniteNumber(val);
    }
    if (typeof val === 'number' && isFinite(val)) return val;
    if (typeof val === 'string' && val.trim() !== '') {
      var parsed = Number(val);
      if (isFinite(parsed)) return parsed;
    }
    return null;
  }

  function isValidRpcUrl(value) {
    try {
      var parsed = new URL(value);
      if (parsed.protocol === 'https:') return true;
      if (
        parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]')
      ) {
        return true;
      }
      return false;
    } catch (_err) {
      return false;
    }
  }

  function isLegacyPlaceholderUrl(value) {
    if (!value) return false;
    var clean = value.replace(/\/+$/, '');
    var list = (window.EQXSite && window.EQXSite.LEGACY_PLACEHOLDER_URLS) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].replace(/\/+$/, '') === clean) return true;
    }
    return false;
  }

  function formatTimestamp(ts) {
    var n = toNum(ts);
    if (n === null || n <= 0) return '—';
    var ms = n > 1e12 ? n : n * 1000;
    return new Date(ms).toLocaleString();
  }

  function shortHash(hash) {
    if (!hash || typeof hash !== 'string') return '—';
    if (hash.length <= 22) return hash;
    return hash.slice(0, 12) + '…' + hash.slice(-10);
  }

  function formatFee(feeAtomic) {
    var n = toNum(feeAtomic);
    if (n === null) return '—';
    var eqx = (n / 1e8).toFixed(8);
    return n.toLocaleString() + ' sat (' + eqx + ' EQX)';
  }

  function formatSupplyStat(status) {
    if (status.utxoCount !== null) {
      var prefix = status.utxoCount.toLocaleString() + ' UTXOs';
      var circ = toNum(status.circulatingSupplyAtomic);
      if (circ !== null) {
        var circEqx = Math.floor(circ / 1e8).toLocaleString();
        return prefix + ' · ' + circEqx + ' / 21M EQX';
      }
      return prefix;
    }
    return '21,000,000 EQX';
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

  function normalizeBlock(blk) {
    if (!blk || typeof blk !== 'object') return null;
    var height = toNum(blk.height !== undefined ? blk.height : blk.block_height);
    if (height === null) return null;

    var hash = blk.hash || blk.hash_hex || blk.block_hash || '';
    var txCount = toNum(blk.tx_count);
    if (txCount === null) {
      txCount = Array.isArray(blk.txs) ? blk.txs.length : 0;
    }

    return {
      height: height,
      hash: hash,
      timestamp: toNum(blk.timestamp !== undefined ? blk.timestamp : blk.time),
      tx_count: txCount,
      nonce: blk.nonce,
      miner_reward_eqx: blk.miner_reward_eqx,
      dao_reward_eqx: blk.dao_reward_eqx
    };
  }

  function renderBlocksTable(blocks, finalizedHeight, rpcOnline) {
    var tbody = el('latestBlocksBody');
    if (!tbody) return;

    if (!rpcOnline) {
      clearAndInsertRow(
        tbody,
        6,
        'Testnet RPC Offline / Standby — Connect an active HTTPS RPC endpoint or run a local node to stream blocks.'
      );
      return;
    }

    if (!blocks || blocks.length === 0) {
      clearAndInsertRow(tbody, 6, 'Node connected, no blocks returned yet.');
      return;
    }

    while (tbody.firstChild) {
      tbody.removeChild(tbody.firstChild);
    }

    blocks.forEach(function (blk) {
      var tr = document.createElement('tr');

      var tdHeight = document.createElement('td');
      tdHeight.textContent = '#' + blk.height.toLocaleString();
      tdHeight.style.fontWeight = '700';
      tdHeight.style.color = '#F5B731';

      var tdHash = document.createElement('td');
      tdHash.className = 'mono-truncate';
      tdHash.title = blk.hash || '';
      tdHash.textContent = shortHash(blk.hash);

      var tdTime = document.createElement('td');
      tdTime.textContent = formatTimestamp(blk.timestamp);

      var tdTx = document.createElement('td');
      tdTx.textContent = String(blk.tx_count);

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

  function renderMempoolTable(memState, rpcOnline) {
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

    var entries = memState && Array.isArray(memState.entries) ? memState.entries : [];
    var pendingCount = memState && typeof memState.pendingCount === 'number' ? memState.pendingCount : 0;
    var minFee = memState ? memState.minFeeAtomic : null;

    if (entries.length === 0) {
      var msg;
      if (pendingCount > 0) {
        msg = pendingCount + ' pending transaction(s) reported by node (detailed tx list endpoint unavailable).';
      } else {
        msg =
          minFee !== null
            ? 'Mempool is currently empty (0 pending transactions · min fee: ' + formatFee(minFee) + ').'
            : 'Mempool is currently empty (0 pending transactions).';
      }
      clearAndInsertRow(tbody, 4, msg);
      return;
    }

    while (tbody.firstChild) {
      tbody.removeChild(tbody.firstChild);
    }

    entries.forEach(function (tx) {
      var tr = document.createElement('tr');
      var txid = typeof tx === 'string' ? tx : tx.txid || tx.hash || '—';
      var fee = typeof tx === 'object' && tx !== null ? toNum(tx.fee_atomic ?? tx.fee) : null;
      var byteSize =
        typeof tx === 'object' && tx !== null ? toNum(tx.byte_size ?? tx.size ?? tx.bytes) : null;

      var tdTx = document.createElement('td');
      tdTx.className = 'mono-truncate';
      tdTx.title = txid;
      tdTx.textContent = shortHash(txid);

      var tdFee = document.createElement('td');
      tdFee.textContent = fee !== null ? formatFee(fee) : '—';

      var tdSize = document.createElement('td');
      tdSize.textContent = byteSize !== null ? byteSize.toLocaleString() + ' B' : '—';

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

  async function fetchRecentBlocks(rpcUrl, bestHeight, timeoutMs) {
    var recentRes = await window.EQXSite.rpcCallDetailed(rpcUrl, 'eqx_getRecentBlocks', [], timeoutMs);
    if (recentRes.ok && Array.isArray(recentRes.result)) {
      var normalized = recentRes.result
        .map(normalizeBlock)
        .filter(function (b) {
          return b !== null;
        })
        .sort(function (a, b) {
          return b.height - a.height;
        });
      return normalized.slice(0, 15);
    }

    if (recentRes.networkError) {
      return [];
    }

    // Fallback for nodes that expose eqx_getBlockByHeight instead of eqx_getRecentBlocks
    var blockHeights = [];
    var minH = Math.max(0, bestHeight - 9);
    for (var h = bestHeight; h >= minH; h--) {
      blockHeights.push(h);
    }
    var blockResults = await Promise.all(
      blockHeights.map(function (heightVal) {
        return window.EQXSite.rpcPost(rpcUrl, 'eqx_getBlockByHeight', [heightVal], timeoutMs);
      })
    );
    return blockResults
      .map(normalizeBlock)
      .filter(function (b) {
        return b !== null;
      })
      .sort(function (a, b) {
        return b.height - a.height;
      });
  }

  async function fetchMempoolState(rpcUrl, statusPendingCount, timeoutMs) {
    var pendingCount = typeof statusPendingCount === 'number' ? statusPendingCount : 0;
    var minFeeAtomic = null;
    var entries = [];

    var infoRes = await window.EQXSite.rpcCallDetailed(rpcUrl, 'eqx_getMempoolInfo', [], timeoutMs);
    if (infoRes.ok && infoRes.result && typeof infoRes.result === 'object') {
      var reportedPending = toNum(infoRes.result.pending_txns);
      if (reportedPending !== null) pendingCount = reportedPending;
      minFeeAtomic = toNum(infoRes.result.min_fee_atomic);
    }

    // Only probe detailed list endpoints if transactions are pending or eqx_getMempoolInfo is unsupported
    if (pendingCount > 0 || (!infoRes.ok && !infoRes.networkError)) {
      var methods = ['eqx_getMempool', 'eqx_getRawMempool'];
      for (var i = 0; i < methods.length; i++) {
        var res = await window.EQXSite.rpcCallDetailed(rpcUrl, methods[i], [], timeoutMs);
        if (res.ok) {
          if (Array.isArray(res.result)) {
            entries = res.result;
            break;
          }
          if (res.result && Array.isArray(res.result.transactions)) {
            entries = res.result.transactions;
            break;
          }
        } else if (res.networkError) {
          break;
        }
      }
    }

    return {
      pendingCount: pendingCount,
      minFeeAtomic: minFeeAtomic,
      entries: entries
    };
  }

  async function refreshExplorer() {
    if (state.isRefreshing) return;
    state.isRefreshing = true;

    var syncEl = el('expLastSync');
    try {
      var status = await window.EQXSite.fetchNodeStatus(
        state.rpcUrl,
        state.timeoutMs,
        state.defaultChainId
      );

      if (!status) {
        setStatus(false, 'Testnet RPC Offline / Standby');
        el('statChainId').textContent = state.defaultChainId + ' (0x' + Number(state.defaultChainId).toString(16) + ')';
        el('statBestHeight').textContent = 'Standby';
        el('statFinalized').textContent = '—';
        el('statPeers').textContent = '0';
        el('statMempool').textContent = '0 Pending';
        el('statUtxo').textContent = '21,000,000 EQX';
        renderBlocksTable([], 0, false);
        renderMempoolTable({ pendingCount: 0, minFeeAtomic: null, entries: [] }, false);
        if (syncEl) {
          syncEl.textContent = 'Last checked: ' + new Date().toLocaleTimeString() + ' (Offline/Standby)';
        }
        return;
      }

      var chainId = status.chainId || state.defaultChainId || 9333;
      var chainHex = '0x' + Number(chainId).toString(16);
      var bestH = status.bestHeight;
      var finH = status.finalizedHeight;

      var results = await Promise.all([
        fetchRecentBlocks(state.rpcUrl, bestH, state.timeoutMs),
        fetchMempoolState(state.rpcUrl, status.mempoolCount, state.timeoutMs)
      ]);
      var blocks = results[0];
      var memState = results[1];
      var mempoolCount = memState.pendingCount;

      setStatus(true, 'Connected · Height #' + bestH.toLocaleString());
      el('statChainId').textContent = chainId + ' (' + chainHex + ')';
      el('statBestHeight').textContent = '#' + bestH.toLocaleString();
      el('statFinalized').textContent = '#' + finH.toLocaleString();
      el('statPeers').textContent = String(status.peers);
      el('statMempool').textContent = mempoolCount + ' Pending';
      el('statUtxo').textContent = formatSupplyStat(status);

      renderBlocksTable(blocks, finH, true);
      renderMempoolTable(memState, true);

      if (syncEl) {
        syncEl.textContent = 'Last synced: ' + new Date().toLocaleTimeString();
      }
    } finally {
      state.isRefreshing = false;
    }
  }

  function formatRpcResultOrError(rpcRes) {
    if (rpcRes.ok) return rpcRes.result;
    if (rpcRes.networkError) return 'RPC Offline / Unreachable';
    if (rpcRes.error) return { error: rpcRes.error };
    return 'Unavailable (HTTP ' + rpcRes.httpStatus + ')';
  }

  async function handleSearch(event) {
    if (event) event.preventDefault();
    var input = el('explorerSearchInput');
    var out = el('explorerSearchResult');
    if (!input || !out) return;

    var q = input.value.trim();
    if (!q) {
      out.hidden = false;
      out.textContent =
        'Enter a Block Height (e.g. 0), 64-char Block/Proof/Tx Hash, Equinox Address (E...), or @name.eqx handle.';
      return;
    }

    out.hidden = false;
    out.textContent = 'Querying ' + state.rpcUrl + ' ...';

    // 1. Block Height lookup
    if (/^\d+$/.test(q)) {
      var targetHeight = Number(q);
      var byHeightRes = await window.EQXSite.rpcCallDetailed(
        state.rpcUrl,
        'eqx_getBlockByHeight',
        [targetHeight],
        state.timeoutMs
      );
      if (byHeightRes.ok && byHeightRes.result) {
        out.textContent = JSON.stringify(byHeightRes.result, null, 2);
        return;
      }

      if (!byHeightRes.networkError) {
        var recentRes = await window.EQXSite.rpcCallDetailed(
          state.rpcUrl,
          'eqx_getRecentBlocks',
          [],
          state.timeoutMs
        );
        if (recentRes.ok && Array.isArray(recentRes.result)) {
          var matched = recentRes.result.find(function (b) {
            return b && toNum(b.height) === targetHeight;
          });
          if (matched) {
            out.textContent = JSON.stringify(matched, null, 2);
            return;
          }
          out.textContent = JSON.stringify(
            {
              query_type: 'BLOCK_HEIGHT',
              height: targetHeight,
              status:
                'Block #' +
                targetHeight +
                ' not found in the node recent blocks window (' +
                recentRes.result.length +
                ' block(s) available).',
              rpc_endpoint: state.rpcUrl
            },
            null,
            2
          );
          return;
        }
      }

      out.textContent = JSON.stringify(
        {
          query_type: 'BLOCK_HEIGHT',
          height: targetHeight,
          status: byHeightRes.networkError
            ? 'Testnet RPC Offline / Unreachable'
            : (byHeightRes.error && byHeightRes.error.message) || 'Block not found',
          rpc_endpoint: state.rpcUrl
        },
        null,
        2
      );
      return;
    }

    // 2. 64-char Hash lookup (Block Hash / Anchored Document Proof / Transaction Hash)
    if (/^(0x)?[0-9a-fA-F]{64}$/.test(q)) {
      var cleanHex = q.replace(/^0x/i, '').toLowerCase();
      var hashQueries = await Promise.all([
        window.EQXSite.rpcCallDetailed(state.rpcUrl, 'eqx_verifyProof', [cleanHex], state.timeoutMs),
        window.EQXSite.rpcCallDetailed(state.rpcUrl, 'eqx_getRecentBlocks', [], state.timeoutMs),
        window.EQXSite.rpcCallDetailed(state.rpcUrl, 'eqx_getTransactionByHash', [q], state.timeoutMs)
      ]);

      var proofRes = hashQueries[0];
      var blocksRes = hashQueries[1];
      var txRes = hashQueries[2];

      var matchedBlock = null;
      if (blocksRes.ok && Array.isArray(blocksRes.result)) {
        matchedBlock = blocksRes.result.find(function (b) {
          var bh = (b && (b.hash || b.hash_hex || b.block_hash) || '').replace(/^0x/i, '').toLowerCase();
          return bh === cleanHex;
        }) || null;
      }

      if (txRes.ok && txRes.result) {
        out.textContent = JSON.stringify(
          { query_type: 'TRANSACTION_HASH', hash: cleanHex, transaction: txRes.result },
          null,
          2
        );
        return;
      }
      if (matchedBlock) {
        out.textContent = JSON.stringify(
          { query_type: 'BLOCK_HASH', hash: cleanHex, block: matchedBlock },
          null,
          2
        );
        return;
      }
      if (proofRes.ok && proofRes.result && proofRes.result.verified) {
        out.textContent = JSON.stringify(
          { query_type: 'DOCUMENT_PROOF', hash: cleanHex, proof: proofRes.result },
          null,
          2
        );
        return;
      }

      if (proofRes.networkError && blocksRes.networkError && txRes.networkError) {
        out.textContent = JSON.stringify(
          {
            query_type: 'HASH_LOOKUP',
            hash: cleanHex,
            status: 'Testnet RPC Offline / Unreachable',
            rpc_endpoint: state.rpcUrl
          },
          null,
          2
        );
        return;
      }

      out.textContent = JSON.stringify(
        {
          query_type: 'HASH_LOOKUP',
          hash: cleanHex,
          rpc_endpoint: state.rpcUrl,
          block_match: null,
          document_proof: formatRpcResultOrError(proofRes),
          transaction:
            txRes.error && txRes.error.code === -32601
              ? 'eqx_getTransactionByHash not exposed by this node'
              : formatRpcResultOrError(txRes)
        },
        null,
        2
      );
      return;
    }

    // 3. @name.eqx Handle lookup
    var isNameHandle = q.charAt(0) === '@' || /\.eqx$/i.test(q);
    if (isNameHandle) {
      var nameQueries = await Promise.all([
        window.EQXSite.rpcCallDetailed(state.rpcUrl, 'eqx_resolveName', [q], state.timeoutMs),
        window.EQXSite.rpcCallDetailed(state.rpcUrl, 'eqx_getBalance', [q], state.timeoutMs)
      ]);
      var nameRes = nameQueries[0];
      var nameBalRes = nameQueries[1];
      var nameUtxos = null;

      if (nameRes.ok && nameRes.result && nameRes.result.found && nameRes.result.owner_address) {
        var utxoForOwner = await window.EQXSite.rpcCallDetailed(
          state.rpcUrl,
          'eqx_getUtxos',
          [nameRes.result.owner_address],
          state.timeoutMs
        );
        nameUtxos = formatRpcResultOrError(utxoForOwner);
      }

      out.textContent = JSON.stringify(
        {
          query_type: 'NAME_HANDLE_INSPECTION',
          handle: q,
          rpc_endpoint: state.rpcUrl,
          name_resolution: formatRpcResultOrError(nameRes),
          balance: formatRpcResultOrError(nameBalRes),
          utxos: nameUtxos
        },
        null,
        2
      );
      return;
    }

    // 4. Address lookup (E... Base58Check)
    var addrQueries = await Promise.all([
      window.EQXSite.rpcCallDetailed(state.rpcUrl, 'eqx_getBalance', [q], state.timeoutMs),
      window.EQXSite.rpcCallDetailed(state.rpcUrl, 'eqx_getUtxos', [q], state.timeoutMs)
    ]);
    var balRes = addrQueries[0];
    var utxoRes = addrQueries[1];

    if (!utxoRes.ok && !utxoRes.networkError && utxoRes.error && utxoRes.error.code === -32601) {
      utxoRes = await window.EQXSite.rpcCallDetailed(
        state.rpcUrl,
        'eqx_getAddressUtxos',
        [q],
        state.timeoutMs
      );
    }

    out.textContent = JSON.stringify(
      {
        query_type: 'ADDRESS_INSPECTION',
        address: q,
        rpc_endpoint: state.rpcUrl,
        balance: formatRpcResultOrError(balRes),
        utxos: formatRpcResultOrError(utxoRes)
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
      if (cfg.defaultChainId) {
        state.defaultChainId = cfg.defaultChainId;
      }
    }

    var savedUrl = '';
    try {
      savedUrl = window.localStorage.getItem(STORAGE_KEY) || '';
      if (isLegacyPlaceholderUrl(savedUrl)) {
        window.localStorage.removeItem(STORAGE_KEY);
        savedUrl = '';
      }
    } catch (_e) {}

    state.rpcUrl = isValidRpcUrl(savedUrl) ? savedUrl : state.defaultRpcUrl;
    if (rpcInput) rpcInput.value = state.rpcUrl;

    if (rpcForm) {
      rpcForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var nextUrl = (rpcInput.value || '').trim();
        if (!isValidRpcUrl(nextUrl)) {
          window.EQXSite.showToast('Please enter a valid HTTPS RPC URL (or http://localhost / 127.0.0.1)');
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
