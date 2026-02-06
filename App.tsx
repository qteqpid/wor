import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, Swords, MessageSquare, Map as MapIcon, Shield, Mountain, Waves, Trees, Sun, CloudRain, CloudFog, Gauge, Moon, Zap, Heart, Crosshair, Snowflake, Flame, BookOpen, Search, Camera, PenTool, User, Grid, Activity, Crown, Divide, CircleDashed, Flag, Snowflake as SnowflakeIcon, Anchor, AlertTriangle, Radiation, Skull, Film, Monitor, Droplets, Cpu, Sparkles } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

import { BattleScene } from './components/BattleScene';
import { UnitType, ArmyConfig, SimulationConfig, BattleStats, Faction, Formation, UnitCategory, GodPower, UnitInspectorData, MapType, LogMessage } from './types';
import { generateBattleCommentary, generateStrategicAdvice } from './services/geminiService';

// Initial Config
const INITIAL_CONFIG: SimulationConfig = {
  red: { count: 350, type: UnitType.SKELETON, aggressiveness: 0.9, formation: Formation.SCATTER, isBoss: false },
  blue: { count: 5, type: UnitType.PALADIN, aggressiveness: 0.5, formation: Formation.LINE, isBoss: true }, // Demo boss
  weather: 'Sunny',
  timeOfDay: 'Day',
  terrain: { mapType: 'Hills', hasRiver: true, hasMountains: true, hasTrees: true }, 
  brush: { active: false, mode: GodPower.SPAWN, faction: Faction.RED, unitType: UnitType.CLUBMAN, brushSize: 1 }
};

const COLORS = {
  [Faction.RED]: '#b91c1c', 
  [Faction.BLUE]: '#1e40af'
};

const CATEGORY_NAMES: Record<UnitCategory, string> = {
  [UnitCategory.PRIMAL]: '原始系',
  [UnitCategory.MODERN]: '现代系',
  [UnitCategory.NEON]: '霓虹系',
  [UnitCategory.CELESTIAL]: '天神系',
  [UnitCategory.INFERNAL]: '地狱系',
  [UnitCategory.VOID]: '虚空系',
  [UnitCategory.UNDEAD]: '亡灵系',
  [UnitCategory.SIEGE]: '攻城系',
  [UnitCategory.STEALTH]: '隐匿系',
  [UnitCategory.TITAN]: '泰坦系',
  [UnitCategory.ELITE]: '精英系'
};

const UNIT_NAMES: Record<UnitType, string> = {
  // Primal
  [UnitType.CLUBMAN]: '棍棒野人',
  [UnitType.HUNTER]: '投矛猎手',
  [UnitType.MAMMOTH]: '猛犸巨兽',
  [UnitType.SHAMAN]: '萨满祭司',
  [UnitType.TREANT]: '树人',
  // Modern
  [UnitType.RIFLEMAN]: '步枪兵',
  [UnitType.SNIPER]: '狙击手',
  [UnitType.TANK]: '坦克',
  [UnitType.ROCKET_TRUCK]: '火箭炮车',
  [UnitType.PYRO]: '火焰兵',
  [UnitType.GRENADIER]: '掷弹兵',
  // Neon
  [UnitType.CYBER_BLADE]: '赛博剑客',
  [UnitType.LASER_MECH]: '激光机甲',
  [UnitType.DRONE]: '无人机群',
  // Celestial
  [UnitType.PALADIN]: '圣骑士',
  [UnitType.ANGEL]: '战斗天使',
  [UnitType.HEALER]: '牧师',
  // Infernal
  [UnitType.IMP]: '小鬼',
  [UnitType.DEMON]: '恶魔战士',
  [UnitType.BALROG]: '炎魔',
  // Void
  [UnitType.VOIDLING]: '虚空虫',
  [UnitType.VOID_PRISM]: '虚空棱镜',
  [UnitType.OBLITERATOR]: '湮灭巨像',
  // Undead
  [UnitType.SKELETON]: '骷髅兵',
  [UnitType.NECROMANCER]: '死灵法师',
  [UnitType.LICH]: '巫妖',
  [UnitType.VAMPIRE]: '吸血鬼伯爵',
  // Siege
  [UnitType.CATAPULT]: '投石车',
  // Stealth
  [UnitType.NINJA]: '幽灵忍者',
  // Elite
  [UnitType.SAMURAI]: '武士',
  // Titan
  [UnitType.GIANT]: '山岭巨人'
};

const UNIT_DESCRIPTIONS: Record<UnitType, string> = {
    [UnitType.CLUBMAN]: "廉价的肉盾单位，数量众多。",
    [UnitType.HUNTER]: "远程骚扰单位，射程中等。",
    [UnitType.MAMMOTH]: "巨大的野兽，近战范围伤害。",
    [UnitType.SHAMAN]: "可以治疗周围单位。",
    [UnitType.TREANT]: "坚韧的自然守卫。",
    [UnitType.RIFLEMAN]: "标准远程火力单位。",
    [UnitType.SNIPER]: "超远射程，高单体伤害，但射速慢。",
    [UnitType.TANK]: "重甲单位，难以被摧毁。",
    [UnitType.ROCKET_TRUCK]: "远程火力覆盖，对密集敌人有效。",
    [UnitType.PYRO]: "近距离喷火，造成持续伤害。",
    [UnitType.GRENADIER]: "投掷手雷，造成小范围爆炸伤害。",
    [UnitType.CYBER_BLADE]: "高闪避的近战刺客。",
    [UnitType.LASER_MECH]: "持续的激光输出。",
    [UnitType.DRONE]: "极快速度的自杀式攻击或骚扰。",
    [UnitType.PALADIN]: "高护甲近战，能承受大量伤害。",
    [UnitType.ANGEL]: "飞行单位，高机动性。",
    [UnitType.HEALER]: "专注于治疗的后排单位。",
    [UnitType.IMP]: "脆弱但成群结队的恶魔。",
    [UnitType.DEMON]: "均衡的近战恶魔。",
    [UnitType.BALROG]: "战场BOSS，毁灭性的近战力量。",
    [UnitType.VOIDLING]: "快速移动的虫群。",
    [UnitType.VOID_PRISM]: "发射连环闪电。",
    [UnitType.OBLITERATOR]: "发射毁灭光束的巨型单位。",
    [UnitType.SKELETON]: "死后可以复生一次（几率）。",
    [UnitType.NECROMANCER]: "召唤骷髅兵。",
    [UnitType.LICH]: "强大的亡灵法术。",
    [UnitType.VAMPIRE]: "攻击吸取生命值，生存能力极强。",
    [UnitType.CATAPULT]: "攻城器械，投掷巨石造成大范围眩晕和伤害。",
    [UnitType.NINJA]: "瞬间移动到敌人身后进行致命一击。",
    [UnitType.SAMURAI]: "攻守兼备的精英近战。",
    [UnitType.GIANT]: "巨大的践踏攻击，对周围造成震荡波伤害。"
};

