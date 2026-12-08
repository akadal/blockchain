// NFT Studio and DeFi Studio end-to-end test: drives demo/index.html in a real browser (Playwright).
//
// The wallet is an injected EIP-1193 provider backed by throwaway keys, so no MetaMask
// is needed. Every click goes through the real UI and the real chain.
//
// Local (1 s blocks; the browser reads the node directly, so CORS must be open; a big
// gas limit lets the uploaded-image mint fit in a block):
//   docker run -d --name dao-geth -p 127.0.0.1:18545:8545 ethereum/client-go:v1.13.15 \
//     --dev --dev.period 1 --dev.gaslimit 800000000 --http --http.addr 0.0.0.0 --http.api eth,net,web3 --http.corsdomain '*'
//   node --test tests/studios.e2e.js
// Live Akadal Chain (15 s blocks, ~0.25 ETH from the faucet, leftovers are sent back):
//   RPC_URL=https://rpc.blockchain.akadal.tr FUNDER_KEY=0x... node --test tests/studios.e2e.js
// Options: BROWSER_CHANNEL=msedge|chrome (default msedge), HEADED=1, SHOTS_DIR=<folder>.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { ethers } = require('ethers');
const { chromium } = require('playwright');

const RPC_URL = process.env.RPC_URL || 'http://127.0.0.1:18545';
const LIVE = !/127\.0\.0\.1|localhost/.test(RPC_URL);
const DEMO = path.join(__dirname, '..', 'demo');
const SHOTS = process.env.SHOTS_DIR || '';
const TX_TIMEOUT = LIVE ? 240000 : 60000;
const UI_TIMEOUT = LIVE ? 120000 : 30000;
const T = (n) => ethers.parseUnits(String(n), 18);
const E = (n) => ethers.parseEther(String(n));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadArtifact(file) {
    const src = fs.readFileSync(path.join(DEMO, 'js', file), 'utf8');
    return JSON.parse(src.slice(src.indexOf('=') + 1).trim().replace(/;$/, ''));
}
const NFT = loadArtifact('nft-contract.js');
const DEFI = loadArtifact('defi-contract.js');
const provider = new ethers.JsonRpcProvider(RPC_URL, undefined, { pollingInterval: LIVE ? 3000 : 500 });
const W = {};
const ctx = { errors: [], warnings: [], txs: 0 };
const nftAt = (a) => new ethers.Contract(a, NFT.abi, provider);
const defiAt = (a) => new ethers.Contract(a, DEFI.abi, provider);

// ---------------------------------------------------------------- static server
function serveDemo() {
    const types = {
        '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml',
        '.json': 'application/json', '.ico': 'image/x-icon', '.jpg': 'image/jpeg', '.webp': 'image/webp'
    };
    const srv = http.createServer((req, res) => {
        const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        if (p === '/favicon.ico') { res.writeHead(204); res.end(); return; }
        const f = path.normalize(path.join(DEMO, p === '/' ? 'index.html' : p));
        if (!f.startsWith(DEMO)) { res.writeHead(403); res.end(); return; }
        fs.readFile(f, (err, buf) => {
            if (err) { res.writeHead(404); res.end('not found'); return; }
            res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
            res.end(buf);
        });
    });
    return new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv)));
}

// ---------------------------------------------------------------- injected wallet
async function walletRpc(json) {
    const { method, params } = JSON.parse(json);
    const w = W.current;
    try {
        switch (method) {
            case 'eth_requestAccounts':
            case 'eth_accounts': return JSON.stringify({ result: w ? [w.address] : [] });
            case 'eth_chainId': return JSON.stringify({ result: '0x539' });
            case 'net_version': return JSON.stringify({ result: '1337' });
            case 'wallet_switchEthereumChain':
            case 'wallet_addEthereumChain': return JSON.stringify({ result: null });
            case 'wallet_watchAsset': return JSON.stringify({ result: true });
            case 'eth_sendTransaction': {
                const t = params[0];
                if (!w || String(t.from).toLowerCase() !== w.address.toLowerCase()) throw Object.assign(new Error('unknown sender'), { code: 4100 });
                const sent = await w.sendTransaction({
                    to: t.to || null, data: t.data || '0x', value: t.value ? BigInt(t.value) : 0n,
                    gasLimit: t.gas ? BigInt(t.gas) : undefined
                });
                ctx.txs++;
                return JSON.stringify({ result: sent.hash });
            }
            default: return JSON.stringify({ result: await provider.send(method, params || []) });
        }
    } catch (e) {
        return JSON.stringify({ error: { code: typeof e.code === 'number' ? e.code : -32603, message: e.shortMessage || e.message } });
    }
}
function injected(opts) {
    if (opts.rpc) window.DS_CONFIG = { rpc: opts.rpc };
    const L = {};
    window.ethereum = {
        isMetaMask: true,
        request: async (a) => {
            const r = JSON.parse(await window.__e2eWallet(JSON.stringify({ method: a.method, params: a.params || [] })));
            if (r.error) { const e = new Error(r.error.message); e.code = r.error.code; throw e; }
            return r.result;
        },
        on: (n, f) => { (L[n] = L[n] || []).push(f); },
        removeListener: (n, f) => { L[n] = (L[n] || []).filter((x) => x !== f); },
        __emit: (n, v) => { (L[n] || []).forEach((f) => f(v)); }
    };
    window.confirm = () => true;
}

