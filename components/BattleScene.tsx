import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { BattleStats, Faction, SimulationConfig, UnitType, Formation, UnitCategory, GodPower, UnitInspectorData, MapType, LogMessage } from '../types';
import { Gamepad2, Crosshair, ZoomIn, User, Shield, Activity, Trophy } from 'lucide-react';

interface BattleSceneProps {
  config: SimulationConfig;
  isRunning: boolean;
  simulationSpeed: number;
  autoCam: boolean;
  cinematicMode: boolean;
  pixelMode: boolean;
  onStatsUpdate: (stats: BattleStats) => void;
  onUnitSelect: (data: UnitInspectorData | null) => void;
  onLog: (msg: LogMessage) => void;
  onFpsUpdate: (fps: number) => void;
  reinforceTrigger: { active: boolean, faction: Faction };
}

const DATA_SIZE = 16;
// 0:x, 1:y, 2:z, 3:StatusTimer, 4:HitFlashTimer, 5:AttackRecoilTimer, 6:HP, 7:State/DeathAnim, 8:RotY, 9:Target, 10:CD, 11:Status, 12:MaxHP, 13:Kills, 14:Shield, 15:IsBoss
// Status Enum: 0=Normal, 1=Panic, 2=Frozen, 3=Rallied, 4=Radiated, 5=Berserk, 6=Stunned

const PROJ_SIZE = 12;
const MAX_PROJECTILES = 1500; 
const PARTICLE_SIZE = 9;
const MAX_PARTICLES = 4000; 
const MAX_BLOOD = 2000;
const MAX_UNITS_PER_FACTION = 2000;
const MAX_TREES = 300;
const MAX_ROCKS = 150;
const MAX_BARRELS = 20;

// New: Floating Text System
interface FloatingText {
    x: number; y: number; z: number;
    text: string;
    life: number;
    color: string;
    isCrit: boolean;
}

enum ProjectileType {
  ARROW = 0, SPEAR = 1, BULLET = 2, LASER = 3, FIREBALL = 4, LIGHT_BOLT = 5, HEAL_ORB = 6, HERO_SHOT = 7,
  ROCKET = 8, VOID_ORB = 9, VOID_BEAM = 10, NATURE_ORB = 11,
  FLAME = 12, FROST_BOLT = 13, SKULL_BOLT = 14,
  METEOR = 15, BOULDER = 16, GRENADE = 17
}

interface UnitStats {
  category: UnitCategory;
  hp: number; speed: number; range: number; damage: number; cooldown: number;
  scale: [number, number, number]; color: number;
  emissive?: number; 
  hasShield?: boolean;
  regen?: boolean;
}

const UNIT_STATS: Record<UnitType, UnitStats> = {
  // PRIMAL
  [UnitType.CLUBMAN]:     { category: UnitCategory.PRIMAL, hp: 120, speed: 4.5, range: 2.5, damage: 15, cooldown: 1.0, scale: [0.55, 0.55, 0.55], color: 0x8b5a2b, regen: true },
  [UnitType.HUNTER]:      { category: UnitCategory.PRIMAL, hp: 80,  speed: 5.0, range: 20.0,damage: 35, cooldown: 2.0, scale: [0.5, 0.5, 0.5], color: 0xa0522d, regen: true },
  [UnitType.MAMMOTH]:     { category: UnitCategory.PRIMAL, hp: 600, speed: 2.0, range: 4.0, damage: 80, cooldown: 2.5, scale: [1.3, 1.3, 1.3], color: 0x5c4033, regen: true },
  [UnitType.SHAMAN]:      { category: UnitCategory.PRIMAL, hp: 140, speed: 3.5, range: 25.0,damage: 45, cooldown: 2.2, scale: [0.6, 0.6, 0.6], color: 0x2d5a27, emissive: 0x113311, regen: true },
  [UnitType.TREANT]:      { category: UnitCategory.PRIMAL, hp: 900, speed: 1.5, range: 3.5, damage: 90, cooldown: 3.0, scale: [1.2, 1.2, 1.2], color: 0x3f2e18, regen: true },

  // MODERN
  [UnitType.RIFLEMAN]:    { category: UnitCategory.MODERN, hp: 100, speed: 3.5, range: 40.0,damage: 25, cooldown: 0.8, scale: [0.55, 0.55, 0.55], color: 0x556b2f },
  [UnitType.SNIPER]:      { category: UnitCategory.MODERN, hp: 70,  speed: 3.0, range: 80.0,damage: 150,cooldown: 3.5, scale: [0.5, 0.5, 0.5], color: 0x2f4f4f },
  [UnitType.TANK]:        { category: UnitCategory.MODERN, hp: 800, speed: 1.5, range: 60.0,damage: 100,cooldown: 5.0, scale: [1.1, 1.1, 1.1], color: 0x3d4c53 },
  [UnitType.ROCKET_TRUCK]:{ category: UnitCategory.MODERN, hp: 400, speed: 2.0, range: 90.0,damage: 120,cooldown: 6.0, scale: [1.0, 1.0, 1.0], color: 0x4b5563 },
  [UnitType.PYRO]:        { category: UnitCategory.MODERN, hp: 180, speed: 4.0, range: 12.0,damage: 8,  cooldown: 0.1, scale: [0.55, 0.55, 0.55], color: 0xb91c1c },
  [UnitType.GRENADIER]:   { category: UnitCategory.MODERN, hp: 120, speed: 3.8, range: 25.0,damage: 60, cooldown: 2.5, scale: [0.55, 0.55, 0.55], color: 0x4a5d23 },

  // NEON
  [UnitType.CYBER_BLADE]: { category: UnitCategory.NEON,   hp: 150, speed: 7.0, range: 2.5, damage: 45, cooldown: 0.6, scale: [0.55, 0.55, 0.55], color: 0x00ffff, emissive: 0x0088aa, hasShield: true },
  [UnitType.LASER_MECH]:  { category: UnitCategory.NEON,   hp: 300, speed: 2.5, range: 50.0,damage: 15, cooldown: 0.2, scale: [0.9, 0.9, 0.9], color: 0xff00ff, emissive: 0xaa0088, hasShield: true },
  [UnitType.DRONE]:       { category: UnitCategory.NEON,   hp: 40,  speed: 9.0, range: 15.0,damage: 8,  cooldown: 0.4, scale: [0.4, 0.4, 0.4], color: 0xccff00, emissive: 0x448800, hasShield: true },
  
  // CELESTIAL
  [UnitType.PALADIN]:     { category: UnitCategory.CELESTIAL, hp: 500, speed: 3.0, range: 3.0, damage: 40, cooldown: 1.2, scale: [0.65, 0.65, 0.65], color: 0xffd700, emissive: 0x443300, hasShield: true },
  [UnitType.ANGEL]:       { category: UnitCategory.CELESTIAL, hp: 250, speed: 6.0, range: 30.0,damage: 60, cooldown: 1.5, scale: [0.6, 0.6, 0.6], color: 0xffffff, emissive: 0xaaaaaa, hasShield: true },
  [UnitType.HEALER]:      { category: UnitCategory.CELESTIAL, hp: 100, speed: 4.0, range: 25.0,damage: -50,cooldown: 2.0, scale: [0.5, 0.5, 0.5], color: 0xadd8e6, emissive: 0x004488, hasShield: true },
  
  // INFERNAL
  [UnitType.IMP]:         { category: UnitCategory.INFERNAL, hp: 60,  speed: 6.0, range: 2.0, damage: 20, cooldown: 0.8, scale: [0.35, 0.35, 0.35], color: 0xff4500, emissive: 0x661100 },
  [UnitType.DEMON]:       { category: UnitCategory.INFERNAL, hp: 350, speed: 4.5, range: 3.0, damage: 60, cooldown: 1.2, scale: [0.8, 0.8, 0.8], color: 0x8b0000, emissive: 0x550000 },
  [UnitType.BALROG]:      { category: UnitCategory.INFERNAL, hp: 1200,speed: 1.8, range: 5.0,damage: 200,cooldown: 4.0, scale: [1.6, 1.6, 1.6], color: 0x220000, emissive: 0xff2200 },

  // VOID
  [UnitType.VOIDLING]:    { category: UnitCategory.VOID,     hp: 40,  speed: 7.5, range: 2.0, damage: 12, cooldown: 0.5, scale: [0.3, 0.3, 0.3], color: 0x4b0082, emissive: 0x220044, hasShield: true },
  [UnitType.VOID_PRISM]:  { category: UnitCategory.VOID,     hp: 200, speed: 3.0, range: 45.0,damage: 5,  cooldown: 0.1, scale: [0.7, 0.7, 0.7], color: 0x9370db, emissive: 0x5511aa, hasShield: true },
  [UnitType.OBLITERATOR]: { category: UnitCategory.VOID,     hp: 1500,speed: 1.2, range: 60.0,damage: 300,cooldown: 5.0, scale: [2.0, 2.0, 2.0], color: 0x1a1a2e, emissive: 0xaa00ff, hasShield: true },

  // UNDEAD
  [UnitType.SKELETON]:    { category: UnitCategory.UNDEAD,   hp: 45,  speed: 5.0, range: 2.0, damage: 15, cooldown: 1.0, scale: [0.45, 0.45, 0.45], color: 0xe5e7eb, emissive: 0x222222, regen: true },
  [UnitType.NECROMANCER]: { category: UnitCategory.UNDEAD,   hp: 120, speed: 3.5, range: 35.0,damage: 30, cooldown: 1.8, scale: [0.55, 0.55, 0.55], color: 0x1f2937, emissive: 0x00ff00, regen: true },
  [UnitType.LICH]:        { category: UnitCategory.UNDEAD,   hp: 300, speed: 3.0, range: 45.0,damage: 50, cooldown: 2.5, scale: [0.7, 0.7, 0.7], color: 0x60a5fa, emissive: 0x00ffff, regen: true },
  [UnitType.VAMPIRE]:     { category: UnitCategory.UNDEAD,   hp: 200, speed: 6.0, range: 2.0, damage: 30, cooldown: 0.8, scale: [0.5, 0.5, 0.5], color: 0x880000, emissive: 0x440000 },

  // SIEGE
  [UnitType.CATAPULT]:    { category: UnitCategory.SIEGE,    hp: 300, speed: 1.0, range: 120.0,damage: 200,cooldown: 8.0, scale: [1.2, 1.2, 1.2], color: 0x854d0e },

  // STEALTH
  [UnitType.NINJA]:       { category: UnitCategory.STEALTH,  hp: 100, speed: 8.0, range: 2.0, damage: 70, cooldown: 1.5, scale: [0.5, 0.5, 0.5], color: 0x171717, emissive: 0x555555 },

  // ELITE
  [UnitType.SAMURAI]:     { category: UnitCategory.ELITE,    hp: 250, speed: 5.5, range: 2.5, damage: 55, cooldown: 0.9, scale: [0.6, 0.6, 0.6], color: 0xd4af37 },

  // TITAN
  [UnitType.GIANT]:       { category: UnitCategory.TITAN,    hp: 2500,speed: 1.0, range: 6.0, damage: 150,cooldown: 3.0, scale: [2.5, 2.5, 2.5], color: 0x57534e, regen: true }
};

const mergeGeometries = (geometries: THREE.BufferGeometry[]): THREE.BufferGeometry => {
    let totalVertices = 0;
    geometries.forEach(g => {
        if(g.index) g = g.toNonIndexed();
        totalVertices += g.attributes.position.count;
    });
    const position = new Float32Array(totalVertices * 3);
    const normal = new Float32Array(totalVertices * 3);
    const color = new Float32Array(totalVertices * 3); 
    let offset = 0;
    geometries.forEach(g => {
        const nonIndexed = g.index ? g.toNonIndexed() : g;
        const posAttr = nonIndexed.attributes.position;
        const normAttr = nonIndexed.attributes.normal;
        const colAttr = nonIndexed.attributes.color;
        
        position.set(posAttr.array, offset * 3);
        if(normAttr) normal.set(normAttr.array, offset * 3);
        else { for(let i=0; i<posAttr.count; i++) normal.set([0,1,0], (offset+i)*3); }
        
        if (colAttr) color.set(colAttr.array, offset * 3);
        else { for(let i=0; i<posAttr.count; i++) color.set([1,1,1], (offset+i)*3); }

        offset += posAttr.count;
    });
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    merged.setAttribute('color', new THREE.BufferAttribute(color, 3));
    merged.computeBoundingSphere(); 
    return merged;
};

const bake = (geo: THREE.BufferGeometry, x=0, y=0, z=0, sx=1, sy=1, sz=1, rx=0, ry=0, rz=0, colorHex?: number) => {
    const clone = geo.clone();
    clone.scale(sx, sy, sz);
    if(rx) clone.rotateX(rx);
    if(ry) clone.rotateY(ry);
    if(rz) clone.rotateZ(rz);
    clone.translate(x, y, z);
    
    if (colorHex !== undefined) {
        const c = new THREE.Color(colorHex);
        const colors = new Float32Array(clone.attributes.position.count * 3);
        for(let i=0; i<clone.attributes.position.count; i++) {
            colors[i*3] = c.r; colors[i*3+1] = c.g; colors[i*3+2] = c.b;
        }
        clone.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }
    return clone;
};

const createTreeGeometry = () => {
    const parts = [];
    const trunk = new THREE.CylinderGeometry(0.2, 0.3, 1.5, 5);
    const leaves1 = new THREE.ConeGeometry(1.2, 2.0, 6);
    const leaves2 = new THREE.ConeGeometry(0.9, 1.5, 6);
    
    parts.push(bake(trunk, 0, 0.75, 0, 1, 1, 1, 0, 0, 0, 0x5c4033)); 
    parts.push(bake(leaves1, 0, 2.0, 0, 1, 1, 1, 0, Math.random(), 0, 0x1a472a)); 
    parts.push(bake(leaves2, 0, 3.0, 0, 1, 1, 1, 0, Math.random(), 0, 0x2d5a27)); 
    return mergeGeometries(parts);
};

const createRockGeometry = () => {
    const geo = new THREE.DodecahedronGeometry(1, 0);
    return bake(geo, 0, 0.5, 0, 1, 0.8, 1, Math.random(), Math.random(), 0, 0x57534e);
};

const createBarrelGeometry = () => {
    const geo = new THREE.CylinderGeometry(0.6, 0.6, 1.5, 12);
    return bake(geo, 0, 0.75, 0, 1, 1, 1, 0, 0, 0, 0xef4444);
};

