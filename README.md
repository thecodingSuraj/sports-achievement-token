# Sports Achievement Token (SAT)

> Fixed-supply ERC-20 educational Web3 recognition ledger built with Solidity `0.8.20`, OpenZeppelin Contracts `5.2.0`, Hardhat `2.26.3`, Ethers.js `6.13.5`, MetaMask, and Vite.

![Network](https://img.shields.io/badge/Networks-Hardhat%2031337%20%7C%20Sepolia%2011155111-2563eb)
![Solidity](https://img.shields.io/badge/Solidity-0.8.20-0ea5e9)
![OpenZeppelin](https://img.shields.io/badge/OpenZeppelin-5.2.0-38bdf8)
![Ethers](https://img.shields.io/badge/Ethers.js-6.13.5-a3e635)
![Frontend](https://img.shields.io/badge/Frontend-HTML5%20%7C%20CSS3%20%7C%20JS%20%7C%20Vite-1d4ed8)

---

## 1. Project Overview

**Sports Achievement Token (SAT)** is a full-stack decentralized web application (dApp) designed for a college sports council to distribute transparent recognition credits for practice attendance, tournament participation, team volunteering, and sports training.

The frontend communicates **directly with the deployed ERC-20 smart contract** via Ethers.js v6 and MetaMask — with **no backend server and no database**. Every balance, transfer, approval, allowance, and receipt displayed in the interface is read live from the Ethereum blockchain.

> **Important Educational Scope Notice:** This is a test-only educational prototype using test ETH. Activity categories, icons, and award previews exist solely in the web interface. The smart contract records only token balances, transfers, approvals, and allowances — it does **not** verify physical attendance, athlete identity, sports eligibility, or tournament results, and it does **not** handle real money.

---

## 2. Problem Statement

When college sports organizers track participation rewards in disconnected spreadsheets or paper sheets, athletes have no independent way to confirm whether credits were issued, and team captains lack bounded spending permissions. A public, fixed-supply ERC-20 token ledger demonstrates:

- Consistent, auditable token distribution from a single treasury wallet.
- Independently verifiable balances for any wallet address.
- Explicitly bounded delegated spending (`approve` / `transferFrom` / `allowance` / revoke to `0`) while leaving offline verification with a human organizer.

---

## 3. Objectives

1. Implement a minimal, audited-standard, fixed-supply ERC-20 contract (`SportsAchievementToken.sol`) using OpenZeppelin `5.2.0` with no external mint, burn, payable checkout, or custom ownership roles.
2. Verify all core behaviors, reverts, acceptance scenarios (`A / B / C`), and award confirmation/cancellation paths through automated Hardhat + Chai tests.
3. Deliver a responsive, commercial-grade Web3 dashboard with real MetaMask wallet connection, network validation, input validation, pending/confirmed/rejected states, and live on-chain event history.
4. Support clean local deployment on Hardhat Network (`31337`) and free-tier public deployment on Ethereum Sepolia (`11155111`) + Vercel.

---

## 4. Key Features

- **Main Dashboard** — Live total fixed supply (`1,000,000 SAT`), treasury balance, connected wallet balance, active network & chain ID, token distribution bar, contract telemetry with one-click copy, and recent confirmed on-chain transactions.
- **Sports Activity Award Catalog** — Filterable catalog with 4 activity categories (`Practice Attendance`, `Tournament Participation`, `Team Volunteering`, `Sports Training`), live athlete balance preview, configurable award amount, and explicit Confirm/Cancel preview dialog. Confirming executes a real ERC-20 `transfer`; cancelling sends zero transactions.
- **Athlete Wallet** — Connect/disconnect MetaMask session, account & network change listeners, copy public address, query real on-chain balance for any Ethereum address, and execute validated direct SAT transfers with `MAX` quick-fill and confirmation modal.
- **Captain Permissions** — Check real on-chain `allowance(owner, spender)`, grant allowance via `approve`, revoke remaining allowance via `approve(spender, 0)`, and execute delegated transfers via `transferFrom` signed by the delegate wallet. Pre-flight allowance validation prevents accidental reverts.
- **Transaction Receipt Timeline** — Merges real confirmed on-chain `Transfer` and `Approval` event logs with pending, rejected, and cancelled session actions. Includes status filters, copyable hashes, timestamps, block numbers, and Sepolia Etherscan links.
- **Safety & UX Guardrails** — Duplicate submission lock while a transaction is pending, bytecode existence check (`getCode`) to detect stale local contract addresses after restarting Hardhat, network switch/add helper, loading skeletons, toast notifications, accessible modals, and full desktop/tablet/mobile responsiveness.

---

## 5. Architecture

```mermaid
flowchart LR
    User["User (Coordinator / Captain / Athlete)"] --> UI["Vite Frontend\n(HTML5 + CSS3 + JS)"]
    UI --> MM["MetaMask Wallet\n(Signer & Chain Switcher)"]
    UI --> Ethers["Ethers.js 6.13.5\n(Read Provider & Contract ABI)"]
    MM -->|"Signed Writes\ntransfer / approve / transferFrom"| Chain["Ethereum Network\nHardhat 31337 / Sepolia 11155111"]
    Ethers -->|"Live Reads & Events\nbalanceOf / allowance / Logs"| Chain
    Chain --> SC["SportsAchievementToken.sol\n(OpenZeppelin ERC-20 v5.2.0)"]
    Deploy["Hardhat Scripts\ndeploy.js"] -->|"Compiles & Writes\nABI + Address Config"| Config["config/contract-addresses.json\nfrontend/src/config/"]
    Config --> Ethers
    Chain --> Explorer["Sepolia Etherscan\n(Public Verification)"]
```

### Project Structure

```text
├── contracts/
│   └── SportsAchievementToken.sol     # Fixed-supply ERC-20 smart contract
├── scripts/
│   ├── deploy.js                      # Deployment script (auto-updates ABI & address config)
│   └── verify-local-flow.js           # Live A/B/C acceptance & award receipt script
├── test/
│   └── SportsAchievementToken.test.js # 11 automated Hardhat + Chai tests
├── config/
│   └── contract-addresses.json        # Network deployment registry
├── frontend/
│   ├── index.html                     # Entry HTML document
│   ├── public/
│   │   ├── sat-logo.jpg               # Project emblem logo
│   │   └── sat-favicon.svg            # Browser tab favicon
│   └── src/
│       ├── main.js                    # App state, routing & tx lifecycle orchestrator
│       ├── config/                    # Network configs, public ABI & deployed addresses
│       ├── services/                  # walletService, tokenService, txStore
│       ├── components/                # sidebar, topbar, modal, toast
│       ├── pages/                     # dashboard, awards, wallet, captain, timeline
│       ├── styles/                    # tokens, base, layout, components, animations
│       └── utils/                     # format, validate, errors, icons
├── .env.example                       # Safe environment variable template
├── .gitignore                         # Excludes node_modules, .env, artifacts, dist
├── hardhat.config.js                  # Solidity 0.8.20 & network configuration
├── vite.config.js                     # Vite root/build configuration (frontend/dist)
├── vercel.json                        # Free-tier Vercel static deployment config
├── package.json                       # Pinned dependencies & scripts
├── package-lock.json                  # Reproducible dependency lockfile
└── README.md
```

---

## 6. Technology Stack

| Layer | Technology | Version |
| :--- | :--- | :--- |
| Smart Contract | Solidity | `0.8.20` |
| Token Standard | OpenZeppelin Contracts | `5.2.0` |
| Local Blockchain & Tooling | Hardhat | `2.26.3` |
| Testing | `@nomicfoundation/hardhat-chai-matchers`, `chai` | `2.0.8`, `4.5.0` |
| Runtime | Node.js | `22.x` LTS recommended (verified locally on `v24.12.0` / npm `11.6.2`) |
| Web3 Library | Ethers.js | `6.13.5` |
| Frontend | HTML5, CSS3, Vanilla ES Modules | Modern browsers |
| Build Tooling | Vite | `6.1.0` |
| Wallet | MetaMask | Browser extension |
| Local Network | Hardhat Network | Chain ID `31337` (`http://127.0.0.1:8545`) |
| Public Testnet | Ethereum Sepolia | Chain ID `11155111` |
| Static Hosting | Vercel (Free Tier) | `frontend/dist` |

> **Dependency Compatibility Note:** `@nomicfoundation/hardhat-ethers` is pinned to `3.0.8` (instead of `hardhat-toolbox@5.0.0`, whose newer transitive version requires `ethers@^6.14.0`) so `npm install` resolves cleanly with exact `ethers@6.13.5` without `--legacy-peer-deps`.

---

## 7. Prerequisites

- **Node.js `22.x`** (or newer) and **npm**
- **Git**
- **MetaMask** browser extension (Chrome, Brave, Firefox, or Edge)
- *(Optional, for Sepolia deployment only)* A free-tier Sepolia RPC URL (e.g., Alchemy or Infura) and a **dedicated Sepolia-only test wallet** funded with test ETH from a public faucet

---

## 8. Installation Instructions

Clone the repository and install exact locked dependencies:

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd "<YOUR_REPOSITORY_FOLDER>"
npm ci
```

*(Use `npm install` only if modifying dependencies; `npm ci` restores exact versions from `package-lock.json`.)*

---

## 9. Environment Variable Setup

Copy the safe template to `.env` (never commit `.env` to GitHub):

**PowerShell (Windows):**
```powershell
Copy-Item .env.example .env
```

**macOS / Linux:**
```bash
cp .env.example .env
```

Variables in `.env.example`:

| Variable | Purpose | Exposed to Browser? |
| :--- | :--- | :--- |
| `SEPOLIA_RPC_URL` | Sepolia RPC endpoint for Hardhat deployment | No (CLI only) |
| `SEPOLIA_PRIVATE_KEY` | Dedicated Sepolia-only test deployer private key | No (CLI only) |
| `ETHERSCAN_API_KEY` | Optional contract verification key | No (CLI only) |
| `VITE_SAT_CONTRACT_ADDRESS_LOCAL` | Optional override for local Hardhat contract address | Yes (public) |
| `VITE_SAT_CONTRACT_ADDRESS_SEPOLIA` | Optional override for Sepolia contract address | Yes (public) |
| `VITE_DEFAULT_CHAIN_ID` | Default read-only network (`31337` or `11155111`) | Yes (public) |
| `VITE_SEPOLIA_RPC_URL` | Optional public read-only Sepolia RPC URL | Yes (public) |

> **Security Rule:** Local development works with **zero edits** to `.env`. Never put private keys or secret RPC API keys inside `VITE_*` variables or frontend source code.

---

## 10. Smart Contract Specification

File: [`contracts/SportsAchievementToken.sol`](contracts/SportsAchievementToken.sol)

| Property | Value |
| :--- | :--- |
| Contract Name | `SportsAchievementToken` |
| Token Name | `Sports Achievement Token` |
| Token Symbol | `SAT` |
| Decimals | `18` |
| Total Supply | `1,000,000 SAT` (`1000000 * 10^18` wei) |
| Initial Distribution | 100% minted once in constructor to deployer (Treasury A) |
| Mint / Burn / Owner / Payable | None (fixed supply, standard ERC-20 only) |

---

## 11. Compilation & Automated Testing

### Compile Contract

```bash
npm run compile
```

Verified output:
```text
Compiled 6 Solidity files successfully (evm target: paris).
```

### Run Automated Tests

```bash
npm test
```

Verified output (11 passing):
```text
  SportsAchievementToken (SAT)
    √ 1. should deploy with exact metadata, decimals, fixed initial supply, and zero non-treasury balances
    √ 2. should execute a normal ERC-20 transfer and emit Transfer event
    √ 3. should approve a spending allowance without altering balances
    √ 4. should execute transferFrom within allowance and reduce remaining allowance accurately
    √ 5. should revert when sender tries to transfer more than their balance
    √ 6. should revert delegated spending that exceeds allowance or comes from an unauthorized wallet
    √ 7. should revoke remaining allowance to zero and reject zero-address transfers or approvals
    √ 8. should satisfy the exact A/B/C acceptance scenario end-to-end with fixed supply
    √ 9. should confirm a 10 SAT sports award transfer and keep balances unchanged when another award is cancelled
    √ 10. should reject invalid addresses and handle zero-value ERC-20 transfers safely without changing supply
    √ 11. should reject direct ETH payments since the token has no payable checkout

  11 passing (2s)
```

---

## 12. Local Blockchain Setup & Deployment

### Step 1 — Start Local Hardhat Node (Terminal 1)

```bash
npm run node
```

Keep this terminal running. Hardhat exposes `http://127.0.0.1:8545` (Chain ID `31337`) with 20 publicly known test accounts funded with 10,000 test ETH each.

### Step 2 — Deploy SAT Contract Locally (Terminal 2)

```bash
npm run deploy:local
```

This script deploys `SportsAchievementToken` and **automatically regenerates**:
- `config/contract-addresses.json`
- `frontend/src/config/contract-addresses.json`
- `frontend/src/config/SportsAchievementToken.json` (public ABI)

### Step 3 — (Optional) Run Live On-Chain Acceptance Flow Verification

```bash
npm run verify:local
```

Executes the exact `A / B / C` transfer, approval, delegated `transferFrom`, expected revert checks (`21 SAT` over allowance and `31 SAT` over balance), revocation to `0`, and a `10 SAT` confirmed award against the running local contract.

---

## 13. MetaMask Local Network Configuration

1. Open MetaMask → **Settings → Networks → Add Network → Add a network manually**.
2. Enter:
   - **Network Name:** `Hardhat Local`
   - **New RPC URL:** `http://127.0.0.1:8545`
   - **Chain ID:** `31337`
   - **Currency Symbol:** `ETH`
3. *(Tip)* You can also connect first and click **Switch Network** in the app top bar to trigger adding/switching automatically.
4. Import **local-only** test accounts from Terminal 1 (`Account #0` as Treasury A, `Account #1` as Delegate B, `Account #2` as Recipient C) using their printed local private keys.
   - **CRITICAL:** Never send real ETH to local Hardhat accounts and never reuse those private keys on Sepolia or Mainnet.
5. If you restart `npm run node`, redeploy with `npm run deploy:local` and reset MetaMask activity tab nonces (**Settings → Advanced → Clear activity tab data**) to avoid nonce mismatches.

---

## 14. Launch Frontend Locally

In Terminal 2:

```bash
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

To test the production build locally:

```bash
npm run build
npm run preview
```

---

## 15. Ethereum Sepolia Deployment Procedure

> **Status:** Not yet deployed to Sepolia in this repository. Placeholders are shown below until an actual deployment is executed with your dedicated Sepolia test wallet and RPC key.

1. Create a free-tier RPC app on **Alchemy** or **Infura** targeting **Ethereum Sepolia**.
2. Create a **new, dedicated MetaMask wallet** used strictly for Sepolia testing (never reuse Hardhat local keys or real-fund wallets).
3. Obtain test ETH from a legitimate Sepolia faucet (e.g., Google Cloud Web3 Faucet or Alchemy Sepolia Faucet).
4. Set `.env` variables locally:
   ```env
   SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/<YOUR_API_KEY>
   SEPOLIA_PRIVATE_KEY=<YOUR_DEDICATED_SEPOLIA_TEST_WALLET_PRIVATE_KEY>
   ```
5. Compile and verify tests pass:
   ```bash
   npm run compile
   npm test
   ```
6. Deploy to Sepolia:
   ```bash
   npm run deploy:sepolia
   ```
7. Record the printed contract address, deployer address, block number, gas used, and transaction hash. `scripts/deploy.js` automatically saves the Sepolia entry in `config/contract-addresses.json` and `frontend/src/config/contract-addresses.json` without overwriting Hardhat local data.
8. Commit **only** the updated public `config/contract-addresses.json`, `frontend/src/config/contract-addresses.json`, and `frontend/src/config/SportsAchievementToken.json` (never commit `.env`).
9. Connect MetaMask to **Sepolia**, switch to it in the dApp, perform a real transfer/approval/award, and verify the transaction on Sepolia Etherscan:
   - Contract Link: `https://sepolia.etherscan.io/address/<DEPLOYED_SEPOLIA_CONTRACT_ADDRESS>`
   - Transaction Link: `https://sepolia.etherscan.io/tx/<ACTUAL_DEPLOYMENT_TX_HASH>`

---

## 16. Free-Tier Deployment (GitHub → Vercel)

> **Status:** Not yet publicly deployed on Vercel. Free-tier quotas, RPC rate limits, and provider policies may change over time.

1. Push this repository (confirm `.env` is ignored via `.gitignore` and `git status` shows no secrets) to **GitHub**:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Sports Achievement Token (SAT)"
   git branch -M main
   git remote add origin <YOUR_GITHUB_REPOSITORY_URL>
   git push -u origin main
   ```
2. Log in to [Vercel](https://vercel.com) and click **Add New → Project**.
3. Import your GitHub repository.
4. Confirm project build settings (pre-configured in [`vercel.json`](vercel.json)):
   - **Framework Preset:** `Vite`
   - **Root Directory:** `./` (repository root)
   - **Install Command:** `npm ci`
   - **Build Command:** `npm run build`
   - **Output Directory:** `frontend/dist`
5. Add **public** environment variables in Vercel Project Settings:
   - `VITE_DEFAULT_CHAIN_ID` = `11155111`
   - `VITE_SAT_CONTRACT_ADDRESS_SEPOLIA` = `<DEPLOYED_SEPOLIA_CONTRACT_ADDRESS>`
   - `VITE_SEPOLIA_RPC_URL` = `<OPTIONAL_PUBLIC_READ_ONLY_SEPOLIA_RPC>` *(never a privileged secret)*
6. Click **Deploy**.
7. **Updating after a redeploy:** Whenever you redeploy a new Sepolia contract, update `VITE_SAT_CONTRACT_ADDRESS_SEPOLIA` in Vercel (or commit updated `frontend/src/config/contract-addresses.json`) and trigger a redeploy.

---

## 17. Complete Usage Walkthrough

1. **Dashboard:** Inspect total fixed supply (`1,000,000 SAT`), treasury balance, distribution split, contract address, and recent confirmed transactions.
2. **Connect Wallet:** Click **Connect MetaMask**, authorize an account, and ensure the network badge reads `LOCALHOST · 31337` or `SEPOLIA · 11155111`.
3. **Sports Activity Awards:** Filter by category (e.g., *Practice Attendance*), enter athlete wallet address, click **Check Bal** to read live balance, adjust SAT amount, and click **Preview & Confirm**.
   - Click **Cancel Award** inside the modal (or **Cancel Preview**) to verify zero tokens move and a `CANCELLED` entry appears.
   - Click **Confirm & Transfer SAT** and approve in MetaMask to send real SAT tokens and refresh balances + timeline.
4. **Athlete Wallet:** Verify live connected balance, query any wallet address balance, and send direct `transfer` transactions.
5. **Captain Permissions:**
   - As **Treasury A**, approve **Delegate B** for `50 SAT`.
   - Check allowance (`50 SAT`).
   - Switch MetaMask to **Delegate B** and execute `transferFrom` of `30 SAT` from A to C (allowance becomes `20 SAT`).
   - Attempting `21 SAT` fails cleanly with insufficient allowance.
   - Switch back to **Treasury A** and click **Revoke (0)** to reset allowance to `0 SAT`.
6. **Receipt Timeline:** Filter transactions by `Confirmed`, `Pending`, `Rejected`, or `Cancelled`; copy transaction hashes; open Sepolia Etherscan links for testnet transactions.

---

## 18. Expected vs. Actual Validation Results

### Local Deployment Evidence (`Chain ID: 31337`)

| Field | Value |
| :--- | :--- |
| Contract Address | `0x5FbDB2315678afecb367f032d93F642f64180aa3` |
| Deployer / Treasury A | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` |
| Deployment Tx Hash | `0xc6e3e5331d7edec506580a47dcf48381f6a4e81775d84b4c60cca8c96aa8052a` |
| Block Number | `1` |
| Gas Estimate / Gas Used | `559143` / `559143` |
| Sepolia Deployment | `<PENDING — deploy with npm run deploy:sepolia>` |
| Vercel Public URL | `<PENDING — deploy via GitHub + Vercel>` |

### Acceptance Scenario Results (`scripts/verify-local-flow.js`)

| Step | Operation | Expected Result | Actual On-Chain Result | Gas Est / Used | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 0 | Initial deployment | A=`1,000,000`, B=`0`, C=`0`, Allowance=`0` | A=`1000000.0`, B=`0.0`, C=`0.0`, Allowance=`0.0` | `559143` / `559143` (Block 1) | PASS |
| 1 | A transfers `100 SAT` to B | A=`999,900`, B=`100` | A=`999900.0`, B=`100.0`, C=`0.0` | `51632` / `51632` (Block 2) | PASS |
| 2 | A approves B for `50 SAT` | Allowance=`50`, balances unchanged | Allowance=`50.0`, A=`999900.0`, B=`100.0` | `46383` / `46383` (Block 3) | PASS |
| 3 | B `transferFrom` `30 SAT` (A → C) | A=`999,870`, B=`100`, C=`30`, Allow=`20` | A=`999870.0`, B=`100.0`, C=`30.0`, Allow=`20.0` | `57665` / `57665` (Block 4) | PASS |
| 4 | B attempts `21 SAT` more | Rejected; state unchanged | Reverted `ERC20InsufficientAllowance(B, 20e18, 21e18)` | Reverted before mining | PASS |
| 5 | C attempts to transfer `31 SAT` | Rejected; state unchanged | Reverted `ERC20InsufficientBalance(C, 30e18, 31e18)` | Reverted before mining | PASS |
| 6 | A revokes remaining allowance | Allowance=`0`, Supply=`1,000,000` | Allowance=`0.0`, Supply=`1000000.0` | `29355` / `24399` (Block 5) | PASS |
| 7 | Confirm `10 SAT` sports award to B | B increases by `10 SAT` | B=`110.0` (`+10.0`), A=`999860.0` | `—` / `34520` (Block 6) | PASS |
| 8 | Cancel `10 SAT` sports award | No transfer submitted | `0` tx submitted; A=`999860.0`, B=`110.0`, Supply=`1000000.0` | N/A | PASS |

---

## 19. Troubleshooting

| Symptom | Cause | Fix |
| :--- | :--- | :--- |
| "No smart contract bytecode found" | Hardhat node restarted (ephemeral chain reset) | Run `npm run deploy:local`, refresh the browser, and clear MetaMask activity tab data. |
| MetaMask nonce too high error | Local chain reset after prior txns | MetaMask → Settings → Advanced → **Clear activity tab data**. |
| "Unsupported network detected" | Wallet on Mainnet or another chain | Click **Switch Network** in the banner/top bar to switch to `31337` or `11155111`. |
| RPC connection failed | `npm run node` is stopped or Sepolia RPC blocked | Start `npm run node` (for local) or verify `VITE_SEPOLIA_RPC_URL` / provider status. |
| `npm install` peer error | Wrong dependency tree | Ensure you use `npm ci` with the committed `package-lock.json`. |
| Hardhat `EPERM` or Node warnings | Node permissions / unsupported Node version | Run with Node `22.x` LTS and ensure your user profile allows creating Hardhat cache directories. |

---

## 20. Security Considerations

- No external `mint`, `burn`, `pause`, `Ownable`, or `payable` fallback functions exist in `SportsAchievementToken.sol`.
- Private keys, seed phrases, and secret RPC keys are excluded via `.gitignore` and never bundled into frontend code.
- Frontend validates Ethereum addresses (including rejecting zero address) and decimal amounts before requesting MetaMask signatures.
- Delegated spending enforces pre-flight allowance checks on top of on-chain OpenZeppelin `ERC20InsufficientAllowance` enforcement.
- Duplicate transactions are blocked via a pending-transaction lock until the active receipt resolves.
- All dynamic values rendered in HTML templates pass through `escapeHtml()` to prevent XSS.

---

## 21. Known Limitations

- Activity labels (e.g., *Practice Attendance*, *Tournament Participation*) exist solely in the UI and session `localStorage`; on-chain logs record only ERC-20 `Transfer` / `Approval` events.
- The prototype does **not** perform off-chain identity verification, attendance proof, or sports eligibility checking.
- On-chain event log fetching caps lookback to the latest `10,000` blocks for compatibility with free-tier public RPC endpoints.
- Local Hardhat chain state is ephemeral and resets when `npm run node` terminates.
- Public Sepolia and Vercel deployments require user-supplied faucet ETH, RPC URL, and GitHub/Vercel credentials.

---

## 22. Team Member Contributions

*(Replace placeholders with your actual group details before final submission.)*

| Name | Enrollment No. | Responsibilities |
| :--- | :--- | :--- |
| `<Member 1 Name>` | `<Enrollment No.>` | Smart contract engineering (`SportsAchievementToken.sol`), Hardhat configuration & security checks |
| `<Member 2 Name>` | `<Enrollment No.>` | Automated test suite, acceptance scenario verification & local/Sepolia deployment scripts |
| `<Member 3 Name>` | `<Enrollment No.>` | Frontend UI/UX design, responsive dashboard, award catalog & MetaMask integration |
| `<Member 4 Name>` | `<Enrollment No.>` | Transaction timeline, QA validation evidence, README documentation & presentation |

---

## License

Educational prototype — MIT License (SPDX-License-Identifier: `MIT`).
