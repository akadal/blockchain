// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title AkadalNFT: one NFT collection for the classroom NFT studio.
/// @notice A plain ERC-721 with on-chain metadata, a built-in marketplace with creator
///         royalties, optional soulbound mode (no transfers) and a "used" flag for tickets.
///         Token ids run 1..totalSupply; nothing is ever burned.
/// @dev Metadata (tokenURI) is written once at mint, usually a data: URI built by the studio.
interface IERC721Receiver {
    function onERC721Received(address operator, address from, uint256 tokenId, bytes calldata data) external returns (bytes4);
}

contract AkadalNFT {
    string public constant VERSION = "AkadalNFT/1";
    uint256 public constant MAX_URI_BYTES = 48000; // about 32M gas to store, under the RPC gas cap
    uint256 public constant MAX_BATCH = 100;
    uint256 public constant MAX_ROYALTY_BPS = 2000; // 20 %

    struct Config {
        string name;
        string symbol;
        string description;
        string template;      // studio template key, for icons and the chain list
        uint256 maxSupply;    // 0 = unlimited
        uint256 mintPrice;    // wei, paid by everyone except the creator
        bool publicMint;      // false: only the creator can mint
        uint256 walletLimit;  // mints per address for public minters, 0 = unlimited
        bool transferable;    // false: soulbound, tokens stay where they were minted
        uint256 royaltyBps;   // creator's share of every marketplace sale
    }

    struct Info {
        string version;
        string name;
        string symbol;
        string description;
        string template;
        address creator;
        uint256 maxSupply;
        uint256 mintPrice;
        bool publicMint;
        uint256 walletLimit;
        bool transferable;
        uint256 royaltyBps;
        uint256 totalSupply;
        uint256 listedCount;
        uint256 salesCount;
        uint256 salesVolume;
        uint256 createdAtBlock;
    }

    struct TokenView {
        uint256 id;
        address owner;
        address minter;
        uint256 price;   // 0 = not for sale
        bool used;
    }

    string public name;
    string public symbol;
    string public description;
    string public template;
    address public immutable creator;
    uint256 public immutable maxSupply;
    uint256 public immutable mintPrice;
    bool public immutable publicMint;
    uint256 public immutable walletLimit;
    bool public immutable transferable;
    uint256 public immutable royaltyBps;
    uint256 public immutable createdAtBlock;

    uint256 public totalSupply;
    uint256 public listedCount;
    uint256 public salesCount;
    uint256 public salesVolume;

    mapping(uint256 => address) private _owners;
    mapping(address => uint256) private _balances;
    mapping(uint256 => address) private _tokenApprovals;
    mapping(address => mapping(address => bool)) private _operatorApprovals;
    string[] private _designs;                     // each mint or batch stores its tokenURI once
    mapping(uint256 => uint256) private _designOf;  // token id -> index in _designs
    mapping(uint256 => address) public minterOf;
    mapping(uint256 => uint256) public priceOf;
    mapping(uint256 => bool) public usedOf;
    mapping(address => uint256) public mintedBy;

    uint256 private _lock = 1;

    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);
    event CollectionCreated(address indexed creator, string name, string symbol, string template);
    event Listed(uint256 indexed tokenId, address indexed seller, uint256 price);
    event Unlisted(uint256 indexed tokenId, address indexed seller);
    event Sold(uint256 indexed tokenId, address indexed seller, address indexed buyer, uint256 price, uint256 royalty);
    event Redeemed(uint256 indexed tokenId, address indexed holder);

    error NotCreator();
    error NotOwner();
    error NotAuthorized();
    error NoToken();
    error MintClosed();
    error SoldOut();
    error WrongPayment();
    error WalletLimit();
    error NotTransferable();
    error NotForSale();
    error OwnPurchase();
    error BadAddress();
    error BadInput();
    error AlreadyUsed();
    error UnsafeRecipient();
    error PaymentFailed();
    error Reentrancy();

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrancy();
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor(Config memory c) {
        if (bytes(c.name).length == 0 || bytes(c.name).length > 64) revert BadInput();
        if (bytes(c.symbol).length == 0 || bytes(c.symbol).length > 11) revert BadInput();
        if (bytes(c.description).length > 1000 || bytes(c.template).length > 32) revert BadInput();
        if (c.royaltyBps > MAX_ROYALTY_BPS) revert BadInput();
        name = c.name;
        symbol = c.symbol;
        description = c.description;
        template = c.template;
        creator = msg.sender;
        maxSupply = c.maxSupply;
        mintPrice = c.mintPrice;
        publicMint = c.publicMint;
        walletLimit = c.walletLimit;
        transferable = c.transferable;
        royaltyBps = c.royaltyBps;
        createdAtBlock = block.number;
        emit CollectionCreated(msg.sender, c.name, c.symbol, c.template);
    }

    // ------------------------------------------------------------------ minting

    /// @notice Mint one token to `to`. The creator mints for free; others pay mintPrice
    ///         and only when public minting is on. The fee goes straight to the creator.
    function mint(address to, string calldata uri) external payable nonReentrant returns (uint256 id) {
        if (msg.sender == creator) {
            if (msg.value != 0) revert WrongPayment();
        } else {
            if (!publicMint) revert MintClosed();
            if (msg.value != mintPrice) revert WrongPayment();
            if (walletLimit != 0 && mintedBy[msg.sender] >= walletLimit) revert WalletLimit();
        }
        id = _mintOne(to, _storeDesign(uri));
        if (msg.value > 0) _pay(creator, msg.value);
    }

    /// @notice Creator only: mint the same design to many addresses (certificates, badges).
    function mintBatch(address[] calldata to, string calldata uri) external returns (uint256 firstId) {
        if (msg.sender != creator) revert NotCreator();
        if (to.length == 0 || to.length > MAX_BATCH) revert BadInput();
        firstId = totalSupply + 1;
        uint256 d = _storeDesign(uri);
        for (uint256 i = 0; i < to.length; i++) _mintOne(to[i], d);
    }

    function _storeDesign(string calldata uri) private returns (uint256 d) {
        uint256 n = bytes(uri).length;
        if (n == 0 || n > MAX_URI_BYTES) revert BadInput();
        d = _designs.length;
        _designs.push(uri);
    }

    function _mintOne(address to, uint256 design) private returns (uint256 id) {
        if (to == address(0)) revert BadAddress();
        if (maxSupply != 0 && totalSupply >= maxSupply) revert SoldOut();
        id = ++totalSupply;
        _owners[id] = to;
        _balances[to] += 1;
        _designOf[id] = design;
        minterOf[id] = msg.sender;
        mintedBy[msg.sender] += 1;
        emit Transfer(address(0), to, id);
    }

    // ------------------------------------------------------------------ marketplace

    function list(uint256 id, uint256 price) external {
        if (!transferable) revert NotTransferable();
        if (_ownerOf(id) != msg.sender) revert NotOwner();
        if (price == 0) revert BadInput();
        if (priceOf[id] == 0) listedCount += 1;
        priceOf[id] = price;
        emit Listed(id, msg.sender, price);
    }

    function unlist(uint256 id) external {
        if (_ownerOf(id) != msg.sender) revert NotOwner();
        if (priceOf[id] == 0) revert NotForSale();
        _clearListing(id, msg.sender);
    }

    /// @notice Buy a listed token for exactly its price. The creator's royalty is taken
    ///         from the price, the seller gets the rest.
    function buy(uint256 id) external payable nonReentrant {
        uint256 price = priceOf[id];
        if (price == 0) revert NotForSale();
        if (msg.value != price) revert WrongPayment();
        address seller = _owners[id];
        if (seller == msg.sender) revert OwnPurchase();
        uint256 royalty = seller == creator ? 0 : price * royaltyBps / 10000;
        _move(seller, msg.sender, id); // clears the listing
        salesCount += 1;
        salesVolume += price;
        emit Sold(id, seller, msg.sender, price, royalty);
        if (royalty > 0) _pay(creator, royalty);
        _pay(seller, price - royalty);
    }

    // ------------------------------------------------------------------ tickets

    /// @notice Creator only: mark a token as used (a ticket at the door, a checked certificate).
    function redeem(uint256 id) external {
        if (msg.sender != creator) revert NotCreator();
        address holder = _ownerOf(id);
        if (usedOf[id]) revert AlreadyUsed();
        usedOf[id] = true;
        emit Redeemed(id, holder);
    }

    // ------------------------------------------------------------------ ERC-721

    function balanceOf(address owner) external view returns (uint256) {
        if (owner == address(0)) revert BadAddress();
        return _balances[owner];
    }

    function ownerOf(uint256 id) external view returns (address) {
        return _ownerOf(id);
    }

    function tokenURI(uint256 id) external view returns (string memory) {
        _ownerOf(id);
        return _designs[_designOf[id]];
    }

    function approve(address to, uint256 id) external {
        if (!transferable) revert NotTransferable();
        address owner = _ownerOf(id);
        if (msg.sender != owner && !_operatorApprovals[owner][msg.sender]) revert NotAuthorized();
        _tokenApprovals[id] = to;
        emit Approval(owner, to, id);
    }

    function getApproved(uint256 id) external view returns (address) {
        _ownerOf(id);
        return _tokenApprovals[id];
    }

    function setApprovalForAll(address operator, bool approved) external {
        if (!transferable) revert NotTransferable();
        if (operator == msg.sender || operator == address(0)) revert BadAddress();
        _operatorApprovals[msg.sender][operator] = approved;
        emit ApprovalForAll(msg.sender, operator, approved);
    }

    function isApprovedForAll(address owner, address operator) external view returns (bool) {
        return _operatorApprovals[owner][operator];
    }

    function transferFrom(address from, address to, uint256 id) public {
        if (!transferable) revert NotTransferable();
        address owner = _ownerOf(id);
        if (owner != from) revert NotOwner();
        if (msg.sender != owner && _tokenApprovals[id] != msg.sender && !_operatorApprovals[owner][msg.sender]) revert NotAuthorized();
        if (to == address(0)) revert BadAddress();
        _move(from, to, id);
    }

    function safeTransferFrom(address from, address to, uint256 id) external {
        safeTransferFrom(from, to, id, "");
    }

    function safeTransferFrom(address from, address to, uint256 id, bytes memory data) public {
        transferFrom(from, to, id);
        if (to.code.length > 0) {
            try IERC721Receiver(to).onERC721Received(msg.sender, from, id, data) returns (bytes4 r) {
                if (r != IERC721Receiver.onERC721Received.selector) revert UnsafeRecipient();
            } catch {
                revert UnsafeRecipient();
            }
        }
    }

    /// @notice ERC-2981: what a marketplace should pay the creator for a sale.
    function royaltyInfo(uint256, uint256 salePrice) external view returns (address, uint256) {
        return (creator, salePrice * royaltyBps / 10000);
    }

    function supportsInterface(bytes4 id) external pure returns (bool) {
        return id == 0x01ffc9a7    // ERC-165
            || id == 0x80ac58cd    // ERC-721
            || id == 0x5b5e139f    // ERC-721 metadata
            || id == 0x2a55205a;   // ERC-2981
    }

    // ------------------------------------------------------------------ views for the studio

    function info() external view returns (Info memory i) {
        i.version = VERSION;
        i.name = name;
        i.symbol = symbol;
        i.description = description;
        i.template = template;
        i.creator = creator;
        i.maxSupply = maxSupply;
        i.mintPrice = mintPrice;
        i.publicMint = publicMint;
        i.walletLimit = walletLimit;
        i.transferable = transferable;
        i.royaltyBps = royaltyBps;
        i.totalSupply = totalSupply;
        i.listedCount = listedCount;
        i.salesCount = salesCount;
        i.salesVolume = salesVolume;
        i.createdAtBlock = createdAtBlock;
    }

    /// @notice Owners, minters, prices and used flags of tokens from..from+count-1.
    function tokens(uint256 from, uint256 count) external view returns (TokenView[] memory out) {
        if (from == 0) from = 1;
        uint256 last = totalSupply;
        if (from > last) return new TokenView[](0);
        uint256 end = from + count - 1;
        if (count == 0 || end > last) end = last;
        out = new TokenView[](end - from + 1);
        for (uint256 id = from; id <= end; id++) {
            out[id - from] = TokenView(id, _owners[id], minterOf[id], priceOf[id], usedOf[id]);
        }
    }

    // ------------------------------------------------------------------ internals

    function _ownerOf(uint256 id) private view returns (address o) {
        o = _owners[id];
        if (o == address(0)) revert NoToken();
    }

    function _move(address from, address to, uint256 id) private {
        if (priceOf[id] != 0) _clearListing(id, from);
        delete _tokenApprovals[id];
        _balances[from] -= 1;
        _balances[to] += 1;
        _owners[id] = to;
        emit Transfer(from, to, id);
    }

    function _clearListing(uint256 id, address seller) private {
        priceOf[id] = 0;
        listedCount -= 1;
        emit Unlisted(id, seller);
    }

    function _pay(address to, uint256 amount) private {
        (bool ok, ) = payable(to).call{value: amount}("");
        if (!ok) revert PaymentFailed();
    }
}
