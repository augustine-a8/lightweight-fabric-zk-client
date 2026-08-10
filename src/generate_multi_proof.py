# generate_multi_proof_poseidon.py
import hashlib
import json
from fabric_protos_python.common import common_pb2
from circomlibpy.poseidon import PoseidonHash


def poseidon_hash_pair(left, right):
    return PoseidonHash().hash(2, [left, right])


def hash_bytes_to_field(value_bytes):
    return int.from_bytes(value_bytes, byteorder="big", signed=False)


def generate_multi_proof(pb_file_path, target_indices, output_file="multi_proof.json"):
    block = common_pb2.Block()
    with open(pb_file_path, 'rb') as f:
        block.ParseFromString(f.read())

    transactions = block.data.data

    # Build a Poseidon Merkle tree so that it matches the circuit's VerifyMerklePath logic.
    current_layer = [hash_bytes_to_field(hashlib.sha256(tx).digest()) for tx in transactions]
    tree = [current_layer[:]]
    while len(current_layer) > 1:
        if len(current_layer) % 2 != 0:
            current_layer.append(current_layer[-1])
        next_layer = []
        for i in range(0, len(current_layer), 2):
            next_layer.append(poseidon_hash_pair(current_layer[i], current_layer[i + 1]))
        tree.append(next_layer)
        current_layer = next_layer

    merkle_root = format(tree[-1][0], "x")

    bundle = {
        "merkleRoot": merkle_root,
        "leaves": [],
        "pathElements": [],
        "pathIndices": []
    }

    for idx in target_indices:
        leaf_hash = hash_bytes_to_field(hashlib.sha256(transactions[idx]).digest())
        bundle["leaves"].append(format(leaf_hash, "x"))

        path_elements = []
        path_indices = []
        current_idx = idx

        for level in range(len(tree) - 1):
            sibling_idx = current_idx ^ 1
            sibling_hash = tree[level][sibling_idx]
            path_elements.append(format(sibling_hash, "x"))
            path_indices.append(0 if current_idx % 2 == 0 else 1)
            current_idx //= 2

        bundle["pathElements"].append(path_elements)
        bundle["pathIndices"].append(path_indices)

    with open(output_file, 'w') as f:
        json.dump(bundle, f, indent=4)

    print(f"✅ Multi-proof generated for targets {target_indices}")
    print(f"   Saved to: {output_file}")
    return bundle


if __name__ == "__main__":
    generate_multi_proof(
        'block10.pb',
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31]
    )
