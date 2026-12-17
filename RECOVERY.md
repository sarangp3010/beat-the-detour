# December 16 project recovery

The project directory was empty. This working copy combines the December 15 simulator project with the newer recovered-source archive and project-specific test, build, and generator records. The original save keys and app identifiers are in place. The local web design note was copied from the temporary beat-the-detour/web folder.

The lockfile was reconstructed from the installed dependency tree and npm metadata. The recovered challenge code needed corrections to use street IDs, the actual rematch closure, and board revisions. The challenge interface was unfinished in the archive. End-to-end challenge play has not been verified.

All 60 automated tests, typecheck, and validation passed. Generating levels and Daily boards in a scratch copy reproduced both JSON files byte for byte. A clean dependency install and both Expo exports succeeded. No device playtest was performed during recovery.

The original .ai decisions and progress notes were summarized from project records. The original AGENTS.md and seven ancillary benchmark, semantic search, and verification shell scripts were unavailable. Git history and previous private beta installers were not recovered. BETA.md describes the earlier build. No signing keys are included.

To restore from the source archive, unzip it into a fresh folder, run npm ci, then npx expo start.
