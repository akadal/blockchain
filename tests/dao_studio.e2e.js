// DAO Studio end-to-end test: drives demo/index.html in a real browser (Playwright).
//
// The wallet is an injected EIP-1193 provider backed by throwaway keys, so no MetaMask
// is needed. Every click goes through the real UI and the real chain.
//
// Local (1 s blocks; the browser reads the node directly, so CORS must be open):
//   docker run -d --name dao-geth -p 127.0.0.1:18545:8545 ethereum/client-go:v1.13.15 //     --dev --dev.period 1 --http --http.addr 0.0.0.0 --http.api eth,net,web3 --http.corsdomain '*'
//   node --test tests/dao_studio.e2e.js
// Live Akadal Chain (15 s blocks, ~0.12 ETH from the faucet, leftovers are sent back):
//   RPC_URL=https://rpc.blockchain.akadal.tr FUNDER_KEY=0x... node --test tests/dao_studio.e2e.js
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

function loadArtifact() {
    const src = fs.readFileSync(path.join(DEMO, 'js', 'dao-contract.js'), 'utf8');
    return JSON.parse(src.slice(src.indexOf('=') + 1).trim().replace(/;$/, ''));
}
const ART = loadArtifact();
const provider = new ethers.JsonRpcProvider(RPC_URL, undefined, { pollingInterval: LIVE ? 3000 : 500 });
const W = {};
const ctx = { errors: [], warnings: [], txs: 0 };
const daoAt = (a) => new ethers.Contract(a, ART.abi, provider);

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
const S = (page, fn) => page.evaluate(fn);
async function shot(page, name) {
    if (!SHOTS) return;
    fs.mkdirSync(SHOTS, { recursive: true });
    await page.locator('#daoStudio').screenshot({ path: path.join(SHOTS, name + '.png') });
}
async function settle(page) {
    await page.waitForFunction(() => {
        const s = window.DaoStudio.state;
        return !s.refreshing && !s.again && !s.busy;
    }, null, { timeout: UI_TIMEOUT });
}
async function useAccount(page, w) {
    W.current = w;
    await page.evaluate((a) => window.ethereum.__emit('accountsChanged', [a]), w.address);
    await page.waitForFunction((a) => {
        const s = window.DaoStudio.state;
        return s.account && s.account.toLowerCase() === a.toLowerCase();
    }, w.address, { timeout: UI_TIMEOUT });
    await settle(page);
}
async function tab(page, k) {
    await page.click(`#dsTabs [data-act="tab"][data-tab="${k}"]`);
    await page.locator(`#dsP-${k}`).waitFor({ state: 'visible', timeout: UI_TIMEOUT });
}
// Click a button that sends a transaction and wait until the studio reports the result.
async function txClick(page, sel, label) {
    await page.evaluate(() => { window.DaoStudio.state.tx = null; });
    const btn = page.locator(sel).first();
    await btn.waitFor({ state: 'visible', timeout: UI_TIMEOUT });
    await page.waitForFunction((s) => { const b = document.querySelector(s); return b && !b.disabled; }, sel, { timeout: UI_TIMEOUT });
    await btn.click();
    const t0 = Date.now();
    for (;;) {
        const s = await page.evaluate(() => {
            const x = window.DaoStudio.state;
            return {
                busy: !!x.busy, tx: x.tx ? { kind: x.tx.kind, hash: x.tx.hash, msg: x.tx.msg } : null,
                toast: (document.getElementById('toast') || {}).textContent || '',
                errs: ['dsCErrors', 'dsPropErrors', 'dsAAirErr'].map((id) => (document.getElementById(id) || {}).textContent || '').join(' ').trim()
            };
        });
        if (s.tx && !s.busy && (s.tx.kind === 'ok' || s.tx.kind === 'err')) {
            assert.equal(s.tx.kind, 'ok', `${label}: ${s.tx.msg}`);
            console.log(`    ✓ ${label} ${s.tx.hash || ''} (${Math.round((Date.now() - t0) / 1000)} s)`);
            await settle(page);
            return s.tx;
        }
        if (!s.tx && !s.busy && Date.now() - t0 > 8000) throw new Error(`${label}: no transaction started. toast="${s.toast}" errors="${s.errs}"`);
        if (Date.now() - t0 > TX_TIMEOUT) throw new Error(`${label}: timed out`);
        await sleep(300);
    }
}
async function fillBoard(page, addrs, m) {
    for (;;) {
        const rows = page.locator('#dsCBoardRows .ds-board-row');
        const n = await rows.count();
        if (n > addrs.length) await rows.nth(n - 1).locator('[data-act="board-del"]').click();
        else if (n < addrs.length) await page.click('#dsP-create [data-act="board-add"]');
        else break;
    }
    for (let k = 0; k < addrs.length; k++) await page.locator('#dsCBoardRows .ds-board-addr').nth(k).fill(addrs[k]);
    await page.selectOption('#dsCM', String(m));
}
async function createDao(page, key, setup) {
    await tab(page, 'create');
    await page.click(`#dsP-create [data-act="tpl"][data-key="${key}"]`);
    const name = await page.inputValue('#dsCName');
    assert.ok(name.length > 0, 'template fills the name');
    await page.fill('#dsCName', 'E2E ' + name); // test DAOs stay recognizable in the chain list
    await setup();
    assert.equal((await page.locator('#dsCErrors').innerText()).trim(), '', 'create form has no errors');
    await shot(page, `create-${key}`);
    const tx = await txClick(page, '#dsP-create [data-act="deploy"]', `deploy ${key}`);
    const rc = await provider.getTransactionReceipt(tx.hash);
    const addr = ethers.getAddress(rc.contractAddress);
    await page.waitForFunction((a) => {
        const s = window.DaoStudio.state;
        return s.daoAddr && s.daoAddr.toLowerCase() === a.toLowerCase() && s.info && s.builtFor && !s.refreshing;
    }, addr, { timeout: UI_TIMEOUT });
    assert.ok((await page.locator('#dsCResult').innerText()).includes(addr), 'the create panel shows the new address');
    assert.ok((await page.locator('#dsDaoBar').innerText()).includes(addr.slice(0, 6)), 'the DAO bar shows the contract address');
    return addr;
}
async function propose(page, action, fields) {
    await tab(page, 'proposals');
    await page.selectOption('#dsPAction', String(action));
    await page.fill('#dsPTitle', fields.title);
    if (fields.target) await page.fill('#dsPTarget', fields.target);
    if (fields.amount) await page.fill('#dsPAmount', fields.amount);
    if (fields.m) await page.selectOption('#dsPM', String(fields.m));
    if (fields.desc) await page.fill('#dsPDesc', fields.desc);
    const before = Number(await S(page, () => window.DaoStudio.state.info.proposalCount));
    await txClick(page, '#dsP-proposals [data-act="propose"]', `propose ${fields.title}`);
    await page.waitForFunction((n) => window.DaoStudio.state.info.proposalCount > n, before, { timeout: UI_TIMEOUT });
    return before + 1;
}
const btn = (act, id, extra) => `#dsPropList [data-act="${act}"][data-id="${id}"]${extra || ''}`;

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
    const fund = LIVE ? { A: '0.08', B: '0.01', C: '0.01', D: '0.01' } : { A: '5', B: '1', C: '1', D: '1' };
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
        if (m.type() === 'warning' && /DAO Studio/.test(m.text())) ctx.warnings.push(m.text());
    });
    console.log(`  chain ${RPC_URL} · A ${W.A.address} · B ${W.B.address} · C ${W.C.address} · D ${W.D.address}`);
});

