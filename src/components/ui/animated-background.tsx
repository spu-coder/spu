import { useEffect, useState, useMemo } from 'react';
import { useThemeStore } from '@/stores/themeStore';

interface MousePosition {
  x: number;
  y: number;
}

export function AnimatedBackground() {
  const [mousePos, setMousePos] = useState<MousePosition>({ x: 50, y: 50 });
  const [trailPos, setTrailPos] = useState<MousePosition>({ x: 50, y: 50 });
  const [slowTrailPos, setSlowTrailPos] = useState<MousePosition>({ x: 50, y: 50 });
  const { theme } = useThemeStore();
  const isDark = theme === 'dark';

  // Generate random star positions - 70 stars
  const stars = useMemo(() => 
    [...Array(70)].map(() => ({
      left: Math.random() * 100,
      top: Math.random() * 100,
      size: 1 + Math.random() * 2,
      delay: Math.random() * 8,
      duration: 3 + Math.random() * 4,
    })), []
  );


  // Mouse tracking
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth) * 100;
      const y = (e.clientY / window.innerHeight) * 100;
      setMousePos({ x, y });
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Smooth trail animations using requestAnimationFrame
  useEffect(() => {
    let animationId: number;
    
    const animate = () => {
      setTrailPos(prev => ({
        x: prev.x + (mousePos.x - prev.x) * 0.12,
        y: prev.y + (mousePos.y - prev.y) * 0.12,
      }));
      setSlowTrailPos(prev => ({
        x: prev.x + (mousePos.x - prev.x) * 0.04,
        y: prev.y + (mousePos.y - prev.y) * 0.04,
      }));
      animationId = requestAnimationFrame(animate);
    };
    
    animationId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationId);
  }, [mousePos]);

  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
      {/* Base gradient - Using semantic colors */}
      <div className="absolute inset-0 bg-background" />
      
      {/* Corner glows - Dark mode - SLOW FLOATING */}
      <div 
        className={`absolute -top-32 -left-32 w-[600px] h-[600px] rounded-full blur-[120px] ${isDark ? 'block' : 'hidden'}`}
        style={{ 
          background: 'linear-gradient(to bottom right, hsl(243 75% 50% / 0.4), hsl(271 81% 56% / 0.3))',
          animation: 'slowFloat 25s ease-in-out infinite' 
        }} 
      />
      <div 
        className={`absolute -bottom-32 -right-32 w-[600px] h-[600px] rounded-full blur-[120px] ${isDark ? 'block' : 'hidden'}`}
        style={{ 
          background: 'linear-gradient(to bottom right, hsl(271 81% 56% / 0.4), hsl(330 70% 50% / 0.3))',
          animation: 'slowFloat 30s ease-in-out infinite reverse' 
        }} 
      />
      <div 
        className={`absolute top-1/3 -right-20 w-[400px] h-[400px] rounded-full blur-[100px] ${isDark ? 'block' : 'hidden'}`}
        style={{ 
          background: 'linear-gradient(to bottom right, hsl(187 80% 55% / 0.25), hsl(243 75% 50% / 0.2))',
          animation: 'slowFloat 28s ease-in-out infinite 2s' 
        }} 
      />

      {/* Corner glows - Light mode - SLOW FLOATING */}
      <div 
        className={`absolute -top-32 -left-32 w-[600px] h-[600px] rounded-full blur-[120px] ${isDark ? 'hidden' : 'block'}`}
        style={{ 
          background: 'linear-gradient(to bottom right, hsl(243 75% 59% / 0.25), hsl(271 81% 56% / 0.2))',
          animation: 'slowFloat 25s ease-in-out infinite' 
        }} 
      />
      <div 
        className={`absolute -bottom-32 -right-32 w-[600px] h-[600px] rounded-full blur-[120px] ${isDark ? 'hidden' : 'block'}`}
        style={{ 
          background: 'linear-gradient(to bottom right, hsl(271 81% 56% / 0.25), hsl(330 70% 50% / 0.2))',
          animation: 'slowFloat 30s ease-in-out infinite reverse' 
        }} 
      />
      <div 
        className={`absolute top-1/3 -right-20 w-[400px] h-[400px] rounded-full blur-[100px] ${isDark ? 'hidden' : 'block'}`}
        style={{ 
          background: 'linear-gradient(to bottom right, hsl(172 66% 50% / 0.2), hsl(243 75% 59% / 0.15))',
          animation: 'slowFloat 28s ease-in-out infinite 2s' 
        }} 
      />

      {/* Stars */}
      {stars.map((star, i) => (
        <div
          key={i}
          className="absolute rounded-full"
          style={{
            left: `${star.left}%`,
            top: `${star.top}%`,
            width: `${star.size}px`,
            height: `${star.size}px`,
            background: isDark ? 'hsl(210 40% 98%)' : 'hsl(243 75% 59% / 0.5)',
            animation: `twinkle ${star.duration}s ease-in-out infinite ${star.delay}s`,
          }}
        />
      ))}


      {/* Mouse tracking spotlight - Primary - Dark mode */}
      <div
        className="absolute w-[300px] h-[300px] rounded-full dark:block hidden pointer-events-none"
        style={{
          left: `${mousePos.x}%`,
          top: `${mousePos.y}%`,
          transform: 'translate(-50%, -50%)',
          background: 'radial-gradient(circle, rgba(168, 85, 247, 0.5) 0%, rgba(236, 72, 153, 0.3) 40%, transparent 70%)',
          filter: 'blur(30px)',
        }}
      />
      {/* Mouse tracking spotlight - Primary - Light mode (lighter) */}
      <div
        className="absolute w-[200px] h-[200px] rounded-full dark:hidden block pointer-events-none"
        style={{
          left: `${mousePos.x}%`,
          top: `${mousePos.y}%`,
          transform: 'translate(-50%, -50%)',
          background: 'radial-gradient(circle, rgba(168, 85, 247, 0.15) 0%, rgba(236, 72, 153, 0.1) 40%, transparent 70%)',
          filter: 'blur(40px)',
        }}
      />

      {/* Mouse tracking trail - Secondary - Dark mode */}
      <div
        className="absolute w-[250px] h-[250px] rounded-full dark:block hidden pointer-events-none"
        style={{
          left: `${trailPos.x}%`,
          top: `${trailPos.y}%`,
          transform: 'translate(-50%, -50%)',
          background: 'radial-gradient(circle, rgba(34, 211, 238, 0.4) 0%, rgba(59, 130, 246, 0.25) 50%, transparent 70%)',
          filter: 'blur(35px)',
        }}
      />
      {/* Mouse tracking trail - Secondary - Light mode (lighter) */}
      <div
        className="absolute w-[180px] h-[180px] rounded-full dark:hidden block pointer-events-none"
        style={{
          left: `${trailPos.x}%`,
          top: `${trailPos.y}%`,
          transform: 'translate(-50%, -50%)',
          background: 'radial-gradient(circle, rgba(34, 211, 238, 0.2) 0%, rgba(59, 130, 246, 0.15) 50%, transparent 70%)',
          filter: 'blur(40px)',
        }}
      />
      
      {/* Slow mouse trail - Tertiary - Dark mode */}
      <div
        className="absolute w-[200px] h-[200px] rounded-full dark:block hidden pointer-events-none"
        style={{
          left: `${slowTrailPos.x}%`,
          top: `${slowTrailPos.y}%`,
          transform: 'translate(-50%, -50%)',
          background: 'radial-gradient(circle, rgba(139, 92, 246, 0.2) 0%, rgba(168, 85, 247, 0.1) 50%, transparent 70%)',
          filter: 'blur(50px)',
        }}
      />
      {/* Slow mouse trail - Tertiary - Light mode (lighter) */}
      <div
        className="absolute w-[150px] h-[150px] rounded-full dark:hidden block pointer-events-none"
        style={{
          left: `${slowTrailPos.x}%`,
          top: `${slowTrailPos.y}%`,
          transform: 'translate(-50%, -50%)',
          background: 'radial-gradient(circle, rgba(139, 92, 246, 0.1) 0%, rgba(168, 85, 247, 0.05) 50%, transparent 70%)',
          filter: 'blur(50px)',
        }}
      />

      <style>{`
        @keyframes slowFloat {
          0%, 100% { transform: translate(0, 0) scale(1); }
          25% { transform: translate(30px, -30px) scale(1.1); }
          50% { transform: translate(-20px, 20px) scale(0.9); }
          75% { transform: translate(20px, 30px) scale(1.05); }
        }
        @keyframes twinkle {
          0%, 100% { opacity: 0.3; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.2); }
        }
      `}</style>
    </div>
  );
}
