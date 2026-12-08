// AkadalDAO contract tests.
//
// Local (fast, 1 s blocks):
//   docker run -d --name dao-geth -p 127.0.0.1:18545:8545 ethereum/client-go:v1.13.15 \
//     --dev --dev.period 1 --http --http.addr 0.0.0.0 --http.api eth,net,web3
//   node --test tests/dao_contract.test.js
// Live Akadal Chain (15 s blocks, funder needs ~0.5 ETH from the faucet):
//   RPC_URL=https://rpc.blockchain.akadal.tr FUNDER_KEY=0x... node --test tests/dao_contract.test.js
//
// The artifact comes from demo/js/dao-contract.js (built by demo/build_dao.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { ethers } = require('ethers');

const RPC_URL = process.env.RPC_URL || 'http://127.0.0.1:18545';
const LIVE = !/127\.0\.0\.1|localhost/.test(RPC_URL);
const PERIOD = LIVE ? 60 : 60; // voting period in seconds (contract minimum is 60)
const FUND_EACH = ethers.parseEther(LIVE ? '0.12' : '5'); // the admin wallet deploys every test DAO
const T = (n) => ethers.parseUnits(String(n), 18);

function loadArtifact() {
    const src = fs.readFileSync(path.join(__dirname, '..', 'demo', 'js', 'dao-contract.js'), 'utf8');
    const json = src.slice(src.indexOf('=') + 1).trim().replace(/;$/, '');
    return JSON.parse(json);
}
const ART = loadArtifact();
const IFACE = new ethers.Interface(ART.abi);

