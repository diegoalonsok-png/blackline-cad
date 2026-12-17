# Blackline Render Studio — independent web pilot

New renderer: Garrett Johnson's three-gpu-pathtracer 0.0.24 (MIT), with its own Three.js 0.181.1 and three-mesh-bvh 0.9.5. No Blender installation, no server rendering, no legacy screenshot fallback, no upload of model data. The existing BIM editor is unchanged apart from its render entry points.

## Build
From this directory: npm install, then npm run build. This creates assets/blackline-render-studio.js in the repository root. The prototype CI produces the bundle and day/night test PNGs as artifacts.

**Do not merge or deploy before** the pilot passes, visual inspection confirms usable lighting, and the generated bundle, pinned lockfile and dependency license notices are included in the deployment pipeline. Production should serve all dependencies from Blackline's own origin; do not relax the Cloudflare CSP.

Current limitations: snapshots preserve native triangles, colors and window opacity approximations only; not texture maps or material-specific BRDFs yet. Light power is a relative approximation. The environment is procedural, not a photographic HDRI. No denoiser or IES profile editor yet. Model view can still be affected by the source mesh's display style. Pilot caps are 400k triangles and 1600px width. Tests use a small model and software WebGL2; test on real Mac/Windows GPU and a furnished BIM house before enabling publicly.

## Upstream attribution
- https://github.com/gkjohnson/three-gpu-pathtracer (MIT)
- https://github.com/mrdoob/three.js (MIT)
- https://github.com/gkjohnson/three-mesh-bvh (MIT)

Include the actual installed dependency license notices with any distributed production bundle.
