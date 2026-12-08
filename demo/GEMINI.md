# Blockchain Demo - AI Context (GEMINI.md)

> **⚠️ IMPORTANT INSTRUCTION FOR AI AGENTS & DEVELOPERS:**
> This file (`GEMINI.md`) is designed to provide context for AI agents working on this codebase. **Whenever structural or functional changes are made to the codebase (e.g., adding a new module, changing the UI layout, altering smart contract simulated behaviors, changing build steps), you MUST update this file to reflect the new state.**
> Use this command to easily find areas that might need attention: `grep -rnw . -e 'TODO'`

## Overview
"Blockchain Demo" is an interactive, purely frontend, in-browser learning lab designed to teach blockchain fundamentals step-by-step. It covers everything from basic cryptography (hashing, encryption, digital signatures) to advanced Web3 concepts like Smart Contracts, Tokenomics, NFTs/RWAs, DeFi, and DAOs.

The application is built entirely using **HTML, CSS, and modular Vanilla JavaScript**. It does not have a traditional backend; almost all blockchain behaviors are simulated in-memory within the browser, except for the "Smart Contracts" section which includes actual MetaMask (Web3) integration via `ethers.js` to deploy and interact with real testnets.

## Tech Stack
* **Frontend:** HTML5, CSS3 (Custom properties/variables, Flexbox/Grid for layout), Vanilla JavaScript (ES6+).
* **Libraries (loaded via CDN):**
  * `CryptoJS` (v4.2.0) - For AES encryption, HMAC, and general hashing.
  * `JSEncrypt` (v3.3.2) - For RSA asymmetric encryption.
  * `ethers.js` (v6.13.4) - For connecting to browser wallets (MetaMask), deploying, and interacting with smart contracts.
* **Cryptography:** The app also heavily utilizes the native Web Crypto API (`window.crypto.subtle`) for operations like SHA-256 and ECDSA signing where appropriate.
* **Deployment/Containerization:** Docker (`Dockerfile` using `nginx:alpine`) and `docker-compose.yml`.

## Architecture & File Structure

The project is structured as a Single Page Application (SPA). Navigation is handled by simple DOM manipulation (showing/hiding sections based on the sidebar selection).

