# DWG / DXF compatibility — CAD2D3D (2026-12-03)
| Feature | Current handling | Round-trip limitation |
|---|---|---|
| Standard BLOCK/INSERT, attributes | Native exchange for supported records | Validate source units, geometry and attributes with independent reader |
| Native Blackline parametric/dynamic rules | Native CADJSON or DXF with Blackline project trailer; standard DXF/DWG exports evaluated geometry | Proprietary DWG dynamic actions, visibility and lookup graphs not reconstructed |
| AEC proxy graphics | Bounded recovery of supported XY circles, circular arcs, three-point arcs and polylines, when cached graphics survive conversion | Geometry only; no wall layers, openings, hosts or AEC semantics reconstructed |
| AEC proprietary entities/auxiliary records | WASM checks omissions known to the writer; partial conversion requires consent | Original DWG remains authoritative. AEC records omitted by the reader cannot be claimed preserved |
| ACAD_EVALUATION_GRAPH / ACDBASSOC / BLOCK actions | DXF diagnostics for recognized records | No editable proprietary graph reconstruction |
| 3DSOLID/REGION/IMAGE etc. in 2D reader | Explicit diagnostic when unsupported | No silent claim of complete import |
| Verification | Synthetic DXF cases, existing binary conversion tests | Need real licensed DWG AEC + dynamic samples and independent CAD round-trip; equal entity counts do not prove fidelity |

The cache geometry protocol was cross-checked against the installed ezdxf ProxyGraphic implementation (circular_arc / circular_arc_3p). No external sample is included, and no proprietary object format is fabricated. The binary Rust/WASM converter is unchanged in this revision.