const createUnitGeometry = (type: UnitType): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const box = new THREE.BoxGeometry(1, 1, 1);
    const sphere = new THREE.SphereGeometry(1, 8, 8); 
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 8);
    const cone = new THREE.ConeGeometry(1, 1, 8);
    const icosa = new THREE.IcosahedronGeometry(1, 0);
    const addPart = (geo: THREE.BufferGeometry, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx=0, ry=0, rz=0) => {
        parts.push(bake(geo, x, y, z, sx, sy, sz, rx, ry, rz));
    };
    
    switch (type) {
        case UnitType.CLUBMAN: addPart(box, -0.2, 0.45, 0, 0.16, 0.8, 0.16); addPart(box, 0.2, 0.45, 0, 0.16, 0.8, 0.16); addPart(box, 0, 1.5, 0, 0.55, 0.9, 0.35); addPart(box, 0, 2.2, 0, 0.3, 0.35, 0.35); addPart(cyl, 0.55, 2.2, 0.7, 0.06, 0.08, 1.2, -Math.PI/4, 0, 0); addPart(cone, 0.6, 2.6, 1.1, 0.2, 0.6, 0.2, -Math.PI/4, 0, 0); break;
        case UnitType.HUNTER: addPart(box, -0.15, 0.45, 0, 0.14, 0.9, 0.14); addPart(box, 0.15, 0.45, 0, 0.14, 0.9, 0.14); addPart(cone, 0, 1.2, 0, 0.45, 1.2, 0.3); addPart(sphere, 0, 2.0, 0, 0.25, 0.25, 0.25); addPart(cyl, 0.3, 1.5, 0.4, 0.04, 0.04, 2.5, Math.PI/2, 0, 0); break;
        case UnitType.MAMMOTH: addPart(cyl, -0.6, 0.6, -0.6, 0.25, 0.25, 1.2); addPart(cyl, 0.6, 0.6, -0.6, 0.25, 0.25, 1.2); addPart(cyl, -0.6, 0.6, 0.6, 0.25, 0.25, 1.2); addPart(cyl, 0.6, 0.6, 0.6, 0.25, 0.25, 1.2); addPart(box, 0, 1.8, 0, 1.5, 1.5, 2.0); addPart(sphere, 0, 2.0, 1.5, 0.7, 0.7, 0.7); addPart(cyl, 0, 1.5, 2.2, 0.15, 0.1, 1.2, Math.PI/3, 0, 0); addPart(cone, -0.4, 1.8, 2.0, 0.08, 1.2, 0.08, Math.PI/2.5, 0.3, 0); addPart(cone, 0.4, 1.8, 2.0, 0.08, 1.2, 0.08, Math.PI/2.5, -0.3, 0); break;
        case UnitType.SHAMAN: addPart(cone, 0, 0.8, 0, 0.6, 1.6, 0.6); addPart(box, 0, 1.6, 0, 0.45, 0.7, 0.3); addPart(box, 0, 2.1, 0, 0.25, 0.3, 0.25); addPart(cone, 0, 2.4, 0, 0.35, 0.4, 0.35); addPart(box, 0.4, 2.0, 0.4, 0.1, 1.6, 0.1); break;
        case UnitType.TREANT: addPart(cyl, -0.4, 0.8, 0, 0.3, 0.3, 1.6); addPart(cyl, 0.4, 0.8, 0, 0.3, 0.3, 1.6); addPart(cyl, 0, 2.5, 0, 0.6, 0.5, 2.0); addPart(box, 0, 3.2, 0, 1.0, 0.8, 1.0); addPart(sphere, 0, 3.8, 0, 1.0, 1.0, 1.0); addPart(cyl, -0.8, 2.5, 0, 0.15, 0.1, 1.5, 0, 0, 0.5); addPart(cyl, 0.8, 2.5, 0, 0.15, 0.1, 1.5, 0, 0, -0.5); addPart(box, 0, 2.8, 0.5, 0.1, 0.1, 0.1); addPart(box, 0.2, 2.8, 0.5, 0.1, 0.1, 0.1); break;
        case UnitType.RIFLEMAN: addPart(box, -0.2, 0.7, 0, 0.16, 0.8, 0.16); addPart(box, 0.2, 0.7, 0, 0.16, 0.8, 0.16); addPart(box, 0, 1.5, 0, 0.5, 0.9, 0.35); addPart(box, 0, 2.2, 0, 0.25, 0.25, 0.25); addPart(sphere, 0, 2.3, 0, 0.3, 0.25, 0.32); addPart(box, 0.2, 1.4, 0.4, 0.08, 0.12, 1.2); break;
        case UnitType.SNIPER: addPart(cyl, -0.15, 0.6, 0, 0.1, 0.1, 1.2); addPart(cyl, 0.15, 0.6, 0, 0.1, 0.1, 1.2); addPart(box, 0, 1.6, 0, 0.4, 0.9, 0.25); addPart(sphere, 0, 2.3, 0, 0.2, 0.2, 0.2); addPart(cyl, 0.1, 1.5, 0.5, 0.05, 0.05, 2.0, Math.PI/2, 0, 0); break;
        case UnitType.TANK: addPart(box, -0.9, 0.5, 0, 0.5, 0.8, 2.4); addPart(box, 0.9, 0.5, 0, 0.5, 0.8, 2.4); addPart(box, 0, 0.9, 0, 1.6, 0.6, 2.2); addPart(box, 0, 1.6, -0.1, 1.2, 0.7, 1.4); addPart(cyl, 0, 1.6, 1.2, 0.15, 0.12, 2.0, Math.PI/2, 0, 0); break;
        case UnitType.ROCKET_TRUCK: addPart(box, -0.8, 0.4, 1.0, 0.4, 0.8, 0.4, Math.PI/2, 0, 0); addPart(box, 0.8, 0.4, 1.0, 0.4, 0.8, 0.4, Math.PI/2, 0, 0); addPart(box, -0.8, 0.4, -1.0, 0.4, 0.8, 0.4, Math.PI/2, 0, 0); addPart(box, 0.8, 0.4, -1.0, 0.4, 0.8, 0.4, Math.PI/2, 0, 0); addPart(box, 0, 0.8, 0, 1.4, 0.6, 3.0); addPart(box, 0, 1.5, 1.0, 1.2, 0.8, 0.8); addPart(box, 0, 1.5, -0.5, 1.0, 0.8, 1.5, -0.4, 0, 0); break;
        case UnitType.PYRO: addPart(box, -0.2, 0.7, 0, 0.16, 0.8, 0.16); addPart(box, 0.2, 0.7, 0, 0.16, 0.8, 0.16); addPart(box, 0, 1.5, 0, 0.5, 0.9, 0.4); addPart(box, 0, 2.2, 0, 0.3, 0.3, 0.3); addPart(box, 0, 2.2, 0.2, 0.1, 0.1, 0.1); addPart(cyl, 0, 1.5, -0.4, 0.2, 0.2, 0.8); addPart(cyl, 0.3, 1.3, 0.5, 0.05, 0.08, 0.8, Math.PI/2, 0, 0); addPart(cyl, 0.3, 1.3, 0.9, 0.02, 0.02, 0.2, Math.PI/2, 0, 0); break;
        case UnitType.GRENADIER: addPart(box, -0.25, 0.6, 0, 0.18, 0.9, 0.2); addPart(box, 0.25, 0.6, 0, 0.18, 0.9, 0.2); addPart(box, 0, 1.5, 0, 0.6, 0.9, 0.4); addPart(box, 0, 1.6, -0.3, 0.5, 0.6, 0.3); // Backpack
                                 addPart(box, 0, 2.2, 0, 0.28, 0.3, 0.28); addPart(sphere, 0, 2.2, 0, 0.28, 0.25, 0.32); break;
        case UnitType.CYBER_BLADE: addPart(cone, -0.2, 0.6, 0, 0.12, 1.2, 0.12, Math.PI); addPart(cone, 0.2, 0.6, 0, 0.12, 1.2, 0.12, Math.PI); addPart(box, 0, 1.6, 0, 0.4, 0.8, 0.25); addPart(box, 0, 2.2, 0, 0.25, 0.3, 0.25); addPart(box, 0.5, 1.5, 0.4, 0.05, 1.4, 0.1, Math.PI/3, 0, 0); break;
        case UnitType.LASER_MECH: addPart(box, -0.7, 1.2, 0, 0.3, 1.4, 0.4, 0.3, 0, 0); addPart(box, 0.7, 1.2, 0, 0.3, 1.4, 0.4, 0.3, 0, 0); addPart(box, 0, 2.2, 0, 1.2, 1.2, 1.4); addPart(cyl, -0.8, 2.2, 1.2, 0.1, 0.1, 0.6, Math.PI/2, 0, 0); addPart(cyl, 0.8, 2.2, 1.2, 0.1, 0.1, 0.6, Math.PI/2, 0, 0); break;
        case UnitType.DRONE: addPart(sphere, 0, 2.0, 0, 0.4, 0.4, 0.4); addPart(cyl, 0, 2.0, 0.4, 0.15, 0.15, 0.1, Math.PI/2, 0, 0); addPart(box, 0, 2.0, 0, 1.6, 0.1, 1.6, 0, Math.PI/4, 0); break;
        case UnitType.PALADIN: addPart(box, -0.3, 0.6, 0, 0.25, 1.2, 0.3); addPart(box, 0.3, 0.6, 0, 0.25, 1.2, 0.3); addPart(box, 0, 1.8, 0, 0.8, 1.2, 0.5); addPart(box, 0, 2.7, 0, 0.35, 0.45, 0.35); addPart(box, 0.7, 2.4, 0.9, 0.5, 0.3, 0.3, Math.PI/4, 0, 0); addPart(box, -0.5, 1.8, 0.4, 0.7, 1.0, 0.1, -0.2, 0, 0); break;
        case UnitType.ANGEL: addPart(cyl, 0, 1.0, 0, 0.3, 0.5, 2.0); addPart(box, 0, 2.2, 0, 0.5, 0.8, 0.3); addPart(sphere, 0, 2.8, 0, 0.3, 0.3, 0.3); addPart(cyl, 0, 3.2, 0, 0.4, 0.4, 0.05, Math.PI/2, 0, 0); addPart(box, -0.6, 2.4, -0.3, 1.8, 0.8, 0.1, 0, -0.3, 0.2); addPart(box, 0.6, 2.4, -0.3, 1.8, 0.8, 0.1, 0, 0.3, -0.2); break;
        case UnitType.HEALER: addPart(cone, 0, 1.0, 0, 0.6, 2.0, 0.6); addPart(box, 0, 1.8, 0, 0.5, 0.8, 0.3); addPart(sphere, 0, 2.3, 0, 0.35, 0.35, 0.35); addPart(cyl, 0.5, 1.5, 0.3, 0.05, 0.05, 2.2); break;
        case UnitType.IMP: addPart(box, -0.15, 0.4, 0, 0.1, 0.8, 0.15); addPart(box, 0.15, 0.4, 0, 0.1, 0.8, 0.15); addPart(sphere, 0, 1.0, 0, 0.3, 0.3, 0.25); addPart(box, 0, 1.5, 0, 0.25, 0.3, 0.25); break;
        case UnitType.DEMON: addPart(box, -0.3, 0.7, 0, 0.2, 1.4, 0.3); addPart(box, 0.3, 0.7, 0, 0.2, 1.4, 0.3); addPart(box, 0, 1.9, 0, 0.7, 1.2, 0.4); addPart(cone, -0.2, 2.9, 0.1, 0.08, 0.6, 0.08, -0.2, 0, 0.3); addPart(cone, 0.2, 2.9, 0.1, 0.08, 0.6, 0.08, -0.2, 0, -0.3); addPart(cyl, 0.5, 1.8, 0.5, 0.05, 0.05, 2.2, Math.PI/6, 0, 0); break;
        case UnitType.BALROG: addPart(box, -0.8, 1.5, 0, 0.6, 3.0, 0.8); addPart(box, 0.8, 1.5, 0, 0.6, 3.0, 0.8); addPart(box, 0, 4.0, 0, 2.0, 2.5, 1.2); addPart(box, 0, 5.8, 0.2, 0.9, 1.0, 1.0); addPart(cone, -0.8, 6.2, 0, 0.25, 1.8, 0.25, 0, 0, 0.5); addPart(cone, 0.8, 6.2, 0, 0.25, 1.8, 0.25, 0, 0, -0.5); addPart(box, -1.5, 4.5, -0.8, 3.0, 1.5, 0.2, 0.2, -0.2, 0.4); addPart(box, 1.5, 4.5, -0.8, 3.0, 1.5, 0.2, 0.2, 0.2, -0.4); break;
        case UnitType.VOIDLING: addPart(sphere, 0, 0.4, 0, 0.25, 0.2, 0.3); addPart(cone, 0.2, 0.2, 0.2, 0.05, 0.4, 0.05, 0.5, 0.5, 0); addPart(cone, -0.2, 0.2, 0.2, 0.05, 0.4, 0.05, 0.5, -0.5, 0); addPart(cone, 0, 0.6, 0.2, 0.08, 0.3, 0.08, 0.5, 0, 0); break;
        case UnitType.VOID_PRISM: addPart(icosa, 0, 2.0, 0, 0.5, 0.8, 0.5); addPart(cone, 0.5, 2.0, 0, 0.1, 0.8, 0.1, 0, 0, -Math.PI/2); break;
        case UnitType.OBLITERATOR: addPart(sphere, 0, 3.5, 0, 0.8, 0.8, 0.8); addPart(box, 0, 3.8, 0, 1.2, 0.2, 1.2); addPart(cyl, 0, 1.8, 1.2, 0.15, 0.1, 3.5, -0.4, 0, 0); addPart(cyl, -1.0, 1.8, -1.0, 0.15, 0.1, 3.5, 0.4, 0, 0.4); addPart(cyl, 1.0, 1.8, -1.0, 0.15, 0.1, 3.5, 0.4, 0, -0.4); break;
        case UnitType.SKELETON: addPart(box, -0.2, 0.7, 0, 0.06, 0.8, 0.06); addPart(box, 0.2, 0.7, 0, 0.06, 0.8, 0.06); addPart(box, 0, 1.5, 0, 0.15, 0.8, 0.1); addPart(box, 0, 1.6, 0, 0.4, 0.3, 0.15); addPart(box, 0, 2.1, 0, 0.2, 0.25, 0.2); addPart(box, 0.4, 1.4, 0.2, 0.05, 0.05, 0.8); break;
        case UnitType.NECROMANCER: addPart(cone, 0, 0.8, 0, 0.5, 1.6, 0.4); addPart(box, 0, 1.8, 0, 0.4, 0.8, 0.3); addPart(sphere, 0, 2.3, 0, 0.2, 0.2, 0.2); addPart(box, 0, 2.4, -0.1, 0.4, 0.4, 0.1); addPart(box, 0.4, 1.8, 0.4, 0.05, 1.8, 0.05); addPart(box, 0.4, 2.7, 0.4, 0.15, 0.15, 0.15); break;
        case UnitType.LICH: addPart(box, 0, 1.8, 0, 0.5, 1.2, 0.3); addPart(box, -0.3, 2.2, 0, 0.2, 0.6, 0.2, 0, 0, 0.2); addPart(box, 0.3, 2.2, 0, 0.2, 0.6, 0.2, 0, 0, -0.2); addPart(sphere, 0, 2.5, 0, 0.25, 0.25, 0.25); addPart(cone, 0, 2.8, 0, 0.3, 0.4, 0.3); addPart(box, 0, 1.0, 0, 0.4, 0.8, 0.1); break;
        case UnitType.VAMPIRE: addPart(box, -0.2, 0.8, 0, 0.15, 1.0, 0.15); addPart(box, 0.2, 0.8, 0, 0.15, 1.0, 0.15); addPart(box, 0, 1.8, 0, 0.5, 1.0, 0.3); 
                               addPart(box, 0, 1.5, -0.3, 0.8, 1.5, 0.1); // Cape
                               addPart(box, 0, 2.6, 0, 0.3, 0.4, 0.3); break;
        case UnitType.CATAPULT:
            addPart(box, -0.8, 0.5, 0, 0.2, 1.0, 2.5); // Left wheel base
            addPart(box, 0.8, 0.5, 0, 0.2, 1.0, 2.5); // Right wheel base
            addPart(cyl, -0.9, 0.5, 1.0, 0.6, 0.2, 2.0, 0, 0, Math.PI/2); // Wheels
            addPart(cyl, 0.9, 0.5, 1.0, 0.6, 0.2, 2.0, 0, 0, Math.PI/2);
            addPart(cyl, -0.9, 0.5, -1.0, 0.6, 0.2, 2.0, 0, 0, Math.PI/2);
            addPart(cyl, 0.9, 0.5, -1.0, 0.6, 0.2, 2.0, 0, 0, Math.PI/2);
            addPart(box, 0, 1.2, 0, 1.4, 0.2, 2.0); // Base
            addPart(box, 0, 2.0, -0.5, 0.2, 2.0, 0.2, Math.PI/4, 0, 0); // Arm
            addPart(sphere, 0, 2.8, -1.2, 0.5, 0.5, 0.5); // Rock
            break;
        case UnitType.NINJA:
            addPart(box, 0, 1.0, 0, 0.6, 1.2, 0.4); 
            addPart(sphere, 0, 1.8, 0, 0.35, 0.35, 0.35); 
            addPart(box, 0, 1.8, 0.3, 0.3, 0.1, 0.1); 
            addPart(box, 0.4, 1.2, 0.3, 0.1, 0.8, 0.1, 0, 0, -0.2); 
            addPart(box, -0.4, 1.2, -0.2, 0.1, 0.8, 0.1, 0.5, 0, 0.2); 
            addPart(box, 0.6, 1.0, 0.6, 0.05, 1.5, 0.1, -0.5, 0, 0); // Sword
            break;
        case UnitType.SAMURAI:
            addPart(box, 0, 1.0, 0, 0.7, 1.3, 0.5); // Armor Body
            addPart(box, -0.5, 1.2, 0, 0.3, 0.6, 0.4); // Shoulder L
            addPart(box, 0.5, 1.2, 0, 0.3, 0.6, 0.4); // Shoulder R
            addPart(sphere, 0, 1.9, 0, 0.35, 0.35, 0.35); // Head
            addPart(cyl, 0, 2.1, 0, 0.45, 0.45, 0.1); // Helmet rim
            addPart(box, 0, 1.5, -0.4, 0.1, 1.2, 0.1); // Banner Pole
            addPart(box, 0, 2.0, -0.4, 0.6, 0.4, 0.05); // Banner Flag
            break;
        case UnitType.GIANT:
            addPart(box, 0, 1.5, 0, 1.5, 1.8, 1.2); // Torso
            addPart(box, -1.2, 1.5, 0, 0.6, 2.0, 0.6); // Arm L
            addPart(box, 1.2, 1.5, 0, 0.6, 2.0, 0.6); // Arm R
            addPart(box, -0.6, 0, 0, 0.7, 2.0, 0.7); // Leg L
            addPart(box, 0.6, 0, 0, 0.7, 2.0, 0.7); // Leg R
            addPart(box, 0, 3.0, 0, 0.8, 0.8, 0.8); // Head
            addPart(box, 0, 2.2, -0.8, 2.0, 1.0, 0.5); // Rock on back
            break;
        default:
            addPart(box, 0, 1, 0, 1, 2, 1);
    }
    return mergeGeometries(parts);
};