test.after(async () => {
    try { if (ctx.browser) await ctx.browser.close(); } catch (_) { /* ignore */ }
    try { if (ctx.server) ctx.server.close(); } catch (_) { /* ignore */ }
    if (!LIVE || !W.funderAddress) return;
    const fee = await provider.getFeeData();
    const maxFee = fee.maxFeePerGas || fee.gasPrice;
    for (const n of ['A', 'B', 'C', 'D']) {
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

// ---------------------------------------------------------------- tests
test('the DAO tab opens the studio by default and connects the wallet', async () => {
    const page = ctx.page;
    await page.goto(ctx.base);
    await page.click('.nav-item[data-tab="dao"]');
    await page.locator('#daoStudio').waitFor({ state: 'visible', timeout: UI_TIMEOUT });
    assert.equal(await page.locator('#daoSimulatedContainer').isVisible(), false, 'simulator is hidden in studio mode');
    assert.ok(await page.locator('#daoModeWeb3').evaluate((b) => b.classList.contains('active')));
    await page.waitForFunction((a) => {
        const s = window.DaoStudio && window.DaoStudio.state;
        return s && s.account && s.account.toLowerCase() === a.toLowerCase();
    }, W.A.address, { timeout: UI_TIMEOUT });
    await settle(page);
    assert.ok((await page.locator('#dsWallet').innerText()).includes(W.A.address.slice(0, 6)), 'wallet bar shows the account');
    await shot(page, 'start');
});

test('company DAO: shareholders vote, the board signs 2 of 3, the treasury pays', async () => {
    const page = ctx.page;
    const { A, B, C, D } = W;
    const addr = await createDao(page, 'sirket', async () => {
        await fillBoard(page, [A.address, B.address, C.address], 2);
        await page.fill('#dsCMembers', `${B.address} 200\n${C.address}, 100`);
        await page.fill('#dsCEth', '0.006');
    });
    ctx.company = addr;
    const dao = daoAt(addr);
    let info = await dao.info();
    assert.equal(info.model, 2n);
    assert.equal(info.threshold, 2n);
    assert.deepEqual([...info.signers], [A.address, B.address, C.address]);
    assert.equal(info.totalSupply, T(900));
    assert.equal(info.treasuryEth, E('0.006'));
    assert.equal(await dao.balanceOf(B.address), T(200));
    await shot(page, 'company-overview');

    // Proposal: pay 0.005 ETH from the treasury to D.
    const id = await propose(page, 1, { title: 'E2E: odeme', target: D.address, amount: '0.005', desc: 'Tedarikci odemesi' });
    assert.equal((await dao.getProposals(id, id, A.address))[0].signatures, 1n, 'a board member who proposes also signs');
    await page.locator(btn('unsign', id)).waitFor({ state: 'visible', timeout: UI_TIMEOUT });
    await txClick(page, btn('vote', id, '[data-v="1"]'), 'A votes for');
    assert.equal(await dao.state(id), 2n, 'A holds 600 of 900 votes: decided early');
    assert.equal(await page.locator(btn('execute', id)).count(), 0, 'one signature of two is not enough');
    await useAccount(page, B);
    await txClick(page, btn('sign', id), 'B signs');
    const before = await provider.getBalance(D.address);
    await txClick(page, btn('execute', id), 'B executes');
    assert.equal(await dao.state(id), 3n, 'executed');
    assert.equal(await provider.getBalance(D.address), before + E('0.005'), 'D received the payment');
    assert.ok((await page.locator('#dsPropList').innerText()).length > 0);
    await shot(page, 'company-proposals');

    // Members: B sends tokens to D, C delegates to B.
    await tab(page, 'members');
    await page.fill('#dsTTo', D.address);
    await page.fill('#dsTAmt', '50');
    await txClick(page, '#dsP-members [data-act="transfer"]', 'B sends 50 to D');
    assert.equal(await dao.balanceOf(D.address), T(50));
    await useAccount(page, C);
    await tab(page, 'members');
    await page.fill('#dsDTo', B.address);
    await txClick(page, '#dsP-members [data-act="delegate"]', 'C delegates to B');
    assert.equal(await dao.getVotes(B.address), T(250));
    await shot(page, 'company-members');

    // Founder tools.
    await useAccount(page, A);
    await tab(page, 'admin');
    await page.fill('#dsAMintTo', D.address);
    // "1.000" is 1000 in Turkish and 1 in English: the studio refuses it instead of guessing.
    await page.fill('#dsAMintAmt', '1.000');
    await page.evaluate(() => { window.DaoStudio.state.tx = null; });
    await page.click('#dsP-admin [data-act="mint"]');
    await sleep(1500);
    assert.equal(await S(page, () => window.DaoStudio.state.tx), null, 'an ambiguous amount sends nothing');
    assert.ok((await page.locator('#toast').innerText()).includes('1.000'), 'the toast names the refused amount');
    await page.fill('#dsAMintAmt', '25');
    await txClick(page, '#dsP-admin [data-act="mint"]', 'A mints 25 to D');
    assert.equal(await dao.balanceOf(D.address), T(75));
    const x1 = ethers.Wallet.createRandom().address, x2 = ethers.Wallet.createRandom().address;
    await page.fill('#dsAAirList', `${x1}\n${x2} 7`);
    await page.fill('#dsAAirAmt', '3');
    await txClick(page, '#dsP-admin [data-act="airdrop"]', 'A airdrops');
    assert.equal(await dao.balanceOf(x1), T(3));
    assert.equal(await dao.balanceOf(x2), T(7));
    await page.fill('#dsAAddSigner', D.address);
    await txClick(page, '#dsP-admin [data-act="add-signer"]', 'A adds D to the board');
    await page.waitForFunction(() => document.querySelectorAll('#dsAMSel option').length === 4, null, { timeout: UI_TIMEOUT });
    await page.selectOption('#dsAMSel', '3');
    await txClick(page, '#dsP-admin [data-act="set-m"]', 'A sets 3 of 4');
    info = await dao.info();
    assert.equal(info.signers.length, 4);
    assert.equal(info.threshold, 3n);
    await page.fill('#dsAQuorum', '30');
    await page.selectOption('#dsAApproval', '6666');
    await page.selectOption('#dsAPeriod', '600');
    await page.fill('#dsAPT', '5');
    await txClick(page, '#dsP-admin [data-act="set-rules"]', 'A changes the rules');
    info = await dao.info();
    assert.equal(info.quorumBps, 3000n);
    assert.equal(info.approvalBps, 6666n);
    assert.equal(info.votingPeriod, 600n);
    assert.equal(info.proposalThreshold, T(5));
    await txClick(page, '#dsP-admin [data-act="join-close"]', 'A closes open membership');
    assert.equal(await dao.joinAmount(), 0n);
    await page.fill('#dsAJoinAmt', '40');
    await txClick(page, '#dsP-admin [data-act="join-set"]', 'A opens membership at 40');
    assert.equal(await dao.joinAmount(), T(40));
    await shot(page, 'company-admin');

    await tab(page, 'events');
    await page.waitForFunction(() => document.querySelectorAll('#dsEvList li, #dsEvList tr, #dsEvList .ds-ev').length >= 10, null, { timeout: UI_TIMEOUT });
    await shot(page, 'company-events');
});

test('multisig: 2 of 3 signatures, changing M by proposal, unsign and cancel', async () => {
    const page = ctx.page;
    const { A, B, C, D } = W;
    const addr = await createDao(page, 'multisig', async () => {
        await fillBoard(page, [A.address, B.address, C.address], 2);
        await page.fill('#dsCEth', '0.003');
    });
    const dao = daoAt(addr);
    assert.equal((await dao.info()).model, 1n);

    const id1 = await propose(page, 1, { title: 'E2E: kira', target: D.address, amount: '0.002' });
    assert.equal(await page.locator(btn('vote', id1)).count(), 0, 'a board DAO has no voting');
    assert.equal((await dao.getProposals(id1, id1, A.address))[0].signatures, 1n, 'the proposer signed');
    assert.equal(await page.locator(btn('execute', id1)).count(), 0, 'one signature is not enough');
    await useAccount(page, B);
    await txClick(page, btn('sign', id1), 'B signs');
    const before = await provider.getBalance(D.address);
    await txClick(page, btn('execute', id1), 'B executes');
    assert.equal(await provider.getBalance(D.address), before + E('0.002'));

    const id2 = await propose(page, 6, { title: 'E2E: 3 imza', m: 3 });
    await useAccount(page, C);
    await txClick(page, btn('sign', id2), 'C signs M=3');
    await txClick(page, btn('execute', id2), 'C executes M=3');
    assert.equal((await dao.info()).threshold, 3n);

    const id3 = await propose(page, 0, { title: 'E2E: not', desc: 'Sadece kayit' });
    assert.equal((await dao.getProposals(id3, id3, C.address))[0].signatures, 1n);
    await txClick(page, btn('unsign', id3), 'C takes the signature back');
    assert.equal((await dao.getProposals(id3, id3, C.address))[0].signatures, 0n);
    await txClick(page, btn('sign', id3), 'C signs again');
    assert.equal((await dao.getProposals(id3, id3, C.address))[0].signatures, 1n);
    await txClick(page, btn('cancel', id3), 'C cancels the note');
    assert.equal(await dao.state(id3), 4n);
    await shot(page, 'multisig-proposals');
});

test('class DAO: a student joins, votes, and the treasury pays tokens', async () => {
    const page = ctx.page;
    const { A, D } = W;
    await useAccount(page, A);
    const addr = await createDao(page, 'sinif', async () => {
        await page.fill('#dsCEth', '0');
        assert.ok(await page.isChecked('#dsCJoinOn'), 'the class template opens membership');
    });
    const dao = daoAt(addr);
    const info = await dao.info();
    assert.equal(info.model, 0n);
    assert.equal(info.joinAmount, T(100));

    await useAccount(page, D);
    await tab(page, 'overview');
    await txClick(page, '#dsP-overview [data-act="join"]', 'D joins');
    assert.equal(await dao.balanceOf(D.address), T(100));
    assert.equal(await dao.getVotes(D.address), T(100));

    await useAccount(page, A);
    const id = await propose(page, 3, { title: 'E2E: odul', target: D.address, amount: '200' });
    await txClick(page, btn('vote', id, '[data-v="1"]'), 'A votes for');
    assert.equal(await dao.state(id), 0n, 'half of the votes cannot decide');
    await useAccount(page, D);
    await txClick(page, btn('vote', id, '[data-v="1"]'), 'D votes for');
    assert.equal(await dao.state(id), 2n, 'all votes are in: decided early');
    await txClick(page, btn('execute', id), 'D executes');
    assert.equal(await dao.balanceOf(D.address), T(300));

    // Open membership cannot be closed by a proposal, so the founder may not leave while it is open.
    await useAccount(page, A);
    await tab(page, 'admin');
    await page.click('#dsP-admin [data-act="renounce"]');
    await sleep(1500);
    assert.equal(await dao.admin(), A.address, 'the founder role is kept while membership is open');
    await shot(page, 'class-proposals');
});

test('share link, chain scan, language switch and the simulator', async () => {
    const page = ctx.page;
    W.current = W.C;
    await page.goto(ctx.base + '#dao=' + ctx.company);
    // A student who last used the simulator still lands in the studio from a share link.
    await page.evaluate(() => localStorage.setItem('dao-mode', 'simulated'));
    await page.reload();
    await page.waitForFunction((a) => {
        const s = window.DaoStudio && window.DaoStudio.state;
        return s && s.daoAddr && s.daoAddr.toLowerCase() === a.toLowerCase() && s.info;
    }, ctx.company, { timeout: UI_TIMEOUT });
    assert.ok(await page.locator('#daoStudio').isVisible(), 'a share link opens the studio even after simulator mode');
    assert.ok(await page.locator('#section-dao').evaluate((s) => s.classList.contains('active')));
    await settle(page);
    assert.equal(await page.locator('#dsOvMe [data-act="join"]').count(), 0, 'an existing holder is not invited to join');

    await tab(page, 'find');
    await page.click('#dsP-find [data-act="scan"]');
    await page.waitForFunction((a) => {
        const t = document.querySelector('#dsFindChain');
        return t && t.innerHTML.toLowerCase().includes(a.toLowerCase());
    }, ctx.company, { timeout: UI_TIMEOUT });
    await shot(page, 'find');

    const trTabs = await page.locator('#dsTabs').innerText();
    await page.click('#daoStudio [data-act="lang"]');
    await page.waitForFunction(() => window.DaoStudio.state.lang === 'en');
    const enTabs = await page.locator('#dsTabs').innerText();
    assert.notEqual(enTabs, trTabs, 'tab labels change language');
    await tab(page, 'overview');
    await shot(page, 'overview-en');
    await page.click('#daoStudio [data-act="lang"]');
    await page.waitForFunction(() => window.DaoStudio.state.lang === 'tr');

    await page.click('#daoModeSimulated');
    assert.ok(await page.locator('#daoSimulatedContainer').isVisible());
    assert.equal(await page.locator('#daoWeb3Container').isVisible(), false);
    await page.click('button[onclick="daoCreate()"]');
    await page.locator('#daoActiveUI').waitFor({ state: 'visible', timeout: 5000 });
    await page.click('#daoModeWeb3');
    assert.ok(await page.locator('#daoStudio').isVisible());
    assert.equal(await page.locator('#daoSimulatedContainer').isVisible(), false);
});

test('no page errors', () => {
    if (ctx.warnings.length) console.log('  studio warnings:\n    ' + ctx.warnings.join('\n    '));
    console.log(`  wallet transactions sent through the UI: ${ctx.txs}`);
    assert.deepEqual(ctx.errors, []);
});
