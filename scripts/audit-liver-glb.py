#!/usr/bin/env python3
"""Audit public/models/liver.glb without modifying it.

Parses the GLB container and glTF JSON chunk using only the Python standard
library. Prints a human-readable inventory and optionally writes JSON output.
"""

from __future__ import annotations

import argparse
import json
import struct
import sys
from pathlib import Path
from typing import Any

GLB_MAGIC = 0x46546C67  # "glTF"
JSON_CHUNK = 0x4E4F534A  # "JSON"
BIN_CHUNK = 0x004E4942  # "BIN\0"

DEFAULT_GLB = Path(__file__).resolve().parent.parent / "public" / "models" / "liver.glb"


class GlbAuditError(Exception):
    """Raised when the GLB file cannot be parsed or is unsupported."""


def read_glb(path: Path) -> tuple[int, dict[str, Any], bytes | None]:
    """Return (version, gltf_json, bin_chunk_or_none)."""
    data = path.read_bytes()
    if len(data) < 12:
        raise GlbAuditError(f"File too small to be a valid GLB ({len(data)} bytes): {path}")

    magic, version, total_length = struct.unpack_from("<III", data, 0)
    if magic != GLB_MAGIC:
        raise GlbAuditError(
            f"Invalid GLB magic: expected 0x{GLB_MAGIC:08X}, got 0x{magic:08X}"
        )
    if version not in (1, 2):
        raise GlbAuditError(f"Unsupported GLB version {version}; expected 1 or 2")
    if total_length != len(data):
        raise GlbAuditError(
            f"GLB length mismatch: header says {total_length} bytes, file has {len(data)} bytes"
        )

    offset = 12
    json_doc: dict[str, Any] | None = None
    bin_chunk: bytes | None = None

    while offset + 8 <= len(data):
        chunk_length, chunk_type = struct.unpack_from("<II", data, offset)
        offset += 8
        chunk_end = offset + chunk_length
        if chunk_end > len(data):
            raise GlbAuditError(
                f"Chunk extends past end of file (offset {offset}, length {chunk_length})"
            )
        chunk_data = data[offset:chunk_end]
        offset = chunk_end
        # Chunks are padded to 4-byte boundaries.
        offset += (4 - (chunk_length % 4)) % 4

        if chunk_type == JSON_CHUNK:
            if json_doc is not None:
                raise GlbAuditError("Multiple JSON chunks are not supported")
            try:
                json_doc = json.loads(chunk_data.decode("utf-8"))
            except UnicodeDecodeError as exc:
                raise GlbAuditError(f"JSON chunk is not valid UTF-8: {exc}") from exc
            except json.JSONDecodeError as exc:
                raise GlbAuditError(f"JSON chunk is not valid JSON: {exc}") from exc
        elif chunk_type == BIN_CHUNK:
            bin_chunk = chunk_data

    if json_doc is None:
        raise GlbAuditError("GLB contains no JSON chunk")

    return version, json_doc, bin_chunk


def accessor_bounds(
    gltf: dict[str, Any], bin_chunk: bytes | None
) -> list[dict[str, Any]]:
    """Compute min/max for POSITION accessors when buffer data is available."""
    accessors = gltf.get("accessors") or []
    buffer_views = gltf.get("bufferViews") or []
    buffers = gltf.get("buffers") or []
    results: list[dict[str, Any]] = []

    for index, accessor in enumerate(accessors):
        entry: dict[str, Any] = {
            "index": index,
            "type": accessor.get("type"),
            "componentType": accessor.get("componentType"),
            "count": accessor.get("count"),
            "min": accessor.get("min"),
            "max": accessor.get("max"),
        }

        if entry["min"] is not None or entry["max"] is not None:
            results.append(entry)
            continue

        if accessor.get("type") != "VEC3":
            continue

        buffer_view_index = accessor.get("bufferView")
        if buffer_view_index is None or bin_chunk is None:
            continue

        view = buffer_views[buffer_view_index]
        if view.get("buffer", 0) != 0:
            continue
        if buffers and buffers[0].get("uri"):
            continue

        byte_offset = (view.get("byteOffset") or 0) + (accessor.get("byteOffset") or 0)
        byte_stride = view.get("byteStride") or 12
        count = accessor.get("count") or 0
        component_size = 4  # FLOAT
        needed = byte_offset + (count - 1) * byte_stride + component_size * 3
        if needed > len(bin_chunk):
            entry["boundsNote"] = "buffer data unavailable or truncated"
            results.append(entry)
            continue

        mins = [float("inf"), float("inf"), float("inf")]
        maxs = [float("-inf"), float("-inf"), float("-inf")]
        for vertex in range(count):
            base = byte_offset + vertex * byte_stride
            x, y, z = struct.unpack_from("<fff", bin_chunk, base)
            mins[0] = min(mins[0], x)
            mins[1] = min(mins[1], y)
            mins[2] = min(mins[2], z)
            maxs[0] = max(maxs[0], x)
            maxs[1] = max(maxs[1], y)
            maxs[2] = max(maxs[2], z)

        entry["min"] = [round(v, 6) for v in mins]
        entry["max"] = [round(v, 6) for v in maxs]
        results.append(entry)

    return results