// ---------------------------------------------------------------- UI helpers
// st = { name: 'NftStudio' | 'DefiStudio', p: 'ns' | 'fs', root: '#nftStudio' | '#defiStudio' }
const NS = { name: 'NftStudio', p: 'ns', root: '#nftStudio' };
const FS = { name: 'DefiStudio', p: 'fs', root: '#defiStudio' };
async function shot(page, st, name) {
    if (!SHOTS) return;
    fs.mkdirSync(SHOTS, { recursive: true });
    await page.locator(st.root).screenshot({ path: path.join(SHOTS, name + '.png') });
}
async function settle(page, st) {
    await page.waitForFunction((n) => {
        const s = window[n].state;
        return !s.refreshing && !s.again && !s.busy;
    }, st.name, { timeout: UI_TIMEOUT });
}
async function useAccount(page, st, w) {
    W.current = w;
    await page.evaluate((a) => window.ethereum.__emit('accountsChanged', [a]), w.address);
    await page.waitForFunction(([n, a]) => {
        const s = window[n].state;
        return s.account && s.account.toLowerCase() === a.toLowerCase();
    }, [st.name, w.address], { timeout: UI_TIMEOUT });
    await settle(page, st);
    // one more full read so that account-bound data (mint count, vault) is loaded
    await page.evaluate((n) => window[n].show(), st.name);
    await settle(page, st);
}
async function tab(page, st, k) {
    await page.click(`#${st.p}Tabs [data-act="tab"][data-tab="${k}"]`);
    await page.locator(`#${st.p}P-${k}`).waitFor({ state: 'visible', timeout: UI_TIMEOUT });
}
// Click a button that sends a transaction and wait until the studio reports the result.
async function txClick(page, st, sel, label) {
    await page.evaluate((n) => { window[n].state.tx = null; }, st.name);
    const btn = page.locator(sel).first();
    await btn.waitFor({ state: 'visible', timeout: UI_TIMEOUT });
    await page.waitForFunction((s) => { const b = document.querySelector(s); return b && !b.disabled; }, sel, { timeout: UI_TIMEOUT });
    await btn.click();
    const t0 = Date.now();
    for (;;) {
        const s = await page.evaluate((n) => {
            const x = window[n].state;
            return {
                busy: !!x.busy, tx: x.tx ? { kind: x.tx.kind, hash: x.tx.hash, msg: x.tx.msg } : null,
                toast: (document.getElementById('toast') || {}).textContent || ''
            };
        }, st.name);
        if (s.tx && !s.busy && (s.tx.kind === 'ok' || s.tx.kind === 'err')) {
            assert.equal(s.tx.kind, 'ok', `${label}: ${s.tx.msg}`);
            console.log(`    ✓ ${label} ${s.tx.hash || ''} (${Math.round((Date.now() - t0) / 1000)} s)`);
            await settle(page, st);
            return s.tx;
        }
        if (!s.tx && !s.busy && Date.now() - t0 > 8000) throw new Error(`${label}: no transaction started. toast="${s.toast}"`);
        if (Date.now() - t0 > TX_TIMEOUT) throw new Error(`${label}: timed out`);
        await sleep(300);
    }
}
async function deployed(page, st, tx) {
    const rc = await provider.getTransactionReceipt(tx.hash);
    const addr = ethers.getAddress(rc.contractAddress);
    await page.waitForFunction(([n, a]) => {
        const s = window[n].state;
        return s.addr && s.addr.toLowerCase() === a.toLowerCase() && s.info && !s.refreshing;
    }, [st.name, addr], { timeout: UI_TIMEOUT });
    return addr;
}
async function gasCost(hash) {
    const rc = await provider.getTransactionReceipt(hash);
    return rc.gasUsed * (rc.gasPrice || rc.effectiveGasPrice);
}
// A 24-bit BMP with a gradient and noise: big enough that the studio must shrink it.
function makeBmp(w, h) {
    const row = Math.ceil(w * 3 / 4) * 4, size = 54 + row * h, b = Buffer.alloc(size);
    b.write('BM', 0); b.writeUInt32LE(size, 2); b.writeUInt32LE(54, 10); b.writeUInt32LE(40, 14);
    b.writeInt32LE(w, 18); b.writeInt32LE(h, 22); b.writeUInt16LE(1, 26); b.writeUInt16LE(24, 28); b.writeUInt32LE(row * h, 34);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const o = 54 + y * row + x * 3;
        b[o] = Math.floor(x * 255 / w); b[o + 1] = Math.floor(y * 255 / h); b[o + 2] = Math.floor(Math.random() * 255);
    }
    return b;
}
function decodeUri(uri) {
    const m = /^data:application\/json;base64,(.*)$/s.exec(uri);
    assert.ok(m, 'tokenURI is a base64 JSON data URI');
    return JSON.parse(Buffer.from(m[1], 'base64').toString('utf8'));
}

