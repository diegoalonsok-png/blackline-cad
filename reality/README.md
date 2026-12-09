# Blackline REALITY — fotogrametría en el navegador

## Fotos a 3D (RFOTO)
Motor propio en JavaScript (`photo-sfm.js`, `photo-worker.js`), sin dependencias ni servidor: SIFT, orientación relativa de 5 puntos, P3P, ajuste de haces con focal y distorsión, y nube densa multivista. De 3 a 40 fotos de la misma cámara. Las fotos no salen del equipo.

Comprobado: escena sintética de 8 m vista a 13,5 m (8 fotos), error mediano de la nube 4,4 mm y 12 mm en el percentil 90; fotos reales ImageDataset_SceauxCastle (11 fotos), 11/11 orientadas, 0,53 px, 470.000 puntos. El modelo no tiene escala hasta usar RESCALA y no equivale a un relevamiento certificado.

## Otras herramientas
RFACHADA (rectifica una foto y dibuja a escala, DXF/PNG), RESCALA (dos puntos), RNIVEL (tres puntos del piso), RLIMPIAR (puntos sueltos), RCORTE (planta o sección a DXF con líneas detectadas), RORTO (ortofoto PNG).

Pruebas: `node reality/reality-photo.test.cjs`. Lo que sigue documenta las etapas anteriores.

# Blackline REALITY — initial workspace

Independent browser tab, no modification of 2D/3D/BIM document state. Uses Blackline graphite tokens and typography. No upload of point-cloud data.

## Working browser functions
- Import XYZ/TXT/CSV (first three fields XYZ) and PLY ASCII 1.0 (vertex coordinates only); 200,000 point hard cap, 64 MiB file cap. PLY faces, RGB and binary are not preserved.
- Orbit, pan, zoom, top/front/isometric views, elevation display; drawing samples up to 60,000 points per frame.
- Non-destructive Z crop, restore, distance between two displayed sample points, bounds, CSV and DXF POINT export. DXF requires explicit source units. No georeferencing or automatic scale calibration.
- Commands RIMPORT, RCLEAR, RFIT, RTOP, RFRONT, RISO, RCROP, RRESTORE, RMEASURE, RCSV, RDXF are scoped to REALITY, not added to the CAD registry.

## Optional local photogrammetry engine
Install COLMAP separately under its own license and run:
```sh
python3 reality/colmap_reconstruct.py /path/photos /path/new-workspace --quality medium
```
This invokes the real COLMAP automatic reconstructor, logs output and produces a JSON status report. Dense reconstruction requires a compatible environment (often NVIDIA CUDA). This CLI is not launched by the browser; the binary PLY output must be converted to ASCII and reduced below the viewer cap using an external tool. The model is not metrically scaled until independently calibrated. No real-photo reconstruction has been verified in this change.

## Next professional milestones
Open3D/PDAL for LAS/LAZ/E57 and registration, octree streaming for large data, scale bars/GCP and CRS, triangulated meshes and texture, DSM/DTM and orthomosaic, QA report with independent checkpoints, Scan-to-BIM candidate geometry with user confirmation and IFC integration. Do not expose unimplemented buttons as functional.

Reference workflows: https://agisoft.freshdesk.com/support/solutions/articles/31000161959-script-with-general-processing-workflow ; https://support.pix4d.com/hc/en-us/articles/11188127036957 ; https://github.com/colmap/colmap/blob/main/doc/cli.rst

## Professional processing update
The REALITY page directly loads the existing `blackline-modern.css` stylesheet used by CAD2D and adds scoped layout overrides; compact SVG buttons include titles and accessible names. Browser visual parity still requires inspection.

New commands: RVOXEL (centroids of occupied voxels), RDENSITY (discard cells below occupancy threshold and output centroids; not statistical outlier removal), RPLY (ASCII XYZ PLY export), RQA (descriptive JSON report; no verified accuracy or CRS). All operate on the current cloud; Restore recovers the original. The grid is a screen reference, not a metric grid.

