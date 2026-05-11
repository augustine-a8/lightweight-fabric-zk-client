#!/bin/bash
set -e

source venv/bin/activate

echo "🚀 Starting zk-proof generation pipeline..."

BATCH_SIZE=32

CSV_FILE="proof_timings.csv"
TIMESTAMP=$(date +"%Y-%m-%d_%H-%M-%S")

if [ ! -f "$CSV_FILE" ]; then
    echo "timestamp,batch_size,witness_time_s,proof_time_s,total_time_s" > "$CSV_FILE"
fi

TOTAL_START=$(date +%s.%N)

echo "Generating multi-proof..."
PYTHON_START=$(date +%s.%N)
python3.12 src/generate_multi_proof.py
PYTHON_TIME=$(echo "$(date +%s.%N) - $PYTHON_START" | bc)

echo "Converting to Circom input..."
CONVERT_START=$(date +%s.%N)
node src/convert_to_circom.js
CONVERT_TIME=$(echo "$(date +%s.%N) - $CONVERT_START" | bc)

if [ ! -f "VerifyMultiMerklePath.r1cs" ] || [ circuit/VerifyMultiMerklePath.circom -nt VerifyMultiMerklePath.r1cs ]; then
    echo "Compiling circuit..."
    circom circuit/VerifyMultiMerklePath.circom \
      --r1cs --wasm --sym --O1 -p bn128 \
      -l ./node_modules/circomlib/circuits
fi

echo "Generating witness..."
WITNESS_START=$(date +%s.%N)
cd VerifyMultiMerklePath_js || exit 1
node generate_witness.js VerifyMultiMerklePath.wasm ../circom_input.json ../witness.wtns
cd ..
WITNESS_TIME=$(echo "$(date +%s.%N) - $WITNESS_START" | bc)

if [ ! -f "circuit_final.zkey" ]; then
    echo "Generating proving key (this may take time)..."
    snarkjs groth16 setup VerifyMultiMerklePath.r1cs pot20_final.ptau circuit_final.zkey
fi

echo "Generating zk-proof with rapidsnark..."
PROOF_START=$(date +%s.%N)
time ~/github.com/augustine-a8/rapidsnark-linux-x86_64-v0.0.8/bin/prover \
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