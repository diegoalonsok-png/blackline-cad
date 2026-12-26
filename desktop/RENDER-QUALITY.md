# Render quality laboratory — publication gate

Isolated desktop Cycles script and reproducible test scene. No public web render, cloud service, PyTorch weights, billing or production deployment is changed.

The current GLB carries RGB, opacity and generic PBR values; the physical color mode now retains imported materials rather than overwriting walls/floors and classifying colors as wood or metal. Marked transparency is treated as a dielectric approximation, not a guaranteed glass classification. Physical sky, indirect bounces, denoising and vertical camera FOV are candidates for testing. Generic GLB materials are not equivalent to a complete architectural material library.

The workflow is intended to produce exterior, interior and sketch PNGs, check file dimensions, and retain images for human inspection. Passing file checks does not establish photorealism. Do not merge or publish without comparing actual outputs against professional references, then testing authorized CAD scenes. Next: true BIM material mapping/texture UVs, exposure, interior lighting, camera framing and separately validated PyTorch enhancement. Desktop requires installed Blender; browser-only users are not covered.