Optional local Open3D bridge, not yet tested with the installed native engine:
```sh
python3 reality/open3d_prepare.py /path/fused.ply /path/viewer.ply --voxel 0.05 --neighbors 20 --sigma 2
```
Install Open3D separately. The bridge can convert supported binary PLY to ASCII, downsample by voxel and perform statistical outlier filtering. Import the resulting PLY manually in REALITY. This does not establish metric scale, CRS or survey accuracy. Reference: https://www.open3d.org/docs/release/tutorial/geometry/pointcloud_outlier_removal.html

## Survey and registration update
RSCALE applies a user-entered uniform scale about XYZ origin; RGRID exports occupied elevation cell centers and means/min/max as CSV; RVOLUME estimates volume above and below a horizontal reference over occupied cells only. These are not interpolated DSM/DTM, orthomosaics, certified cut/fill or georeferencing. Restore clears scale and units. The manual scale factor is reported in RQA.

Optional local Open3D registration/mesh adapter:
```sh
python3 reality/open3d_register.py source.ply target.ply new-output --voxel 0.05 --max-distance 0.15 --mesh-depth 8
```
Point-to-plane ICP requires initial overlap; optional initial transform JSON. Exports registered PLY, fitness/RMSE and optional untextured Poisson mesh. Fitness threshold is not a survey accuracy certification; validate independent checkpoints. Native engine and real data have not been tested here. Mesh is not yet viewable as faces in the browser. Browser cap remains 200,000 points; use preparation adapter when necessary.

## GPU and binary PLY update (supersedes earlier viewer limits)
REALITY now attempts WebGL2 with depth testing, GPU vertex buffers cached between camera updates, origin-centered coordinates and elevation shading. Canvas 2D remains the fallback (up to 60,000 sampled points per frame). Picking uses CPU projection on demand; no octree, streaming, WebGPU, or actual GPU performance benchmark yet. Browser/driver execution and context recovery still require validation. 

Local PLY now accepts ASCII, binary little-endian and binary big-endian scalar vertex properties, including mixed types; only XYZ is retained, not colors, faces or textures. Vertex must be first. Guarded cap: 500,000 points, 64 MiB file size. Open3D adapters retain their earlier conservative 200,000 point threshold. The synthetic 500,000-point binary parser case and over-limit rejection passed, not a rendering speed test. Run `node reality/reality-core.test.cjs` for 35 regression assertions.

## LAS import
The existing import button accepts uncompressed LAS files. XYZ is decoded from signed integer coordinates using per-axis scales and offsets; the quality report preserves source version, format, scales, offsets and aggregate classification counts. It does not retain per-point classification, RGB, waveform or CRS records. Units must be explicitly confirmed. LAZ is rejected with a conversion message. Limit 500,000 points / 64 MiB. Synthetic fixtures exercise LAS 1.2 format 0 and LAS 1.4 format 6; other supported formats require real-data interoperability tests. Run `node reality/reality-las.test.cjs`.


## Professional photo alignment (local engine)
The existing COLMAP adapter now separates sparse photo alignment from dense processing.
For a first pass on a CPU-only computer:
```sh
python3 reality/colmap_reconstruct.py /path/photos /path/new-alignment --quality medium --sparse-only --cpu
```
Without --cpu, the installed COLMAP configuration can use GPU feature processing. Dense mode remains the default and may require CUDA. Each run requires a new workspace; no input images are uploaded or modified.

The JSON report includes elapsed time, image count, registered-image fraction, tie-point count and mean reprojection error in pixels when reported by COLMAP. Each disconnected model has its own PLY preview and log. Import one PLY at a time using REALITY's existing RIMPORT command, subject to its file and point limits. Do not merge disconnected models without registration. A successful alignment does not prove dense reconstruction or survey accuracy. No CRS, camera georeferencing, or metric accuracy is claimed. Browser orchestration and actual dataset validation remain pending.

Reference workflows (functional inspiration only; no third-party proprietary code or artwork): https://www.agisoft.com/features/professional-edition/ and https://colmap.github.io/cli.html