const getTerrainHeight = (x: number, z: number, mapType: MapType, hasMountains: boolean, hasRiver: boolean) => {
  if (mapType === 'Bridge') {
      const inRedPlatform = (x > -60 && x < 60 && z > -125 && z < -25);
      const inBluePlatform = (x > -60 && x < 60 && z > 25 && z < 125);
      const inBridge = (x > -15 && x < 15 && z >= -25 && z <= 25);
      if (inRedPlatform || inBluePlatform || inBridge) return 0;
      return -100;
  }
  if (mapType === 'Flat' || mapType === 'Cyber') return 0;

  let y = 0;
  
  if (mapType === 'Moon') {
      // Craters
      y = Math.sin(x * 0.05) * Math.cos(z * 0.05) * 1.5;
      const crater1 = Math.sqrt(x*x + z*z);
      if (crater1 < 20) y -= (20 - crater1) * 0.5;
      const crater2 = Math.sqrt((x-40)*(x-40) + (z+30)*(z+30));
      if (crater2 < 15) y -= (15 - crater2) * 0.4;
      return y;
  }

  if (mapType === 'Desert') {
      // Dunes
      y = Math.sin(x * 0.03 + z * 0.01) * 3 + Math.sin(z * 0.05) * 1;
      return y;
  }

  if (mapType === 'Swamp') {
      // Low, messy terrain
      y = Math.sin(x * 0.1) * Math.cos(z * 0.1) * 0.5;
      y += Math.sin(x * 0.3) * Math.cos(z * 0.3) * 0.2;
      return y - 1.0;
  }

  y += Math.sin(x * 0.04) * Math.cos(z * 0.04) * 2;
  y += Math.sin(x * 0.1) * Math.cos(z * 0.1) * 0.5;

  if (mapType === 'Valley') {
      const v = Math.abs(x) - 15;
      if (v > 0) y += (v * v) * 0.05;
  } else if (mapType === 'Peak') {
      const dist = Math.sqrt(x*x + z*z);
      y += 60 * Math.exp(-dist * dist / 3000); 
  } else if (mapType === 'Hills') {
      y *= 1.5;
  } else if (mapType === 'Volcano') {
      const dist = Math.sqrt(x*x + z*z);
      if (dist < 20) y = -5 + (dist*dist * 0.05); 
      else y = (100 - dist) * 0.5 + Math.random()*2;
      if (y < -2) y = -2; 
  }

  if (hasMountains && mapType !== 'Volcano') {
    const mountainNoise = Math.sin(x * 0.05 + 10) * Math.cos(z * 0.05 + 5) * 12;
    if (mountainNoise > 0) y += mountainNoise;
  }
  return y;
};

