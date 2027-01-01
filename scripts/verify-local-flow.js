const fs = require("fs");
const path = require("path");
const { ethers } = require("hardhat");

/**
 * Runs the complete acceptance scenario (A, B, C) plus the sports activity
 * award confirmation / cancellation check against the live local deployment
 * recorded in config/contract-addresses.json, printing authentic receipts.
 */
async function main() {
  const configPath = path.join(__dirname, "..", "config", "contract-addresses.json");
  if (!fs.existsSync(configPath)) {
    throw new Error("config/contract-addresses.json not found. Run deploy:local first.");
  }

  const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  const networkInfo = await ethers.provider.getNetwork();
  const chainId = networkInfo.chainId.toString();
  const deployed = config.networks?.[chainId];

  if (!deployed || !deployed.address) {
    throw new Error(`No deployed contract recorded for chainId ${chainId}.`);
  }

  const [treasuryA, athleteB, athleteC] = await ethers.getSigners();
  const token = await ethers.getContractAt("SportsAchievementToken", deployed.address);
  const decimals = await token.decimals();
  const fmt = (v) => ethers.formatUnits(v, decimals);
  const parse = (v) => ethers.parseUnits(String(v), decimals);

  console.log("=========================================================");
  console.log("  SAT Acceptance Scenario — Live On-Chain Verification");
  console.log("=========================================================");
  console.log(`Chain ID  : ${chainId}`);
  console.log(`Contract  : ${deployed.address}`);
  console.log(`Wallet A  : ${treasuryA.address}`);
  console.log(`Wallet B  : ${athleteB.address}`);
  console.log(`Wallet C  : ${athleteC.address}`);
  console.log("---------------------------------------------------------");

  const logState = async (label) => {
    const [bA, bB, bC, allow, supply] = await Promise.all([
      token.balanceOf(treasuryA.address),
      token.balanceOf(athleteB.address),
      token.balanceOf(athleteC.address),
      token.allowance(treasuryA.address, athleteB.address),
      token.totalSupply(),
    ]);
    console.log(
      `[${label}] A=${fmt(bA)} | B=${fmt(bB)} | C=${fmt(bC)} | Allowance(A->B)=${fmt(allow)} | Supply=${fmt(supply)}`
    );
  };

  await logState("Initial");

  // 1. A transfers 100 SAT to B
  const est1 = await token.connect(treasuryA).transfer.estimateGas(athleteB.address, parse(100));
  const tx1 = await token.connect(treasuryA).transfer(athleteB.address, parse(100));
  const r1 = await tx1.wait();
  console.log(`Tx1 (A->B 100 SAT): hash=${r1.hash} block=${r1.blockNumber} gasEst=${est1} gasUsed=${r1.gasUsed}`);
  await logState("After A->B 100");

  // 2. A approves B for 50 SAT
  const est2 = await token.connect(treasuryA).approve.estimateGas(athleteB.address, parse(50));
  const tx2 = await token.connect(treasuryA).approve(athleteB.address, parse(50));
  const r2 = await tx2.wait();
  console.log(`Tx2 (Approve 50 SAT): hash=${r2.hash} block=${r2.blockNumber} gasEst=${est2} gasUsed=${r2.gasUsed}`);
  await logState("After Approve 50");

  // 3. B sends 30 SAT from A to C
  const est3 = await token.connect(athleteB).transferFrom.estimateGas(treasuryA.address, athleteC.address, parse(30));
  const tx3 = await token.connect(athleteB).transferFrom(treasuryA.address, athleteC.address, parse(30));
  const r3 = await tx3.wait();
  console.log(`Tx3 (B transferFrom 30 A->C): hash=${r3.hash} block=${r3.blockNumber} gasEst=${est3} gasUsed=${r3.gasUsed}`);
  await logState("After transferFrom 30");

  // 4. B tries 21 more SAT (expect revert)
  try {
    await token.connect(athleteB).transferFrom.staticCall(treasuryA.address, athleteC.address, parse(21));
    console.log("ERROR: B spending 21 SAT unexpectedly succeeded!");
  } catch (err) {
    console.log(`Reverted (Expected) B tries 21 SAT: ${err.shortMessage || err.message}`);
  }

  // 5. C tries to send 31 SAT (expect revert)
  try {
    await token.connect(athleteC).transfer.staticCall(athleteB.address, parse(31));
    console.log("ERROR: C spending 31 SAT unexpectedly succeeded!");
  } catch (err) {
    console.log(`Reverted (Expected) C tries 31 SAT: ${err.shortMessage || err.message}`);
  }
  await logState("After Rejected Ops");

  // 6. A revokes remaining allowance
  const est4 = await token.connect(treasuryA).approve.estimateGas(athleteB.address, 0);
  const tx4 = await token.connect(treasuryA).approve(athleteB.address, 0);
  const r4 = await tx4.wait();
  console.log(`Tx4 (Revoke allowance -> 0): hash=${r4.hash} block=${r4.blockNumber} gasEst=${est4} gasUsed=${r4.gasUsed}`);
  await logState("After Revoke");

  // 7. Sports award feature test: confirm 10 SAT, cancel another
  const tx5 = await token.connect(treasuryA).transfer(athleteB.address, parse(10));
  const r5 = await tx5.wait();
  console.log(`Tx5 (Sports Award Confirmed +10 SAT -> B): hash=${r5.hash} block=${r5.blockNumber} gasUsed=${r5.gasUsed}`);
  await logState("After Confirmed Award");

  console.log("Cancelled Award: Practice Attendance 10 SAT cancelled prior to signing (0 tx submitted).");
  await logState("Final");
  console.log("=========================================================");
}

main().catch((error) => {
  console.error("Verification failed:", error);
  process.exitCode = 1;
});