def node_mesh_relationships(gltf: dict[str, Any]) -> list[dict[str, Any]]:
    nodes = gltf.get("nodes") or []
    meshes = gltf.get("meshes") or []
    relationships: list[dict[str, Any]] = []

    for node_index, node in enumerate(nodes):
        mesh_index = node.get("mesh")
        if mesh_index is None:
            continue
        mesh = meshes[mesh_index] if mesh_index < len(meshes) else {}
        relationships.append(
            {
                "nodeIndex": node_index,
                "nodeName": node.get("name"),
                "meshIndex": mesh_index,
                "meshName": mesh.get("name"),
            }
        )
    return relationships


def collect_extras(gltf: dict[str, Any]) -> dict[str, Any]:
    """Summarise application-specific extras at top level and on named entities."""
    summary: dict[str, Any] = {"assetExtras": (gltf.get("asset") or {}).get("extras")}

    def scan(section: str, items: list[dict[str, Any]] | None) -> list[dict[str, Any]]:
        found: list[dict[str, Any]] = []
        for index, item in enumerate(items or []):
            extras = item.get("extras")
            if extras:
                found.append(
                    {
                        "section": section,
                        "index": index,
                        "name": item.get("name"),
                        "extras": extras,
                    }
                )
        return found

    entity_extras: list[dict[str, Any]] = []
    for key in ("scenes", "nodes", "meshes", "materials", "textures", "images", "animations"):
        entity_extras.extend(scan(key, gltf.get(key)))

    summary["entityExtras"] = entity_extras
    summary["hasApplicationExtras"] = bool(summary["assetExtras"]) or bool(entity_extras)
    return summary


def primitive_count(gltf: dict[str, Any]) -> int:
    total = 0
    for mesh in gltf.get("meshes") or []:
        total += len(mesh.get("primitives") or [])
    return total


def build_inventory(path: Path) -> dict[str, Any]:
    version, gltf, bin_chunk = read_glb(path)

    scenes = gltf.get("scenes") or []
    nodes = gltf.get("nodes") or []
    meshes = gltf.get("meshes") or []
    materials = gltf.get("materials") or []
    textures = gltf.get("textures") or []
    images = gltf.get("images") or []
    animations = gltf.get("animations") or []
    skins = gltf.get("skins") or []

    inventory: dict[str, Any] = {
        "file": str(path),
        "fileSizeBytes": path.stat().st_size,
        "glbVersion": version,
        "gltfGenerator": (gltf.get("asset") or {}).get("generator"),
        "gltfVersion": (gltf.get("asset") or {}).get("version"),
        "counts": {
            "scenes": len(scenes),
            "nodes": len(nodes),
            "meshes": len(meshes),
            "primitives": primitive_count(gltf),
            "materials": len(materials),
            "textures": len(textures),
            "images": len(images),
            "animations": len(animations),
            "skins": len(skins),
            "accessors": len(gltf.get("accessors") or []),
            "bufferViews": len(gltf.get("bufferViews") or []),
            "buffers": len(gltf.get("buffers") or []),
        },
        "nodeNames": [node.get("name") for node in nodes],
        "meshNames": [mesh.get("name") for mesh in meshes],
        "materialNames": [material.get("name") for material in materials],
        "nodeMeshRelationships": node_mesh_relationships(gltf),
        "scenes": [
            {
                "index": index,
                "name": scene.get("name"),
                "nodes": scene.get("nodes") or [],
            }
            for index, scene in enumerate(scenes)
        ],
        "meshes": [
            {
                "index": index,
                "name": mesh.get("name"),
                "primitives": [
                    {
                        "materialIndex": primitive.get("material"),
                        "attributes": list((primitive.get("attributes") or {}).keys()),
                        "mode": primitive.get("mode", 4),
                        "extras": primitive.get("extras"),
                    }
                    for primitive in (mesh.get("primitives") or [])
                ],
                "extras": mesh.get("extras"),
            }
            for index, mesh in enumerate(meshes)
        ],
        "materials": [
            {
                "index": index,
                "name": material.get("name"),
                "alphaMode": material.get("alphaMode"),
                "doubleSided": material.get("doubleSided"),
                "extras": material.get("extras"),
            }
            for index, material in enumerate(materials)
        ],
        "accessorBounds": accessor_bounds(gltf, bin_chunk),
        "extrasSummary": collect_extras(gltf),
    }
    return inventory


