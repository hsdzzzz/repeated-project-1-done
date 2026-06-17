'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

// 唯一ID生成器
let idCounter = 0;
const generateId = () => `pikachu_${Date.now()}_${++idCounter}_${Math.random().toString(36).substr(2, 9)}`;

// 皮卡丘状态类型
interface PikachuState {
  name: string;
  level: number;
  exp: number;
  expToNext: number;
  hp: number;
  maxHp: number;
  hunger: number;
  happiness: number;
  mood: 'happy' | 'normal' | 'hungry' | 'sad' | 'excited';
  action: 'idle' | 'walk' | 'jump' | 'eat' | 'sleep' | 'skill' | 'wave';
  direction: 'left' | 'right';
  position: { x: number; y: number };
  lastFed: number;
  lastPet: number;
}

// 技能类型
interface Skill {
  name: string;
  emoji: string;
  damage: number;
  cooldown: number;
  lastUsed: number;
  effect: string;
  description: string;
  unlockLevel: number;
}

const SKILLS: Skill[] = [
  { name: '电击', emoji: '⚡', damage: 10, cooldown: 3000, lastUsed: 0, effect: 'thunder', description: '发射一道电击', unlockLevel: 1 },
  { name: '十万伏特', emoji: '💥', damage: 50, cooldown: 15000, lastUsed: 0, effect: 'thunderbolt', description: '释放强力雷电', unlockLevel: 5 },
  { name: '电光一闪', emoji: '✨', damage: 25, cooldown: 8000, lastUsed: 0, effect: 'flash', description: '快速冲刺攻击', unlockLevel: 3 },
  { name: '撒娇', emoji: '🥺', damage: 0, cooldown: 5000, lastUsed: 0, effect: 'charm', description: '让敌人无法攻击', unlockLevel: 2 },
  { name: '打雷', emoji: '🌩️', damage: 80, cooldown: 30000, lastUsed: 0, effect: 'lightning', description: '召唤天雷', unlockLevel: 10 },
];

// 食物类型
const FOODS = [
  { name: '苹果', emoji: '🍎', hunger: 20, happiness: 5 },
  { name: '浆果', emoji: '🫐', hunger: 15, happiness: 8 },
  { name: '蛋糕', emoji: '🍰', hunger: 30, happiness: 15 },
  { name: '能量块', emoji: '🧱', hunger: 40, happiness: 20 },
  { name: '精灵球', emoji: '🔴', hunger: 0, happiness: 25 },
];