// ---------------------------------------------------------------- setup
test.before(async () => {
    let funder;
    if (process.env.FUNDER_KEY) funder = new ethers.Wallet(process.env.FUNDER_KEY, provider);
    else {
        const accounts = await provider.send('eth_accounts', []);
        assert.ok(accounts.length > 0, 'local dev node needs an unlocked account, or set FUNDER_KEY');
        funder = await provider.getSigner(accounts[0]);
    }
    W.funderAddress = await funder.getAddress();
    const fund = LIVE ? { A: '0.17', B: '0.04', C: '0.04' } : { A: '10', B: '5', C: '5' };
    let nonce = await provider.getTransactionCount(W.funderAddress, 'pending');
    const txs = [];
    for (const n of Object.keys(fund)) {
        W[n] = new ethers.Wallet(ethers.Wallet.createRandom().privateKey, provider);
        txs.push(await funder.sendTransaction({ to: W[n].address, value: E(fund[n]), nonce: nonce++ }));
    }
    await Promise.all(txs.map((t) => t.wait()));
    W.current = W.A;

    ctx.server = await serveDemo();
    ctx.base = `http://127.0.0.1:${ctx.server.address().port}/index.html`;
    ctx.browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', headless: !process.env.HEADED });
    ctx.context = await ctx.browser.newContext({ viewport: { width: 1400, height: 1000 }, locale: 'tr-TR' });
    await ctx.context.exposeFunction('__e2eWallet', walletRpc);
    await ctx.context.addInitScript(injected, { rpc: LIVE ? null : RPC_URL });
    ctx.page = await ctx.context.newPage();
    ctx.page.on('pageerror', (e) => ctx.errors.push('pageerror: ' + e.message));
    ctx.page.on('response', (r) => { if (r.status() >= 400) ctx.errors.push(`http ${r.status()}: ${r.url()}`); });
    ctx.page.on('console', (m) => {
        if (m.type() === 'error') ctx.errors.push('console: ' + m.text() + ' @ ' + ((m.location() && m.location().url) || '?'));
        if (m.type() === 'warning' && /Studio/.test(m.text())) ctx.warnings.push(m.text());
    });
    console.log(`  chain ${RPC_URL} · A ${W.A.address} · B ${W.B.address} · C ${W.C.address}`);
});

test.after(async () => {
    try { if (ctx.browser) await ctx.browser.close(); } catch (_) { /* ignore */ }
    try { if (ctx.server) ctx.server.close(); } catch (_) { /* ignore */ }
    if (!LIVE || !W.funderAddress) return;
    const fee = await provider.getFeeData();
    const maxFee = fee.maxFeePerGas || fee.gasPrice;
    for (const n of ['A', 'B', 'C']) {
        try {
            const bal = await provider.getBalance(W[n].address);
            const cost = 21000n * maxFee;
            if (bal > cost) {
                const tx = await W[n].sendTransaction({ to: W.funderAddress, value: bal - cost, gasLimit: 21000n, maxFeePerGas: maxFee, maxPriorityFeePerGas: fee.maxPriorityFeePerGas || 0n });
                await tx.wait();
            }
        } catch (_) { /* best effort */ }
    }
});

