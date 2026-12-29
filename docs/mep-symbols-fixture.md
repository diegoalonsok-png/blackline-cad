# Sanitary graphic symbols — isolated draft

This fixture adds 10 editable graphic families: 45°/90° elbows, tee, reducer,
floor trap, inspection chamber, shut-off valve, riser, vent, and a straight
graphic run whose length must be explicitly entered.

The source record contains a selected sanitary system, family, user/source
reference, optional diameter(s), material, slope label, tag, colour,
main/branch graphic role, and explicit placement. It does not infer a pipe
network or associate endpoints with nearby objects. A 1:100 graphic uses
symbolic strokes; 1:50 shows the **entered width**, not a verified manufacturer's
outside diameter or shape. Tee and reducer require both entered diameters for
outline mode. An unspecified dimension stays absent. Inspection chambers,
traps, risers, and vents are symbolic; a supplied diameter is a label only.
Fitting arms remain graphical unless a measured arm length is supplied.

The standalone editor generates local AXO group data with `mepSymbol`
metadata, graphic-only `mepRole:'symbol'` primitives, and editable placement.
A separate download contains a real model-unit DXF BLOCK and INSERT (not an
AutoCAD dynamic block). The 1:50/1:100 graphics are not a 3D fitting solid or
construction documentation. No pressure, flow, electrical, slope, diameter,
material, sizing, code, or compliance calculation is made. Values are
documented only from explicit user input or a stated drawing reference.
Review with a qualified professional. Not for construction.

## Native AXO integration
- Preserve `cleanMepSymbol(e.mepSymbol)` on the native group in `cleanPiece`.
- The editor's commit callback should add/replace the single existing group
  via the editor's normal undoable transaction and preserve its stable ID,
  placement, explicit source and data. Do not mutate unrelated drawings.
- Pass validated symbolic group instances to the MEP sheet overlay at the
  current paper scale; do not also render their source bars as routes.
  Graphic-only groups do not intersect sections as physical 3D fittings.
- Identify explicit fitting counts by persisted group identity/instance;
  never count individual symbol strokes as route length. A measured graphic
  run remains user-entered graphic geometry, not verified installed material.
- Keep original imported DXF untouched. Do not infer missing connections or
  automatically replace unidentified symbols.

The AXO source manager now uses the regular undoable editing transaction, including re-edit, saved native project, source-layer visibility and scale-specific installation sheets. The full 2D plan DXF exports visible explicit symbols as distinct native block definitions/INSERTs; the conventional 1:100 symbol remains editable, while the individual DXF download can select 1:50 and retain exact RGB. Graphic-only groups do not become solid geometry in 3D DXF. Quantities count typed graphical fitting instances separately, and a user-entered measured graphic run as a separate 2D category; symbol fragments are never counted as routes.

The independent and actual AXO browser fixtures exercise selection, preview, optional data validation, native/full-plan DXF download, insertion and re-edit, undo/redo, source visibility and 1:100/1:50 sheet toggles.
The fixture is synthetic; no user's drawing or private image is used.
