# CAD3D viewport background themes

The CAD3D viewport defaults to neutral medium gray (`#444444` background, `#5a5a5a` ground, `#777777` grid). A visible selector beside the view controls offers dark gray, light gray, technical white, SketchUp-inspired sky/ground, Revit/BIM white, and custom colors. The selection persists in browser-local environment settings and does not alter model geometry or native project files.

The ground remains a lit WebGL shadow receiver for the sun/shadow workflow. Its material albedo is color-corrected against the scene lighting so the selected neutral gray is not washed out. The 2D-canvas compatibility renderer follows the same palette.
