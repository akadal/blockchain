// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title AkadalDAO
 * @notice Educational all-in-one DAO for Akadal Chain. One contract holds:
 *   - a governance token (ERC20, 18 decimals) with vote checkpoints and delegation,
 *   - proposals that move the treasury, mint tokens or change the DAO's own rules,
 *   - an optional board of signers that must collect M-of-N signatures,
 *   - a treasury that holds ETH and the DAO's own tokens.
 *
 * Governance models:
 *   0 Community : token holders vote; anyone executes a passed proposal (Uniswap/Compound style).
 *   1 Board     : board members propose and sign; M-of-N signatures execute (Safe multisig style).
 *   2 Hybrid    : token holders vote first, then M-of-N board signatures execute
 *                 (general assembly + board of directors).
 *
 * Voting power is read at the block before a proposal is created (snapshot). Tokens that move
 * after a proposal opens cannot be used to vote on it twice.
 *
 * The founder (admin) can mint tokens and set up the board during the setup phase. Calling
 * renounceAdmin() ends that phase: from then on only proposals can change the DAO.
 *
 * Open membership: when joinAmount > 0 anyone can call join() once and receive that many
 * tokens. It lets a class join without collecting addresses. One person with many addresses
 * can join many times (a Sybil attack); real DAOs gate membership for this reason.
 */