// ---------------------------------------------------------------- NFT
test('NFT tab opens the studio by default; a ticket collection is created', async () => {
    const page = ctx.page;
    await page.goto(ctx.base);
    await page.click('.nav-item[data-tab="nft"]');
    await page.locator('#nftStudio').waitFor({ state: 'visible', timeout: UI_TIMEOUT });
    assert.equal(await page.locator('#nftSimulatedContainer').isVisible(), false, 'simulator is hidden in studio mode');
    assert.ok(await page.locator('#nftModeStudio').evaluate((b) => b.classList.contains('active')));
    await page.waitForFunction((a) => {
        const s = window.NftStudio && window.NftStudio.state;
        return s && s.account && s.account.toLowerCase() === a.toLowerCase();
    }, W.A.address, { timeout: UI_TIMEOUT });
    await settle(page, NS);

    await page.click('#nsP-create [data-act="tpl"][data-key="bilet"]');
    assert.ok((await page.inputValue('#nsCName')).length > 0, 'template fills the name');
    await page.fill('#nsCName', 'E2E Bilet');
    await page.fill('#nsCPrice', '0,001');
    assert.equal((await page.locator('#nsCErrors').innerText()).trim(), '', 'create form has no errors');
    assert.ok((await page.locator('#nsCSummary').innerText()).includes('2'), 'summary shows the wallet limit');
    await shot(page, NS, 'nft-create');
    const tx = await txClick(page, NS, '#nsP-create [data-act="deploy"]', 'deploy ticket collection');
    const addr = await deployed(page, NS, tx);
    ctx.nft = addr;
    const c = nftAt(addr);
    const i = await c.info();
    assert.equal(i.name, 'E2E Bilet');
    assert.equal(i.publicMint, true);
    assert.equal(i.mintPrice, E('0.001'));
    assert.equal(i.walletLimit, 2n);
    assert.equal(i.maxSupply, 50n);
    assert.equal(i.royaltyBps, 1000n);
    assert.equal(i.transferable, true);
    await page.locator('#nsP-mint').waitFor({ state: 'visible', timeout: UI_TIMEOUT });
});

