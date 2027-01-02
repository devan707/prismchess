# Creation capability checklist

All existing movement and ability controls remain available; the chess-rule regression suite exercises combinations.

## Movement
- Standard pieces and built-in starting pieces; up to ten alternative moves
- Absolute direction families and eight-way compass, relative quarter/eighth turns
- Exact or up-to distance; unlimited final segment; up to six segments
- Blocked travel, jumps, hops behind/past a blocker, jumping captures, running captures, repeated leap paths
- First move, resting moves, once/twice/three-times per game
- New: mixed blocking per segment, intermediate stopping and capture-and-continue

## Actions and traits
- Shooting one target, a line or a blast; min/max reach; blocked or jumping shots; before/after/instead
- Freeze, shield, turn allegiance, teleport, summon and resurrection
- Transformation on capture, promotion, victim transformation, leave pieces or explode on death
- Armor by side, breakable armor, piercing, protection from shots or Prism
- Castling/team movement, swaps, throws, pulls, edge crushing, carrying and mirrored/shared lives
- Repeated move/capture; size and facing; reserve structures, blocking, flipping and strengthening
- New: selected-move follow-ups, ordered extras, bounded repeat count, required completion

## Creation and delivery
- Manual editing, Wizard assistance, corrections and Undo
- Ready-made look, custom picture, generated look, saved drawing style
- Animations, sounds, worth and description
- Draft recovery, private/public piece save, putting a piece in a variant
- New ability requests and unsupported-idea handoff
- Board shape, size, placements, reserves, mirroring, win/capture/turn rules, looks and opponent
- New: fit, zoom, pinch, pan and adjustable board view size

## Explicit limits
- Three abilities and up to three ordered extras; six path segments; boards up to 16×16
- Only the last path segment may be unlimited
- Intermediate captures for single-square pieces; existing specialized big-piece restrictions remain
- Legacy hops stay single-segment; do not silently flatten advanced hop chains
- New advanced semantics use shared-rule computer search, not packed-engine search
- Newly branching paths are bounded before enumeration; overly broad paths ask for narrower directions or distances
