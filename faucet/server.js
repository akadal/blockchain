const express = require('express');
const { ethers } = require('ethers');
const fs = require('fs');
const path = require('path');
const usdtArtifact = require('./contracts/AkadalUSDT.json');
const { createLimiter, envInt } = require('./limits');

const app = express();
// Behind Coolify's reverse proxy the client address arrives in X-Forwarded-For;
// trust exactly one hop so a client-supplied header cannot spoof it.
// Set TRUST_PROXY_HOPS=2 if a CDN is ever put in front of Coolify.
const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS);
app.set('trust proxy', Number.isInteger(trustProxyHops) && trustProxyHops >= 0 ? trustProxyHops : 1);
app.use(express.json({ limit: '2kb' }));
app.use(express.static('public'));

// Configuration from ENV
const RPC_URL = process.env.RPC_URL || 'http://geth:8545';
const PORT = process.env.PORT || 3000;
const CHAIN_ID = parseInt(process.env.CHAIN_ID || '1337');
const EXPLORER_URL = process.env.EXPLORER_URL || "https://explorer.blockchain.akadal.tr";
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const USDT_STATE_FILE = process.env.USDT_STATE_FILE || path.join(DATA_DIR, 'usdt-token.json');
// The ETH amount is fixed server-side; a client-supplied `amount` is ignored.
const ETH_FAUCET_AMOUNT = process.env.FAUCET_ETH_AMOUNT || '1';
const USDT_FAUCET_AMOUNT = '1000';
const USDT_DECIMALS = 6;
const USDT_SYMBOL = 'USDT';


// Setup Provider and Signer
let provider;
let signer;
let usdtContract;
let usdtSetupPromise;

let usdtState = {
    status: 'initializing',
    address: null,
    symbol: USDT_SYMBOL,
    decimals: USDT_DECIMALS,
    faucetAmount: USDT_FAUCET_AMOUNT,
    error: null
};

function ensureDataDir() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readSavedUsdtState() {
    try {
        if (!fs.existsSync(USDT_STATE_FILE)) return null;

        const state = JSON.parse(fs.readFileSync(USDT_STATE_FILE, 'utf8'));
        if (!state.address || !ethers.isAddress(state.address)) {
            console.warn(`Ignoring invalid USDT state file at ${USDT_STATE_FILE}`);
            return null;
        }

        return state;
    } catch (error) {
        console.warn(`Could not read USDT state file: ${error.message}`);
        return null;
    }
}

function writeUsdtState(nextState) {
    ensureDataDir();
    const tempFile = `${USDT_STATE_FILE}.tmp`;
    fs.writeFileSync(tempFile, `${JSON.stringify(nextState, null, 2)}\n`);
    fs.renameSync(tempFile, USDT_STATE_FILE);
}

async function getSignerAddress() {
    if (!signer) return null;
    return signer.getAddress();
}

async function validateUsdtContract(address) {
    const code = await provider.getCode(address);
    if (!code || code === '0x') {
        throw new Error(`No contract code found at saved USDT address ${address}`);
    }

    const contract = new ethers.Contract(address, usdtArtifact.abi, signer);
    const [name, symbol, decimals, owner, faucetAddress] = await Promise.all([
        contract.name(),
        contract.symbol(),
        contract.decimals(),
        contract.owner(),
        getSignerAddress()
    ]);

    if (symbol !== USDT_SYMBOL || Number(decimals) !== USDT_DECIMALS) {
        throw new Error(`Saved contract metadata mismatch: ${symbol}/${decimals}`);
    }

    if (owner.toLowerCase() !== faucetAddress.toLowerCase()) {
        throw new Error(`Saved USDT owner ${owner} does not match faucet ${faucetAddress}`);
    }

    return { contract, metadata: { name, symbol, decimals: Number(decimals), owner } };
}