```
.
├── index.html               # Main entry point. Contains the complete DOM structure for all sections.
├── css/
│   ├── style.css            # Global stylesheet. Contains all layout, components, and theming (light/dark).
│   ├── dao-studio.css       # DAO Studio styles (ds-* classes, built on the style.css variables).
│   └── studios.css          # NFT Studio (ns-*) and DeFi Studio (fs-*) styles, on top of the ds-* classes.
├── contracts/
│   ├── AkadalDAO.sol        # The on-chain DAO used by the DAO Studio (ERC20 votes + proposals + board + treasury).
│   ├── AkadalNFT.sol        # NFT Studio collection: ERC-721 + fixed-price market + royalty + soulbound + redeem.
│   └── AkadalDeFi.sol       # DeFi Studio market: ERC20 token + x*y=k pool + ETH-collateral loans + liquidation + farm.
├── build_dao.js             # Compiles AkadalDAO.sol with solc and writes js/dao-contract.js (`node build_dao.js` in demo/).
├── build_studios.js         # Compiles AkadalNFT.sol and AkadalDeFi.sol, writes js/nft-contract.js and js/defi-contract.js.
├── js/
│   ├── app.js               # Core app logic: tab navigation, mobile menu, toast notifications, theming, and shared crypto utilities (sha256).
│   ├── hash.js              # Section 1: SHA-256 hashing demo.
│   ├── symmetric.js         # Section 2: AES encryption/decryption demo.
│   ├── asymmetric.js        # Section 3: RSA key generation and encryption/decryption demo.
│   ├── signing.js           # Section 4: ECDSA digital signature generation and verification.
│   ├── consensus.js         # Section 5: Game theory and consensus mechanisms (Byzantine Generals, PoW, PoS, PoA).
│   ├── block.js             # Section 6: Single block mining (Proof of Work) simulation.
│   ├── blockchain.js        # Section 7: Chain of blocks (immutability) simulation.
│   ├── distributed.js       # Section 8: Distributed network, fork resolution, and 51% attack simulation.
│   ├── wallet.js            # Section 9: BIP39 Mnemonic wallet generation (entropy -> mnemonic -> seed -> keys -> address).
│   ├── transaction.js       # Section 10: Creating, signing, and mining transactions.
│   ├── contracts-data.js    # Data file containing Solidity source codes, ABIs, and bytecodes for various smart contract templates.
│   ├── contracts.js         # Section 11: Smart contract deployment and interaction. Supports MetaMask, raw RPC, and a Simulated in-browser EVM.
│   ├── tokenomics.js        # Section 12: Token economy simulator (Mint, Burn, Transfer, Stake, Vest, Price Simulation).
│   ├── nft.js               # Section 13: NFT & RWA simulator (Minting, Fractionalization, Marketplace) and the mode switch.
│   ├── nft-contract.js      # Generated: AkadalNFT ABI, bytecode and version (window.AKADAL_NFT_ARTIFACT). Do not edit by hand.
│   ├── nft-studio.js        # Section 13 on-chain mode: NFT Studio (create, find, gallery, mint, market, events).
│   ├── defi.js              # Section 14: DeFi simulator (AMM Swaps, Liquidity Pools, Lending/Borrowing, Yield Farming) and the mode switch.
│   ├── defi-contract.js     # Generated: AkadalDeFi ABI, bytecode and version (window.AKADAL_DEFI_ARTIFACT). Do not edit by hand.
│   ├── defi-studio.js       # Section 14 on-chain mode: DeFi Studio (create, find, market, pool, lending, events).
│   ├── studio-kit.js        # Shared code of the NFT and DeFi studios: wallet, reads/writes, scan, share links, TR/EN.
│   ├── dao.js               # Section 15: DAO simulator (Proposals, Voting, Quorum, Execution, Hostile Takeovers) and the mode switch.
│   ├── dao-contract.js      # Generated: AkadalDAO ABI, bytecode and version (window.AKADAL_DAO_ARTIFACT). Do not edit by hand.
│   ├── dao-templates.js     # 13 DAO examples (TR/EN): association, class, company with board, multisig, protocol, grants, ...
│   ├── dao-studio.js        # Section 15 on-chain mode: DAO Studio (create, open, vote, sign, execute, mint, airdrop, admin).
│   └── wordlist.js          # BIP39 wordlist for mnemonic generation.
├── Dockerfile               # Nginx setup for serving the static files.
└── docker-compose.yml       # Docker compose configuration (exposes port 6080).
```

## Module Details & Interactions

### 1. State Management
Most modules maintain their state in memory using global JavaScript objects (e.g., `currentWallet` in `wallet.js`, `tokenEconomy` in `tokenomics.js`, `defi` in `defi.js`, `dao` in `dao.js`, `nftEngine` in `nft.js`). Refreshing the page resets the state for these simulated environments.

### 2. Smart Contracts (`contracts.js` & `contracts-data.js`)
This is the most complex section. It bridges the gap between the simulated environment and actual Web3.
* **Modes:**
  * **Simulated (🧪):** Uses a mock in-memory state (`contractState.simStorage`) to fake contract deployments and interactions. Extremely useful for learning without gas fees.
  * **MetaMask (🦊):** Uses `ethers.BrowserProvider(window.ethereum)` to connect to the user's browser wallet and deploy real bytecodes (stored in `contracts-data.js`) to live testnets/mainnets.
    * Features a dynamic **Network Selector** that allows users to pre-select or switch networks (e.g., Akadal Chain, Sepolia, Polygon) before or after connecting. It uses `wallet_switchEthereumChain` and `wallet_addEthereumChain` to automatically configure the user's wallet.
    * **Akadal Chain:** A custom Proof-of-Authority test network for educational purposes.
      * Network Name: Akadal Chain
      * RPC URL: `https://rpc.blockchain.akadal.tr`
      * Chain ID: 1337
      * Currency Symbol: ETH
      * Faucet: Users can get test ETH via `https://faucet.blockchain.akadal.tr`
  * **Browser Wallet (🌐):** Uses `ethers.JsonRpcProvider` and a user-provided private key to connect to a specific RPC URL.
