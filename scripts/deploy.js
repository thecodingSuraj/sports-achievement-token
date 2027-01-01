const fs = require("fs");
const path = require("path");
const { ethers, network, artifacts } = require("hardhat");

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function readJsonOrDefault(filePath, fallback) {
  if (fs.existsSync(filePath)) {
    try {
      return JSON.parse(fs.readFileSync(filePath, "utf8"));
    } catch {
      return fallback;
    }
  }
  return fallback;
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const networkInfo = await ethers.provider.getNetwork();
  const chainId = networkInfo.chainId.toString();

  console.log("=========================================================");
  console.log("  Sports Achievement Token (SAT) — Contract Deployment");
  console.log("=========================================================");
  console.log(`Network       : ${network.name} (Chain ID: ${chainId})`);
  console.log(`Deployer      : ${deployer.address}`);

  const ethBalance = await ethers.provider.getBalance(deployer.address);
  console.log(`ETH Balance   : ${ethers.formatEther(ethBalance)} ETH`);

  const SATFactory = await ethers.getContractFactory("SportsAchievementToken");
  const deployTx = await SATFactory.getDeployTransaction();
  const estimatedGas = await ethers.provider.estimateGas({
    ...deployTx,
    from: deployer.address,
  });

  const token = await SATFactory.deploy();
  const deploymentTx = token.deploymentTransaction();
  console.log(`Tx Submitted  : ${deploymentTx.hash}`);

  const receipt = await deploymentTx.wait();
  const contractAddress = await token.getAddress();

  const name = await token.name();
  const symbol = await token.symbol();
  const decimals = await token.decimals();
  const totalSupply = await token.totalSupply();
  const treasuryBalance = await token.balanceOf(deployer.address);

  console.log("---------------------------------------------------------");
  console.log(`Contract Addr : ${contractAddress}`);
  console.log(`Block Number  : ${receipt.blockNumber}`);
  console.log(`Gas Estimate  : ${estimatedGas.toString()}`);
  console.log(`Gas Used      : ${receipt.gasUsed.toString()}`);
  console.log(`Token Name    : ${name}`);
  console.log(`Symbol        : ${symbol}`);
  console.log(`Decimals      : ${decimals.toString()}`);
  console.log(`Total Supply  : ${ethers.formatUnits(totalSupply, decimals)} ${symbol}`);
  console.log(`Treasury Bal  : ${ethers.formatUnits(treasuryBalance, decimals)} ${symbol}`);
  console.log("=========================================================");

  // Persist deployment metadata without overwriting other networks
  const rootConfigPath = path.join(__dirname, "..", "config", "contract-addresses.json");
  const frontendConfigDir = path.join(__dirname, "..", "frontend", "src", "config");
  const frontendConfigPath = path.join(frontendConfigDir, "contract-addresses.json");
  const frontendAbiPath = path.join(frontendConfigDir, "SportsAchievementToken.json");

  ensureDir(path.dirname(rootConfigPath));
  ensureDir(frontendConfigDir);

  const defaultConfig = {
    contractName: "SportsAchievementToken",
    tokenName: name,
    symbol,
    decimals: Number(decimals),
    initialSupply: "1000000",
    networks: {
      31337: {
        name: "Hardhat Local",
        address: "",
        treasury: "",
        deploymentTxHash: "",
        blockNumber: null,
        deployedAt: "",
      },
      11155111: {
        name: "Ethereum Sepolia",
        address: "",
        treasury: "",
        deploymentTxHash: "",
        blockNumber: null,
        deployedAt: "",
      },
    },
  };

  const existing = readJsonOrDefault(rootConfigPath, defaultConfig);
  const existingNetworks = existing.networks || {};
  existing.networks = {
    ...defaultConfig.networks,
    ...existingNetworks,
    [chainId]: {
      name: chainId === "31337" ? "Hardhat Local" : chainId === "11155111" ? "Ethereum Sepolia" : network.name,
      address: contractAddress,
      treasury: deployer.address,
      deploymentTxHash: receipt.hash,
      blockNumber: receipt.blockNumber,
      gasUsed: receipt.gasUsed.toString(),
      gasEstimate: estimatedGas.toString(),
      deployedAt: new Date().toISOString(),
    },
  };

  const formattedConfig = JSON.stringify(existing, null, 2) + "\n";
  fs.writeFileSync(rootConfigPath, formattedConfig, "utf8");
  fs.writeFileSync(frontendConfigPath, formattedConfig, "utf8");

  // Write clean public ABI artifact for frontend
  const artifact = await artifacts.readArtifact("SportsAchievementToken");
  fs.writeFileSync(
    frontendAbiPath,
    JSON.stringify(
      {
        contractName: artifact.contractName,
        abi: artifact.abi,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  console.log(`Updated       : ${path.relative(process.cwd(), rootConfigPath)}`);
  console.log(`Updated       : ${path.relative(process.cwd(), frontendConfigPath)}`);
  console.log(`Updated ABI   : ${path.relative(process.cwd(), frontendAbiPath)}`);

  if (chainId === "11155111") {
    console.log(`Sepolia Link  : https://sepolia.etherscan.io/address/${contractAddress}`);
    console.log(`Tx Link       : https://sepolia.etherscan.io/tx/${receipt.hash}`);
  }
}

main().catch((error) => {
  console.error("Deployment failed:", error);
  process.exitCode = 1;
});
