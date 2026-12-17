# MotionFrame Text-to-Video Engine Blueprint

## Product goal
Turn a natural-language prompt into a coherent, editable 2D animated story. The engine must preserve the existing editor, timeline, local voice generation, templates, and export flow. It must not silently replace unknown subjects with unrelated objects or hide characters to simulate an action.

## 1. Understand the prompt
Build a language-understanding pipeline that supports English, Roman Hindi, and Devanagari Hindi:
1. Normalize Unicode, punctuation, spelling variants, whitespace, and common transliterations without destroying the original prompt.
2. Detect language and retain original text for titles/subtitles.
3. Extract entities: people, animals, vehicles, props, environment, weather, time of day, text/signs.
4. Extract attributes: age/style, colors, clothing, species, size, emotion, condition, relationships.
5. Extract actions and roles: actor, action, target, instrument, destination, manner, speed.
6. Extract temporal and causal words: first, then, while, after, before, because, suddenly, finally.
7. Resolve pronouns and references ("he", "it", "the same monkey") to stable entity IDs.
8. Detect camera and visual style instructions separately from story actions.
9. Keep confidence scores and unresolved details. Never invent a critical character or silently omit one.

## 2. Build a story plan before drawing
Represent the prompt as an ordered sequence of shots/scenes. Each beat has:
- goal and duration estimate
- visible entities and persistent entity IDs
- start/end positions and screen-space bounds
- action with start/end time
- emotion/expression and pose
- environment, props, and interaction/contact
- camera framing, movement, and transition
- narration/dialogue/subtitles when requested

Use temporal constraints so "A climbs while B watches; then B gets frightened and runs away" cannot become unrelated simultaneous idle animations. Actions must have preconditions and completion states.

## 3. Character continuity
Create each entity once and reuse its identity across all beats. Preserve species, colors, outfit, scale, face, and accessories. Keep characters inside the camera frame unless the story explicitly calls for an exit. Do not set opacity to zero merely because an entity is moving off screen; use a clear exit action and only hide after it crosses the frame boundary.

## 4. Action and motion system
Use reusable action primitives with parameters:
- locomotion: idle, walk, run, crawl, climb, jump, fall, fly, swim
- interaction: look-at, approach, avoid, chase, flee, touch, hold, carry, push, pull, sit, stand, pick-up, put-down
- body motion: reach, bend, turn, wave, gesture, head/eye direction
- emotion: happy, sad, angry, scared, surprised, focused, sleepy
- object motion: roll, bounce, swing, open, close, break, assemble
Each action defines a valid pose sequence, root trajectory, duration, easing, and completion condition. Climbing must include alternating hand/foot reaches and upward root movement; running must include leg/arm cycles and translation; fleeing must include a reaction beat before movement.

## 5. Spatial reasoning and layout
Use a normalized coordinate system with safe margins. Compute object bounds, support surfaces, depth order, and collision/overlap constraints. Place feet on ground, people on seats, animals on branches, and held props near hands. Trees need a visible trunk and branches; a character described as sitting on a branch must overlap the branch correctly. Avoid off-screen coordinates unless a planned exit requires them.

## 6. Camera and composition
Support wide, portrait, and square compositions. Plan establishing, medium, close-up, over-the-shoulder, and tracking shots. Keep important subjects in the safe area; use pan/zoom to follow action rather than shrinking subjects. Camera motion must not make characters disappear.

## 7. Environment and visual direction
Parse location, season, time, weather, lighting, palette, art style, mood, and background details independently. Layer backgrounds, midground, actors, props, foreground, atmosphere, and text. Preserve subject/background contrast and correct z-order.

## 8. Dialogue, voice, and sound
Keep dialogue attributed to the correct speaker. Support narration, character dialogue, subtitles, emotion, pauses, and scene timing. Reuse the existing local/offline voice engine when possible. Sound effects and music must be optional and must not require paid services.

## 9. Render and export
Use deterministic frame evaluation: the same scene and timestamp must produce the same frame. Interpolate keyframes with easing; clamp invalid values; use actual renderer-supported layer kinds and properties. Preserve aspect ratio, duration, fps, and audio sync. Never claim an unsupported codec or extension.

## 10. Validation before preview/export
Run scene validation:
- all required entities exist and are visible at the start of their first beat
- each entity has a supported renderer
- all keyframes are finite and ordered from 0 to 1
- scale, opacity, coordinates, and duration are in valid ranges
- no accidental off-screen placement or zero opacity
- interactions have spatial contact/proximity
- story beat order and action timing are consistent
- camera safe area contains the active subjects
If validation fails, repair the plan or show a useful warning instead of exporting a broken video.

## 11. User controls
Allow the user to regenerate one shot, lock a character's design, edit the storyboard, change action timing, camera, aspect ratio, and style, and undo/redo. Never destroy the existing scene/editor state when changing one part.

## 12. Testing strategy
Maintain prompt fixtures in English, Roman Hindi, and Devanagari Hindi. Include multi-character stories, pronouns, sequential actions, simultaneous actions, camera instructions, negative constraints, and edge cases. Test both scene-graph assertions and rendered-frame snapshots. A successful TypeScript build is necessary but does not prove that characters are visible or that the animation tells the requested story.

## Implementation order
1. Renderer-safe scene validation and visibility guarantees.
2. Structured prompt/story representation and multilingual normalization.
3. Entity identity and reference resolution.
4. Action primitives and timeline/beat planning.
5. Spatial layout, camera, and interaction constraints.
6. Storyboard editing, regression fixtures, and visual tests.
7. Optional local model integration only if it can run without a paid API; never make cloud AI a requirement.
