// src/convert_to_circom.js
const fs = require("fs");

async function main() {
  const data = JSON.parse(fs.readFileSync("multi_proof.json", "utf8"));

  const leaves = [];
  const pathElements = [];
  const pathIndices = [];

  const rootBigInt = BigInt("0x" + data.merkleRoot);

  for (let i = 0; i < data.leaves.length; i++) {
    const leafBigInt = BigInt("0x" + data.leaves[i]);
    leaves.push(leafBigInt.toString());

    const pathEl = [];
    for (let h of data.pathElements[i]) {
      const siblingBigInt = BigInt("0x" + h);
      pathEl.push(siblingBigInt.toString());
    }
    pathElements.push(pathEl);
    pathIndices.push(data.pathIndices[i]);
  }

  const input = {
    leaves: leaves,
    merkleRoot: rootBigInt.toString(),
    pathElements: pathElements,
    pathIndices: pathIndices
  };

  fs.writeFileSync("circom_input.json", JSON.stringify(input, null, 2));
  console.log("✅ circom_input.json updated");
}

main().catch(console.error);