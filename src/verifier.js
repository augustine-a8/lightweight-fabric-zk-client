const hre = require("hardhat");
const { execSync } = require("child_process");
const fs = require("fs");

async function main() {
  // Ensure contracts directory exists
  if (!fs.existsSync("contracts")) {
    fs.mkdirSync("contracts");
  }

  // Step 1: Generate Verifier.sol if it doesn't exist
  if (!fs.existsSync("contracts/Verifier.sol")) {
    console.log("Generating Verifier.sol...");
    try {
      execSync(
        "snarkjs zkey export solidityverifier VerifyMultiMerklePath_final.zkey contracts/Verifier.sol",
        { stdio: "inherit" }
      );
      console.log("Verifier.sol generated successfully");
    } catch (error) {
      throw new Error(`Verifier.sol generation failed: ${error.message}`);
    }
  } else {
    console.log("Verifier.sol already exists, skipping generation");
  }

  // Step 2: Compile contracts
  console.log("Compiling contracts...");
  try {
    await hre.run("compile");
    console.log("Compilation successful");
  } catch (error) {
    throw new Error(`Compilation failed: ${error.message}`);
  }

  // Step 3: Deploy the Verifier contract
  console.log("Deploying Verifier contract...");
  const Verifier = await hre.ethers.getContractFactory("Groth16Verifier");
  const verifier = await Verifier.deploy();
  await verifier.waitForDeployment();
  console.log(`Verifier deployed to: ${verifier.target}`);

  // Step 4: Generate calldata for the proof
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

  // Parse calldata
  try {
    const args = JSON.parse(`[${callData}]`);
    const a = args[0];
    const b = args[1];
    const c = args[2];
    const publicSignals = args[3]; // Contains 4 roots
    console.log("Calldata parsed successfully");

    // Step 5: Verify the proof on-chain
    console.log("Verifying proof on-chain...");
    const isValid = await verifier.verifyProof(a, b, c, publicSignals);
    console.log("Proof valid on-chain:", isValid);

    // Log public signals and proof for debugging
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