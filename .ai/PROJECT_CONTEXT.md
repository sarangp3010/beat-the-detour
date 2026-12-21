# Project Purpose and Architecture

## Purpose
Beat the Detour is a mobile puzzle game built with React Native and Expo. The game features multiple gameplay modes including solo challenges, daily detours, and duels. Players navigate through road networks to find the shortest routes between locations.

## Current Architecture
The project follows a modular architecture with:
- Core game logic in `app/src/` directory
- Game modes: solo, daily, duel, and chapter-based challenges
- TypeScript for type safety and code reliability
- React Native components for UI rendering
- Expo framework for cross-platform compatibility

## Existing Features
- Solo gameplay with 100+ levels
- Daily detour challenges
- Duel mode for competitive play
- Chapter-based maps
- Route solving and validation
- Progress tracking with AsyncStorage
- Game state management

## Important Modules and Dependencies
- `app/src/solo.ts` - Solo game logic and level definitions
- `app/src/daily.ts` - Daily challenge implementation
- `app/src/chapters.ts` - Chapter-based gameplay
- `app/src/game.ts` - Core game state and mechanics
- `app/src/solver.ts` - Route solving algorithms
- `tests/` - Unit tests for game logic and validation

## Data Flow
1. Game data loaded from JSON files (`levels.json`, `daily.json`)
2. Player progress stored using AsyncStorage
3. Game state managed through React context and hooks
4. Validation occurs during build process to ensure board integrity
5. Routes are validated against shortest path solutions
The offline campaign uses app/src/chapters.ts for chapter boundaries and progress and app/src/ChapterMap.tsx for level selection and medals.

Campaign and Daily Detour share endpoint drawing in MapView and app/src/draw.ts. Each accepted street uses the ordinary move action for saves and Undo.
