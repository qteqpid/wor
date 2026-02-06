export enum Faction {
  RED = 'RED',
  BLUE = 'BLUE'
}

export enum UnitType {
  // Primal
  CLUBMAN = 'CLUBMAN',
  HUNTER = 'HUNTER',
  MAMMOTH = 'MAMMOTH',
  SHAMAN = 'SHAMAN',
  TREANT = 'TREANT',
  // Modern
  RIFLEMAN = 'RIFLEMAN',
  SNIPER = 'SNIPER',
  TANK = 'TANK',
  ROCKET_TRUCK = 'ROCKET_TRUCK',
  PYRO = 'PYRO',
  GRENADIER = 'GRENADIER', // New
  // Neon
  CYBER_BLADE = 'CYBER_BLADE',
  LASER_MECH = 'LASER_MECH',
  DRONE = 'DRONE',
  // Celestial
  PALADIN = 'PALADIN',
  ANGEL = 'ANGEL',
  HEALER = 'HEALER',
  // Infernal
  IMP = 'IMP',
  DEMON = 'DEMON',
  BALROG = 'BALROG',
  // Void
  VOIDLING = 'VOIDLING',
  VOID_PRISM = 'VOID_PRISM',
  OBLITERATOR = 'OBLITERATOR',
  // Undead
  SKELETON = 'SKELETON',
  NECROMANCER = 'NECROMANCER',
  LICH = 'LICH',
  VAMPIRE = 'VAMPIRE', // New
  // Siege
  CATAPULT = 'CATAPULT',
  // Stealth
  NINJA = 'NINJA',
  // Melee Specialist (New)
  SAMURAI = 'SAMURAI',
  // Titan
  GIANT = 'GIANT'
}

export enum UnitCategory {
  PRIMAL = 'PRIMAL',
  MODERN = 'MODERN',
  NEON = 'NEON',
  CELESTIAL = 'CELESTIAL',
  INFERNAL = 'INFERNAL',
  VOID = 'VOID',
  UNDEAD = 'UNDEAD',
  SIEGE = 'SIEGE',
  STEALTH = 'STEALTH',
  TITAN = 'TITAN',
  ELITE = 'ELITE' // New category for Samurai/Vampire
}

export enum Formation {
  LINE = 'LINE',
  SQUARE = 'SQUARE',
  SCATTER = 'SCATTER',
  WEDGE = 'WEDGE',
  CIRCLE = 'CIRCLE',
  PHALANX = 'PHALANX' // New
}

export enum GodPower {
  NONE = 'NONE',
  SMITE = 'SMITE', // Damage
  BLESS = 'BLESS', // Heal
  SPAWN = 'SPAWN',  // Original brush
  BLACK_HOLE = 'BLACK_HOLE', // Gravity Well
  RALLY = 'RALLY', // Cure Panic & Speed buff
  FREEZE = 'FREEZE', // Stop enemies
  NUKE = 'NUKE', // Massive DMG + Radiation
  BERSERK = 'BERSERK', // Health drain + Speed
  EARTHQUAKE = 'EARTHQUAKE', // Stun all grounded
  INSPIRE = 'INSPIRE' // Max Morale
}

export type MapType = 'Flat' | 'Hills' | 'Valley' | 'Peak' | 'Bridge' | 'Volcano' | 'Moon' | 'Desert' | 'Cyber' | 'Swamp';

export interface ArmyConfig {
  count: number;
  type: UnitType;
  aggressiveness: number;
  formation: Formation;
  isBoss: boolean;
}

export interface TerrainConfig {
  mapType: MapType;
  hasRiver: boolean;
  hasMountains: boolean;
  hasTrees: boolean;
}

export interface BrushConfig {
  active: boolean;
  mode: GodPower;
  faction: Faction;
  unitType: UnitType;
  brushSize: number;
}

export interface SimulationConfig {
  red: ArmyConfig;
  blue: ArmyConfig;
  weather: 'Sunny' | 'Rainy' | 'Foggy' | 'Snowy' | 'Meteor';
  timeOfDay: 'Day' | 'Night';
  terrain: TerrainConfig;
  brush: BrushConfig;
}

export interface BattleStats {
  redCount: number;
  blueCount: number;
  timeElapsed: number;
  status: 'IDLE' | 'FIGHTING' | 'FINISHED';
  winner?: Faction;
}

export interface UnitInspectorData {
  type: UnitType;
  hp: number;
  maxHp: number;
  shield: number;
  kills: number;
  faction: Faction;
  isBoss: boolean;
}

export interface LogMessage {
  id: number;
  text: string;
  type: 'kill' | 'event' | 'info';
  time: number;
}