test('NFT: mint, wallet limit, market sale with royalty, transfer and redeem', async () => {
    const page = ctx.page;
    const { A, B, C } = W;
    const c = nftAt(ctx.nft);

    // the creator mints a card-image ticket for free
    await page.fill('#nsMName', 'E2E Bilet 1');
    assert.equal(await page.inputValue('#nsMTo'), A.address, 'recipient defaults to the wallet');
    await txClick(page, NS, '#nsMBtn', 'creator mint');
    assert.equal(await c.ownerOf(1n), A.address);
    const meta = decodeUri(await c.tokenURI(1n));
    assert.equal(meta.name, 'E2E Bilet 1');
    assert.ok(meta.image.startsWith('data:image/svg+xml;base64,'), 'card image is stored on chain');
    assert.ok(meta.attributes.some((x) => x.trait_type === 'Etkinlik'), 'template attributes are kept');
    await page.locator('#nsP-gallery .ns-card[data-id="1"] img').waitFor({ state: 'visible', timeout: UI_TIMEOUT });
    await shot(page, NS, 'nft-gallery');

    // a student mints twice, pays the price, then hits the wallet limit
    await useAccount(page, NS, B);
    await tab(page, NS, 'mint');
    assert.equal(await page.inputValue('#nsMTo'), B.address, 'recipient follows the account switch');
    const a0 = await provider.getBalance(A.address);
    await page.fill('#nsMName', 'E2E Bilet B');
    await txClick(page, NS, '#nsMBtn', 'public mint 1');
    await tab(page, NS, 'mint');
    await txClick(page, NS, '#nsMBtn', 'public mint 2');
    assert.equal(await provider.getBalance(A.address) - a0, E('0.002'), 'mint fees go to the creator');
    await tab(page, NS, 'mint');
    await page.waitForFunction(() => document.getElementById('nsMBtn').disabled, null, { timeout: UI_TIMEOUT });
    assert.ok((await page.locator('#nsMState').innerText()).length > 0, 'the limit is explained');

    // the creator lists #1; B buys it (no royalty when the creator sells)
    await useAccount(page, NS, A);
    await tab(page, NS, 'gallery');
    await page.click('#nsP-gallery .ns-card[data-id="1"]');
    await page.locator('#nsListPrice').waitFor({ state: 'visible', timeout: UI_TIMEOUT });
    await page.fill('#nsListPrice', '0,005');
    await txClick(page, NS, '#nsP-gallery [data-act="list"][data-id="1"]', 'list #1');
    assert.equal(await c.priceOf(1n), E('0.005'));
    await useAccount(page, NS, B);
    await page.locator('#nsP-gallery [data-act="buy"][data-id="1"]').waitFor({ state: 'visible', timeout: UI_TIMEOUT });
    const a1 = await provider.getBalance(A.address);
    await txClick(page, NS, '#nsP-gallery [data-act="buy"][data-id="1"]', 'buy #1');
    assert.equal(await c.ownerOf(1n), B.address);
    assert.equal(await provider.getBalance(A.address) - a1, E('0.005'), 'the creator selling gets the whole price');

    // B resells to C: 10 % royalty goes to the creator
    await page.locator('#nsListPrice').waitFor({ state: 'visible', timeout: UI_TIMEOUT });
    await page.fill('#nsListPrice', '0,01');
    await txClick(page, NS, '#nsP-gallery [data-act="list"][data-id="1"]', 'relist #1');
    await useAccount(page, NS, C);
    await page.locator('#nsP-gallery [data-act="buy"][data-id="1"]').waitFor({ state: 'visible', timeout: UI_TIMEOUT });
    const a2 = await provider.getBalance(A.address), b2 = await provider.getBalance(B.address);
    await txClick(page, NS, '#nsP-gallery [data-act="buy"][data-id="1"]', 'buy #1 again');
    assert.equal(await provider.getBalance(A.address) - a2, E('0.001'), 'royalty to the creator');
    assert.equal(await provider.getBalance(B.address) - b2, E('0.009'), 'the rest to the seller');

    // C sends it to B
    await page.locator('#nsSendTo').waitFor({ state: 'visible', timeout: UI_TIMEOUT });
    await page.fill('#nsSendTo', B.address);
    await txClick(page, NS, '#nsP-gallery [data-act="send"][data-id="1"]', 'send #1');
    assert.equal(await c.ownerOf(1n), B.address);

    // the creator marks #2 as used at the door
    await useAccount(page, NS, A);
    await page.click('#nsP-gallery .ns-card[data-id="2"]');
    await txClick(page, NS, '#nsP-gallery [data-act="redeem"][data-id="2"]', 'redeem #2');
    assert.equal(await c.usedOf(2n), true);
    await page.locator('#nsP-gallery .ns-card[data-id="2"] .ns-badge.used').waitFor({ state: 'visible', timeout: UI_TIMEOUT });

    await tab(page, NS, 'events');
    const ev = await page.locator('#nsP-events').innerText();
    assert.ok(ev.includes('satıldı') && ev.includes('kullanıldı'), 'events tell the sales and the redemption');
    await shot(page, NS, 'nft-events');
});

test('NFT: uploaded image and batch mint', async () => {
    const page = ctx.page;
    const { B, C } = W;
    const c = nftAt(ctx.nft);
    await tab(page, NS, 'mint');
    await page.fill('#nsMName', 'E2E Foto');
    await page.click('#nsP-mint [data-act="img-mode"][data-m="upload"]');
    await page.setInputFiles('#nsMFile', { name: 'foto.bmp', mimeType: 'image/bmp', buffer: makeBmp(900, 600) });
    await page.waitForFunction(() => {
        const img = document.querySelector('#nsMPrev img');
        return img && img.src.startsWith('data:image/jpeg');
    }, null, { timeout: UI_TIMEOUT });
    const size = await page.evaluate(() => window.NftStudio.state.uploadUrl.length);
    assert.ok(size <= 28000, 'the upload is shrunk to fit one transaction: ' + size);
    const before = await c.totalSupply();
    await txClick(page, NS, '#nsMBtn', 'mint uploaded image');
    const meta = decodeUri(await c.tokenURI(before + 1n));
    assert.ok(meta.image.startsWith('data:image/jpeg;base64,'), 'uploaded image is stored on chain');

    await tab(page, NS, 'mint');
    await page.click('#nsP-mint [data-act="img-mode"][data-m="card"]');
    await page.fill('#nsMName', 'E2E Toplu');
    await page.locator('#nsBatchCard').waitFor({ state: 'visible', timeout: UI_TIMEOUT });
    await page.fill('#nsBList', `${B.address}\n${C.address}`);
    await txClick(page, NS, '#nsP-mint [data-act="batch"]', 'batch mint');
    const n = await c.totalSupply();
    assert.equal(await c.ownerOf(n - 1n), B.address);
    assert.equal(await c.ownerOf(n), C.address);
    assert.equal(await c.tokenURI(n - 1n), await c.tokenURI(n), 'batch shares one design');
});

