const hre = require("hardhat");
const { execSync } = require("child_process");
const fs = require("fs");

function logDuration(label, startTime) {
  const durationMs = performance.now() - startTime;
  console.log(`${label}: ${durationMs.toFixed(2)} ms`);
  return durationMs;
}

async function main() {
  const csvPath = "verification_timings.csv";
  const timestamp = new Date().toISOString();

  if (!fs.existsSync("contracts")) {
    fs.mkdirSync("contracts");
  }

  if (!fs.existsSync("contracts/Verifier.sol")) {
    console.log("Generating Verifier.sol...");
    try {
      execSync(
        "snarkjs zkey export solidityverifier circuit_final.zkey contracts/Verifier.sol",
        { stdio: "inherit" }
      );
      console.log("Verifier.sol generated successfully");
    } catch (error) {
      throw new Error(`Verifier.sol generation failed: ${error.message}`);
    }
  } else {
    console.log("Verifier.sol already exists, skipping generation");
  }

  console.log("Compiling contracts...");
  try {
    const compileStart = performance.now();
    await hre.run("compile");
    logDuration("Compile time", compileStart);
    console.log("Compilation successful");
  } catch (error) {
    throw new Error(`Compilation failed: ${error.message}`);
  }

  console.log("Deploying Verifier contract...");
  const deployStart = performance.now();
  const Verifier = await hre.ethers.getContractFactory("VerifierGasWrapper");
  const verifier = await Verifier.deploy();
  await verifier.waitForDeployment();
  const deployDurationMs = logDuration("Deploy time", deployStart);
  console.log(`Verifier deployed to: ${verifier.target}`);

  console.log("Generating calldata...");
  let callData;
  try {
    callData = execSync("snarkjs zkesc public.json proof.json", {
      encoding: "utf8",
    }).trim();
    console.log("Calldata generated successfully");
  } catch (error) {
    throw new Error(
      `Calldata generation failed: ${error.stderr || error.message}`
    );
  }

  try {
    const args = JSON.parse(`[${callData}]`);
    const a = args[0];
    const b = args[1];
    const c = args[2];
    const publicSignals = args[3];
    console.log("Calldata parsed successfully");

    console.log("Verifying proof on-chain...");
    const verifyStart = performance.now();
    const tx = await verifier.verifyProofTx(a, b, c, publicSignals);
    const receipt = await tx.wait();
    const verifyDurationMs = logDuration("On-chain verification time", verifyStart);

    const gasUsed = receipt.gasUsed;
    const gasPrice = receipt.effectiveGasPrice ?? receipt.gasPrice;
    const gasCostWei = gasUsed * gasPrice;
    const gasCostEth = hre.ethers.formatEther(gasCostWei);

    console.log("Proof valid on-chain:", receipt.status === 1);
    console.log("Gas used:", gasUsed.toString());
    console.log("Effective gas price:", gasPrice.toString());
    console.log("Gas cost (ETH):", gasCostEth);

    const row = `${timestamp},${deployDurationMs.toFixed(2)},${verifyDurationMs.toFixed(2)},${gasUsed.toString()},${gasPrice.toString()},${gasCostEth},${receipt.status === 1}\n`;
    if (!fs.existsSync(csvPath)) {
      fs.writeFileSync(csvPath, "timestamp,deploy_ms,verify_ms,gas_used,gas_price_wei,gas_cost_eth,is_valid\n");
    }
    fs.appendFileSync(csvPath, row);

    console.log("Public Signals (roots):", publicSignals);
    console.log("Proof A:", a);
    console.log("Proof B:", b);
    console.log("Proof C:", c);
  } catch (error) {
    throw new Error(`Calldata parsing failed: ${error.message}`);
  }
}

main().catch((error) => {
  console.error("Error:", error.message);
  process.exitCode = 1;
});