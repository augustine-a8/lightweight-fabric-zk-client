pragma circom 2.0.0;

include "../node_modules/circomlib/circuits/poseidon.circom";

template VerifyMerklePath(levels) {
    signal input leaf;
    signal input pathElements[levels];
    signal input pathIndices[levels];
    signal output root;

    signal computedPath[levels + 1];
    computedPath[0] <== leaf;

    component hashers[levels];
    component mux[levels];

    for (var i = 0; i < levels; i++) {
        mux[i] = DualMux();
        mux[i].in[0] <== computedPath[i];
        mux[i].in[1] <== pathElements[i];
        mux[i].s <== pathIndices[i];

        hashers[i] = Poseidon(2);
        hashers[i].inputs[0] <== mux[i].out[0];
        hashers[i].inputs[1] <== mux[i].out[1];

        computedPath[i + 1] <== hashers[i].out;
    }

    root <== computedPath[levels];
}

template DualMux() {
    signal input in[2];
    signal input s;
    signal output out[2];

    s * (s - 1) === 0;
    out[0] <== (in[1] - in[0]) * s + in[0];
    out[1] <== (in[0] - in[1]) * s + in[1];
}

template VerifyMultiMerklePath(levels, batchSize) {
    signal input leaves[batchSize];
    signal input merkleRoot;
    signal input pathElements[batchSize][levels];
    signal input pathIndices[batchSize][levels];

    component verifiers[batchSize];

    for (var i = 0; i < batchSize; i++) {
        verifiers[i] = VerifyMerklePath(levels);
        verifiers[i].leaf <== leaves[i];
        for (var j = 0; j < levels; j++) {
            verifiers[i].pathElements[j] <== pathElements[i][j];
            verifiers[i].pathIndices[j] <== pathIndices[i][j];
        }
        merkleRoot === verifiers[i].root;
    }
}

component main {public [merkleRoot]} = VerifyMultiMerklePath(8, 32); 