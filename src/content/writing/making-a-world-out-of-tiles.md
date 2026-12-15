---
title: Making a World Out of Tiles
description: What should happen when you step through a hole in the floor?
date: 2026-11-19
artwork: ../../assets/gameplay.png
alt: The explored tiles around a building in Dark War
draft: true
---

A hole in the floor sounds simple. Step onto the tile, move down a level, land. But what if the floor below hasn’t been generated yet?

## Start with the landing

The easiest rule to explain to a player is also a useful test for the generator. If you fall from one spot, you land directly beneath it.

```ts
const landing = { x: hole.x, y: hole.y }
```

That little rule ties two maps together. And if the next tile is another hole, you’ve got a much longer fall ahead of you.
