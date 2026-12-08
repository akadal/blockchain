/* ========================================
   Section 12 — NFT & Real World Assets
   In-browser NFT simulation
   ======================================== */

var nftEngine = {
    initialized: false,
    mode: 'simulated',
    nextId: 1,
    nfts: [],           // { id, name, desc, image, attrs, owner, forSale, price, fractional, shares, history }
    collections: {},    // collectionName -> [nftIds]
    accounts: {
        '0xYou': { name: 'You', balance: 100, nfts: [] },
        '0xAlice': { name: 'Alice', balance: 50, nfts: [] },
        '0xBob': { name: 'Bob', balance: 50, nfts: [] },
        '0xGallery': { name: 'Gallery', balance: 200, nfts: [] }
    },
    eventLog: [],
    colors: ['#58a6ff', '#f0b429', '#3fb950', '#f47067', '#bc8cff', '#39d2c0', '#ff7eb6', '#ffa657']
};

// ==========================================
// INIT & MODE TOGGLE
// ==========================================

function initNFT() {
    if (nftEngine.initialized) return;
    nftEngine.initialized = true;
    populateNFTSelects();
    updateNFTGallery();
    updateNFTStats();
    updateNFTLog();
    var mode = 'studio';
    try {
        var saved = localStorage.getItem('nft-mode');
        if (saved === 'simulated' || saved === 'studio') mode = saved;
    } catch (e) { /* private mode */ }
    if (/(?:^#|[#&])nft=0x/i.test(location.hash || '')) mode = 'studio';
    window.setNftMode(mode);
}

// Two exclusive modes: the in-browser simulator or the on-chain NFT Studio
// (js/nft-studio.js). The last choice is remembered per browser.
window.setNftMode = function setNftMode(mode) {
    mode = mode === 'simulated' ? 'simulated' : 'studio';
    nftEngine.mode = mode;
    try { localStorage.setItem('nft-mode', mode); } catch (e) { /* private mode */ }
    document.getElementById('nftModeSimulated').classList.toggle('active', mode === 'simulated');
    document.getElementById('nftModeStudio').classList.toggle('active', mode === 'studio');
    document.getElementById('nftSimulatedContainer').style.display = mode === 'simulated' ? 'block' : 'none';
    document.getElementById('nftStudioContainer').style.display = mode === 'studio' ? 'block' : 'none';
    if (mode === 'simulated') {
        updateNFTGallery();
        updateNFTStats();
        updateNFTLog();
    } else if (window.NftStudio) {
        window.NftStudio.show();
    }
};

// ==========================================
// MINT NFT
// ==========================================

window.nftMint = function nftMint() {
    var name = document.getElementById('nftName').value.trim();
    var desc = document.getElementById('nftDesc').value.trim();
    var category = document.getElementById('nftCategory').value;
    var rarity = document.getElementById('nftRarity').value;
    if (!name) { showToast('Enter NFT name'); return; }

    var id = nftEngine.nextId++;
    var color1 = nftEngine.colors[id % nftEngine.colors.length];
    var color2 = nftEngine.colors[(id * 3 + 2) % nftEngine.colors.length];

    var nft = {
        id: id,
        name: name,
        desc: desc || 'No description',
        image: generateNFTArt(id, color1, color2),
        attrs: { category: category, rarity: rarity, created: new Date().toLocaleDateString() },
        owner: '0xYou',
        forSale: false,
        price: 0,
        fractional: false,
        shares: {},
        totalShares: 0,
        history: [{ action: 'Minted', by: 'You', time: timeStr() }]
    };

    nftEngine.nfts.push(nft);
    nftEngine.accounts['0xYou'].nfts.push(id);

    nftLog('mint', 'Minted NFT #' + id + ' "' + name + '" (' + rarity + ' ' + category + ')');
    document.getElementById('nftName').value = '';
    document.getElementById('nftDesc').value = '';
    updateNFTGallery();
    updateNFTStats();
    updateNFTLog();
    populateNFTSelects();
    showToast('NFT #' + id + ' minted!');
}

function generateNFTArt(id, c1, c2) {
    var canvas = document.createElement('canvas');
    canvas.width = 120; canvas.height = 120;
    var ctx = canvas.getContext('2d');

    // Background gradient
    var grad = ctx.createLinearGradient(0, 0, 120, 120);
    grad.addColorStop(0, c1); grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 120, 120);

    // Geometric shapes based on ID
    ctx.globalAlpha = 0.3;
    var seed = id * 7;
    for (var i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#fff' : '#000';
        var x = (seed * (i + 1) * 37) % 100 + 10;
        var y = (seed * (i + 1) * 53) % 100 + 10;
        var r = (seed * (i + 1) * 11) % 20 + 5;
        ctx.beginPath();
        if (i % 3 === 0) {
            ctx.arc(x, y, r, 0, Math.PI * 2);
        } else if (i % 3 === 1) {
            ctx.rect(x - r, y - r, r * 2, r * 1.5);
        } else {
            ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r); ctx.lineTo(x - r, y + r); ctx.closePath();
        }
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    // ID label
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('#' + id, 60, 110);

    return canvas.toDataURL('image/jpeg', 0.4);
}

// ==========================================
// RWA TOKENIZATION
// ==========================================

window.nftMintRWA = function nftMintRWA() {
    var assetType = document.getElementById('rwaType').value;
    var assetName = document.getElementById('rwaName').value.trim();
    var assetValue = document.getElementById('rwaValue').value.trim();
    var assetDoc = document.getElementById('rwaDoc').value.trim();
    if (!assetName) { showToast('Enter asset name'); return; }

    var id = nftEngine.nextId++;
    var c1 = '#f0b429'; var c2 = '#ff7eb6';

    var nft = {
        id: id,
        name: 'RWA: ' + assetName,
        desc: assetType + ' — Appraised at $' + (assetValue || '0') + (assetDoc ? '\nDoc: ' + assetDoc : ''),
        image: generateNFTArt(id, c1, c2),
        attrs: { category: 'RWA', rarity: 'Unique', type: assetType, value: assetValue, document: assetDoc, created: new Date().toLocaleDateString() },
        owner: '0xYou',
        forSale: false,
        price: 0,
        fractional: false,
        shares: {},
        totalShares: 0,
        history: [{ action: 'Tokenized RWA', by: 'You', time: timeStr() }]
    };

    nftEngine.nfts.push(nft);
    nftEngine.accounts['0xYou'].nfts.push(id);
    nftLog('rwa', 'Tokenized RWA: "' + assetName + '" (' + assetType + ', $' + (assetValue || '0') + ')');
    document.getElementById('rwaName').value = '';
    document.getElementById('rwaValue').value = '';
    document.getElementById('rwaDoc').value = '';
    updateNFTGallery();
    updateNFTStats();
    updateNFTLog();
    populateNFTSelects();
    showToast('RWA tokenized as NFT #' + id + '!');
}

// ==========================================
// TRANSFER
// ==========================================

window.nftTransfer = function nftTransfer() {
    var nftId = parseInt(document.getElementById('nftTransferId').value);
    var to = document.getElementById('nftTransferTo').value;
    if (!nftId || !to) { showToast('Select NFT and recipient'); return; }

    var nft = nftEngine.nfts.find(function (n) { return n.id === nftId; });
    if (!nft) { showToast('NFT not found'); return; }
    if (nft.owner !== '0xYou') { showToast('You don\'t own this NFT'); return; }
    if (to === '0xYou') { showToast('Cannot transfer to yourself'); return; }

    // Remove from current owner
    var idx = nftEngine.accounts['0xYou'].nfts.indexOf(nftId);
    if (idx > -1) nftEngine.accounts['0xYou'].nfts.splice(idx, 1);

    nft.owner = to;
    nft.forSale = false;
    nftEngine.accounts[to].nfts.push(nftId);
    nft.history.push({ action: 'Transferred to ' + nftEngine.accounts[to].name, by: 'You', time: timeStr() });

    nftLog('transfer', 'Transferred NFT #' + nftId + ' to ' + nftEngine.accounts[to].name);
    updateNFTGallery();
    updateNFTStats();
    updateNFTLog();
    populateNFTSelects();
    showToast('NFT #' + nftId + ' transferred!');
}

// ==========================================
// MARKETPLACE
// ==========================================

window.nftListForSale = function nftListForSale() {
    var nftId = parseInt(document.getElementById('nftSellId').value);
    var price = parseFloat(document.getElementById('nftSellPrice').value);
    if (!nftId || !price || price <= 0) { showToast('Select NFT and enter price'); return; }

    var nft = nftEngine.nfts.find(function (n) { return n.id === nftId; });
    if (!nft || nft.owner !== '0xYou') { showToast('You don\'t own this NFT'); return; }

    nft.forSale = true;
    nft.price = price;
    nft.history.push({ action: 'Listed for ' + price + ' ETH', by: 'You', time: timeStr() });
    nftLog('list', 'Listed NFT #' + nftId + ' "' + nft.name + '" for ' + price + ' ETH');
    updateNFTGallery();
    updateNFTLog();
    showToast('NFT #' + nftId + ' listed for ' + price + ' ETH!');
}

window.nftBuy = function nftBuy(nftId, buyerAddr) {
    var nft = nftEngine.nfts.find(function (n) { return n.id === nftId; });
    if (!nft || !nft.forSale) return;

    var buyer = nftEngine.accounts[buyerAddr];
    var seller = nftEngine.accounts[nft.owner];
    if (buyer.balance < nft.price) { showToast(buyer.name + ' cannot afford ' + nft.price + ' ETH'); return; }

    buyer.balance -= nft.price;
    seller.balance += nft.price;

    var idx = seller.nfts.indexOf(nftId);
    if (idx > -1) seller.nfts.splice(idx, 1);
    buyer.nfts.push(nftId);

    nft.history.push({ action: 'Bought by ' + buyer.name + ' for ' + nft.price + ' ETH', by: buyer.name, time: timeStr() });
    nftLog('buy', buyer.name + ' bought NFT #' + nftId + ' "' + nft.name + '" for ' + nft.price + ' ETH from ' + seller.name);

    nft.owner = buyerAddr;
    nft.forSale = false;

    updateNFTGallery();
    updateNFTStats();
    updateNFTLog();
    populateNFTSelects();
    showToast(buyer.name + ' bought NFT #' + nftId + '!');
}

// ==========================================
// FRACTIONAL OWNERSHIP
// ==========================================

window.nftFractionalize = function nftFractionalize() {
    var nftId = parseInt(document.getElementById('nftFracId').value);
    var shares = parseInt(document.getElementById('nftFracShares').value);
    if (!nftId || !shares || shares < 2) { showToast('Select NFT and enter shares (min 2)'); return; }

    var nft = nftEngine.nfts.find(function (n) { return n.id === nftId; });
    if (!nft || nft.owner !== '0xYou') { showToast('You don\'t own this NFT'); return; }
    if (nft.fractional) { showToast('Already fractionalized'); return; }

    nft.fractional = true;
    nft.totalShares = shares;
    nft.shares = { '0xYou': shares };
    nft.history.push({ action: 'Fractionalized into ' + shares + ' shares', by: 'You', time: timeStr() });
    nftLog('fraction', 'NFT #' + nftId + ' fractionalized into ' + shares + ' shares');
    updateNFTGallery();
    updateNFTLog();
    showToast('NFT #' + nftId + ' split into ' + shares + ' shares!');
}

window.nftTransferShares = function nftTransferShares() {
    var nftId = parseInt(document.getElementById('nftShareNftId').value);
    var to = document.getElementById('nftShareTo').value;
    var amount = parseInt(document.getElementById('nftShareAmount').value);
    if (!nftId || !to || !amount || amount <= 0) { showToast('Fill all fields'); return; }

    var nft = nftEngine.nfts.find(function (n) { return n.id === nftId; });
    if (!nft || !nft.fractional) { showToast('NFT not fractionalized'); return; }

    var myShares = nft.shares['0xYou'] || 0;
    if (myShares < amount) { showToast('You only have ' + myShares + ' shares'); return; }

    nft.shares['0xYou'] -= amount;
    nft.shares[to] = (nft.shares[to] || 0) + amount;
    nft.history.push({ action: amount + ' shares → ' + nftEngine.accounts[to].name, by: 'You', time: timeStr() });
    nftLog('fraction', 'Transferred ' + amount + ' shares of NFT #' + nftId + ' to ' + nftEngine.accounts[to].name);
    updateNFTGallery();
    updateNFTLog();
    showToast(amount + ' shares transferred!');
}

// ==========================================
// UI UPDATES
// ==========================================

function updateNFTGallery() {
    var grid = document.getElementById('nftGalleryGrid');
    if (!grid) return;
    grid.innerHTML = '';

    if (nftEngine.nfts.length === 0) {
        grid.innerHTML = '<p style="color:var(--text-muted);grid-column:1/-1;text-align:center;">No NFTs minted yet. Create your first NFT above!</p>';
        return;
    }

    nftEngine.nfts.forEach(function (nft) {
        var ownerName = nftEngine.accounts[nft.owner] ? nftEngine.accounts[nft.owner].name : nft.owner;
        var card = document.createElement('div');
        card.className = 'nft-card' + (nft.forSale ? ' nft-for-sale' : '');
        var badgeHtml = '';
        if (nft.forSale) badgeHtml = '<span class="nft-sale-badge">' + nft.price + ' ETH</span>';
        if (nft.fractional) badgeHtml += '<span class="nft-frac-badge">🧩 ' + nft.totalShares + ' shares</span>';

        var attrsHtml = '';
        if (nft.attrs.rarity) attrsHtml += '<span class="nft-attr nft-rarity-' + nft.attrs.rarity.toLowerCase() + '">' + nft.attrs.rarity + '</span>';
        if (nft.attrs.category) attrsHtml += '<span class="nft-attr">' + nft.attrs.category + '</span>';

        card.innerHTML =
            '<div class="nft-image"><img src="' + nft.image + '" alt="NFT #' + nft.id + '">' + badgeHtml + '</div>' +
            '<div class="nft-info">' +
            '<div class="nft-title">' + escapeHtmlNft(nft.name) + '</div>' +
            '<div class="nft-owner">Owner: ' + ownerName + '</div>' +
            '<div class="nft-attrs">' + attrsHtml + '</div>' +
            '<div class="nft-desc">' + escapeHtmlNft(nft.desc).substring(0, 80) + '</div>' +
            (nft.forSale && nft.owner !== '0xYou' ?
                '<button class="btn btn-sm btn-green" onclick="nftBuy(' + nft.id + ',\'0xYou\')">Buy for ' + nft.price + ' ETH</button>' : '') +
            (nft.forSale && nft.owner === '0xYou' ?
                '<button class="btn btn-sm btn-ghost" onclick="nftCancelSale(' + nft.id + ')">Cancel Listing</button>' : '') +
            '<button class="btn btn-sm btn-ghost" onclick="showNFTDetails(' + nft.id + ')" style="margin-top:4px;">Details</button>' +
            '</div>';
        grid.appendChild(card);
    });

    // Update marketplace
    updateMarketplace();
}

function updateMarketplace() {
    var list = document.getElementById('nftMarketList');
    if (!list) return;
    var forSale = nftEngine.nfts.filter(function (n) { return n.forSale; });
    if (forSale.length === 0) {
        list.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">No NFTs listed for sale.</p>';
        return;
    }
    list.innerHTML = '';
    forSale.forEach(function (nft) {
        var ownerName = nftEngine.accounts[nft.owner] ? nftEngine.accounts[nft.owner].name : nft.owner;
        var div = document.createElement('div');
        div.className = 'nft-market-item';
        div.innerHTML =
            '<img src="' + nft.image + '" style="width:48px;height:48px;border-radius:8px;">' +
            '<div style="flex:1;"><strong>#' + nft.id + ' ' + escapeHtmlNft(nft.name) + '</strong><br><span style="color:var(--text-muted);font-size:12px;">Seller: ' + ownerName + '</span></div>' +
            '<div style="text-align:right;"><div style="color:var(--accent-gold);font-weight:700;">' + nft.price + ' ETH</div>' +
            (nft.owner !== '0xYou' ? '<button class="btn btn-sm btn-green" onclick="nftBuy(' + nft.id + ',\'0xYou\')">Buy</button>' : '<span class="badge">Your listing</span>') +
            '</div>';
        list.appendChild(div);
    });
}

window.nftCancelSale = function nftCancelSale(nftId) {
    var nft = nftEngine.nfts.find(function (n) { return n.id === nftId; });
    if (!nft) return;
    nft.forSale = false; nft.price = 0;
    nftLog('delist', 'Delisted NFT #' + nftId);
    updateNFTGallery(); updateNFTLog();
    showToast('Listing cancelled');
}

window.showNFTDetails = function showNFTDetails(nftId) {
    var nft = nftEngine.nfts.find(function (n) { return n.id === nftId; });
    if (!nft) return;
    var modal = document.getElementById('nftDetailModal');
    var ownerName = nftEngine.accounts[nft.owner] ? nftEngine.accounts[nft.owner].name : nft.owner;

    var histHtml = nft.history.map(function (h) {
        return '<div class="nft-history-item"><span>' + h.action + '</span><span style="color:var(--text-muted);font-size:11px;">' + h.time + '</span></div>';
    }).join('');

    var sharesHtml = '';
    if (nft.fractional) {
        sharesHtml = '<div class="card-title" style="font-size:13px;margin-top:var(--space-sm);">Share Distribution</div>';
        Object.keys(nft.shares).forEach(function (addr) {
            if (nft.shares[addr] > 0) {
                var accName = nftEngine.accounts[addr] ? nftEngine.accounts[addr].name : addr;
                var pct = ((nft.shares[addr] / nft.totalShares) * 100).toFixed(1);
                sharesHtml += '<div style="display:flex;justify-content:space-between;font-size:13px;padding:2px 0;"><span>' + accName + '</span><span>' + nft.shares[addr] + ' / ' + nft.totalShares + ' (' + pct + '%)</span></div>';
            }
        });
    }

    var attrsHtml = Object.keys(nft.attrs).map(function (k) {
        return '<div style="display:flex;justify-content:space-between;font-size:13px;padding:2px 0;"><span style="color:var(--text-muted);">' + k + '</span><span>' + nft.attrs[k] + '</span></div>';
    }).join('');

    document.getElementById('nftDetailContent').innerHTML =
        '<div style="text-align:center;"><img src="' + nft.image + '" style="width:160px;height:160px;border-radius:12px;margin-bottom:var(--space-sm);"></div>' +
        '<h3 style="margin:0;color:var(--accent-blue);">#' + nft.id + ' — ' + escapeHtmlNft(nft.name) + '</h3>' +
        '<p style="color:var(--text-secondary);font-size:13px;">' + escapeHtmlNft(nft.desc) + '</p>' +
        '<p style="font-size:14px;">Owner: <strong>' + ownerName + '</strong></p>' +
        '<div class="card-title" style="font-size:13px;">Attributes</div>' + attrsHtml +
        sharesHtml +
        '<div class="card-title" style="font-size:13px;margin-top:var(--space-sm);">History</div>' + histHtml;

    modal.style.display = 'flex';
}

window.closeNFTModal = function closeNFTModal() {
    document.getElementById('nftDetailModal').style.display = 'none';
}

function updateNFTStats() {
    var total = nftEngine.nfts.length;
    var forSale = nftEngine.nfts.filter(function (n) { return n.forSale; }).length;
    var owners = {};
    nftEngine.nfts.forEach(function (n) { owners[n.owner] = true; });
    var uniqueOwners = Object.keys(owners).length;
    var totalVolume = 0;
    nftEngine.nfts.forEach(function (n) {
        n.history.forEach(function (h) {
            var m = h.action.match(/(\d+\.?\d*) ETH/);
            if (m) totalVolume += parseFloat(m[1]);
        });
    });

    var el = document.getElementById('nftStatsTotal'); if (el) el.textContent = total;
    el = document.getElementById('nftStatsForSale'); if (el) el.textContent = forSale;
    el = document.getElementById('nftStatsOwners'); if (el) el.textContent = uniqueOwners;
    el = document.getElementById('nftStatsVolume'); if (el) el.textContent = totalVolume.toFixed(1) + ' ETH';
}

function updateNFTLog() {
    var container = document.getElementById('nftEventLog');
    if (!container) return;
    container.innerHTML = '';
    nftEngine.eventLog.slice().reverse().forEach(function (ev) {
        var div = document.createElement('div');
        div.className = 'te-event';
        var icons = { mint: '🎨', rwa: '🏠', transfer: '↔️', list: '🏷️', delist: '❌', buy: '💰', fraction: '🧩' };
        div.innerHTML = '<span class="te-event-badge">' + (icons[ev.type] || '📋') + '</span>' +
            '<span class="te-event-msg">' + ev.msg + '</span>' +
            '<span class="te-event-time">' + ev.time + '</span>';
        container.appendChild(div);
    });
}

function populateNFTSelects() {
    // My NFTs for transfer/sell/fractionalize
    var myNfts = nftEngine.nfts.filter(function (n) { return n.owner === '0xYou'; });
    ['nftTransferId', 'nftSellId', 'nftFracId', 'nftShareNftId'].forEach(function (selId) {
        var sel = document.getElementById(selId);
        if (!sel) return;
        sel.innerHTML = '<option value="">Select NFT...</option>';
        var list = selId === 'nftShareNftId' ? nftEngine.nfts.filter(function (n) { return n.fractional && (n.shares['0xYou'] || 0) > 0; }) : myNfts;
        list.forEach(function (n) {
            var opt = document.createElement('option');
            opt.value = n.id;
            opt.textContent = '#' + n.id + ' — ' + n.name;
            sel.appendChild(opt);
        });
    });

    // Recipients
    ['nftTransferTo', 'nftShareTo'].forEach(function (selId) {
        var sel = document.getElementById(selId);
        if (!sel) return;
        sel.innerHTML = '';
        Object.keys(nftEngine.accounts).forEach(function (addr) {
            if (addr === '0xYou') return;
            var opt = document.createElement('option');
            opt.value = addr;
            opt.textContent = nftEngine.accounts[addr].name;
            sel.appendChild(opt);
        });
    });
}

// ==========================================
// HELPERS
// ==========================================

function nftLog(type, msg) {
    nftEngine.eventLog.push({ type: type, msg: msg, time: timeStr() });
}

function timeStr() { return new Date().toLocaleTimeString(); }

window.escapeHtmlNft = function escapeHtmlNft(t) {
    if (t === undefined || t === null) return '';
    var d = document.createElement('div');
    d.appendChild(document.createTextNode(t));
    return d.innerHTML;
}