export const BattleScene: React.FC<BattleSceneProps> = ({ config, isRunning, simulationSpeed, autoCam, cinematicMode, pixelMode, onStatsUpdate, onUnitSelect, onLog, onFpsUpdate, reinforceTrigger }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const uiCanvasRef = useRef<HTMLCanvasElement>(null); 
  const reqIdRef = useRef<number>();
  const statsRef = useRef<BattleStats>({ redCount: 0, blueCount: 0, timeElapsed: 0, status: 'IDLE' });

  const [viewMode, setViewMode] = useState<'ORBIT' | 'FPS'>('ORBIT');
  const viewModeRef = useRef<'ORBIT' | 'FPS'>('ORBIT');
  const shakeIntensityRef = useRef(0);
  const hitMarkerRef = useRef(0); 
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const weatherTimerRef = useRef(0);
  const dayTimeRef = useRef(0);
  const slowMoRef = useRef(false);
  const cinematicTargetRef = useRef<THREE.Vector3 | null>(null);
  const cinematicTimerRef = useRef(0);

  useEffect(() => { viewModeRef.current = viewMode; }, [viewMode]);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const dirLightRef = useRef<THREE.DirectionalLight | null>(null);
  
  const redMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const blueMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const treeMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const rockMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const barrelMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const projectileMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const particleMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const bloodMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const groundMeshRef = useRef<THREE.Mesh | null>(null);
  const gridHelperRef = useRef<THREE.GridHelper | null>(null);
  const rainSystemRef = useRef<THREE.Points | null>(null);
  
  const redDataRef = useRef<Float32Array>(new Float32Array(MAX_UNITS_PER_FACTION * DATA_SIZE));
  const blueDataRef = useRef<Float32Array>(new Float32Array(MAX_UNITS_PER_FACTION * DATA_SIZE));
  const projectileDataRef = useRef<Float32Array>(new Float32Array(MAX_PROJECTILES * PROJ_SIZE));
  const particleDataRef = useRef<Float32Array>(new Float32Array(MAX_PARTICLES * PARTICLE_SIZE));
  const bloodDataRef = useRef<{count: number, matrices: THREE.Matrix4[], times: number[]}>({ count: 0, matrices: [], times: [] });
  const barrelDataRef = useRef<{pos: THREE.Vector3, active: boolean}[]>([]);
  
  const blackHolesRef = useRef<{pos: THREE.Vector3, life: number}[]>([]);

  const isPaintingRef = useRef(false);
  const lastPaintPosRef = useRef<THREE.Vector3 | null>(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const mouseRef = useRef(new THREE.Vector2());

  const playerRef = useRef({
    position: new THREE.Vector3(0, 5, 50),
    velocity: new THREE.Vector3(),
    rotation: new THREE.Euler(0, 0, 0, 'YXZ'),
    isGrounded: false,
    speed: 20,
    jumpForce: 12
  });
  const keysRef = useRef<{ [key: string]: boolean }>({});

  const spawnFloatingText = (x: number, y: number, z: number, text: string, color: string, isCrit: boolean = false) => {
      floatingTextsRef.current.push({ x, y: y + 2, z, text, life: 1.0, color, isCrit });
  };

  const spawnUnit = (faction: Faction, type: UnitType, x: number, z: number) => {
      const isRed = faction === Faction.RED;
      const data = isRed ? redDataRef.current : blueDataRef.current;
      const stats = UNIT_STATS[type];
      const mesh = isRed ? redMeshRef.current : blueMeshRef.current;
      if (!mesh) return;

      for(let i=0; i<MAX_UNITS_PER_FACTION; i++) {
          const off = i * DATA_SIZE;
          if (data[off+7] <= 0) { 
              const y = getTerrainHeight(x, z, config.terrain.mapType, config.terrain.hasMountains, config.terrain.hasRiver);
              data[off] = x; data[off+1] = y; data[off+2] = z;
              data[off+6] = stats.hp; data[off+7] = 1; data[off+9] = -1; data[off+11] = 0; 
              data[off+12] = stats.hp; data[off+13] = 0; data[off+14] = stats.hasShield ? stats.hp * 0.5 : 0; 
              spawnParticles(5, x, y+2, z, isRed ? 0xcc0000 : 0x0000cc);
              return;
          }
      }
  };

  useEffect(() => {
      if (reinforceTrigger.active) {
          for(let i=0; i<10; i++) {
              const x = (Math.random()-0.5) * 40;
              const z = (reinforceTrigger.faction === Faction.RED ? -50 : 50) + (Math.random()-0.5) * 20;
              spawnUnit(reinforceTrigger.faction, UnitType.TANK, x, z);
          }
      }
  }, [reinforceTrigger]);

  const enterFPS = () => {
    if (containerRef.current) containerRef.current.requestPointerLock();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
        keysRef.current[e.code] = true;
        if (e.code === 'KeyT') slowMoRef.current = !slowMoRef.current;
    };
    const handleKeyUp = (e: KeyboardEvent) => keysRef.current[e.code] = false;
    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return;
      if (document.pointerLockElement === containerRef.current) {
        playerRef.current.rotation.y -= e.movementX * 0.002;
        playerRef.current.rotation.x -= e.movementY * 0.002;
        playerRef.current.rotation.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, playerRef.current.rotation.x));
      }
      const rect = containerRef.current.getBoundingClientRect();
      mouseRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseRef.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (isPaintingRef.current && config.brush.active && groundMeshRef.current && cameraRef.current) paintUnit();
    };
    const handleMouseDown = () => {
        if (document.pointerLockElement === containerRef.current) { shootProjectile(); return; }
        if (config.brush.active) { isPaintingRef.current = true; paintUnit(); } else handleInspect();
    };
    const handleMouseUp = () => { isPaintingRef.current = false; lastPaintPosRef.current = null; };
    const handlePointerLockChange = () => setViewMode(document.pointerLockElement === containerRef.current ? 'FPS' : 'ORBIT');

    document.addEventListener('keydown', handleKeyDown); document.addEventListener('keyup', handleKeyUp);
    document.addEventListener('mousemove', handleMouseMove); document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('mouseup', handleMouseUp); document.addEventListener('pointerlockchange', handlePointerLockChange);
    return () => {
      document.removeEventListener('keydown', handleKeyDown); document.removeEventListener('keyup', handleKeyUp);
      document.removeEventListener('mousemove', handleMouseMove); document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('mouseup', handleMouseUp); document.removeEventListener('pointerlockchange', handlePointerLockChange);
    };
  }, [config.brush]);

  // ... (spawnParticles same) ...
  const spawnParticles = (count: number, x: number, y: number, z: number, colorHex: number, isShockwave = false) => {
      const pData = particleDataRef.current;
      let spawned = 0;
      for(let i=0; i<MAX_PARTICLES; i++) {
          if(spawned >= count) break;
          const off = i * PARTICLE_SIZE;
          if(pData[off + 6] <= 0) { 
             pData[off] = x; pData[off+1] = y; pData[off+2] = z;
             if (isShockwave) {
                const angle = Math.random() * Math.PI * 2;
                const speed = 15;
                pData[off+3] = Math.cos(angle) * speed; 
                pData[off+4] = 0; 
                pData[off+5] = Math.sin(angle) * speed;
                pData[off+6] = 0.4; pData[off+7] = 2.0; 
             } else {
                const spd = 8; 
                pData[off+3] = (Math.random()-0.5) * spd; pData[off+4] = Math.random() * spd * 0.8; pData[off+5] = (Math.random()-0.5) * spd;
                pData[off+6] = 0.5 + Math.random()*0.5; pData[off+7] = 1.0; 
             }
             pData[off+8] = colorHex; 
             spawned++;
          }
      }
  };

  const spawnBlood = (x: number, y: number, z: number) => {
      if (!bloodMeshRef.current || bloodDataRef.current.count >= MAX_BLOOD) return;
      const dummy = new THREE.Object3D();
      dummy.position.set(x, y + 0.1, z);
      dummy.rotation.set(-Math.PI/2, 0, Math.random() * Math.PI * 2);
      const scale = 0.8 + Math.random() * 0.8;
      dummy.scale.set(scale, scale, 1);
      dummy.updateMatrix();
      bloodMeshRef.current.setMatrixAt(bloodDataRef.current.count, dummy.matrix);
      bloodDataRef.current.times[bloodDataRef.current.count] = 0; 
      bloodDataRef.current.count++;
      bloodMeshRef.current.instanceMatrix.needsUpdate = true;
  };

  const shootProjectile = () => {
      if (!cameraRef.current) return;
      const origin = cameraRef.current.position.clone();
      const dir = new THREE.Vector3();
      cameraRef.current.getWorldDirection(dir);
      const x = origin.x + dir.x * 2;
      const y = origin.y + dir.y * 2;
      const z = origin.z + dir.z * 2;

      for(let p=0; p<MAX_PROJECTILES; p++) {
          if(projectileDataRef.current[p*PROJ_SIZE+6]<=0) {
              const off = p*PROJ_SIZE;
              projectileDataRef.current[off]=x; projectileDataRef.current[off+1]=y; projectileDataRef.current[off+2]=z;
              projectileDataRef.current[off+3]=dir.x * 60; projectileDataRef.current[off+4]=dir.y * 60; projectileDataRef.current[off+5]=dir.z * 60;
              projectileDataRef.current[off+6]=2.0; projectileDataRef.current[off+7]=0; 
              projectileDataRef.current[off+8]=ProjectileType.HERO_SHOT;
              projectileDataRef.current[off+9]=500; projectileDataRef.current[off+10]=4.0; projectileDataRef.current[off+11]=1.5; 
              break;
          }
      }
  };

  const handleInspect = () => {
      if (!redMeshRef.current || !blueMeshRef.current || !cameraRef.current) return;
      raycasterRef.current.setFromCamera(mouseRef.current, cameraRef.current);
      const redIntersects = raycasterRef.current.intersectObject(redMeshRef.current);
      const blueIntersects = raycasterRef.current.intersectObject(blueMeshRef.current);
      let found: UnitInspectorData | null = null;
      const check = (intersects: THREE.Intersection[], data: Float32Array, faction: Faction, type: UnitType) => {
          if (intersects.length > 0 && !found) {
              const idx = intersects[0].instanceId;
              if (idx !== undefined) {
                  const off = idx * DATA_SIZE;
                  if (data[off + 7] > 0) { 
                      found = { type: type, hp: data[off+6], maxHp: data[off+12], shield: data[off+14], kills: data[off+13], faction, isBoss: data[off+15] === 1 };
                  }
              }
          }
      };
      check(redIntersects, redDataRef.current, Faction.RED, config.red.type);
      check(blueIntersects, blueDataRef.current, Faction.BLUE, config.blue.type);
      onUnitSelect(found);
  };

  const paintUnit = () => {
      if (!groundMeshRef.current || !cameraRef.current) return;
      raycasterRef.current.setFromCamera(mouseRef.current, cameraRef.current);
      const intersects = raycasterRef.current.intersectObject(groundMeshRef.current);
      if (intersects.length > 0) {
          const pt = intersects[0].point;
          if (lastPaintPosRef.current && pt.distanceTo(lastPaintPosRef.current) < 2.0) return;
          lastPaintPosRef.current = pt.clone();

          // GOD POWERS LOGIC
          if (config.brush.mode === GodPower.EARTHQUAKE) {
              shakeIntensityRef.current = 5.0;
              spawnParticles(30, pt.x, pt.y, pt.z, 0x8b4513, true);
              const stun = (data: Float32Array) => {
                  for(let i=0; i<MAX_UNITS_PER_FACTION; i++) {
                      const off = i*DATA_SIZE;
                      if(data[off+7]>0 && Math.abs(data[off]-pt.x) < 40 && Math.abs(data[off+2]-pt.z) < 40) {
                          // Check grounded
                          if(data[off+1] < getTerrainHeight(data[off], data[off+2], config.terrain.mapType, config.terrain.hasMountains, config.terrain.hasRiver) + 2) {
                              data[off+11] = 6; // Stunned
                              data[off+3] = 3.0; // 3s Duration
                              data[off+1] += 2.0; // Pop up
                          }
                      }
                  }
              };
              stun(redDataRef.current); stun(blueDataRef.current);
              return;
          }

          if (config.brush.mode === GodPower.INSPIRE) {
              spawnParticles(30, pt.x, pt.y+5, pt.z, 0xffffaa, true); // Holy light
              const inspire = (data: Float32Array) => {
                  for(let i=0; i<MAX_UNITS_PER_FACTION; i++) {
                      const off = i*DATA_SIZE;
                      if(data[off+7]>0) {
                          data[off+11] = 0; // Remove panic/freeze/etc
                          if (data[off+6] < data[off+12]) data[off+6] += 20; // Small heal
                      }
                  }
              };
              inspire(redDataRef.current); inspire(blueDataRef.current);
              return;
          }

          if (config.brush.mode === GodPower.NUKE) {
              spawnParticles(100, pt.x, pt.y+5, pt.z, 0x00ff00, true); // Radiation cloud
              shakeIntensityRef.current = 10.0;
              const nuke = (data: Float32Array) => {
                  for(let i=0; i<MAX_UNITS_PER_FACTION; i++) {
                      const off = i*DATA_SIZE;
                      if(data[off+7]>0) {
                          const dist = Math.sqrt((data[off]-pt.x)**2 + (data[off+2]-pt.z)**2);
                          if(dist < 30) { 
                              data[off+6] -= 500; // Direct Hit
                              if (data[off+6] <= 0) { data[off+7]=0; spawnBlood(data[off], data[off+1], data[off+2]); }
                          }
                          if(dist < 60) {
                              data[off+11] = 4; // Radiated
                              data[off+3] = 20.0; // 20s Duration
                          }
                      }
                  }
              };
              nuke(redDataRef.current); nuke(blueDataRef.current);
              return;
          }
          if (config.brush.mode === GodPower.BERSERK) {
              spawnParticles(20, pt.x, pt.y, pt.z, 0xff0000, true);
              const berserk = (data: Float32Array) => {
                  for(let i=0; i<MAX_UNITS_PER_FACTION; i++) {
                      const off = i*DATA_SIZE;
                      if(data[off+7]>0) {
                          const dist = Math.sqrt((data[off]-pt.x)**2 + (data[off+2]-pt.z)**2);
                          if(dist < 20) { 
                              data[off+11] = 5; // Berserk Status
                              data[off+3] = 15.0; // 15s Duration
                          }
                      }
                  }
              };
              berserk(redDataRef.current); berserk(blueDataRef.current);
              return;
          }

          if (config.brush.mode === GodPower.BLACK_HOLE) {
              blackHolesRef.current.push({ pos: pt.clone().add(new THREE.Vector3(0, 2, 0)), life: 5.0 });
              spawnParticles(20, pt.x, pt.y+2, pt.z, 0x000000, true);
              shakeIntensityRef.current = 2.0;
              return;
          }
          if (config.brush.mode === GodPower.RALLY) {
              spawnParticles(15, pt.x, pt.y, pt.z, 0xffa500, true); 
              const rally = (data: Float32Array) => {
                  for(let i=0; i<MAX_UNITS_PER_FACTION; i++) {
                      const off = i*DATA_SIZE;
                      if(data[off+7]>0 && Math.sqrt((data[off]-pt.x)**2 + (data[off+2]-pt.z)**2) < 15) { 
                          data[off+11] = 3; data[off+3] = 10.0; 
                      }
                  }
              };
              rally(redDataRef.current); rally(blueDataRef.current);
              return;
          }
          if (config.brush.mode === GodPower.FREEZE) {
              spawnParticles(15, pt.x, pt.y, pt.z, 0x00ffff, true);
              const freeze = (data: Float32Array) => {
                  for(let i=0; i<MAX_UNITS_PER_FACTION; i++) {
                      const off = i*DATA_SIZE;
                      if(data[off+7]>0 && Math.sqrt((data[off]-pt.x)**2 + (data[off+2]-pt.z)**2) < 15) { 
                          data[off+11] = 2; data[off+3] = 5.0; 
                      }
                  }
              };
              freeze(redDataRef.current); freeze(blueDataRef.current);
              return;
          }
          if (config.brush.mode === GodPower.SMITE) {
              spawnParticles(20, pt.x, pt.y, pt.z, 0xffff00, true);
              shakeIntensityRef.current = 1.0;
              const smite = (data: Float32Array) => {
                  for(let i=0; i<MAX_UNITS_PER_FACTION; i++) {
                      const off = i*DATA_SIZE;
                      if(data[off+7]>0 && Math.sqrt((data[off]-pt.x)**2 + (data[off+2]-pt.z)**2) < 8) { 
                          data[off+6] = 0; data[off+7] = 0; spawnBlood(data[off], data[off+1], data[off+2]); 
                      }
                  }
              };
              smite(redDataRef.current); smite(blueDataRef.current);
              return;
          }
          if (config.brush.mode === GodPower.BLESS) {
              spawnParticles(10, pt.x, pt.y, pt.z, 0x00ff00, true);
              const heal = (data: Float32Array) => {
                  for(let i=0; i<MAX_UNITS_PER_FACTION; i++) {
                      const off = i*DATA_SIZE;
                      if(data[off+7]>0 && Math.sqrt((data[off]-pt.x)**2 + (data[off+2]-pt.z)**2) < 10) { 
                          data[off+6] = Math.min(data[off+6] + 50, data[off+12]); 
                      }
                  }
              };
              heal(redDataRef.current); heal(blueDataRef.current);
              return;
          }
          if (config.brush.mode === GodPower.SPAWN) {
              spawnUnit(config.brush.faction, config.brush.unitType, pt.x, pt.z);
          }
      }
  };

  useEffect(() => {
    if (!containerRef.current) return;
    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);
    cameraRef.current = camera;
    const renderer = new THREE.WebGLRenderer({ antialias: !pixelMode, alpha: true });
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
    scene.add(hemiLight);
    const dirLight = new THREE.DirectionalLight(0xfff7ed, 1.2);
    dirLight.position.set(50, 80, 50);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    scene.add(dirLight);
    dirLightRef.current = dirLight;

    const groundGeo = new THREE.PlaneGeometry(300, 300, 150, 150);
    const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true, side: THREE.DoubleSide });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.castShadow = true;
    scene.add(ground);
    groundMeshRef.current = ground;

    const gridHelper = new THREE.GridHelper(300, 60, 0x000000, 0x000000);
    gridHelper.position.y = 0.1;
    gridHelper.material.opacity = 0.25;
    gridHelper.material.transparent = true;
    gridHelper.visible = false;
    scene.add(gridHelper);
    gridHelperRef.current = gridHelper;

    const projMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x222222 }), MAX_PROJECTILES);
    scene.add(projMesh); projectileMeshRef.current = projMesh;
    const partMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_PARTICLES);
    scene.add(partMesh); particleMeshRef.current = partMesh;
    const bloodMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5,1.5), new THREE.MeshBasicMaterial({ color: 0x660000, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }), MAX_BLOOD);
    bloodMesh.rotation.x = -Math.PI / 2; scene.add(bloodMesh); bloodMeshRef.current = bloodMesh;
    const rainSystem = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(4000*3),3)), new THREE.PointsMaterial({ color: 0xaaaaaa, size: 0.2, transparent: true, opacity: 0.6 }));
    scene.add(rainSystem); rainSystemRef.current = rainSystem;

    const bhGroup = new THREE.Group();
    scene.add(bhGroup);

    const treeGeo = createTreeGeometry();
    const treeMesh = new THREE.InstancedMesh(treeGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), MAX_TREES);
    treeMesh.castShadow = true; treeMesh.receiveShadow = true;
    scene.add(treeMesh); treeMeshRef.current = treeMesh;

    const rockGeo = createRockGeometry();
    const rockMesh = new THREE.InstancedMesh(rockGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), MAX_ROCKS);
    rockMesh.castShadow = true; rockMesh.receiveShadow = true;
    scene.add(rockMesh); rockMeshRef.current = rockMesh;

    // Explosive Barrels
    const barrelGeo = createBarrelGeometry();
    const barrelMesh = new THREE.InstancedMesh(barrelGeo, new THREE.MeshStandardMaterial({ color: 0xef4444 }), MAX_BARRELS);
    barrelMesh.castShadow = true; barrelMesh.receiveShadow = true;
    scene.add(barrelMesh); barrelMeshRef.current = barrelMesh;

    redMeshRef.current = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial(), MAX_UNITS_PER_FACTION);
    blueMeshRef.current = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial(), MAX_UNITS_PER_FACTION);
    scene.add(redMeshRef.current); scene.add(blueMeshRef.current);

    const handleResize = () => {
        if (!containerRef.current || !cameraRef.current || !rendererRef.current || !uiCanvasRef.current) return;
        const w = containerRef.current.clientWidth;
        const h = containerRef.current.clientHeight;
        if (w === 0 || h === 0) return;
        cameraRef.current.aspect = w / h;
        cameraRef.current.updateProjectionMatrix();
        // Pixel Mode resizing
        const rw = pixelMode ? w / 4 : w;
        const rh = pixelMode ? h / 4 : h;
        rendererRef.current.setSize(rw, rh, false);
        if (rendererRef.current.domElement) {
            rendererRef.current.domElement.style.width = `${w}px`;
            rendererRef.current.domElement.style.height = `${h}px`;
            rendererRef.current.domElement.style.imageRendering = pixelMode ? 'pixelated' : 'auto';
        }
        uiCanvasRef.current.width = w;
        uiCanvasRef.current.height = h;
    };
    const resizeObserver = new ResizeObserver(() => handleResize());
    resizeObserver.observe(containerRef.current);

    return () => { 
        if (reqIdRef.current) cancelAnimationFrame(reqIdRef.current);
        renderer.dispose(); 
        resizeObserver.disconnect();
    };
  }, [pixelMode]); 

  // ... (Terrain/Map/Scenery Setup) ...
  useEffect(() => {
     if (!groundMeshRef.current || !gridHelperRef.current || !sceneRef.current) return;
     const geo = groundMeshRef.current.geometry;
     const pos = geo.attributes.position;
     const colors = [];
     const _color = new THREE.Color();
     const C_DEEP = new THREE.Color(0x3b82f6).multiplyScalar(0.5); 
     const C_SAND = new THREE.Color(0xd4b483);
     const C_GRASS = new THREE.Color(0x4d7c0f);
     const C_ROCK = new THREE.Color(0x57534e);
     const C_SNOW = new THREE.Color(0xffffff);
     const C_FLAT = new THREE.Color(0xf5f5f4);
     const C_LAVA = new THREE.Color(0xff4500);
     const C_ASH = new THREE.Color(0x333333);
     const C_SKY = new THREE.Color(0x87CEEB); 
     const C_MOON = new THREE.Color(0x333333); 
     const C_SWAMP = new THREE.Color(0x2f4f4f); // Dark Slate Gray
     const C_CYBER_BG = new THREE.Color(0x050510);
     
     const isSnowy = config.weather === 'Snowy';
     const isFlat = config.terrain.mapType === 'Flat';
     const isBridge = config.terrain.mapType === 'Bridge';
     const isVolcano = config.terrain.mapType === 'Volcano';
     const isMoon = config.terrain.mapType === 'Moon';
     const isDesert = config.terrain.mapType === 'Desert';
     const isCyber = config.terrain.mapType === 'Cyber';
     const isSwamp = config.terrain.mapType === 'Swamp';

     gridHelperRef.current.visible = isFlat || isBridge || isCyber;
     if (isCyber) gridHelperRef.current.material.color.set(0x00ff00);
     else gridHelperRef.current.material.color.set(0x000000);

     if (isBridge) sceneRef.current.background = C_SKY;
     else if (isFlat) sceneRef.current.background = new THREE.Color(0x111111);
     else if (isVolcano) sceneRef.current.background = new THREE.Color(0x220000);
     else if (isMoon) sceneRef.current.background = new THREE.Color(0x000000);
     else if (isDesert) sceneRef.current.background = new THREE.Color(0xffcc99);
     else if (isCyber) sceneRef.current.background = C_CYBER_BG;
     else if (isSwamp) sceneRef.current.background = new THREE.Color(0x1a2f1a);
     else sceneRef.current.background = null; 

     for (let i = 0; i < pos.count; i++) {
         const x = pos.getX(i); const z = pos.getY(i); 
         const h = getTerrainHeight(x, -z, config.terrain.mapType, config.terrain.hasMountains, config.terrain.hasRiver);
         pos.setZ(i, h); 
         
         if (isFlat) _color.copy(C_FLAT);
         else if (isBridge) { if (h < -4) _color.copy(C_SKY); else _color.copy(C_FLAT); }
         else if (isVolcano) {
             if (h < -1) _color.copy(C_LAVA).offsetHSL(0, 0, Math.sin(x*0.1)*0.1);
             else _color.copy(C_ASH).lerp(C_LAVA, Math.exp(-h));
         }
         else if (isMoon) {
             _color.copy(C_MOON).lerp(new THREE.Color(0x888888), Math.random()*0.2);
         }
         else if (isDesert) {
             _color.copy(C_SAND).lerp(new THREE.Color(0xffa500), 0.1);
         }
         else if (isCyber) {
             // Grid pattern via vertex color
             if (Math.abs(x) % 10 < 0.5 || Math.abs(z) % 10 < 0.5) _color.set(0x00ff00);
             else _color.set(0x111111);
         }
         else if (isSwamp) {
             if (h < -0.5) _color.copy(C_SWAMP).lerp(new THREE.Color(0x000000), 0.3); // Mud
             else _color.copy(C_GRASS).lerp(C_SWAMP, 0.5);
         }
         else {
             if (h < -4) _color.copy(C_DEEP); else if (h < -2) _color.copy(C_SAND);
             else if (h < 6) _color.copy(isSnowy ? C_SNOW : C_GRASS).lerp(C_ROCK, Math.max(0, (h-4)/2));
             else _color.copy(isSnowy ? C_SNOW : C_ROCK);
             _color.offsetHSL(0, 0, (Math.random()-0.5)*0.05);
         }
         colors.push(_color.r, _color.g, _color.b);
     }
     geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
     pos.needsUpdate = true; geo.computeVertexNormals();

     // Scenery
     const dummy = new THREE.Object3D();
     const spawnScenery = (mesh: THREE.InstancedMesh, count: number, isRock: boolean) => {
         if (isFlat || isBridge || isMoon || isCyber) { 
             dummy.position.set(0,-999,0); dummy.updateMatrix();
             for(let i=0; i<count; i++) mesh.setMatrixAt(i, dummy.matrix);
             mesh.instanceMatrix.needsUpdate = true;
             return;
         }
         let spawned = 0;
         for (let i=0; i<count; i++) {
             const x = (Math.random() - 0.5) * 280;
             const z = (Math.random() - 0.5) * 280;
             const y = getTerrainHeight(x, z, config.terrain.mapType, config.terrain.hasMountains, config.terrain.hasRiver);
             let valid = false;
             if (isRock) { if ((config.terrain.hasMountains && y > 8) || isDesert || isVolcano) valid = true; } 
             else { if (config.terrain.hasTrees && y > 0 && y < 15 && !isVolcano && !isDesert) valid = true; } 
             if (isSwamp && y > -0.5) valid = true; // Trees in swamp

             if (valid) {
                 dummy.position.set(x, y, z);
                 const s = 1 + Math.random();
                 dummy.scale.set(s, s * (isRock?1:1.5), s);
                 dummy.rotation.set(isRock?Math.random():0, Math.random()*Math.PI, isRock?Math.random():0);
                 dummy.updateMatrix();
                 mesh.setMatrixAt(spawned, dummy.matrix);
                 spawned++;
             } else {
                 dummy.position.set(0,-999,0); dummy.updateMatrix();
                 mesh.setMatrixAt(i, dummy.matrix); 
             }
         }
         mesh.instanceMatrix.needsUpdate = true;
     };
     if (treeMeshRef.current) spawnScenery(treeMeshRef.current, MAX_TREES, false);
     if (rockMeshRef.current) spawnScenery(rockMeshRef.current, MAX_ROCKS, true);

     // Reset Barrels
     barrelDataRef.current = [];
     if (barrelMeshRef.current) {
         let spawned = 0;
         for(let i=0; i<MAX_BARRELS; i++) {
             if (Math.random() > 0.5 && !isCyber && !isMoon) { 
                 const x = (Math.random() - 0.5) * 100;
                 const z = (Math.random() - 0.5) * 100;
                 const y = getTerrainHeight(x, z, config.terrain.mapType, config.terrain.hasMountains, config.terrain.hasRiver);
                 if (y > 0) {
                     dummy.position.set(x, y + 0.75, z);
                     dummy.scale.set(1,1,1); dummy.rotation.set(0,0,0);
                     dummy.updateMatrix();
                     barrelMeshRef.current.setMatrixAt(spawned, dummy.matrix);
                     barrelDataRef.current.push({pos: new THREE.Vector3(x,y,z), active: true});
                     spawned++;
                 }
             }
         }
         for(let i=spawned; i<MAX_BARRELS; i++) {
             dummy.position.set(0,-999,0); dummy.updateMatrix(); barrelMeshRef.current.setMatrixAt(i, dummy.matrix);
         }
         barrelMeshRef.current.instanceMatrix.needsUpdate = true;
     }

  }, [config.terrain, config.weather]);

  // ... (Army Init logic same) ...
  useEffect(() => {
    if (!sceneRef.current) return;
    if (redMeshRef.current) sceneRef.current.remove(redMeshRef.current);
    if (blueMeshRef.current) sceneRef.current.remove(blueMeshRef.current);

    redDataRef.current.fill(0); blueDataRef.current.fill(0);
    projectileDataRef.current.fill(0); particleDataRef.current.fill(0);
    
    if (bloodMeshRef.current) {
        const dummy = new THREE.Object3D(); dummy.position.set(0,-500,0); dummy.updateMatrix();
        for(let i=0; i<MAX_BLOOD; i++) bloodMeshRef.current.setMatrixAt(i, dummy.matrix);
        bloodMeshRef.current.instanceMatrix.needsUpdate = true;
        bloodDataRef.current.count = 0;
    }

    const createUnitMesh = (type: UnitType, isBlue: boolean) => {
        const stats = UNIT_STATS[type];
        const geo = createUnitGeometry(type); 
        let color = stats.color;
        if (stats.category === UnitCategory.MODERN || stats.category === UnitCategory.PRIMAL || stats.category === UnitCategory.SIEGE || stats.category === UnitCategory.ELITE) {
             color = isBlue ? 0x1d4ed8 : 0xb91c1c; 
             if(type === UnitType.TANK || type === UnitType.ROCKET_TRUCK || type === UnitType.PYRO) color = isBlue ? 0x224488 : 0x884422;
             if(type === UnitType.TREANT || type === UnitType.CATAPULT) color = 0x3f2e18; 
             if(type === UnitType.SAMURAI) color = isBlue ? 0x000088 : 0x880000;
        }
        const mat = new THREE.MeshStandardMaterial({ 
            color, 
            roughness: 0.7,
            emissive: stats.emissive || 0x000000,
            emissiveIntensity: 0.8 
        });
        const mesh = new THREE.InstancedMesh(geo, mat, MAX_UNITS_PER_FACTION);
        mesh.castShadow = true; mesh.receiveShadow = true;
        return mesh;
    };

    const redMesh = createUnitMesh(config.red.type, false);
    const blueMesh = createUnitMesh(config.blue.type, true);
    sceneRef.current.add(redMesh); sceneRef.current.add(blueMesh);
    redMeshRef.current = redMesh; blueMeshRef.current = blueMesh;

    const initFormation = (count: number, formation: Formation, startZ: number, facingDir: number, data: Float32Array, mesh: THREE.InstancedMesh, type: UnitType, isBoss: boolean) => {
        const stats = UNIT_STATS[type];
        const dummy = new THREE.Object3D();
        let cols = Math.ceil(Math.sqrt(count));
        
        // Custom Formations
        if (formation === Formation.LINE) cols = Math.ceil(count/3);
        if (formation === Formation.PHALANX) cols = Math.ceil(count/8); // Very dense
        if (formation === Formation.WEDGE) cols = 1; // Handled in loop
        if (formation === Formation.CIRCLE) cols = 1;

        const scaleMult = isBoss ? 2.5 : 1.0;
        const hpMult = isBoss ? 12.0 : 1.0;
        let spacing = 1.5 * Math.max(stats.scale[0], stats.scale[2]) * scaleMult * 2.0;
        if (formation === Formation.PHALANX) spacing *= 0.5; // Tighter

        const offsetX = (Math.min(count, cols) * spacing) / 2;

        for (let i = 0; i < count; i++) {
            let x, z;
            if (formation === Formation.SCATTER) {
                x = (Math.random() * 60 - 30); 
                z = startZ + (Math.random() * 20 - 10);
            } else if (formation === Formation.WEDGE) {
                const row = Math.floor(Math.sqrt(2 * i + 0.25) - 0.5);
                const offsetInRow = i - row * (row + 1) / 2;
                x = (offsetInRow - row / 2) * spacing;
                z = startZ + row * spacing * -facingDir;
            } else if (formation === Formation.CIRCLE) {
                const angle = (i / count) * Math.PI * 2;
                const r = Math.sqrt(count) * spacing * 0.5;
                x = Math.cos(angle) * r;
                z = startZ + Math.sin(angle) * r;
            } else {
                const row = Math.floor(i / cols); const col = i % cols;
                x = (col * spacing) - offsetX;
                z = startZ + (row * spacing * -facingDir);
            }
            
            x += (Math.random() * 0.2); z += (Math.random() * 0.2);
            const y = getTerrainHeight(x, z, config.terrain.mapType, config.terrain.hasMountains, config.terrain.hasRiver);
            
            dummy.position.set(x, y, z);
            dummy.scale.set(stats.scale[0]*scaleMult, stats.scale[1]*scaleMult, stats.scale[2]*scaleMult);
            dummy.rotation.y = Math.random() * Math.PI * 0.2 + (facingDir === 1 ? Math.PI : 0);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
            
            if (isBoss) mesh.setColorAt(i, new THREE.Color(0xffd700).lerp(new THREE.Color(stats.color), 0.5));

            const offset = i * DATA_SIZE;
            data[offset]=x; data[offset+1]=y; data[offset+2]=z;
            data[offset+6]=stats.hp * hpMult; data[offset+7]=1; data[offset+8]=dummy.rotation.y; data[offset+9]=-1; 
            data[offset+10]=Math.random()*2; data[offset+11]=0; 
            data[offset+12]=stats.hp * hpMult; data[offset+13]=0; data[offset+14]=stats.hasShield ? (stats.hp * hpMult * 0.5) : 0; 
            data[offset+15]=isBoss ? 1 : 0; 
        }
        mesh.instanceMatrix.needsUpdate = true;
        if(mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };

    initFormation(config.red.count, config.red.formation, -50, -1, redDataRef.current, redMesh, config.red.type, config.red.isBoss);
    initFormation(config.blue.count, config.blue.formation, 50, 1, blueDataRef.current, blueMesh, config.blue.type, config.blue.isBoss);
    
    const dummy = new THREE.Object3D(); dummy.position.set(0,-999,0); dummy.updateMatrix();
    for(let i=config.red.count; i<MAX_UNITS_PER_FACTION; i++) redMesh.setMatrixAt(i, dummy.matrix);
    for(let i=config.blue.count; i<MAX_UNITS_PER_FACTION; i++) blueMesh.setMatrixAt(i, dummy.matrix);
    redMesh.instanceMatrix.needsUpdate = true; blueMesh.instanceMatrix.needsUpdate = true;

    statsRef.current = { redCount: config.red.count, blueCount: config.blue.count, timeElapsed: 0, status: 'IDLE' };
    onStatsUpdate(statsRef.current);
  }, [config.red, config.blue]); 

  useEffect(() => {
    let lastTime = performance.now();
    let frameCount = 0;
    let lastFpsTime = 0;

    const animate = (time: number) => {
      reqIdRef.current = requestAnimationFrame(animate);
      let delta = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;

      // FPS Logic
      frameCount++;
      if (time - lastFpsTime >= 1000) {
          onFpsUpdate(frameCount);
          frameCount = 0;
          lastFpsTime = time;
      }

      const isBattleFinished = statsRef.current.status === 'FINISHED';
      const winner = statsRef.current.winner;

      // Camera Logic
      if (cinematicMode) {
          cinematicTimerRef.current -= delta;
          if (cinematicTimerRef.current <= 0 || !cinematicTargetRef.current) {
              cinematicTimerRef.current = 5 + Math.random() * 5;
              // Pick random living unit
              const pickRed = Math.random() > 0.5;
              const data = pickRed ? redDataRef.current : blueDataRef.current;
              let found = false;
              for(let i=0; i<100; i++) { // Try 100 times to find alive unit
                  const idx = Math.floor(Math.random() * MAX_UNITS_PER_FACTION);
                  const off = idx * DATA_SIZE;
                  if (data[off+7] > 0) {
                      cinematicTargetRef.current = new THREE.Vector3(data[off], data[off+1], data[off+2]);
                      found = true;
                      break;
                  }
              }
              if (!found) cinematicTargetRef.current = new THREE.Vector3(0, 0, 0);
          }
          
          if (cameraRef.current && cinematicTargetRef.current) {
              const target = cinematicTargetRef.current;
              const camPos = new THREE.Vector3(target.x + 20, target.y + 15, target.z + 20);
              cameraRef.current.position.lerp(camPos, 0.02);
              cameraRef.current.lookAt(target);
          }
      } else if (autoCam && cameraRef.current) {
          const t = time * 0.0001;
          cameraRef.current.position.set(Math.sin(t)*70, 50, Math.cos(t)*70);
          cameraRef.current.lookAt(0,0,0);
      } else if (viewModeRef.current === 'FPS' && playerRef.current && cameraRef.current) {
           const p = playerRef.current;
           const moveSpeed = keysRef.current['ShiftLeft'] ? p.speed * 2.5 : p.speed; 
           p.velocity.x -= p.velocity.x * 10 * delta; p.velocity.z -= p.velocity.z * 10 * delta; p.velocity.y -= (config.terrain.mapType === 'Moon' ? 5 : 25) * delta; // Low gravity in FPS
           const dir = new THREE.Vector3();
           const fwd = new THREE.Vector3(0,0,-1).applyEuler(new THREE.Euler(0, p.rotation.y, 0));
           const rgt = new THREE.Vector3(1,0,0).applyEuler(new THREE.Euler(0, p.rotation.y, 0));
           if(keysRef.current['KeyW']) dir.add(fwd); if(keysRef.current['KeyS']) dir.sub(fwd);
           if(keysRef.current['KeyA']) dir.sub(rgt); if(keysRef.current['KeyD']) dir.add(rgt);
           if(dir.length()>0) dir.normalize();
           if(keysRef.current['Space'] && p.isGrounded) { p.velocity.y = p.jumpForce * (config.terrain.mapType === 'Moon' ? 2 : 1); p.isGrounded = false; }
           p.velocity.x += dir.x * moveSpeed * 10 * delta; p.velocity.z += dir.z * moveSpeed * 10 * delta;
           p.position.addScaledVector(p.velocity, delta); 
           const h = getTerrainHeight(p.position.x, p.position.z, config.terrain.mapType, config.terrain.hasMountains, config.terrain.hasRiver);
           if(p.position.y < h + 1.8) { p.position.y = h + 1.8; p.velocity.y = 0; p.isGrounded = true; } else p.isGrounded = false;
           cameraRef.current.position.copy(p.position); cameraRef.current.rotation.copy(p.rotation);
      }

      // Time & Weather Logic
      if (isRunning) {
          dayTimeRef.current += delta * 0.05; 
          if (dirLightRef.current) {
              const sunX = Math.sin(dayTimeRef.current) * 80;
              const sunY = Math.cos(dayTimeRef.current) * 80;
              dirLightRef.current.position.set(sunX, Math.abs(sunY), 50);
              dirLightRef.current.intensity = Math.max(0.2, Math.abs(sunY) / 80 * 1.5);
          }
          weatherTimerRef.current += delta;
      }

      let simDelta = delta * simulationSpeed;
      if (slowMoRef.current) simDelta *= 0.2; 

      const dummy = new THREE.Object3D();

      // Black Holes
      if (sceneRef.current) {
          const bhGroup = sceneRef.current.children.find(c => c instanceof THREE.Group);
          if (bhGroup) {
              bhGroup.clear();
              for (let i = blackHolesRef.current.length - 1; i >= 0; i--) {
                  const bh = blackHolesRef.current[i];
                  bh.life -= delta;
                  if (bh.life <= 0) { blackHolesRef.current.splice(i, 1); } 
                  else {
                      const mesh = new THREE.Mesh(new THREE.SphereGeometry(2, 16, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
                      mesh.position.copy(bh.pos);
                      mesh.scale.setScalar(1 + Math.sin(time * 10) * 0.2);
                      bhGroup.add(mesh);
                      if (Math.random() < 0.3) {
                          const angle = Math.random() * Math.PI * 2; const r = 10;
                          spawnParticles(1, bh.pos.x + Math.cos(angle)*r, bh.pos.y, bh.pos.z + Math.sin(angle)*r, 0x000000); 
                      }
                  }
              }
          }
      }

      // Projectiles
      const gravity = config.terrain.mapType === 'Moon' ? 1.6 : 9.8; 
      for (let i = 0; i < MAX_PROJECTILES; i++) {
          const off = i * PROJ_SIZE;
          if (projectileDataRef.current[off+6] > 0) {
              const type = projectileDataRef.current[off+8];
              if (type === ProjectileType.METEOR) {
                  projectileDataRef.current[off] += projectileDataRef.current[off+3] * simDelta;
                  projectileDataRef.current[off+1] += projectileDataRef.current[off+4] * simDelta;
                  projectileDataRef.current[off+2] += projectileDataRef.current[off+5] * simDelta;
                  if (Math.random() > 0.5) spawnParticles(1, projectileDataRef.current[off], projectileDataRef.current[off+1], projectileDataRef.current[off+2], 0xffaa00);
              } else if (type === ProjectileType.LASER || type === ProjectileType.VOID_BEAM || type === ProjectileType.FLAME) {
                  projectileDataRef.current[off] += projectileDataRef.current[off+3] * 100 * simDelta; 
                  projectileDataRef.current[off+1] += projectileDataRef.current[off+4] * 100 * simDelta;
                  projectileDataRef.current[off+2] += projectileDataRef.current[off+5] * 100 * simDelta;
                  projectileDataRef.current[off+6] -= simDelta * (type === ProjectileType.FLAME ? 30 : 10);
              } else {
                  const g = (type === ProjectileType.ROCKET || type === ProjectileType.SKULL_BOLT || type === ProjectileType.GRENADE) ? 15.0 : gravity;
                  projectileDataRef.current[off+4] -= g * simDelta; 
                  projectileDataRef.current[off] += projectileDataRef.current[off+3] * simDelta;
                  projectileDataRef.current[off+1] += projectileDataRef.current[off+4] * simDelta;
                  projectileDataRef.current[off+2] += projectileDataRef.current[off+5] * simDelta;
              }

              const px=projectileDataRef.current[off], py=projectileDataRef.current[off+1], pz=projectileDataRef.current[off+2];
              const gh = getTerrainHeight(px, pz, config.terrain.mapType, config.terrain.hasMountains, config.terrain.hasRiver);

              let floorHit = false;
              if (config.terrain.mapType === 'Flat' || config.terrain.mapType === 'Bridge' || config.terrain.mapType === 'Volcano' || config.terrain.mapType === 'Moon' || config.terrain.mapType === 'Desert' || config.terrain.mapType === 'Cyber' || config.terrain.mapType === 'Swamp') {
                  let inBounds = true;
                  if (config.terrain.mapType === 'Bridge') {
                      const inRed = (px > -60 && px < 60 && pz > -125 && pz < -25);
                      const inBlue = (px > -60 && px < 60 && pz > 25 && pz < 125);
                      const inBr = (px > -15 && px < 15 && pz >= -25 && pz <= 25);
                      inBounds = inRed || inBlue || inBr;
                  }
                  if (inBounds && py <= gh) floorHit = true;
              } else { if (py <= gh) floorHit = true; }

              if (floorHit) {
                  projectileDataRef.current[off+6] = 0; 
                  const damage = projectileDataRef.current[off+9];
                  const aoe = projectileDataRef.current[off+10];
                  const faction = projectileDataRef.current[off+7];
                  
                  if (type === ProjectileType.METEOR || type === ProjectileType.BOULDER || type === ProjectileType.GRENADE) {
                      shakeIntensityRef.current = type === ProjectileType.GRENADE ? 1.5 : 3.0; 
                      spawnParticles(30, px, gh, pz, 0xffaa00, true);
                  } else { spawnParticles(5, px, gh, pz, 0xffffff); }

                  // Barrel Collision
                  barrelDataRef.current.forEach((b, idx) => {
                      if (b.active && b.pos.distanceTo(new THREE.Vector3(px,py,pz)) < 3 + aoe) {
                          b.active = false;
                          spawnParticles(50, b.pos.x, b.pos.y, b.pos.z, 0xff0000, true); // Explosion
                          shakeIntensityRef.current = 5.0;
                          const explosionDmg = 500;
                          const explosionAoE = 15;
                          // Damage everyone around barrel
                          const damageAll = (data: Float32Array) => {
                              for(let u=0; u<MAX_UNITS_PER_FACTION; u++) {
                                  if(data[u*DATA_SIZE+7]===1 && Math.sqrt((data[u*DATA_SIZE]-b.pos.x)**2 + (data[u*DATA_SIZE+2]-b.pos.z)**2) < explosionAoE) {
                                      data[u*DATA_SIZE+6] -= explosionDmg;
                                      spawnFloatingText(data[u*DATA_SIZE], data[u*DATA_SIZE+1], data[u*DATA_SIZE+2], explosionDmg.toFixed(0), '#ff0000', true);
                                      if(data[u*DATA_SIZE+6]<=0) { data[u*DATA_SIZE+7]=0; spawnBlood(data[u*DATA_SIZE],data[u*DATA_SIZE+1],data[u*DATA_SIZE+2]); }
                                  }
                              }
                          };
                          damageAll(redDataRef.current); damageAll(blueDataRef.current);
                          // Hide Barrel
                          const dummy = new THREE.Object3D(); dummy.position.set(0,-999,0); dummy.updateMatrix();
                          barrelMeshRef.current?.setMatrixAt(idx, dummy.matrix);
                          barrelMeshRef.current!.instanceMatrix.needsUpdate = true;
                      }
                  });

                  const applyDamage = (data: Float32Array, isEnemyData: boolean) => {
                      for(let u=0; u<MAX_UNITS_PER_FACTION; u++) {
                          const uOff = u*DATA_SIZE;
                          if(data[uOff+7] === 1) { 
                              const dist = Math.sqrt((data[uOff]-px)**2 + (data[uOff+2]-pz)**2);
                              const hitRadius = (data[uOff+15] === 1 ? 4.0 : 1.5) + aoe; 
                              if(dist < hitRadius) {
                                  const isCrit = Math.random() < 0.1; const finalDmg = damage * (isCrit ? 2.0 : 1.0);
                                  let shieldDmg = 0;
                                  if (data[uOff+14] > 0) {
                                      const absorb = Math.min(data[uOff+14], finalDmg);
                                      data[uOff+14] -= absorb; shieldDmg = absorb;
                                      spawnParticles(3, data[uOff], data[uOff+1]+1, data[uOff+2], 0x00ffff, true);
                                  }
                                  const taken = finalDmg - shieldDmg;
                                  data[uOff+6] -= taken;
                                  spawnFloatingText(data[uOff], data[uOff+1], data[uOff+2], taken.toFixed(0), isCrit ? '#ffff00' : '#ffffff', isCrit);
                                  
                                  data[uOff+4] = 0.15; 
                                  if (type === ProjectileType.BOULDER || type === ProjectileType.METEOR || type === ProjectileType.GRENADE) {
                                      // Knockback
                                      const ang = Math.atan2(data[uOff+2]-pz, data[uOff]-px);
                                      data[uOff] += Math.cos(ang) * 2; data[uOff+2] += Math.sin(ang) * 2;
                                  }

                                  if (isEnemyData && viewModeRef.current === 'FPS' && faction === 0) hitMarkerRef.current = 10;
                                  if (isCrit) spawnParticles(5, data[uOff], data[uOff+1]+2, data[uOff+2], 0xffff00);
                                  if(data[uOff+6]<=0) {
                                      data[uOff+7]=0; spawnBlood(data[uOff],data[uOff+1],data[uOff+2]);
                                      // Kill Streak logic omitted for brevity
                                      if (data[uOff+15] === 1) onLog({ id: Date.now(), text: `敌方首领被击杀!`, type: 'kill', time: statsRef.current.timeElapsed });
                                  }
                              }
                          }
                      }
                  };
                  if (faction === 0) { applyDamage(redDataRef.current, true); applyDamage(blueDataRef.current, true); } 
                  else if (faction === 1) applyDamage(blueDataRef.current, true); 
                  else applyDamage(redDataRef.current, true); 
              } else {
                  dummy.position.set(px, py, pz);
                  const scale = projectileDataRef.current[off+11];
                  dummy.scale.setScalar(type === ProjectileType.METEOR ? 2.0 : scale);
                  dummy.lookAt(px+projectileDataRef.current[off+3], py+projectileDataRef.current[off+4], pz+projectileDataRef.current[off+5]);
                  dummy.updateMatrix();
                  projectileMeshRef.current?.setMatrixAt(i, dummy.matrix);
              }
          } else {
              dummy.position.set(0,-500,0); dummy.updateMatrix();
              projectileMeshRef.current?.setMatrixAt(i, dummy.matrix);
          }
      }
      projectileMeshRef.current!.instanceMatrix.needsUpdate = true;

      // ... (Particle logic same) ...
      for (let i = 0; i < MAX_PARTICLES; i++) {
          const off = i * PARTICLE_SIZE;
          if (particleDataRef.current[off+6] > 0) {
              particleDataRef.current[off] += particleDataRef.current[off+3] * simDelta;
              particleDataRef.current[off+1] += particleDataRef.current[off+4] * simDelta;
              particleDataRef.current[off+2] += particleDataRef.current[off+5] * simDelta;
              particleDataRef.current[off+6] -= simDelta;
              if (particleDataRef.current[off+6] > 0) {
                  dummy.position.set(particleDataRef.current[off], particleDataRef.current[off+1], particleDataRef.current[off+2]);
                  dummy.scale.setScalar(particleDataRef.current[off+7] * (particleDataRef.current[off+6]/0.5)); 
                  dummy.updateMatrix();
                  particleMeshRef.current?.setMatrixAt(i, dummy.matrix);
                  particleMeshRef.current?.setColorAt(i, new THREE.Color(particleDataRef.current[off+8]));
              } else { dummy.position.set(0,-999,0); dummy.updateMatrix(); particleMeshRef.current?.setMatrixAt(i, dummy.matrix); }
          }
      }
      particleMeshRef.current!.instanceMatrix.needsUpdate = true;
      if (particleMeshRef.current!.instanceColor) particleMeshRef.current!.instanceColor.needsUpdate = true;

      const suddenDeathMult = statsRef.current.timeElapsed > 60 ? 1 + (statsRef.current.timeElapsed - 60) * 0.01 : 1;
      let winningArmySumX = 0, winningArmySumZ = 0, winningArmyCount = 0;

      const processArmy = (data: Float32Array, enemyData: Float32Array, mesh: THREE.InstancedMesh, type: UnitType, sign: number, isBoss: boolean) => {
          const baseStats = UNIT_STATS[type];
          const isWinningArmy = (sign === 1 && winner === Faction.RED) || (sign === -1 && winner === Faction.BLUE);
          const hpMult = isBoss ? 12.0 : 1.0;
          const scaleMult = isBoss ? 2.5 : 1.0;
          const dmgMult = isBoss ? 5.0 : 1.0;
          const rangeMult = isBoss ? 1.2 : 1.0;

          let active = 0;
          for(let i=0; i<MAX_UNITS_PER_FACTION; i++) {
              const off = i*DATA_SIZE;
              if (data[off+7] <= 0) {
                  // Death logic: Ragdoll rotation
                  if (data[off+7] > -1) {
                      data[off+7] -= simDelta;
                      if (data[off+7] > 0) { // Initial fall
                          dummy.rotation.x = Math.PI/2 * (1 - data[off+7]); // Fall forward/back
                          dummy.rotation.z = Math.sin(i)*0.5 * (1 - data[off+7]); // Twist
                      } else {
                          dummy.position.y = data[off+1] + data[off+7]*0.5; // Sink
                      }
                      dummy.position.set(data[off], Math.max(-5, dummy.position.y), data[off+2]);
                      dummy.scale.setScalar(baseStats.scale[0] * scaleMult);
                      dummy.updateMatrix();
                      mesh.setMatrixAt(i, dummy.matrix);
                  } else { dummy.position.set(0,-999,0); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); }
                  continue;
              }
              active++;
              if (isBattleFinished && isWinningArmy) { winningArmySumX += data[off]; winningArmySumZ += data[off+2]; winningArmyCount++; }

              if(!isRunning && !isBattleFinished) { 
                  dummy.position.set(data[off], data[off+1], data[off+2]);
                  dummy.scale.setScalar(baseStats.scale[0] * scaleMult);
                  dummy.rotation.set(0, data[off+8], 0);
                  dummy.updateMatrix();
                  mesh.setMatrixAt(i, dummy.matrix);
                  continue;
              }

              // Black Hole Pull
              for (const bh of blackHolesRef.current) {
                  const dx = bh.pos.x - data[off];
                  const dz = bh.pos.z - data[off+2];
                  const dist = Math.sqrt(dx*dx + dz*dz);
                  if (dist < 20) {
                      const pull = 50.0 / (dist * dist + 0.1);
                      data[off] += (dx / dist) * pull * simDelta * 2;
                      data[off+2] += (dz / dist) * pull * simDelta * 2;
                      if (dist < 2.0) { data[off+6] = 0; data[off+7] = 0; spawnParticles(5, data[off], data[off+1], data[off+2], 0x000000); }
                  }
              }

              // Update Timers
              if (data[off+4] > 0) data[off+4] -= simDelta;
              if (data[off+5] > 0) data[off+5] -= simDelta;
              if (data[off+10] > 0) data[off+10] -= simDelta;

              // Status Timer (Freeze, Rally, Radiation, Berserk, Stun)
              if (data[off+11] >= 2) {
                  data[off+3] -= simDelta;
                  if (data[off+3] <= 0) data[off+11] = 0; // Thaw / Normal
              }

              // Radiation DOT
              if (data[off+11] === 4) {
                  data[off+6] -= 5 * simDelta;
                  if (Math.random() < 0.05) spawnParticles(1, data[off], data[off+1]+1, data[off+2], 0x00ff00);
                  if(data[off+6]<=0) { data[off+7]=0; spawnBlood(data[off],data[off+1],data[off+2]); }
              }

              // Berserk Self-Damage
              if (data[off+11] === 5) {
                  data[off+6] -= 5 * simDelta;
                  if(data[off+6]<=0) { data[off+7]=0; spawnBlood(data[off],data[off+1],data[off+2]); }
              }

              // Hero Aura
              if (isBoss && isRunning) {
                  if (Math.random() < 0.05) {
                      for(let k=0; k<10; k++) { 
                          const ri = Math.floor(Math.random()*MAX_UNITS_PER_FACTION);
                          if(data[ri*DATA_SIZE+7]>0 && Math.sqrt((data[ri*DATA_SIZE]-data[off])**2 + (data[ri*DATA_SIZE+2]-data[off+2])**2) < 15) {
                              data[ri*DATA_SIZE+6] = Math.min(data[ri*DATA_SIZE+6] + 5, data[ri*DATA_SIZE+12]);
                          }
                      }
                  }
              }

              if (baseStats.regen && data[off+6] < data[off+12]) data[off+6] += 2 * simDelta;
              if (baseStats.hasShield && data[off+14] < (data[off+12]*0.5)) data[off+14] += 5 * simDelta;

              // Morale / Panic
              if (!isBoss && data[off+11] === 0 && data[off+6] < data[off+12] * 0.3) {
                  if (Math.random() < 0.1 * simDelta) { data[off+11] = 1; spawnParticles(2, data[off], data[off+1]+2, data[off+2], 0xffff00); }
              }
              if (data[off+11] === 1 && Math.random() < 0.05 * simDelta) { data[off+11] = 0; }

              // Smart Targeting
              let tx=0, tz=0, found=false, ty=0;
              if (data[off+9] >= 0) {
                  const tOff = data[off+9] * DATA_SIZE;
                  if (enemyData[tOff+7] === 1) { tx = enemyData[tOff]; ty=enemyData[tOff+1]; tz = enemyData[tOff+2]; found = true; } else { data[off+9] = -1; }
              }
              if (!found) {
                  let maxScore = -9999;
                  for(let k=0; k<15; k++) { // Check more targets
                      const ri = Math.floor(Math.random()*MAX_UNITS_PER_FACTION);
                      const ro = ri*DATA_SIZE;
                      if(enemyData[ro+7]===1) {
                          const d = (enemyData[ro]-data[off])**2 + (enemyData[ro+2]-data[off+2])**2;
                          // Score: Closer is better, Boss is priority
                          let score = -d;
                          if (enemyData[ro+15]===1) score += 500;
                          if (score > maxScore) { maxScore=score; tx=enemyData[ro]; ty=enemyData[ro+1]; tz=enemyData[ro+2]; data[off+9]=ri; found=true; }
                      }
                  }
                  if(!found) { tx=data[off]; tz=data[off+2]+50*sign; }
              }

              const dist = found ? Math.sqrt((tx-data[off])**2 + (tz-data[off+2])**2) : 9999;
              const effectiveRange = baseStats.range * rangeMult;

              if (isRunning && data[off+11] !== 2 && data[off+11] !== 6) { // Not frozen or stunned
                  if (data[off+11] === 1) { // Panic
                      const ang = Math.atan2(data[off]-tx, data[off+2]-tz); 
                      data[off] += Math.sin(ang) * baseStats.speed * 1.5 * simDelta;
                      data[off+2] += Math.cos(ang) * baseStats.speed * 1.5 * simDelta;
                      data[off+8] = ang;
                      dummy.rotation.z = (Math.random() - 0.5) * 0.5;
                  } else {
                      if (found && dist <= effectiveRange) {
                          // Attack Logic
                          if (data[off+10] <= 0) {
                              const berserkMult = data[off+11] === 5 ? 3.0 : 1.0;
                              data[off+10] = baseStats.cooldown / berserkMult;
                              data[off+5] = 0.2; // Recoil
                              
                              // Flanking & Elevation Bonus Calculation
                              let dmgModifier = 1.0;
                              // Elevation
                              if (data[off+1] > ty + 2.0) dmgModifier *= 1.2; 
                              
                              // GIANT AOE ATTACK
                              if (type === UnitType.GIANT) {
                                  shakeIntensityRef.current = 2.0;
                                  spawnParticles(20, data[off], data[off+1], data[off+2], 0x888888, true); 
                                  // Damage enemies
                                  for(let k=0; k<MAX_UNITS_PER_FACTION; k++) {
                                      if(enemyData[k*DATA_SIZE+7]>0 && Math.sqrt((enemyData[k*DATA_SIZE]-data[off])**2 + (enemyData[k*DATA_SIZE+2]-data[off+2])**2) < 8) {
                                          enemyData[k*DATA_SIZE+6] -= baseStats.damage * dmgMult;
                                          spawnFloatingText(enemyData[k*DATA_SIZE], enemyData[k*DATA_SIZE+1], enemyData[k*DATA_SIZE+2], (baseStats.damage * dmgMult).toFixed(0), '#ffffff', false);
                                          if(enemyData[k*DATA_SIZE+6]<=0) { 
                                              enemyData[k*DATA_SIZE+7]=0; spawnBlood(enemyData[k*DATA_SIZE], enemyData[k*DATA_SIZE+1], enemyData[k*DATA_SIZE+2]);
                                              data[off+13]++;
                                          }
                                      }
                                  }
                              } else {
                                  // Projectile / Melee
                                  // Melee Lifesteal (Vampire)
                                  if (type === UnitType.VAMPIRE) {
                                      data[off+6] = Math.min(data[off+12], data[off+6] + 10);
                                      spawnParticles(5, data[off], data[off+1]+1, data[off+2], 0xff0000);
                                  }

                                  let pt = ProjectileType.ARROW;
                                  if (type===UnitType.PYRO) pt = ProjectileType.FLAME;
                                  else if (baseStats.category===UnitCategory.MODERN) pt=ProjectileType.BULLET;
                                  else if (baseStats.category===UnitCategory.NEON) pt=ProjectileType.LASER;
                                  else if (baseStats.category===UnitCategory.SIEGE) pt=ProjectileType.BOULDER;
                                  else if (type===UnitType.NINJA) pt=ProjectileType.ARROW; 
                                  else if (type===UnitType.GRENADIER) pt=ProjectileType.GRENADE;
                                  
                                  // Flash
                                  if (pt === ProjectileType.BULLET || pt === ProjectileType.LASER) {
                                      spawnParticles(1, data[off] + Math.sin(data[off+8])*0.5, data[off+1]+1.5, data[off+2] + Math.cos(data[off+8])*0.5, 0xffff00);
                                  }

                                  for(let p=0; p<MAX_PROJECTILES; p++) {
                                      if(projectileDataRef.current[p*PROJ_SIZE+6]<=0) {
                                          const po = p*PROJ_SIZE;
                                          projectileDataRef.current[po]=data[off]; projectileDataRef.current[po+1]=data[off+1]+(1.5*scaleMult); projectileDataRef.current[po+2]=data[off+2];
                                          const t = dist/(type === UnitType.CATAPULT || type === UnitType.GRENADIER ? 15 : 20); 
                                          const gravity = config.terrain.mapType === 'Moon' ? 1.6 : 4.9;
                                          projectileDataRef.current[po+3]=(tx-data[off])/t;
                                          projectileDataRef.current[po+4]=(getTerrainHeight(tx,tz,config.terrain.mapType,config.terrain.hasMountains,config.terrain.hasRiver)-data[off+1] + (type === UnitType.CATAPULT || type === UnitType.GRENADIER ? 10 : gravity)*t*t)/t;
                                          projectileDataRef.current[po+5]=(tz-data[off+2])/t;
                                          projectileDataRef.current[po+6]=1.5; projectileDataRef.current[po+7]=sign; projectileDataRef.current[po+8]=pt;
                                          projectileDataRef.current[po+9]=baseStats.damage * dmgMult * suddenDeathMult * dmgModifier; 
                                          projectileDataRef.current[po+10]=1 + (isBoss ? 2 : 0) + (type===UnitType.CATAPULT ? 5 : 0) + (type===UnitType.GRENADIER ? 3 : 0);
                                          projectileDataRef.current[po+11]= isBoss ? 0.8 : (type===UnitType.CATAPULT ? 1.0 : 0.4); 
                                          break;
                                      }
                                  }
                              }
                          }
                      } else {
                          // Movement
                          let ang = Math.atan2(tx-data[off], tz-data[off+2]);
                          let speedMult = (data[off+11] === 3) ? 1.5 : 1.0; // Rally
                          if (data[off+11] === 5) speedMult = 3.0; // Berserk
                          if (config.terrain.mapType === 'Desert') speedMult *= 0.6; // Quicksand
                          if (config.terrain.mapType === 'Swamp') speedMult *= 0.5; // Mud

                          // NINJA TELEPORT LOGIC
                          if (type === UnitType.NINJA && dist < 30 && data[off+10] <= 0) {
                              spawnParticles(10, data[off], data[off+1], data[off+2], 0x555555); // Smoke
                              data[off] = tx + Math.sin(ang + Math.PI) * 2; // Behind target
                              data[off+2] = tz + Math.cos(ang + Math.PI) * 2;
                              data[off+10] = 5.0; // Teleport cooldown
                              spawnParticles(10, data[off], data[off+1], data[off+2], 0x555555);
                          } else {
                              // Smooth rotation
                              let diff = ang - data[off+8];
                              while (diff > Math.PI) diff -= Math.PI * 2;
                              while (diff < -Math.PI) diff += Math.PI * 2;
                              data[off+8] += diff * 0.1; // Smooth turn

                              data[off] += Math.sin(data[off+8]) * baseStats.speed * speedMult * simDelta;
                              data[off+2] += Math.cos(data[off+8]) * baseStats.speed * speedMult * simDelta;
                          }
                      }
                  }
              }
              
              let grounded = true;
              const h = getTerrainHeight(data[off], data[off+2], config.terrain.mapType, config.terrain.hasMountains, config.terrain.hasRiver);
              
              // Volcano Damage
              if (config.terrain.mapType === 'Volcano' && h < -1) {
                  data[off+6] -= 5 * simDelta; // Lava damage
                  if (Math.random() < 0.1) spawnParticles(1, data[off], h, data[off+2], 0xff4500); // Lava pop
                  if(data[off+6]<=0) { data[off+7]=0; spawnBlood(data[off],data[off+1],data[off+2]); }
              }

              if (config.terrain.mapType === 'Flat' || config.terrain.mapType === 'Bridge' || config.terrain.mapType === 'Volcano' || config.terrain.mapType === 'Moon' || config.terrain.mapType === 'Desert' || config.terrain.mapType === 'Cyber' || config.terrain.mapType === 'Swamp') {
                  let inBounds = true;
                  if (config.terrain.mapType === 'Bridge') {
                      const inRed = (data[off] > -60 && data[off] < 60 && data[off+2] > -125 && data[off+2] < -25);
                      const inBlue = (data[off] > -60 && data[off] < 60 && data[off+2] > 25 && data[off+2] < 125);
                      const inBr = (data[off] > -15 && data[off] < 15 && data[off+2] >= -25 && data[off+2] <= 25);
                      inBounds = inRed || inBlue || inBr;
                  } else {
                      const margin = 145; inBounds = Math.abs(data[off]) < margin && Math.abs(data[off+2]) < margin;
                  }
                  if (!inBounds) grounded = false;
              }

              if (grounded) {
                  if (config.terrain.mapType === 'Moon' && dist > effectiveRange && !isBattleFinished) {
                      data[off+1] = Math.max(h, data[off+1] + (Math.sin(time * 5 + i)*0.1)); // Floaty
                  } else {
                      data[off+1] = h;
                  }
              } else {
                  data[off+1] -= (config.terrain.mapType === 'Moon' ? 5 : 25) * simDelta; 
                  if (data[off+1] < -50) { data[off+6] = 0; data[off+7] = 0; }
              }

              dummy.position.set(data[off], data[off+1], data[off+2]);
              if (data[off+5] > 0) {
                  const recoilStrength = 0.5 * (data[off+5] / 0.2); 
                  dummy.position.x -= Math.sin(data[off+8]) * recoilStrength;
                  dummy.position.z -= Math.cos(data[off+8]) * recoilStrength;
              }

              if (isBattleFinished && isWinningArmy && grounded) {
                  const jumpSpeed = 8; const jumpHeight = 1.5; const jumpOffset = i * 0.1;
                  dummy.position.y += Math.abs(Math.sin((time + jumpOffset) * jumpSpeed)) * jumpHeight;
                  dummy.rotation.y += time * 3;
              }

              const vetScale = 1 + Math.min(data[off+13], 10) * 0.05; // Veterancy
              dummy.scale.set(baseStats.scale[0]*scaleMult*vetScale, baseStats.scale[1]*scaleMult*vetScale, baseStats.scale[2]*scaleMult*vetScale);
              if (!isBattleFinished || !isWinningArmy) dummy.rotation.set(0, data[off+8], 0);
              
              if (grounded && dist > effectiveRange && !isBattleFinished && config.terrain.mapType !== 'Moon' && data[off+11] !== 6) dummy.position.y += Math.abs(Math.sin(time*10+i))*0.2;
              if (data[off+11] === 1 && grounded) dummy.rotation.z = Math.sin(time * 20) * 0.2; 
              if (data[off+11] === 6) dummy.rotation.z = Math.PI/4; // Stunned tilt

              dummy.updateMatrix();
              mesh.setMatrixAt(i, dummy.matrix);
              
              if (data[off+4] > 0) mesh.setColorAt(i, new THREE.Color(0xffffff));
              else {
                  if (data[off+11] === 1) mesh.setColorAt(i, new THREE.Color(0xffff00));
                  else if (data[off+11] === 2) mesh.setColorAt(i, new THREE.Color(0x00ffff)); // Frozen
                  else if (data[off+11] === 3) mesh.setColorAt(i, new THREE.Color(0xffa500)); // Rallied
                  else if (data[off+11] === 4) mesh.setColorAt(i, new THREE.Color(0x00ff00).multiplyScalar(0.5 + Math.sin(time*10)*0.5)); // Radiated
                  else if (data[off+11] === 5) mesh.setColorAt(i, new THREE.Color(0xff0000).multiplyScalar(2.0)); // Berserk
                  else if (data[off+11] === 6) mesh.setColorAt(i, new THREE.Color(0x888888)); // Stunned
                  else if (data[off+15] === 1) mesh.setColorAt(i, new THREE.Color(0xffd700).lerp(new THREE.Color(baseStats.color), 0.5));
                  else if (data[off+14] > 0) mesh.setColorAt(i, new THREE.Color(baseStats.color).lerp(new THREE.Color(0x0000ff), 0.3));
                  else if (config.terrain.mapType === 'Volcano' && h < -1) mesh.setColorAt(i, new THREE.Color(0xff0000)); // Burning
                  else if (data[off+13] > 5) mesh.setColorAt(i, new THREE.Color(baseStats.color).lerp(new THREE.Color(0xffd700), 0.3)); // Vet Gold
                  else mesh.setColorAt(i, new THREE.Color(baseStats.color));
              }
          }
          return active;
      };

      if (isRunning || isBattleFinished) {
          const rc = processArmy(redDataRef.current, blueDataRef.current, redMeshRef.current!, config.red.type, 1, config.red.isBoss);
          const bc = processArmy(blueDataRef.current, redDataRef.current, blueMeshRef.current!, config.blue.type, -1, config.blue.isBoss);
          
          if (redMeshRef.current!.instanceColor) redMeshRef.current!.instanceColor.needsUpdate = true;
          if (blueMeshRef.current!.instanceColor) blueMeshRef.current!.instanceColor.needsUpdate = true;
          redMeshRef.current!.instanceMatrix.needsUpdate = true;
          blueMeshRef.current!.instanceMatrix.needsUpdate = true;

          if (isBattleFinished && cameraRef.current && winningArmyCount > 0) {
              const avgX = winningArmySumX / winningArmyCount;
              const avgZ = winningArmySumZ / winningArmyCount;
              cameraRef.current.position.lerp(new THREE.Vector3(avgX, 20, avgZ + 30), 0.02);
              cameraRef.current.lookAt(new THREE.Vector3(avgX, 0, avgZ));
          }

          if (isRunning) {
              statsRef.current = { redCount: rc, blueCount: bc, timeElapsed: statsRef.current.timeElapsed + simDelta, status: (rc<=0 || bc<=0) ? 'FINISHED' : 'FIGHTING', winner: rc > bc ? Faction.RED : Faction.BLUE };
              if(Math.floor(time)%10===0) onStatsUpdate(statsRef.current);
          }
      }

      if (hitMarkerRef.current > 0) hitMarkerRef.current--;

      // Radar
      if (canvasRef.current) {
          const ctx = canvasRef.current.getContext('2d');
          if (ctx) {
              const w = canvasRef.current.width; const h = canvasRef.current.height;
              ctx.clearRect(0,0,w,h);
              ctx.fillStyle = '#222'; ctx.fillRect(0,0,w,h);
              const drawDot = (d: Float32Array, c: string) => {
                  ctx.fillStyle = c;
                  for(let i=0; i<MAX_UNITS_PER_FACTION; i++) {
                      if(d[i*DATA_SIZE+7]>0) {
                          const size = d[i*DATA_SIZE+15]===1 ? 4 : 2; 
                          ctx.fillRect((d[i*DATA_SIZE]+150)/300*w - size/2, (d[i*DATA_SIZE+2]+150)/300*h - size/2, size, size);
                      }
                  }
              }
              drawDot(redDataRef.current, '#f00'); drawDot(blueDataRef.current, '#00f');
          }
      }

      // UI Overlay (Floating Text)
      if (uiCanvasRef.current && cameraRef.current) {
          const ctx = uiCanvasRef.current.getContext('2d');
          if (ctx) {
              ctx.clearRect(0,0,uiCanvasRef.current.width, uiCanvasRef.current.height);
              // Update and Draw Floating Texts
              for (let i = floatingTextsRef.current.length - 1; i >= 0; i--) {
                  const ft = floatingTextsRef.current[i];
                  ft.life -= delta;
                  ft.y += delta * 5; // Float up
                  if (ft.life <= 0) {
                      floatingTextsRef.current.splice(i, 1);
                  } else {
                      // Project to 2D
                      const pos = new THREE.Vector3(ft.x, ft.y, ft.z);
                      pos.project(cameraRef.current);
                      if (pos.z < 1) { // In front of camera
                          const x = (pos.x * .5 + .5) * uiCanvasRef.current.width;
                          const y = (pos.y * -.5 + .5) * uiCanvasRef.current.height;
                          ctx.fillStyle = ft.color;
                          ctx.font = ft.isCrit ? "bold 20px Arial" : "12px Arial";
                          ctx.globalAlpha = ft.life;
                          ctx.fillText(ft.text, x, y);
                          ctx.globalAlpha = 1.0;
                      }
                  }
              }
          }
      }

      rendererRef.current?.render(sceneRef.current!, cameraRef.current!);
    };
    reqIdRef.current = requestAnimationFrame(animate);
    return () => { if(reqIdRef.current) cancelAnimationFrame(reqIdRef.current); };
  }, [config, isRunning, simulationSpeed, autoCam, cinematicMode]);

  return <div ref={containerRef} className="w-full h-full relative group cursor-crosshair">
       <canvas ref={uiCanvasRef} className="absolute inset-0 z-10 pointer-events-none" />
       <div className="absolute bottom-4 left-4 z-20 border-2 border-stone-400 rounded bg-black/80 shadow-lg overflow-hidden w-[150px] h-[150px]">
          <canvas ref={canvasRef} width={150} height={150} className="w-full h-full" />
          <div className="absolute top-1 left-1 text-[10px] text-white/70 font-mono pointer-events-none">RADAR</div>
       </div>

       {/* Cinematic Borders */}
       {cinematicMode && (
           <div className="absolute inset-0 pointer-events-none z-40 flex flex-col justify-between">
               <div className="w-full h-[10%] bg-black"></div>
               <div className="w-full h-[10%] bg-black"></div>
           </div>
       )}

       {/* Victory Overlay */}
       {statsRef.current.status === 'FINISHED' && (
           <div className="absolute inset-0 flex items-center justify-center z-50 pointer-events-none animate-in fade-in zoom-in duration-1000">
               <div className="flex flex-col items-center">
                   <h1 className={`text-9xl font-black italic tracking-tighter drop-shadow-[0_5px_5px_rgba(0,0,0,0.8)] ${statsRef.current.winner === Faction.RED ? 'text-red-600' : 'text-blue-600'} animate-pulse`}>
                       VICTORY
                   </h1>
                   <div className="flex items-center gap-4 text-white text-2xl font-serif font-bold uppercase tracking-[0.5em] mt-4 bg-black/50 px-8 py-2 rounded-full backdrop-blur-md border border-white/20">
                       <Trophy className="text-yellow-400" />
                       {statsRef.current.winner === Faction.RED ? 'RED FACTION' : 'BLUE FACTION'} WINS
                       <Trophy className="text-yellow-400" />
                   </div>
               </div>
           </div>
       )}

       {viewMode === 'ORBIT' && (
          <div className="absolute top-4 right-4 z-10 flex flex-col gap-2 items-end">
             <button onClick={enterFPS} className="bg-stone-800/80 hover:bg-stone-900 text-white px-4 py-2 rounded-lg flex items-center gap-2 backdrop-blur font-bold shadow-lg">
                <Gamepad2 size={20} /> 进入战场 (FPS)
             </button>
             <div className="mt-2 text-right text-xs text-stone-600 font-mono bg-white/50 px-2 py-1 rounded">WASD 移动 | SPACE 跳跃 | SHIFT 冲刺</div>
          </div>
       )}
       {viewMode === 'FPS' && (
          <>
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
               <Crosshair size={32} className={`drop-shadow-md transition-colors ${hitMarkerRef.current > 0 ? 'text-red-500 scale-125' : 'text-white'}`} />
               {hitMarkerRef.current > 0 && <div className="absolute top-0 left-0 w-8 h-8 border-2 border-red-500 rounded-full animate-ping opacity-50"></div>}
            </div>
            {/* FPS HUD - Player Details */}
            <div className="absolute bottom-8 right-8 flex items-end gap-4 pointer-events-none">
               <div className="bg-black/60 backdrop-blur p-4 rounded-lg border border-white/20 text-white flex flex-col items-start min-w-[200px]">
                   <div className="flex items-center gap-2 text-amber-400 mb-2 border-b border-white/10 w-full pb-1">
                       <User size={16} /> <span className="font-bold text-xs tracking-wider">COMMANDER STATUS</span>
                   </div>
                   <div className="space-y-3 w-full">
                       <div className="flex items-center justify-between text-xs">
                           <span className="text-stone-400 flex items-center gap-1"><Activity size={12}/> VITALITY</span>
                           <span className="font-mono font-bold text-green-400">100%</span>
                       </div>
                       <div className="w-full h-1.5 bg-stone-700 rounded-full overflow-hidden">
                           <div className="h-full bg-green-500 w-full"></div>
                       </div>
                       <div className="flex items-center justify-between text-xs">
                           <span className="text-stone-400 flex items-center gap-1"><Shield size={12}/> ARMOR</span>
                           <span className="font-mono font-bold text-cyan-400">NORMAL</span>
                       </div>
                       <div className="w-full h-1.5 bg-stone-700 rounded-full overflow-hidden">
                           <div className="h-full bg-cyan-500 w-3/4"></div>
                       </div>
                   </div>
               </div>
            </div>
          </>
       )}
    </div>;
};