async function deployUsdtContract() {
    console.log('USDT state missing or invalid. Deploying Akadal Test USDT...');
    usdtState = {
        ...usdtState,
        status: 'deploying',
        error: null
    };

    const factory = new ethers.ContractFactory(usdtArtifact.abi, usdtArtifact.bytecode, signer);
    const contract = await factory.deploy();
    const deploymentTx = contract.deploymentTransaction();
    console.log(`USDT deployment transaction: ${deploymentTx.hash}`);

    await contract.waitForDeployment();
    const address = await contract.getAddress();
    const { metadata } = await validateUsdtContract(address);
    const network = await provider.getNetwork();
    const faucetAddress = await getSignerAddress();

    const nextState = {
        status: 'ready',
        address,
        name: metadata.name,
        symbol: metadata.symbol,
        decimals: metadata.decimals,
        owner: metadata.owner,
        faucetAddress,
        faucetAmount: USDT_FAUCET_AMOUNT,
        chainId: network.chainId.toString(),
        deployTxHash: deploymentTx.hash,
        deployedAt: new Date().toISOString(),
        error: null
    };

    writeUsdtState(nextState);
    usdtState = nextState;
    usdtContract = contract;

    console.log(`USDT contract ready at ${address}`);
    return contract;
}

async function ensureUsdtContract() {
    if (!provider || !signer) {
        throw new Error('Faucet signer is not ready');
    }

    if (usdtContract) return usdtContract;

    usdtState = {
        ...usdtState,
        status: 'checking',
        error: null
    };

    const savedState = readSavedUsdtState();
    if (savedState) {
        try {
            const { contract, metadata } = await validateUsdtContract(savedState.address);
            usdtContract = contract;
            usdtState = {
                ...savedState,
                status: 'ready',
                name: metadata.name,
                symbol: metadata.symbol,
                decimals: metadata.decimals,
                owner: metadata.owner,
                faucetAmount: USDT_FAUCET_AMOUNT,
                error: null
            };
            writeUsdtState(usdtState);
            console.log(`Using saved USDT contract at ${savedState.address}`);
            return contract;
        } catch (error) {
            console.warn(`Saved USDT contract cannot be used: ${error.message}`);
        }
    }

    return deployUsdtContract();
}

function startUsdtSetup() {
    if (usdtSetupPromise) return usdtSetupPromise;

    usdtSetupPromise = ensureUsdtContract()
        .catch((error) => {
            usdtState = {
                ...usdtState,
                status: 'error',
                error: error.message
            };
            console.error('USDT setup failed:', error);
            setTimeout(() => {
                usdtSetupPromise = null;
                startUsdtSetup().catch(() => { });
            }, 10000);
            throw error;
        })
        .finally(() => {
            if (usdtState.status !== 'ready') {
                usdtSetupPromise = null;
            }
        });

    return usdtSetupPromise;
}

function createSigner() {
    const privateKey = process.env.PRIVATE_KEY;
    if (privateKey) {
        const normalizedKey = privateKey.startsWith('0x') ? privateKey : `0x${privateKey}`;
        return new ethers.NonceManager(new ethers.Wallet(normalizedKey, provider));
    }

    return provider.getSigner().then((jsonRpcSigner) => new ethers.NonceManager(jsonRpcSigner));
}