* **Dynamic UI:** When a contract is deployed or loaded, `contracts.js` dynamically reads the ABI from `contracts-data.js` and generates a UI for interacting with `view` (read) and `write` functions.

### 3. Simulators (Tokenomics, DeFi, NFT, DAO)
These sections do not use real smart contracts or `ethers.js`. They are high-level educational abstractions written in Vanilla JS.
* **Tokenomics:** Simulates price movements based on a custom formula (considering burn ratio, stake ratio, inflation, and social factors). Includes staking APY, time-locked vesting calculations (where 1 real-time second simulates 1 day), and an Airdrop module (with both minting and wallet transfer options). The price simulator now explicitly considers circulating supply versus total minted for inflation, and incorporates dynamic market trend factors (Bull vs Bear) and FUD (Fear, Uncertainty, Doubt) which introduce negative pricing pressure.
* **DeFi:** Features two modes; `setDefiMode` in `defi.js` switches them and remembers the choice (`localStorage['defi-mode']`, default: studio). A share link `#defi=0x...` always opens the studio.
  * **Simulated:** Simulates an Automated Market Maker (AMM) using the constant product formula ($x \times y = k$). Features liquidity provision, over-collateralized lending (health factors), and yield farming.
  * **DeFi Studio (Akadal Chain):** `defi-studio.js` deploys and drives a real `AkadalDeFi` contract. One contract is the token, an ETH/token pool (x*y=k, 0.3% fee, LP shares), a lending desk (ETH collateral, token loans priced by the pool, interest index, liquidation with a bonus) and a farm (LP shares earn new tokens). Templates fill the create form (campus coin, stable coin, game gold, meme coin, empty). Tabs: market (price chart from events, swap with preview and slippage, free claim, send), pool (add/remove liquidity, stake/unstake/harvest), lending (deposit, borrow, repay, health bar, liquidation price, vault table with a liquidate button), events. Markets are found by `MarketCreated` logs; `VERSION` must be `AkadalDeFi/1`.
* **NFT:** Features two modes; `setNftMode` in `nft.js` switches them and remembers the choice (`localStorage['nft-mode']`, default: studio). A share link `#nft=0x...` always opens the studio.
  * **Simulated:** Simulates minting, transferring, marketplace listing/buying, and fractional ownership (splitting an NFT into fungible shares). Generates visual representations of NFTs using HTML5 Canvas.
  * **NFT Studio (Akadal Chain):** `nft-studio.js` deploys and drives a real `AkadalNFT` contract. A collection has a supply cap, an optional public mint with a price and a per-wallet limit, a royalty on market sales, and can be soulbound (non-transferable); the creator can mark any token as used once (a ticket at the door, a checked certificate). Metadata and images live on-chain as data URIs (SVG from templates, or an uploaded image shrunk to fit; at most 48000 bytes per design, a batch mint stores one design for all tokens). Templates: art, event ticket, certificate, badge, game item, title deed, membership, empty. Tabs: gallery (detail, transfer, list for sale, buy, redeem, raw tokenURI), mint (single or batch), events. Collections are found by `CollectionCreated` logs; `VERSION` must be `AkadalNFT/1`.
