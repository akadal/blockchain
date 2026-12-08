// AkadalNFT and AkadalDeFi contract tests (the NFT and DeFi studios).
//
// Local (fast, 1 s blocks):
//   docker run -d --name dao-geth -p 127.0.0.1:18545:8545 ethereum/client-go:v1.13.15 \
//     --dev --dev.period 1 --dev.gaslimit 800000000 --http --http.addr 0.0.0.0 --http.api eth,net,web3
//   node --test tests/studios_contract.test.js
// Live Akadal Chain (15 s blocks, funder needs ~1 ETH from the faucet):
//   RPC_URL=https://rpc.blockchain.akadal.tr FUNDER_KEY=0x... node --test tests/studios_contract.test.js
// On the live chain only the NFT tests run: the DeFi tests lock several ETH in throwaway pools,
// and tests/studios.e2e.js already covers every DeFi flow there.
//
// Artifacts come from demo/js/nft-contract.js and demo/js/defi-contract.js (demo/build_studios.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { ethers } = require('ethers');

const RPC_URL = process.env.RPC_URL || 'http://127.0.0.1:18545';
const LIVE = !/127\.0\.0\.1|localhost/.test(RPC_URL);
const FUND_EACH = ethers.parseEther(LIVE ? '0.2' : '20');
const DEFI_SKIP = LIVE ? 'locks several ETH in test pools; tests/studios.e2e.js covers DeFi on the live chain' : false;
const E = (n) => ethers.parseEther(String(n));
const T = (n) => ethers.parseUnits(String(n), 18);

function loadArtifact(file) {
    const src = fs.readFileSync(path.join(__dirname, '..', 'demo', 'js', file), 'utf8');
    const json = src.slice(src.indexOf('=') + 1).trim().replace(/;$/, '');
    return JSON.parse(json);
}
const NFT = loadArtifact('nft-contract.js');
const DEFI = loadArtifact('defi-contract.js');
const IFACES = [new ethers.Interface(NFT.abi), new ethers.Interface(DEFI.abi)];

