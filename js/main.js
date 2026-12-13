/**
 * Equinox Foundation & Equinox Super Wallet — Minimal Static Site Interactions
 * Dependency-free vanilla JS: mobile drawer, active nav state, copy-to-clipboard.
 */
(function () {
  'use strict';

  function initMobileNav() {
    var toggle = document.querySelector('[data-nav-toggle]');
    var drawer = document.querySelector('[data-mobile-drawer]');
    if (!toggle || !drawer) return;

    function setOpen(isOpen) {
      toggle.setAttribute('aria-expanded', String(isOpen));
      drawer.classList.toggle('is-open', isOpen);
      drawer.setAttribute('aria-hidden', String(!isOpen));
    }

    toggle.addEventListener('click', function () {
      var currentlyOpen = toggle.getAttribute('aria-expanded') === 'true';
      setOpen(!currentlyOpen);
    });

    drawer.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        setOpen(false);
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && drawer.classList.contains('is-open')) {
        setOpen(false);
        toggle.focus();
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1040 && drawer.classList.contains('is-open')) {
        setOpen(false);
      }
    });
  }

  function initActiveNavLinks() {
    var path = window.location.pathname || '/';
    var fileName = path.split('/').pop();
    if (!fileName || fileName === '') {
      fileName = 'index.html';
    }

    var links = document.querySelectorAll('[data-nav-link]');
    links.forEach(function (link) {
      var href = link.getAttribute('href') || '';
      var target = href.split('#')[0].split('/').pop() || 'index.html';
      var isActive = target === fileName;
      link.classList.toggle('active', isActive);
      if (isActive) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function showToast(message) {
    var toast = document.getElementById('eqx-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'eqx-toast';
      toast.className = 'toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.classList.add('is-visible');

    window.clearTimeout(toast._hideTimer);
    toast._hideTimer = window.setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 2400);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }

    return new Promise(function (resolve, reject) {
      var textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();

      try {
        var copied = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (copied) {
          resolve();
        } else {
          reject(new Error('Copy command failed'));
        }
      } catch (err) {
        document.body.removeChild(textarea);
        reject(err);
      }
    });
  }

  function initCopyButtons() {
    var buttons = document.querySelectorAll('[data-copy]');
    buttons.forEach(function (btn) {
      var originalLabel = btn.getAttribute('data-copy-label') || btn.textContent.trim();
      btn.setAttribute('data-copy-label', originalLabel);

      btn.addEventListener('click', function () {
        var value = btn.getAttribute('data-copy');
        if (!value) return;

        copyText(value)
          .then(function () {
            btn.classList.add('is-copied');
            btn.textContent = 'Copied';
            showToast('Copied to clipboard: ' + value);

            window.clearTimeout(btn._resetTimer);
            btn._resetTimer = window.setTimeout(function () {
              btn.classList.remove('is-copied');
              btn.textContent = originalLabel;
            }, 2000);
          })
          .catch(function () {
            showToast('Please copy manually: ' + value);
          });
      });
    });
  }

  function initDownloadTabs() {
    var tabButtons = document.querySelectorAll('[data-tab-target]');
    var tabPanels = document.querySelectorAll('[data-tab-panel]');
    if (!tabButtons.length || !tabPanels.length) return;

    function activateTab(targetId) {
      tabButtons.forEach(function (btn) {
        var active = btn.getAttribute('data-tab-target') === targetId;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      tabPanels.forEach(function (panel) {
        var active = panel.getAttribute('data-tab-panel') === targetId;
        panel.classList.toggle('is-active', active);
        panel.hidden = !active;
      });
    }

    tabButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var targetId = btn.getAttribute('data-tab-target');
        if (targetId) activateTab(targetId);
      });
    });

    if (window.location.hash === '#node-downloads') {
      activateTab('l1-node');
    }
  }

  var DEFAULT_TIMEOUT_MS = 15000;
  var LEGACY_PLACEHOLDER_URLS = [
    'https://testnet-rpc.equinoxfoundation.org/v1',
    'https://rpc.equinoxfoundation.org/v1',
    'https://rpc-eu.equinoxfoundation.org/v1',
    'https://rpc-sg.equinoxfoundation.org/v1'
  ];

  function toFiniteNumber(val) {
    if (typeof val === 'number' && isFinite(val)) return val;
    if (typeof val === 'string' && val.trim() !== '') {
      var parsed = Number(val);
      if (isFinite(parsed)) return parsed;
    }
    return null;
  }

  function firstFiniteNumber() {
    for (var i = 0; i < arguments.length; i++) {
      var n = toFiniteNumber(arguments[i]);
      if (n !== null) return n;
    }
    return null;
  }

  async function rpcCallDetailed(url, method, params, timeoutMs) {
    var controller = new AbortController();
    var timer = window.setTimeout(function () {
      controller.abort();
    }, timeoutMs || DEFAULT_TIMEOUT_MS);

    try {
      var res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: Date.now(),
          method: method,
          params: params || []
        }),
        signal: controller.signal
      });
      if (!res.ok) {
        return { ok: false, networkError: false, httpStatus: res.status, error: null, result: null };
      }
      var payload = await res.json();
      if (payload && payload.error) {
        return { ok: false, networkError: false, httpStatus: res.status, error: payload.error, result: null };
      }
      if (payload && typeof payload.result !== 'undefined') {
        return { ok: true, networkError: false, httpStatus: res.status, error: null, result: payload.result };
      }
      return { ok: false, networkError: false, httpStatus: res.status, error: null, result: null };
    } catch (_err) {
      return { ok: false, networkError: true, httpStatus: 0, error: null, result: null };
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function rpcPost(url, method, params, timeoutMs) {
    var res = await rpcCallDetailed(url, method, params, timeoutMs);
    return res.ok ? res.result : null;
  }

  async function fetchHealthJson(url, timeoutMs) {
    var controller = new AbortController();
    var timer = window.setTimeout(function () {
      controller.abort();
    }, timeoutMs || DEFAULT_TIMEOUT_MS);

    try {
      var healthUrl = url.replace(/\/+$/, '') + '/health';
      var res = await fetch(healthUrl, { cache: 'no-store', signal: controller.signal });
      if (!res.ok) return null;
      var payload = await res.json();
      return payload && typeof payload === 'object' ? payload : null;
    } catch (_err) {
      return null;
    } finally {
      window.clearTimeout(timer);
    }
  }

  function normalizeNodeStatus(raw, fallbackChainId) {
    if (!raw || typeof raw !== 'object') return null;

    var height = firstFiniteNumber(raw.tip_height, raw.height, raw.best_height, raw.block_height);
    var chainId = firstFiniteNumber(raw.chain_id, raw.chainId, fallbackChainId);
    if (height === null && chainId === null) return null;

    var finalizedHeight = firstFiniteNumber(raw.finalized_height, raw.finalizedHeight);
    if (finalizedHeight === null && height !== null) {
      finalizedHeight = Math.max(0, height - 10);
    }

    return {
      network: raw.network || 'equinox-testnet',
      chainId: chainId !== null ? chainId : 9333,
      bestHeight: height !== null ? height : 0,
      finalizedHeight: finalizedHeight !== null ? finalizedHeight : 0,
      tipHash: raw.tip_hash || raw.tipHash || raw.tip_hash_hex || '',
      stateRoot: raw.state_root || '',
      peers: firstFiniteNumber(raw.connected_peers, raw.peers, raw.active_peers) || 0,
      mempoolCount: firstFiniteNumber(raw.pending_txns, raw.mempool_tx_count, raw.pendingTransactions) || 0,
      utxoCount: firstFiniteNumber(raw.utxo_count),
      totalTxns: firstFiniteNumber(raw.total_txns),
      totalAddresses: firstFiniteNumber(raw.total_addresses),
      registeredNames: firstFiniteNumber(raw.registered_names),
      anchoredProofs: firstFiniteNumber(raw.anchored_proofs),
      circulatingSupplyAtomic: raw.circulating_supply_atomic || null,
      maxSupplyAtomic: raw.max_supply_atomic || null
    };
  }

  async function fetchNodeStatus(url, timeoutMs, fallbackChainId) {
    var methods = ['eqx_getMetrics', 'eqx_getChainInfo', 'eqx_getNodeStatus', 'eqx_getExplorerStats'];
    for (var i = 0; i < methods.length; i++) {
      var res = await rpcCallDetailed(url, methods[i], [], timeoutMs);
      if (res.ok) {
        var normalized = normalizeNodeStatus(res.result, fallbackChainId);
        if (normalized) return normalized;
      } else if (res.networkError) {
        break;
      }
    }

    var health = await fetchHealthJson(url, timeoutMs);
    return normalizeNodeStatus(health, fallbackChainId);
  }

  async function loadEquinoxRpcCandidates() {
    var fallbackList = ['https://equinox-core.onrender.com'];
    var timeoutMs = DEFAULT_TIMEOUT_MS;
    var defaultChainId = 9333;

    try {
      var res = await fetch('rpc.json', { cache: 'no-store' });
      if (res.ok) {
        var cfg = await res.json();
        if (cfg && cfg.failoverPolicy && cfg.failoverPolicy.requestTimeoutMs) {
          var configuredTimeout = Number(cfg.failoverPolicy.requestTimeoutMs);
          if (isFinite(configuredTimeout) && configuredTimeout > 0) {
            timeoutMs = Math.min(Math.max(configuredTimeout, 4000), 30000);
          }
        }
        var endpoints = [];
        var nets = (cfg && cfg.networks) || {};
        ['equinox_testnet', 'equinox_l1'].forEach(function (key) {
          var net = nets[key];
          if (!net) return;
          if (typeof net.chainId === 'number') defaultChainId = net.chainId;
          if (net.primary && endpoints.indexOf(net.primary) === -1) endpoints.push(net.primary);
          if (Array.isArray(net.fallbacks)) {
            net.fallbacks.forEach(function (fb) {
              if (fb && endpoints.indexOf(fb) === -1) endpoints.push(fb);
            });
          }
        });
        if (endpoints.length > 0) {
          return { endpoints: endpoints, timeoutMs: timeoutMs, defaultChainId: defaultChainId };
        }
      }
    } catch (_err) {}

    return { endpoints: fallbackList, timeoutMs: timeoutMs, defaultChainId: defaultChainId };
  }

  function initTestnetStatusBar() {
    var bar = document.querySelector('[data-testnet-bar]');
    if (!bar) return;

    var pillEl = bar.querySelector('[data-status-pill]');
    var pillTextEl = bar.querySelector('[data-status-text]');
    var chainEl = bar.querySelector('[data-stat-chain-id]');
    var heightEl = bar.querySelector('[data-stat-height]');
    var peersEl = bar.querySelector('[data-stat-peers]');
    var mempoolEl = bar.querySelector('[data-stat-mempool]');
    var isRefreshing = false;

    async function refreshStatusBar() {
      if (isRefreshing) return;
      isRefreshing = true;

      try {
        var info = await loadEquinoxRpcCandidates();
        var liveData = null;

        for (var i = 0; i < info.endpoints.length; i++) {
          var status = await fetchNodeStatus(info.endpoints[i], info.timeoutMs, info.defaultChainId);
          if (status) {
            liveData = status;
            break;
          }
        }

        if (liveData) {
          if (pillEl) {
            pillEl.classList.remove('is-standby');
            pillEl.classList.add('is-online');
          }
          if (pillTextEl) pillTextEl.textContent = 'Testnet RPC Online';
          if (chainEl) chainEl.textContent = String(liveData.chainId || info.defaultChainId || 9333);
          if (heightEl) heightEl.textContent = '#' + liveData.bestHeight.toLocaleString();
          if (peersEl) peersEl.textContent = String(liveData.peers);
          if (mempoolEl) mempoolEl.textContent = liveData.mempoolCount + ' Pending';
        } else {
          if (pillEl) {
            pillEl.classList.remove('is-online');
            pillEl.classList.add('is-standby');
          }
          if (pillTextEl) pillTextEl.textContent = 'Testnet RPC Offline / Standby';
          if (chainEl) chainEl.textContent = String(info.defaultChainId || 9333);
          if (heightEl) heightEl.textContent = 'Standby';
          if (peersEl) peersEl.textContent = '0';
          if (mempoolEl) mempoolEl.textContent = '0 Pending';
        }
      } finally {
        isRefreshing = false;
      }
    }

    refreshStatusBar();
    window.setInterval(refreshStatusBar, 10000);
  }

  window.EQXSite = {
    LEGACY_PLACEHOLDER_URLS: LEGACY_PLACEHOLDER_URLS,
    toFiniteNumber: toFiniteNumber,
    loadEquinoxRpcCandidates: loadEquinoxRpcCandidates,
    rpcCallDetailed: rpcCallDetailed,
    rpcPost: rpcPost,
    fetchNodeStatus: fetchNodeStatus,
    normalizeNodeStatus: normalizeNodeStatus,
    showToast: showToast
  };

  document.addEventListener('DOMContentLoaded', function () {
    initMobileNav();
    initActiveNavLinks();
    initCopyButtons();
    initDownloadTabs();
    initTestnetStatusBar();
  });
})();
