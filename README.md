# Lightweight Fabric ZK Client

This project derives a zk-proof from Fabric block data, checks the resulting Merkle paths in a Circom circuit, and verifies the Groth16 proof on a local Ethereum-compatible node.

## What the project does

The pipeline currently performs the following steps:

1. Reads a serialized Fabric block
2. Builds a Poseidon-based Merkle tree from the relevant transaction data
3. Extracts the target leaves and sibling paths required for the proof
4. Converts the proof data to the Circom input format
5. Compiles the Circom circuit
6. Generates a witness
7. Executes the trusted setup step using a PTAU file
8. Produces a Groth16 proving key and proof
9. Verifies the proof on-chain through a Solidity verifier contract
10. Measures gas usage for the transaction-based verification path

## Project structure

- `src/generate_multi_proof.py` — builds the Merkle proof bundle from Fabric protobuf data
- `src/convert_to_circom.js` — converts the proof bundle into Circom input
- `circuit/VerifyMultiMerklePath.circom` — the zero-knowledge circuit verifying the Merkle path
- `generate_proofs.sh` — end-to-end pipeline runner for proofs and verification
- `src/verifier.js` — Hardhat script that exports the generated verifier, deploys the wrapper contract, and records timing/gas numbers
- `contracts/Verifier.sol` — generated SnarkJS Solidity verifier output
- `contracts/VerifierGasWrapper.sol` — persistent wrapper used to force a real transaction and measure gas usage reliably
- `hardhat.config.js` — Hardhat configuration

## Setup

### Python environment

Use Python 3.12 for the project. The `fabric-protos-python` package in this repo is not reliable on Python 3.14 because its metadata is older than the runtime expectations and can trigger protobuf compatibility errors.

```bash
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install --upgrade pip setuptools wheel
python -m pip install -r requirements.txt
python -m pip install --no-deps fabric-protos-python
```

If you do need a newer protobuf runtime, keep it within the version range compatible with the project, for example `protobuf>=5.29.5,<6`.

### Node dependencies

Install the JavaScript tooling required by the proof stack:

```bash
npm install
npm install --save-dev snarkjs
```

### RAPIDSNARK requirement

This project also expects a RAPIDSNARK binary available in the environment for witness verification and proof handling. Install it according to the platform instructions for your machine, and ensure the `rapidsnark` executable is available on your `PATH`.

Example:

```bash
# install RAPIDSNARK from the project instructions for your OS
# then verify it is available
rapidsnark --help
```

## Run the full pipeline

```bash
./generate_proofs.sh
```

This script rebuilds the proof artifacts every time and writes the verification timing data to `proof_timings.csv` and `verification_timings.csv`.

## Verify proof and measure gas on-chain

To measure the proof verification cost on a local Hardhat network:

```bash
npx hardhat run src/verifier.js --network hardhat
```

To use a deployed Ethereum network instead, replace `hardhat` with the name of your configured network in `hardhat.config.js`, for example:

```bash
dotenv -e .env npx hardhat run src/verifier.js --network sepolia
```

> Replace `sepolia` with the actual network name you configured in `hardhat.config.js` or your environment. The script reads the configured Hardhat network and records the transaction gas used, effective gas price, and ETH cost.

## Generated files

The following files are generated during execution and are typically not committed:

- `multi_proof.json`
- `circom_input.json`
- `witness.wtns`
- `circuit_final.zkey`
- `proof.json`
- `public.json`
- `VerifyMultiMerklePath.r1cs`
- `VerifyMultiMerklePath.sym`
- `VerifyMultiMerklePath_js/`
- `artifacts/`
- `cache/`
- `proof_timings.csv`
- `verification_timings.csv`
- `*.ptau` trusted setup files

## Notes

- The proof pipeline expects a local PTAU trusted-setup artifact, such as `pot20_final.ptau`, before key generation can complete.
- The circuit and generated proof data use a Poseidon-based Merkle tree so the hash logic matches the Circom circuit.
- The generated Solidity verifier is created by SnarkJS and should be treated as a generated artifact; the stable transaction wrapper is kept in `contracts/VerifierGasWrapper.sol` so gas measurement survives future re-generation.
- The wrapper is necessary because the generated verifier exposes a `view` function, which does not create a transaction and therefore does not incur gas.
- Local validation is designed for Hardhat by default, but the same workflow can be adapted for a custom RPC endpoint or a paid testnet.
