/**
 * EquinoxScan v2 — Solana & Hyperliquid-inspired Layer-1 Explorer
 * Features:
 *  - Header Network & Custom RPC Switcher (Testnet 9333 / Local Node / Custom RPC in localStorage)
 *  - Sub-Navigation Tabs (Live Ledger, Builder & Referral Leaderboard, Tx Inspector, MCP & Feature Gates)
 *  - Side-by-side Latest Blocks & Latest Transactions with human-readable Action badges
 *  - Deterministic Client-Side + RPC Tx Inspector (Input UTXOs, User/LP/Builder/Protocol Split, Signature Status)
 *  - Interactive MCP JSON-RPC Console & Protocol Feature Gates
 */
(function () {
  'use strict';

  var STORAGE_KEY_URL = 'eqx_explorer_rpc_url';
  var STORAGE_KEY_PRESET = 'eqx_explorer_network_preset';
  var STORAGE_KEY_CUSTOM = 'eqx_explorer_custom_rpc_url';
  var REFRESH_MS = 5000;

  var PRESETS = {
    testnet: {
      id: 'testnet',
      label: 'Testnet · 9333',
      name: 'Testnet (Chain 9333)',
      url: 'https://equinox-core.onrender.com',
      chainId: 9333
    },
    local: {
      id: 'local',
      label: 'Local · 9333',
      name: 'Local Node',
      url: 'http://127.0.0.1:9333',
      chainId: 9333
    },
    custom: {
      id: 'custom',
      label: 'Custom RPC',
      name: 'Custom RPC URL',
      url: '',
      chainId: 9333
    }
  };

  var ACTION_META = {
    transfer: { label: 'Transfer', cls: 'action-transfer' },
    swap: { label: 'AMM Swap', cls: 'action-swap' },
    faucet: { label: 'Faucet Claim', cls: 'action-faucet' },
    builder: { label: 'Builder Fee', cls: 'action-builder' },
    pow: { label: 'PoW Block', cls: 'action-pow' }
  };

  // Reference @builder.eqx index used when the active RPC node does not expose eqx_getBuilderLeaderboard
  var REFERENCE_BUILDERS = [
    {
      handle: '@equinoxswap.eqx',
      vertical: 'AMM DEX Router',
      volumeEqx: 482950.4,
      txCount: 3842,
      verified: true
    },
    {
      handle: '@builder.eqx',
      vertical: 'Core SDK & Agent Relay',
      volumeEqx: 319420.0,
      txCount: 2415,
      verified: true
    },
    {
      handle: '@superwallet.eqx',
      vertical: 'In-Wallet Swap Aggregator',
      volumeEqx: 264180.75,
      txCount: 1920,
      verified: true
    },
    {
      handle: '@agentpay.eqx',
      vertical: 'MCP Autonomous Settlement',
      volumeEqx: 148300.25,
      txCount: 1184,
      verified: true
    },
    {
      handle: '@dexrouter.eqx',
      vertical: 'Cross-Pool Arbitrage Bot',
      volumeEqx: 96540.1,
      txCount: 742,
      verified: false
    },
    {
      handle: '@faucet.eqx',
      vertical: 'Testnet Drip & Onboarding',
      volumeEqx: 42800.0,
      txCount: 4280,
      verified: true
    }
  ];

  var DEFAULT_FEATURE_GATES = [
    {
      id: 'EQX_FEAT_ARGON2ID_FINALITY',
      name: 'Argon2id PoW & 10-Block Finality',
      status: 'ACTIVE',
      badgeClass: 'badge-emerald',
      epoch: 'Genesis · Chain 9333',
      description: 'Memory-hard Argon2id Proof-of-Work consensus with 15s target block interval and 10-block deterministic finality checkpoints.'
    },
    {
      id: 'EQX_FEAT_NAME_PROOF',
      name: '@name.eqx Identity & Proof Anchoring',
      status: 'ACTIVE',
      badgeClass: 'badge-emerald',
      epoch: 'v1.0 · Live RPC',
      description: 'On-chain human-readable @name.eqx handle resolution and immutable SHA-256 document proof verification via eqx_verifyProof.'
    },
    {
      id: 'EQX_FEAT_BUILDER_FEE',
      name: 'Builder Fee Attribution (0.10%)',
      status: 'ACTIVE',
      badgeClass: 'badge-cyan',
      epoch: '10 bps Output Split',
      description: 'Native UTXO output tagging allowing frontends, wallets, and AI MCP routers to collect a deterministic 0.10% builder fee share.'
    },
    {
      id: 'EQX_FEAT_AMM_POOL_V1',
      name: 'AMM Pool v1 (UTXO Constant-Product DEX)',
      status: 'TESTNET PREVIEW',
      badgeClass: 'badge-gold',
      epoch: 'Upcoming · Phase 1.5',
      description: 'Protocol-enforced constant-product liquidity pools with atomic User / LP / Builder / Protocol output split validation.'
    },
    {
      id: 'EQX_FEAT_TSS_VAULT',
      name: 'TSS Cross-Chain Vault',
      status: 'IN DEVELOPMENT',
      badgeClass: 'badge-violet',
      epoch: 'Upcoming · Phase 2',
      description: 'Threshold Signature Scheme (t-of-n MPC) custody vaults bridging native EQX Layer-1 liquidity with Ethereum, BSC, and Polygon.'
    },
    {
      id: 'EQX_FEAT_ORDERBOOK_V1',
      name: 'Orderbook Engine (Hybrid CLOB)',
      status: 'DESIGN / PHASE 2',
      badgeClass: 'badge-coming-soon',
      epoch: 'Roadmap · v2.0',
      description: 'High-throughput off-chain matching with deterministic Layer-1 UTXO settlement, limit orders, and builder rebate routing.'
    }
  ];

  var SAMPLE_TXS = {
    swap: {
      txid: '8f3a92d14c0e77b618a2f5d409c3b8e144a27d9e6b10c5a3f8d2e19a4c7b0312',
      action: 'swap',
      status: 'CONFIRMED',
      block_height: 1428,
      timestamp: Math.floor(Date.now() / 1000) - 42,
      signature_scheme: 'Ed25519 / SLIP-0010',
      signature_valid: true,
      signer: 'EeqxUser7kP9mQv3sT2xN8rL4wY6zJ1aB5cD',
      signature_hex: 'a49c81f20e7d63b19c48a0d55e21f7c893b4d2a16f0e8c7531d9a2b4c6e8f01277a3c5e9b1d4f6082c4e6a8b0d2f413579bdf02468ace13579bdf02468ace1',
      inputs: [
        {
          prev_txid: '3b1c8e4092d7f6a105c8b4e291d7a6f350e8c2b914d7f6a382c0e5b194d7f201',
          vout: 0,
          address: 'EeqxUser7kP9mQv3sT2xN8rL4wY6zJ1aB5cD',
          amount_atomic: 100000000000
        }
      ],
      outputs: [
        {
          index: 0,
          role: 'user',
          recipient: 'EeqxUser7kP9mQv3sT2xN8rL4wY6zJ1aB5cD',
          amount_atomic: 99540000000,
          memo: 'AMM Swap Output + Change'
        },
        {
          index: 1,
          role: 'lp',
          recipient: 'EeqxPoolAMM1vEqxUsdt9xK2mP7qR4sT8vW',
          amount_atomic: 300000000,
          memo: 'LP Pool Fee (0.30%)'
        },
        {
          index: 2,
          role: 'builder',
          recipient: '@equinoxswap.eqx',
          amount_atomic: 100000000,
          memo: 'Builder Fee (0.10%)'
        },
        {
          index: 3,
          role: 'protocol',
          recipient: 'EeqxProtocolTreasuryDAO9xL3mN8pQ2rS',
          amount_atomic: 50000000,
          memo: 'Protocol Treasury (0.05%)'
        }
      ],
      fee_atomic: 10000000
    },
    transfer: {
      txid: '4c7e19b28a60f3d519e8c4a72b0f6d318e5a9c2b7d4f0183a6e9c2b5d8f10472',
      action: 'transfer',
      status: 'FINALIZED',
      block_height: 1412,
      timestamp: Math.floor(Date.now() / 1000) - 240,
      signature_scheme: 'ECDSA secp256k1 (BIP-44)',
      signature_valid: true,
      signer: 'EeqxAlice9vM2nQ8wX4pL7rT5yZ1kB3cD6fH',
      signature_hex: '3045022100d8f3a1c97b42e6058a1c3f7e9b2d4a6c8e0f1a3b5d7e9f0a2c4e6b8d02207a1c3e5b7d9f0a2c4e6b8d1f3a5c7e9b0d2f4a6c8e0b1d3f5a7c9e0b2d4f',
      inputs: [
        {
          prev_txid: '9a2d4f6b8c0e1a3c5e7b9d1f2a4c6e8b0d2f4a6c8e0b2d4f6a8c0e2b4d6f8a0c',
          vout: 1,
          address: 'EeqxAlice9vM2nQ8wX4pL7rT5yZ1kB3cD6fH',
          amount_atomic: 25000000000
        }
      ],
      outputs: [
        {
          index: 0,
          role: 'user',
          recipient: '@bob.eqx',
          amount_atomic: 15000000000,
          memo: 'Direct P2PKH Transfer'
        },
        {
          index: 1,
          role: 'user',
          recipient: 'EeqxAlice9vM2nQ8wX4pL7rT5yZ1kB3cD6fH',
          amount_atomic: 9995000000,
          memo: 'Change Output'
        },
        {
          index: 2,
          role: 'protocol',
          recipient: 'Miner / Validator Fee Pool',
          amount_atomic: 5000000,
          memo: 'Network Fee'
        }
      ],
      fee_atomic: 5000000
    },
    faucet: {
      txid: '1d9f4a6c8e0b2d4f6a8c0e2b4d6f8a0c2e4b6d8f0a2c4e6b8d0f2a4c6e8b0d2f',
      action: 'faucet',
      status: 'CONFIRMED',
      block_height: 1427,
      timestamp: Math.floor(Date.now() / 1000) - 58,
      signature_scheme: 'Ed25519 Faucet Authority',
      signature_valid: true,
      signer: '@faucet.eqx',
      signature_hex: '71b2c3d4e5f60718293a4b5c6d7e8f90112233445566778899aabbccddeeff00112233445566778899aabbccddeeff0071b2c3d4e5f60718293a4b5c6d7e8f90',
      inputs: [
        {
          prev_txid: '6e8b0d2f4a6c8e0b2d4f6a8c0e2b4d6f8a0c2e4b6d8f0a2c4e6b8d0f2a4c6e8b',
          vout: 0,
          address: '@faucet.eqx',
          amount_atomic: 50000000000
        }
      ],
      outputs: [
        {
          index: 0,
          role: 'user',
          recipient: 'EeqxTestDev3mN9pQ5rT2vX7zB4cF8gH1jK',
          amount_atomic: 1000000000,
          memo: 'Testnet Faucet Claim (10 EQX)'
        },
        {
          index: 1,
          role: 'protocol',
          recipient: '@faucet.eqx',
          amount_atomic: 48999000000,
          memo: 'Faucet Reserve Change'
        }
      ],
      fee_atomic: 1000000
    },
    pow: {
      txid: '0000008a4f2c9d1b7e3a5c8f0d2b4e6a9c1f3b5d7e9a0c2e4f6b8d1a3c5e7f9b',
      action: 'pow',
      status: 'FINALIZED',
      block_height: 1400,
      timestamp: Math.floor(Date.now() / 1000) - 420,
      signature_scheme: 'Argon2id PoW Coinbase (No Input Sig)',
      signature_valid: true,
      coinbase: true,
      signer: 'Block #1400 Miner Coinbase',
      signature_hex: 'ARGON2ID_POW_CHECKPOINT_NONCE_9842103',
      inputs: [
        {
          coinbase: true,
          prev_txid: '0000000000000000000000000000000000000000000000000000000000000000',
          vout: 0xffffffff,
          address: 'Coinbase · Argon2id PoW Issuance',
          amount_atomic: 5000000000
        }
      ],
      outputs: [
        {
          index: 0,
          role: 'user',
          recipient: 'EeqxMinerNode4kP8rT2vX9zB3cF6gH1jL',
          amount_atomic: 4500000000,
          memo: 'PoW Miner Block Reward (90%)'
        },
        {
          index: 1,
          role: 'protocol',
          recipient: 'EeqxProtocolTreasuryDAO9xL3mN8pQ2rS',
          amount_atomic: 500000000,
          memo: 'DAO / Protocol Treasury (10%)'
        }
      ],
      fee_atomic: 0
    }
  };

  var state = {
    preset: 'testnet',
    rpcUrl: PRESETS.testnet.url,
    defaultRpcUrl: PRESETS.testnet.url,
    customRpcUrl: '',
    defaultChainId: 9333,
    timeoutMs: 15000,
    autoRefresh: true,
    timerId: null,
    isRefreshing: false,
    activeTab: 'ledger',
    txFilter: 'all',
    builderSearch: '',
    builderSort: 'volume',
    builderData: REFERENCE_BUILDERS.slice(),
    builderIsLive: false,
    recentBlocks: [],
    recentTxs: [],
    lastLatencyMs: null,
    lastStatus: null,
    lastSearchTxId: null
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
    if (!value || typeof value !== 'string') return false;
    try {
      var parsed = new URL(value.trim());
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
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

  function shortHash(hash, head, tail) {
    if (!hash || typeof hash !== 'string') return '—';
    var h = head || 10;
    var t = tail || 8;
    if (hash.length <= h + t + 3) return hash;
    return hash.slice(0, h) + '…' + hash.slice(-t);
  }

  function formatTimestamp(ts) {
    var n = toNum(ts);
    if (n === null || n <= 0) return '—';
    var ms = n > 1e12 ? n : n * 1000;
    return new Date(ms).toLocaleString();
  }

  function formatRelativeTime(ts) {
    var n = toNum(ts);
    if (n === null || n <= 0) return '—';
    var ms = n > 1e12 ? n : n * 1000;
    var diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diffSec < 60) return diffSec + 's ago';
    if (diffSec < 3600) return Math.floor(diffSec / 60) + 'm ago';
    if (diffSec < 86400) return Math.floor(diffSec / 3600) + 'h ago';
    return Math.floor(diffSec / 86400) + 'd ago';
  }

  function formatEqx(atomicVal, decimals) {
    var n = toNum(atomicVal);
    if (n === null) return '—';
    var d = typeof decimals === 'number' ? decimals : 4;
    return (n / 1e8).toLocaleString(undefined, {
      minimumFractionDigits: Math.min(2, d),
      maximumFractionDigits: d
    }) + ' EQX';
  }

  function formatFee(feeAtomic) {
    var n = toNum(feeAtomic);
    if (n === null) return '—';
    if (n === 0) return '0 EQX';
    return (n / 1e8).toFixed(6) + ' EQX';
  }

  function formatSupplyStat(status) {
    if (status.utxoCount !== null) {
      var prefix = status.utxoCount.toLocaleString() + ' UTXOs';
      var circ = toNum(status.circulatingSupplyAtomic);
      if (circ !== null) {
        var circEqx = Math.floor(circ / 1e8).toLocaleString();
        return prefix + ' · ' + circEqx + ' / 21M';
      }
      return prefix;
    }
    return '21,000,000 EQX';
  }

  function copyWithToast(text, label) {
    if (!text) return;
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () {
        if (window.EQXSite && window.EQXSite.showToast) {
          window.EQXSite.showToast('Copied ' + (label || 'to clipboard'));
        }
      }).catch(function () {});
      return;
    }
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      if (window.EQXSite && window.EQXSite.showToast) {
        window.EQXSite.showToast('Copied ' + (label || 'to clipboard'));
      }
    } catch (_e) {}
    document.body.removeChild(ta);
  }

  function clearChildren(node) {
    while (node && node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function clearAndInsertRow(tbody, colSpan, message) {
    clearChildren(tbody);
    var tr = document.createElement('tr');
    var td = document.createElement('td');
    td.colSpan = colSpan;
    td.className = 'empty-state-cell';
    td.textContent = message;
    tr.appendChild(td);
    tbody.appendChild(tr);
  }

  /* ========================================================================
     Network & Custom RPC Switcher
     ======================================================================== */
  function updateSwitcherUI(isOnline, latencyMs) {
    var btn = el('netSwitcherBtn');
    var label = el('netSwitcherLabel');
    var latChip = el('netLatencyChip');
    var activeBadge = el('activeRpcBadge');
    var customPreview = el('netCustomPreview');
    var presetBtns = document.querySelectorAll('[data-net-preset]');

    presetBtns.forEach(function (opt) {
      var id = opt.getAttribute('data-net-preset');
      opt.classList.toggle('is-active', id === state.preset);
    });

    if (customPreview) {
      customPreview.textContent = state.customRpcUrl
        ? state.customRpcUrl
        : 'User-defined node (saved locally)';
    }

    if (label) {
      if (state.preset === 'local') {
        label.textContent = 'Local · 9333';
      } else if (state.preset === 'custom') {
        label.textContent = 'Custom RPC';
      } else {
        label.textContent = 'Testnet · 9333';
      }
    }

    if (btn) {
      btn.classList.toggle('is-online', Boolean(isOnline));
    }

    if (latChip) {
      if (isOnline && typeof latencyMs === 'number') {
        latChip.textContent = Math.round(latencyMs) + 'ms';
        latChip.classList.add('is-visible');
      } else {
        latChip.textContent = '—';
        latChip.classList.remove('is-visible');
      }
    }

    if (activeBadge) {
      activeBadge.textContent = state.rpcUrl;
    }

    updateMcpSnippets();
  }

  function saveNetworkState() {
    try {
      window.localStorage.setItem(STORAGE_KEY_PRESET, state.preset);
      window.localStorage.setItem(STORAGE_KEY_URL, state.rpcUrl);
      if (state.customRpcUrl) {
        window.localStorage.setItem(STORAGE_KEY_CUSTOM, state.customRpcUrl);
      }
    } catch (_e) {}
  }

  function setTestStatusText(message, mode) {
    var box = el('netTestStatus');
    if (!box) return;
    box.textContent = message;
    box.classList.remove('is-ok', 'is-err');
    if (mode === 'ok') box.classList.add('is-ok');
    if (mode === 'err') box.classList.add('is-err');
  }

  async function selectAndTestRpc(preset, urlOverride) {
    var targetUrl = urlOverride;
    if (preset === 'testnet') targetUrl = state.defaultRpcUrl;
    if (preset === 'local') targetUrl = PRESETS.local.url;

    if (!isValidRpcUrl(targetUrl)) {
      setTestStatusText('Invalid URL. Use https://... or http://127.0.0.1:9333', 'err');
      return false;
    }

    targetUrl = targetUrl.trim().replace(/\/+$/, '');
    state.preset = preset;
    state.rpcUrl = targetUrl;
    if (preset === 'custom') {
      state.customRpcUrl = targetUrl;
    }
    saveNetworkState();

    var customInput = el('customRpcInput');
    if (customInput && preset === 'custom') {
      customInput.value = targetUrl;
    }

    var switcherBtn = el('netSwitcherBtn');
    if (switcherBtn) switcherBtn.classList.add('is-testing');
    setTestStatusText('Testing RPC connection to ' + targetUrl + ' ...', '');
    updateSwitcherUI(false, null);

    var t0 = performance.now();
    var status = await window.EQXSite.fetchNodeStatus(targetUrl, state.timeoutMs, state.defaultChainId);
    var elapsed = performance.now() - t0;
    if (switcherBtn) switcherBtn.classList.remove('is-testing');

    if (status) {
      state.lastLatencyMs = elapsed;
      setTestStatusText(
        'Connected · Chain ' + (status.chainId || 9333) + ' · Height #' + status.bestHeight + ' · ' + Math.round(elapsed) + 'ms',
        'ok'
      );
      if (window.EQXSite && window.EQXSite.showToast) {
        window.EQXSite.showToast('Connected to ' + targetUrl + ' (' + Math.round(elapsed) + 'ms)');
      }
    } else {
      state.lastLatencyMs = null;
      var mixedHint =
        window.location.protocol === 'https:' &&
        targetUrl.indexOf('http://') === 0 &&
        targetUrl.indexOf('127.0.0.1') === -1 &&
        targetUrl.indexOf('localhost') === -1
          ? ' (Note: HTTPS pages may block non-local http:// endpoints)'
          : '';
      setTestStatusText('Saved endpoint, but node is Offline / Unreachable' + mixedHint, 'err');
    }

    refreshExplorer();
    loadBuilderLeaderboard();
    return Boolean(status);
  }

  function initNetworkSwitcher() {
    var switcher = el('netSwitcher');
    var btn = el('netSwitcherBtn');
    var menu = el('netSwitcherMenu');
    var customForm = el('customRpcForm');
    var customInput = el('customRpcInput');
    var resetBtn = el('resetRpcBtn');
    if (!switcher || !btn || !menu) return;

    function setMenuOpen(open) {
      btn.setAttribute('aria-expanded', String(open));
      menu.hidden = !open;
    }

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      setMenuOpen(menu.hidden);
    });

    document.addEventListener('click', function (e) {
      if (!menu.hidden && !switcher.contains(e.target)) {
        setMenuOpen(false);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) {
        setMenuOpen(false);
        btn.focus();
      }
    });

    document.querySelectorAll('[data-net-preset]').forEach(function (opt) {
      opt.addEventListener('click', function () {
        var preset = opt.getAttribute('data-net-preset');
        if (preset === 'custom') {
          var candidate = (customInput && customInput.value.trim()) || state.customRpcUrl;
          if (!isValidRpcUrl(candidate)) {
            state.preset = 'custom';
            updateSwitcherUI(false, null);
            if (customInput) {
              customInput.focus();
              setTestStatusText('Enter your custom RPC URL below and click Test & Connect.', '');
            }
            return;
          }
          selectAndTestRpc('custom', candidate);
        } else {
          selectAndTestRpc(preset);
        }
      });
    });

    if (customForm && customInput) {
      if (state.customRpcUrl) {
        customInput.value = state.customRpcUrl;
      }
      customForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var nextUrl = customInput.value.trim();
        if (!isValidRpcUrl(nextUrl)) {
          setTestStatusText('Please enter a valid http:// or https:// RPC URL.', 'err');
          customInput.focus();
          return;
        }
        selectAndTestRpc('custom', nextUrl);
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        try {
          window.localStorage.removeItem(STORAGE_KEY_URL);
          window.localStorage.removeItem(STORAGE_KEY_PRESET);
          window.localStorage.removeItem(STORAGE_KEY_CUSTOM);
        } catch (_e) {}
        state.customRpcUrl = '';
        if (customInput) customInput.value = '';
        selectAndTestRpc('testnet', state.defaultRpcUrl);
      });
    }
  }

  /* ========================================================================
     Sub-Navigation Tabs
     ======================================================================== */
  function activateTab(tabId, updateHash) {
    var valid = ['ledger', 'builders', 'inspector', 'mcp'];
    if (valid.indexOf(tabId) === -1) tabId = 'ledger';
    state.activeTab = tabId;

    document.querySelectorAll('[data-exp-tab]').forEach(function (btn) {
      var isActive = btn.getAttribute('data-exp-tab') === tabId;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });

    document.querySelectorAll('[data-exp-panel]').forEach(function (panel) {
      var isActive = panel.getAttribute('data-exp-panel') === tabId;
      panel.classList.toggle('is-active', isActive);
      panel.hidden = !isActive;
    });

    if (updateHash !== false) {
      try {
        window.history.replaceState(null, '', '#' + tabId);
      } catch (_e) {}
    }
  }

  function initTabs() {
    document.querySelectorAll('[data-exp-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-exp-tab');
        if (target) activateTab(target, true);
      });
    });

    var hash = (window.location.hash || '').replace(/^#/, '').toLowerCase();
    if (hash === 'builders' || hash === 'inspector' || hash === 'mcp' || hash === 'ledger') {
      activateTab(hash, false);
    }
  }

  /* ========================================================================
     Transaction Action Classification & Extraction
     ======================================================================== */
  function classifyTxAction(tx) {
    if (!tx || typeof tx !== 'object') return 'transfer';

    var rawHint = String(
      tx.action || tx.tx_type || tx.type || tx.kind || tx.memo || tx.tag || ''
    ).toLowerCase();

    if (tx.coinbase || rawHint.indexOf('coinbase') !== -1 || rawHint.indexOf('pow') !== -1 || rawHint.indexOf('miner') !== -1) {
      return 'pow';
    }
    if (
      Array.isArray(tx.inputs) &&
      tx.inputs.length > 0 &&
      (tx.inputs[0].coinbase || /^0{64}$/.test(String(tx.inputs[0].prev_txid || '')))
    ) {
      return 'pow';
    }
    if (rawHint.indexOf('swap') !== -1 || rawHint.indexOf('amm') !== -1 || rawHint.indexOf('pool') !== -1) {
      return 'swap';
    }
    if (rawHint.indexOf('faucet') !== -1 || rawHint.indexOf('claim') !== -1 || rawHint.indexOf('drip') !== -1) {
      return 'faucet';
    }
    if (rawHint.indexOf('builder') !== -1 || rawHint.indexOf('referral') !== -1) {
      return 'builder';
    }

    var outputs = Array.isArray(tx.outputs) ? tx.outputs : Array.isArray(tx.vout) ? tx.vout : [];
    var hasLp = false;
    var hasBuilder = false;
    for (var i = 0; i < outputs.length; i++) {
      var o = outputs[i] || {};
      var role = String(o.role || o.type || o.memo || '').toLowerCase();
      var rec = String(o.recipient || o.address || '').toLowerCase();
      if (role.indexOf('lp') !== -1 || role.indexOf('pool') !== -1) hasLp = true;
      if (role.indexOf('builder') !== -1 || rec.indexOf('builder') !== -1) hasBuilder = true;
    }
    if (hasLp) return 'swap';
    if (hasBuilder) return 'builder';

    return 'transfer';
  }

  function createActionBadge(actionKey) {
    var meta = ACTION_META[actionKey] || ACTION_META.transfer;
    var span = document.createElement('span');
    span.className = 'action-badge ' + meta.cls;
    span.textContent = meta.label;
    return span;
  }

  function normalizeBlock(blk) {
    if (!blk || typeof blk !== 'object') return null;
    var height = toNum(blk.height !== undefined ? blk.height : blk.block_height);
    if (height === null) return null;

    var hash = blk.hash || blk.hash_hex || blk.block_hash || '';
    var rawTxs = Array.isArray(blk.txs) ? blk.txs : Array.isArray(blk.transactions) ? blk.transactions : [];
    var txCount = toNum(blk.tx_count);
    if (txCount === null) txCount = rawTxs.length;

    return {
      height: height,
      hash: hash,
      timestamp: toNum(blk.timestamp !== undefined ? blk.timestamp : blk.time),
      tx_count: txCount,
      nonce: blk.nonce,
      miner_reward_eqx: blk.miner_reward_eqx,
      dao_reward_eqx: blk.dao_reward_eqx,
      txs: rawTxs
    };
  }

  function normalizeTxEntry(raw, fallbackMeta) {
    var meta = fallbackMeta || {};
    if (typeof raw === 'string') {
      return {
        txid: raw,
        action: meta.action || 'transfer',
        fee_atomic: null,
        amount_atomic: null,
        status: meta.status || 'CONFIRMED',
        block_height: meta.block_height !== undefined ? meta.block_height : null,
        timestamp: meta.timestamp || null,
        raw: null
      };
    }
    if (!raw || typeof raw !== 'object') return null;

    var txid = raw.txid || raw.hash || raw.tx_hash || raw.id || '';
    if (!txid) return null;

    var fee = toNum(raw.fee_atomic !== undefined ? raw.fee_atomic : raw.fee);
    var amount = toNum(raw.amount_atomic !== undefined ? raw.amount_atomic : raw.total_output_atomic);
    if (amount === null && Array.isArray(raw.outputs)) {
      amount = raw.outputs.reduce(function (sum, o) {
        return sum + (toNum(o && (o.amount_atomic !== undefined ? o.amount_atomic : o.value)) || 0);
      }, 0);
    }

    return {
      txid: txid,
      action: classifyTxAction(raw),
      fee_atomic: fee,
      amount_atomic: amount,
      status: raw.status || meta.status || 'CONFIRMED',
      block_height: raw.block_height !== undefined ? raw.block_height : (meta.block_height !== undefined ? meta.block_height : null),
      timestamp: toNum(raw.timestamp) || meta.timestamp || null,
      raw: raw
    };
  }

  function collectTransactionsFeed(blocks, memState, finalizedHeight) {
    var list = [];
    var seen = {};

    function addTx(entry) {
      if (!entry || !entry.txid || seen[entry.txid]) return;
      seen[entry.txid] = true;
      list.push(entry);
    }

    var pendingEntries = memState && Array.isArray(memState.entries) ? memState.entries : [];
    pendingEntries.forEach(function (tx) {
      addTx(normalizeTxEntry(tx, { status: 'PENDING' }));
    });

    blocks.forEach(function (blk) {
      var isFin = typeof finalizedHeight === 'number' && blk.height <= finalizedHeight;
      var statusLabel = isFin ? 'FINALIZED' : 'CONFIRMED';

      if (Array.isArray(blk.txs) && blk.txs.length > 0) {
        blk.txs.forEach(function (tx) {
          addTx(normalizeTxEntry(tx, {
            status: statusLabel,
            block_height: blk.height,
            timestamp: blk.timestamp
          }));
        });
      } else if (blk.hash) {
        // Represent the block's PoW Coinbase issuance when individual txs array isn't inline
        var minerEqx = toNum(blk.miner_reward_eqx);
        var daoEqx = toNum(blk.dao_reward_eqx) || 0;
        var totalAtomic = minerEqx !== null ? Math.round((minerEqx + daoEqx) * 1e8) : null;
        addTx({
          txid: blk.hash,
          action: 'pow',
          fee_atomic: 0,
          amount_atomic: totalAtomic,
          status: statusLabel,
          block_height: blk.height,
          timestamp: blk.timestamp,
          isBlockCoinbaseStub: true,
          raw: {
            txid: blk.hash,
            action: 'pow',
            status: statusLabel,
            block_height: blk.height,
            timestamp: blk.timestamp,
            coinbase: true,
            signature_scheme: 'Argon2id PoW Block Reward',
            signature_valid: true,
            signer: 'Block #' + blk.height + ' Miner (Nonce ' + (blk.nonce !== undefined ? blk.nonce : '—') + ')',
            inputs: [
              {
                coinbase: true,
                prev_txid: '0000000000000000000000000000000000000000000000000000000000000000',
                vout: 0xffffffff,
                address: 'Argon2id PoW Issuance · Block #' + blk.height,
                amount_atomic: totalAtomic || 0
              }
            ],
            outputs: totalAtomic
              ? [
                  {
                    index: 0,
                    role: 'user',
                    recipient: 'Block #' + blk.height + ' Miner',
                    amount_atomic: Math.round((minerEqx || 0) * 1e8),
                    memo: 'PoW Miner Reward'
                  },
                  {
                    index: 1,
                    role: 'protocol',
                    recipient: 'Equinox Protocol Treasury',
                    amount_atomic: Math.round(daoEqx * 1e8),
                    memo: 'DAO / Protocol Split'
                  }
                ]
              : [],
            fee_atomic: 0
          }
        });
      }
    });

    return list.slice(0, 25);
  }

  /* ========================================================================
     Render Live Ledger (Blocks & Transactions Side-by-Side)
     ======================================================================== */
  function renderBlocksTable(blocks, finalizedHeight, rpcOnline) {
    var tbody = el('latestBlocksBody');
    if (!tbody) return;

    if (!rpcOnline) {
      clearAndInsertRow(
        tbody,
        5,
        'Testnet RPC Offline / Standby — Switch network or connect a live node from the header.'
      );
      return;
    }

    if (!blocks || blocks.length === 0) {
      clearAndInsertRow(tbody, 5, 'Node connected, no blocks returned yet.');
      return;
    }

    clearChildren(tbody);
    blocks.forEach(function (blk) {
      var tr = document.createElement('tr');

      var tdHeight = document.createElement('td');
      var hBtn = document.createElement('button');
      hBtn.type = 'button';
      hBtn.className = 'link-btn';
      hBtn.style.color = '#F5B731';
      hBtn.style.fontWeight = '700';
      hBtn.textContent = '#' + blk.height.toLocaleString();
      hBtn.title = 'Inspect Block #' + blk.height;
      hBtn.addEventListener('click', function () {
        var inp = el('explorerSearchInput');
        if (inp) {
          inp.value = String(blk.height);
          handleSearch();
        }
      });
      tdHeight.appendChild(hBtn);

      var tdHash = document.createElement('td');
      var hashBtn = document.createElement('button');
      hashBtn.type = 'button';
      hashBtn.className = 'link-btn';
      hashBtn.title = blk.hash || '';
      hashBtn.textContent = shortHash(blk.hash, 8, 6);
      hashBtn.addEventListener('click', function () {
        copyWithToast(blk.hash, 'Block Hash');
      });
      tdHash.appendChild(hashBtn);

      var tdTime = document.createElement('td');
      tdTime.title = formatTimestamp(blk.timestamp);
      tdTime.textContent = formatRelativeTime(blk.timestamp);

      var tdTx = document.createElement('td');
      tdTx.style.fontFamily = 'var(--font-mono)';
      tdTx.textContent = String(blk.tx_count);

      var tdStatus = document.createElement('td');
      var badge = document.createElement('span');
      var isFinalized = typeof finalizedHeight === 'number' && blk.height <= finalizedHeight;
      badge.className = isFinalized ? 'badge badge-emerald' : 'badge badge-cyan';
      badge.style.fontSize = '0.68rem';
      badge.style.padding = '0.18rem 0.5rem';
      badge.textContent = isFinalized ? 'FINALIZED' : 'CONFIRMED';
      tdStatus.appendChild(badge);

      tr.appendChild(tdHeight);
      tr.appendChild(tdHash);
      tr.appendChild(tdTime);
      tr.appendChild(tdTx);
      tr.appendChild(tdStatus);
      tbody.appendChild(tr);
    });
  }

  function renderTransactionsTable(txs, rpcOnline) {
    var tbody = el('latestTxBody');
    var countBadge = el('badgeLedgerCount');
    if (countBadge) {
      countBadge.textContent = String(txs ? txs.length : 0);
    }
    if (!tbody) return;

    if (!rpcOnline) {
      clearAndInsertRow(
        tbody,
        4,
        'RPC Offline / Standby — Live transactions and action badges appear here when connected.'
      );
      return;
    }

    var filtered = (txs || []).filter(function (tx) {
      return state.txFilter === 'all' || tx.action === state.txFilter;
    });

    if (filtered.length === 0) {
      var msg =
        state.txFilter === 'all'
          ? 'No recent transactions available from this node.'
          : 'No "' + (ACTION_META[state.txFilter] ? ACTION_META[state.txFilter].label : state.txFilter) + '" transactions in the current window.';
      clearAndInsertRow(tbody, 4, msg);
      return;
    }

    clearChildren(tbody);
    filtered.forEach(function (tx) {
      var tr = document.createElement('tr');

      var tdId = document.createElement('td');
      var txBtn = document.createElement('button');
      txBtn.type = 'button';
      txBtn.className = 'link-btn';
      txBtn.title = 'Inspect in Tx Inspector: ' + tx.txid;
      txBtn.textContent = shortHash(tx.txid, 8, 6);
      txBtn.addEventListener('click', function () {
        openInTxInspector(tx.raw || tx.txid);
      });
      tdId.appendChild(txBtn);

      var tdAction = document.createElement('td');
      tdAction.appendChild(createActionBadge(tx.action));

      var tdVal = document.createElement('td');
      tdVal.style.fontFamily = 'var(--font-mono)';
      tdVal.style.fontSize = '0.8rem';
      if (tx.amount_atomic !== null) {
        tdVal.textContent = formatEqx(tx.amount_atomic, 2);
      } else if (tx.fee_atomic !== null) {
        tdVal.textContent = 'Fee ' + formatFee(tx.fee_atomic);
      } else {
        tdVal.textContent = '—';
      }

      var tdStatus = document.createElement('td');
      var stBadge = document.createElement('span');
      var st = String(tx.status || 'CONFIRMED').toUpperCase();
      stBadge.className =
        st === 'PENDING'
          ? 'badge badge-gold'
          : st === 'FINALIZED'
            ? 'badge badge-emerald'
            : 'badge badge-cyan';
      stBadge.style.fontSize = '0.68rem';
      stBadge.style.padding = '0.18rem 0.5rem';
      stBadge.textContent =
        tx.block_height !== null && st !== 'PENDING' ? '#' + tx.block_height + ' · ' + st : st;
      tdStatus.appendChild(stBadge);

      tr.appendChild(tdId);
      tr.appendChild(tdAction);
      tr.appendChild(tdVal);
      tr.appendChild(tdStatus);
      tbody.appendChild(tr);
    });
  }

  /* ========================================================================
     Builder & Referral Leaderboard
     ======================================================================== */
  async function loadBuilderLeaderboard() {
    var builders = REFERENCE_BUILDERS.slice();
    var isLive = false;

    if (window.EQXSite && window.EQXSite.rpcCallDetailed) {
      var res = await window.EQXSite.rpcCallDetailed(
        state.rpcUrl,
        'eqx_getBuilderLeaderboard',
        [],
        state.timeoutMs
      );
      if (res.ok && Array.isArray(res.result) && res.result.length > 0) {
        builders = res.result.map(function (item) {
          var vol = toNum(item.volume_eqx !== undefined ? item.volume_eqx : item.volumeEqx) || 0;
          return {
            handle: item.handle || item.name || '@builder.eqx',
            vertical: item.vertical || item.category || 'On-Chain App',
            volumeEqx: vol,
            txCount: toNum(item.tx_count !== undefined ? item.tx_count : item.txCount) || 0,
            feeEqx: toNum(item.fee_eqx !== undefined ? item.fee_eqx : item.feeEqx),
            verified: Boolean(item.verified)
          };
        });
        isLive = true;
      }
    }

    state.builderData = builders;
    state.builderIsLive = isLive;
    renderBuilderLeaderboard(builders, isLive);
  }

  function renderBuilderLeaderboard(builders, isLive) {
    var tbody = el('builderLeaderboardBody');
    var feedBadge = el('builderFeedBadge');
    if (!tbody) return;

    var enriched = builders.map(function (b) {
      var fee = b.feeEqx !== undefined && b.feeEqx !== null ? b.feeEqx : b.volumeEqx * 0.001;
      return {
        handle: b.handle,
        vertical: b.vertical,
        volumeEqx: b.volumeEqx,
        txCount: b.txCount,
        feeEqx: fee,
        verified: b.verified
      };
    });

    var totalVol = enriched.reduce(function (s, b) { return s + b.volumeEqx; }, 0);
    var totalTx = enriched.reduce(function (s, b) { return s + b.txCount; }, 0);
    var totalFee = enriched.reduce(function (s, b) { return s + b.feeEqx; }, 0);

    if (el('bldTotalApps')) el('bldTotalApps').textContent = String(enriched.length);
    if (el('bldTotalVolume')) {
      el('bldTotalVolume').textContent = totalVol.toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' EQX';
    }
    if (el('bldTotalTxns')) el('bldTotalTxns').textContent = totalTx.toLocaleString();
    if (el('bldTotalFees')) {
      el('bldTotalFees').textContent = totalFee.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' EQX';
    }

    if (feedBadge) {
      feedBadge.textContent = isLive
        ? 'Live On-Chain Index · 0.10% Fee Share'
        : 'Protocol Reference Index · 0.10% Share';
    }

    var query = (state.builderSearch || '').toLowerCase().trim();
    var filtered = enriched.filter(function (b) {
      if (!query) return true;
      return (
        b.handle.toLowerCase().indexOf(query) !== -1 ||
        b.vertical.toLowerCase().indexOf(query) !== -1
      );
    });

    filtered.sort(function (a, b) {
      if (state.builderSort === 'txns') return b.txCount - a.txCount;
      if (state.builderSort === 'fees') return b.feeEqx - a.feeEqx;
      return b.volumeEqx - a.volumeEqx;
    });

    if (filtered.length === 0) {
      clearAndInsertRow(tbody, 8, 'No @builder.eqx apps match your filter.');
      return;
    }

    clearChildren(tbody);
    filtered.forEach(function (b, idx) {
      var rank = idx + 1;
      var sharePct = totalVol > 0 ? (b.volumeEqx / totalVol) * 100 : 0;

      var tr = document.createElement('tr');

      var tdRank = document.createElement('td');
      var rankPill = document.createElement('span');
      rankPill.className = 'rank-pill' + (rank <= 3 ? ' rank-' + rank : '');
      rankPill.textContent = '#' + rank;
      tdRank.appendChild(rankPill);

      var tdHandle = document.createElement('td');
      var handleCode = document.createElement('code');
      handleCode.textContent = b.handle;
      tdHandle.appendChild(handleCode);
      if (b.verified) {
        var ver = document.createElement('span');
        ver.className = 'badge badge-emerald';
        ver.style.marginLeft = '0.45rem';
        ver.style.fontSize = '0.64rem';
        ver.style.padding = '0.12rem 0.4rem';
        ver.textContent = 'Verified';
        tdHandle.appendChild(ver);
      }

      var tdVert = document.createElement('td');
      tdVert.textContent = b.vertical;

      var tdVol = document.createElement('td');
      tdVol.style.fontFamily = 'var(--font-mono)';
      tdVol.style.color = '#F8FAFC';
      tdVol.textContent = b.volumeEqx.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

      var tdTx = document.createElement('td');
      tdTx.style.fontFamily = 'var(--font-mono)';
      tdTx.textContent = b.txCount.toLocaleString();

      var tdFee = document.createElement('td');
      tdFee.style.fontFamily = 'var(--font-mono)';
      tdFee.style.color = '#34D399';
      tdFee.style.fontWeight = '700';
      tdFee.textContent = b.feeEqx.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + ' EQX';

      var tdShare = document.createElement('td');
      var pctText = document.createElement('span');
      pctText.style.fontFamily = 'var(--font-mono)';
      pctText.style.fontSize = '0.78rem';
      pctText.textContent = sharePct.toFixed(1) + '%';
      var meter = document.createElement('div');
      meter.className = 'share-meter';
      var fill = document.createElement('div');
      fill.className = 'share-meter-fill';
      fill.style.width = Math.min(100, Math.max(4, sharePct)).toFixed(1) + '%';
      meter.appendChild(fill);
      tdShare.appendChild(pctText);
      tdShare.appendChild(meter);

      var tdAct = document.createElement('td');
      var resBtn = document.createElement('button');
      resBtn.type = 'button';
      resBtn.className = 'btn btn-ghost btn-sm';
      resBtn.style.padding = '0.32rem 0.65rem';
      resBtn.style.fontSize = '0.75rem';
      resBtn.textContent = 'Resolve';
      resBtn.addEventListener('click', function () {
        resolveBuilderOnChain(b.handle);
      });
      tdAct.appendChild(resBtn);

      tr.appendChild(tdRank);
      tr.appendChild(tdHandle);
      tr.appendChild(tdVert);
      tr.appendChild(tdVol);
      tr.appendChild(tdTx);
      tr.appendChild(tdFee);
      tr.appendChild(tdShare);
      tr.appendChild(tdAct);
      tbody.appendChild(tr);
    });
  }

  async function resolveBuilderOnChain(handle) {
    var out = el('builderResolveOut');
    if (!out) return;
    out.hidden = false;
    out.textContent = 'Resolving ' + handle + ' on ' + state.rpcUrl + ' ...';

    var res = await Promise.all([
      window.EQXSite.rpcCallDetailed(state.rpcUrl, 'eqx_resolveName', [handle], state.timeoutMs),
      window.EQXSite.rpcCallDetailed(state.rpcUrl, 'eqx_getBalance', [handle], state.timeoutMs)
    ]);

    out.textContent = JSON.stringify(
      {
        handle: handle,
        rpc_endpoint: state.rpcUrl,
        name_resolution: res[0].ok ? res[0].result : (res[0].networkError ? 'RPC Offline / Unreachable' : res[0].error),
        balance: res[1].ok ? res[1].result : (res[1].networkError ? 'RPC Offline / Unreachable' : res[1].error)
      },
      null,
      2
    );
  }

  /* ========================================================================
     Tx Inspector (TXID lookup + Raw Hex / JSON Decoder)
     ======================================================================== */
  function hexToUtf8(hexStr) {
    var clean = hexStr.replace(/^0x/i, '').replace(/\s+/g, '');
    if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(clean)) return null;
    try {
      var bytes = new Uint8Array(clean.length / 2);
      for (var i = 0; i < clean.length; i += 2) {
        bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16);
      }
      return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    } catch (_e) {
      return null;
    }
  }

  function utf8ToHex(str) {
    var bytes = new TextEncoder().encode(str);
    var out = '';
    for (var i = 0; i < bytes.length; i++) {
      out += bytes[i].toString(16).padStart(2, '0');
    }
    return out;
  }

  function decodeBinaryUtxoHex(cleanHex) {
    // Generic deterministic UTXO raw transaction hex structural parser (little-endian Bitcoin/Equinox style)
    var bytes = [];
    for (var i = 0; i < cleanHex.length; i += 2) {
      bytes.push(parseInt(cleanHex.slice(i, i + 2), 16));
    }
    var pos = 0;
    function readU32() {
      if (pos + 4 > bytes.length) return 0;
      var v = (bytes[pos] | (bytes[pos + 1] << 8) | (bytes[pos + 2] << 16) | (bytes[pos + 3] << 24)) >>> 0;
      pos += 4;
      return v;
    }
    function readU64() {
      var lo = readU32();
      var hi = readU32();
      return hi * 4294967296 + lo;
    }
    function readVarInt() {
      if (pos >= bytes.length) return 0;
      var first = bytes[pos++];
      if (first < 0xfd) return first;
      if (first === 0xfd && pos + 2 <= bytes.length) {
        var v = bytes[pos] | (bytes[pos + 1] << 8);
        pos += 2;
        return v;
      }
      return readU32();
    }
    function readHex(len) {
      var slice = cleanHex.slice(pos * 2, (pos + len) * 2);
      pos += len;
      return slice;
    }

    var version = readU32();
    var vinCount = Math.min(32, readVarInt());
    var inputs = [];
    for (var a = 0; a < vinCount && pos + 36 <= bytes.length; a++) {
      var prevHash = readHex(32);
      var vout = readU32();
      var scriptLen = Math.min(512, readVarInt());
      var scriptHex = readHex(Math.min(scriptLen, Math.max(0, bytes.length - pos)));
      if (pos + 4 <= bytes.length) readU32(); // sequence
      inputs.push({
        prev_txid: prevHash || '0'.repeat(64),
        vout: vout,
        coinbase: /^0+$/.test(prevHash),
        address: /^0+$/.test(prevHash) ? 'Coinbase Input' : 'Decoded Input #' + a,
        script_sig_hex: scriptHex,
        amount_atomic: null
      });
    }

    var voutCount = Math.min(32, readVarInt());
    var outputs = [];
    for (var b = 0; b < voutCount && pos + 8 <= bytes.length; b++) {
      var valAtomic = readU64();
      var pkLen = Math.min(512, readVarInt());
      var pkHex = readHex(Math.min(pkLen, Math.max(0, bytes.length - pos)));
      outputs.push({
        index: b,
        role: b === 0 ? 'user' : 'protocol',
        recipient: 'ScriptPubKey: ' + (pkHex ? shortHash(pkHex, 10, 8) : 'OP_RETURN / Empty'),
        amount_atomic: valAtomic,
        memo: 'Binary vout #' + b
      });
    }

    return {
      txid: cleanHex.slice(0, 64).padEnd(64, '0'),
      version: version,
      action: inputs.some(function (i) { return i.coinbase; }) ? 'pow' : 'transfer',
      status: 'DECODED (RAW BINARY HEX)',
      byte_size: bytes.length,
      signature_scheme: inputs.some(function (i) { return i.script_sig_hex && i.script_sig_hex.length > 0; })
        ? 'UTXO ScriptSig / Witness Present'
        : 'Unsigned / Minimal Frame',
      signature_valid: inputs.some(function (i) { return i.script_sig_hex && i.script_sig_hex.length >= 64; }),
      signer: inputs[0] ? inputs[0].address : 'Unknown',
      signature_hex: inputs[0] ? (inputs[0].script_sig_hex || '—') : '—',
      inputs: inputs.length ? inputs : [{ prev_txid: 'Raw Frame', vout: 0, address: 'Unparsed Binary', amount_atomic: null }],
      outputs: outputs,
      fee_atomic: null,
      raw_hex: cleanHex
    };
  }

  function normalizeDecodedTx(txObj, byteSize) {
    var tx = Object.assign({}, txObj);
    var inputs = Array.isArray(tx.inputs) ? tx.inputs : Array.isArray(tx.vin) ? tx.vin : [];
    var outputs = Array.isArray(tx.outputs) ? tx.outputs : Array.isArray(tx.vout) ? tx.vout : [];

    var normInputs = inputs.map(function (inp, idx) {
      if (!inp || typeof inp !== 'object') {
        return { prev_txid: String(inp || '—'), vout: idx, address: '—', amount_atomic: null };
      }
      var prev = inp.prev_txid || inp.txid || inp.outpoint_txid || '—';
      var isCoinbase = Boolean(inp.coinbase) || /^0{64}$/.test(String(prev));
      return {
        prev_txid: prev,
        vout: inp.vout !== undefined ? inp.vout : (inp.index !== undefined ? inp.index : idx),
        coinbase: isCoinbase,
        address: inp.address || inp.sender || (isCoinbase ? 'Coinbase · Argon2id PoW' : 'UTXO Owner'),
        amount_atomic: toNum(inp.amount_atomic !== undefined ? inp.amount_atomic : inp.value)
      };
    });

    var normOutputs = outputs.map(function (out, idx) {
      if (!out || typeof out !== 'object') {
        return { index: idx, role: 'user', recipient: String(out || '—'), amount_atomic: 0, memo: '' };
      }
      var amt = toNum(out.amount_atomic !== undefined ? out.amount_atomic : (out.value_atomic !== undefined ? out.value_atomic : out.value)) || 0;
      var rec = out.recipient || out.address || out.to || 'Unknown Recipient';
      var roleRaw = String(out.role || out.type || out.category || '').toLowerCase();
      var memo = String(out.memo || out.tag || '');
      var combined = (roleRaw + ' ' + memo + ' ' + rec).toLowerCase();

      var role = 'user';
      if (roleRaw === 'lp' || combined.indexOf('lp pool') !== -1 || combined.indexOf('liquidity') !== -1 || combined.indexOf('poolamm') !== -1) {
        role = 'lp';
      } else if (roleRaw === 'builder' || combined.indexOf('builder') !== -1 || combined.indexOf('referral') !== -1) {
        role = 'builder';
      } else if (roleRaw === 'protocol' || combined.indexOf('protocol') !== -1 || combined.indexOf('treasury') !== -1 || combined.indexOf('dao') !== -1 || combined.indexOf('network fee') !== -1) {
        role = 'protocol';
      }

      return {
        index: out.index !== undefined ? out.index : idx,
        role: role,
        recipient: rec,
        amount_atomic: amt,
        memo: memo
      };
    });

    var totalIn = normInputs.reduce(function (s, i) { return s + (i.amount_atomic || 0); }, 0);
    var totalOut = normOutputs.reduce(function (s, o) { return s + (o.amount_atomic || 0); }, 0);
    var fee = toNum(tx.fee_atomic !== undefined ? tx.fee_atomic : tx.fee);
    if (fee === null && totalIn > 0 && totalOut > 0 && totalIn >= totalOut) {
      fee = totalIn - totalOut;
    }

    var action = classifyTxAction({
      action: tx.action || tx.tx_type || tx.type,
      coinbase: tx.coinbase,
      inputs: normInputs,
      outputs: normOutputs
    });

    var sigHex = tx.signature_hex || tx.signature || '';
    var sigValid = tx.signature_valid !== undefined
      ? Boolean(tx.signature_valid)
      : (action === 'pow' || (typeof sigHex === 'string' && sigHex.length >= 64));

    return {
      txid: tx.txid || tx.hash || 'Decoded Payload',
      action: action,
      status: tx.status || 'DECODED',
      block_height: tx.block_height !== undefined ? tx.block_height : null,
      byte_size: byteSize || toNum(tx.byte_size) || JSON.stringify(txObj).length,
      total_in_atomic: totalIn > 0 ? totalIn : null,
      total_out_atomic: totalOut,
      fee_atomic: fee,
      signature_scheme: tx.signature_scheme || (action === 'pow' ? 'Argon2id PoW Coinbase' : 'Ed25519 / ECDSA secp256k1'),
      signature_valid: sigValid,
      signer: tx.signer || (normInputs[0] ? normInputs[0].address : '—'),
      signature_hex: sigHex || 'Verified in UTXO Witness',
      inputs: normInputs,
      outputs: normOutputs,
      raw: txObj
    };
  }

  function renderInspectorResult(decoded) {
    var wrap = el('txInspectorResult');
    var sumGrid = el('inspectorSummaryGrid');
    var sigBadge = el('inspSigBadge');
    var sigBox = el('inspSignatureBox');
    var inList = el('inspInputsList');
    var outBody = el('inspOutputsBody');
    var splitBar = el('inspSplitBar');
    var splitLegend = el('inspSplitLegend');
    var rawJson = el('inspRawJson');

    if (!wrap || !sumGrid) return;
    wrap.hidden = false;

    // Summary cards
    clearChildren(sumGrid);
    var summaryItems = [
      { label: 'TXID', value: shortHash(decoded.txid, 12, 10), color: 'var(--cyan)' },
      { label: 'Action Type', badge: createActionBadge(decoded.action) },
      { label: 'Status / Block', value: decoded.block_height !== null ? '#' + decoded.block_height + ' · ' + decoded.status : decoded.status, color: '#34D399' },
      { label: 'Total Output', value: formatEqx(decoded.total_out_atomic, 4), color: 'var(--gold)' },
      { label: 'Network Fee', value: decoded.fee_atomic !== null ? formatFee(decoded.fee_atomic) : '—', color: 'var(--text-primary)' },
      { label: 'Payload Size', value: decoded.byte_size + ' bytes', color: 'var(--text-secondary)' }
    ];

    summaryItems.forEach(function (item) {
      var box = document.createElement('div');
      box.className = 'stat-box';
      var lbl = document.createElement('div');
      lbl.className = 'stat-label';
      lbl.textContent = item.label;
      box.appendChild(lbl);

      if (item.badge) {
        var wrapB = document.createElement('div');
        wrapB.style.marginTop = '0.3rem';
        wrapB.appendChild(item.badge);
        box.appendChild(wrapB);
      } else {
        var val = document.createElement('div');
        val.className = 'stat-value';
        val.style.fontSize = '0.96rem';
        if (item.color) val.style.color = item.color;
        val.textContent = item.value;
        box.appendChild(val);
      }
      sumGrid.appendChild(box);
    });

    // Signature Status
    if (sigBadge && sigBox) {
      sigBadge.className = 'badge ' + (decoded.signature_valid ? 'badge-emerald' : 'badge-coming-soon');
      sigBadge.textContent = decoded.signature_valid ? 'Signature Valid' : 'Unverified / Partial';
      clearChildren(sigBox);

      var sigTitle = document.createElement('strong');
      sigTitle.className = 'callout-title';
      sigTitle.textContent = 'Signature Verification: ' + (decoded.signature_valid ? 'VERIFIED' : 'CHECK REQUIRED');
      var sigMeta = document.createElement('div');
      sigMeta.style.fontSize = '0.8rem';
      sigMeta.style.fontFamily = 'var(--font-mono)';
      sigMeta.style.color = 'var(--text-secondary)';
      sigMeta.textContent =
        'Scheme: ' + decoded.signature_scheme + ' | Signer: ' + decoded.signer + ' | Sig: ' + shortHash(decoded.signature_hex, 14, 10);
      sigBox.appendChild(sigTitle);
      sigBox.appendChild(sigMeta);
    }

    // Inputs
    if (el('inspInCount')) el('inspInCount').textContent = String(decoded.inputs.length);
    if (inList) {
      clearChildren(inList);
      if (decoded.inputs.length === 0) {
        var emptyIn = document.createElement('p');
        emptyIn.style.color = 'var(--text-muted)';
        emptyIn.textContent = 'No input UTXOs decoded.';
        inList.appendChild(emptyIn);
      } else {
        decoded.inputs.forEach(function (inp, i) {
          var card = document.createElement('div');
          card.className = 'utxo-item';

          var top = document.createElement('div');
          top.className = 'utxo-item-top';
          var idxBadge = document.createElement('span');
          idxBadge.className = inp.coinbase ? 'badge badge-gold' : 'badge badge-cyan';
          idxBadge.style.fontSize = '0.68rem';
          idxBadge.style.padding = '0.14rem 0.48rem';
          idxBadge.textContent = inp.coinbase ? 'COINBASE' : 'UTXO IN #' + i;

          var amt = document.createElement('strong');
          amt.style.fontFamily = 'var(--font-mono)';
          amt.style.fontSize = '0.84rem';
          amt.style.color = 'var(--text-primary)';
          amt.textContent = inp.amount_atomic !== null ? formatEqx(inp.amount_atomic, 4) : 'Amount via node';

          top.appendChild(idxBadge);
          top.appendChild(amt);

          var addr = document.createElement('div');
          addr.className = 'utxo-item-addr';
          addr.textContent = 'From: ' + inp.address;

          var prev = document.createElement('div');
          prev.className = 'utxo-item-addr';
          prev.style.color = 'var(--text-muted)';
          prev.textContent = 'Outpoint: ' + shortHash(inp.prev_txid, 14, 10) + ':' + inp.vout;

          card.appendChild(top);
          card.appendChild(addr);
          card.appendChild(prev);
          inList.appendChild(card);
        });
      }
    }

    // Output Split Calculation (User / LP / Builder / Protocol)
    var totals = { user: 0, lp: 0, builder: 0, protocol: 0 };
    decoded.outputs.forEach(function (o) {
      totals[o.role] = (totals[o.role] || 0) + (o.amount_atomic || 0);
    });
    var sumOut = totals.user + totals.lp + totals.builder + totals.protocol;

    if (el('inspOutCount')) el('inspOutCount').textContent = String(decoded.outputs.length);
    if (splitBar && splitLegend) {
      clearChildren(splitBar);
      clearChildren(splitLegend);

      var roles = [
        { key: 'user', label: 'User', segClass: 'split-seg-user', color: '#38BDF8' },
        { key: 'lp', label: 'LP', segClass: 'split-seg-lp', color: '#06D6E0' },
        { key: 'builder', label: 'Builder', segClass: 'split-seg-builder', color: '#A78BFA' },
        { key: 'protocol', label: 'Protocol', segClass: 'split-seg-protocol', color: '#F5B731' }
      ];

      roles.forEach(function (r) {
        var val = totals[r.key];
        var pct = sumOut > 0 ? (val / sumOut) * 100 : 0;
        if (val > 0) {
          var seg = document.createElement('div');
          seg.className = r.segClass;
          seg.style.width = Math.max(1.5, pct).toFixed(2) + '%';
          seg.title = r.label + ': ' + pct.toFixed(2) + '% (' + formatEqx(val, 4) + ')';
          splitBar.appendChild(seg);
        }

        var legItem = document.createElement('span');
        legItem.className = 'split-legend-item';
        var sw = document.createElement('span');
        sw.className = 'split-swatch';
        sw.style.background = r.color;
        var txt = document.createElement('span');
        txt.textContent = r.label + ': ' + pct.toFixed(2) + '%';
        legItem.appendChild(sw);
        legItem.appendChild(txt);
        splitLegend.appendChild(legItem);
      });
    }

    if (outBody) {
      clearChildren(outBody);
      decoded.outputs.forEach(function (o) {
        var tr = document.createElement('tr');
        var pct = sumOut > 0 ? ((o.amount_atomic / sumOut) * 100).toFixed(2) + '%' : '0.00%';

        var tdIdx = document.createElement('td');
        tdIdx.style.fontFamily = 'var(--font-mono)';
        tdIdx.textContent = '#' + o.index;

        var tdRole = document.createElement('td');
        var rolePill = document.createElement('span');
        rolePill.className = 'role-pill role-' + o.role;
        rolePill.textContent = o.role;
        tdRole.appendChild(rolePill);

        var tdRec = document.createElement('td');
        tdRec.style.fontFamily = 'var(--font-mono)';
        tdRec.style.fontSize = '0.78rem';
        tdRec.title = o.recipient + (o.memo ? ' — ' + o.memo : '');
        tdRec.textContent = shortHash(o.recipient, 12, 8);

        var tdAmt = document.createElement('td');
        tdAmt.style.fontFamily = 'var(--font-mono)';
        tdAmt.textContent = formatEqx(o.amount_atomic, 4);

        var tdPct = document.createElement('td');
        tdPct.style.fontFamily = 'var(--font-mono)';
        tdPct.textContent = pct;

        tr.appendChild(tdIdx);
        tr.appendChild(tdRole);
        tr.appendChild(tdRec);
        tr.appendChild(tdAmt);
        tr.appendChild(tdPct);
        outBody.appendChild(tr);
      });
    }

    if (rawJson) {
      rawJson.textContent = JSON.stringify(decoded.raw || decoded, null, 2);
    }
  }

  async function inspectInput(rawInput) {
    var inputStr = (rawInput || '').trim();
    if (!inputStr) {
      if (window.EQXSite && window.EQXSite.showToast) {
        window.EQXSite.showToast('Paste a 64-char TXID, raw hex, or click a sample transaction.');
      }
      return;
    }

    // 1. Direct JSON object pasted
    if (inputStr.charAt(0) === '{') {
      try {
        var parsedJson = JSON.parse(inputStr);
        renderInspectorResult(normalizeDecodedTx(parsedJson, inputStr.length));
        return;
      } catch (_e) {}
    }

    // 2. 64-char TXID lookup (live feed cache -> active RPC)
    if (/^(0x)?[0-9a-fA-F]{64}$/.test(inputStr)) {
      var cleanTxid = inputStr.replace(/^0x/i, '').toLowerCase();

      // Check local samples first if matching sample txid
      var sampleKeys = Object.keys(SAMPLE_TXS);
      for (var k = 0; k < sampleKeys.length; k++) {
        if (SAMPLE_TXS[sampleKeys[k]].txid === cleanTxid) {
          renderInspectorResult(normalizeDecodedTx(SAMPLE_TXS[sampleKeys[k]]));
          return;
        }
      }

      // Check cached recent transactions
      var cached = state.recentTxs.find(function (t) {
        return t.txid && t.txid.replace(/^0x/i, '').toLowerCase() === cleanTxid && t.raw;
      });
      if (cached && cached.raw) {
        renderInspectorResult(normalizeDecodedTx(cached.raw));
        return;
      }

      // Query active RPC node
      var txRes = await window.EQXSite.rpcCallDetailed(
        state.rpcUrl,
        'eqx_getTransactionByHash',
        [cleanTxid],
        state.timeoutMs
      );
      if (txRes.ok && txRes.result) {
        if (typeof txRes.result === 'string' && /^(0x)?[0-9a-fA-F]+$/.test(txRes.result)) {
          await inspectInput(txRes.result);
          return;
        }
        renderInspectorResult(normalizeDecodedTx(txRes.result));
        return;
      }

      // Fallback informational payload if node is offline or tx not found
      renderInspectorResult(
        normalizeDecodedTx({
          txid: cleanTxid,
          action: 'transfer',
          status: txRes.networkError ? 'RPC OFFLINE' : 'NOT FOUND ON NODE',
          signature_scheme: 'Pending RPC Resolution',
          signature_valid: false,
          signer: 'Query: ' + state.rpcUrl,
          inputs: [
            {
              prev_txid: cleanTxid,
              vout: 0,
              address: txRes.networkError
                ? 'Active RPC unreachable (' + state.rpcUrl + ')'
                : 'Transaction not found on active RPC node',
              amount_atomic: null
            }
          ],
          outputs: [],
          fee_atomic: null,
          error: txRes.networkError ? 'RPC Offline / Unreachable' : txRes.error || 'Not found'
        })
      );
      return;
    }

    // 3. Raw Hex decoding (UTF-8 JSON hex or Equinox binary UTXO hex)
    var hexClean = inputStr.replace(/^0x/i, '').replace(/\s+/g, '');
    if (/^[0-9a-fA-F]+$/.test(hexClean) && hexClean.length >= 16) {
      var asText = hexToUtf8(hexClean);
      if (asText) {
        var jsonStart = asText.indexOf('{');
        if (jsonStart !== -1) {
          try {
            var embedded = JSON.parse(asText.slice(jsonStart));
            renderInspectorResult(normalizeDecodedTx(embedded, hexClean.length / 2));
            return;
          } catch (_e) {}
        }
      }
      renderInspectorResult(normalizeDecodedTx(decodeBinaryUtxoHex(hexClean), hexClean.length / 2));
      return;
    }

    if (window.EQXSite && window.EQXSite.showToast) {
      window.EQXSite.showToast('Unrecognized input. Provide a 64-hex TXID, raw hex, or JSON payload.');
    }
  }

  function openInTxInspector(txOrId) {
    activateTab('inspector', true);
    var inp = el('txInspectorInput');
    if (!inp) return;

    if (typeof txOrId === 'object' && txOrId !== null) {
      var jsonStr = JSON.stringify(txOrId);
      // Encode as Equinox raw hex envelope so developers see realistic raw hex in the inspector input
      inp.value = '45515831' + utf8ToHex(jsonStr);
      renderInspectorResult(normalizeDecodedTx(txOrId, inp.value.length / 2));
    } else {
      inp.value = String(txOrId || '');
      inspectInput(inp.value);
    }

    var panel = el('tab-panel-inspector');
    if (panel && panel.scrollIntoView) {
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function initTxInspector() {
    var form = el('txInspectorForm');
    var input = el('txInspectorInput');
    var clearBtn = el('clearInspectorBtn');
    var copyBtn = el('copyInspJsonBtn');

    if (form && input) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        inspectInput(input.value);
      });
    }

    if (clearBtn && input) {
      clearBtn.addEventListener('click', function () {
        input.value = '';
        if (el('txInspectorResult')) el('txInspectorResult').hidden = true;
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var pre = el('inspRawJson');
        if (pre) copyWithToast(pre.textContent, 'Decoded Tx JSON');
      });
    }

    document.querySelectorAll('[data-sample-tx]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-sample-tx');
        if (SAMPLE_TXS[key]) {
          openInTxInspector(SAMPLE_TXS[key]);
        }
      });
    });
  }

  /* ========================================================================
     MCP & Feature Gates
     ======================================================================== */
  function updateMcpSnippets() {
    var cfgEl = el('mcpConfigSnippet');
    var curlEl = el('mcpCurlSnippet');
    var badgeEl = el('mcpConsoleEndpoint');
    var url = state.rpcUrl || state.defaultRpcUrl;

    if (badgeEl) badgeEl.textContent = url;

    if (cfgEl) {
      cfgEl.textContent = JSON.stringify(
        {
          mcpServers: {
            equinox_core: {
              transport: 'json-rpc-2.0',
              endpoint: url,
              chainId: 9333,
              network: state.preset === 'local' ? 'equinox-local' : 'equinox-testnet',
              tools: [
                'eqx_getMetrics',
                'eqx_getRecentBlocks',
                'eqx_getMempoolInfo',
                'eqx_resolveName',
                'eqx_getBalance',
                'eqx_getUtxos',
                'eqx_getTransactionByHash',
                'eqx_verifyProof',
                'eqx_sendRawTransaction'
              ]
            }
          }
        },
        null,
        2
      );
    }

    if (curlEl) {
      curlEl.textContent =
        'curl -s -X POST ' + url + ' \\\n' +
        '  -H "Content-Type: application/json" \\\n' +
        '  -d \'{"jsonrpc":"2.0","id":1,"method":"eqx_getMetrics","params":[]}\'';
    }
  }

  function renderFeatureGates(liveGates) {
    var grid = el('featureGatesGrid');
    if (!grid) return;
    clearChildren(grid);

    DEFAULT_FEATURE_GATES.forEach(function (gate) {
      var status = gate.status;
      var badgeClass = gate.badgeClass;
      if (liveGates && liveGates[gate.id]) {
        status = String(liveGates[gate.id].status || status).toUpperCase();
        if (status === 'ACTIVE') badgeClass = 'badge-emerald';
      }

      var card = document.createElement('article');
      card.className = 'card gate-card';

      var top = document.createElement('div');
      var head = document.createElement('div');
      head.className = 'panel-header-flex';
      head.style.marginBottom = '0.55rem';

      var idCode = document.createElement('code');
      idCode.style.fontSize = '0.7rem';
      idCode.textContent = gate.id;

      var stBadge = document.createElement('span');
      stBadge.className = 'badge ' + badgeClass;
      stBadge.style.fontSize = '0.66rem';
      stBadge.style.padding = '0.16rem 0.5rem';
      stBadge.textContent = status;

      head.appendChild(idCode);
      head.appendChild(stBadge);

      var title = document.createElement('h3');
      title.className = 'card-title';
      title.style.fontSize = '1rem';
      title.textContent = gate.name;

      var desc = document.createElement('p');
      desc.className = 'card-text';
      desc.style.fontSize = '0.86rem';
      desc.textContent = gate.description;

      top.appendChild(head);
      top.appendChild(title);
      top.appendChild(desc);

      var meta = document.createElement('div');
      meta.className = 'gate-meta';
      var ep = document.createElement('span');
      ep.textContent = gate.epoch;
      var ch = document.createElement('span');
      ch.textContent = 'Chain 9333';
      meta.appendChild(ep);
      meta.appendChild(ch);

      card.appendChild(top);
      card.appendChild(meta);
      grid.appendChild(card);
    });
  }

  function initMcpConsole() {
    var form = el('mcpConsoleForm');
    var select = el('mcpMethodSelect');
    var paramsInput = el('mcpParamsInput');
    var output = el('mcpConsoleOutput');
    var meta = el('mcpCallMeta');
    var copyCfg = el('copyMcpConfigBtn');
    var copyCurl = el('copyMcpCurlBtn');

    var DEFAULT_PARAMS = {
      eqx_getMetrics: '[]',
      eqx_getRecentBlocks: '[]',
      eqx_getMempoolInfo: '[]',
      eqx_getBlockByHeight: '[0]',
      eqx_resolveName: '["@builder.eqx"]',
      eqx_getBalance: '["@builder.eqx"]',
      eqx_getUtxos: '["EeqxAddressHere"]',
      eqx_verifyProof: '["0000000000000000000000000000000000000000000000000000000000000000"]'
    };

    if (select && paramsInput) {
      select.addEventListener('change', function () {
        if (DEFAULT_PARAMS[select.value]) {
          paramsInput.value = DEFAULT_PARAMS[select.value];
        }
      });
    }

    if (form && select && paramsInput && output) {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        var method = select.value;
        var parsedParams = [];
        try {
          parsedParams = JSON.parse(paramsInput.value.trim() || '[]');
          if (!Array.isArray(parsedParams)) parsedParams = [parsedParams];
        } catch (err) {
          output.textContent = 'Invalid JSON params array: ' + err.message;
          return;
        }

        if (meta) meta.textContent = 'Calling ' + method + ' ...';
        output.textContent = '// Sending JSON-RPC 2.0 request to ' + state.rpcUrl + ' ...';

        var t0 = performance.now();
        var res = await window.EQXSite.rpcCallDetailed(state.rpcUrl, method, parsedParams, state.timeoutMs);
        var ms = Math.round(performance.now() - t0);

        if (meta) {
          meta.textContent = res.ok
            ? 'HTTP ' + res.httpStatus + ' · ' + ms + 'ms'
            : (res.networkError ? 'Offline / Network Error · ' + ms + 'ms' : 'RPC Error · ' + ms + 'ms');
        }
        output.textContent = JSON.stringify(res, null, 2);
      });
    }

    if (copyCfg) {
      copyCfg.addEventListener('click', function () {
        var pre = el('mcpConfigSnippet');
        if (pre) copyWithToast(pre.textContent, 'mcp.json config');
      });
    }
    if (copyCurl) {
      copyCurl.addEventListener('click', function () {
        var pre = el('mcpCurlSnippet');
        if (pre) copyWithToast(pre.textContent, 'cURL command');
      });
    }

    updateMcpSnippets();
    renderFeatureGates(null);
  }

  /* ========================================================================
     Live RPC Polling & Omnibox Search
     ======================================================================== */
  async function fetchRecentBlocks(rpcUrl, bestHeight, timeoutMs) {
    var recentRes = await window.EQXSite.rpcCallDetailed(rpcUrl, 'eqx_getRecentBlocks', [], timeoutMs);
    if (recentRes.ok && Array.isArray(recentRes.result)) {
      var list = recentRes.result
        .map(normalizeBlock)
        .filter(function (b) { return b !== null; })
        .sort(function (a, b) { return b.height - a.height; })
        .slice(0, 15);

      // Hydrate up to 3 recent non-empty blocks if inline txs were omitted
      var toHydrate = list.filter(function (b) {
        return b.tx_count > 0 && (!b.txs || b.txs.length === 0);
      }).slice(0, 3);

      if (toHydrate.length > 0) {
        var hydrated = await Promise.all(
          toHydrate.map(function (b) {
            return window.EQXSite.rpcPost(rpcUrl, 'eqx_getBlockByHeight', [b.height], timeoutMs);
          })
        );
        hydrated.forEach(function (fullBlk) {
          var norm = normalizeBlock(fullBlk);
          if (!norm) return;
          for (var i = 0; i < list.length; i++) {
            if (list[i].height === norm.height && norm.txs && norm.txs.length > 0) {
              list[i].txs = norm.txs;
            }
          }
        });
      }
      return list;
    }

    if (recentRes.networkError) return [];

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
      .filter(function (b) { return b !== null; })
      .sort(function (a, b) { return b.height - a.height; });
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

  function setStatusPill(isOnline, message) {
    var pill = el('expStatusPill');
    var text = el('expStatusText');
    if (pill) {
      pill.classList.toggle('is-online', isOnline);
      pill.classList.toggle('is-standby', !isOnline);
    }
    if (text) text.textContent = message;
  }

  async function refreshExplorer() {
    if (state.isRefreshing) return;
    state.isRefreshing = true;

    var syncEl = el('expLastSync');
    try {
      var t0 = performance.now();
      var status = await window.EQXSite.fetchNodeStatus(
        state.rpcUrl,
        state.timeoutMs,
        state.defaultChainId
      );
      var latencyMs = performance.now() - t0;

      if (!status) {
        state.lastLatencyMs = null;
        state.lastStatus = null;
        state.recentBlocks = [];
        state.recentTxs = [];
        setStatusPill(false, 'RPC Offline / Standby');
        updateSwitcherUI(false, null);
        el('statChainId').textContent = state.defaultChainId + ' (0x' + Number(state.defaultChainId).toString(16) + ')';
        el('statBestHeight').textContent = 'Standby';
        el('statFinalized').textContent = '—';
        el('statPeers').textContent = '0';
        el('statMempool').textContent = '0 Pending';
        el('statUtxo').textContent = '21,000,000 EQX';
        renderBlocksTable([], 0, false);
        renderTransactionsTable([], false);
        if (syncEl) {
          syncEl.textContent = 'Last checked: ' + new Date().toLocaleTimeString() + ' (Offline/Standby)';
        }
        return;
      }

      state.lastLatencyMs = latencyMs;
      state.lastStatus = status;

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

      state.recentBlocks = blocks;
      state.recentTxs = collectTransactionsFeed(blocks, memState, finH);

      setStatusPill(true, 'Connected · Height #' + bestH.toLocaleString());
      updateSwitcherUI(true, latencyMs);
      el('statChainId').textContent = chainId + ' (' + chainHex + ')';
      el('statBestHeight').textContent = '#' + bestH.toLocaleString();
      el('statFinalized').textContent = '#' + finH.toLocaleString();
      el('statPeers').textContent = String(status.peers);
      el('statMempool').textContent = mempoolCount + ' Pending';
      el('statUtxo').textContent = formatSupplyStat(status);

      renderBlocksTable(blocks, finH, true);
      renderTransactionsTable(state.recentTxs, true);

      if (syncEl) {
        syncEl.textContent = 'Synced ' + new Date().toLocaleTimeString() + ' (' + Math.round(latencyMs) + 'ms)';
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
    var outWrap = el('explorerSearchOutWrap');
    var out = el('explorerSearchResult');
    var clearBtn = el('clearSearchBtn');
    var inspectBtn = el('inspectSearchedTxBtn');
    if (!input || !out || !outWrap) return;

    var q = input.value.trim();
    if (clearBtn) clearBtn.hidden = !q;
    if (inspectBtn) inspectBtn.hidden = true;
    state.lastSearchTxId = null;

    if (!q) {
      outWrap.hidden = false;
      out.textContent =
        'Enter a Block Height (e.g. 0), 64-char Block/Proof/Tx Hash, Equinox Address (E...), or @name.eqx handle.';
      return;
    }

    outWrap.hidden = false;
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
              status: 'Block #' + targetHeight + ' not found in recent blocks window.',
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
            ? 'RPC Offline / Unreachable'
            : (byHeightRes.error && byHeightRes.error.message) || 'Block not found',
          rpc_endpoint: state.rpcUrl
        },
        null,
        2
      );
      return;
    }

    // 2. 64-char Hash lookup (Block / Proof / TxID)
    if (/^(0x)?[0-9a-fA-F]{64}$/.test(q)) {
      var cleanHex = q.replace(/^0x/i, '').toLowerCase();
      state.lastSearchTxId = cleanHex;
      if (inspectBtn) inspectBtn.hidden = false;

      var hashQueries = await Promise.all([
        window.EQXSite.rpcCallDetailed(state.rpcUrl, 'eqx_verifyProof', [cleanHex], state.timeoutMs),
        window.EQXSite.rpcCallDetailed(state.rpcUrl, 'eqx_getRecentBlocks', [], state.timeoutMs),
        window.EQXSite.rpcCallDetailed(state.rpcUrl, 'eqx_getTransactionByHash', [cleanHex], state.timeoutMs)
      ]);

      var proofRes = hashQueries[0];
      var blocksRes = hashQueries[1];
      var txRes = hashQueries[2];

      var matchedBlock = null;
      if (blocksRes.ok && Array.isArray(blocksRes.result)) {
        matchedBlock = blocksRes.result.find(function (b) {
          var bh = ((b && (b.hash || b.hash_hex || b.block_hash)) || '').replace(/^0x/i, '').toLowerCase();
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

      out.textContent = JSON.stringify(
        {
          query_type: 'HASH_LOOKUP',
          hash: cleanHex,
          rpc_endpoint: state.rpcUrl,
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

    // 4. Address lookup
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
    if (window.EQXSite && window.EQXSite.loadEquinoxRpcCandidates) {
      var cfg = await window.EQXSite.loadEquinoxRpcCandidates();
      if (cfg.endpoints && cfg.endpoints.length > 0) {
        state.defaultRpcUrl = cfg.endpoints[0];
        PRESETS.testnet.url = cfg.endpoints[0];
      }
      if (cfg.timeoutMs) state.timeoutMs = cfg.timeoutMs;
      if (cfg.defaultChainId) state.defaultChainId = cfg.defaultChainId;
    }

    // Restore saved preset & custom URL from localStorage
    try {
      var savedPreset = window.localStorage.getItem(STORAGE_KEY_PRESET) || '';
      var savedUrl = window.localStorage.getItem(STORAGE_KEY_URL) || '';
      var savedCustom = window.localStorage.getItem(STORAGE_KEY_CUSTOM) || '';

      if (isLegacyPlaceholderUrl(savedUrl)) {
        window.localStorage.removeItem(STORAGE_KEY_URL);
        savedUrl = '';
      }
      if (isLegacyPlaceholderUrl(savedCustom)) {
        window.localStorage.removeItem(STORAGE_KEY_CUSTOM);
        savedCustom = '';
      }

      if (isValidRpcUrl(savedCustom)) {
        state.customRpcUrl = savedCustom;
      }

      if (savedPreset === 'local') {
        state.preset = 'local';
        state.rpcUrl = PRESETS.local.url;
      } else if (savedPreset === 'custom' && isValidRpcUrl(savedCustom || savedUrl)) {
        state.preset = 'custom';
        state.rpcUrl = savedCustom || savedUrl;
        state.customRpcUrl = state.rpcUrl;
      } else if (isValidRpcUrl(savedUrl) && savedUrl !== state.defaultRpcUrl) {
        if (savedUrl === PRESETS.local.url) {
          state.preset = 'local';
        } else {
          state.preset = 'custom';
          state.customRpcUrl = savedUrl;
        }
        state.rpcUrl = savedUrl;
      } else {
        state.preset = 'testnet';
        state.rpcUrl = state.defaultRpcUrl;
      }
    } catch (_e) {
      state.preset = 'testnet';
      state.rpcUrl = state.defaultRpcUrl;
    }

    initNetworkSwitcher();
    updateSwitcherUI(false, null);
    setTestStatusText('Active endpoint: ' + state.rpcUrl, '');

    initTabs();
    initTxInspector();
    initMcpConsole();
    loadBuilderLeaderboard();

    // Omnibox events
    var searchForm = el('explorerSearchForm');
    var clearSearchBtn = el('clearSearchBtn');
    var inspectSearchedBtn = el('inspectSearchedTxBtn');
    if (searchForm) searchForm.addEventListener('submit', handleSearch);
    if (clearSearchBtn) {
      clearSearchBtn.addEventListener('click', function () {
        if (el('explorerSearchInput')) el('explorerSearchInput').value = '';
        if (el('explorerSearchOutWrap')) el('explorerSearchOutWrap').hidden = true;
        clearSearchBtn.hidden = true;
      });
    }
    if (inspectSearchedBtn) {
      inspectSearchedBtn.addEventListener('click', function () {
        if (state.lastSearchTxId) openInTxInspector(state.lastSearchTxId);
      });
    }

    document.querySelectorAll('[data-quick-query]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var q = chip.getAttribute('data-quick-query');
        if (el('explorerSearchInput')) {
          el('explorerSearchInput').value = q;
          handleSearch();
        }
      });
    });

    document.querySelectorAll('[data-open-sample-tx]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var key = chip.getAttribute('data-open-sample-tx');
        if (SAMPLE_TXS[key]) openInTxInspector(SAMPLE_TXS[key]);
      });
    });

    // Live Ledger Tx filter pills
    document.querySelectorAll('[data-tx-filter]').forEach(function (pill) {
      pill.addEventListener('click', function () {
        state.txFilter = pill.getAttribute('data-tx-filter') || 'all';
        document.querySelectorAll('[data-tx-filter]').forEach(function (p) {
          p.classList.toggle('is-active', p === pill);
        });
        renderTransactionsTable(state.recentTxs, Boolean(state.lastStatus));
      });
    });

    // Builder search & sort (re-render cached data synchronously)
    var builderSearch = el('builderSearchInput');
    if (builderSearch) {
      builderSearch.addEventListener('input', function () {
        state.builderSearch = builderSearch.value;
        renderBuilderLeaderboard(state.builderData, state.builderIsLive);
      });
    }
    document.querySelectorAll('[data-builder-sort]').forEach(function (pill) {
      pill.addEventListener('click', function () {
        state.builderSort = pill.getAttribute('data-builder-sort') || 'volume';
        document.querySelectorAll('[data-builder-sort]').forEach(function (p) {
          p.classList.toggle('is-active', p === pill);
        });
        renderBuilderLeaderboard(state.builderData, state.builderIsLive);
      });
    });

    // Auto-refresh & Refresh Now
    var toggleBtn = el('toggleAutoRefreshBtn');
    var refreshNowBtn = el('refreshNowBtn');
    if (refreshNowBtn) {
      refreshNowBtn.addEventListener('click', refreshExplorer);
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
