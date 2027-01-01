const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SportsAchievementToken (SAT)", function () {
  const TOKEN_NAME = "Sports Achievement Token";
  const TOKEN_SYMBOL = "SAT";
  const DECIMALS = 18n;
  const ONE_TOKEN = 10n ** DECIMALS;
  const INITIAL_SUPPLY = 1_000_000n * ONE_TOKEN;

  async function deploySATFixture() {
    const [treasuryA, athleteB, athleteC, unauthorizedD] = await ethers.getSigners();
    const SATFactory = await ethers.getContractFactory("SportsAchievementToken");
    const token = await SATFactory.deploy();
    await token.waitForDeployment();
    return { token, treasuryA, athleteB, athleteC, unauthorizedD };
  }

  // 1. Metadata & initial supply
  it("1. should deploy with exact metadata, decimals, fixed initial supply, and zero non-treasury balances", async function () {
    const { token, treasuryA, athleteB, athleteC } = await deploySATFixture();

    expect(await token.name()).to.equal(TOKEN_NAME);
    expect(await token.symbol()).to.equal(TOKEN_SYMBOL);
    expect(await token.decimals()).to.equal(DECIMALS);
    expect(await token.INITIAL_SUPPLY()).to.equal(INITIAL_SUPPLY);
    expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY);

    expect(await token.balanceOf(treasuryA.address)).to.equal(INITIAL_SUPPLY);
    expect(await token.balanceOf(athleteB.address)).to.equal(0n);
    expect(await token.balanceOf(athleteC.address)).to.equal(0n);

    // Ensure no external mint, burn, or ownership functions exist in ABI
    const functionNames = token.interface.fragments
      .filter((f) => f.type === "function")
      .map((f) => f.name);
    expect(functionNames).to.not.include("mint");
    expect(functionNames).to.not.include("burn");
    expect(functionNames).to.not.include("burnFrom");
    expect(functionNames).to.not.include("owner");
    expect(functionNames).to.not.include("transferOwnership");
  });

  // 2. Normal token transfer
  it("2. should execute a normal ERC-20 transfer and emit Transfer event", async function () {
    const { token, treasuryA, athleteB } = await deploySATFixture();
    const amount = 100n * ONE_TOKEN;

    await expect(token.connect(treasuryA).transfer(athleteB.address, amount))
      .to.emit(token, "Transfer")
      .withArgs(treasuryA.address, athleteB.address, amount);

    expect(await token.balanceOf(treasuryA.address)).to.equal(999_900n * ONE_TOKEN);
    expect(await token.balanceOf(athleteB.address)).to.equal(amount);
    expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY);
  });

  // 3. Token approval
  it("3. should approve a spending allowance without altering balances", async function () {
    const { token, treasuryA, athleteB } = await deploySATFixture();
    const allowanceAmount = 50n * ONE_TOKEN;

    await expect(token.connect(treasuryA).approve(athleteB.address, allowanceAmount))
      .to.emit(token, "Approval")
      .withArgs(treasuryA.address, athleteB.address, allowanceAmount);

    expect(await token.allowance(treasuryA.address, athleteB.address)).to.equal(allowanceAmount);
    expect(await token.balanceOf(treasuryA.address)).to.equal(INITIAL_SUPPLY);
    expect(await token.balanceOf(athleteB.address)).to.equal(0n);
  });

  // 4. Successful delegated transfer & allowance reduction
  it("4. should execute transferFrom within allowance and reduce remaining allowance accurately", async function () {
    const { token, treasuryA, athleteB, athleteC } = await deploySATFixture();
    const approved = 50n * ONE_TOKEN;
    const spent = 30n * ONE_TOKEN;

    await token.connect(treasuryA).approve(athleteB.address, approved);

    await expect(
      token.connect(athleteB).transferFrom(treasuryA.address, athleteC.address, spent)
    )
      .to.emit(token, "Transfer")
      .withArgs(treasuryA.address, athleteC.address, spent);

    expect(await token.balanceOf(treasuryA.address)).to.equal(INITIAL_SUPPLY - spent);
    expect(await token.balanceOf(athleteC.address)).to.equal(spent);
    expect(await token.allowance(treasuryA.address, athleteB.address)).to.equal(approved - spent);
    expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY);
  });

  // 5. Insufficient balance rejection
  it("5. should revert when sender tries to transfer more than their balance", async function () {
    const { token, athleteB, athleteC } = await deploySATFixture();
    const excessiveAmount = 31n * ONE_TOKEN;

    await expect(
      token.connect(athleteC).transfer(athleteB.address, excessiveAmount)
    )
      .to.be.revertedWithCustomError(token, "ERC20InsufficientBalance")
      .withArgs(athleteC.address, 0n, excessiveAmount);

    expect(await token.balanceOf(athleteC.address)).to.equal(0n);
    expect(await token.balanceOf(athleteB.address)).to.equal(0n);
  });

  // 6. Exceeded allowance rejection & unauthorized spending
  it("6. should revert delegated spending that exceeds allowance or comes from an unauthorized wallet", async function () {
    const { token, treasuryA, athleteB, athleteC, unauthorizedD } = await deploySATFixture();

    await token.connect(treasuryA).approve(athleteB.address, 50n * ONE_TOKEN);
    await token.connect(athleteB).transferFrom(treasuryA.address, athleteC.address, 30n * ONE_TOKEN);

    // Delegate tries to spend 21 when only 20 remain
    await expect(
      token.connect(athleteB).transferFrom(treasuryA.address, athleteC.address, 21n * ONE_TOKEN)
    )
      .to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance")
      .withArgs(athleteB.address, 20n * ONE_TOKEN, 21n * ONE_TOKEN);

    // Completely unauthorized wallet tries to spend 1 SAT from treasury
    await expect(
      token.connect(unauthorizedD).transferFrom(treasuryA.address, unauthorizedD.address, 1n * ONE_TOKEN)
    )
      .to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance")
      .withArgs(unauthorizedD.address, 0n, 1n * ONE_TOKEN);
  });

  // 7. Revocation and invalid zero-address receiver / spender
  it("7. should revoke remaining allowance to zero and reject zero-address transfers or approvals", async function () {
    const { token, treasuryA, athleteB, athleteC } = await deploySATFixture();

    await token.connect(treasuryA).approve(athleteB.address, 50n * ONE_TOKEN);
    await expect(token.connect(treasuryA).approve(athleteB.address, 0n))
      .to.emit(token, "Approval")
      .withArgs(treasuryA.address, athleteB.address, 0n);
    expect(await token.allowance(treasuryA.address, athleteB.address)).to.equal(0n);

    await expect(
      token.connect(athleteB).transferFrom(treasuryA.address, athleteC.address, 1n * ONE_TOKEN)
    )
      .to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance")
      .withArgs(athleteB.address, 0n, 1n * ONE_TOKEN);

    await expect(
      token.connect(treasuryA).transfer(ethers.ZeroAddress, 10n * ONE_TOKEN)
    )
      .to.be.revertedWithCustomError(token, "ERC20InvalidReceiver")
      .withArgs(ethers.ZeroAddress);

    await expect(
      token.connect(treasuryA).approve(ethers.ZeroAddress, 10n * ONE_TOKEN)
    )
      .to.be.revertedWithCustomError(token, "ERC20InvalidSpender")
      .withArgs(ethers.ZeroAddress);
  });

  // 8. Complete assignment acceptance scenario (A, B, C end-to-end)
  it("8. should satisfy the exact A/B/C acceptance scenario end-to-end with fixed supply", async function () {
    const { token, treasuryA, athleteB, athleteC } = await deploySATFixture();

    // Step 0: Initial deployment
    expect(await token.balanceOf(treasuryA.address)).to.equal(1_000_000n * ONE_TOKEN);
    expect(await token.balanceOf(athleteB.address)).to.equal(0n);
    expect(await token.balanceOf(athleteC.address)).to.equal(0n);

    // Step 1: A transfers 100 SAT to B
    await token.connect(treasuryA).transfer(athleteB.address, 100n * ONE_TOKEN);
    expect(await token.balanceOf(treasuryA.address)).to.equal(999_900n * ONE_TOKEN);
    expect(await token.balanceOf(athleteB.address)).to.equal(100n * ONE_TOKEN);
    expect(await token.balanceOf(athleteC.address)).to.equal(0n);

    // Step 2: A approves B for 50 SAT
    await token.connect(treasuryA).approve(athleteB.address, 50n * ONE_TOKEN);
    expect(await token.allowance(treasuryA.address, athleteB.address)).to.equal(50n * ONE_TOKEN);
    expect(await token.balanceOf(treasuryA.address)).to.equal(999_900n * ONE_TOKEN);

    // Step 3: B transfers 30 SAT from A to C
    await token.connect(athleteB).transferFrom(treasuryA.address, athleteC.address, 30n * ONE_TOKEN);
    expect(await token.balanceOf(treasuryA.address)).to.equal(999_870n * ONE_TOKEN);
    expect(await token.balanceOf(athleteB.address)).to.equal(100n * ONE_TOKEN);
    expect(await token.balanceOf(athleteC.address)).to.equal(30n * ONE_TOKEN);
    expect(await token.allowance(treasuryA.address, athleteB.address)).to.equal(20n * ONE_TOKEN);

    // Step 4: B tries 21 more SAT (must revert)
    await expect(
      token.connect(athleteB).transferFrom(treasuryA.address, athleteC.address, 21n * ONE_TOKEN)
    )
      .to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance")
      .withArgs(athleteB.address, 20n * ONE_TOKEN, 21n * ONE_TOKEN);

    // Step 5: C tries to transfer 31 SAT (must revert)
    await expect(
      token.connect(athleteC).transfer(athleteB.address, 31n * ONE_TOKEN)
    )
      .to.be.revertedWithCustomError(token, "ERC20InsufficientBalance")
      .withArgs(athleteC.address, 30n * ONE_TOKEN, 31n * ONE_TOKEN);

    // Balances & allowance unchanged after reverts
    expect(await token.balanceOf(treasuryA.address)).to.equal(999_870n * ONE_TOKEN);
    expect(await token.balanceOf(athleteB.address)).to.equal(100n * ONE_TOKEN);
    expect(await token.balanceOf(athleteC.address)).to.equal(30n * ONE_TOKEN);
    expect(await token.allowance(treasuryA.address, athleteB.address)).to.equal(20n * ONE_TOKEN);

    // Step 6: A revokes remaining allowance
    await token.connect(treasuryA).approve(athleteB.address, 0n);
    expect(await token.allowance(treasuryA.address, athleteB.address)).to.equal(0n);

    // Total supply remains fixed at 1,000,000 SAT
    expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY);
  });

  // 9. Sports activity award confirmation & cancellation logic
  it("9. should confirm a 10 SAT sports award transfer and keep balances unchanged when another award is cancelled", async function () {
    const { token, treasuryA, athleteB } = await deploySATFixture();
    const awardAmount = 10n * ONE_TOKEN;

    async function processSportsAward({ activityLabel, recipient, amount, confirmed }) {
      if (!confirmed) {
        return { activityLabel, executed: false, txHash: null };
      }
      const tx = await token.connect(treasuryA).transfer(recipient, amount);
      const receipt = await tx.wait();
      return { activityLabel, executed: true, txHash: receipt.hash };
    }

    const beforeBalance = await token.balanceOf(athleteB.address);

    // Confirmed award: Practice Attendance -> 10 SAT
    const confirmedResult = await processSportsAward({
      activityLabel: "Practice Attendance",
      recipient: athleteB.address,
      amount: awardAmount,
      confirmed: true,
    });
    expect(confirmedResult.executed).to.equal(true);
    expect(confirmedResult.txHash).to.be.a("string").and.match(/^0x[0-9a-fA-F]{64}$/);
    expect(await token.balanceOf(athleteB.address)).to.equal(beforeBalance + awardAmount);

    // Cancelled award: Tournament Participation -> 0 SAT transferred
    const afterConfirmBalance = await token.balanceOf(athleteB.address);
    const cancelledResult = await processSportsAward({
      activityLabel: "Tournament Participation",
      recipient: athleteB.address,
      amount: awardAmount,
      confirmed: false,
    });
    expect(cancelledResult.executed).to.equal(false);
    expect(cancelledResult.txHash).to.equal(null);
    expect(await token.balanceOf(athleteB.address)).to.equal(afterConfirmBalance);
    expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY);
  });

  // 10. Invalid inputs (zero/negative amount validation & zero-address receiver)
  it("10. should reject invalid addresses and handle zero-value ERC-20 transfers safely without changing supply", async function () {
    const { token, treasuryA, athleteB } = await deploySATFixture();

    await expect(token.connect(treasuryA).transfer("0x0000000000000000000000000000000000000000", 1n * ONE_TOKEN))
      .to.be.revertedWithCustomError(token, "ERC20InvalidReceiver");

    // In standard OpenZeppelin ERC-20, 0-value transfer succeeds with no balance change;
    // the frontend strictly rejects <= 0 amounts before sending any transaction.
    await token.connect(treasuryA).transfer(athleteB.address, 0n);
    expect(await token.balanceOf(athleteB.address)).to.equal(0n);
    expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY);
  });

  // 11. Rejects accidental ETH sent directly to contract (no payable checkout)
  it("11. should reject direct ETH payments since the token has no payable checkout", async function () {
    const { token, treasuryA } = await deploySATFixture();
    await expect(
      treasuryA.sendTransaction({
        to: await token.getAddress(),
        value: ethers.parseEther("1.0"),
      })
    ).to.be.reverted;
  });
});