// Every payout goes through sendFromFaucet, one at a time.
//
// NonceManager caches the next nonce and never resyncs on its own. One dropped
// transaction and the cache runs ahead of the chain: everything the faucet sends
// afterwards sits in the queued pool behind a gap that nothing clears. When the
// gap is finally filled the chain overtakes the cache and every request fails
// with "nonce too low" instead. The faucet died both ways on 2026-10-13, first
// with fourteen payouts stuck, then refusing every request until restart.
//
// Two rules fix it. Serialize, so two requests can never take the same nonce.
// Resync before each send and once more after a nonce error, so a cache that has
// drifted is corrected by the next request instead of by a restart.
//
// Third rule [2026-10-20]: the resync must not go backwards. Geth adds a freshly
// sent transaction to the pool's pending count asynchronously, so a payout that
// starts ~200 ms after the previous one reads the old "pending" nonce and fails
// with "replacement transaction underpriced" (4 of 10 back-to-back requests in a
// live test). The faucet remembers the last nonce it used and, for a short window,
// never goes below it. The window is short so a dropped transaction cannot leave a
// permanent gap: after it the chain is trusted again.
let sendQueue = Promise.resolve();
let lastNonce = -1;
let lastNonceAt = 0;
const NONCE_FLOOR_MS = 30 * 1000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isNonceError(error) {
    const text = [error && error.code, error && error.shortMessage, error && error.message]
        .filter(Boolean).join(' ').toLowerCase();
    return text.includes('nonce') || text.includes('replacement');
}

async function resyncNonce() {
    if (!signer || typeof signer.reset !== 'function') return;
    signer.reset();
    if (typeof signer.getNonce !== 'function' || typeof signer.increment !== 'function') return;
    const chain = await signer.getNonce('pending');
    if (lastNonce >= 0 && Date.now() - lastNonceAt < NONCE_FLOOR_MS) {
        for (let n = chain; n <= lastNonce; n += 1) signer.increment();
    }
}

async function sendFromFaucet(send) {
    const run = sendQueue.then(async () => {
        for (let attempt = 0; attempt < 4; attempt += 1) {
            try {
                await resyncNonce();
                const tx = await send();
                if (tx && typeof tx.nonce === 'number') {
                    lastNonce = Math.max(lastNonce, tx.nonce);
                    lastNonceAt = Date.now();
                }
                return tx;
            } catch (error) {
                if (attempt < 3 && isNonceError(error)) {
                    console.warn(`Nonce out of sync (attempt ${attempt + 1}), resyncing:`, error.shortMessage || error.message);
                    await sleep(400 * (attempt + 1));
                    continue;
                }
                throw error;
            }
        }
    });
    sendQueue = run.then(() => undefined, () => undefined);
    return run;
}

function validateRecipient(address) {
    return typeof address === 'string' && ethers.isAddress(address);
}

const ADDRESS_MAX_REQUESTS = envInt('FAUCET_ADDRESS_MAX_REQUESTS', 10);
const limiter = createLimiter();
setInterval(() => limiter.sweep(), 10 * 60 * 1000).unref();

function rejectIfLimited(asset, address, req, res) {
    const hit = limiter.check(asset, address, req.ip);
    if (!hit) return false;

    const message = hit.reason === 'address'
        // The address limit is a budget, not a cooldown; saying "recently" sent
        // students looking for a wait that is not what is happening.
        ? `This address has used all ${ADDRESS_MAX_REQUESTS} ${asset} requests for this hour. Try again in ${Math.ceil(hit.retryAfterSeconds / 60)} min.`
        : `Too many faucet requests from your network. Try again in ${Math.ceil(hit.retryAfterSeconds / 60)} min.`;
    res.set('Retry-After', String(hit.retryAfterSeconds));
    res.status(429).json({ error: message, retryAfterSeconds: hit.retryAfterSeconds });
    return true;
}

const connect = async () => {
    try {
        provider = new ethers.JsonRpcProvider(RPC_URL);
        const network = await provider.getNetwork();
        console.log(`Connected to network: ${network.name} (chainId: ${network.chainId})`);
        if (Number(network.chainId) !== CHAIN_ID) {
            console.warn(`Configured CHAIN_ID=${CHAIN_ID}, connected chainId=${network.chainId}`);
        }

        signer = await createSigner();
        const address = await signer.getAddress();

        console.log(`Faucet Wallet Address (Node Account): ${address}`);
        const balance = await provider.getBalance(address);
        console.log(`Faucet Balance: ${ethers.formatEther(balance)} ETH`);
        startUsdtSetup().catch(() => { });
    } catch (e) {
        console.error("Connection error, retrying in 5s...", e);
        setTimeout(connect, 5000);
    }
};

