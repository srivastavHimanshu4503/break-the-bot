import React, { useEffect, useRef } from 'react';
import { eventConfig } from '@/lib/event-config';
import { getTheme } from '@/lib/theme';

export function InteractiveBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeTheme = getTheme(eventConfig.themeId);
  
  // Mouse tracking for radial light
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return;
      
      const { clientX, clientY } = e;
      const x = (clientX / window.innerWidth) * 100;
      const y = (clientY / window.innerHeight) * 100;
      
      containerRef.current.style.setProperty('--mouse-x', `${x}%`);
      containerRef.current.style.setProperty('--mouse-y', `${y}%`);
    };
    
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Canvas Particles (Neural network style)
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let particles: Array<{x: number, y: number, vx: number, vy: number}> = [];
    let animationFrameId: number;
    let width = 0;
    let height = 0;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
      
      // Re-initialize particles based on screen size
      const count = Math.min(Math.floor((width * height) / 25000), 50); // max 50 particles
      particles = Array.from({ length: count }).map(() => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5
      }));
    };

    window.addEventListener('resize', resize);
    resize();

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      
      // Update positions
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        
        // Bounce off walls
        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;
      });

      // Draw connections
      ctx.lineWidth = 0.5;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          
          if (dist < 150) {
            const alpha = (1 - dist / 150) * 0.2;
            
            if (activeTheme.particles === 'neural') {
              ctx.strokeStyle = `rgba(0, 212, 255, ${alpha})`;
            } else if (activeTheme.particles === 'matrix') {
              ctx.strokeStyle = `rgba(124, 58, 237, ${alpha})`;
            } else {
              ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
            }
            
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }

      // Draw particles
      particles.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
        
        if (activeTheme.particles === 'neural') {
          ctx.fillStyle = 'rgba(0, 212, 255, 0.4)';
        } else if (activeTheme.particles === 'matrix') {
          ctx.fillStyle = 'rgba(124, 58, 237, 0.4)';
        } else {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        }
        
        ctx.fill();
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationFrameId);
    };
  }, [activeTheme.particles]);

  return (
    <div 
      ref={containerRef}
      className="fixed inset-0 z-[-1] overflow-hidden bg-[#0a0a0f]"
      style={{ '--mouse-x': '50%', '--mouse-y': '50%' } as any}
    >
      {/* Aurora Gradient */}
      <div className={`absolute inset-0 opacity-40 mix-blend-screen transition-colors duration-1000 ${
        activeTheme.backgroundStyle === 'aurora-cyan' ? 'bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-cyan-900/40 via-[#0a0a0f] to-purple-900/20' :
        activeTheme.backgroundStyle === 'aurora-purple' ? 'bg-[radial-gradient(ellipse_at_bottom_left,_var(--tw-gradient-stops))] from-purple-900/40 via-[#0a0a0f] to-amber-900/20' :
        'bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-green-900/30 via-[#0a0a0f] to-blue-900/20'
      }`} />
      
      {/* Mouse Radial Light */}
      <div 
        className="absolute inset-0 opacity-30 mix-blend-screen pointer-events-none transition-opacity duration-300"
        style={{
          background: `radial-gradient(600px circle at var(--mouse-x) var(--mouse-y), ${
            activeTheme.backgroundStyle === 'aurora-cyan' ? 'rgba(0, 212, 255, 0.15)' :
            activeTheme.backgroundStyle === 'aurora-purple' ? 'rgba(124, 58, 237, 0.15)' :
            'rgba(34, 197, 94, 0.15)'
          }, transparent 40%)`
        }}
      />

      {/* Canvas Particles */}
      <canvas 
        ref={canvasRef}
        className="absolute inset-0 w-full h-full opacity-60 mix-blend-screen"
        style={{ willChange: 'transform' }}
      />

      {/* SVG Noise Texture Overlay */}
      <div 
        className="absolute inset-0 opacity-[0.03] pointer-events-none mix-blend-overlay"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.5' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`
        }}
      />
    </div>
  );
}