export default function PixelPikachu() {
  const [state, setState] = useState<PikachuState>({
    name: '皮卡丘',
    level: 1,
    exp: 0,
    expToNext: 100,
    hp: 100,
    maxHp: 100,
    hunger: 80,
    happiness: 80,
    mood: 'normal',
    action: 'idle',
    direction: 'right',
    position: { x: 80, y: 80 },
    lastFed: Date.now(),
    lastPet: Date.now(),
  });

  const [skills, setSkills] = useState<Record<string, Skill>>(() => 
    SKILLS.reduce((acc, skill) => ({ ...acc, [skill.name]: { ...skill } }), {})
  );
  
  const [showMenu, setShowMenu] = useState(false);
  const [showSkillMenu, setShowSkillMenu] = useState(false);
  const [showFoodMenu, setShowFoodMenu] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [effects, setEffects] = useState<{id: string; type: string; x: number; y: number}[]>([]);
  const [message, setMessage] = useState('');
  const [bubbleVisible, setBubbleVisible] = useState(false);
  const [particles, setParticles] = useState<{id: string; emoji: string; x: number; y: number}[]>([]);
  const [eyeState, setEyeState] = useState<'open' | 'closed'>('open');
  
  const pikachuRef = useRef<HTMLDivElement>(null);

  // 加载保存的状态
  useEffect(() => {
    const saved = localStorage.getItem('pikachu_state');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setState(prev => ({ ...prev, ...parsed, action: 'idle' }));
      } catch (e) {
        console.error('Failed to load pikachu state');
      }
    }
    
    const savedSkills = localStorage.getItem('pikachu_skills');
    if (savedSkills) {
      try {
        setSkills(JSON.parse(savedSkills));
      } catch (e) {
        console.error('Failed to load pikachu skills');
      }
    }
  }, []);

  // 保存状态
  useEffect(() => {
    const interval = setInterval(() => {
      localStorage.setItem('pikachu_state', JSON.stringify(state));
      localStorage.setItem('pikachu_skills', JSON.stringify(skills));
    }, 5000);
    return () => clearInterval(interval);
  }, [state, skills]);

  // 眨眼动画
  useEffect(() => {
    const blinkInterval = setInterval(() => {
      if (state.action !== 'sleep') {
        setEyeState('closed');
        setTimeout(() => setEyeState('open'), 150);
      }
    }, 3000 + Math.random() * 2000);
    
    return () => clearInterval(blinkInterval);
  }, [state.action]);

  // 状态更新循环
  useEffect(() => {
    const interval = setInterval(() => {
      setState(prev => {
        // 饥饿度每10秒减少0.5
        const newHunger = Math.max(0, prev.hunger - 0.05);
        
        // 心情根据饥饿度变化
        const happinessDecay = prev.hunger < 30 ? 0.15 : 0.05;
        const newHappiness = Math.max(0, prev.happiness - happinessDecay);
        
        // 自动回复HP
        const hpRegen = newHappiness > 50 ? 0.3 : 0.1;
        const newHp = Math.min(prev.maxHp, prev.hp + hpRegen);
        
        // 判断心情
        let mood: PikachuState['mood'] = 'normal';
        if (newHappiness > 80 && newHunger > 60) mood = 'happy';
        else if (newHappiness > 90) mood = 'excited';
        else if (newHunger < 20) mood = 'hungry';
        else if (newHappiness < 30) mood = 'sad';
        
        return {
          ...prev,
          hunger: newHunger,
          happiness: newHappiness,
          hp: newHp,
          mood,
        };
      });
    }, 1000);
    
    return () => clearInterval(interval);
  }, []);

  // 随机动作
  useEffect(() => {
    const interval = setInterval(() => {
      if (state.action === 'idle' && !isDragging) {
        const random = Math.random();
        
        if (random < 0.08 && state.hunger < 40) {
          showMessage('肚子饿了...🥺');
          setState(prev => ({ ...prev, mood: 'hungry' }));
        } else if (random < 0.15) {
          performAction('jump');
        } else if (random < 0.2) {
          performAction('wave');
          const messages = ['皮卡皮卡~', '你好呀~', 'Pikachu!'];
          showMessage(messages[Math.floor(Math.random() * messages.length)]);
        }
      }
    }, 4000);
    
    return () => clearInterval(interval);
  }, [state.action, state.hunger, isDragging]);

  // 执行动作
  const performAction = useCallback((action: PikachuState['action']) => {
    setState(prev => ({ ...prev, action }));
    
    const duration = action === 'jump' ? 600 : action === 'eat' ? 1200 : action === 'skill' ? 800 : action === 'wave' ? 800 : 1500;
    
    setTimeout(() => {
      setState(prev => ({ ...prev, action: 'idle' }));
    }, duration);
  }, []);

  // 显示消息气泡
  const showMessage = useCallback((msg: string) => {
    setMessage(msg);
    setBubbleVisible(true);
    setTimeout(() => setBubbleVisible(false), 2500);
  }, []);

  // 添加粒子特效 - 修复key重复问题
  const addParticles = useCallback((emoji: string, count: number = 3) => {
    const baseId = generateId();
    const newParticles = Array.from({ length: count }, (_, i) => ({
      id: `${baseId}_particle_${i}`,
      emoji,
      x: state.position.x + (Math.random() - 0.5) * 40,
      y: state.position.y - 20,
    }));
    setParticles(prev => [...prev, ...newParticles]);
    
    setTimeout(() => {
      setParticles(prev => prev.filter(p => !newParticles.find(np => np.id === p.id)));
    }, 1000);
  }, [state.position]);

  // 添加技能特效
  const addEffect = useCallback((type: string) => {
    const effect = {
      id: generateId(),
      type,
      x: state.position.x,
      y: state.position.y,
    };
    setEffects(prev => [...prev, effect]);
    
    setTimeout(() => {
      setEffects(prev => prev.filter(e => e.id !== effect.id));
    }, 1500);
  }, [state.position]);

  // 喂食
  const feed = useCallback((food: typeof FOODS[0]) => {
    setState(prev => {
      const newHunger = Math.min(100, prev.hunger + food.hunger);
      const newHappiness = Math.min(100, prev.happiness + food.happiness);
      const expGain = Math.floor((food.hunger + food.happiness) / 5);
      const newExp = prev.exp + expGain;
      const levelUp = newExp >= prev.expToNext;
      
      if (levelUp) {
        showMessage(`升级了！Lv.${prev.level + 1} 🎉`);
        addParticles('🎉', 5);
      } else {
        showMessage(`好吃！Pikachu~⚡`);
        addParticles('✨', 3);
      }
      
      return {
        ...prev,
        hunger: newHunger,
        happiness: newHappiness,
        exp: levelUp ? newExp - prev.expToNext : newExp,
        level: levelUp ? prev.level + 1 : prev.level,
        expToNext: levelUp ? Math.floor(prev.expToNext * 1.3) : prev.expToNext,
        maxHp: levelUp ? prev.maxHp + 10 : prev.maxHp,
        hp: levelUp ? prev.maxHp + 10 : Math.min(prev.maxHp, prev.hp + 10),
        lastFed: Date.now(),
        action: 'eat',
        mood: 'happy',
      };
    });
    
    setShowFoodMenu(false);
    setShowMenu(false);
    
    setTimeout(() => {
      setState(prev => ({ ...prev, action: 'idle' }));
    }, 1200);
  }, [showMessage, addParticles]);

  // 抚摸
  const pet = useCallback(() => {
    setState(prev => {
      const newHappiness = Math.min(100, prev.happiness + 12);
      const expGain = 3;
      const newExp = prev.exp + expGain;
      const levelUp = newExp >= prev.expToNext;
      
      const messages = ['Pikachu~❤️', '好舒服~', '皮卡皮卡!', '喜欢你~', '⚡~', '继续摸摸~'];
      showMessage(messages[Math.floor(Math.random() * messages.length)]);
      addParticles('💕', 2);
      
      return {
        ...prev,
        happiness: newHappiness,
        exp: levelUp ? newExp - prev.expToNext : newExp,
        level: levelUp ? prev.level + 1 : prev.level,
        expToNext: levelUp ? Math.floor(prev.expToNext * 1.3) : prev.expToNext,
        lastPet: Date.now(),
        mood: 'happy',
      };
    });
  }, [showMessage, addParticles]);

  // 使用技能
  const useSkill = useCallback((skillName: string) => {
    const skill = skills[skillName];
    if (!skill) return;
    
    if (state.level < skill.unlockLevel) {
      showMessage(`需要 Lv.${skill.unlockLevel} 才能使用！`);
      return;
    }
    
    const now = Date.now();
    if (now - skill.lastUsed < skill.cooldown) {
      const remaining = Math.ceil((skill.cooldown - (now - skill.lastUsed)) / 1000);
      showMessage(`冷却中...${remaining}秒`);
      return;
    }
    
    // 使用技能
    setSkills(prev => ({
      ...prev,
      [skillName]: { ...prev[skillName], lastUsed: now }
    }));
    
    // 获得经验
    setState(prev => {
      const expGain = Math.max(skill.damage || 5, 5);
      const newExp = prev.exp + expGain;
      const levelUp = newExp >= prev.expToNext;
      
      showMessage(`${skill.name}！${skill.emoji}`);
      addParticles(skill.emoji, 4);
      
      return {
        ...prev,
        exp: levelUp ? newExp - prev.expToNext : newExp,
        level: levelUp ? prev.level + 1 : prev.level,
        expToNext: levelUp ? Math.floor(prev.expToNext * 1.3) : prev.expToNext,
        action: 'skill',
      };
    });
    
    addEffect(skill.effect);
    setShowSkillMenu(false);
    
    setTimeout(() => {
      setState(prev => ({ ...prev, action: 'idle' }));
    }, 800);
  }, [skills, state.level, showMessage, addParticles, addEffect]);

  // 拖拽处理
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    setIsDragging(true);
    const rect = pikachuRef.current?.getBoundingClientRect();
    if (rect) {
      setDragOffset({
        x: e.clientX - rect.left - rect.width / 2,
        y: e.clientY - rect.top - rect.height / 2
      });
    }
  }, []);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging) return;
    
    const newX = Math.max(60, Math.min(window.innerWidth - 60, e.clientX - dragOffset.x));
    const newY = Math.max(60, Math.min(window.innerHeight - 60, e.clientY - dragOffset.y));
    
    setState(prev => ({
      ...prev,
      position: { x: newX, y: newY },
      direction: newX > prev.position.x ? 'right' : 'left',
      action: Math.abs(newX - prev.position.x) > 2 ? 'walk' : prev.action,
    }));
  }, [isDragging, dragOffset]);

  const handleMouseUp = useCallback(() => {
    if (isDragging) {
      setIsDragging(false);
      setState(prev => ({ ...prev, action: 'idle' }));
    }
  }, [isDragging]);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, handleMouseMove, handleMouseUp]);

  // 双击抚摸
  const handleDoubleClick = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    pet();
  }, [pet]);

  // 右键菜单
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setShowMenu(!showMenu);
  }, [showMenu]);

  // 点击空白关闭菜单 - 使用mousedown而非click，避免干扰其他组件
  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      // 检查点击是否在皮卡丘组件外部
      const target = e.target as HTMLElement;
      const isPikachuClick = target.closest('.pikachu-container, .pikachu-menu');
      
      if (!isPikachuClick && (showMenu || showSkillMenu || showFoodMenu)) {
        setShowMenu(false);
        setShowSkillMenu(false);
        setShowFoodMenu(false);
      }
    };
    
    // 使用捕获阶段，确保在其他组件处理之前执行
    window.addEventListener('mousedown', handleMouseDown, true);
    return () => window.removeEventListener('mousedown', handleMouseDown, true);
  }, [showMenu, showSkillMenu, showFoodMenu]);

  return (
    <>
      {/* 全局样式 */}
      <style jsx global>{`
        .pikachu-container {
          position: fixed;
          z-index: 99999;
          pointer-events: none;
          user-select: none;
        }
        
        .pikachu-clickable {
          pointer-events: auto;
          cursor: grab;
        }
        
        .pikachu-clickable:active {
          cursor: grabbing;
        }
        
        /* 像素皮卡丘样式 */
        .pixel-pikachu {
          width: 64px;
          height: 64px;
          image-rendering: pixelated;
          position: relative;
        }
        
        /* 动作动画 */
        .action-idle {
          animation: pikachu-idle 1.5s ease-in-out infinite;
        }
        
        .action-walk {
          animation: pikachu-walk 0.25s steps(2) infinite;
        }
        
        .action-jump {
          animation: pikachu-jump 0.4s cubic-bezier(0.36, 0, 0.66, -0.56) infinite;
        }
        
        .action-eat {
          animation: pikachu-eat 0.3s ease-in-out infinite;
        }
        
        .action-skill {
          animation: pikachu-skill 0.15s ease-in-out infinite;
        }
        
        .action-sleep {
          animation: pikachu-sleep 2s ease-in-out infinite;
        }
        
        .action-wave {
          animation: pikachu-wave 0.4s ease-in-out infinite;
        }
        
        .direction-left {
          transform: scaleX(-1);
        }
        
        @keyframes pikachu-idle {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-4px); }
        }
        
        @keyframes pikachu-walk {
          0% { transform: translateY(0) rotate(-3deg); }
          50% { transform: translateY(-2px) rotate(3deg); }
          100% { transform: translateY(0) rotate(-3deg); }
        }
        
        @keyframes pikachu-jump {
          0%, 100% { transform: translateY(0) scale(1, 1); }
          30% { transform: translateY(-24px) scale(0.95, 1.1); }
          50% { transform: translateY(-30px) scale(0.9, 1.15); }
          80% { transform: translateY(0) scale(1.1, 0.9); }
        }
        
        @keyframes pikachu-eat {
          0%, 100% { transform: scaleY(1); }
          50% { transform: scaleY(0.85); }
        }
        
        @keyframes pikachu-skill {
          0%, 100% { transform: scale(1); filter: brightness(1); }
          50% { transform: scale(1.15); filter: brightness(1.8) saturate(1.5); }
        }
        
        @keyframes pikachu-sleep {
          0%, 100% { transform: scale(1); opacity: 0.85; }
          50% { transform: scale(1.03); opacity: 1; }
        }
        
        @keyframes pikachu-wave {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(-10deg); }
          75% { transform: rotate(10deg); }
        }
        
        /* 心情效果 */
        .mood-happy {
          filter: saturate(1.2) brightness(1.05);
        }
        
        .mood-excited {
          filter: saturate(1.4) brightness(1.15);
          animation: pikachu-idle 0.8s ease-in-out infinite;
        }
        
        .mood-hungry {
          filter: saturate(0.9) brightness(0.95);
        }
        
        .mood-sad {
          filter: saturate(0.7) brightness(0.9);
        }
        
        /* 粒子动画 */
        .particle {
          position: fixed;
          pointer-events: none;
          animation: particle-rise 1s ease-out forwards;
          font-size: 16px;
          z-index: 99998;
        }
        
        @keyframes particle-rise {
          0% { opacity: 1; transform: translateY(0) scale(1); }
          100% { opacity: 0; transform: translateY(-50px) scale(1.5); }
        }
        
        /* 技能特效 */
        .skill-effect {
          position: fixed;
          pointer-events: none;
          z-index: 99997;
          font-size: 48px;
        }
        
        .effect-thunder {
          animation: thunder-strike 0.8s ease-out forwards;
        }
        
        .effect-thunderbolt {
          animation: thunderbolt-burst 1.2s ease-out forwards;
          font-size: 64px;
        }
        
        .effect-flash {
          animation: flash-zoom 0.6s ease-out forwards;
        }
        
        .effect-charm {
          animation: charm-pop 1s ease-out forwards;
          font-size: 36px;
        }
        
        .effect-lightning {
          animation: lightning-storm 1.5s ease-out forwards;
          font-size: 72px;
        }
        
        @keyframes thunder-strike {
          0% { opacity: 0; transform: translate(-50%, -50%) scale(0.3) rotate(-20deg); }
          30% { opacity: 1; transform: translate(-50%, -50%) scale(1.3) rotate(0deg); }
          60% { opacity: 0.8; transform: translate(-50%, -50%) scale(1.1) rotate(10deg); }
          100% { opacity: 0; transform: translate(-50%, -50%) scale(0.8) rotate(-10deg); }
        }
        
        @keyframes thunderbolt-burst {
          0% { opacity: 0; transform: translate(-50%, -50%) scale(0) rotate(0deg); }
          20% { opacity: 1; transform: translate(-50%, -50%) scale(1.5) rotate(45deg); }
          40% { transform: translate(-50%, -50%) scale(2) rotate(90deg); }
          60% { transform: translate(-50%, -50%) scale(2.5) rotate(135deg); }
          100% { opacity: 0; transform: translate(-50%, -50%) scale(3) rotate(180deg); }
        }
        
        @keyframes flash-zoom {
          0% { opacity: 1; transform: translate(-100%, -50%) scale(0.5); }
          50% { opacity: 1; transform: translate(-50%, -50%) scale(1.5); }
          100% { opacity: 0; transform: translate(0%, -50%) scale(2); }
        }
        
        @keyframes charm-pop {
          0% { opacity: 0; transform: translate(-50%, -50%) scale(0); }
          30% { opacity: 1; transform: translate(-50%, -50%) scale(1.5); }
          60% { transform: translate(-50%, -50%) scale(1.2); }
          100% { opacity: 0; transform: translate(-50%, -50%) scale(2); }
        }
        
        @keyframes lightning-storm {
          0% { opacity: 0; transform: translate(-50%, -100%) scale(0.5); }
          20% { opacity: 1; transform: translate(-50%, -80%) scale(1); }
          40% { transform: translate(-50%, -60%) scale(1.5); }
          60% { transform: translate(-50%, -40%) scale(2); }
          100% { opacity: 0; transform: translate(-50%, -20%) scale(3); }
        }
        
        /* 消息气泡 */
        .message-bubble {
          animation: bubble-pop 0.3s ease-out;
        }
        
        @keyframes bubble-pop {
          0% { opacity: 0; transform: translate(-50%, 10px) scale(0.8); }
          100% { opacity: 1; transform: translate(-50%, 0) scale(1); }
        }
        
        /* 菜单样式 */
        .pikachu-menu {
          animation: menu-slide 0.2s ease-out;
        }
        
        @keyframes menu-slide {
          0% { opacity: 0; transform: translateY(-10px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        
        /* 睡觉时的 Z */
        .sleep-z {
          position: absolute;
          top: -8px;
          right: -12px;
          font-size: 14px;
          animation: sleep-z-float 1.5s ease-in-out infinite;
        }
        
        @keyframes sleep-z-float {
          0%, 100% { opacity: 0.8; transform: translateY(0) scale(1); }
          50% { opacity: 1; transform: translateY(-8px) scale(1.2); }
        }
      `}</style>

      {/* 粒子 */}
      {particles.map(p => (
        <div 
          key={p.id} 
          className="particle"
          style={{ left: p.x, top: p.y }}
        >
          {p.emoji}
        </div>
      ))}

      {/* 技能特效 */}
      {effects.map(e => (
        <div
          key={e.id}
          className={`skill-effect effect-${e.type}`}
          style={{ left: e.x, top: e.y }}
        >
          {e.type === 'thunder' && '⚡'}
          {e.type === 'thunderbolt' && '💥'}
          {e.type === 'flash' && '✨⚡✨'}
          {e.type === 'charm' && '🥺💕'}
          {e.type === 'lightning' && '🌩️'}
        </div>
      ))}

      {/* 皮卡丘主体 */}
      <div
        ref={pikachuRef}
        className="pikachu-container"
        style={{
          left: state.position.x,
          top: state.position.y,
          transform: 'translate(-50%, -50%)',
        }}
        onMouseDown={handleMouseDown}
        onDoubleClick={handleDoubleClick}
        onContextMenu={handleContextMenu}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 消息气泡 */}
        {bubbleVisible && (
          <div className="message-bubble absolute -top-14 left-1/2 -translate-x-1/2 bg-white px-3 py-1.5 rounded-xl shadow-lg text-sm whitespace-nowrap border-2 border-yellow-300 font-medium">
            {message}
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 w-3 h-3 bg-white border-r-2 border-b-2 border-yellow-300 rotate-45" />
          </div>
        )}
        
        {/* 像素皮卡丘 - SVG绘制 */}
        <div 
          className={`pikachu-clickable pixel-pikachu action-${state.action} direction-${state.direction} mood-${state.mood}`}
        >
          <svg 
            viewBox="0 0 32 32" 
            width="64" 
            height="64"
            style={{ 
              imageRendering: 'pixelated',
              filter: state.action === 'skill' ? 'drop-shadow(0 0 8px #ffd700) drop-shadow(0 0 16px #ffa500)' : 'none'
            }}
          >
            {/* 皮卡丘身体 - 黄色 */}
            <rect x="10" y="12" width="12" height="14" fill="#FFDD00"/>
            {/* 头部 */}
            <rect x="8" y="6" width="16" height="12" fill="#FFDD00"/>
            {/* 左耳朵 */}
            <rect x="6" y="2" width="4" height="6" fill="#FFDD00"/>
            <rect x="6" y="0" width="2" height="2" fill="#1A1A1A"/>
            {/* 右耳朵 */}
            <rect x="22" y="2" width="4" height="6" fill="#FFDD00"/>
            <rect x="24" y="0" width="2" height="2" fill="#1A1A1A"/>
            {/* 脸颊红晕 */}
            <rect x="6" y="10" width="4" height="4" fill="#FF6666"/>
            <rect x="22" y="10" width="4" height="4" fill="#FF6666"/>
            
            {/* 眼睛 - 根据状态变化 */}
            {state.action === 'sleep' ? (
              <>
                {/* 睡觉时的眼睛 - 弯弯的线 */}
                <rect x="10" y="9" width="4" height="1" fill="#1A1A1A"/>
                <rect x="18" y="9" width="4" height="1" fill="#1A1A1A"/>
              </>
            ) : eyeState === 'closed' ? (
              <>
                <rect x="10" y="9" width="4" height="1" fill="#1A1A1A"/>
                <rect x="18" y="9" width="4" height="1" fill="#1A1A1A"/>
              </>
            ) : (
              <>
                {/* 正常眼睛 */}
                <rect x="10" y="8" width="4" height="4" fill="#1A1A1A"/>
                <rect x="18" y="8" width="4" height="4" fill="#1A1A1A"/>
                {/* 眼睛高光 */}
                <rect x="12" y="8" width="1" height="2" fill="#FFFFFF"/>
                <rect x="20" y="8" width="1" height="2" fill="#FFFFFF"/>
              </>
            )}
            
            {/* 鼻子 */}
            <rect x="15" y="12" width="2" height="2" fill="#1A1A1A"/>
            
            {/* 嘴巴 - 根据心情变化 */}
            {state.mood === 'happy' || state.mood === 'excited' ? (
              <>
                <rect x="13" y="14" width="1" height="1" fill="#1A1A1A"/>
                <rect x="14" y="15" width="4" height="1" fill="#1A1A1A"/>
                <rect x="18" y="14" width="1" height="1" fill="#1A1A1A"/>
              </>
            ) : state.mood === 'sad' ? (
              <>
                <rect x="13" y="16" width="1" height="1" fill="#1A1A1A"/>
                <rect x="14" y="15" width="4" height="1" fill="#1A1A1A"/>
                <rect x="18" y="16" width="1" height="1" fill="#1A1A1A"/>
              </>
            ) : (
              <>
                <rect x="14" y="15" width="4" height="1" fill="#1A1A1A"/>
              </>
            )}
            
            {/* 手臂 */}
            <rect x="6" y="14" width="4" height="6" fill="#FFDD00"/>
            <rect x="22" y="14" width="4" height="6" fill="#FFDD00"/>
            
            {/* 尾巴 - 闪电形状 */}
            <rect x="26" y="18" width="2" height="4" fill="#FFDD00"/>
            <rect x="28" y="16" width="2" height="4" fill="#FFDD00"/>
            <rect x="26" y="14" width="2" height="4" fill="#FFDD00"/>
            <rect x="24" y="16" width="2" height="4" fill="#FFDD00"/>
            <rect x="24" y="20" width="2" height="2" fill="#8B4513"/>
            
            {/* 脚 */}
            <rect x="10" y="26" width="4" height="4" fill="#FFDD00"/>
            <rect x="18" y="26" width="4" height="4" fill="#FFDD00"/>
          </svg>
          
          {/* 睡觉时的 Z */}
          {state.action === 'sleep' && (
            <div className="sleep-z">💤</div>
          )}
          
          {/* 等级徽章 */}
          <div className="absolute -bottom-1 -right-1 bg-gradient-to-r from-yellow-400 to-amber-500 text-xs font-bold px-1.5 py-0.5 rounded-md text-yellow-900 border border-yellow-600 shadow-sm">
            {state.level}
          </div>
          
          {/* 状态指示器 */}
          {state.hunger < 20 && (
            <div className="absolute -top-1 -left-1 text-xs animate-pulse">🍖</div>
          )}
          {state.happiness < 30 && (
            <div className="absolute -top-1 right-0 text-xs animate-pulse">💔</div>
          )}
        </div>
        
        {/* 状态条 - hover显示 */}
        <div className="absolute -bottom-20 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-sm px-3 py-2 rounded-lg shadow-lg text-xs opacity-0 hover:opacity-100 transition-opacity duration-200 w-36 border border-gray-100">
          {/* HP */}
          <div className="flex items-center gap-1.5 mb-1.5">
            <span className="w-4 text-center">❤️</span>
            <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-rose-400 to-red-500 transition-all duration-300"
                style={{ width: `${(state.hp / state.maxHp) * 100}%` }}
              />
            </div>
            <span className="w-8 text-right text-gray-500">{Math.floor(state.hp)}</span>
          </div>
          
          {/* 经验 */}
          <div className="flex items-center gap-1.5 mb-1.5">
            <span className="w-4 text-center">⭐</span>
            <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-sky-400 to-blue-500 transition-all duration-300"
                style={{ width: `${(state.exp / state.expToNext) * 100}%` }}
              />
            </div>
            <span className="w-8 text-right text-gray-500">{state.exp}/{state.expToNext}</span>
          </div>
          
          {/* 饥饿度 */}
          <div className="flex items-center gap-1.5 mb-1.5">
            <span className="w-4 text-center">🍖</span>
            <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-300"
                style={{ width: `${state.hunger}%` }}
              />
            </div>
            <span className="w-8 text-right text-gray-500">{Math.floor(state.hunger)}%</span>
          </div>
          
          {/* 心情 */}
          <div className="flex items-center gap-1.5">
            <span className="w-4 text-center">💖</span>
            <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-pink-400 to-rose-500 transition-all duration-300"
                style={{ width: `${state.happiness}%` }}
              />
            </div>
            <span className="w-8 text-right text-gray-500">{Math.floor(state.happiness)}%</span>
          </div>
        </div>
      </div>

      {/* 右键菜单 */}
      {showMenu && (
        <div 
          className="pikachu-menu fixed bg-white rounded-xl shadow-2xl border border-yellow-200 overflow-hidden z-[100000] min-w-[140px]"
          style={{
            left: Math.min(state.position.x + 50, window.innerWidth - 160),
            top: Math.min(state.position.y - 80, window.innerHeight - 280),
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="p-3 bg-gradient-to-r from-yellow-100 to-amber-100 border-b border-yellow-200">
            <div className="font-bold text-yellow-800 text-center">{state.name}</div>
            <div className="text-xs text-yellow-600 text-center">Lv.{state.level} · {state.mood === 'happy' ? '开心' : state.mood === 'excited' ? '兴奋' : state.mood === 'hungry' ? '饥饿' : state.mood === 'sad' ? '难过' : '普通'}</div>
          </div>
          
          <div className="py-1">
            <button 
              onClick={() => { setShowFoodMenu(true); setShowMenu(false); }}
              className="w-full px-4 py-2.5 text-left hover:bg-yellow-50 flex items-center gap-2.5 text-sm transition-colors"
            >
              <span>🍎</span>
              <span>喂食</span>
            </button>
            <button 
              onClick={() => { pet(); setShowMenu(false); }}
              className="w-full px-4 py-2.5 text-left hover:bg-yellow-50 flex items-center gap-2.5 text-sm transition-colors"
            >
              <span>💕</span>
              <span>抚摸</span>
            </button>
            <button 
              onClick={() => { setShowSkillMenu(true); setShowMenu(false); }}
              className="w-full px-4 py-2.5 text-left hover:bg-yellow-50 flex items-center gap-2.5 text-sm transition-colors"
            >
              <span>⚡</span>
              <span>技能</span>
            </button>
            <button 
              onClick={() => { performAction('jump'); setShowMenu(false); }}
              className="w-full px-4 py-2.5 text-left hover:bg-yellow-50 flex items-center gap-2.5 text-sm transition-colors"
            >
              <span>🦘</span>
              <span>跳跃</span>
            </button>
            <button 
              onClick={() => { 
                setState(prev => ({ ...prev, action: prev.action === 'sleep' ? 'idle' : 'sleep' }));
                setShowMenu(false);
              }}
              className="w-full px-4 py-2.5 text-left hover:bg-yellow-50 flex items-center gap-2.5 text-sm transition-colors"
            >
              <span>😴</span>
              <span>{state.action === 'sleep' ? '唤醒' : '睡觉'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 食物菜单 */}
      {showFoodMenu && (
        <div 
          className="pikachu-menu fixed bg-white rounded-xl shadow-2xl border border-yellow-200 overflow-hidden z-[100000] min-w-[150px]"
          style={{
            left: Math.min(state.position.x + 50, window.innerWidth - 170),
            top: Math.min(state.position.y - 60, window.innerHeight - 250),
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="p-3 bg-gradient-to-r from-orange-50 to-amber-50 border-b border-yellow-200">
            <div className="font-bold text-orange-700 text-center">🍽️ 选择食物</div>
          </div>
          
          <div className="py-1">
            {FOODS.map(food => (
              <button 
                key={food.name}
                onClick={() => feed(food)}
                className="w-full px-4 py-2.5 text-left hover:bg-yellow-50 flex items-center gap-2.5 text-sm transition-colors"
              >
                <span className="text-lg">{food.emoji}</span>
                <span className="flex-1">{food.name}</span>
                <span className="text-xs text-gray-400">+{food.hunger}🍖</span>
              </button>
            ))}
          </div>
          
          <div className="p-2 border-t border-gray-100">
            <button
              onClick={() => setShowFoodMenu(false)}
              className="w-full text-center text-sm text-gray-500 hover:text-gray-700 py-1"
            >
              返回
            </button>
          </div>
        </div>
      )}

      {/* 技能菜单 */}
      {showSkillMenu && (
        <div 
          className="pikachu-menu fixed bg-white rounded-xl shadow-2xl border border-yellow-200 overflow-hidden z-[100000] w-[180px]"
          style={{
            left: Math.min(state.position.x + 50, window.innerWidth - 200),
            top: Math.min(state.position.y - 80, window.innerHeight - 300),
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="p-3 bg-gradient-to-r from-yellow-100 to-amber-100 border-b border-yellow-200">
            <div className="font-bold text-yellow-800 text-center">⚡ 技能列表</div>
            <div className="text-xs text-yellow-600 text-center">Lv.{state.level}</div>
          </div>
          
          <div className="py-1 max-h-48 overflow-y-auto">
            {Object.values(skills).map(skill => {
              const now = Date.now();
              const cooldownRemaining = Math.max(0, skill.cooldown - (now - skill.lastUsed));
              const isReady = cooldownRemaining === 0;
              const isUnlocked = state.level >= skill.unlockLevel;
              
              return (
                <button
                  key={skill.name}
                  onClick={() => isUnlocked && isReady && useSkill(skill.name)}
                  disabled={!isUnlocked || !isReady}
                  className={`w-full px-3 py-2 text-left flex items-center gap-2 text-sm transition-colors ${
                    !isUnlocked 
                      ? 'opacity-40 cursor-not-allowed bg-gray-50' 
                      : !isReady 
                        ? 'opacity-60 cursor-not-allowed bg-gray-50'
                        : 'hover:bg-yellow-50 cursor-pointer'
                  }`}
                >
                  <span className="text-lg">{skill.emoji}</span>
                  <div className="flex-1">
                    <div className="font-medium">{skill.name}</div>
                    {!isUnlocked && (
                      <div className="text-xs text-gray-400">Lv.{skill.unlockLevel}解锁</div>
                    )}
                    {isUnlocked && !isReady && (
                      <div className="text-xs text-gray-400">{Math.ceil(cooldownRemaining / 1000)}秒</div>
                    )}
                  </div>
                  {isUnlocked && isReady && (
                    <span className="text-green-500 text-xs">✓</span>
                  )}
                </button>
              );
            })}
          </div>
          
          <div className="p-2 border-t border-gray-100">
            <button
              onClick={() => setShowSkillMenu(false)}
              className="w-full text-center text-sm text-gray-500 hover:text-gray-700 py-1"
            >
              关闭
            </button>
          </div>
        </div>
      )}
    </>
  );
}