test('NFT: a soulbound certificate cannot be sent or sold', async () => {
    const page = ctx.page;
    const { A, B } = W;
    await tab(page, NS, 'create');
    await page.click('#nsP-create [data-act="tpl"][data-key="sertifika"]');
    await page.fill('#nsCName', 'E2E Sertifika');
    const tx = await txClick(page, NS, '#nsP-create [data-act="deploy"]', 'deploy certificate collection');
    const addr = await deployed(page, NS, tx);
    const c = nftAt(addr);
    assert.equal(await c.transferable(), false);
    await tab(page, NS, 'mint');
    await page.fill('#nsMName', 'E2E Sertifika B');
    await page.fill('#nsBList', B.address);
    await txClick(page, NS, '#nsP-mint [data-act="batch"]', 'certificate batch');
    assert.equal(await c.ownerOf(1n), B.address);
    await useAccount(page, NS, B);
    await tab(page, NS, 'mint');
    await page.waitForFunction(() => document.getElementById('nsMBtn').disabled, null, { timeout: UI_TIMEOUT });
    await tab(page, NS, 'gallery');
    await page.click('#nsP-gallery .ns-card[data-id="1"]');
    await page.locator('#nsP-gallery .ns-detail').waitFor({ state: 'visible', timeout: UI_TIMEOUT });
    assert.equal(await page.locator('#nsP-gallery [data-act="send"]').count(), 0, 'no send button on a soulbound token');
    assert.equal(await page.locator('#nsP-gallery [data-act="list"]').count(), 0, 'no sale button on a soulbound token');
    await shot(page, NS, 'nft-soulbound');
    await useAccount(page, NS, A);
});

// ---------------------------------------------------------------- DeFi
test('DeFi tab opens the studio; a campus market is created', async () => {
    const page = ctx.page;
    W.current = W.A;
    await page.click('.nav-item[data-tab="defi"]');
    await page.locator('#defiStudio').waitFor({ state: 'visible', timeout: UI_TIMEOUT });
    assert.equal(await page.locator('#defiSimulatedContainer').isVisible(), false);
    await page.waitForFunction((a) => {
        const s = window.DefiStudio && window.DefiStudio.state;
        return s && s.account && s.account.toLowerCase() === a.toLowerCase();
    }, W.A.address, { timeout: UI_TIMEOUT });
    await settle(page, FS);
    await page.click('#fsP-create [data-act="tpl"][data-key="kampus"]');
    await page.fill('#fsCName', 'E2E Kampus');
    await page.fill('#fsCEth', LIVE ? '0,05' : '1');
    assert.equal((await page.locator('#fsCErrors').innerText()).trim(), '', 'create form has no errors');
    await shot(page, FS, 'defi-create');
    const tx = await txClick(page, FS, '#fsP-create [data-act="deploy"]', 'deploy market');
    const addr = await deployed(page, FS, tx);
    ctx.defi = addr;
    const m = defiAt(addr);
    const i = await m.info();
    const launch = LIVE ? E('0.05') : E('1');
    assert.equal(i.reserveEth, launch);
    assert.equal(i.reserveToken, launch * 1000n);
    assert.equal(i.claimAmount, T(100));
    assert.equal(i.maxLtvBps, 6667n);
    assert.ok(i.borrowRatePerSec > 0n && i.rewardPerSec === T('0.1'));
    await page.locator('#fsP-market').waitFor({ state: 'visible', timeout: UI_TIMEOUT });
});