* **DAO:** Features two exclusive modes; `setDaoMode` in `dao.js` switches them and remembers the choice (`localStorage['dao-mode']`, default: studio). A share link `#dao=0x...` always opens the studio.
  * **Simulated:** Simulates token-weighted voting on proposals. Includes a "Simulate Others" feature where AI/randomized agents vote to demonstrate quorum and proposal resolution. It also features a "Hostile Takeover Simulation" where a malicious whale attempts to drain the treasury. Kept unchanged on purpose: the book's screenshots show it.
  * **DAO Studio (Akadal Chain):** `dao-studio.js` deploys and drives a real `AkadalDAO` contract through MetaMask. One contract is both the DAO and its ERC20 token, so the token address is the DAO address. Three governance models: community vote (0), assembly vote + board signatures (1 = board only / multisig, 2 = hybrid), with M-of-N signatures. Token-weighted or one-member-one-vote, transferable or not, quorum, approval threshold, voting period, proposal threshold, treasury ETH/tokens, open membership (`join()`, a fixed amount once per address), founder tools (mint, airdrop via `mintBatch`, board and rules, renounce). Proposals cover text decisions, ETH/token payments, minting, board changes, M, quorum, approval, period, proposal threshold and charter. Votes use snapshots (block before the proposal) and delegation; a proposal is decided early when the remaining votes cannot change it; a board member who proposes also signs. Templates in `dao-templates.js` fill the create form. Reads go through a direct JSON-RPC provider (`DS_CONFIG` can override chain settings); writes go through the wallet with a padded gas limit because Geth estimates against the latest block. Contract errors are translated to TR/EN messages. DAOs are found by `DAOCreated` logs; `VERSION` must match the artifact (`AkadalDAO/2`), older DAOs are refused with a message.
* **Consensus & Distributed Networks:** The `consensus.js` and `distributed.js` files include interactive gamification to explain complex topics. This includes a Byzantine Generals Problem simulator, a Proof of Work hash race vs. bot miners, a Proof of Stake lottery, and a 51% network attack simulation.

## UI/UX Guidelines
* **Theming:** The application supports Light and Dark modes (`data-theme="light|dark"` on the `<html>` tag), toggled via `app.js` and saved in `localStorage`.
* **Components:** UI elements (buttons, inputs, cards, info boxes, badges, tables) are highly standardized using CSS classes defined in `style.css` (e.g., `.btn`, `.btn-primary`, `.form-input`, `.card`, `.info-box`, `.badge`). When adding new features, reuse these existing classes to maintain consistency.
* **Responsiveness:** Layouts use CSS Grid and Flexbox. A mobile hamburger menu is implemented for smaller screens.

## Common Development Tasks
* **Fixing Smart Contract Templates:**
  If a smart contract template has compilation errors (e.g. `Lottery` contract transfer issues), extract the source, fix the issue ensuring strict typing (e.g., using `address payable[]`), compile it with `solc` to get the new ABI and bytecode, and update `js/contracts-data.js`.
* **Adding a new Smart Contract Template:**
  1. Compile the Solidity code using Remix or Hardhat.
  2. Add the `source`, `abi`, and `bytecode` to the `CONTRACT_TEMPLATES` object in `contracts-data.js`.
  3. Add a selection button in the `index.html` (under `#section-contracts`).
  4. If you want it to work in Simulated mode, you must implement the mock logic inside `initSimulatedState` and `createSimulatedContract` in `contracts.js`.
* **Changing AkadalDAO:** Edit `contracts/AkadalDAO.sol`, run `node build_dao.js` in `demo/`, bump `VERSION` in the contract and the version string in `build_dao.js` when the ABI changes (the studio refuses DAOs of another version), then run `tests/dao_contract.test.js` and `tests/dao_studio.e2e.js` (see the root README).
* **Changing AkadalNFT or AkadalDeFi:** Edit the contract, run `node build_studios.js` in `demo/`, bump `VERSION` together with the version in `build_studios.js` when the ABI changes, then run `tests/studios_contract.test.js` and `tests/studios.e2e.js`. Every changed JS/CSS file needs a new `?v=` in `index.html`: Nginx caches them for 7 days as immutable.
* **Modifying Simulators:** Update the respective JS file (e.g., `defi.js`). Ensure you update the UI rendering functions (like `updateDefiUI`) and log events using the specific logging helper (like `defiLog`).

## Running the Application
Since it's purely static files, you can run it using any simple HTTP server:
```bash
# Using Python
python3 -m http.server 8000

# Using Node (if installed)
npx serve .

# Using Docker
docker-compose up -d
```
Access via `http://localhost:8000` (or `6080` if using Docker).