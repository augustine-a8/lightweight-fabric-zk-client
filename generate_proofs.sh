#!/bin/bash
set -e

source .venv/bin/activate

echo "🚀 Starting zk-proof generation pipeline..."

BATCH_SIZE=32

CSV_FILE="proof_timings.csv"
TIMESTAMP=$(date +"%Y-%m-%d_%H-%M-%S")

echo "timestamp,batch_size,witness_time_s,proof_time_s,total_time_s" > "$CSV_FILE"

TOTAL_START=$(date +%s.%N)

echo "Generating multi-proof..."
PYTHON_START=$(date +%s.%N)
python3.12 src/generate_multi_proof.py
PYTHON_TIME=$(echo "$(date +%s.%N) - $PYTHON_START" | bc)

echo "Converting to Circom input..."
CONVERT_START=$(date +%s.%N)
node src/convert_to_circom.js
CONVERT_TIME=$(echo "$(date +%s.%N) - $CONVERT_START" | bc)

echo "Compiling circuit..."
circom circuit/VerifyMultiMerklePath.circom \
  --r1cs --wasm --sym --O1 -p bn128 \
  -l ./node_modules/circomlib/circuits

echo "Generating witness..."
WITNESS_START=$(date +%s.%N)
cd VerifyMultiMerklePath_js || exit 1
node generate_witness.js VerifyMultiMerklePath.wasm ../circom_input.json ../witness.wtns
cd ..
WITNESS_TIME=$(echo "$(date +%s.%N) - $WITNESS_START" | bc)

echo "Generating proving key..."
# Replace this placeholder with the path to your own pre-generated PTAU file, e.g. ./pot20_final.ptau
snarkjs groth16 setup VerifyMultiMerklePath.r1cs ./pot20_final.ptau circuit_final.zkey

echo "Generating zk-proof with rapidsnark..."
PROOF_START=$(date +%s.%N)
time rapidsnark_prover \
    circuit_final.zkey \
    witness.wtns \
    proof.json \
    public.json
PROOF_TIME=$(echo "$(date +%s.%N) - $PROOF_START" | bc)

TOTAL_END=$(date +%s.%N)
TOTAL_TIME=$(echo "$TOTAL_END - $TOTAL_START" | bc)

echo "$TIMESTAMP,$BATCH_SIZE,$WITNESS_TIME,$PROOF_TIME,$TOTAL_TIME" >> "$CSV_FILE"

echo "🎉 Pipeline completed successfully!"
echo "   Batch Size     : $BATCH_SIZE"
echo "   Witness Time   : $WITNESS_TIME s"
echo "   Proof Time     : $PROOF_TIME s"
echo "   Total Time     : $TOTAL_TIME s"
echo "   Results saved to: $CSV_FILE"

deactivate