test('DeFi: claim, buy and sell through the pool', async () => {
    const page = ctx.page;
    const { B } = W;
    const m = defiAt(ctx.defi);
    await useAccount(page, FS, B);
    await txClick(page, FS, '#fsP-market [data-act="claim"]', 'claim');
    assert.equal(await m.balanceOf(B.address), T(100));
    assert.ok((await page.locator('#fsMWallet').innerText()).length > 0);

    let i = await m.info();
    const buyIn = LIVE ? E('0.005') : E('0.1');
    const expOut = (() => { const w = buyIn * 9970n; return w * i.reserveToken / (i.reserveEth * 10000n + w); })();
    await page.fill('#fsSwapIn', ethers.formatEther(buyIn).replace('.', ','));
    await page.waitForFunction(() => document.getElementById('fsSwapPrev').innerText.length > 0, null, { timeout: UI_TIMEOUT });
    await txClick(page, FS, '#fsSwapBtn', 'buy');
    assert.equal(await m.balanceOf(B.address), T(100) + expOut, 'tokens received match x * y = k with the 0.3 % fee');

    await page.click('#fsP-market [data-act="dir"][data-d="sell"]');
    await page.fill('#fsSwapIn', '50');
    const e0 = await provider.getBalance(B.address);
    const tx = await txClick(page, FS, '#fsSwapBtn', 'sell');
    assert.ok(await provider.getBalance(B.address) + await gasCost(tx.hash) > e0, 'selling returns ETH');
    i = await m.info();
    assert.equal(i.swapCount, 2n);
    await page.locator('#fsChart polyline').waitFor({ state: 'attached', timeout: UI_TIMEOUT });
    await shot(page, FS, 'defi-market');
});

test('DeFi: liquidity, farm rewards and withdrawal', async () => {
    const page = ctx.page;
    const { B } = W;
    const m = defiAt(ctx.defi);
    await tab(page, FS, 'pool');
    await page.fill('#fsAddEth', LIVE ? '0,005' : '0,05');
    await page.waitForFunction(() => document.getElementById('fsAddNeed').innerText.length > 0, null, { timeout: UI_TIMEOUT });
    await txClick(page, FS, '#fsP-pool [data-act="add-liq"]', 'add liquidity');
    const shares = await m.sharesOf(B.address);
    assert.ok(shares > 0n, 'B owns pool shares');

    await txClick(page, FS, '#fsP-pool [data-act="stake"]', 'stake');
    assert.equal(await m.stakedOf(B.address), shares);
    await sleep(LIVE ? 20000 : 4000);
    const t0 = await m.balanceOf(B.address);
    await txClick(page, FS, '#fsP-pool [data-act="harvest"]', 'harvest');
    assert.ok(await m.balanceOf(B.address) > t0, 'farm rewards are minted');
    await txClick(page, FS, '#fsP-pool [data-act="unstake"]', 'unstake');
    assert.equal(await m.stakedOf(B.address), 0n);
    await txClick(page, FS, '#fsP-pool [data-act="rm-liq"][data-p="50"]', 'remove 50 %');
    assert.equal(await m.sharesOf(B.address), shares - shares * 50n / 100n);
    await shot(page, FS, 'defi-pool');
});

test('DeFi: borrow against ETH, a price move, liquidation and repayment', async () => {
    const page = ctx.page;
    const { A, C } = W;
    const m = defiAt(ctx.defi);
    await useAccount(page, FS, C);
    await tab(page, FS, 'lend');
    await page.fill('#fsDep', LIVE ? '0,02' : '0,4');
    await txClick(page, FS, '#fsP-lend [data-act="deposit"]', 'deposit collateral');
    await page.click('#fsP-lend [data-act="bor-max"]');
    assert.ok(Number((await page.inputValue('#fsBor')).replace(',', '.')) > 0, 'safe max is filled');
    await txClick(page, FS, '#fsP-lend [data-act="borrow"]', 'borrow');
    let a = await m.account(C.address);
    assert.ok(a.debt > 0n && a.healthBps > 10000n, 'healthy loan');
    assert.ok((await page.locator('#fsVault').innerText()).length > 0);

    // A buys a lot of tokens with ETH: the token price rises, C's ETH is worth fewer tokens
    await useAccount(page, FS, A);
    await tab(page, FS, 'market');
    await page.click('#fsP-market [data-act="dir"][data-d="buy"]');
    await page.fill('#fsSwapIn', LIVE ? '0,04' : '0,8');
    await txClick(page, FS, '#fsSwapBtn', 'big buy');
    a = await m.account(C.address);
    assert.ok(a.healthBps < 10000n, 'C can now be liquidated, health ' + a.healthBps);

    await tab(page, FS, 'lend');
    const sel = `#fsP-lend [data-act="liquidate"][data-val="${C.address}"]`;
    await page.locator(sel).waitFor({ state: 'visible', timeout: UI_TIMEOUT });
    await shot(page, FS, 'defi-liquidation');
    const e0 = await provider.getBalance(A.address);
    const tx = await txClick(page, FS, sel, 'liquidate');
    assert.ok(await provider.getBalance(A.address) + await gasCost(tx.hash) > e0, 'the liquidator receives ETH');
    a = await m.account(C.address);
    assert.ok(a.collateral < (LIVE ? E('0.02') : E('0.4')), 'collateral was seized');

    // C still holds the borrowed tokens and repays what is left
    await useAccount(page, FS, C);
    await tab(page, FS, 'lend');
    await txClick(page, FS, '#fsP-lend [data-act="repay-all"]', 'repay all');
    a = await m.account(C.address);
    assert.equal(a.debt, 0n, 'debt fully repaid');
    await tab(page, FS, 'events');
    const ev = await page.locator('#fsP-events').innerText();
    assert.ok(ev.includes('tasfiye') && ev.includes('borç'), 'events tell the liquidation and the loan');
    await shot(page, FS, 'defi-events');
});

