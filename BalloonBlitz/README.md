# Balloon Blitz

Unity 6000.7.1f1 (LTS), URP, Input System.

## Run
1. Install Unity 6000.7.1f1 from Unity Hub (add Android and iOS Build Support for phone builds).
2. Unzip `BalloonBlitz_RoyaltyFreeArt.zip` into this folder, or run `Tools/ArtPipeline/build_all.sh` to rebuild the art.
3. Open this folder in Unity Hub. The first open builds materials, prefabs and scenes. Rerun with **Balloon Blitz > Build Project Content**.
4. Choose **Balloon Blitz > Play From Main Menu**.

Keyboard: WASD or arrows drive, Shift or Space drift, F / J / Enter hammer, Space jump on foot, Esc pause.

## Checks
- `Tools/compile-check.sh`: compiles all assemblies against the installed editor, no licence needed
- `Tools/headless-tests.sh`: rules and full-race simulation
- Unity Test Runner, PlayMode: the hijack loop in the real race scene
- `Tools/ArtPipeline/verify_exports.py`: FBX names, sizes and materials

## Builds
**Balloon Blitz > Build** makes the APK, the App Bundle or the Xcode project. Signing keys are yours to add.
