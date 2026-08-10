// SPDX-License-Identifier: MIT
pragma solidity >=0.7.0 <0.9.0;

import "./Verifier.sol";

contract VerifierGasWrapper is Groth16Verifier {
    function verifyProofTx(
        uint[2] calldata _pA,
        uint[2][2] calldata _pB,
        uint[2] calldata _pC,
        uint[1] calldata _pubSignals
    ) external payable returns (bool) {
        return super.verifyProof(_pA, _pB, _pC, _pubSignals);
    }
}
