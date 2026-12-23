# Development log

## 2026-12-23: visual redesign
- Rejected: flat-colour low-poly art. Removed the procedural cars, props and track visuals. Gameplay rules unchanged.
- New Blender pipeline in `Tools/ArtPipeline`; the circuit is generated from the gameplay `TrackLayout`, so visuals and collision share one path.
- Coupes are closed, so drivers are hidden while seated and appear on ejection.
- Chase camera lowered from 4.3 m to 2.35 m, field of view 52 to 60 with speed, banks in corners.
- Checked: compiles against Unity 6000.7.1f1; 25/25 headless tests; all FBX exports verified.
- Not checked: anything inside Unity (no licence on the build machine). Screenshots are Blender Cycles renders of the exported art with the game's camera, not Unity captures.