// Map Categories to Units
const UNITS_BY_CATEGORY: Record<UnitCategory, UnitType[]> = {
  [UnitCategory.PRIMAL]: [UnitType.CLUBMAN, UnitType.HUNTER, UnitType.MAMMOTH, UnitType.SHAMAN, UnitType.TREANT],
  [UnitCategory.MODERN]: [UnitType.RIFLEMAN, UnitType.SNIPER, UnitType.GRENADIER, UnitType.TANK, UnitType.ROCKET_TRUCK, UnitType.PYRO],
  [UnitCategory.NEON]: [UnitType.CYBER_BLADE, UnitType.LASER_MECH, UnitType.DRONE],
  [UnitCategory.CELESTIAL]: [UnitType.PALADIN, UnitType.ANGEL, UnitType.HEALER],
  [UnitCategory.INFERNAL]: [UnitType.IMP, UnitType.DEMON, UnitType.BALROG],
  [UnitCategory.VOID]: [UnitType.VOIDLING, UnitType.VOID_PRISM, UnitType.OBLITERATOR],
  [UnitCategory.UNDEAD]: [UnitType.SKELETON, UnitType.NECROMANCER, UnitType.LICH, UnitType.VAMPIRE],
  [UnitCategory.SIEGE]: [UnitType.CATAPULT],
  [UnitCategory.STEALTH]: [UnitType.NINJA],
  [UnitCategory.ELITE]: [UnitType.SAMURAI],
  [UnitCategory.TITAN]: [UnitType.GIANT]
};

const FORMATION_NAMES: Record<Formation, string> = {
  [Formation.LINE]: '横队',
  [Formation.SQUARE]: '方阵',
  [Formation.SCATTER]: '散兵',
  [Formation.WEDGE]: '楔形',
  [Formation.CIRCLE]: '圆阵',
  [Formation.PHALANX]: '密集'
};

const SCENARIOS = [
  { name: '丧尸围城', red: { count: 600, type: UnitType.SKELETON, isBoss: false }, blue: { count: 50, type: UnitType.SNIPER, isBoss: false }, weather: 'Foggy' },
  { name: '泰坦之战', red: { count: 5, type: UnitType.BALROG, isBoss: true }, blue: { count: 10, type: UnitType.PALADIN, isBoss: true }, weather: 'Meteor' },
  { name: '星际战争', red: { count: 200, type: UnitType.VOIDLING, isBoss: false }, blue: { count: 40, type: UnitType.LASER_MECH, isBoss: false }, weather: 'Night' },
  { name: '斯巴达三百', red: { count: 1000, type: UnitType.SKELETON, isBoss: false }, blue: { count: 300, type: UnitType.PALADIN, isBoss: false }, weather: 'Sunny', mapType: 'Valley' },
  { name: '攻城战役', red: { count: 200, type: UnitType.CLUBMAN, isBoss: false }, blue: { count: 10, type: UnitType.CATAPULT, isBoss: false }, weather: 'Sunny' },
  { name: '月球突袭', red: { count: 100, type: UnitType.NINJA, isBoss: false }, blue: { count: 10, type: UnitType.GIANT, isBoss: false }, weather: 'Meteor', mapType: 'Moon' },
  { name: '赛博乱斗', red: { count: 150, type: UnitType.CYBER_BLADE, isBoss: false }, blue: { count: 150, type: UnitType.SAMURAI, isBoss: false }, weather: 'Rainy', mapType: 'Cyber' },
];