def print_report(inventory: dict[str, Any]) -> None:
    counts = inventory["counts"]
    print(f"Liver GLB Audit: {inventory['file']}")
    print("=" * 72)
    print(f"File size:        {inventory['fileSizeBytes']:,} bytes")
    print(f"GLB version:      {inventory['glbVersion']}")
    print(f"glTF version:     {inventory.get('gltfVersion')}")
    print(f"Generator:        {inventory.get('gltfGenerator') or '(not recorded)'}")
    print()
    print("Counts")
    print("-" * 72)
    for key, value in counts.items():
        print(f"  {key:16} {value}")
    print()
    print("Node names")
    print("-" * 72)
    for index, name in enumerate(inventory["nodeNames"]):
        print(f"  [{index}] {name or '(unnamed)'}")
    print()
    print("Mesh names")
    print("-" * 72)
    for index, name in enumerate(inventory["meshNames"]):
        print(f"  [{index}] {name or '(unnamed)'}")
    print()
    print("Material names")
    print("-" * 72)
    for index, name in enumerate(inventory["materialNames"]):
        print(f"  [{index}] {name or '(unnamed)'}")
    print()
    print("Node -> mesh relationships")
    print("-" * 72)
    if inventory["nodeMeshRelationships"]:
        for rel in inventory["nodeMeshRelationships"]:
            print(
                f"  node[{rel['nodeIndex']}] {rel['nodeName'] or '(unnamed)'} "
                f"-> mesh[{rel['meshIndex']}] {rel['meshName'] or '(unnamed)'}"
            )
    else:
        print("  (none)")
    print()
    print("Scene graph")
    print("-" * 72)
    for scene in inventory["scenes"]:
        print(
            f"  scene[{scene['index']}] {scene['name'] or '(unnamed)'} "
            f"root nodes: {scene['nodes']}"
        )
    print()
    print("Mesh / primitive inventory")
    print("-" * 72)
    for mesh in inventory["meshes"]:
        print(f"  mesh[{mesh['index']}] {mesh['name'] or '(unnamed)'}")
        for p_index, primitive in enumerate(mesh["primitives"]):
            attrs = ", ".join(primitive["attributes"]) or "(none)"
            print(
                f"    primitive[{p_index}] material={primitive['materialIndex']} "
                f"attributes=[{attrs}] mode={primitive['mode']}"
            )
    print()
    print("Accessor min/max (where present)")
    print("-" * 72)
    if inventory["accessorBounds"]:
        for accessor in inventory["accessorBounds"]:
            label = f"accessor[{accessor['index']}] {accessor.get('type')}"
            if accessor.get("min") is not None:
                print(f"  {label} min={accessor['min']} max={accessor['max']}")
            else:
                note = accessor.get("boundsNote", "no bounds")
                print(f"  {label} ({note})")
    else:
        print("  (none)")
    print()
    extras = inventory["extrasSummary"]
    print("Application-specific extras")
    print("-" * 72)
    print(f"  Present: {extras['hasApplicationExtras']}")
    if extras.get("assetExtras"):
        print(f"  asset.extras: {json.dumps(extras['assetExtras'], ensure_ascii=False)}")
    for item in extras.get("entityExtras") or []:
        print(
            f"  {item['section']}[{item['index']}] "
            f"{item.get('name') or '(unnamed)'}: "
            f"{json.dumps(item['extras'], ensure_ascii=False)}"
        )
    if not extras["hasApplicationExtras"]:
        print("  (none detected)")


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit liver.glb structure without modifying it.")
    parser.add_argument(
        "glb",
        nargs="?",
        default=str(DEFAULT_GLB),
        help=f"Path to GLB file (default: {DEFAULT_GLB})",
    )
    parser.add_argument(
        "--output",
        "-o",
        help="Optional path to write JSON inventory (e.g. docs/liver-glb-inventory.json)",
    )
    args = parser.parse_args()

    path = Path(args.glb)
    if not path.is_file():
        print(f"ERROR: GLB file not found: {path}", file=sys.stderr)
        return 1

    try:
        inventory = build_inventory(path)
    except GlbAuditError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1

    print_report(inventory)

    if args.output:
        output_path = Path(args.output)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_text(json.dumps(inventory, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print()
        print(f"JSON inventory written to: {output_path}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