const provider = new ethers.JsonRpcProvider(RPC_URL, undefined, { pollingInterval: LIVE ? 2000 : 250 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const W = {};
const NAMES = ['creator', 'alice', 'bob', 'carol'];

function errorName(e) {
    if (e && e.revert && e.revert.name) return e.revert.name;
    const candidates = [e && e.data, e && e.info && e.info.error && e.info.error.data, e && e.error && e.error.data];
    for (const d of candidates) {
        if (typeof d === 'string' && d.startsWith('0x') && d.length >= 10) {
            for (const i of IFACES) {
                try { return i.parseError(d).name; } catch (_) { /* next */ }
            }
        }
    }
    return (e && (e.shortMessage || e.message)) || String(e);
}

async function expectRevert(fn, name) {
    try {
        const tx = await fn();
        if (tx && tx.wait) await tx.wait();
    } catch (e) {
        assert.equal(errorName(e), name, 'expected revert ' + name + ', got: ' + errorName(e));
        return;
    }
    assert.fail('expected revert ' + name + ' but the call succeeded');
}

async function send(p) {
    const tx = await p;
    return tx.wait();
}
function gasCost(rc) { return rc.gasUsed * (rc.gasPrice || rc.effectiveGasPrice); }

class BufferedWallet extends ethers.Wallet {
    async estimateGas(tx) {
        const g = await super.estimateGas(tx);
        return (g * 13n) / 10n + 25000n;
    }
}

async function deploy(art, signer, cfg, value) {
    const f = new ethers.ContractFactory(art.abi, art.bytecode, signer);
    const c = await f.deploy(cfg, { value: value || 0n });
    await c.waitForDeployment();
    return c;
}
const as = (c, who) => c.connect(W[who]);

async function waitSeconds(sec) {
    const start = (await provider.getBlock('latest')).timestamp;
    for (;;) {
        await sleep(LIVE ? 4000 : 600);
        if ((await provider.getBlock('latest')).timestamp >= start + sec) return;
    }
}

test.before(async () => {
    let funder;
    if (process.env.FUNDER_KEY) {
        funder = new ethers.Wallet(process.env.FUNDER_KEY, provider);
    } else {
        const accounts = await provider.send('eth_accounts', []);
        assert.ok(accounts.length > 0, 'local dev node needs an unlocked account, or set FUNDER_KEY');
        funder = await provider.getSigner(accounts[0]);
    }
    let nonce = await provider.getTransactionCount(await funder.getAddress(), 'pending');
    const txs = [];
    for (const n of NAMES) {
        W[n] = new BufferedWallet(ethers.Wallet.createRandom().privateKey, provider);
        txs.push(await funder.sendTransaction({ to: W[n].address, value: FUND_EACH, nonce: nonce++ }));
    }
    await Promise.all(txs.map((t) => t.wait()));
    W.funderAddress = await funder.getAddress();
});

test.after(async () => {
    if (!LIVE || !W.funderAddress) return;
    const fee = await provider.getFeeData();
    const maxFee = fee.maxFeePerGas || fee.gasPrice;
    for (const n of NAMES) {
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

// ====================================================================== NFT

function nftConfig(over) {
    return Object.assign({
        name: 'Test Koleksiyon', symbol: 'TKO', description: 'test', template: 'test',
        maxSupply: 0n, mintPrice: 0n, publicMint: false, walletLimit: 0n, transferable: true, royaltyBps: 500n
    }, over || {});
}
const URI = 'data:application/json;base64,' + Buffer.from(JSON.stringify({ name: 'Bir', image: 'data:image/svg+xml;base64,AAAA' })).toString('base64');

test('NFT: creator mints, marketplace sale pays the seller and the creator royalty', async () => {
    const c = await deploy(NFT, W.creator, nftConfig());
    const addr = await c.getAddress();
    const iface = new ethers.Interface(NFT.abi);
    const created = await provider.getLogs({ address: addr, topics: [iface.getEvent('CollectionCreated').topicHash], fromBlock: 0 });
    assert.equal(created.length, 1, 'CollectionCreated is emitted for discovery');

    await expectRevert(() => as(c, 'alice').mint(W.alice.address, URI), 'MintClosed');
    await expectRevert(() => as(c, 'creator').mint(W.alice.address, URI, { value: 1n }), 'WrongPayment');
    await expectRevert(() => as(c, 'creator').mint(W.alice.address, ''), 'BadInput');
    await send(as(c, 'creator').mint(W.alice.address, URI));
    assert.equal(await c.ownerOf(1n), W.alice.address);
    assert.equal(await c.tokenURI(1n), URI);
    assert.equal(await c.balanceOf(W.alice.address), 1n);
    assert.equal(await c.minterOf(1n), W.creator.address);
    await expectRevert(() => c.ownerOf(2n), 'NoToken');

    await expectRevert(() => as(c, 'bob').list(1n, E('0.1')), 'NotOwner');
    await expectRevert(() => as(c, 'alice').list(1n, 0n), 'BadInput');
    await send(as(c, 'alice').list(1n, E('0.1')));
    assert.equal(await c.priceOf(1n), E('0.1'));
    assert.equal((await c.info()).listedCount, 1n);
    await expectRevert(() => as(c, 'alice').buy(1n, { value: E('0.1') }), 'OwnPurchase');
    await expectRevert(() => as(c, 'bob').buy(1n, { value: E('0.09') }), 'WrongPayment');

    const sellerBefore = await provider.getBalance(W.alice.address);
    const creatorBefore = await provider.getBalance(W.creator.address);
    await send(as(c, 'bob').buy(1n, { value: E('0.1') }));
    assert.equal(await c.ownerOf(1n), W.bob.address);
    assert.equal(await provider.getBalance(W.alice.address) - sellerBefore, E('0.095'), 'seller gets price minus 5 % royalty');
    assert.equal(await provider.getBalance(W.creator.address) - creatorBefore, E('0.005'), 'creator gets the royalty');
    assert.equal(await c.priceOf(1n), 0n);
    const i = await c.info();
    assert.equal(i.listedCount, 0n);
    assert.equal(i.salesCount, 1n);
    assert.equal(i.salesVolume, E('0.1'));
    assert.equal(i.version, 'AkadalNFT/1');
    await expectRevert(() => as(c, 'alice').buy(1n, { value: E('0.1') }), 'NotForSale');

    const [rcv, roy] = await c.royaltyInfo(1n, E('1'));
    assert.equal(rcv, W.creator.address);
    assert.equal(roy, E('0.05'));
    assert.equal(await c.supportsInterface('0x80ac58cd'), true);
    assert.equal(await c.supportsInterface('0x2a55205a'), true);
    assert.equal(await c.supportsInterface('0xffffffff'), false);

    // a transfer cancels the listing
    await send(as(c, 'bob').list(1n, E('0.2')));
    await send(as(c, 'bob')['safeTransferFrom(address,address,uint256)'](W.bob.address, W.carol.address, 1n));
    assert.equal(await c.ownerOf(1n), W.carol.address);
    assert.equal(await c.priceOf(1n), 0n, 'listing cleared on transfer');
    assert.equal((await c.info()).listedCount, 0n);
    await expectRevert(() => as(c, 'bob').transferFrom(W.carol.address, W.bob.address, 1n), 'NotAuthorized');
    await send(as(c, 'carol').approve(W.bob.address, 1n));
    await send(as(c, 'bob').transferFrom(W.carol.address, W.bob.address, 1n));
    assert.equal(await c.ownerOf(1n), W.bob.address);
    assert.equal(await c.getApproved(1n), ethers.ZeroAddress, 'approval cleared on transfer');
    await send(as(c, 'bob').list(1n, E('0.3')));
    await send(as(c, 'bob').unlist(1n));
    await expectRevert(() => as(c, 'bob').unlist(1n), 'NotForSale');

    // the creator selling his own token pays no royalty to himself
    await send(as(c, 'creator').mint(W.creator.address, URI));
    await send(as(c, 'creator').list(2n, E('0.05')));
    const cb = await provider.getBalance(W.creator.address);
    await send(as(c, 'alice').buy(2n, { value: E('0.05') }));
    assert.equal(await provider.getBalance(W.creator.address) - cb, E('0.05'));
});

test('NFT: public mint with price, wallet limit, supply cap, batch mint and redeem', async () => {
    const c = await deploy(NFT, W.creator, nftConfig({ publicMint: true, mintPrice: E('0.01'), walletLimit: 1n, maxSupply: 5n, royaltyBps: 1000n }));
    await expectRevert(() => as(c, 'alice').mint(W.alice.address, URI), 'WrongPayment');
    const cb = await provider.getBalance(W.creator.address);
    await send(as(c, 'alice').mint(W.alice.address, URI, { value: E('0.01') }));
    assert.equal(await provider.getBalance(W.creator.address) - cb, E('0.01'), 'mint fee goes to the creator');
    await expectRevert(() => as(c, 'alice').mint(W.alice.address, URI, { value: E('0.01') }), 'WalletLimit');
    await send(as(c, 'bob').mint(W.carol.address, URI, { value: E('0.01') }));
    assert.equal(await c.ownerOf(2n), W.carol.address, 'a public minter may mint to someone else');
    await expectRevert(() => as(c, 'alice').mintBatch([W.alice.address], URI), 'NotCreator');
    await send(as(c, 'creator').mintBatch([W.alice.address, W.bob.address, W.carol.address], URI));
    assert.equal(await c.totalSupply(), 5n);
    assert.equal(await c.tokenURI(5n), URI, 'a batch stores its design once and every token reads it');
    await expectRevert(() => as(c, 'carol').mint(W.carol.address, URI, { value: E('0.01') }), 'SoldOut');
    await expectRevert(() => as(c, 'creator').mint(W.carol.address, URI), 'SoldOut');

    const list = await c.tokens(1n, 10n);
    assert.equal(list.length, 5);
    assert.deepEqual(list.map((x) => x.owner), [W.alice.address, W.carol.address, W.alice.address, W.bob.address, W.carol.address]);
    assert.equal(list[1].minter, W.bob.address);
    assert.equal((await c.tokens(4n, 1n)).length, 1);
    assert.equal((await c.tokens(9n, 3n)).length, 0);

    await expectRevert(() => as(c, 'alice').redeem(1n), 'NotCreator');
    await send(as(c, 'creator').redeem(1n));
    assert.equal(await c.usedOf(1n), true);
    await expectRevert(() => as(c, 'creator').redeem(1n), 'AlreadyUsed');
    await expectRevert(() => as(c, 'creator').redeem(99n), 'NoToken');
});

test('NFT: soulbound collection blocks transfers, approvals and sales', async () => {
    const c = await deploy(NFT, W.creator, nftConfig({ transferable: false, royaltyBps: 0n }));
    await send(as(c, 'creator').mint(W.alice.address, URI));
    await expectRevert(() => as(c, 'alice').transferFrom(W.alice.address, W.bob.address, 1n), 'NotTransferable');
    await expectRevert(() => as(c, 'alice')['safeTransferFrom(address,address,uint256)'](W.alice.address, W.bob.address, 1n), 'NotTransferable');
    await expectRevert(() => as(c, 'alice').approve(W.bob.address, 1n), 'NotTransferable');
    await expectRevert(() => as(c, 'alice').setApprovalForAll(W.bob.address, true), 'NotTransferable');
    await expectRevert(() => as(c, 'alice').list(1n, E('1')), 'NotTransferable');
    assert.equal(await c.ownerOf(1n), W.alice.address);
    await expectRevert(() => deploy(NFT, W.creator, nftConfig({ royaltyBps: 2001n })), 'BadInput');
    await expectRevert(() => deploy(NFT, W.creator, nftConfig({ symbol: '' })), 'BadInput');
});

// ====================================================================== DeFi

const RATE = 10n ** 13n; // 0.001 % per second: visible within a test
function defiConfig(over) {
    return Object.assign({
        name: 'Test Token', symbol: 'TTK', template: 'test', description: 'test',
        tokensPerEth: T(1000), creatorTokens: 0n, claimAmount: T(100),
        maxLtvBps: 6667n, liqThresholdBps: 8000n, liqBonusBps: 1000n,
        borrowRatePerSec: RATE, rewardPerSec: T('0.5')
    }, over || {});
}
function amountOut(a, rIn, rOut) {
    const w = a * 9970n;
    return w * rOut / (rIn * 10000n + w);
}

test('DeFi: launch, claim, swaps both ways and the k rule', { skip: DEFI_SKIP }, async () => {
    await expectRevert(() => deploy(DEFI, W.creator, defiConfig(), E('0.001')), 'BadInput');
    await expectRevert(() => deploy(DEFI, W.creator, defiConfig({ liqThresholdBps: 6000n }), E('1')), 'BadInput');
    // 95 % threshold with a 30 % bonus: a vault at the line cannot pay the bonus
    await expectRevert(() => deploy(DEFI, W.creator, defiConfig({ liqThresholdBps: 9500n, liqBonusBps: 3000n }), E('1')), 'BadInput');
    const m = await deploy(DEFI, W.creator, defiConfig({ creatorTokens: T(50) }), E('2'));
    const iface = new ethers.Interface(DEFI.abi);
    const created = await provider.getLogs({ address: await m.getAddress(), topics: [iface.getEvent('MarketCreated').topicHash], fromBlock: 0 });
    assert.equal(created.length, 1);

    let i = await m.info();
    assert.equal(i.version, 'AkadalDeFi/1');
    assert.equal(i.reserveEth, E('2'));
    assert.equal(i.reserveToken, T(2000));
    assert.equal(i.totalShares, E('2'));
    assert.equal(i.totalSupply, T(2050));
    assert.equal(await m.sharesOf(W.creator.address), E('2') - 1000n);
    assert.equal(await m.balanceOf(W.creator.address), T(50));
    assert.equal(await m.balanceOf(await m.getAddress()), T(2000), 'pool tokens sit on the contract');

    await send(as(m, 'alice').claim());
    assert.equal(await m.balanceOf(W.alice.address), T(100));
    await expectRevert(() => as(m, 'alice').claim(), 'AlreadyClaimed');

    // buy tokens with ETH
    const ethIn = E('0.1');
    const expOut = amountOut(ethIn, E('2'), T(2000));
    assert.equal(await m.quote(true, ethIn), expOut);
    await expectRevert(() => as(m, 'alice').swapEthForTokens(expOut + 1n, { value: ethIn }), 'Slippage');
    await send(as(m, 'alice').swapEthForTokens(expOut, { value: ethIn }));
    assert.equal(await m.balanceOf(W.alice.address), T(100) + expOut);
    i = await m.info();
    assert.equal(i.reserveEth, E('2.1'));
    assert.equal(i.reserveToken, T(2000) - expOut);
    assert.ok(i.reserveEth * i.reserveToken >= E('2') * T(2000), 'k never shrinks (the fee stays in the pool)');

    // sell tokens for ETH
    const tokIn = T(50);
    const expEth = amountOut(tokIn, i.reserveToken, i.reserveEth);
    const before = await provider.getBalance(W.alice.address);
    const rc = await send(as(m, 'alice').swapTokensForEth(tokIn, expEth));
    assert.equal(await provider.getBalance(W.alice.address) - before + gasCost(rc), expEth);
    await expectRevert(() => as(m, 'bob').swapTokensForEth(T(1), 0n), 'InsufficientBalance');
    i = await m.info();
    assert.equal(i.swapCount, 2n);
    assert.equal(i.volumeEth, ethIn + expEth);

    // plain ERC-20
    await send(as(m, 'alice').transfer(W.bob.address, T(10)));
    assert.equal(await m.balanceOf(W.bob.address), T(10));
    const mAddr = await m.getAddress();
    await expectRevert(() => as(m, 'alice').transfer(mAddr, T(1)), 'BadAddress');
    await send(as(m, 'bob').approve(W.carol.address, T(4)));
    await expectRevert(() => as(m, 'carol').transferFrom(W.bob.address, W.carol.address, T(5)), 'InsufficientAllowance');
    await send(as(m, 'carol').transferFrom(W.bob.address, W.carol.address, T(4)));
    assert.equal(await m.balanceOf(W.carol.address), T(4));
});

test('DeFi: liquidity in and out, staked shares earn farm rewards', { skip: DEFI_SKIP }, async () => {
    const m = await deploy(DEFI, W.creator, defiConfig(), E('1'));
    await send(as(m, 'bob').claim());
    const i0 = await m.info();
    const need = E('0.05') * i0.reserveToken / i0.reserveEth + 1n;
    await expectRevert(() => as(m, 'bob').addLiquidity(need - 1n, { value: E('0.05') }), 'Slippage');
    await send(as(m, 'bob').addLiquidity(need, { value: E('0.05') }));
    const shares = await m.sharesOf(W.bob.address);
    assert.equal(shares, E('0.05') * i0.totalShares / i0.reserveEth);
    assert.equal(await m.balanceOf(W.bob.address), T(100) - need);

    // stake half, wait, harvest
    const half = shares / 2n;
    await send(as(m, 'bob').stake(half));
    assert.equal(await m.stakedOf(W.bob.address), half);
    assert.equal(await m.sharesOf(W.bob.address), shares - half);
    await expectRevert(() => as(m, 'bob').removeLiquidity(shares, 0n, 0n), 'BadInput');
    await waitSeconds(3);
    const pend = await m.pendingReward(W.bob.address);
    assert.ok(pend > 0n, 'rewards accrue while staked');
    const balBefore = await m.balanceOf(W.bob.address);
    await send(as(m, 'bob').harvest());
    const got = (await m.balanceOf(W.bob.address)) - balBefore;
    assert.ok(got >= pend, 'harvest pays at least what was pending');
    assert.ok(got <= T('0.5') * 30n, 'only bob stakes, so he gets the whole emission and no more');
    await send(as(m, 'bob').unstake(half));
    assert.equal(await m.sharesOf(W.bob.address), shares);
    assert.equal(await m.stakedOf(W.bob.address), 0n);

    // remove everything bob put in
    const i1 = await m.info();
    const expEth = shares * i1.reserveEth / i1.totalShares;
    const expTok = shares * i1.reserveToken / i1.totalShares;
    await expectRevert(() => as(m, 'bob').removeLiquidity(shares, expEth + 1n, 0n), 'Slippage');
    const before = await provider.getBalance(W.bob.address);
    const tokBefore = await m.balanceOf(W.bob.address);
    const rc = await send(as(m, 'bob').removeLiquidity(shares, expEth, expTok));
    assert.equal(await provider.getBalance(W.bob.address) - before + gasCost(rc), expEth);
    assert.equal((await m.balanceOf(W.bob.address)) - tokBefore, expTok);
    assert.equal(await m.sharesOf(W.bob.address), 0n);

    const off = await deploy(DEFI, W.creator, defiConfig({ rewardPerSec: 0n, claimAmount: 0n }), E('0.5'));
    await expectRevert(() => as(off, 'creator').stake(1n), 'FarmOff');
    await expectRevert(() => as(off, 'alice').claim(), 'ClaimOff');
});

test('DeFi: borrowing, interest, a price move and liquidation', { skip: DEFI_SKIP }, async () => {
    const m = await deploy(DEFI, W.creator, defiConfig(), E('2'));
    // carol locks 1 ETH and borrows close to the limit
    await send(as(m, 'carol').deposit({ value: E('1') }));
    let a = await m.account(W.carol.address);
    assert.equal(a.collateral, E('1'));
    assert.equal(a.maxBorrow, T(1000) * 6667n / 10000n);
    await expectRevert(() => as(m, 'carol').borrow(a.maxBorrow + T(1)), 'NotEnoughCollateral');
    const loan = T(600);
    await send(as(m, 'carol').borrow(loan));
    assert.equal(await m.balanceOf(W.carol.address), loan, 'borrowed tokens are minted');
    await expectRevert(() => as(m, 'carol').withdraw(E('0.5')), 'NotEnoughCollateral');
    await expectRevert(() => as(m, 'alice').liquidate(W.carol.address, T(1)), 'Healthy');

    await waitSeconds(3);
    a = await m.account(W.carol.address);
    assert.ok(a.debt > loan, 'interest accrues on the debt');
    assert.ok(a.healthBps > 10000n, 'still above the liquidation line');

    // alice pushes the token price up: buying tokens with ETH makes ETH collateral worth fewer tokens
    await send(as(m, 'alice').swapEthForTokens(0n, { value: E('0.4') }));
    a = await m.account(W.carol.address);
    assert.ok(a.healthBps < 10000n, 'the price move makes carol liquidatable, health ' + a.healthBps);
    const vs = await m.vaults(0n, 10n);
    assert.equal(vs.length, 1);
    assert.equal(vs[0].owner, W.carol.address);

    // alice repays 200 tokens of carol's debt and takes ETH plus the 10 % bonus
    const i = await m.info();
    const repay = T(200);
    const expSeized = repay * i.reserveEth * 11000n / (i.reserveToken * 10000n);
    const before = await provider.getBalance(W.alice.address);
    const debtBefore = a.debt;
    const rc = await send(as(m, 'alice').liquidate(W.carol.address, repay));
    assert.equal(await provider.getBalance(W.alice.address) - before + gasCost(rc), expSeized);
    a = await m.account(W.carol.address);
    assert.equal(a.collateral, E('1') - expSeized);
    assert.ok(a.debt < debtBefore - repay + T('0.1') && a.debt > debtBefore - repay - T(1), 'debt drops by the repaid amount (plus a few seconds of interest)');

    // carol repays the rest with what she has plus a top-up, then withdraws everything
    await send(as(m, 'carol').claim());
    await send(as(m, 'carol').swapEthForTokens(0n, { value: E('0.2') }));
    await send(as(m, 'carol').repay(ethers.MaxUint256));
    a = await m.account(W.carol.address);
    assert.equal(a.debt, 0n);
    await expectRevert(() => as(m, 'carol').repay(T(1)), 'NoDebt');
    await send(as(m, 'carol').withdraw(a.collateral));
    a = await m.account(W.carol.address);
    assert.equal(a.collateral, 0n);
    const fin = await m.info();
    assert.equal(fin.totalCollateral, 0n);
    assert.equal(fin.totalDebt, 0n);
    assert.equal(await provider.getBalance(await m.getAddress()), fin.reserveEth, 'contract ETH = pool + collateral');
});

test('DeFi: an underwater vault is liquidated only up to what its collateral covers', { skip: DEFI_SKIP }, async () => {
    const m = await deploy(DEFI, W.creator, defiConfig({ borrowRatePerSec: 0n }), E('1'));
    await send(as(m, 'bob').deposit({ value: E('0.1') }));
    let a = await m.account(W.bob.address);
    await send(as(m, 'bob').borrow(a.maxBorrow));
    // a big buy moves the price so far that the collateral is worth less than debt + bonus
    await send(as(m, 'alice').swapEthForTokens(0n, { value: E('1') }));
    a = await m.account(W.bob.address);
    const i = await m.info();
    assert.ok(a.debt * 10000n > a.collateral * i.reserveToken / i.reserveEth * 11000n, 'vault is under water');
    const unit = i.reserveEth * 11000n;
    const cover = (a.collateral * i.reserveToken * 10000n + unit - 1n) / unit;
    const tokBefore = await m.balanceOf(W.alice.address);
    const ethBefore = await provider.getBalance(W.alice.address);
    const rc = await send(as(m, 'alice').liquidate(W.bob.address, ethers.MaxUint256));
    assert.equal(tokBefore - await m.balanceOf(W.alice.address), cover, 'the liquidator pays only what the collateral covers');
    assert.equal(await provider.getBalance(W.alice.address) - ethBefore + gasCost(rc), E('0.1'), 'and receives all of it');
    a = await m.account(W.bob.address);
    assert.equal(a.collateral, 0n);
    assert.ok(a.debt > 0n, 'the rest of the debt stays unbacked');
    await expectRevert(() => as(m, 'alice').liquidate(W.bob.address, T(1)), 'BadInput');
});
