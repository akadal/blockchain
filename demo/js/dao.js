/* ========================================
   Section 15: DAO Simulator
   Governance, Voting, Treasury, Execution
   The on-chain mode lives in js/dao-studio.js (DAO Studio).
   ======================================== */

var dao = {
    initialized: false,
    mode: 'simulated', // 'simulated' or 'web3' (web3 = DAO Studio)

    // --- Simulated State ---
    created: false,
    name: '',
    token: 'GOV',
    quorum: 50,
    votingPeriod: 30,
    members: {
        '0xYou': { name: 'You (Founder)', tokens: 0 },
        '0xAlice': { name: 'Alice', tokens: 0 },
        '0xBob': { name: 'Bob', tokens: 0 },
        '0xCharlie': { name: 'Charlie', tokens: 0 },
        '0xDave': { name: 'Dave', tokens: 0 }
    },
    totalSupply: 0,
    treasury: 0,
    proposals: [],
    nextProposalId: 1,
    eventLog: []
};

// ==========================================
// INIT & MODE SWITCH
// ==========================================

function initDAO() {
    if (dao.initialized) return;
    dao.initialized = true;
    var mode = 'web3';
    try {
        var saved = localStorage.getItem('dao-mode');
        if (saved === 'simulated' || saved === 'web3') mode = saved;
    } catch (e) { /* private mode */ }
    if (/(?:^#|[#&])dao=0x/i.test(location.hash || '')) mode = 'web3';
    window.setDaoMode(mode);
}

// The two modes are exclusive: the simulator (book screenshots) or the
// on-chain DAO Studio. The last choice is remembered per browser.
window.setDaoMode = function(mode) {
    mode = mode === 'simulated' ? 'simulated' : 'web3';
    dao.mode = mode;
    try { localStorage.setItem('dao-mode', mode); } catch (e) { /* private mode */ }
    document.getElementById('daoModeSimulated').classList.toggle('active', mode === 'simulated');
    document.getElementById('daoModeWeb3').classList.toggle('active', mode === 'web3');
    document.getElementById('daoSimulatedContainer').style.display = mode === 'simulated' ? 'block' : 'none';
    document.getElementById('daoWeb3Container').style.display = mode === 'web3' ? 'block' : 'none';

    if (mode === 'simulated') {
        updateDAOUI();
    } else if (window.DaoStudio) {
        window.DaoStudio.show();
    }
};

function getDefaultDaoMembers() {
    return {
        '0xYou': { name: 'You (Founder)', tokens: 0 },
        '0xAlice': { name: 'Alice', tokens: 0 },
        '0xBob': { name: 'Bob', tokens: 0 },
        '0xCharlie': { name: 'Charlie', tokens: 0 },
        '0xDave': { name: 'Dave', tokens: 0 }
    };
}

// ==========================================
// SIMULATED: INIT / CREATE DAO
// ==========================================

window.daoCreate = function() {
    var name = document.getElementById('daoName').value.trim() || 'My DAO';
    var token = document.getElementById('daoToken').value.trim() || 'GOV';
    var supply = parseInt(document.getElementById('daoSupply').value) || 10000;
    var quorum = parseInt(document.getElementById('daoQuorum').value) || 50;
    var period = parseInt(document.getElementById('daoVotingPeriod').value) || 30;
    var treasury = parseInt(document.getElementById('daoTreasury').value) || 1000;

    dao.members = getDefaultDaoMembers();
    dao.name = name;
    dao.token = token;
    dao.quorum = quorum;
    dao.votingPeriod = period;
    dao.totalSupply = supply;
    dao.treasury = treasury;
    dao.created = true;
    dao.proposals = [];
    dao.nextProposalId = 1;
    dao.eventLog = [];

    var founderShare = Math.floor(supply * 0.4);
    var otherShare = Math.floor((supply - founderShare) / 4);
    dao.members['0xYou'].tokens = founderShare;
    dao.members['0xAlice'].tokens = otherShare;
    dao.members['0xBob'].tokens = otherShare;
    dao.members['0xCharlie'].tokens = otherShare;
    dao.members['0xDave'].tokens = supply - founderShare - otherShare * 3;

    daoLog('create', 'DAO "' + name + '" created with ' + supply + ' ' + token + ' governance tokens');

    document.getElementById('daoCreateCard').style.display = 'none';
    document.getElementById('daoActiveUI').style.display = 'block';
    document.getElementById('daoLabel').textContent = name + ' (' + token + ')';

    updateDAOUI();
    showToast(name + ' DAO created!');
};

window.daoReset = function() {
    dao.created = false;
    dao.members = getDefaultDaoMembers();
    dao.proposals = [];
    dao.eventLog = [];
    dao.nextProposalId = 1;
    document.getElementById('daoCreateCard').style.display = 'block';
    document.getElementById('daoActiveUI').style.display = 'none';
    showToast('DAO reset');
};

// ==========================================
// SIMULATED: HOSTILE TAKEOVER
// ==========================================

window.daoHostileTakeoverScenario = function() {
    if (!dao.created) { showToast("Create a DAO first!"); return; }
    daoLog('create', '🚨 HOSTILE TAKEOVER ATTEMPT DETECTED!');

    var attacker = '0xAttacker';
    var attackAmount = Math.floor(dao.totalSupply * 0.45);

    dao.members[attacker] = { name: '😈 Shadow Whale', tokens: attackAmount };
    dao.totalSupply += attackAmount;

    var proposal = {
        id: dao.nextProposalId++,
        title: "URGENT: Treasury Restructuring",
        desc: "Transfer entire treasury to external advisory firm for 'yield optimization'.",
        type: 'transfer',
        amount: dao.treasury,
        target: attacker,
        proposer: attacker,
        votesFor: attackAmount,
        votesAgainst: 0,
        votesAbstain: 0,
        voters: { '0xAttacker': 'for' },
        status: 'active',
        createdAt: Date.now()
    };

    dao.proposals.push(proposal);
    daoLog('propose', '🚨 Shadow Whale proposed to drain the treasury!');
    daoLog('vote', '😈 Shadow Whale voted FOR with ' + attackAmount + ' ' + dao.token);

    updateDAOUI();
    showToast('Hostile Takeover Attempt!');
};

// ==========================================
// SIMULATED: PROPOSALS
// ==========================================

window.daoCreateProposal = function() {
    if (!dao.created) return;
    var title = document.getElementById('daoPropTitle').value.trim();
    var desc = document.getElementById('daoPropDesc').value.trim();
    var type = document.getElementById('daoPropType').value;
    if (!title) { showToast('Enter proposal title'); return; }

    var amount = 0;
    var target = '';
    if (type === 'transfer') {
        amount = parseFloat(document.getElementById('daoPropAmount').value) || 0;
        target = document.getElementById('daoPropTarget').value;
        if (amount <= 0) { showToast('Enter transfer amount'); return; }
        if (amount > dao.treasury) { showToast('Treasury only has ' + dao.treasury + ' ' + dao.token); return; }
    } else if (type === 'mint') {
        amount = parseFloat(document.getElementById('daoPropAmount').value) || 0;
        target = document.getElementById('daoPropTarget').value;
        if (amount <= 0) { showToast('Enter mint amount'); return; }
    } else if (type === 'quorum') {
        amount = parseInt(document.getElementById('daoPropAmount').value) || 0;
        if (amount < 1 || amount > 100) { showToast('Quorum must be 1-100%'); return; }
    }

    var proposal = {
        id: dao.nextProposalId++,
        title: title,
        desc: desc || 'No description',
        type: type,
        amount: amount,
        target: target,
        proposer: '0xYou',
        votesFor: 0,
        votesAgainst: 0,
        votesAbstain: 0,
        voters: {},
        status: 'active',
        createdAt: Date.now()
    };

    dao.proposals.push(proposal);
    daoLog('propose', 'Proposal #' + proposal.id + ': "' + title + '" (' + type + ')');
    document.getElementById('daoPropTitle').value = '';
    document.getElementById('daoPropDesc').value = '';
    document.getElementById('daoPropAmount').value = '';
    updateDAOUI();
    showToast('Proposal created!');
};

window.daoVote = function(proposalId, voterAddr, vote) {
    var prop = dao.proposals.find(function (p) { return p.id === proposalId; });
    if (!prop || prop.status !== 'active') { showToast('Proposal not active'); return; }
    if (prop.voters[voterAddr]) { showToast(dao.members[voterAddr].name + ' already voted'); return; }

    var member = dao.members[voterAddr];
    var weight = member.tokens;
    prop.voters[voterAddr] = vote;

    if (vote === 'for') prop.votesFor += weight;
    else if (vote === 'against') prop.votesAgainst += weight;
    else prop.votesAbstain += weight;

    daoLog('vote', dao.members[voterAddr].name + ' voted ' + vote.toUpperCase() + ' on Proposal #' + proposalId + ' (' + weight + ' ' + dao.token + ')');
    updateDAOUI();
};

window.daoCheckProposal = function(proposalId) {
    var prop = dao.proposals.find(function (p) { return p.id === proposalId; });
    if (!prop || prop.status !== 'active') return;

    var totalVoted = prop.votesFor + prop.votesAgainst + prop.votesAbstain;
    var participation = (totalVoted / dao.totalSupply) * 100;

    if (participation < dao.quorum) {
        showToast('Quorum not reached (' + participation.toFixed(0) + '% / ' + dao.quorum + '%)');
        return;
    }

    if (prop.votesFor > prop.votesAgainst) {
        prop.status = 'passed';
        daoExecuteProposal(prop);
        daoLog('execute', 'Proposal #' + prop.id + ' PASSED and executed ✔');
    } else {
        prop.status = 'rejected';
        daoLog('reject', 'Proposal #' + prop.id + ' REJECTED ✘');
    }

    updateDAOUI();
};

function daoExecuteProposal(prop) {
    if (prop.type === 'transfer') {
        if (dao.treasury >= prop.amount) {
            dao.treasury -= prop.amount;
            dao.members[prop.target].tokens += prop.amount;
        }
    } else if (prop.type === 'mint') {
        dao.totalSupply += prop.amount;
        dao.members[prop.target].tokens += prop.amount;
    } else if (prop.type === 'quorum') {
        dao.quorum = prop.amount;
    } else if (prop.type === 'burn') {
        var burnFrom = '0xYou';
        var burnAmt = Math.min(prop.amount, dao.members[burnFrom].tokens);
        dao.members[burnFrom].tokens -= burnAmt;
        dao.totalSupply -= burnAmt;
    }
}

window.daoSimulateVoting = function(proposalId) {
    var prop = dao.proposals.find(function (p) { return p.id === proposalId; });
    if (!prop || prop.status !== 'active') return;

    var others = ['0xAlice', '0xBob', '0xCharlie', '0xDave'];
    others.forEach(function (addr) {
        if (prop.voters[addr]) return;
        var rand = Math.random();
        var vote;
        if (prop.type === 'transfer' && prop.target === addr) vote = 'for';
        else if (rand > 0.35) vote = 'for';
        else if (rand > 0.15) vote = 'against';
        else vote = 'abstain';
        setTimeout(function () { daoVote(proposalId, addr, vote); }, Math.random() * 1500 + 500);
    });
};

// ==========================================
// SIMULATED: UPDATE UI
// ==========================================

function updateDAOUI() {
    if (!dao.created) return;

    setDAO('daoTotalSupply', dao.totalSupply.toLocaleString() + ' ' + dao.token);
    setDAO('daoTreasuryBal', dao.treasury.toLocaleString() + ' ' + dao.token);
    setDAO('daoQuorumVal', dao.quorum + '%');
    setDAO('daoTotalProposals', dao.proposals.length);
    var active = dao.proposals.filter(function (p) { return p.status === 'active'; }).length;
    var passed = dao.proposals.filter(function (p) { return p.status === 'passed'; }).length;
    var rejected = dao.proposals.filter(function (p) { return p.status === 'rejected'; }).length;
    setDAO('daoActiveCount', active);
    setDAO('daoPassedCount', passed);
    setDAO('daoRejectedCount', rejected);

    var tbody = document.getElementById('daoMembersBody');
    if (tbody) {
        tbody.innerHTML = '';
        Object.keys(dao.members).forEach(function (addr) {
            var m = dao.members[addr];
            var pct = ((m.tokens / dao.totalSupply) * 100).toFixed(1);
            var row = document.createElement('tr');
            row.innerHTML =
                '<td>' + m.name + '</td>' +
                '<td style="font-family:var(--font-mono);font-size:11px;">' + addr + '</td>' +
                '<td style="text-align:right;color:var(--accent-blue);font-weight:600;">' + m.tokens.toLocaleString() + '</td>' +
                '<td style="text-align:right;">' + pct + '%</td>';
            tbody.appendChild(row);
        });
    }

    var sel = document.getElementById('daoPropTarget');
    if (sel && (dao.mode === 'web3' || sel.options.length <= 1)) {
        sel.innerHTML = '';
        Object.keys(dao.members).forEach(function (addr) {
            var opt = document.createElement('option');
            opt.value = addr;
            opt.textContent = dao.members[addr].name;
            sel.appendChild(opt);
        });
    }

    var propList = document.getElementById('daoProposalsList');
    if (propList) {
        propList.innerHTML = '';
        if (dao.proposals.length === 0) {
            propList.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">No proposals yet. Create one above!</p>';
        }
        dao.proposals.slice().reverse().forEach(function (prop) {
            var totalVoted = prop.votesFor + prop.votesAgainst + prop.votesAbstain;
            var participation = dao.totalSupply > 0 ? ((totalVoted / dao.totalSupply) * 100).toFixed(0) : 0;
            var forPct = totalVoted > 0 ? ((prop.votesFor / totalVoted) * 100).toFixed(0) : 0;
            var againstPct = totalVoted > 0 ? ((prop.votesAgainst / totalVoted) * 100).toFixed(0) : 0;
            var abstainPct = totalVoted > 0 ? ((prop.votesAbstain / totalVoted) * 100).toFixed(0) : 0;

            var statusBadge = '';
            if (prop.status === 'active') statusBadge = '<span class="badge" style="background:rgba(88,166,255,0.15);color:var(--accent-blue);">🗳️ Active</span>';
            else if (prop.status === 'passed') statusBadge = '<span class="badge badge-valid">✔ Passed</span>';
            else statusBadge = '<span class="badge" style="background:rgba(248,81,73,0.15);color:var(--accent-red);">✘ Rejected</span>';

            var typeLabel = { transfer: '💰 Treasury Transfer', mint: '➕ Mint Tokens', quorum: '⚖️ Change Quorum', burn: '🔥 Burn Tokens', general: '📋 General' };

            var proposerName = getDaoMemberName(prop.proposer);
            var targetName = prop.target ? getDaoMemberName(prop.target) : '';

            var div = document.createElement('div');
            div.className = 'dao-proposal-card';
            div.innerHTML =
                '<div class="dao-prop-header">' +
                '<div><strong>#' + prop.id + ' — ' + escapeHtmlDao(prop.title) + '</strong><br>' +
                '<span style="color:var(--text-muted);font-size:12px;">' + (typeLabel[prop.type] || prop.type) + ' · Proposed by ' + proposerName + '</span></div>' +
                statusBadge +
                '</div>' +
                '<p style="font-size:13px;color:var(--text-secondary);">' + escapeHtmlDao(prop.desc) + '</p>' +
                (prop.amount ? '<p style="font-size:13px;">Amount: <strong>' + prop.amount + (prop.type === 'quorum' ? '%' : ' ' + dao.token) + '</strong>' +
                    (prop.target ? ' → ' + targetName : '') + '</p>' : '') +
                '<div class="dao-vote-bar">' +
                '<div class="dao-vote-for" style="width:' + forPct + '%;"></div>' +
                '<div class="dao-vote-against" style="width:' + againstPct + '%;"></div>' +
                '<div class="dao-vote-abstain" style="width:' + abstainPct + '%;"></div>' +
                '</div>' +
                '<div class="dao-vote-labels">' +
                '<span style="color:var(--accent-green);">For: ' + prop.votesFor + ' (' + forPct + '%)</span>' +
                '<span style="color:var(--accent-red);">Against: ' + prop.votesAgainst + ' (' + againstPct + '%)</span>' +
                '<span style="color:var(--text-muted);">Abstain: ' + prop.votesAbstain + ' (' + abstainPct + '%)</span>' +
                '<span>Participation: ' + participation + '% / ' + dao.quorum + '%</span>' +
                '</div>' +
                (prop.status === 'active' ?
                    '<div class="dao-vote-actions">' +
                    '<button class="btn btn-sm btn-green" onclick="daoVote(' + prop.id + ',\'0xYou\',\'for\')" ' + (prop.voters['0xYou'] ? 'disabled' : '') + '>👍 For</button>' +
                    '<button class="btn btn-sm" style="background:var(--accent-red);color:#fff;" onclick="daoVote(' + prop.id + ',\'0xYou\',\'against\')" ' + (prop.voters['0xYou'] ? 'disabled' : '') + '>👎 Against</button>' +
                    '<button class="btn btn-sm btn-ghost" onclick="daoVote(' + prop.id + ',\'0xYou\',\'abstain\')" ' + (prop.voters['0xYou'] ? 'disabled' : '') + '>🤷 Abstain</button>' +
                    '<button class="btn btn-sm btn-blue" onclick="daoSimulateVoting(' + prop.id + ')">🤖 Simulate Others</button>' +
                    '<button class="btn btn-sm btn-orange" onclick="daoCheckProposal(' + prop.id + ')">⚡ Finalize</button>' +
                    '</div>' : '') +
                (prop.voters['0xYou'] ? '<p style="font-size:12px;color:var(--text-muted);">You voted: ' + prop.voters['0xYou'].toUpperCase() + '</p>' : '');

            propList.appendChild(div);
        });
    }

    var logEl = document.getElementById('daoEventLog');
    if (logEl) {
        logEl.innerHTML = '';
        dao.eventLog.slice().reverse().forEach(function (ev) {
            var icons = { create: '🏛️', propose: '📝', vote: '🗳️', execute: '⚡', reject: '❌' };
            var div = document.createElement('div');
            div.className = 'te-event';
            div.innerHTML = '<span class="te-event-badge">' + (icons[ev.type] || '📋') + '</span><span class="te-event-msg">' + ev.msg + '</span><span class="te-event-time">' + ev.time + '</span>';
            logEl.appendChild(div);
        });
    }
}

window.showPropFields = function() {
    var type = document.getElementById('daoPropType').value;
    var amtGroup = document.getElementById('daoPropAmountGroup');
    var tgtGroup = document.getElementById('daoPropTargetGroup');
    if (type === 'transfer' || type === 'mint') {
        amtGroup.style.display = 'block';
        tgtGroup.style.display = 'block';
    } else if (type === 'quorum' || type === 'burn') {
        amtGroup.style.display = 'block';
        tgtGroup.style.display = 'none';
    } else {
        amtGroup.style.display = 'none';
        tgtGroup.style.display = 'none';
    }
};


// ==========================================
// UTILS
// ==========================================

function daoLog(type, msg) {
    dao.eventLog.push({ type: type, msg: msg, time: new Date().toLocaleTimeString() });
}

function setDAO(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
}

function escapeHtmlDao(t) {
    var d = document.createElement('div');
    d.appendChild(document.createTextNode(t));
    return d.innerHTML;
}

function shortAddrDAO(addr) {
    if (!addr) return '';
    return addr.substring(0, 6) + '...' + addr.substring(addr.length - 4);
}

function getDaoMemberName(addr) {
    if (!addr) return '';
    if (dao.members[addr]) return dao.members[addr].name;
    return shortAddrDAO(addr);
}
