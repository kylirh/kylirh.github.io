---
title: Dark War
description: A colorful roguelike about exploring a ruined world and making it feel like home again.
url: https://darkwar.kylir.com/
action: Play the Game
artwork: ../../assets/dark-war.webp
alt: Flying cars above the city at sunset
---

Dark War began as a love letter to Mission Thunderbolt, a game I played as a kid.

## Back to Baddlar

Dave Scheifler released Mission Thunderbolt in 1992. Years later, I wanted to see what would happen if I took that world of ruined cities and underground corridors and gave players a reason to settle down there.

In Dark War you can explore the ruins, grow food, repair a hovercar and take a ship into orbit. If you’re looking for a place to start, head northeast to MegaCorp. Ask Marda about a repair kit.

![A player outside a building with a herd of tri-cornes nearby](../../assets/gameplay.png)

## Under the hood

The browser and desktop versions share a TypeScript simulation. PixiJS draws the world, and the desktop version runs in Electron. In a multiplayer game, one computer hosts the world and decides what happens when players act.

That separation matters even for a small interaction. If two players try to pick up the same item, only one of them should walk away with it.