const provider = new ethers.JsonRpcProvider(RPC_URL, undefined, { pollingInterval: LIVE ? 2000 : 250 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const W = {}; // named test wallets

function errorName(e) {
    if (e && e.revert && e.revert.name) return e.revert.name;
    const candidates = [e && e.data, e && e.info && e.info.error && e.info.error.data, e && e.error && e.error.data];
    for (const d of candidates) {
        if (typeof d === 'string' && d.startsWith('0x') && d.length >= 10) {
            try { return IFACE.parseError(d).name; } catch (_) { /* not ours */ }
        }
    }
    return (e && (e.shortMessage || e.message)) || String(e);
}

async function expectRevert(promiseFn, name) {
    try {
        const tx = await promiseFn();
        if (tx && tx.wait) await tx.wait();
    } catch (e) {
        assert.equal(errorName(e), name, 'expected revert ' + name + ', got: ' + errorName(e));
        return;
    }
    assert.fail('expected revert ' + name + ' but the call succeeded');
}

async function send(promise) {
    const tx = await promise;
    return tx.wait();
}

async function waitForTimestamp(ts) {
    for (;;) {
        const b = await provider.getBlock('latest');
        if (b.timestamp >= ts) return;
        await sleep(LIVE ? 4000 : 700);
    }
}

async function nextBlock() {
    const start = await provider.getBlockNumber();
    for (;;) {
        await sleep(LIVE ? 3000 : 400);
        if ((await provider.getBlockNumber()) > start) return;
    }
}

function baseConfig(over) {
    return Object.assign({
        daoName: 'Test DAO',
        template: 'test',
        charter: 'Test charter',
        tokenName: 'Test Oy',
        tokenSymbol: 'TST',
        model: 0,
        oneMemberOneVote: false,
        transferable: true,
        quorumBps: 2000,
        approvalBps: 5000,
        votingPeriod: PERIOD,
        proposalThreshold: T(10),
        signers: [],
        threshold: 0,
        holders: [],
        amounts: [],
        treasuryTokens: 0n,
        joinAmount: 0n
    }, over || {});
}

async function deploy(signer, cfg, valueEth) {
    const f = new ethers.ContractFactory(ART.abi, ART.bytecode, signer);
    const c = await f.deploy(cfg, { value: valueEth ? ethers.parseEther(valueEth) : 0n });
    await c.waitForDeployment();
    return c;
}

const as = (c, who) => c.connect(W[who]);

// Same safety margin as the DAO studio UI: Geth estimates gas against the latest block,
// the transaction lands in a later one, and a parallel transaction can grow a checkpoint
// array in between. A wallet that sends exactly the estimate runs out of gas.
class BufferedWallet extends ethers.Wallet {
    async estimateGas(tx) {
        const g = await super.estimateGas(tx);
        return (g * 13n) / 10n + 25000n;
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
    const names = ['admin', 'alice', 'bob', 'carol', 'dave', 'eve'];
    let nonce = await provider.getTransactionCount(await funder.getAddress(), 'pending');
    const txs = [];
    for (const n of names) {
        W[n] = new BufferedWallet(ethers.Wallet.createRandom().privateKey, provider);
        txs.push(await funder.sendTransaction({ to: W[n].address, value: FUND_EACH, nonce: nonce++ }));
    }
    await Promise.all(txs.map((t) => t.wait()));
    W.funderAddress = await funder.getAddress();
});

// On the live chain, send what is left back to the funder so faucet ETH is not wasted.
test.after(async () => {
    if (!LIVE || !W.funderAddress) return;
    const fee = await provider.getFeeData();
    const maxFee = fee.maxFeePerGas || fee.gasPrice;
    for (const n of ['admin', 'alice', 'bob', 'carol', 'dave', 'eve']) {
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

test('community model: snapshot voting, early decision, treasury and rules', async () => {
    const cfg = baseConfig({
        holders: [W.alice.address, W.bob.address, W.carol.address],
        amounts: [T(100), T(50), T(30)],
        treasuryTokens: T(500)
    });
    const dao = await deploy(W.admin, cfg, '0.01');
    const addr = await dao.getAddress();

    const created = await provider.getLogs({ address: addr, topics: [IFACE.getEvent('DAOCreated').topicHash], fromBlock: 0 });
    assert.equal(created.length, 1, 'DAOCreated is emitted for discovery');

    const info = await dao.info();
    assert.equal(info.version, 'AkadalDAO/2');
    assert.equal(info.totalSupply, T(680));
    assert.equal(info.treasuryTokens, T(500));
    assert.equal(info.treasuryEth, ethers.parseEther('0.01'));
    assert.equal(info.holderCount, 3n, 'treasury is not a member');
    assert.equal(info.admin, W.admin.address);
    assert.equal(await dao.canPropose(W.dave.address), false);
    assert.equal(await dao.canPropose(W.carol.address), true);
    assert.equal(await dao.canPropose(W.admin.address), true, 'the founder can open votes without tokens');

    await expectRevert(() => as(dao, 'dave').propose(0, ethers.ZeroAddress, 0, 'x', ''), 'CannotPropose');
    await expectRevert(() => as(dao, 'alice').propose(4, W.bob.address, 0, 'board', ''), 'BoardDisabled');
    await expectRevert(() => as(dao, 'alice').propose(1, W.dave.address, 0, 'zero', ''), 'BadValue');

    // Proposal 1: pay dave 0.004 ETH. Votable supply = 680 - 500 (treasury) = 180.
    await send(as(dao, 'alice').propose(1, W.dave.address, ethers.parseEther('0.004'), 'Pay Dave', 'for testing'));
    let p = await dao.getProposal(1);
    assert.equal(await dao.votableSupply(1), T(180));
    assert.equal(await dao.state(1), 0n, 'Active');
    await Promise.all([
        send(as(dao, 'alice').castVote(1, 1)),
        send(as(dao, 'bob').castVote(1, 0))
    ]);
    await expectRevert(() => as(dao, 'alice').castVote(1, 1), 'AlreadyVoted');
    await expectRevert(() => as(dao, 'dave').castVote(1, 1), 'NoVotingPower');
    // 100 for, 50 against, 30 left: even if carol votes against, 100 > 80 -> decided early.
    assert.equal(await dao.state(1), 2n, 'Succeeded before the deadline');
    const daveBefore = await provider.getBalance(W.dave.address);
    await send(as(dao, 'eve').execute(1)); // anyone may execute in the community model
    assert.equal(await provider.getBalance(W.dave.address) - daveBefore, ethers.parseEther('0.004'));
    assert.equal(await dao.state(1), 3n, 'Executed');
    await expectRevert(() => as(dao, 'carol').castVote(1, 0), 'VotingClosed');
    await expectRevert(() => as(dao, 'eve').execute(1), 'NotSucceeded');

    // Proposal 2: snapshot. Alice moves her tokens after the proposal opens.
    await send(as(dao, 'carol').propose(0, ethers.ZeroAddress, 0, 'Signal', 'snapshot check'));
    await send(as(dao, 'alice').transfer(W.eve.address, T(100)));
    await expectRevert(() => as(dao, 'eve').castVote(2, 1), 'NoVotingPower');
    await send(as(dao, 'alice').castVote(2, 1)); // still has her snapshot weight
    p = await dao.getProposal(2);
    assert.equal(p.forVotes, T(100));
    const views = await dao.getProposals(1, 10, W.alice.address);
    assert.equal(views.length, 2);
    assert.equal(views[1].viewerVote, 2n, 'alice voted for');
    assert.equal(views[1].viewerWeight, T(100));

    // Proposal 3: quorum fails. Only carol (30 of 180 = 16.7%) votes; quorum is 20%.
    const r3 = await send(as(dao, 'bob').propose(0, ethers.ZeroAddress, 0, 'Low turnout', ''));
    await send(as(dao, 'carol').castVote(3, 1));
    p = await dao.getProposal(3);
    await waitForTimestamp(Number(p.deadline));
    await nextBlock();
    assert.equal(await dao.state(3), 1n, 'Defeated: quorum not reached');
    await expectRevert(() => as(dao, 'bob').execute(3), 'NotSucceeded');
    await expectRevert(() => as(dao, 'carol').castVote(3, 1), 'VotingClosed');
    assert.ok(r3.blockNumber > 0);

    // Proposal 4: mint 40 to dave; proposal 5: pay 25 treasury tokens to carol (run in parallel).
    await Promise.all([
        send(as(dao, 'eve').propose(2, W.dave.address, T(40), 'Mint for Dave', '')),
        send(as(dao, 'bob').propose(3, W.carol.address, T(25), 'Grant for Carol', ''))
    ]);
    // eve holds 100 now (from alice); snapshot is after the transfer.
    await Promise.all([
        send(as(dao, 'eve').castVote(4, 1)),
        send(as(dao, 'bob').castVote(5, 1))
    ]);
    await send(as(dao, 'eve').castVote(5, 1)); // one wallet, one transaction at a time
    await Promise.all([send(as(dao, 'eve').execute(4)), send(as(dao, 'bob').execute(5))]);
    assert.equal(await dao.balanceOf(W.dave.address), T(40));
    assert.equal(await dao.balanceOf(W.carol.address), T(55));
    assert.equal(await dao.balanceOf(addr), T(475));
    assert.equal(await dao.totalSupply(), T(720));

    // Treasury too small: proposal succeeds, execution waits for a deposit.
    await send(as(dao, 'eve').propose(1, W.bob.address, ethers.parseEther('0.02'), 'Too much', ''));
    await Promise.all([send(as(dao, 'eve').castVote(6, 1)), send(as(dao, 'carol').castVote(6, 1))]);
    await expectRevert(() => as(dao, 'eve').execute(6), 'TreasuryEthLow');
    assert.equal(await dao.state(6), 2n, 'still Succeeded after a failed execution');
    await send(W.admin.sendTransaction({ to: addr, value: ethers.parseEther('0.02') }));
    await send(as(dao, 'eve').execute(6));
    assert.equal(await dao.state(6), 3n);

    // Delegation: carol gives her 55 votes to eve.
    await send(as(dao, 'carol').delegate(W.eve.address));
    assert.equal(await dao.getVotes(W.eve.address), T(155));
    assert.equal(await dao.getVotes(W.carol.address), 0n);
    assert.equal(await dao.delegates(W.carol.address), W.eve.address);
    await send(as(dao, 'eve').propose(9, ethers.ZeroAddress, PERIOD + 5, 'Longer votes', ''));
    await expectRevert(() => as(dao, 'carol').castVote(7, 1), 'NoVotingPower');
    await send(as(dao, 'eve').castVote(7, 1));
    assert.equal((await dao.getProposal(7)).forVotes, T(155));

    // Rule-change proposals and the charter.
    await send(as(dao, 'eve').execute(7));
    assert.equal(await dao.votingPeriod(), BigInt(PERIOD + 5));
    await send(as(dao, 'eve').propose(11, ethers.ZeroAddress, 0, 'New charter', 'Every member reads proposals.'));
    await send(as(dao, 'eve').castVote(8, 1));
    await send(as(dao, 'eve').execute(8));
    assert.equal(await dao.charter(), 'Every member reads proposals.');
    await expectRevert(() => as(dao, 'eve').propose(8, ethers.ZeroAddress, 4000, 'too low', ''), 'BadApproval');
    await expectRevert(() => as(dao, 'eve').propose(11, ethers.ZeroAddress, 0, 'empty charter', ''), 'BadText');
    await expectRevert(() => as(dao, 'eve').propose(10, ethers.ZeroAddress, T(100000), 'lock proposals', ''), 'BadValue');

    // Founder powers: veto, mint, batch mint, then renounce.
    await send(as(dao, 'bob').propose(0, ethers.ZeroAddress, 0, 'To be vetoed', ''));
    await expectRevert(() => as(dao, 'carol').cancel(9), 'NotAllowed');
    await send(as(dao, 'admin').cancel(9));
    assert.equal(await dao.state(9), 4n, 'Canceled');
    await expectRevert(() => as(dao, 'bob').castVote(9, 1), 'VotingClosed');
    await expectRevert(() => as(dao, 'alice').mint(W.alice.address, T(1)), 'NotAdmin');
    await send(as(dao, 'admin').mintBatch([W.alice.address, W.bob.address], [T(5), T(7)]));
    assert.equal(await dao.balanceOf(W.alice.address), T(5));
    await send(as(dao, 'admin').setRules(3000, 6666, PERIOD, T(1)));
    assert.equal(await dao.approvalBps(), 6666n);
    await send(as(dao, 'admin').renounceAdmin());
    assert.equal(await dao.admin(), ethers.ZeroAddress);
    await expectRevert(() => as(dao, 'admin').mint(W.admin.address, T(1)), 'NotAdmin');
    assert.equal(await dao.canPropose(W.admin.address), false, 'no tokens and no longer founder');

    const holders = await dao.getHolders(0, 100);
    assert.deepEqual(new Set(holders.accounts), new Set([W.alice.address, W.bob.address, W.carol.address, W.dave.address, W.eve.address]));
});

test('board model: M-of-N multisig with signer changes', async () => {
    const cfg = baseConfig({
        model: 1,
        signers: [W.admin.address, W.alice.address, W.bob.address],
        threshold: 2
    });
    await expectRevert(() => deploy(W.admin, Object.assign({}, cfg, { threshold: 4 })), 'BadThreshold');
    await expectRevert(() => deploy(W.admin, baseConfig({ signers: [W.alice.address], threshold: 1 })), 'BoardDisabled');
    const dao = await deploy(W.admin, cfg, '0.01');
    const addr = await dao.getAddress();

    await expectRevert(() => as(dao, 'carol').propose(0, ethers.ZeroAddress, 0, 'x', ''), 'CannotPropose');
    await send(as(dao, 'alice').propose(1, W.dave.address, ethers.parseEther('0.002'), 'Pay Dave', ''));
    assert.equal(await dao.signatureCount(1), 1n, 'the proposer signs automatically');
    assert.equal(await dao.state(1), 2n, 'board proposals wait for signatures');
    await expectRevert(() => as(dao, 'bob').castVote(1, 1), 'VotingDisabled');
    await expectRevert(() => as(dao, 'eve').execute(1), 'NotEnoughSignatures');
    await expectRevert(() => as(dao, 'carol').sign(1), 'NotSigner');
    await expectRevert(() => as(dao, 'alice').sign(1), 'AlreadySigned');
    await send(as(dao, 'bob').sign(1));
    const before = await provider.getBalance(W.dave.address);
    await send(as(dao, 'eve').execute(1));
    assert.equal(await provider.getBalance(W.dave.address) - before, ethers.parseEther('0.002'));
    await expectRevert(() => as(dao, 'admin').sign(1), 'AlreadyFinalized');

    // Unsign.
    await send(as(dao, 'bob').propose(0, ethers.ZeroAddress, 0, 'Draft', ''));
    await send(as(dao, 'bob').unsign(2));
    assert.equal(await dao.signatureCount(2), 0n);
    await expectRevert(() => as(dao, 'bob').unsign(2), 'NotSignedYet');

    // Add carol (needs 2 signatures), then raise the threshold to 3.
    await send(as(dao, 'admin').propose(4, W.carol.address, 0, 'Add Carol', ''));
    await send(as(dao, 'alice').sign(3));
    await send(as(dao, 'bob').execute(3));
    assert.equal(await dao.isSigner(W.carol.address), true);
    await send(as(dao, 'carol').propose(6, ethers.ZeroAddress, 3, '3 of 4', ''));
    await send(as(dao, 'bob').sign(4));
    await send(as(dao, 'bob').execute(4));
    assert.equal(await dao.threshold(), 3n);

    // A removed signer's signature stops counting; removing below M lowers M.
    await send(as(dao, 'bob').propose(5, W.alice.address, 0, 'Remove Alice', ''));
    await Promise.all([send(as(dao, 'alice').sign(5)), send(as(dao, 'carol').sign(5))]);
    await send(as(dao, 'admin').propose(0, ethers.ZeroAddress, 0, 'Signed by Alice', ''));
    await send(as(dao, 'alice').sign(6));
    assert.equal(await dao.signatureCount(6), 2n);
    await send(as(dao, 'eve').execute(5));
    assert.equal(await dao.isSigner(W.alice.address), false);
    assert.equal(await dao.signatureCount(6), 1n, 'alice no longer counts');
    assert.equal(await dao.threshold(), 3n);
    assert.deepEqual(new Set(await dao.getSigners()), new Set([W.admin.address, W.bob.address, W.carol.address]));

    // Founder can shape the board during setup; the last signer cannot be removed.
    await send(as(dao, 'admin').removeSigner(W.carol.address));
    assert.equal(await dao.threshold(), 2n, 'threshold follows the board size');
    await send(as(dao, 'admin').removeSigner(W.bob.address));
    await expectRevert(() => as(dao, 'admin').removeSigner(W.admin.address), 'LastSigner');
    await expectRevert(() => as(dao, 'admin').setThreshold(2), 'BadThreshold');
    assert.ok(addr);
});

test('hybrid model: general assembly votes, board of directors signs', async () => {
    const cfg = baseConfig({
        model: 2,
        holders: [W.alice.address, W.bob.address],
        amounts: [T(60), T(40)],
        signers: [W.admin.address, W.carol.address, W.dave.address],
        threshold: 2,
        quorumBps: 2500,
        proposalThreshold: T(1)
    });
    const dao = await deploy(W.admin, cfg, '0.01');

    await send(as(dao, 'alice').propose(1, W.eve.address, ethers.parseEther('0.003'), 'Dividend', ''));
    assert.equal(await dao.signatureCount(1), 0n, 'a shareholder proposal starts unsigned');
    await send(as(dao, 'carol').sign(1)); // the board may sign while the vote is open
    await expectRevert(() => as(dao, 'eve').execute(1), 'NotSucceeded');
    await send(as(dao, 'alice').castVote(1, 1)); // 60 of 100 -> decided early
    assert.equal(await dao.state(1), 2n);
    await expectRevert(() => as(dao, 'eve').execute(1), 'NotEnoughSignatures');
    await send(as(dao, 'dave').sign(1));
    const before = await provider.getBalance(W.eve.address);
    await send(as(dao, 'bob').execute(1));
    assert.equal(await provider.getBalance(W.eve.address) - before, ethers.parseEther('0.003'));

    // A board member proposes (signs at once); the assembly rejects it.
    await send(as(dao, 'dave').propose(0, ethers.ZeroAddress, 0, 'Board idea', ''));
    assert.equal(await dao.signatureCount(2), 1n);
    await Promise.all([send(as(dao, 'alice').castVote(2, 0)), send(as(dao, 'bob').castVote(2, 1))]);
    const p = await dao.getProposal(2);
    await waitForTimestamp(Number(p.deadline));
    await nextBlock();
    assert.equal(await dao.state(2), 1n, 'Defeated: 40 for, 60 against');
    await expectRevert(() => as(dao, 'carol').sign(2), 'ProposalDefeated');
    await expectRevert(() => as(dao, 'eve').castVote(2, 1), 'VotingClosed');
});

test('one member one vote, non-transferable membership', async () => {
    const cfg = baseConfig({
        oneMemberOneVote: true,
        transferable: false,
        holders: [W.alice.address, W.bob.address, W.carol.address],
        amounts: [T(100), T(1), T(1)],
        quorumBps: 5000,
        proposalThreshold: T(1)
    });
    const dao = await deploy(W.admin, cfg);
    await expectRevert(() => as(dao, 'alice').transfer(W.eve.address, T(1)), 'NonTransferable');
    await expectRevert(() => as(dao, 'alice').delegate(W.bob.address), 'DelegationDisabled');
    await send(as(dao, 'alice').approve(W.bob.address, T(5)));
    await expectRevert(() => as(dao, 'bob').transferFrom(W.alice.address, W.bob.address, T(1)), 'NonTransferable');

    await send(as(dao, 'alice').propose(0, ethers.ZeroAddress, 0, 'Buy a tractor', ''));
    assert.equal(await dao.votableSupply(1), 3n, 'three members');
    await Promise.all([
        send(as(dao, 'alice').castVote(1, 1)),
        send(as(dao, 'bob').castVote(1, 0)),
        send(as(dao, 'carol').castVote(1, 0))
    ]);
    const p = await dao.getProposal(1);
    assert.equal(p.forVotes, 1n, '100 tokens still weigh one vote');
    assert.equal(p.againstVotes, 2n);
    assert.equal(await dao.state(1), 0n, 'cannot pass any more, but stays Active until the deadline');
    await waitForTimestamp(Number(p.deadline));
    await nextBlock();
    assert.equal(await dao.state(1), 1n);

    await send(as(dao, 'admin').mint(W.eve.address, T(1)));
    assert.equal((await dao.info()).holderCount, 4n);
    await expectRevert(() => as(dao, 'dave').castVote(1, 1), 'VotingClosed');
    await expectRevert(() => as(dao, 'dave').castVote(9, 1), 'UnknownProposal');
});

test('open membership: join once, founder opens and closes it', async () => {
    const dao = await deploy(W.admin, baseConfig({ joinAmount: T(100), proposalThreshold: T(1) }));
    assert.equal((await dao.info()).joinAmount, T(100));
    const r = await send(as(dao, 'alice').join());
    const joined = r.logs.map((l) => { try { return dao.interface.parseLog(l); } catch (_) { return null; } })
        .find((e) => e && e.name === 'Joined');
    assert.ok(joined, 'Joined event');
    assert.equal(joined.args.amount, T(100));
    assert.equal(await dao.balanceOf(W.alice.address), T(100));
    assert.equal(await dao.getVotes(W.alice.address), T(100), 'votes for itself without delegating');
    assert.equal(await dao.hasJoined(W.alice.address), true);
    await expectRevert(() => as(dao, 'alice').join(), 'AlreadyJoined');
    assert.equal(await dao.canPropose(W.alice.address), true);

    await expectRevert(() => as(dao, 'alice').setJoinAmount(0), 'NotAdmin');
    await send(as(dao, 'admin').setJoinAmount(0));
    await expectRevert(() => as(dao, 'bob').join(), 'JoinClosed');
    await send(as(dao, 'admin').setJoinAmount(T(5)));
    await send(as(dao, 'bob').join());
    assert.equal(await dao.balanceOf(W.bob.address), T(5));
    assert.equal((await dao.info()).holderCount, 2n);
});

test('constructor validation', async () => {
    await expectRevert(() => deploy(W.admin, baseConfig({ tokenSymbol: 'TWELVECHARSX' })), 'BadText');
    await expectRevert(() => deploy(W.admin, baseConfig({ approvalBps: 4000 })), 'BadApproval');
    await expectRevert(() => deploy(W.admin, baseConfig({ votingPeriod: 59 })), 'BadPeriod');
    await expectRevert(() => deploy(W.admin, baseConfig({ oneMemberOneVote: true, transferable: true })), 'TransferableMembers');
    await expectRevert(() => deploy(W.admin, baseConfig({ model: 3 })), 'BadModel');
    await expectRevert(() => deploy(W.admin, baseConfig({ holders: [W.alice.address], amounts: [] })), 'LengthMismatch');
    await expectRevert(() => deploy(W.admin, baseConfig({ model: 1, signers: [W.alice.address, W.alice.address], threshold: 1 })), 'AlreadySigner');
});
