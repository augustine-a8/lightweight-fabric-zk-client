// src/convert_to_circom.js  (updated)
const fs = require("fs");
const circomlibjs = require("circomlibjs");

async function main() {
  const data = JSON.parse(fs.readFileSync("multi_proof.json", "utf8"));
  const poseidon = await circomlibjs.buildPoseidon();

  const leaves = [];
  const pathElements = [];
  const pathIndices = [];

  // Convert merkleRoot
  const rootBigInt = BigInt("0x" + data.merkleRoot);
  const merkleRootPoseidon = poseidon.F.toString(poseidon([rootBigInt]));

  for (let i = 0; i < data.leaves.length; i++) {
    // Leaf
    const leafBigInt = BigInt("0x" + data.leaves[i]);
    leaves.push(poseidon.F.toString(poseidon([leafBigInt])));

    // Path elements
    const pathEl = [];
    for (let h of data.pathElements[i]) {
      const siblingBigInt = BigInt("0x" + h);
      pathEl.push(poseidon.F.toString(poseidon([siblingBigInt])));
    }
    pathElements.push(pathEl);
    pathIndices.push(data.pathIndices[i]);
  }

  const input = {
    leaves: leaves,
    merkleRoot: merkleRootPoseidon,
    pathElements: pathElements,
    pathIndices: pathIndices
  };

  fs.writeFileSync("circom_input.json", JSON.stringify(input, null, 2));
  console.log("✅ circom_input.json updated");
}

main().catch(console.error);