export default function App() {
  const [config, setConfig] = useState<SimulationConfig>(INITIAL_CONFIG);
  const [isRunning, setIsRunning] = useState(false);
  const [simulationSpeed, setSimulationSpeed] = useState(1.0);
  const [autoCam, setAutoCam] = useState(false);
  const [cinematicMode, setCinematicMode] = useState(false);
  const [pixelMode, setPixelMode] = useState(false);
  
  const [stats, setStats] = useState<BattleStats>({
    redCount: INITIAL_CONFIG.red.count,
    blueCount: INITIAL_CONFIG.blue.count,
    timeElapsed: 0,
    status: 'IDLE'
  });
  const [inspectorData, setInspectorData] = useState<UnitInspectorData | null>(null);
  const [isScenarioMenuOpen, setIsScenarioMenuOpen] = useState(false);
  const [logs, setLogs] = useState<LogMessage[]>([]);
  const [reinforceTrigger, setReinforceTrigger] = useState<{active: boolean, faction: Faction}>({active: false, faction: Faction.BLUE});
  
  // UI State for Tabs
  const [redCategory, setRedCategory] = useState<UnitCategory>(UnitCategory.UNDEAD);
  const [blueCategory, setBlueCategory] = useState<UnitCategory>(UnitCategory.CELESTIAL);
  const [brushCategory, setBrushCategory] = useState<UnitCategory>(UnitCategory.PRIMAL);
  
  const [commentary, setCommentary] = useState<string>("指挥官，部队已集结完毕，等待您的命令。");
  const [strategy, setStrategy] = useState<string>("");
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [fps, setFps] = useState(0);

  const statsRef = useRef(stats);
  statsRef.current = stats;

  const handleUpdateStats = (newStats: BattleStats) => {
    setStats(newStats);
    if (newStats.status === 'FINISHED' && isRunning) {
      setIsRunning(false);
      triggerCommentary(newStats, true);
    }
  };

  const handleLog = (msg: LogMessage) => {
      setLogs(prev => [msg, ...prev].slice(0, 50));
  };

  const handleUnitInspect = (data: UnitInspectorData | null) => {
      setInspectorData(data);
  };

  const triggerReinforcements = (faction: Faction) => {
      setReinforceTrigger({ active: true, faction });
      setTimeout(() => setReinforceTrigger({ active: false, faction }), 100);
      handleLog({ id: Date.now(), text: `增援部队已抵达战场 (${faction})!`, type: 'event', time: stats.timeElapsed });
  };

  const triggerCommentary = async (currentStats: BattleStats, isFinal = false) => {
    if (isAiThinking) return;
    setIsAiThinking(true);
    const text = await generateBattleCommentary(currentStats, config, commentary);
    setCommentary(prev => text);
    setIsAiThinking(false);
  };

  const getStrategicAdvice = async () => {
    setIsAiThinking(true);
    const advice = await generateStrategicAdvice(config);
    setStrategy(advice);
    setIsAiThinking(false);
  };

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isRunning) {
      interval = setInterval(() => {
        triggerCommentary(statsRef.current);
      }, 30000); 
    }
    return () => clearInterval(interval);
  }, [isRunning]);

  const toggleSimulation = () => {
    if (stats.status === 'FINISHED') {
       resetSimulation();
       return;
    }
    setIsRunning(!isRunning);
  };

  const resetSimulation = () => {
    setIsRunning(false);
    setStats({
      redCount: config.red.count,
      blueCount: config.blue.count,
      timeElapsed: 0,
      status: 'IDLE'
    });
    setLogs([]);
    setCommentary("战场已重置。请调整部署。");
    setStrategy("");
    setInspectorData(null);
  };

  const updateArmy = (faction: 'red' | 'blue', field: keyof ArmyConfig, value: any) => {
    setConfig(prev => ({
      ...prev,
      [faction]: { ...prev[faction], [field]: value }
    }));
  };
  
  const toggleTerrain = (type: 'hasRiver' | 'hasMountains' | 'hasTrees') => {
    setConfig(prev => ({ ...prev, terrain: { ...prev.terrain, [type]: !prev.terrain[type] } }));
  };

  const setMapType = (type: MapType) => {
      let weather = config.weather;
      let timeOfDay = config.timeOfDay;
      
      if (type === 'Moon') {
          weather = 'Meteor';
          timeOfDay = 'Night';
      } else if (type === 'Desert') {
          weather = 'Sunny';
          timeOfDay = 'Day';
      } else if (type === 'Cyber') {
          weather = 'Rainy';
          timeOfDay = 'Night';
      } else if (type === 'Swamp') {
          weather = 'Foggy';
      }

      setConfig(prev => ({ ...prev, weather, timeOfDay, terrain: { ...prev.terrain, mapType: type } }));
  }

  const setWeather = (weather: any) => setConfig(prev => ({ ...prev, weather }));
  const setTime = (time: 'Day' | 'Night') => setConfig(prev => ({ ...prev, timeOfDay: time }));
  
  const activateGodPower = (power: GodPower) => {
      if (config.brush.active && config.brush.mode === power) {
          setConfig(prev => ({ ...prev, brush: { ...prev.brush, active: false } }));
      } else {
          setConfig(prev => ({ ...prev, brush: { ...prev.brush, active: true, mode: power } }));
      }
  };

  const updateBrush = (field: keyof typeof config.brush, value: any) => setConfig(prev => ({ ...prev, brush: { ...prev.brush, [field]: value } }));

  const loadScenario = (scenario: any) => {
      setConfig(prev => ({
          ...prev,
          red: { ...prev.red, count: scenario.red.count, type: scenario.red.type, isBoss: scenario.red.isBoss || false },
          blue: { ...prev.blue, count: scenario.blue.count, type: scenario.blue.type, isBoss: scenario.blue.isBoss || false },
          weather: scenario.weather as any,
          terrain: { ...prev.terrain, mapType: scenario.mapType || 'Hills' },
          timeOfDay: (scenario.mapType === 'Moon' || scenario.mapType === 'Cyber') ? 'Night' : 'Day'
      }));
      resetSimulation();
      setIsScenarioMenuOpen(false);
  };

  const chartData = [
    { name: '红军', value: stats.redCount, fill: COLORS[Faction.RED] },
    { name: '蓝军', value: stats.blueCount, fill: COLORS[Faction.BLUE] },
  ];

  // Helper to render army control panel
  const renderArmyPanel = (faction: 'red' | 'blue') => {
    const army = config[faction];
    const isRed = faction === 'red';
    const activeCategory = isRed ? redCategory : blueCategory;
    const setCategory = isRed ? setRedCategory : setBlueCategory;

    const colorClass = isRed ? 'text-red-800' : 'text-blue-800';
    const bgClass = isRed ? 'bg-red-50 border-red-200' : 'bg-blue-50 border-blue-200';
    const accentColor = isRed ? '#b91c1c' : '#1e40af';

    return (
      <div className={`p-2 rounded-lg border ${bgClass} shadow-sm`}>
        <div className="flex justify-between items-center mb-1">
          <div className="flex items-center gap-1">
            <Shield size={14} className={colorClass} />
            <span className={`font-bold text-xs ${colorClass}`}>{isRed ? '红军 (进攻)' : '蓝军 (防守)'}</span>
          </div>
          <div className="flex items-center gap-1">
             <button onClick={() => triggerReinforcements(isRed ? Faction.RED : Faction.BLUE)} disabled={!isRunning} className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-stone-300 hover:bg-stone-100 flex items-center gap-1" title="空投增援">
                 <Anchor size={10} />
             </button>
             <button 
                onClick={() => updateArmy(faction, 'isBoss', !army.isBoss)}
                disabled={isRunning}
                className={`flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded border transition-all ${army.isBoss ? 'bg-amber-500 border-amber-600 text-white animate-pulse' : 'bg-white border-stone-200 text-stone-400 hover:text-stone-600'}`}
                title="Boss Mode"
             >
                <Crown size={10} />
             </button>
             <span className={`text-[10px] font-mono font-bold bg-white/50 px-1.5 py-0.5 rounded border ${isRed ? 'border-red-100 text-red-700' : 'border-blue-100 text-blue-700'}`}>
                {army.count}
             </span>
          </div>
        </div>
        
        <div className="space-y-2">
           <div>
             <input 
               type="range" min={army.isBoss ? "1" : "10"} max={army.isBoss ? "100" : "800"} step={army.isBoss ? "1" : "10"}
               value={army.count}
               disabled={isRunning}
               onChange={(e) => updateArmy(faction, 'count', parseInt(e.target.value))}
               className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer"
               style={{ accentColor: accentColor }}
             />
           </div>
           
           {/* Category Tabs */}
           <div className="flex gap-1 overflow-x-auto pb-1 no-scrollbar">
               {Object.values(UnitCategory).map(cat => (
                   <button 
                     key={cat}
                     onClick={() => setCategory(cat)}
                     className={`text-[9px] px-1 py-0.5 rounded border whitespace-nowrap transition-colors ${activeCategory===cat ? 'bg-stone-700 text-white' : 'bg-white text-stone-500 hover:bg-stone-100'}`}
                   >
                     {CATEGORY_NAMES[cat]}
                   </button>
               ))}
           </div>

           {/* Unit Type Grid */}
           <div className="grid grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-1">
                {UNITS_BY_CATEGORY[activeCategory].map((t) => (
                  <button 
                    key={t}
                    onClick={() => updateArmy(faction, 'type', t)}
                    disabled={isRunning}
                    title={UNIT_DESCRIPTIONS[t]}
                    className={`py-1 text-[10px] font-bold border rounded-sm transition-colors truncate px-1 relative overflow-hidden group ${
                      army.type === t 
                        ? (isRed ? 'bg-red-700 text-white border-red-700' : 'bg-blue-700 text-white border-blue-700') 
                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {army.type === t && army.isBoss && <div className="absolute inset-0 bg-yellow-400/20 animate-pulse"></div>}
                    {UNIT_NAMES[t]}
                  </button>
                ))}
           </div>
           
           <div className="flex gap-1 overflow-x-auto no-scrollbar pb-1">
                {Object.values(Formation).map((f) => (
                  <button 
                    key={f}
                    onClick={() => updateArmy(faction, 'formation', f)}
                    disabled={isRunning}
                    className={`flex-1 py-0.5 px-1 whitespace-nowrap text-[9px] font-bold border rounded-sm transition-colors ${
                      army.formation === f 
                        ? (isRed ? 'bg-red-700 text-white border-red-700' : 'bg-blue-700 text-white border-blue-700') 
                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {FORMATION_NAMES[f]}
                  </button>
                ))}
           </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-screen w-screen flex-col bg-[#e5e5e0] text-stone-800 font-sans overflow-hidden selection:bg-amber-200">
      
      {/* Header */}
      <header className="flex-none h-12 bg-[#f5f5f2] border-b border-[#d1d1cf] px-4 flex items-center justify-between shadow-sm z-20">
        <div className="flex items-center gap-3">
          <div className="bg-stone-800 p-1.5 rounded text-amber-50 shadow-md">
            <MapIcon size={16} />
          </div>
          <div>
            <h1 className="text-base font-serif font-bold text-stone-900 leading-none tracking-tight">PolyWar <span className="text-amber-700">Sim</span> <span className="text-[9px] text-stone-400 font-sans uppercase ml-1">v6.5 ULTRA</span></h1>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
           {/* New Feature Toggles */}
           <div className="flex items-center gap-1 mr-2 border-r border-stone-300 pr-3">
               <span className="text-[10px] font-bold text-stone-400 font-mono flex items-center gap-1 w-12"><Activity size={10} /> {fps}</span>
               <button 
                 onClick={() => setPixelMode(!pixelMode)}
                 className={`p-1 rounded border transition-colors ${pixelMode ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-stone-400 border-stone-200'}`}
                 title="像素模式"
               >
                   <Monitor size={12} />
               </button>
               <button 
                 onClick={() => setCinematicMode(!cinematicMode)}
                 className={`p-1 rounded border transition-colors ${cinematicMode ? 'bg-black text-white border-black animate-pulse' : 'bg-white text-stone-400 border-stone-200'}`}
                 title="电影模式"
               >
                   <Film size={12} />
               </button>
           </div>

           {/* Scenario Dropdown */}
           <div className="relative">
              <button 
                onClick={() => setIsScenarioMenuOpen(!isScenarioMenuOpen)}
                className={`flex items-center gap-2 px-2 py-1 rounded border text-[10px] font-bold transition-colors ${isScenarioMenuOpen ? 'bg-stone-200 border-stone-400' : 'bg-stone-100 border-stone-300 hover:bg-stone-200'}`}
              >
                 <BookOpen size={12} /> 剧本
              </button>
              {isScenarioMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setIsScenarioMenuOpen(false)}></div>
                  <div className="absolute top-full right-0 mt-1 w-40 bg-white border border-stone-200 rounded shadow-xl z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                     {SCENARIOS.map(s => (
                        <button key={s.name} onClick={() => loadScenario(s)} className="block w-full text-left px-4 py-2 text-xs hover:bg-amber-50 text-stone-700 hover:text-amber-900 transition-colors border-b border-stone-50 last:border-0">{s.name}</button>
                     ))}
                  </div>
                </>
              )}
           </div>

           {stats.status === 'FINISHED' && (
             <div className="flex items-center gap-1 px-2 py-1 bg-amber-100 border border-amber-300 text-amber-900 rounded-sm shadow-sm animate-pulse">
               <span className="text-[10px] font-bold uppercase">胜利</span>
               <span className="font-serif font-bold text-xs">{stats.winner === 'RED' ? '红军' : '蓝军'}</span>
             </div>
           )}
           <div className="font-mono text-stone-600 font-medium tabular-nums text-xs bg-stone-100 px-2 py-1 rounded border border-stone-200 w-16 text-center">
             {stats.timeElapsed.toFixed(1)}s
           </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden grid grid-cols-12 gap-0 relative">
        
        {/* Left: 3D Scene */}
        <div className="col-span-12 lg:col-span-9 relative bg-stone-300 h-[50vh] lg:h-full shadow-inner border-r border-[#d1d1cf]">
          <BattleScene config={config} isRunning={isRunning} simulationSpeed={simulationSpeed} autoCam={autoCam} cinematicMode={cinematicMode} pixelMode={pixelMode} onStatsUpdate={handleUpdateStats} onUnitSelect={handleUnitInspect} onLog={handleLog} reinforceTrigger={reinforceTrigger} onFpsUpdate={setFps} />
          
          {/* Unit Inspector Panel (Overlay) */}
          {inspectorData && (
              <div className="absolute top-4 left-4 z-30 bg-black/80 backdrop-blur text-white p-4 rounded-lg border border-white/20 shadow-2xl w-48 animate-in fade-in slide-in-from-left-4 pointer-events-none">
                  <div className="flex items-center justify-between mb-2 border-b border-white/20 pb-2 pointer-events-auto">
                      <span className="text-xs font-bold uppercase tracking-wider text-stone-400">UNIT INSPECTOR</span>
                      <button onClick={() => setInspectorData(null)} className="text-stone-400 hover:text-white">x</button>
                  </div>
                  <div className="flex items-center gap-2 mb-1">
                      <h3 className={`font-serif font-bold text-lg leading-none ${inspectorData.faction === Faction.RED ? 'text-red-400' : 'text-blue-400'}`}>{UNIT_NAMES[inspectorData.type]}</h3>
                      {inspectorData.isBoss && <span className="text-[10px] font-bold bg-yellow-500 text-black px-1 rounded animate-pulse">BOSS</span>}
                  </div>
                  <div className="text-[10px] text-stone-400 mb-3 font-mono">{inspectorData.faction} FACTION</div>
                  
                  <div className="space-y-2 text-xs">
                      <div className="flex justify-between items-center">
                          <span className="text-stone-400">HP</span>
                          <div className="w-24 h-1.5 bg-stone-700 rounded-full overflow-hidden">
                              <div className="h-full bg-green-500" style={{ width: `${(inspectorData.hp / inspectorData.maxHp) * 100}%` }}></div>
                          </div>
                          <span className="font-mono">{Math.floor(inspectorData.hp)}</span>
                      </div>
                      {inspectorData.shield > 0 && (
                          <div className="flex justify-between items-center">
                              <span className="text-stone-400">SHIELD</span>
                              <div className="w-24 h-1.5 bg-stone-700 rounded-full overflow-hidden">
                                  <div className="h-full bg-cyan-400" style={{ width: `${Math.min(100, inspectorData.shield/2)}%` }}></div>
                              </div>
                              <span className="font-mono text-cyan-400">{Math.floor(inspectorData.shield)}</span>
                          </div>
                      )}
                      <div className="flex justify-between items-center">
                          <span className="text-stone-400">KILLS</span>
                          <div className="flex items-center gap-1">
                              {Array.from({length: Math.min(3, inspectorData.kills)}).map((_, i) => (
                                  <div key={i} className="w-2 h-2 bg-amber-400 rounded-full shadow-[0_0_5px_rgba(251,191,36,0.8)]"></div>
                              ))}
                              <span className="font-mono ml-1">{inspectorData.kills}</span>
                          </div>
                      </div>
                  </div>
              </div>
          )}
          
          {/* Battle Log Overlay */}
          <div className="absolute top-4 right-4 z-20 w-64 pointer-events-none flex flex-col items-end space-y-1">
              {logs.map((log) => (
                  <div key={log.id} className={`text-[10px] px-2 py-1 rounded bg-black/50 text-white backdrop-blur-sm border-l-2 animate-in fade-in slide-in-from-right-2 duration-300 ${log.type === 'kill' ? 'border-red-500' : log.type === 'event' ? 'border-yellow-500 text-yellow-100' : 'border-stone-500'}`}>
                      {log.text}
                  </div>
              ))}
          </div>

          {/* Bottom Controls */}
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 z-10 w-full px-4 pointer-events-none">
             
             {/* Time Controls */}
             <div className="pointer-events-auto flex items-center gap-1 bg-white/90 backdrop-blur px-2 py-1 rounded-full shadow-lg border border-stone-200">
                 <button onClick={() => setSimulationSpeed(0.2)} className={`px-2 py-1 text-[10px] font-bold rounded flex items-center gap-1 ${simulationSpeed === 0.2 ? 'bg-stone-800 text-white' : 'text-stone-500 hover:bg-stone-200'}`} title="T键切换"><Gauge size={10} /> 慢动作</button>
                 <button onClick={() => setSimulationSpeed(1.0)} className={`px-2 py-1 text-[10px] font-bold rounded ${simulationSpeed === 1.0 ? 'bg-stone-800 text-white' : 'text-stone-500 hover:bg-stone-200'}`}>1.0x</button>
                 <button onClick={() => setSimulationSpeed(5.0)} className={`px-2 py-1 text-[10px] font-bold rounded ${simulationSpeed === 5.0 ? 'bg-amber-600 text-white' : 'text-stone-500 hover:bg-stone-200'}`}>5.0x</button>
             </div>

             <div className="pointer-events-auto flex items-center gap-2 bg-white/95 backdrop-blur-sm p-1.5 rounded-full shadow-xl border border-stone-200">
              <button 
                onClick={toggleSimulation}
                className={`flex items-center gap-2 px-6 py-2 rounded-full font-bold shadow-md transition-all text-white min-w-[140px] justify-center text-sm ${
                  isRunning ? 'bg-amber-600 hover:bg-amber-700' : 
                  stats.status === 'FINISHED' ? 'bg-stone-700 hover:bg-stone-800' : 'bg-emerald-700 hover:bg-emerald-800'
                }`}
              >
                {isRunning ? <><Pause size={16} /> 暂停</> : <><Play size={16} /> {stats.status === 'FINISHED' ? '重置战场' : '开始'}</>}
              </button>
              <button 
                onClick={resetSimulation}
                className="w-9 h-9 flex items-center justify-center text-stone-600 bg-stone-100 hover:bg-stone-200 rounded-full transition-colors border border-stone-200"
                title="Reset"
              >
                <RotateCcw size={16} />
              </button>
              <button 
                onClick={() => setAutoCam(!autoCam)}
                className={`w-9 h-9 flex items-center justify-center rounded-full transition-colors border ${autoCam ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-stone-100 text-stone-600 border-stone-200 hover:bg-stone-200'}`}
                title="Auto Camera"
              >
                <Camera size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Control Panel */}
        <div className="col-span-12 lg:col-span-3 bg-[#fbfbf8] flex flex-col h-[50vh] lg:h-full overflow-y-auto relative z-10 shadow-xl border-l border-[#e5e5e4]">
          <div className="p-3 space-y-4">
            
            {/* Draw Tools / God Powers */}
            <div className="space-y-2 bg-stone-100 p-2 rounded border border-stone-200">
               <div className="flex items-center justify-between">
                   <h2 className="text-[10px] font-bold uppercase text-stone-500 tracking-widest flex items-center gap-1">
                    <PenTool size={12} /> 上帝权能
                   </h2>
               </div>
               
               <div className="grid grid-cols-4 gap-1">
                   {/* Row 1 */}
                   <button onClick={() => activateGodPower(GodPower.SPAWN)} className={`py-1.5 rounded border flex flex-col items-center gap-0.5 transition-all ${config.brush.active && config.brush.mode === GodPower.SPAWN ? 'bg-amber-500 text-white border-amber-600 shadow-inner' : 'bg-white border-stone-200 text-stone-500 hover:bg-stone-50'}`}>
                       <PenTool size={12} /> <span className="text-[8px] font-bold">部署</span>
                   </button>
                   <button onClick={() => activateGodPower(GodPower.SMITE)} className={`py-1.5 rounded border flex flex-col items-center gap-0.5 transition-all ${config.brush.active && config.brush.mode === GodPower.SMITE ? 'bg-indigo-600 text-white border-indigo-700 shadow-inner' : 'bg-white border-stone-200 text-stone-500 hover:bg-stone-50'}`}>
                       <Zap size={12} /> <span className="text-[8px] font-bold">天谴</span>
                   </button>
                   <button onClick={() => activateGodPower(GodPower.BLESS)} className={`py-1.5 rounded border flex flex-col items-center gap-0.5 transition-all ${config.brush.active && config.brush.mode === GodPower.BLESS ? 'bg-emerald-500 text-white border-emerald-600 shadow-inner' : 'bg-white border-stone-200 text-stone-500 hover:bg-stone-50'}`}>
                       <Heart size={12} /> <span className="text-[8px] font-bold">神佑</span>
                   </button>
                   <button onClick={() => activateGodPower(GodPower.EARTHQUAKE)} className={`py-1.5 rounded border flex flex-col items-center gap-0.5 transition-all ${config.brush.active && config.brush.mode === GodPower.EARTHQUAKE ? 'bg-amber-800 text-white border-amber-900 shadow-inner' : 'bg-white border-stone-200 text-stone-500 hover:bg-stone-50'}`}>
                       <Activity size={12} /> <span className="text-[8px] font-bold">地震</span>
                   </button>
                   
                   {/* Row 2 */}
                   <button onClick={() => activateGodPower(GodPower.RALLY)} className={`py-1.5 rounded border flex flex-col items-center gap-0.5 transition-all ${config.brush.active && config.brush.mode === GodPower.RALLY ? 'bg-orange-500 text-white border-orange-600 shadow-inner' : 'bg-white border-stone-200 text-stone-500 hover:bg-stone-50'}`}>
                       <Flag size={12} /> <span className="text-[8px] font-bold">集结</span>
                   </button>
                   <button onClick={() => activateGodPower(GodPower.FREEZE)} className={`py-1.5 rounded border flex flex-col items-center gap-0.5 transition-all ${config.brush.active && config.brush.mode === GodPower.FREEZE ? 'bg-cyan-500 text-white border-cyan-600 shadow-inner' : 'bg-white border-stone-200 text-stone-500 hover:bg-stone-50'}`}>
                       <SnowflakeIcon size={12} /> <span className="text-[8px] font-bold">冰霜</span>
                   </button>
                   <button onClick={() => activateGodPower(GodPower.INSPIRE)} className={`py-1.5 rounded border flex flex-col items-center gap-0.5 transition-all ${config.brush.active && config.brush.mode === GodPower.INSPIRE ? 'bg-yellow-500 text-white border-yellow-600 shadow-inner' : 'bg-white border-stone-200 text-stone-500 hover:bg-stone-50'}`}>
                       <Sparkles size={12} /> <span className="text-[8px] font-bold">激励</span>
                   </button>
                   <button onClick={() => activateGodPower(GodPower.BLACK_HOLE)} className={`py-1.5 rounded border flex flex-col items-center gap-0.5 transition-all ${config.brush.active && config.brush.mode === GodPower.BLACK_HOLE ? 'bg-stone-900 text-white border-stone-950 shadow-inner' : 'bg-white border-stone-200 text-stone-500 hover:bg-stone-50'}`}>
                       <CircleDashed size={12} className="animate-spin-slow" /> <span className="text-[8px] font-bold">黑洞</span>
                   </button>

                   {/* Row 3 */}
                   <button onClick={() => activateGodPower(GodPower.NUKE)} className={`py-1.5 rounded border flex flex-col items-center gap-0.5 transition-all ${config.brush.active && config.brush.mode === GodPower.NUKE ? 'bg-green-600 text-white border-green-700 shadow-inner' : 'bg-white border-stone-200 text-stone-500 hover:bg-stone-50'}`}>
                       <Radiation size={12} /> <span className="text-[8px] font-bold">核弹</span>
                   </button>
                   <button onClick={() => activateGodPower(GodPower.BERSERK)} className={`py-1.5 rounded border flex flex-col items-center gap-0.5 transition-all ${config.brush.active && config.brush.mode === GodPower.BERSERK ? 'bg-red-700 text-white border-red-800 shadow-inner' : 'bg-white border-stone-200 text-stone-500 hover:bg-stone-50'}`}>
                       <Skull size={12} /> <span className="text-[8px] font-bold">狂暴</span>
                   </button>
               </div>
               
               {config.brush.active && config.brush.mode === GodPower.SPAWN && (
                   <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-200 pt-2 border-t border-stone-200">
                       <div className="flex gap-1">
                           <button onClick={() => updateBrush('faction', Faction.RED)} className={`flex-1 py-1 text-[10px] font-bold rounded border ${config.brush.faction === Faction.RED ? 'bg-red-600 text-white border-red-600' : 'bg-white text-stone-400'}`}>红军</button>
                           <button onClick={() => updateBrush('faction', Faction.BLUE)} className={`flex-1 py-1 text-[10px] font-bold rounded border ${config.brush.faction === Faction.BLUE ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-stone-400'}`}>蓝军</button>
                       </div>
                       
                       <div className="flex gap-1 overflow-x-auto pb-1 no-scrollbar">
                           {Object.values(UnitCategory).map(cat => (
                               <button key={cat} onClick={() => setBrushCategory(cat)} className={`text-[9px] px-1.5 py-1 rounded border whitespace-nowrap ${brushCategory===cat ? 'bg-stone-700 text-white' : 'bg-white text-stone-500'}`}>{CATEGORY_NAMES[cat]}</button>
                           ))}
                       </div>

                       <select value={config.brush.unitType} onChange={(e) => updateBrush('unitType', e.target.value)} className="w-full text-xs p-1 rounded border border-stone-300 bg-white">
                           {UNITS_BY_CATEGORY[brushCategory].map(t => (
                               <option key={t} value={t}>{UNIT_NAMES[t]}</option>
                           ))}
                       </select>
                   </div>
               )}
            </div>
            
            {/* Environment Controls */}
            <div className="space-y-2">
                <h2 className="text-[10px] font-bold uppercase text-stone-400 tracking-widest flex items-center gap-1 border-b border-stone-200 pb-1">
                 <Mountain size={12} /> 环境设定
               </h2>
               
               {/* Map Type Selection */}
               <div className="grid grid-cols-5 gap-1 bg-stone-100 rounded p-1 mb-2">
                   <button onClick={() => setMapType('Flat')} className={`flex items-center justify-center gap-1 py-1 rounded text-[10px] font-bold transition-all px-1 ${config.terrain.mapType === 'Flat' ? 'bg-white text-stone-800 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`} title="平原"><Grid size={10} /></button>
                   <button onClick={() => setMapType('Hills')} className={`flex items-center justify-center gap-1 py-1 rounded text-[10px] font-bold transition-all px-1 ${config.terrain.mapType === 'Hills' ? 'bg-white text-stone-800 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`} title="丘陵"><Activity size={10} /></button>
                   <button onClick={() => setMapType('Valley')} className={`flex items-center justify-center gap-1 py-1 rounded text-[10px] font-bold transition-all px-1 ${config.terrain.mapType === 'Valley' ? 'bg-white text-stone-800 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`} title="山谷"><Waves size={10} /></button>
                   <button onClick={() => setMapType('Peak')} className={`flex items-center justify-center gap-1 py-1 rounded text-[10px] font-bold transition-all px-1 ${config.terrain.mapType === 'Peak' ? 'bg-white text-stone-800 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`} title="山峰"><Mountain size={10} /></button>
                   <button onClick={() => setMapType('Bridge')} className={`flex items-center justify-center gap-1 py-1 rounded text-[10px] font-bold transition-all px-1 ${config.terrain.mapType === 'Bridge' ? 'bg-white text-stone-800 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`} title="桥梁"><Divide size={10} /></button>
                   
                   {/* Row 2 */}
                   <button onClick={() => setMapType('Volcano')} className={`flex items-center justify-center gap-1 py-1 rounded text-[10px] font-bold transition-all px-1 ${config.terrain.mapType === 'Volcano' ? 'bg-white text-red-600 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`} title="火山"><AlertTriangle size={10} /></button>
                   <button onClick={() => setMapType('Moon')} className={`flex items-center justify-center gap-1 py-1 rounded text-[10px] font-bold transition-all px-1 ${config.terrain.mapType === 'Moon' ? 'bg-white text-indigo-600 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`} title="月球"><Moon size={10} /></button>
                   <button onClick={() => setMapType('Desert')} className={`flex items-center justify-center gap-1 py-1 rounded text-[10px] font-bold transition-all px-1 ${config.terrain.mapType === 'Desert' ? 'bg-white text-amber-600 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`} title="沙漠"><Sun size={10} /></button>
                   <button onClick={() => setMapType('Cyber')} className={`flex items-center justify-center gap-1 py-1 rounded text-[10px] font-bold transition-all px-1 ${config.terrain.mapType === 'Cyber' ? 'bg-white text-purple-600 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`} title="赛博"><Cpu size={10} /></button>
                   <button onClick={() => setMapType('Swamp')} className={`flex items-center justify-center gap-1 py-1 rounded text-[10px] font-bold transition-all px-1 ${config.terrain.mapType === 'Swamp' ? 'bg-white text-emerald-600 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`} title="沼泽"><Droplets size={10} /></button>
               </div>

               <div className="flex gap-2 mb-2">
                  <button onClick={() => toggleTerrain('hasMountains')} className={`flex-1 py-1 text-xs font-bold rounded border flex flex-col items-center gap-1 ${config.terrain.hasMountains ? 'bg-stone-200 border-stone-400 text-stone-800' : 'bg-white border-stone-200 text-stone-400'}`}><Mountain size={12} /></button>
                  <button onClick={() => toggleTerrain('hasRiver')} className={`flex-1 py-1 text-xs font-bold rounded border flex flex-col items-center gap-1 ${config.terrain.hasRiver ? 'bg-blue-100 border-blue-300 text-blue-800' : 'bg-white border-stone-200 text-stone-400'}`}><Waves size={12} /></button>
                   <button onClick={() => toggleTerrain('hasTrees')} className={`flex-1 py-1 text-xs font-bold rounded border flex flex-col items-center gap-1 ${config.terrain.hasTrees ? 'bg-green-100 border-green-300 text-green-800' : 'bg-white border-stone-200 text-stone-400'}`}><Trees size={12} /></button>
               </div>
               <div className="grid grid-cols-5 gap-1 bg-stone-100 rounded p-1">
                  <button onClick={() => setWeather('Sunny')} className={`flex items-center justify-center py-1 rounded transition-all ${config.weather === 'Sunny' ? 'bg-white text-amber-600 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`} title="晴朗"><Sun size={12} /></button>
                  <button onClick={() => setWeather('Rainy')} className={`flex items-center justify-center py-1 rounded transition-all ${config.weather === 'Rainy' ? 'bg-white text-blue-600 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`} title="暴雨"><CloudRain size={12} /></button>
                  <button onClick={() => setWeather('Foggy')} className={`flex items-center justify-center py-1 rounded transition-all ${config.weather === 'Foggy' ? 'bg-white text-stone-600 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`} title="迷雾"><CloudFog size={12} /></button>
                  <button onClick={() => setWeather('Snowy')} className={`flex items-center justify-center py-1 rounded transition-all ${config.weather === 'Snowy' ? 'bg-white text-sky-400 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`} title="暴雪"><Snowflake size={12} /></button>
                  <button onClick={() => setWeather('Meteor')} className={`flex items-center justify-center py-1 rounded transition-all ${config.weather === 'Meteor' ? 'bg-white text-orange-600 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`} title="流星雨"><Flame size={12} /></button>
               </div>
               <div className="flex bg-stone-100 rounded p-1 gap-1 mt-2">
                  <button onClick={() => setTime('Day')} className={`flex-1 flex items-center justify-center gap-1 py-1 rounded text-[10px] font-bold transition-all ${config.timeOfDay === 'Day' ? 'bg-white text-amber-500 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`}><Sun size={12} /> 白昼</button>
                   <button onClick={() => setTime('Night')} className={`flex-1 flex items-center justify-center gap-1 py-1 rounded text-[10px] font-bold transition-all ${config.timeOfDay === 'Night' ? 'bg-indigo-900 text-indigo-100 shadow-sm' : 'text-stone-400 hover:text-stone-600'}`}><Moon size={12} /> 深夜</button>
               </div>
            </div>

            {/* Army Configuration */}
            <div className="space-y-3">
               <h2 className="text-[10px] font-bold uppercase text-stone-400 tracking-widest flex items-center gap-1 border-b border-stone-200 pb-1">
                 <Swords size={12} /> 兵力部署
               </h2>
               <div className="grid grid-cols-1 gap-2">
                  {renderArmyPanel('red')}
                  {renderArmyPanel('blue')}
               </div>
            </div>

            {/* Intel Section */}
            <div className="space-y-2">
              <div className="flex items-center justify-between border-b border-stone-200 pb-1">
                <h2 className="text-[10px] font-bold uppercase text-stone-400 tracking-widest flex items-center gap-1">
                  <MessageSquare size={12} /> 战地报告
                </h2>
                <button onClick={getStrategicAdvice} disabled={isRunning || isAiThinking} className="text-[10px] font-bold bg-stone-200 text-stone-700 px-2 py-0.5 rounded hover:bg-stone-300 disabled:opacity-50 transition-colors">
                  {strategy ? '刷新' : '询问军师'}
                </button>
              </div>
              {strategy && (
                <div className="bg-[#fffbeb] border border-[#fcd34d] p-3 rounded text-xs text-stone-800 shadow-sm font-serif leading-relaxed relative">
                   <div className="absolute top-0 left-0 w-1 h-full bg-[#fcd34d] rounded-l"></div>
                   <p className="font-bold mb-1 text-amber-800">参谋部建议:</p>
                   {strategy}
                </div>
              )}
              <div className="bg-white border border-stone-200 p-3 rounded text-stone-700 font-serif text-xs min-h-[80px] shadow-inner relative leading-relaxed">
                 {isAiThinking && <div className="absolute top-2 right-2 w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse"></div>}
                 <p className="whitespace-pre-wrap">{commentary}</p>
              </div>
            </div>

            {/* Casualty Chart */}
            <div className="h-32 w-full pt-1 border-t border-stone-200">
               <ResponsiveContainer width="100%" height="100%">
                 <PieChart>
                    <Pie data={chartData} cx="50%" cy="50%" innerRadius={25} outerRadius={50} paddingAngle={2} dataKey="value">
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} strokeWidth={1} stroke="#fff" />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#fff', borderRadius: '4px', border: '1px solid #e5e5e4', padding: '4px', fontSize: '10px' }} />
                 </PieChart>
               </ResponsiveContainer>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}