contract AkadalDAO {
    string public constant VERSION = "AkadalDAO/2";

    uint8 internal constant MODEL_COMMUNITY = 0;
    uint8 internal constant MODEL_BOARD = 1;
    uint8 internal constant MODEL_HYBRID = 2;

    uint8 internal constant MAX_SIGNERS = 20;
    uint256 internal constant MAX_BATCH = 200;      // ~35M gas for fresh holders, under Geth's 50M estimate cap
    uint256 internal constant MAX_TEXT = 2000;      // proposal description and charter, in bytes
    uint256 internal constant MIN_PERIOD = 60;      // Akadal Chain makes a block every 15 s; shorter periods leave no time to vote
    uint256 internal constant MAX_PERIOD = 30 days;

    enum Action {
        Text,                 // 0 a decision on record, nothing moves
        SendEth,              // 1 pay ETH from the treasury
        Mint,                 // 2 mint new governance tokens
        SendToken,            // 3 pay governance tokens held by the treasury
        AddSigner,            // 4 add a board member
        RemoveSigner,         // 5 remove a board member
        SetThreshold,         // 6 change M in M-of-N
        SetQuorum,            // 7 change the participation threshold (basis points)
        SetApproval,          // 8 change the approval threshold (basis points)
        SetVotingPeriod,      // 9 change the voting period (seconds)
        SetProposalThreshold, // 10 change the minimum votes needed to propose
        SetCharter            // 11 replace the charter with the proposal description
    }

    enum State { Active, Defeated, Succeeded, Executed, Canceled }

    struct Checkpoint {
        uint64 fromBlock;
        uint192 value;
    }

    struct Config {
        string daoName;
        string template;
        string charter;
        string tokenName;
        string tokenSymbol;
        uint8 model;
        bool oneMemberOneVote;
        bool transferable;
        uint16 quorumBps;
        uint16 approvalBps;
        uint32 votingPeriod;
        uint256 proposalThreshold;
        address[] signers;
        uint8 threshold;
        address[] holders;
        uint256[] amounts;
        uint256 treasuryTokens;
        uint256 joinAmount;
    }

    struct Proposal {
        address proposer;
        uint8 action;
        address target;
        uint256 value;
        uint64 snapshotBlock;
        uint64 createdAt;
        uint64 deadline;
        uint16 quorumBps;
        uint16 approvalBps;
        bool executed;
        bool canceled;
        uint256 forVotes;
        uint256 againstVotes;
        uint256 abstainVotes;
        string title;
        string description;
    }

    struct ProposalView {
        uint256 id;
        Proposal p;
        uint8 state;
        uint256 signatures;
        uint256 votable;      // everyone who could vote at the snapshot
        uint8 viewerVote;     // 0 = not voted, 1 = against, 2 = for, 3 = abstain
        bool viewerSigned;
        uint256 viewerWeight; // voting weight at the proposal's snapshot
    }

    struct Info {
        string version;
        string daoName;
        string template;
        string charter;
        string tokenName;
        string tokenSymbol;
        uint8 model;
        bool oneMemberOneVote;
        bool transferable;
        address admin;
        uint16 quorumBps;
        uint16 approvalBps;
        uint32 votingPeriod;
        uint256 proposalThreshold;
        uint8 threshold;
        address[] signers;
        uint256 totalSupply;
        uint256 treasuryEth;
        uint256 treasuryTokens;
        uint256 holderCount;
        uint256 proposalCount;
        uint256 createdAtBlock;
        uint256 joinAmount;
    }

    // ---------------------------------------------------------------- token
    string public name;
    string public symbol;
    uint8 public constant decimals = 18;
    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    mapping(address => address) private _delegatee;
    mapping(address => Checkpoint[]) private _votes;
    Checkpoint[] private _supplyCk;
    Checkpoint[] private _holderCk;
    address[] private _holders;
    mapping(address => uint256) private _holderIdx; // 1-based

    // ---------------------------------------------------------------- DAO
    string public daoName;
    string public template;
    string public charter;
    address public admin;
    uint256 public createdAtBlock;
    uint8 public model;
    bool public oneMemberOneVote;
    bool public transferable;

    uint16 public quorumBps;
    uint16 public approvalBps;
    uint32 public votingPeriod;
    uint256 public proposalThreshold;
    uint256 public joinAmount;                 // tokens join() gives once; 0 = membership closed
    mapping(address => bool) public hasJoined;

    address[] private _signers;
    mapping(address => bool) public isSigner;
    uint8 public threshold;

    uint256 public proposalCount;
    mapping(uint256 => Proposal) private _proposals;
    mapping(uint256 => mapping(address => uint8)) private _voteOf;
    mapping(uint256 => mapping(address => bool)) private _signed;

    // ---------------------------------------------------------------- events
    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    event DelegateChanged(address indexed delegator, address indexed fromDelegate, address indexed toDelegate);
    event DAOCreated(address indexed admin, string daoName, string template, uint8 model);
    event ProposalCreated(uint256 indexed id, address indexed proposer, uint8 action, address target, uint256 value, uint64 deadline, string title);
    event VoteCast(uint256 indexed id, address indexed voter, uint8 support, uint256 weight);
    event Signed(uint256 indexed id, address indexed signer);
    event Unsigned(uint256 indexed id, address indexed signer);
    event ProposalExecuted(uint256 indexed id);
    event ProposalCanceled(uint256 indexed id, address indexed by);
    event SignerAdded(address indexed signer);
    event SignerRemoved(address indexed signer);
    event ThresholdChanged(uint8 threshold);
    event RulesChanged(uint16 quorumBps, uint16 approvalBps, uint32 votingPeriod, uint256 proposalThreshold);
    event CharterChanged(string charter);
    event AdminRenounced(address indexed previousAdmin);
    event Deposit(address indexed from, uint256 amount);
    event Joined(address indexed member, uint256 amount);
    event JoinAmountChanged(uint256 amount);

    // ---------------------------------------------------------------- errors
    error NotAdmin();
    error NotSigner();
    error CannotPropose();
    error BadModel();
    error BadThreshold();
    error BadQuorum();
    error BadApproval();
    error BadPeriod();
    error BadText();
    error BadAction();
    error BadValue();
    error BadSupport();
    error InvalidAddress();
    error AlreadySigner();
    error TooManySigners();
    error LastSigner();
    error BoardDisabled();
    error LengthMismatch();
    error TooMany();
    error UnknownProposal();
    error VotingClosed();
    error VotingDisabled();
    error AlreadyVoted();
    error NoVotingPower();
    error NotSucceeded();
    error NotEnoughSignatures();
    error AlreadySigned();
    error NotSignedYet();
    error ProposalDefeated();
    error AlreadyFinalized();
    error NotAllowed();
    error InsufficientBalance();
    error InsufficientAllowance();
    error NonTransferable();
    error DelegationDisabled();
    error TreasuryEthLow();
    error TreasuryTokensLow();
    error EthTransferFailed();
    error SupplyOverflow();
    error TransferableMembers();
    error JoinClosed();
    error AlreadyJoined();

    modifier onlyAdmin() {
        if (admin == address(0) || msg.sender != admin) revert NotAdmin();
        _;
    }

    // ================================================================ setup
    constructor(Config memory c) payable {
        if (c.model > MODEL_HYBRID) revert BadModel();
        _checkText(c.daoName, 64);
        _checkText(c.tokenName, 64);
        _checkText(c.tokenSymbol, 11);
        if (bytes(c.template).length > 64 || bytes(c.charter).length > MAX_TEXT) revert BadText();
        // One vote per member only works if membership cannot be split: with transferable
        // tokens one person could send dust to many fresh addresses and gain many votes.
        if (c.oneMemberOneVote && c.transferable) revert TransferableMembers();

        daoName = c.daoName;
        template = c.template;
        charter = c.charter;
        name = c.tokenName;
        symbol = c.tokenSymbol;
        model = c.model;
        oneMemberOneVote = c.oneMemberOneVote;
        transferable = c.transferable;
        admin = msg.sender;
        createdAtBlock = block.number;

        _setRules(c.quorumBps, c.approvalBps, c.votingPeriod, c.proposalThreshold);
        joinAmount = c.joinAmount;

        if (c.model == MODEL_COMMUNITY) {
            if (c.signers.length != 0 || c.threshold != 0) revert BoardDisabled();
        } else {
            for (uint256 i = 0; i < c.signers.length; i++) _addSigner(c.signers[i]);
            _setThreshold(c.threshold);
        }

        if (c.holders.length != c.amounts.length) revert LengthMismatch();
        if (c.holders.length > MAX_BATCH) revert TooMany();
        for (uint256 i = 0; i < c.holders.length; i++) {
            if (c.holders[i] == address(0)) revert InvalidAddress();
            _update(address(0), c.holders[i], c.amounts[i]);
        }
        if (c.treasuryTokens > 0) _update(address(0), address(this), c.treasuryTokens);

        if (msg.value > 0) emit Deposit(msg.sender, msg.value);
        emit DAOCreated(msg.sender, c.daoName, c.template, c.model);
    }

    receive() external payable {
        emit Deposit(msg.sender, msg.value);
    }

    // ================================================================ open membership
    /// @notice Claim joinAmount tokens, once per address.
    function join() external {
        uint256 amount = joinAmount;
        if (amount == 0) revert JoinClosed();
        if (hasJoined[msg.sender]) revert AlreadyJoined();
        hasJoined[msg.sender] = true;
        _update(address(0), msg.sender, amount);
        emit Joined(msg.sender, amount);
    }

    // ================================================================ ERC20
    function transfer(address to, uint256 amount) external returns (bool) {
        _transferChecked(msg.sender, to, amount);
        return true;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        if (allowed != type(uint256).max) {
            if (allowed < amount) revert InsufficientAllowance();
            unchecked { allowance[from][msg.sender] = allowed - amount; }
        }
        _transferChecked(from, to, amount);
        return true;
    }

    function _transferChecked(address from, address to, uint256 amount) internal {
        if (!transferable) revert NonTransferable();
        if (to == address(0)) revert InvalidAddress();
        _update(from, to, amount);
    }

    /// @dev Moves balances, supply, holder list and vote checkpoints in one place.
    function _update(address from, address to, uint256 amount) internal {
        if (from == address(0)) {
            uint256 supply = totalSupply + amount;
            if (supply > type(uint192).max) revert SupplyOverflow();
            totalSupply = supply;
            _push(_supplyCk, supply);
        } else {
            uint256 fromBal = balanceOf[from];
            if (fromBal < amount) revert InsufficientBalance();
            unchecked { balanceOf[from] = fromBal - amount; }
            if (amount > 0 && fromBal == amount) _removeHolder(from);
        }
        uint256 toBal = balanceOf[to];
        balanceOf[to] = toBal + amount;
        if (amount > 0 && toBal == 0) _addHolder(to);

        _moveVotes(delegates(from), delegates(to), amount);
        emit Transfer(from, to, amount);
    }

    // ================================================================ votes & delegation
    /// @notice Who votes with this account's tokens. Every account votes for itself until it delegates.
    function delegates(address account) public view returns (address) {
        address d = _delegatee[account];
        return d == address(0) ? account : d;
    }

    /// @notice Give your voting power to another address (token-weighted DAOs only).
    function delegate(address to) external {
        if (oneMemberOneVote) revert DelegationDisabled();
        if (to == address(0) || to == address(this)) revert InvalidAddress();
        address old = delegates(msg.sender);
        _delegatee[msg.sender] = to;
        emit DelegateChanged(msg.sender, old, to);
        _moveVotes(old, to, balanceOf[msg.sender]);
    }

    function getVotes(address account) public view returns (uint256) {
        Checkpoint[] storage ck = _votes[account];
        return ck.length == 0 ? 0 : ck[ck.length - 1].value;
    }

    function getPastVotes(address account, uint256 blockNumber) external view returns (uint256) {
        if (blockNumber >= block.number) revert BadValue();
        return _at(_votes[account], blockNumber);
    }

    function getPastTotalSupply(uint256 blockNumber) external view returns (uint256) {
        if (blockNumber >= block.number) revert BadValue();
        return _at(_supplyCk, blockNumber);
    }

    function _moveVotes(address src, address dst, uint256 amount) internal {
        if (src == dst || amount == 0) return;
        if (src != address(0)) _push(_votes[src], getVotes(src) - amount);
        if (dst != address(0)) _push(_votes[dst], getVotes(dst) + amount);
    }

    /// @dev Always appends. Overwriting same-block checkpoints would make the gas of a
    ///      transaction depend on block.number, and wallets estimate gas one block early.
    function _push(Checkpoint[] storage ck, uint256 value) internal {
        ck.push(Checkpoint(uint64(block.number), uint192(value)));
    }

    /// @dev Value at the end of `blockNumber`: the last checkpoint written at or before it.
    function _at(Checkpoint[] storage ck, uint256 blockNumber) internal view returns (uint256) {
        uint256 lo = 0;
        uint256 hi = ck.length;
        while (lo < hi) {
            uint256 mid = (lo + hi) / 2;
            if (ck[mid].fromBlock > blockNumber) hi = mid;
            else lo = mid + 1;
        }
        return lo == 0 ? 0 : ck[lo - 1].value;
    }

    function _addHolder(address account) internal {
        if (account == address(this)) return;
        _holders.push(account);
        _holderIdx[account] = _holders.length;
        _push(_holderCk, _holders.length);
    }

    function _removeHolder(address account) internal {
        uint256 idx = _holderIdx[account];
        if (idx == 0) return;
        uint256 last = _holders.length;
        if (idx != last) {
            address moved = _holders[last - 1];
            _holders[idx - 1] = moved;
            _holderIdx[moved] = idx;
        }
        _holders.pop();
        delete _holderIdx[account];
        _push(_holderCk, _holders.length);
    }

    /// @dev Weight of one voter at a snapshot: tokens, or 1 per member in one-member-one-vote DAOs.
    function _weightAt(address account, uint256 snapshot) internal view returns (uint256) {
        uint256 v = _at(_votes[account], snapshot);
        if (oneMemberOneVote) return v > 0 ? 1 : 0;
        return v;
    }

    /// @dev Everyone who could vote at the snapshot. Treasury tokens never vote.
    function _votableAt(uint256 snapshot) internal view returns (uint256) {
        if (oneMemberOneVote) return _at(_holderCk, snapshot);
        uint256 supply = _at(_supplyCk, snapshot);
        uint256 treasury = _at(_votes[address(this)], snapshot);
        return supply > treasury ? supply - treasury : 0;
    }

    // ================================================================ proposals
    function canPropose(address account) public view returns (bool) {
        if (account == admin && admin != address(0)) return true;
        if (isSigner[account]) return true;
        if (model == MODEL_BOARD) return false;
        uint256 need = proposalThreshold == 0 ? 1 : proposalThreshold;
        return getVotes(account) >= need;
    }

    function propose(
        uint8 action,
        address target,
        uint256 value,
        string calldata title,
        string calldata description
    ) external returns (uint256 id) {
        if (!canPropose(msg.sender)) revert CannotPropose();
        _checkText(title, 200);
        if (bytes(description).length > MAX_TEXT) revert BadText();
        _validateAction(action, target, value, description);

        // Snapshot = the previous block, which is final. No same-block tricks, and gas
        // estimation (run against the latest block) agrees with the mined transaction.
        uint256 snapshot = block.number - 1;

        id = ++proposalCount;
        Proposal storage p = _proposals[id];
        p.proposer = msg.sender;
        p.action = action;
        p.target = target;
        p.value = value;
        p.snapshotBlock = uint64(snapshot);
        p.createdAt = uint64(block.timestamp);
        p.deadline = model == MODEL_BOARD ? 0 : uint64(block.timestamp + votingPeriod);
        p.quorumBps = quorumBps;
        p.approvalBps = approvalBps;
        p.title = title;
        p.description = description;

        emit ProposalCreated(id, msg.sender, action, target, value, p.deadline, title);

        // A board member who opens a proposal signs it at the same time.
        if (model != MODEL_COMMUNITY && isSigner[msg.sender]) {
            _signed[id][msg.sender] = true;
            emit Signed(id, msg.sender);
        }
    }

    /// @param support 0 = against, 1 = for, 2 = abstain
    function castVote(uint256 id, uint8 support) external {
        Proposal storage p = _get(id);
        if (model == MODEL_BOARD) revert VotingDisabled();
        if (support > 2) revert BadSupport();
        if (p.executed || p.canceled || block.timestamp >= p.deadline) revert VotingClosed();
        if (_voteOf[id][msg.sender] != 0) revert AlreadyVoted();
        uint256 weight = _weightAt(msg.sender, p.snapshotBlock);
        if (weight == 0) revert NoVotingPower();

        _voteOf[id][msg.sender] = support + 1;
        if (support == 1) p.forVotes += weight;
        else if (support == 0) p.againstVotes += weight;
        else p.abstainVotes += weight;
        emit VoteCast(id, msg.sender, support, weight);
    }

    function sign(uint256 id) external {
        if (!isSigner[msg.sender]) revert NotSigner();
        Proposal storage p = _get(id);
        if (p.executed || p.canceled) revert AlreadyFinalized();
        if (state(id) == State.Defeated) revert ProposalDefeated();
        if (_signed[id][msg.sender]) revert AlreadySigned();
        _signed[id][msg.sender] = true;
        emit Signed(id, msg.sender);
    }

    function unsign(uint256 id) external {
        Proposal storage p = _get(id);
        if (p.executed || p.canceled) revert AlreadyFinalized();
        if (!_signed[id][msg.sender]) revert NotSignedYet();
        _signed[id][msg.sender] = false;
        emit Unsigned(id, msg.sender);
    }

    /// @notice Signatures from the current board members only.
    function signatureCount(uint256 id) public view returns (uint256 count) {
        for (uint256 i = 0; i < _signers.length; i++) {
            if (_signed[id][_signers[i]]) count++;
        }
    }

    function execute(uint256 id) external {
        Proposal storage p = _get(id);
        if (state(id) != State.Succeeded) revert NotSucceeded();
        if (model != MODEL_COMMUNITY && signatureCount(id) < threshold) revert NotEnoughSignatures();
        p.executed = true; // effects before the payment: no re-entrancy (The DAO, 2016)
        _run(p);
        emit ProposalExecuted(id);
    }

    function cancel(uint256 id) external {
        Proposal storage p = _get(id);
        if (p.executed || p.canceled) revert AlreadyFinalized();
        if (msg.sender != p.proposer && (admin == address(0) || msg.sender != admin)) revert NotAllowed();
        p.canceled = true;
        emit ProposalCanceled(id, msg.sender);
    }

    function state(uint256 id) public view returns (State) {
        Proposal storage p = _get(id);
        if (p.canceled) return State.Canceled;
        if (p.executed) return State.Executed;
        if (model == MODEL_BOARD) return State.Succeeded; // waiting for signatures
        if (block.timestamp < p.deadline) return _decidedEarly(p) ? State.Succeeded : State.Active;
        return _passed(p) ? State.Succeeded : State.Defeated;
    }

    /// @notice Votes that could be cast on a proposal: supply at the snapshot minus the treasury,
    ///         or the number of members in one-member-one-vote DAOs.
    function votableSupply(uint256 id) public view returns (uint256) {
        return _votableAt(_get(id).snapshotBlock);
    }

    function _quorumReached(Proposal storage p, uint256 votable) internal view returns (bool) {
        uint256 cast = p.forVotes + p.againstVotes + p.abstainVotes;
        return cast * 10000 >= uint256(p.quorumBps) * votable;
    }

    function _supportOk(uint256 forVotes, uint256 againstVotes, uint16 bps) internal pure returns (bool) {
        return forVotes > againstVotes && forVotes * 10000 >= uint256(bps) * (forVotes + againstVotes);
    }

    function _passed(Proposal storage p) internal view returns (bool) {
        return _quorumReached(p, _votableAt(p.snapshotBlock)) && _supportOk(p.forVotes, p.againstVotes, p.approvalBps);
    }

    /// @dev The result can no longer change: quorum is met and even if every remaining voter
    ///      voted against, the proposal would still pass.
    function _decidedEarly(Proposal storage p) internal view returns (bool) {
        uint256 votable = _votableAt(p.snapshotBlock);
        if (!_quorumReached(p, votable)) return false;
        uint256 cast = p.forVotes + p.againstVotes + p.abstainVotes;
        uint256 remaining = votable > cast ? votable - cast : 0;
        return _supportOk(p.forVotes, p.againstVotes + remaining, p.approvalBps);
    }

    function _validateAction(uint8 action, address target, uint256 value, string calldata description) internal view {
        if (action > uint8(Action.SetCharter)) revert BadAction();
        Action a = Action(action);
        if (a == Action.SendEth || a == Action.Mint || a == Action.SendToken) {
            if (target == address(0)) revert InvalidAddress();
            if (value == 0) revert BadValue();
        } else if (a == Action.AddSigner || a == Action.RemoveSigner || a == Action.SetThreshold) {
            if (model == MODEL_COMMUNITY) revert BoardDisabled();
            if (a == Action.AddSigner) {
                if (target == address(0) || target == address(this)) revert InvalidAddress();
                if (isSigner[target]) revert AlreadySigner();
                if (_signers.length >= MAX_SIGNERS) revert TooManySigners();
            } else if (a == Action.RemoveSigner) {
                if (!isSigner[target]) revert NotSigner();
                if (_signers.length <= 1) revert LastSigner();
            } else if (value == 0 || value > _signers.length) {
                revert BadThreshold();
            }
        } else if (a == Action.SetQuorum) {
            if (value > 10000) revert BadQuorum();
        } else if (a == Action.SetApproval) {
            if (value < 5000 || value > 10000) revert BadApproval();
        } else if (a == Action.SetVotingPeriod) {
            if (value < MIN_PERIOD || value > MAX_PERIOD) revert BadPeriod();
        } else if (a == Action.SetProposalThreshold) {
            if (value > totalSupply) revert BadValue();
        } else if (a == Action.SetCharter) {
            if (bytes(description).length == 0) revert BadText();
        }
    }

    function _run(Proposal storage p) internal {
        Action a = Action(p.action);
        if (a == Action.SendEth) {
            if (address(this).balance < p.value) revert TreasuryEthLow();
            (bool ok, ) = payable(p.target).call{value: p.value}("");
            if (!ok) revert EthTransferFailed();
        } else if (a == Action.Mint) {
            _update(address(0), p.target, p.value);
        } else if (a == Action.SendToken) {
            if (balanceOf[address(this)] < p.value) revert TreasuryTokensLow();
            _update(address(this), p.target, p.value);
        } else if (a == Action.AddSigner) {
            _addSigner(p.target);
        } else if (a == Action.RemoveSigner) {
            _removeSigner(p.target);
        } else if (a == Action.SetThreshold) {
            _setThreshold(p.value);
        } else if (a == Action.SetQuorum) {
            _setRules(p.value, approvalBps, votingPeriod, proposalThreshold);
        } else if (a == Action.SetApproval) {
            _setRules(quorumBps, p.value, votingPeriod, proposalThreshold);
        } else if (a == Action.SetVotingPeriod) {
            _setRules(quorumBps, approvalBps, p.value, proposalThreshold);
        } else if (a == Action.SetProposalThreshold) {
            _setRules(quorumBps, approvalBps, votingPeriod, p.value);
        } else if (a == Action.SetCharter) {
            charter = p.description;
            emit CharterChanged(p.description);
        }
    }

    function _get(uint256 id) internal view returns (Proposal storage p) {
        if (id == 0 || id > proposalCount) revert UnknownProposal();
        p = _proposals[id];
    }

    // ================================================================ board & rules
    function _addSigner(address s) internal {
        if (model == MODEL_COMMUNITY) revert BoardDisabled();
        if (s == address(0) || s == address(this)) revert InvalidAddress();
        if (isSigner[s]) revert AlreadySigner();
        if (_signers.length >= MAX_SIGNERS) revert TooManySigners();
        _signers.push(s);
        isSigner[s] = true;
        emit SignerAdded(s);
    }

    function _removeSigner(address s) internal {
        if (!isSigner[s]) revert NotSigner();
        uint256 len = _signers.length;
        if (len <= 1) revert LastSigner();
        for (uint256 i = 0; i < len; i++) {
            if (_signers[i] == s) {
                _signers[i] = _signers[len - 1];
                _signers.pop();
                break;
            }
        }
        isSigner[s] = false;
        emit SignerRemoved(s);
        if (threshold > _signers.length) {
            threshold = uint8(_signers.length);
            emit ThresholdChanged(threshold);
        }
    }

    function _setThreshold(uint256 m) internal {
        if (model == MODEL_COMMUNITY) revert BoardDisabled();
        if (m == 0 || m > _signers.length) revert BadThreshold();
        threshold = uint8(m);
        emit ThresholdChanged(uint8(m));
    }

    function _setRules(uint256 q, uint256 a, uint256 period, uint256 pThreshold) internal {
        if (q > 10000) revert BadQuorum();
        if (a < 5000 || a > 10000) revert BadApproval();
        if (period < MIN_PERIOD || period > MAX_PERIOD) revert BadPeriod();
        quorumBps = uint16(q);
        approvalBps = uint16(a);
        votingPeriod = uint32(period);
        proposalThreshold = pThreshold;
        emit RulesChanged(uint16(q), uint16(a), uint32(period), pThreshold);
    }

    function _checkText(string memory s, uint256 maxLen) internal pure {
        uint256 len = bytes(s).length;
        if (len == 0 || len > maxLen) revert BadText();
    }

    // ================================================================ founder (setup phase)
    function mint(address to, uint256 amount) external onlyAdmin {
        if (to == address(0)) revert InvalidAddress();
        _update(address(0), to, amount);
    }

    /// @notice Airdrop: mint to many addresses in one transaction.
    function mintBatch(address[] calldata to, uint256[] calldata amounts) external onlyAdmin {
        if (to.length != amounts.length) revert LengthMismatch();
        if (to.length > MAX_BATCH) revert TooMany();
        for (uint256 i = 0; i < to.length; i++) {
            if (to[i] == address(0)) revert InvalidAddress();
            _update(address(0), to[i], amounts[i]);
        }
    }

    function addSigner(address s) external onlyAdmin {
        _addSigner(s);
    }

    function removeSigner(address s) external onlyAdmin {
        _removeSigner(s);
    }

    function setThreshold(uint8 m) external onlyAdmin {
        _setThreshold(m);
    }

    function setRules(uint16 q, uint16 a, uint32 period, uint256 pThreshold) external onlyAdmin {
        _setRules(q, a, period, pThreshold);
    }

    /// @notice Open (amount > 0) or close (0) membership through join().
    function setJoinAmount(uint256 amount) external onlyAdmin {
        joinAmount = amount;
        emit JoinAmountChanged(amount);
    }

    function setCharter(string calldata c) external onlyAdmin {
        if (bytes(c).length > MAX_TEXT) revert BadText();
        charter = c;
        emit CharterChanged(c);
    }

    /// @notice End the setup phase. Afterwards only proposals can change this DAO.
    function renounceAdmin() external onlyAdmin {
        emit AdminRenounced(admin);
        admin = address(0);
    }

    // ================================================================ views
    function getSigners() external view returns (address[] memory) {
        return _signers;
    }

    function voteOf(uint256 id, address voter) external view returns (uint8) {
        return _voteOf[id][voter];
    }

    function hasSigned(uint256 id, address signer) external view returns (bool) {
        return _signed[id][signer];
    }

    function getProposal(uint256 id) external view returns (Proposal memory) {
        return _get(id);
    }

    /// @notice One call for the UI: proposals [fromId, toId] with state and the viewer's position.
    function getProposals(uint256 fromId, uint256 toId, address viewer) external view returns (ProposalView[] memory out) {
        if (fromId == 0) fromId = 1;
        if (toId > proposalCount) toId = proposalCount;
        if (fromId > toId) return new ProposalView[](0);
        out = new ProposalView[](toId - fromId + 1);
        for (uint256 id = fromId; id <= toId; id++) {
            ProposalView memory v = out[id - fromId];
            Proposal storage p = _proposals[id];
            v.id = id;
            v.p = p;
            v.state = uint8(state(id));
            v.signatures = signatureCount(id);
            v.votable = _votableAt(p.snapshotBlock);
            v.viewerVote = _voteOf[id][viewer];
            v.viewerSigned = _signed[id][viewer];
            v.viewerWeight = _weightAt(viewer, p.snapshotBlock);
        }
    }

    /// @notice Current members (token holders, treasury excluded) with balance, votes and delegate.
    ///         Paged, so a list grown with dust transfers cannot break the call.
    function getHolders(uint256 start, uint256 count)
        external
        view
        returns (address[] memory accounts, uint256[] memory balances, uint256[] memory votes, address[] memory delegatedTo)
    {
        uint256 total = _holders.length;
        uint256 end = start + count > total ? total : start + count;
        uint256 n = end > start ? end - start : 0;
        accounts = new address[](n);
        balances = new uint256[](n);
        votes = new uint256[](n);
        delegatedTo = new address[](n);
        for (uint256 i = 0; i < n; i++) {
            address a = _holders[start + i];
            accounts[i] = a;
            balances[i] = balanceOf[a];
            votes[i] = getVotes(a);
            delegatedTo[i] = delegates(a);
        }
    }

    function info() external view returns (Info memory i) {
        i.version = VERSION;
        i.daoName = daoName;
        i.template = template;
        i.charter = charter;
        i.tokenName = name;
        i.tokenSymbol = symbol;
        i.model = model;
        i.oneMemberOneVote = oneMemberOneVote;
        i.transferable = transferable;
        i.admin = admin;
        i.quorumBps = quorumBps;
        i.approvalBps = approvalBps;
        i.votingPeriod = votingPeriod;
        i.proposalThreshold = proposalThreshold;
        i.threshold = threshold;
        i.signers = _signers;
        i.totalSupply = totalSupply;
        i.treasuryEth = address(this).balance;
        i.treasuryTokens = balanceOf[address(this)];
        i.holderCount = _holders.length;
        i.proposalCount = proposalCount;
        i.createdAtBlock = createdAtBlock;
        i.joinAmount = joinAmount;
    }
}