connect();

// API Endpoints
app.post('/fund', async (req, res) => {
    if (!signer) return res.status(503).json({ error: "Faucet not ready" });

    const { address } = req.body || {};

    if (!validateRecipient(address)) {
        return res.status(400).json({ error: "Invalid address" });
    }
    if (rejectIfLimited('ETH', address, req, res)) return;

    const ethAmount = ETH_FAUCET_AMOUNT;

    try {
        const tx = await sendFromFaucet(() => signer.sendTransaction({
            to: address,
            value: ethers.parseEther(ethAmount)
        }));
        console.log(`Sent ${ethAmount} ETH to ${address}. Tx: ${tx.hash}`);

        res.json({ success: true, txHash: tx.hash, amount: ethAmount, asset: 'ETH', explorerUrl: EXPLORER_URL });
    } catch (error) {
        console.error("Transaction failed:", error);
        limiter.release('ETH', address, req.ip);
        res.status(500).json({ error: error.message });
    }
});

app.post('/fund-usdt', async (req, res) => {
    if (!signer) return res.status(503).json({ error: "Faucet not ready" });

    const { address } = req.body || {};

    if (!validateRecipient(address)) {
        return res.status(400).json({ error: "Invalid address" });
    }
    if (rejectIfLimited('USDT', address, req, res)) return;

    try {
        if (!usdtContract) {
            await startUsdtSetup();
        }

        const tokenAmount = ethers.parseUnits(USDT_FAUCET_AMOUNT, USDT_DECIMALS);
        const tx = await sendFromFaucet(() => usdtContract.mint(address, tokenAmount));
        console.log(`Minted ${USDT_FAUCET_AMOUNT} USDT to ${address}. Tx: ${tx.hash}`);

        res.json({
            success: true,
            txHash: tx.hash,
            amount: USDT_FAUCET_AMOUNT,
            asset: USDT_SYMBOL,
            tokenAddress: usdtState.address,
            explorerUrl: EXPLORER_URL
        });
    } catch (error) {
        console.error("USDT faucet failed:", error);
        limiter.release('USDT', address, req.ip);
        res.status(500).json({ error: error.message });
    }
});

app.get('/token/usdt', async (req, res) => {
    if (signer && !usdtContract && !usdtSetupPromise) {
        startUsdtSetup().catch(() => { });
    }

    res.json({
        ready: usdtState.status === 'ready',
        status: usdtState.status,
        address: usdtState.address,
        name: usdtState.name || 'Akadal Test USDT',
        symbol: USDT_SYMBOL,
        decimals: USDT_DECIMALS,
        faucetAmount: USDT_FAUCET_AMOUNT,
        explorerUrl: EXPLORER_URL,
        error: usdtState.error || null
    });
});

app.get('/health', async (req, res) => {
    let address = null;
    if (signer) {
        try { address = await signer.getAddress(); } catch { }
    }
    // Nonce drift is what kills this faucet, and it is invisible from outside:
    // requests just start failing. Surfacing it here makes it checkable.
    let nonce = null;
    if (address && provider) {
        try {
            const mined = await provider.getTransactionCount(address, 'latest');
            const pending = await provider.getTransactionCount(address, 'pending');
            nonce = { mined, pending, queuedBehindGap: pending === mined ? null : undefined };
        } catch { }
    }
    res.json({
        status: signer ? 'ok' : 'initializing',
        address: address,
        nonce: nonce,
        usdt: {
            status: usdtState.status,
            address: usdtState.address,
            symbol: USDT_SYMBOL,
            decimals: USDT_DECIMALS,
            faucetAmount: USDT_FAUCET_AMOUNT,
            error: usdtState.error || null
        }
    });
});

app.listen(PORT, () => {
    console.log(`Faucet running on port ${PORT}`);
});
