/* ========================================
   Studio kit: wallet, chain and page plumbing shared by the NFT and DeFi studios.
   Reads go straight to the chain RPC; every write is signed in MetaMask.
   The DAO studio (dao-studio.js) came first and keeps its own copy of this code.
   Usage: var K = StudioKit.make({ key, rootId, title, artifact, str, ... });
   ======================================== */
(function () {
    'use strict';

    var OVR = window.DS_CONFIG || {};
    var CFG = {
        chainId: OVR.chainId || 1337,
        chainName: OVR.chainName || 'Akadal Chain',
        rpc: OVR.rpc || 'https://rpc.blockchain.akadal.tr',
        explorer: OVR.explorer || 'https://explorer.blockchain.akadal.tr',
        pollMs: OVR.pollMs || 4000,
        txTimeoutMs: OVR.txTimeoutMs || 180000
    };
    var ZERO = '0x0000000000000000000000000000000000000000';

    var COMMON = {
        tr: {
            connect: "MetaMask'ı bağla", noWalletShort: "MetaMask yok",
            noWallet: "Tarayıcıda MetaMask bulunamadı. Zinciri cüzdansız izleyebilirsiniz; işlem yapmak için MetaMask gerekir.",
            switchNet: "Akadal Chain'e geç", faucet: "Musluktan ETH al", faucetHint: "Adresinizi kopyalayıp musluk sayfasına yapıştırın.",
            netDown: "Zincire ulaşılamıyor, tekrar deneniyor", block: "Blok", you: "Sen",
            copy: "Kopyala", copied: "Kopyalandı", copyAddr: "Adresi kopyala", share: "Paylaşım bağlantısı",
            explorer: "Explorer", remove: "Kapat", forget: "Listeden çıkar", loading: "Yükleniyor…", open: "Aç",
            txSign: "{l}: MetaMask'ta onaylayın…", txPending: "{l}: işlem bloğa yazılıyor…", txOk: "{l}: tamamlandı.",
            txErr: "{l}: olmadı.", txBusy: "Önceki işlem bitmeden yenisi gönderilemez.",
            rejected: "İşlemi MetaMask'ta reddettiniz.", txTimeout: "İşlem 3 dakikada bloğa girmedi. Explorer'dan bakın; ağ yoğun olabilir.",
            txReverted: "Sözleşme işlemi geri çevirdi. Durum siz onaylarken değişmiş olabilir; sayfa tazelendi, tekrar deneyin.",
            generic: "Hata: {m}", e_funds: "Cüzdanda yeterli ETH yok. Musluktan ETH alın.",
            badAddr: "Geçerli bir adres girin (0x ile başlayan 42 karakter).", notContract: "Bu adreste sözleşme yok.",
            errAmount: "Miktar okunamadı: \"{a}\". Ondalık için virgül ya da nokta kullanın, binlik ayırıcı kullanmayın.",
            findPh: "0x… adres ya da paylaşım bağlantısı", scan: "Zinciri tara", scanning: "Zincir taranıyor…",
            mine: "Benim açtıklarım ve son baktıklarım", creator: "Kurucu", fixErrors: "Önce formdaki hataları düzeltin.",
            tplReal: "Gerçek hayatta", tplTry: "Derste deneyin", deployed: "Zincire yazıldı.", needWallet: "Bu işlem için MetaMask'ı bağlayın.",
            shareCopied: "Paylaşım bağlantısı kopyalandı. Öğrenciler bu bağlantıyla doğrudan buraya gelir.",
            evNone: "Henüz olay yok.", left: "{t} kaldı"
        },
        en: {
            connect: "Connect MetaMask", noWalletShort: "No MetaMask",
            noWallet: "MetaMask was not found in this browser. You can watch the chain without a wallet; sending transactions needs MetaMask.",
            switchNet: "Switch to Akadal Chain", faucet: "Get ETH from the faucet", faucetHint: "Copy your address and paste it on the faucet page.",
            netDown: "Chain unreachable, retrying", block: "Block", you: "You",
            copy: "Copy", copied: "Copied", copyAddr: "Copy address", share: "Share link",
            explorer: "Explorer", remove: "Close", forget: "Remove from list", loading: "Loading…", open: "Open",
            txSign: "{l}: confirm in MetaMask…", txPending: "{l}: waiting for a block…", txOk: "{l}: done.",
            txErr: "{l}: failed.", txBusy: "Wait for the previous transaction to finish.",
            rejected: "You rejected the transaction in MetaMask.", txTimeout: "The transaction was not mined within 3 minutes. Check the explorer; the network may be busy.",
            txReverted: "The contract rejected the transaction. The state may have changed while you confirmed; the page is refreshed, try again.",
            generic: "Error: {m}", e_funds: "Not enough ETH in the wallet. Get some from the faucet.",
            badAddr: "Enter a valid address (42 characters starting with 0x).", notContract: "There is no contract at this address.",
            errAmount: "Could not read the amount \"{a}\". Use a dot for decimals and no thousands separators.",
            findPh: "0x… address or share link", scan: "Scan the chain", scanning: "Scanning the chain…",
            mine: "Created by me and recently viewed", creator: "Creator", fixErrors: "Fix the errors in the form first.",
            tplReal: "In real life", tplTry: "Try it in class", deployed: "Written to the chain.", needWallet: "Connect MetaMask for this.",
            shareCopied: "Share link copied. Students land directly here with it.",
            evNone: "No events yet.", left: "{t} left"
        }
    };

    function make(opts) {
        var ART = opts.artifact;
        var IFACE = (ART && window.ethers) ? new ethers.Interface(ART.abi) : null;
        var STR = opts.str || { tr: {}, en: {} };
        var S = {
            lang: 'tr', root: null, started: false, tab: opts.firstTab || 'create',
            rp: null, eth: null, bp: null, signer: null, account: null, chainId: null, ethBal: null, bound: false,
            block: 0, skew: 0, netOk: true, busy: false, tx: null, refreshing: false, again: false,
            addr: null, chainList: null, scanning: false
        };
        var K = { S: S, CFG: CFG, ART: ART, IFACE: IFACE, ZERO: ZERO };

        // -------------------------------------------------------------- text and numbers
        K.$ = function (id) { return document.getElementById(id); };
        K.t = function (key, vars) {
            var s = (STR[S.lang] || {})[key];
            if (s == null) s = (STR.tr || {})[key];
            if (s == null) s = COMMON[S.lang][key];
            if (s == null) s = COMMON.tr[key];
            if (s == null) return key;
            if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? String(vars[k]) : m; });
            return s;
        };
        K.has = function (key) { return (STR.tr || {})[key] != null || COMMON.tr[key] != null; };
        K.esc = function (s) {
            return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
                return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
            });
        };
        K.unesc = function (s) {
            return String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
        };
        K.sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
        K.same = function (a, b) { return !!a && !!b && String(a).toLowerCase() === String(b).toLowerCase(); };
        K.short = function (a) { return a ? a.slice(0, 6) + '…' + a.slice(-4) : ''; };
        K.toast = function (msg) { if (typeof window.showToast === 'function') window.showToast(K.unesc(msg), 4000); };
        K.locale = function () { return S.lang === 'tr' ? 'tr-TR' : 'en-US'; };
        K.decSep = function () { return S.lang === 'tr' ? ',' : '.'; };
        K.fmtInt = function (n) { try { return BigInt(n).toLocaleString(K.locale()); } catch (e) { return String(n); } };
        K.fmtUnits = function (wei, maxDec, decimals) {
            if (wei == null) return '-';
            var x = BigInt(wei), neg = x < 0n;
            if (neg) x = -x;
            var parts = ethers.formatUnits(x, decimals == null ? 18 : decimals).split('.');
            var fracAll = (parts[1] || '').replace(/0+$/, '');
            var frac = fracAll.slice(0, maxDec == null ? 4 : maxDec).replace(/0+$/, '');
            if (!frac && parts[0] === '0' && fracAll) frac = fracAll.slice(0, 18);
            return (neg ? '-' : '') + K.fmtInt(parts[0]) + (frac ? K.decSep() + frac : '');
        };
        K.fmtNum = function (x, dec) {
            if (!isFinite(x)) return '∞';
            return Number(x).toLocaleString(K.locale(), { maximumFractionDigits: dec == null ? 2 : dec });
        };
        K.pct = function (bps, dec) {
            var v = Number(bps) / 100;
            var s = v.toLocaleString(K.locale(), { maximumFractionDigits: dec == null ? 2 : dec });
            return S.lang === 'tr' ? '%' + s : s + '%';
        };
        K.fmtDur = function (sec) {
            sec = Math.max(0, Math.round(Number(sec)));
            var d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
            var tr = S.lang === 'tr', out = [];
            function u(n, trw, en1, enN) { out.push(n + ' ' + (tr ? trw : (n === 1 ? en1 : enN))); }
            if (d) u(d, 'gün', 'day', 'days');
            if (h) u(h, 'saat', 'hour', 'hours');
            if (m) u(m, 'dakika', 'minute', 'minutes');
            if (s || !out.length) u(s, 'saniye', 'second', 'seconds');
            return out.join(' ');
        };
        // Reads "1.5", "1,5" or ".5". "1.000" is refused: in Turkish it means a thousand.
        K.parseAmt = function (str, allowZero, decimals) {
            var s = String(str == null ? '' : str).trim();
            if (/^[1-9]\d{0,2}([.,]\d{3})+$/.test(s)) return null;
            s = s.replace(',', '.');
            if (s === '') return allowZero ? 0n : null;
            if (/^\.\d+$/.test(s)) s = '0' + s;
            var dec = decimals == null ? 18 : decimals;
            if (!new RegExp('^\\d+(\\.\\d{1,' + dec + '})?$').test(s)) return null;
            var v = ethers.parseUnits(s, dec);
            if (v === 0n && !allowZero) return null;
            return v;
        };
        K.normAddr = function (a) {
            a = String(a || '').trim();
            if (!ethers.isAddress(a)) return null;
            return ethers.getAddress(a.toLowerCase());
        };
        K.setHtml = function (el, html) {
            if (!el) return;
            if (el._dsLast === html) return;
            el._dsLast = html;
            el.innerHTML = html;
        };
        K.val = function (id, v) { var el = K.$(id); if (el) el.value = v == null ? '' : v; };
        K.field = function (id, label, control, cls, help) {
            return '<div class="form-group ' + (cls || '') + '">' +
                (label ? '<label class="form-label" for="' + id + '">' + label + '</label>' : '') +
                control + (help ? '<div class="ds-help">' + help + '</div>' : '') + '</div>';
        };
        K.metric = function (label, value, color) {
            return '<div class="te-metric"><div class="te-metric-label">' + label + '</div><div class="te-metric-value"' +
                (color ? ' style="color:var(--accent-' + color + ')"' : '') + '>' + value + '</div></div>';
        };
        K.faucetUrl = function () {
            if (OVR.faucet) return OVR.faucet;
            var a = document.getElementById('dsFaucetHref');
            return (a && a.getAttribute('href')) || 'https://blockchain.akadal.tr';
        };
        K.shareUrl = function () { return location.origin + location.pathname + '#' + opts.key + '=' + S.addr; };
        K.isVisible = function () { return !!(S.root && S.root.offsetParent !== null); };
        K.addrHtml = function (a, noTags) {
            if (!a || a === ZERO) return '<span class="ds-muted">-</span>';
            a = String(a);
            var tags = '';
            if (!noTags) {
                if (K.same(a, S.account)) tags += '<span class="ds-tag me">' + K.t('you') + '</span>';
                if (opts.addrTags) tags += opts.addrTags(a);
            }
            return '<span class="ds-addr"><a class="ds-mono" href="' + CFG.explorer + '/account/' + K.esc(a) + '" target="_blank" rel="noopener" title="' + K.esc(a) + '">' + K.short(K.esc(a)) + '</a>' +
                '<button type="button" class="ds-icon-btn" data-act="copy" data-val="' + K.esc(a) + '" title="' + K.t('copy') + '">⧉</button>' + tags + '</span>';
        };
        K.txLink = function (h) {
            return '<a class="ds-mono ds-txlink" href="' + CFG.explorer + '/tx/' + K.esc(h) + '" target="_blank" rel="noopener">' + K.short(K.esc(h)) + ' ↗</a>';
        };
        K.copyText = function (s, msg) {
            function done() { K.toast(msg || K.t('copied')); }
            function fallback() {
                var ta = document.createElement('textarea');
                ta.value = s; ta.style.position = 'fixed'; ta.style.opacity = '0';
                document.body.appendChild(ta); ta.select();
                try { document.execCommand('copy'); } catch (e) { /* ignore */ }
                document.body.removeChild(ta);
            }
            if (navigator.clipboard && window.isSecureContext) {
                navigator.clipboard.writeText(s).then(done, function () { fallback(); done(); });
            } else { fallback(); done(); }
        };

        // -------------------------------------------------------------- errors
        function errName(e) {
            var seen = [];
            function scan(x, depth) {
                if (!x || typeof x !== 'object' || depth > 5 || seen.indexOf(x) >= 0) return null;
                seen.push(x);
                if (x.revert && x.revert.name) return x.revert.name;
                var cands = [x.data, x.data && x.data.data, x.data && x.data.originalError && x.data.originalError.data];
                for (var i = 0; i < cands.length; i++) {
                    var d = cands[i];
                    if (typeof d === 'string' && /^0x[0-9a-fA-F]{8}/.test(d)) {
                        try { var p = IFACE.parseError(d); if (p) return p.name; } catch (err) { /* not ours */ }
                    }
                }
                return scan(x.error, depth + 1) || scan(x.info, depth + 1) || scan(x.cause, depth + 1);
            }
            return scan(e, 0);
        }
        function isRejected(e) {
            var seen = [];
            function scan(x, depth) {
                if (!x || typeof x !== 'object' || depth > 5 || seen.indexOf(x) >= 0) return false;
                seen.push(x);
                if (x.code === 'ACTION_REJECTED' || x.code === 4001) return true;
                return scan(x.error, depth + 1) || scan(x.info, depth + 1) || scan(x.cause, depth + 1);
            }
            return scan(e, 0);
        }
        K.friendly = function (e) {
            if (!e) return K.t('generic', { m: '?' });
            if (e.message === 'ds-timeout') return K.t('txTimeout');
            if (e.message === 'ds-reverted') return K.t('txReverted');
            if (isRejected(e)) return K.t('rejected');
            var n = errName(e);
            if (n && K.has('e_' + n)) return K.t('e_' + n);
            var msg = String(e.shortMessage || e.message || e);
            if (e.code === 'INSUFFICIENT_FUNDS' || /insufficient funds/i.test(msg)) return K.t('e_funds');
            return K.t('generic', { m: K.esc(msg.slice(0, 200)) });
        };

        // -------------------------------------------------------------- chain access
        function makeReadProvider() {
            var req = new ethers.FetchRequest(CFG.rpc);
            req.timeout = 20000;
            return new ethers.JsonRpcProvider(req, CFG.chainId, { staticNetwork: true, batchMaxCount: 50 });
        }
        function getEth() {
            var e = window.ethereum;
            if (!e) return null;
            if (e.providers && e.providers.length) {
                for (var i = 0; i < e.providers.length; i++) {
                    var p = e.providers[i];
                    if (p.isMetaMask && !p.isBraveWallet && !p.isCoinbaseWallet) return p;
                }
            }
            return e;
        }
        K.getEth = getEth;
        function bindWalletEvents() {
            var eth = getEth();
            if (!eth || !eth.on || S.bound) return;
            S.bound = true;
            eth.on('accountsChanged', function (accs) {
                S.account = accs && accs.length ? ethers.getAddress(accs[0]) : null;
                S.signer = null; S.ethBal = null;
                if (S.account) { S.eth = eth; S.bp = new ethers.BrowserProvider(eth); }
                if (S.account && S.chainId == null) {
                    eth.request({ method: 'eth_chainId' }).then(function (c) { S.chainId = parseInt(c, 16); K.renderAll(); }).catch(function () { /* ignore */ });
                }
                if (opts.onAccount) opts.onAccount();
                K.renderAll();
                K.refresh(true);
            });
            eth.on('chainChanged', function (cid) {
                S.chainId = parseInt(cid, 16);
                S.bp = new ethers.BrowserProvider(eth);
                S.signer = null;
                K.renderAll();
            });
        }
        K.connect = async function (silent) {
            var eth = getEth();
            if (!eth) { if (!silent) K.toast(K.t('noWallet')); K.renderAll(); return false; }
            try {
                var accs = await eth.request({ method: silent ? 'eth_accounts' : 'eth_requestAccounts' });
                if (!accs || !accs.length) { S.account = null; K.renderAll(); return false; }
                S.eth = eth;
                S.account = ethers.getAddress(accs[0]);
                S.chainId = parseInt(await eth.request({ method: 'eth_chainId' }), 16);
                S.bp = new ethers.BrowserProvider(eth);
                S.signer = null;
                bindWalletEvents();
                if (opts.onAccount) opts.onAccount();
                K.renderAll();
                K.refresh(true);
                return true;
            } catch (e) {
                if (!silent) K.toast(K.friendly(e));
                return false;
            }
        };
        K.switchChain = async function () {
            var eth = getEth();
            if (!eth) { K.toast(K.t('noWallet')); return false; }
            var hex = '0x' + CFG.chainId.toString(16);
            try {
                await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: hex }] });
            } catch (e) {
                var code = e && (e.code || (e.data && e.data.originalError && e.data.originalError.code));
                if (code === 4902 || /Unrecognized chain|not been added/i.test(String(e && e.message))) {
                    try {
                        await eth.request({
                            method: 'wallet_addEthereumChain',
                            params: [{
                                chainId: hex, chainName: CFG.chainName,
                                nativeCurrency: { name: 'Ethereum', symbol: 'ETH', decimals: 18 },
                                rpcUrls: [CFG.rpc], blockExplorerUrls: [CFG.explorer + '/']
                            }]
                        });
                    } catch (e2) { K.toast(K.friendly(e2)); return false; }
                } else { K.toast(K.friendly(e)); return false; }
            }
            S.chainId = parseInt(await eth.request({ method: 'eth_chainId' }), 16);
            S.bp = new ethers.BrowserProvider(eth);
            S.signer = null;
            K.renderAll();
            return S.chainId === CFG.chainId;
        };
        K.ensureReady = async function () {
            if (!S.account) { if (!(await K.connect(false))) return false; }
            if (S.chainId !== CFG.chainId) { if (!(await K.switchChain())) return false; }
            if (!S.bp) S.bp = new ethers.BrowserProvider(S.eth || getEth());
            if (!S.signer) S.signer = await S.bp.getSigner(S.account);
            return true;
        };
        async function waitReceipt(hash) {
            var start = Date.now();
            for (;;) {
                try {
                    var rc = await S.rp.getTransactionReceipt(hash);
                    if (rc && rc.blockNumber != null) return rc;
                } catch (e) { /* keep waiting */ }
                if (Date.now() - start > CFG.txTimeoutMs) throw new Error('ds-timeout');
                await K.sleep(2000);
            }
        }
        // Every write goes through here. Gas is estimated on the read node and padded:
        // Geth estimates against the latest block while the transaction lands in a later one.
        K.sendTx = async function (label, req) {
            if (S.busy) { K.toast(K.t('txBusy')); return null; }
            S.busy = true; renderBusy();
            var hash = null;
            try {
                if (!(await K.ensureReady())) return null;
                K.setTx('sign', label);
                var value = req.value || 0n;
                var call = { from: S.account, data: req.data || '0x', value: value };
                if (req.to) call.to = req.to;
                var est = await S.rp.estimateGas(call);
                var gas = est * 15n / 10n + 50000n;
                if (gas < 300000n) gas = 300000n;
                var tx = { data: req.data || '0x', value: value, gasLimit: gas };
                if (req.to) tx.to = req.to;
                hash = await S.signer.sendUncheckedTransaction(tx);
                K.setTx('pending', label, hash);
                var rc = await waitReceipt(hash);
                if (rc.status !== 1) throw new Error('ds-reverted');
                K.setTx('ok', label, hash);
                K.toast('✓ ' + label);
                await K.refresh(true);
                return rc;
            } catch (e) {
                if (window.console) console.warn('[' + opts.name + ']', label, e);
                K.setTx('err', label, hash, K.friendly(e));
                K.refresh(true);
                return null;
            } finally {
                S.busy = false; renderBusy();
            }
        };
        // A call to the open contract: fn name, arguments, ETH value.
        K.call = function (label, fn, args, value) {
            return K.sendTx(label, { to: S.addr, data: IFACE.encodeFunctionData(fn, args || []), value: value || 0n });
        };
        K.deploy = async function (label, cfgArg, value) {
            var factory = new ethers.ContractFactory(ART.abi, ART.bytecode);
            var dtx = await factory.getDeployTransaction(cfgArg);
            var rc = await K.sendTx(label, { data: dtx.data, value: value || 0n });
            return rc && rc.contractAddress ? ethers.getAddress(rc.contractAddress) : null;
        };
        K.refresh = async function (force) {
            if (!S.rp) return;
            if (S.refreshing) { if (force) S.again = true; return; }
            S.refreshing = true;
            try {
                var bn = await S.rp.getBlockNumber();
                if (!force && bn === S.block && S.netOk) return;
                var blk = await S.rp.getBlock(bn);
                S.block = bn;
                if (blk) {
                    var skew = blk.timestamp - Date.now() / 1000;
                    S.skew = Math.abs(skew) > 45 ? skew : 0;
                }
                var jobs = [];
                if (S.account) jobs.push(S.rp.getBalance(S.account).then(function (b) { S.ethBal = b; }));
                if (S.addr && opts.load) jobs.push(opts.load());
                await Promise.all(jobs);
                S.netOk = true;
            } catch (e) {
                if (window.console) console.warn('[' + opts.name + '] refresh', e);
                S.netOk = false;
            } finally {
                S.refreshing = false;
                K.renderAll();
                if (S.again) { S.again = false; setTimeout(function () { K.refresh(true); }, 50); }
            }
        };
        K.chainNow = function () { return Math.floor(Date.now() / 1000 + S.skew); };

        // -------------------------------------------------------------- remembered contracts, hash links
        var LIST_KEY = opts.key + '-list', LAST_KEY = opts.key + '-last';
        K.loadList = function () {
            try {
                var x = JSON.parse(localStorage.getItem(LIST_KEY) || '[]');
                return Array.isArray(x) ? x.filter(function (d) { return d && typeof d.a === 'string' && ethers.isAddress(d.a); }) : [];
            } catch (e) { return []; }
        };
        K.remember = function (a, n, s, k, mine) {
            var all = K.loadList();
            var old = all.filter(function (d) { return K.same(d.a, a); })[0];
            var list = all.filter(function (d) { return !K.same(d.a, a); });
            list.unshift({ a: a, n: String(n || '').slice(0, 64), s: String(s || '').slice(0, 11), k: String(k || '').slice(0, 32), mine: !!(mine || (old && old.mine)), at: Date.now() });
            try { localStorage.setItem(LIST_KEY, JSON.stringify(list.slice(0, 30))); } catch (e) { /* private mode */ }
        };
        K.forget = function (a) {
            var list = K.loadList().filter(function (d) { return !K.same(d.a, a); });
            try { localStorage.setItem(LIST_KEY, JSON.stringify(list)); } catch (e) { /* ignore */ }
        };
        K.hashAddr = function () {
            var m = new RegExp('(?:^#|[#&])' + opts.key + '=(0x[0-9a-fA-F]{40})').exec(location.hash || '');
            return m ? m[1] : null;
        };
        K.setHash = function (a) {
            try { history.replaceState(null, '', a ? '#' + opts.key + '=' + a : location.pathname + location.search); }
            catch (e) { if (a) location.hash = opts.key + '=' + a; }
        };
        K.setLast = function (a) {
            try { if (a) localStorage.setItem(LAST_KEY, a); else localStorage.removeItem(LAST_KEY); } catch (e) { /* ignore */ }
        };
        K.getLast = function () { try { return localStorage.getItem(LAST_KEY); } catch (e) { return null; } };
        // Checks that `input` is one of our contracts with the current version.
        K.checkContract = async function (input, silent) {
            var a = K.normAddr(input);
            if (!a) {
                var m = /(0x[0-9a-fA-F]{40})/.exec(String(input || ''));
                a = m ? K.normAddr(m[1]) : null;
            }
            if (!a) { if (!silent) K.toast(K.t('badAddr')); return null; }
            var code = await S.rp.getCode(a);
            if (!code || code === '0x') { if (!silent) K.toast(K.t('notContract')); return null; }
            var c = new ethers.Contract(a, ART.abi, S.rp);
            var ver = '';
            try { ver = await c.VERSION(); } catch (e) { ver = ''; }
            if (String(ver).indexOf(opts.versionPrefix) !== 0) { if (!silent) K.toast(K.t('notOurs')); return null; }
            if (ver !== ART.version) { if (!silent) K.toast(K.t('oldVersion')); return null; }
            return { addr: a, contract: c };
        };
        // All creation events of our contract type on the chain, newest first.
        K.scanCreated = async function (eventName) {
            var topic = IFACE.getEvent(eventName).topicHash;
            var logs = await S.rp.getLogs({ topics: [topic], fromBlock: 0, toBlock: 'latest' });
            var out = [];
            logs.forEach(function (lg) {
                try {
                    var ev = IFACE.parseLog(lg);
                    if (ev) out.push({ addr: ethers.getAddress(lg.address), args: ev.args, block: lg.blockNumber });
                } catch (e) { /* another contract's event with the same signature */ }
            });
            return out.reverse();
        };
        K.loadLogs = async function (addr, fromBlock) {
            var logs = await S.rp.getLogs({ address: addr, fromBlock: fromBlock || 0, toBlock: 'latest' });
            var out = [];
            logs.forEach(function (lg) {
                try {
                    var ev = IFACE.parseLog(lg);
                    if (ev) out.push({ name: ev.name, args: ev.args, block: lg.blockNumber, tx: lg.transactionHash, idx: lg.index });
                } catch (e) { /* not ours */ }
            });
            return out;
        };
        K.watchAsset = async function (params) {
            var eth = getEth();
            if (!eth) { K.toast(K.t('noWallet')); return false; }
            try {
                if (!S.account && !(await K.connect(false))) return false;
                if (S.chainId !== CFG.chainId && !(await K.switchChain())) return false;
                return await eth.request({ method: 'wallet_watchAsset', params: params });
            } catch (e) { K.toast(K.friendly(e)); return false; }
        };

        // -------------------------------------------------------------- shell pieces
        function renderBusy() { if (S.root) S.root.classList.toggle('ds-busy', S.busy); }
        K.walletBarHtml = function () {
            var h = '<span class="ds-brand">' + opts.icon + ' ' + K.t('title') + '</span><span class="ds-grow"></span>';
            if (!S.netOk) h += '<span class="ds-pill bad">⚠️ ' + K.t('netDown') + '</span>';
            else if (S.block) h += '<span class="ds-pill" title="' + K.esc(CFG.rpc) + '">' + K.esc(CFG.chainName) + ' · ' + K.t('block') + ' #' + K.fmtInt(S.block) + '</span>';
            var eth = getEth();
            if (!eth) h += '<span class="ds-pill warn" title="' + K.esc(K.t('noWallet')) + '">🦊 ' + K.t('noWalletShort') + '</span>';
            else if (!S.account) h += '<button type="button" class="btn btn-sm btn-orange" data-act="connect">🦊 ' + K.t('connect') + '</button>';
            else {
                if (S.chainId !== CFG.chainId) h += '<button type="button" class="btn btn-sm btn-red" data-act="switch-net">⚠️ ' + K.t('switchNet') + '</button>';
                h += '<span class="ds-pill ok">🦊 ' + K.addrHtml(S.account, true) + '</span>';
                h += '<span class="ds-pill">' + (S.ethBal == null ? '…' : K.fmtUnits(S.ethBal, 4)) + ' ETH</span>';
            }
            h += '<a class="btn btn-sm btn-ghost" href="' + K.esc(K.faucetUrl()) + '" target="_blank" rel="noopener" title="' + K.esc(K.t('faucetHint')) + '">🚰 ' + K.t('faucet') + '</a>';
            h += '<button type="button" class="btn btn-sm btn-ghost ds-lang" data-act="lang">' + (S.lang === 'tr' ? 'EN' : 'TR') + '</button>';
            return h;
        };
        K.setTx = function (kind, label, hash, msg) {
            S.tx = { kind: kind, label: label, hash: hash, msg: msg || '' };
            K.renderTx();
        };
        K.renderTx = function () {
            var el = K.$(opts.prefix + 'Tx');
            if (!el) return;
            var x = S.tx;
            if (!x) { el.hidden = true; return; }
            el.hidden = false;
            el.className = 'ds-tx ' + x.kind;
            var icon = (x.kind === 'sign' || x.kind === 'pending') ? '<span class="ds-spinner"></span>' : (x.kind === 'ok' ? '✅' : '⛔');
            var text = x.kind === 'sign' ? K.t('txSign', { l: K.esc(x.label) }) : x.kind === 'pending' ? K.t('txPending', { l: K.esc(x.label) }) :
                x.kind === 'ok' ? K.t('txOk', { l: K.esc(x.label) }) : K.t('txErr', { l: K.esc(x.label) }) + ' ' + x.msg;
            el.innerHTML = '<span class="ds-tx-icon">' + icon + '</span><span class="ds-tx-text">' + text + '</span>' +
                (x.hash ? K.txLink(x.hash) : '') +
                (x.kind === 'ok' || x.kind === 'err' ? '<button type="button" class="ds-icon-btn" data-act="tx-close" title="' + K.t('remove') + '">✕</button>' : '');
        };
        K.renderAll = function () { if (S.started && opts.renderAll) opts.renderAll(); };
        K.findListHtml = function (iconFor) {
            var mine = K.loadList();
            return mine.length ? '<ul class="ds-dao-list">' + mine.map(function (d) {
                var a = K.esc(d.a);
                return '<li><button type="button" class="ds-link-btn" data-act="open" data-val="' + a + '">' + iconFor(d.k) + ' <strong>' + K.esc(d.n) + '</strong> <span class="ds-muted">(' + K.esc(d.s) + ')</span></button>' +
                    '<span class="ds-mono ds-muted">' + K.short(a) + '</span>' + (d.mine ? '<span class="ds-tag founder">' + K.t('creator') + '</span>' : '') +
                    (K.same(d.a, S.addr) ? '<span class="ds-tag me">●</span>' : '') +
                    '<button type="button" class="ds-icon-btn" data-act="forget" data-val="' + a + '" title="' + K.t('forget') + '">✕</button></li>';
            }).join('') + '</ul>' : '<p class="ds-empty">' + K.t('noMine') + '</p>';
        };

        // -------------------------------------------------------------- events and start
        function onClick(e) {
            var el = e.target.closest('[data-act]');
            if (!el || !S.root.contains(el) || el.disabled) return;
            if (el.tagName === 'A') return;
            e.preventDefault();
            var act = el.getAttribute('data-act');
            var common = {
                'connect': function () { return K.connect(false); },
                'switch-net': function () { return K.switchChain(); },
                'lang': function () { K.setLang(S.lang === 'tr' ? 'en' : 'tr'); },
                'copy': function () { K.copyText(el.getAttribute('data-val')); },
                'share': function () { K.copyText(K.shareUrl(), K.t('shareCopied')); },
                'tx-close': function () { S.tx = null; K.renderTx(); }
            };
            var fn = common[act] || function () { return opts.onAction && opts.onAction(act, el); };
            Promise.resolve().then(fn).catch(function (err) {
                if (window.console) console.warn('[' + opts.name + ']', act, err);
                K.toast(K.friendly(err));
            });
        }
        K.setLang = function (l) {
            S.lang = l === 'en' ? 'en' : 'tr';
            try { localStorage.setItem('ds-lang', S.lang); } catch (e) { /* ignore */ }
            if (opts.rebuild) opts.rebuild();
            K.renderAll();
        };
        K.start = function () {
            if (S.started) return true;
            S.root = document.getElementById(opts.rootId);
            if (!S.root) return false;
            if (!window.ethers || !ART || !IFACE) {
                S.root.innerHTML = '<div class="info-box info-red">' + K.esc(opts.name) + ' could not load: ethers.js or the contract artifact is missing.</div>';
                return false;
            }
            S.started = true;
            try { S.lang = localStorage.getItem('ds-lang') === 'en' ? 'en' : 'tr'; } catch (e) { S.lang = 'tr'; }
            S.rp = makeReadProvider();
            if (opts.rebuild) opts.rebuild();
            S.root.addEventListener('click', onClick);
            if (opts.onInput) {
                S.root.addEventListener('input', opts.onInput);
                S.root.addEventListener('change', opts.onInput);
            }
            if (opts.onKey) S.root.addEventListener('keydown', opts.onKey);
            bindWalletEvents();
            K.connect(true);
            setInterval(function () { if (K.isVisible()) K.refresh(false); }, CFG.pollMs);
            if (opts.tick) setInterval(function () { if (K.isVisible()) opts.tick(); }, 1000);
            window.addEventListener('focus', function () { if (K.isVisible()) K.refresh(true); });
            return true;
        };
        // A share link (#key=0x...) switches the page to this studio's tab and mode.
        K.routeHash = function (tabName, setMode, openFn) {
            document.addEventListener('DOMContentLoaded', function () {
                if (K.hashAddr() && typeof window.switchTab === 'function') window.switchTab(tabName);
            });
            window.addEventListener('hashchange', function () {
                var h = K.hashAddr();
                if (!h || K.same(h, S.addr)) return;
                if (typeof window.switchTab === 'function') window.switchTab(tabName);
                if (typeof setMode === 'function') setMode();
                if (S.started) openFn(h);
            });
        };
        return K;
    }

    window.StudioKit = { make: make, CFG: CFG };
})();
