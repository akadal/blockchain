// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title AkadalDeFi: a small DeFi market for the classroom DeFi studio.
/// @notice One contract, one address:
///   - an ERC-20 token (the market's token),
///   - an ETH/token pool with the constant product rule x * y = k and a 0.3 % fee,
///   - MakerDAO-style borrowing: lock ETH as collateral, borrow newly minted tokens,
///     repaying burns them; the pool's spot price is the price oracle,
///   - liquidation of unsafe vaults by anyone, with a bonus,
///   - a farm that pays newly minted tokens to staked pool shares,
///   - an optional free claim so every student can start with some tokens.
/// @dev Everything is fixed at deployment; there is no owner and no admin function.
contract AkadalDeFi {
    string public constant VERSION = "AkadalDeFi/1";
    uint256 private constant WAD = 1e18;
    uint256 public constant FEE_BPS = 30;
    uint256 public constant MIN_LIQUIDITY = 1000;
    uint256 public constant MIN_LAUNCH_ETH = 0.01 ether;
    uint256 private constant MAX_SUPPLY = 1e36;
    uint256 private constant MAX_INDEX = 1e36;

    struct Config {
        string name;
        string symbol;
        string template;
        string description;
        uint256 tokensPerEth;      // launch price: token wei per 1 ETH, WAD
        uint256 creatorTokens;     // minted to the creator at launch
        uint256 claimAmount;       // free tokens once per address, 0 = off
        uint256 maxLtvBps;         // borrow limit: debt <= collateral value * maxLtv
        uint256 liqThresholdBps;   // liquidation when debt > collateral value * threshold
        uint256 liqBonusBps;       // extra collateral the liquidator receives
        uint256 borrowRatePerSec;  // interest per second, WAD
        uint256 rewardPerSec;      // farm reward in token wei per second, 0 = off
    }

    struct Info {
        string version;
        string name;
        string symbol;
        string template;
        string description;
        address creator;
        uint256 createdAtBlock;
        uint256 totalSupply;
        uint256 reserveEth;
        uint256 reserveToken;
        uint256 totalShares;
        uint256 swapCount;
        uint256 volumeEth;
        uint256 claimAmount;
        uint256 maxLtvBps;
        uint256 liqThresholdBps;
        uint256 liqBonusBps;
        uint256 borrowRatePerSec;
        uint256 totalDebt;
        uint256 totalCollateral;
        uint256 borrowerCount;
        uint256 rewardPerSec;
        uint256 totalStaked;
    }

    struct Account {
        uint256 tokens;
        uint256 shares;         // free pool shares (not staked)
        uint256 staked;
        uint256 pendingReward;
        bool claimed;
        uint256 collateral;
        uint256 debt;
        uint256 maxBorrow;      // total debt allowed at the current price
        uint256 healthBps;      // 10000 = exactly at the liquidation line; max when there is no debt
    }

    struct VaultView {
        address owner;
        uint256 collateral;
        uint256 debt;
        uint256 healthBps;
    }

    struct Vault {
        uint256 collateral;
        uint256 scaledDebt;
    }

    // ERC-20
    string public name;
    string public symbol;
    uint8 public constant decimals = 18;
    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    string public template;
    string public description;
    address public immutable creator;
    uint256 public immutable createdAtBlock;

    // Pool
    uint256 public reserveEth;
    uint256 public reserveToken;
    uint256 public totalShares;
    mapping(address => uint256) public sharesOf;
    uint256 public swapCount;
    uint256 public volumeEth;

    // Claim
    uint256 public immutable claimAmount;
    mapping(address => bool) public claimed;

    // Borrowing
    uint256 public immutable maxLtvBps;
    uint256 public immutable liqThresholdBps;
    uint256 public immutable liqBonusBps;
    uint256 public immutable borrowRatePerSec;
    uint256 public debtIndex = WAD;
    uint256 public lastAccrual;
    uint256 public totalScaledDebt;
    uint256 public totalCollateral;
    mapping(address => Vault) public vaultOf;
    address[] public borrowers;
    mapping(address => bool) private _isBorrower;

    // Farm
    uint256 public immutable rewardPerSec;
    uint256 public accRewardPerShare;
    uint256 public lastRewardTime;
    uint256 public totalStaked;
    mapping(address => uint256) public stakedOf;
    mapping(address => uint256) public rewardDebt;

    uint256 private _lock = 1;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    event MarketCreated(address indexed creator, string name, string symbol, string template);
    event Swap(address indexed trader, bool ethIn, uint256 amountIn, uint256 amountOut, uint256 reserveEth, uint256 reserveToken);
    event LiquidityAdded(address indexed provider, uint256 eth, uint256 tokens, uint256 shares);
    event LiquidityRemoved(address indexed provider, uint256 eth, uint256 tokens, uint256 shares);
    event Claimed(address indexed user, uint256 amount);
    event Deposited(address indexed user, uint256 eth);
    event Withdrawn(address indexed user, uint256 eth);
    event Borrowed(address indexed user, uint256 amount);
    event Repaid(address indexed user, uint256 amount);
    event Liquidated(address indexed user, address indexed liquidator, uint256 repaid, uint256 seizedEth);
    event Staked(address indexed user, uint256 shares);
    event Unstaked(address indexed user, uint256 shares);
    event Harvested(address indexed user, uint256 amount);

    error BadInput();
    error BadAddress();
    error InsufficientBalance();
    error InsufficientAllowance();
    error Slippage();
    error ClaimOff();
    error AlreadyClaimed();
    error NotEnoughCollateral();
    error NoDebt();
    error Healthy();
    error FarmOff();
    error NothingToHarvest();
    error PaymentFailed();
    error Reentrancy();

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrancy();
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor(Config memory c) payable {
        if (bytes(c.name).length == 0 || bytes(c.name).length > 64) revert BadInput();
        if (bytes(c.symbol).length == 0 || bytes(c.symbol).length > 11) revert BadInput();
        if (bytes(c.template).length > 32 || bytes(c.description).length > 1000) revert BadInput();
        if (msg.value < MIN_LAUNCH_ETH || c.tokensPerEth == 0) revert BadInput();
        if (c.maxLtvBps < 1000 || c.maxLtvBps > 9000) revert BadInput();
        if (c.liqThresholdBps <= c.maxLtvBps || c.liqThresholdBps > 9500) revert BadInput();
        if (c.liqBonusBps > 3000) revert BadInput();
        // At the liquidation line the collateral must still cover debt plus bonus,
        // otherwise every liquidation leaves bad debt behind.
        if (c.liqThresholdBps * (10000 + c.liqBonusBps) > 1e8) revert BadInput();
        if (c.borrowRatePerSec > 1e15 || c.rewardPerSec > 1e21) revert BadInput();
        if (c.creatorTokens > 1e30 || c.claimAmount > 1e27 || c.tokensPerEth > 1e30) revert BadInput();

        name = c.name;
        symbol = c.symbol;
        template = c.template;
        description = c.description;
        creator = msg.sender;
        createdAtBlock = block.number;
        claimAmount = c.claimAmount;
        maxLtvBps = c.maxLtvBps;
        liqThresholdBps = c.liqThresholdBps;
        liqBonusBps = c.liqBonusBps;
        borrowRatePerSec = c.borrowRatePerSec;
        rewardPerSec = c.rewardPerSec;
        lastAccrual = block.timestamp;
        lastRewardTime = block.timestamp;

        uint256 poolTokens = msg.value * c.tokensPerEth / WAD;
        if (poolTokens == 0) revert BadInput();
        _mint(address(this), poolTokens);
        reserveEth = msg.value;
        reserveToken = poolTokens;
        totalShares = msg.value; // MIN_LIQUIDITY of them belong to nobody and keep the pool alive
        sharesOf[msg.sender] = msg.value - MIN_LIQUIDITY;
        if (c.creatorTokens > 0) _mint(msg.sender, c.creatorTokens);

        emit MarketCreated(msg.sender, c.name, c.symbol, c.template);
        emit LiquidityAdded(msg.sender, msg.value, poolTokens, msg.value - MIN_LIQUIDITY);
    }

    // ------------------------------------------------------------------ ERC-20

    function transfer(address to, uint256 amount) external returns (bool) {
        if (to == address(this)) revert BadAddress();
        _transfer(msg.sender, to, amount);
        return true;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        if (spender == address(0)) revert BadAddress();
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        if (to == address(this)) revert BadAddress();
        uint256 a = allowance[from][msg.sender];
        if (a != type(uint256).max) {
            if (a < amount) revert InsufficientAllowance();
            allowance[from][msg.sender] = a - amount;
        }
        _transfer(from, to, amount);
        return true;
    }

    // ------------------------------------------------------------------ claim

    function claim() external {
        if (claimAmount == 0) revert ClaimOff();
        if (claimed[msg.sender]) revert AlreadyClaimed();
        claimed[msg.sender] = true;
        _mint(msg.sender, claimAmount);
        emit Claimed(msg.sender, claimAmount);
    }

    // ------------------------------------------------------------------ pool

    function swapEthForTokens(uint256 minOut) external payable nonReentrant returns (uint256 out) {
        if (msg.value == 0) revert BadInput();
        out = _amountOut(msg.value, reserveEth, reserveToken);
        if (out == 0 || out < minOut) revert Slippage();
        reserveEth += msg.value;
        reserveToken -= out;
        swapCount += 1;
        volumeEth += msg.value;
        _transfer(address(this), msg.sender, out);
        emit Swap(msg.sender, true, msg.value, out, reserveEth, reserveToken);
    }

    function swapTokensForEth(uint256 amountIn, uint256 minOut) external nonReentrant returns (uint256 out) {
        if (amountIn == 0) revert BadInput();
        out = _amountOut(amountIn, reserveToken, reserveEth);
        if (out == 0 || out < minOut) revert Slippage();
        _transfer(msg.sender, address(this), amountIn);
        reserveToken += amountIn;
        reserveEth -= out;
        swapCount += 1;
        volumeEth += out;
        emit Swap(msg.sender, false, amountIn, out, reserveEth, reserveToken);
        _sendEth(msg.sender, out);
    }

    /// @notice Add ETH and the matching amount of tokens at the current pool ratio.
    function addLiquidity(uint256 maxTokens) external payable nonReentrant returns (uint256 shares) {
        if (msg.value == 0) revert BadInput();
        uint256 tokens = msg.value * reserveToken / reserveEth + 1;
        if (tokens > maxTokens) revert Slippage();
        shares = msg.value * totalShares / reserveEth;
        if (shares == 0) revert BadInput();
        _transfer(msg.sender, address(this), tokens);
        reserveEth += msg.value;
        reserveToken += tokens;
        totalShares += shares;
        sharesOf[msg.sender] += shares;
        emit LiquidityAdded(msg.sender, msg.value, tokens, shares);
    }

    function removeLiquidity(uint256 shares, uint256 minEth, uint256 minTokens) external nonReentrant returns (uint256 ethOut, uint256 tokensOut) {
        if (shares == 0 || shares > sharesOf[msg.sender]) revert BadInput();
        ethOut = shares * reserveEth / totalShares;
        tokensOut = shares * reserveToken / totalShares;
        if (ethOut < minEth || tokensOut < minTokens) revert Slippage();
        sharesOf[msg.sender] -= shares;
        totalShares -= shares;
        reserveEth -= ethOut;
        reserveToken -= tokensOut;
        _transfer(address(this), msg.sender, tokensOut);
        emit LiquidityRemoved(msg.sender, ethOut, tokensOut, shares);
        _sendEth(msg.sender, ethOut);
    }

    function quote(bool ethIn, uint256 amountIn) external view returns (uint256) {
        return ethIn ? _amountOut(amountIn, reserveEth, reserveToken) : _amountOut(amountIn, reserveToken, reserveEth);
    }

    // ------------------------------------------------------------------ borrowing

    function deposit() external payable {
        if (msg.value == 0) revert BadInput();
        _accrue();
        Vault storage v = vaultOf[msg.sender];
        v.collateral += msg.value;
        totalCollateral += msg.value;
        if (!_isBorrower[msg.sender]) {
            _isBorrower[msg.sender] = true;
            borrowers.push(msg.sender);
        }
        emit Deposited(msg.sender, msg.value);
    }

    function withdraw(uint256 amount) external nonReentrant {
        _accrue();
        Vault storage v = vaultOf[msg.sender];
        if (amount == 0 || amount > v.collateral) revert BadInput();
        uint256 left = v.collateral - amount;
        uint256 debt = _debt(v.scaledDebt, debtIndex);
        if (debt > 0 && debt * 10000 > _value(left) * maxLtvBps) revert NotEnoughCollateral();
        v.collateral = left;
        totalCollateral -= amount;
        emit Withdrawn(msg.sender, amount);
        _sendEth(msg.sender, amount);
    }

    function borrow(uint256 amount) external {
        if (amount == 0) revert BadInput();
        _accrue();
        Vault storage v = vaultOf[msg.sender];
        uint256 debt = _debt(v.scaledDebt, debtIndex) + amount;
        if (debt * 10000 > _value(v.collateral) * maxLtvBps) revert NotEnoughCollateral();
        // The spot price can be pushed with borrow-and-dump loops; this cap keeps the
        // arithmetic far from overflow when students try it.
        if (totalSupply + amount > MAX_SUPPLY) revert BadInput();
        uint256 scaled = (amount * WAD + debtIndex - 1) / debtIndex;
        v.scaledDebt += scaled;
        totalScaledDebt += scaled;
        _mint(msg.sender, amount);
        emit Borrowed(msg.sender, amount);
    }

    /// @notice Repay up to `amount` of your own debt; the tokens are burned.
    function repay(uint256 amount) external {
        _accrue();
        Vault storage v = vaultOf[msg.sender];
        uint256 debt = _debt(v.scaledDebt, debtIndex);
        if (debt == 0) revert NoDebt();
        if (amount == 0) revert BadInput();
        if (amount > debt) amount = debt;
        _burn(msg.sender, amount);
        _reduceDebt(v, amount, debt);
        emit Repaid(msg.sender, amount);
    }

    /// @notice Repay part or all of an unsafe vault's debt and take its ETH at the pool
    ///         price plus the liquidation bonus.
    function liquidate(address user, uint256 amount) external nonReentrant {
        _accrue();
        Vault storage v = vaultOf[user];
        uint256 debt = _debt(v.scaledDebt, debtIndex);
        if (debt == 0) revert NoDebt();
        if (debt * 10000 <= _value(v.collateral) * liqThresholdBps) revert Healthy();
        if (amount == 0) revert BadInput();
        if (amount > debt) amount = debt;
        // Never take more tokens than the whole collateral is worth (price + bonus).
        uint256 unit = reserveEth * (10000 + liqBonusBps);
        uint256 cover = (v.collateral * reserveToken * 10000 + unit - 1) / unit;
        if (amount > cover) amount = cover;
        if (amount == 0) revert BadInput();
        uint256 seized = amount * unit / (reserveToken * 10000);
        if (seized > v.collateral) seized = v.collateral;
        _burn(msg.sender, amount);
        _reduceDebt(v, amount, debt);
        v.collateral -= seized;
        totalCollateral -= seized;
        emit Liquidated(user, msg.sender, amount, seized);
        if (seized > 0) _sendEth(msg.sender, seized);
    }

    // ------------------------------------------------------------------ farm

    function stake(uint256 shares) external {
        if (rewardPerSec == 0) revert FarmOff();
        if (shares == 0 || shares > sharesOf[msg.sender]) revert BadInput();
        _updateFarm();
        _harvest(msg.sender);
        sharesOf[msg.sender] -= shares;
        stakedOf[msg.sender] += shares;
        totalStaked += shares;
        rewardDebt[msg.sender] = stakedOf[msg.sender] * accRewardPerShare / WAD;
        emit Staked(msg.sender, shares);
    }

    function unstake(uint256 shares) external {
        if (shares == 0 || shares > stakedOf[msg.sender]) revert BadInput();
        _updateFarm();
        _harvest(msg.sender);
        stakedOf[msg.sender] -= shares;
        totalStaked -= shares;
        sharesOf[msg.sender] += shares;
        rewardDebt[msg.sender] = stakedOf[msg.sender] * accRewardPerShare / WAD;
        emit Unstaked(msg.sender, shares);
    }

    function harvest() external {
        _updateFarm();
        if (_harvest(msg.sender) == 0) revert NothingToHarvest();
    }

    // ------------------------------------------------------------------ views for the studio

    function info() external view returns (Info memory i) {
        i.version = VERSION;
        i.name = name;
        i.symbol = symbol;
        i.template = template;
        i.description = description;
        i.creator = creator;
        i.createdAtBlock = createdAtBlock;
        i.totalSupply = totalSupply;
        i.reserveEth = reserveEth;
        i.reserveToken = reserveToken;
        i.totalShares = totalShares;
        i.swapCount = swapCount;
        i.volumeEth = volumeEth;
        i.claimAmount = claimAmount;
        i.maxLtvBps = maxLtvBps;
        i.liqThresholdBps = liqThresholdBps;
        i.liqBonusBps = liqBonusBps;
        i.borrowRatePerSec = borrowRatePerSec;
        i.totalDebt = _debt(totalScaledDebt, _indexNow());
        i.totalCollateral = totalCollateral;
        i.borrowerCount = borrowers.length;
        i.rewardPerSec = rewardPerSec;
        i.totalStaked = totalStaked;
    }

    function account(address who) external view returns (Account memory a) {
        a.tokens = balanceOf[who];
        a.shares = sharesOf[who];
        a.staked = stakedOf[who];
        a.pendingReward = _pending(who);
        a.claimed = claimed[who];
        Vault storage v = vaultOf[who];
        a.collateral = v.collateral;
        a.debt = _debt(v.scaledDebt, _indexNow());
        uint256 value = _value(v.collateral);
        a.maxBorrow = value * maxLtvBps / 10000;
        a.healthBps = _health(value, a.debt);
    }

    function vaults(uint256 from, uint256 count) external view returns (VaultView[] memory out) {
        uint256 n = borrowers.length;
        if (from >= n) return new VaultView[](0);
        uint256 end = from + count;
        if (count == 0 || end > n) end = n;
        out = new VaultView[](end - from);
        uint256 idx = _indexNow();
        for (uint256 k = from; k < end; k++) {
            address u = borrowers[k];
            Vault storage v = vaultOf[u];
            uint256 debt = _debt(v.scaledDebt, idx);
            out[k - from] = VaultView(u, v.collateral, debt, _health(_value(v.collateral), debt));
        }
    }

    function pendingReward(address who) external view returns (uint256) {
        return _pending(who);
    }

    // ------------------------------------------------------------------ internals

    function _amountOut(uint256 amountIn, uint256 rIn, uint256 rOut) private pure returns (uint256) {
        uint256 inWithFee = amountIn * (10000 - FEE_BPS);
        return inWithFee * rOut / (rIn * 10000 + inWithFee);
    }

    /// Collateral value in tokens at the pool's spot price.
    function _value(uint256 eth) private view returns (uint256) {
        return eth * reserveToken / reserveEth;
    }

    function _health(uint256 value, uint256 debt) private view returns (uint256) {
        if (debt == 0) return type(uint256).max;
        return value * liqThresholdBps / debt;
    }

    function _debt(uint256 scaled, uint256 idx) private pure returns (uint256) {
        return (scaled * idx + WAD - 1) / WAD;
    }

    function _indexNow() private view returns (uint256) {
        uint256 dt = block.timestamp - lastAccrual;
        if (dt == 0 || totalScaledDebt == 0 || borrowRatePerSec == 0) return debtIndex;
        uint256 idx = debtIndex + debtIndex * borrowRatePerSec * dt / WAD;
        // Interest stops once debts have grown 1e18-fold, so a market left running
        // for weeks at class speed cannot overflow and lock its vaults.
        return idx > MAX_INDEX ? MAX_INDEX : idx;
    }

    function _accrue() private {
        uint256 idx = _indexNow();
        if (idx != debtIndex) debtIndex = idx;
        lastAccrual = block.timestamp;
    }

    function _reduceDebt(Vault storage v, uint256 amount, uint256 debt) private {
        uint256 cut;
        if (amount >= debt) {
            cut = v.scaledDebt;
        } else {
            cut = amount * WAD / debtIndex;
            if (cut == 0) revert BadInput();
            if (cut > v.scaledDebt) cut = v.scaledDebt;
        }
        v.scaledDebt -= cut;
        totalScaledDebt -= cut;
    }

    function _accNow() private view returns (uint256 acc) {
        acc = accRewardPerShare;
        if (block.timestamp > lastRewardTime && totalStaked > 0 && rewardPerSec > 0) {
            acc += (block.timestamp - lastRewardTime) * rewardPerSec * WAD / totalStaked;
        }
    }

    function _updateFarm() private {
        if (block.timestamp <= lastRewardTime) return;
        accRewardPerShare = _accNow();
        lastRewardTime = block.timestamp;
    }

    function _pending(address who) private view returns (uint256) {
        return stakedOf[who] * _accNow() / WAD - rewardDebt[who];
    }

    function _harvest(address who) private returns (uint256 r) {
        uint256 acc = stakedOf[who] * accRewardPerShare / WAD;
        r = acc - rewardDebt[who];
        rewardDebt[who] = acc;
        if (r > 0) {
            _mint(who, r);
            emit Harvested(who, r);
        }
    }

    function _transfer(address from, address to, uint256 amount) private {
        if (to == address(0)) revert BadAddress();
        uint256 b = balanceOf[from];
        if (b < amount) revert InsufficientBalance();
        unchecked { balanceOf[from] = b - amount; }
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
    }

    function _mint(address to, uint256 amount) private {
        totalSupply += amount;
        balanceOf[to] += amount;
        emit Transfer(address(0), to, amount);
    }

    function _burn(address from, uint256 amount) private {
        uint256 b = balanceOf[from];
        if (b < amount) revert InsufficientBalance();
        unchecked { balanceOf[from] = b - amount; }
        totalSupply -= amount;
        emit Transfer(from, address(0), amount);
    }

    function _sendEth(address to, uint256 amount) private {
        (bool ok, ) = payable(to).call{value: amount}("");
        if (!ok) revert PaymentFailed();
    }
}
