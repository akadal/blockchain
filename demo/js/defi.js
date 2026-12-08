/* ========================================
   Section 14: DeFi simulator (the on-chain DeFi Studio is js/defi-studio.js)
   ======================================== */

// Global DeFi State
var defi = {
    initialized: false,
    mode: 'simulated', // 'simulated' or 'studio' (js/defi-studio.js)

    // --- Simulated State ---
    tokenA: { name: 'ETH', symbol: 'ETH' },
    tokenB: { name: 'DAI', symbol: 'DAI' },
    pool: { reserveA: 0, reserveB: 0, k: 0, feeRate: 0.003, totalLP: 0, feesEarnedA: 0, feesEarnedB: 0, totalVolume: 0 },
    user: { balA: 10, balB: 10000, lpTokens: 0, stakedLP: 0, farmReward: 0, farmStakedAt: 0 },
    lending: { deposited: 0, borrowed: 0, collateralRatio: 150, interestRate: 5, depositAPY: 3 },
    farm: { rewardToken: 'FARM', rewardRate: 50, totalStaked: 0 },
    priceHistory: [],
    swapHistory: [],
    eventLog: [],

};

// ==========================================
// INIT & MODE SWITCH
// ==========================================

function initDeFi() {
    if (defi.initialized) return;
    defi.initialized = true;

    // Init Simulated
    defi.pool.reserveA = 100;
    defi.pool.reserveB = 100000;
    defi.pool.k = defi.pool.reserveA * defi.pool.reserveB;
    defi.pool.totalLP = Math.sqrt(defi.pool.reserveA * defi.pool.reserveB);
    defi.priceHistory = [{ time: Date.now(), price: defi.pool.reserveB / defi.pool.reserveA }];

    var mode = 'studio';
    try {
        var saved = localStorage.getItem('defi-mode');
        if (saved === 'simulated' || saved === 'studio') mode = saved;
    } catch (e) { /* private mode */ }
    if (/(?:^#|[#&])defi=0x/i.test(location.hash || '')) mode = 'studio';
    window.setDefiMode(mode);
}

// Two exclusive modes: the in-browser simulator or the on-chain DeFi Studio.
// The last choice is remembered per browser.
window.setDefiMode = function(mode) {
    mode = mode === 'simulated' ? 'simulated' : 'studio';
    defi.mode = mode;
    try { localStorage.setItem('defi-mode', mode); } catch (e) { /* private mode */ }
    document.getElementById('defiModeSimulated').classList.toggle('active', mode === 'simulated');
    document.getElementById('defiModeStudio').classList.toggle('active', mode === 'studio');
    document.getElementById('defiSimulatedContainer').style.display = mode === 'simulated' ? 'block' : 'none';
    document.getElementById('defiStudioContainer').style.display = mode === 'studio' ? 'block' : 'none';
    if (mode === 'simulated') updateDefiUI();
    else if (window.DefiStudio) window.DefiStudio.show();
};


// ==========================================
// SIMULATED: AMM SWAP
// ==========================================

window.defiSwap = function() {
    var direction = document.getElementById('defiSwapDir').value;
    var amount = parseFloat(document.getElementById('defiSwapAmount').value);
    if (!amount || amount <= 0) { showToast('Enter amount to swap'); return; }

    var p = defi.pool;
    if (direction === 'AtoB') {
        if (defi.user.balA < amount) { showToast('Insufficient ' + defi.tokenA.symbol); return; }
        var fee = amount * p.feeRate;
        var amountIn = amount - fee;
        var newReserveA = p.reserveA + amountIn;
        var newReserveB = p.k / newReserveA;
        var amountOut = p.reserveB - newReserveB;

        defi.user.balA -= amount;
        defi.user.balB += amountOut;
        p.reserveA = newReserveA;
        p.reserveB = newReserveB;
        p.feesEarnedA += fee;
        p.totalVolume += amount;

        var rate = (amountOut / amount).toFixed(2);
        defiLog('swap', 'Swapped ' + fmtD(amount) + ' ' + defi.tokenA.symbol + ' → ' + fmtD(amountOut) + ' ' + defi.tokenB.symbol + ' (rate: 1:' + rate + ')');
    } else {
        if (defi.user.balB < amount) { showToast('Insufficient ' + defi.tokenB.symbol); return; }
        var fee = amount * p.feeRate;
        var amountIn = amount - fee;
        var newReserveB = p.reserveB + amountIn;
        var newReserveA = p.k / newReserveB;
        var amountOut = p.reserveA - newReserveA;

        defi.user.balB -= amount;
        defi.user.balA += amountOut;
        p.reserveB = newReserveB;
        p.reserveA = newReserveA;
        p.feesEarnedB += fee;
        p.totalVolume += amount;

        var rate = (amountOut / amount).toFixed(6);
        defiLog('swap', 'Swapped ' + fmtD(amount) + ' ' + defi.tokenB.symbol + ' → ' + fmtD(amountOut) + ' ' + defi.tokenA.symbol + ' (rate: ' + rate + ')');
    }

    var price = p.reserveB / p.reserveA;
    defi.priceHistory.push({ time: Date.now(), price: price });
    if (defi.priceHistory.length > 100) defi.priceHistory.shift();

    document.getElementById('defiSwapAmount').value = '';
    updateDefiUI();
    drawDefiChart();
    showToast('Swap completed!');
};

window.defiCalcPreview = function() {
    var direction = document.getElementById('defiSwapDir').value;
    var amount = parseFloat(document.getElementById('defiSwapAmount').value) || 0;
    var preview = document.getElementById('defiSwapPreview');
    if (!amount || amount <= 0) { preview.textContent = '—'; return; }

    var p = defi.pool;
    if (direction === 'AtoB') {
        var fee = amount * p.feeRate;
        var amountIn = amount - fee;
        var newReserveA = p.reserveA + amountIn;
        var output = p.reserveB - (p.k / newReserveA);
        var impact = ((amount / p.reserveA) * 100).toFixed(2);
        preview.innerHTML = '≈ ' + fmtD(output) + ' ' + defi.tokenB.symbol + ' <span style="color:var(--text-muted);font-size:11px;">(fee: ' + fmtD(fee) + ', impact: ' + impact + '%)</span>';
    } else {
        var fee = amount * p.feeRate;
        var amountIn = amount - fee;
        var newReserveB = p.reserveB + amountIn;
        var output = p.reserveA - (p.k / newReserveB);
        var impact = ((amount / p.reserveB) * 100).toFixed(2);
        preview.innerHTML = '≈ ' + fmtD(output) + ' ' + defi.tokenA.symbol + ' <span style="color:var(--text-muted);font-size:11px;">(fee: ' + fmtD(fee) + ', impact: ' + impact + '%)</span>';
    }
};

// ==========================================
// SIMULATED: LIQUIDITY
// ==========================================

window.defiAddLiquidity = function() {
    var amtA = parseFloat(document.getElementById('defiLiqA').value);
    if (!amtA || amtA <= 0) { showToast('Enter ' + defi.tokenA.symbol + ' amount'); return; }

    var p = defi.pool;
    var ratio = p.reserveB / p.reserveA;
    var amtB = amtA * ratio;

    if (defi.user.balA < amtA) { showToast('Insufficient ' + defi.tokenA.symbol); return; }
    if (defi.user.balB < amtB) { showToast('Insufficient ' + defi.tokenB.symbol + ' (need ' + fmtD(amtB) + ')'); return; }

    var lpMinted = (amtA / p.reserveA) * p.totalLP;

    defi.user.balA -= amtA;
    defi.user.balB -= amtB;
    p.reserveA += amtA;
    p.reserveB += amtB;
    p.k = p.reserveA * p.reserveB;
    p.totalLP += lpMinted;
    defi.user.lpTokens += lpMinted;

    defiLog('liquidity', 'Added liquidity: ' + fmtD(amtA) + ' ' + defi.tokenA.symbol + ' + ' + fmtD(amtB) + ' ' + defi.tokenB.symbol + ' → ' + fmtD(lpMinted) + ' LP');
    document.getElementById('defiLiqA').value = '';
    updateDefiUI();
    showToast('Liquidity added!');
};

window.defiRemoveLiquidity = function() {
    var lpAmt = parseFloat(document.getElementById('defiRemoveLP').value);
    if (!lpAmt || lpAmt <= 0) { showToast('Enter LP amount'); return; }
    if (defi.user.lpTokens < lpAmt) { showToast('Insufficient LP tokens'); return; }

    var p = defi.pool;
    var share = lpAmt / p.totalLP;
    var outA = p.reserveA * share;
    var outB = p.reserveB * share;

    defi.user.lpTokens -= lpAmt;
    defi.user.balA += outA;
    defi.user.balB += outB;
    p.reserveA -= outA;
    p.reserveB -= outB;
    p.totalLP -= lpAmt;
    p.k = p.reserveA * p.reserveB;

    defiLog('liquidity', 'Removed ' + fmtD(lpAmt) + ' LP → ' + fmtD(outA) + ' ' + defi.tokenA.symbol + ' + ' + fmtD(outB) + ' ' + defi.tokenB.symbol);
    document.getElementById('defiRemoveLP').value = '';
    updateDefiUI();
    showToast('Liquidity removed!');
};

// ==========================================
// SIMULATED: LENDING / YIELD FARMING (UNCHANGED)
// ==========================================

window.defiDeposit = function() {
    var amount = parseFloat(document.getElementById('defiDepositAmt').value);
    if (!amount || amount <= 0) { showToast('Enter deposit amount'); return; }
    if (defi.user.balB < amount) { showToast('Insufficient ' + defi.tokenB.symbol); return; }
    defi.user.balB -= amount;
    defi.lending.deposited += amount;
    defiLog('lend', 'Deposited ' + fmtD(amount) + ' ' + defi.tokenB.symbol + ' as collateral');
    document.getElementById('defiDepositAmt').value = '';
    updateDefiUI();
    showToast('Deposited!');
};

window.defiBorrow = function() {
    var amount = parseFloat(document.getElementById('defiBorrowAmt').value);
    if (!amount || amount <= 0) { showToast('Enter borrow amount'); return; }
    var maxBorrow = (defi.lending.deposited / (defi.lending.collateralRatio / 100)) - defi.lending.borrowed;
    if (amount > maxBorrow) { showToast('Max borrow: ' + fmtD(maxBorrow) + ' ' + defi.tokenB.symbol + ' (need ' + defi.lending.collateralRatio + '% collateral)'); return; }
    defi.lending.borrowed += amount;
    defi.user.balB += amount;
    defiLog('borrow', 'Borrowed ' + fmtD(amount) + ' ' + defi.tokenB.symbol + ' at ' + defi.lending.interestRate + '% APR');
    document.getElementById('defiBorrowAmt').value = '';
    updateDefiUI();
    showToast('Borrowed!');
};

window.defiRepay = function() {
    var amount = parseFloat(document.getElementById('defiRepayAmt').value);
    if (!amount || amount <= 0) { showToast('Enter repay amount'); return; }
    if (amount > defi.lending.borrowed) amount = defi.lending.borrowed;
    if (defi.user.balB < amount) { showToast('Insufficient balance'); return; }
    defi.user.balB -= amount;
    defi.lending.borrowed -= amount;
    defiLog('repay', 'Repaid ' + fmtD(amount) + ' ' + defi.tokenB.symbol);
    document.getElementById('defiRepayAmt').value = '';
    updateDefiUI();
    showToast('Repaid!');
};

window.defiWithdrawCollateral = function() {
    var minCollateral = defi.lending.borrowed * (defi.lending.collateralRatio / 100);
    var withdrawable = defi.lending.deposited - minCollateral;
    if (withdrawable <= 0) { showToast('Cannot withdraw — collateral locked'); return; }
    defi.lending.deposited -= withdrawable;
    defi.user.balB += withdrawable;
    defiLog('withdraw', 'Withdrew ' + fmtD(withdrawable) + ' ' + defi.tokenB.symbol + ' collateral');
    updateDefiUI();
    showToast('Collateral withdrawn!');
};

window.defiFarmStake = function() {
    var amount = parseFloat(document.getElementById('defiFarmAmt').value);
    if (!amount || amount <= 0) { showToast('Enter LP amount to stake'); return; }
    if (defi.user.lpTokens < amount) { showToast('Insufficient LP tokens'); return; }
    defiFarmHarvestInternal();
    defi.user.lpTokens -= amount;
    defi.user.stakedLP += amount;
    defi.farm.totalStaked += amount;
    defi.user.farmStakedAt = Date.now();
    defiLog('farm', 'Staked ' + fmtD(amount) + ' LP tokens in yield farm');
    document.getElementById('defiFarmAmt').value = '';
    updateDefiUI();
    showToast('LP tokens staked in farm!');
};

window.defiFarmUnstake = function() {
    if (defi.user.stakedLP <= 0) { showToast('Nothing staked'); return; }
    defiFarmHarvestInternal();
    var amount = defi.user.stakedLP;
    defi.user.lpTokens += amount;
    defi.farm.totalStaked -= amount;
    defi.user.stakedLP = 0;
    defi.user.farmStakedAt = 0;
    defiLog('farm', 'Unstaked ' + fmtD(amount) + ' LP from farm + claimed rewards');
    updateDefiUI();
    showToast('Unstaked from farm!');
};

function defiFarmHarvestInternal() {
    if (defi.user.stakedLP <= 0 || defi.user.farmStakedAt <= 0) return;
    var elapsed = (Date.now() - defi.user.farmStakedAt) / 1000;
    var reward = (defi.user.stakedLP / Math.max(defi.farm.totalStaked, 1)) * defi.farm.rewardRate * (elapsed / 365);
    defi.user.farmReward += reward;
    defi.user.farmStakedAt = Date.now();
}

window.defiFarmHarvest = function() {
    defiFarmHarvestInternal();
    var reward = defi.user.farmReward;
    if (reward <= 0.01) { showToast('No rewards to harvest'); return; }
    defi.user.farmReward = 0;
    defiLog('harvest', 'Harvested ' + fmtD(reward) + ' ' + defi.farm.rewardToken + ' from yield farm');
    updateDefiUI();
    showToast(fmtD(reward) + ' ' + defi.farm.rewardToken + ' harvested!');
};


// ==========================================
// SIMULATED UI UPDATES
// ==========================================

function updateDefiUI() {
    if (defi.mode !== 'simulated') return;

    var p = defi.pool;
    var price = p.reserveA > 0 ? (p.reserveB / p.reserveA) : 0;
    var tvl = p.reserveA * price + p.reserveB;

    setT('defiPrice', '1 ' + defi.tokenA.symbol + ' = ' + fmtD(price) + ' ' + defi.tokenB.symbol);
    setT('defiTVL', '$' + fmtD(tvl));
    setT('defiVolume', '$' + fmtD(p.totalVolume));
    setT('defiPoolA', fmtD(p.reserveA) + ' ' + defi.tokenA.symbol);
    setT('defiPoolB', fmtD(p.reserveB) + ' ' + defi.tokenB.symbol);
    setT('defiTotalLP', fmtD(p.totalLP));
    setT('defiFees', fmtD(p.feesEarnedA) + ' ' + defi.tokenA.symbol + ' + ' + fmtD(p.feesEarnedB) + ' ' + defi.tokenB.symbol);

    setT('defiBalA', fmtD(defi.user.balA) + ' ' + defi.tokenA.symbol);
    setT('defiBalB', fmtD(defi.user.balB) + ' ' + defi.tokenB.symbol);
    setT('defiUserLP', fmtD(defi.user.lpTokens));

    setT('defiDeposited', fmtD(defi.lending.deposited) + ' ' + defi.tokenB.symbol);
    setT('defiBorrowed', fmtD(defi.lending.borrowed) + ' ' + defi.tokenB.symbol);
    var healthRatio = defi.lending.borrowed > 0 ? ((defi.lending.deposited / defi.lending.borrowed) * 100).toFixed(0) : '∞';
    var healthEl = document.getElementById('defiHealth');
    if (healthEl) {
        healthEl.textContent = healthRatio + '%';
        healthEl.style.color = healthRatio === '∞' || parseInt(healthRatio) > 150 ? 'var(--accent-green)' : parseInt(healthRatio) > 120 ? 'var(--accent-orange)' : 'var(--accent-red)';
    }
    var maxBorrow = Math.max(0, (defi.lending.deposited / (defi.lending.collateralRatio / 100)) - defi.lending.borrowed);
    setT('defiMaxBorrow', fmtD(maxBorrow) + ' ' + defi.tokenB.symbol);

    defiFarmHarvestInternal();
    setT('defiFarmStaked', fmtD(defi.user.stakedLP) + ' LP');
    setT('defiFarmPending', fmtD(defi.user.farmReward) + ' ' + defi.farm.rewardToken);
    setT('defiFarmAPY', defi.farm.rewardRate + '%');

    if (defi.user.stakedLP > 0) {
        if (!defi._farmTimer) {
            defi._farmTimer = setInterval(function () {
                if (!defi.initialized || defi.user.stakedLP <= 0 || defi.mode !== 'simulated') { clearInterval(defi._farmTimer); defi._farmTimer = null; return; }
                defiFarmHarvestInternal();
                setT('defiFarmPending', fmtD(defi.user.farmReward) + ' ' + defi.farm.rewardToken);
            }, 1000);
        }
    }

    var logEl = document.getElementById('defiEventLog');
    if (logEl) {
        logEl.innerHTML = '';
        defi.eventLog.slice().reverse().forEach(function (ev) {
            var icons = { swap: '🔄', liquidity: '💧', lend: '🏦', borrow: '💳', repay: '✅', withdraw: '📤', farm: '🌾', harvest: '🌻' };
            var div = document.createElement('div');
            div.className = 'te-event';
            div.innerHTML = '<span class="te-event-badge">' + (icons[ev.type] || '📋') + '</span><span class="te-event-msg">' + ev.msg + '</span><span class="te-event-time">' + ev.time + '</span>';
            logEl.appendChild(div);
        });
    }
}

function drawDefiChart() {
    var canvas = document.getElementById('defiPriceChart');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var W = canvas.width = canvas.offsetWidth * (window.devicePixelRatio || 1);
    var H = canvas.height = canvas.offsetHeight * (window.devicePixelRatio || 1);
    ctx.scale(window.devicePixelRatio || 1, window.devicePixelRatio || 1);
    var w = canvas.offsetWidth; var h = canvas.offsetHeight;
    ctx.clearRect(0, 0, w, h);

    var data = defi.priceHistory;
    if (data.length < 2) return;

    var prices = data.map(function (d) { return d.price; });
    var minP = Math.min.apply(null, prices) * 0.9;
    var maxP = Math.max.apply(null, prices) * 1.1;
    if (maxP === minP) maxP = minP + 1;

    var pad = { top: 20, right: 10, bottom: 25, left: 55 };
    var plotW = w - pad.left - pad.right;
    var plotH = h - pad.top - pad.bottom;

    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--border-subtle').trim() || '#21262d';
    ctx.lineWidth = 0.5;
    for (var g = 0; g <= 4; g++) {
        var gy = pad.top + plotH * (1 - g / 4);
        ctx.beginPath(); ctx.moveTo(pad.left, gy); ctx.lineTo(w - pad.right, gy); ctx.stroke();
        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-muted').trim() || '#484f58';
        ctx.font = '10px Inter, sans-serif'; ctx.textAlign = 'right';
        ctx.fillText(fmtD(minP + (maxP - minP) * (g / 4)), pad.left - 4, gy + 3);
    }

    ctx.beginPath(); ctx.strokeStyle = '#3fb950'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    for (var i = 0; i < data.length; i++) {
        var x = pad.left + (i / (data.length - 1)) * plotW;
        var y = pad.top + plotH * (1 - (data[i].price - minP) / (maxP - minP));
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    var grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
    grad.addColorStop(0, 'rgba(63, 185, 80, 0.2)');
    grad.addColorStop(1, 'rgba(63, 185, 80, 0.01)');
    ctx.lineTo(pad.left + plotW, pad.top + plotH);
    ctx.lineTo(pad.left, pad.top + plotH);
    ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
}


// ==========================================
// UTILS
// ==========================================

function defiLog(type, msg) {
    defi.eventLog.push({ type: type, msg: msg, time: new Date().toLocaleTimeString() });
}

function fmtD(n) {
    if (typeof n !== 'number') n = parseFloat(n) || 0;
    if (n >= 1000000) return (n / 1000000).toFixed(2) + 'M';
    if (n >= 1000) return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
    if (n >= 1) return n.toFixed(2);
    return n.toFixed(4);
}

function setT(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
}

function shortAddrDeFi(addr) {
    if (!addr) return '';
    return addr.substring(0, 6) + '...' + addr.substring(addr.length - 4);
}