test('share links, simulator modes, chain scan and language', async () => {
    const page = ctx.page;
    W.current = W.B;
    // a student who last used the simulators still lands in the studios from share links
    await page.evaluate(() => { localStorage.setItem('nft-mode', 'simulated'); localStorage.setItem('defi-mode', 'simulated'); });
    await page.goto(ctx.base + '#defi=' + ctx.defi);
    await page.reload();
    await page.waitForFunction((a) => {
        const s = window.DefiStudio && window.DefiStudio.state;
        return s && s.addr && s.addr.toLowerCase() === a.toLowerCase() && s.info;
    }, ctx.defi, { timeout: UI_TIMEOUT });
    assert.ok(await page.locator('#defiStudio').isVisible());
    assert.ok(await page.locator('#section-defi').evaluate((s) => s.classList.contains('active')));

    await page.goto(ctx.base + '#nft=' + ctx.nft);
    await page.reload();
    await page.waitForFunction((a) => {
        const s = window.NftStudio && window.NftStudio.state;
        return s && s.addr && s.addr.toLowerCase() === a.toLowerCase() && s.info;
    }, ctx.nft, { timeout: UI_TIMEOUT });
    assert.ok(await page.locator('#nftStudio').isVisible());

    await tab(page, NS, 'find');
    await page.click('#nsP-find [data-act="scan"]');
    await page.waitForFunction((a) => {
        const t = document.querySelector('#nsFindChain');
        return t && t.innerHTML.toLowerCase().includes(a.toLowerCase());
    }, ctx.nft, { timeout: UI_TIMEOUT });

    const trTabs = await page.locator('#nsTabs').innerText();
    await page.click('#nftStudio [data-act="lang"]');
    await page.waitForFunction(() => window.NftStudio.state.lang === 'en');
    assert.notEqual(await page.locator('#nsTabs').innerText(), trTabs, 'tab labels change language');
    await page.click('#nftStudio [data-act="lang"]');
    await page.waitForFunction(() => window.NftStudio.state.lang === 'tr');

    // the simulators still work
    await page.click('#nftModeSimulated');
    assert.ok(await page.locator('#nftSimulatedContainer').isVisible());
    assert.equal(await page.locator('#nftStudioContainer').isVisible(), false);
    await page.fill('#nftName', 'Sim NFT');
    await page.click('button[onclick="nftMint()"]');
    await page.waitForFunction(() => document.getElementById('nftGalleryGrid').innerText.includes('Sim NFT'), null, { timeout: 5000 });
    await page.click('#nftModeStudio');
    assert.ok(await page.locator('#nftStudio').isVisible());

    await page.click('.nav-item[data-tab="defi"]');
    await page.click('#defiModeSimulated');
    assert.ok(await page.locator('#defiSimulatedContainer').isVisible());
    await page.click('button[onclick="defiSwap()"]');
    await page.click('#defiModeStudio');
    assert.ok(await page.locator('#defiStudio').isVisible());
});

test('no page errors', () => {
    if (ctx.warnings.length) console.log('  studio warnings:\n    ' + ctx.warnings.join('\n    '));
    console.log(`  wallet transactions sent through the UI: ${ctx.txs}`);
    assert.deepEqual(ctx.errors, []);
});
