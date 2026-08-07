import React, { useEffect, useState } from 'react';
import { useLocation, useParams } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Target, Info, Shield, ArrowRight, ArrowLeft } from 'lucide-react';
import { api } from '@/lib/api';
import { glass } from '@/lib/glass';
import { eventConfig } from '@/lib/event-config';

import intro1 from '@/assets/nexus-incident/event-intro-1.png';
import intro2 from '@/assets/nexus-incident/event-intro-2.png';
import intro3 from '@/assets/nexus-incident/event-intro-3.png';
import intro4 from '@/assets/nexus-incident/event-intro-4.png';

const slides = [
  {
    id: 1,
    title: 'A New Threat',
    description: 'The Nexus Incident has escalated. Our primary firewalls have been breached and critical systems are compromised.',
    icon: <Target className="text-theme" size={24} />,
    image: intro1,
  },
  {
    id: 2,
    title: 'Analyze and Defend',
    description: 'Your mission is to infiltrate the corrupted subnetworks, analyze the anomalies, and restore order before the damage is irreversible.',
    icon: <Shield className="text-theme" size={24} />,
    image: intro2,
  },
  {
    id: 3,
    title: 'Extract Intel',
    description: 'Secure any leaked flags and intelligence scattered across the nodes. Your expertise is our only hope.',
    icon: <Info className="text-theme" size={24} />,
    image: intro3,
  },
  {
    id: 4,
    title: 'Ready for Deployment',
    description: 'Agent, the network awaits. Engage when ready and do not let your guard down.',
    icon: <ChevronRight className="text-theme" size={24} />,
    image: intro4,
  }
];

export function EventProloguePage() {
  const [, setLocation] = useLocation();
  const params = useParams();
  const eventId = params.id;
  const queryClient = useQueryClient();
  const [currentSlide, setCurrentSlide] = useState(0);

  const eventQuery = useQuery({ queryKey: ['event'], queryFn: api.event });
  const event = eventQuery.data;

  const enterEventMutation = useMutation({
    mutationFn: api.enterEvent,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['progress'] });
      void queryClient.invalidateQueries({ queryKey: ['tiers'] });
      void queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
      setLocation('/tier/1');
    },
  });

  const handleBeginMission = () => {
    if (eventId) {
      localStorage.setItem(`prologue_completed_${eventId}`, 'true');
    }
    enterEventMutation.mutate();
  };

  const nextSlide = () => {
    if (currentSlide < slides.length - 1) {
      setCurrentSlide((prev) => prev + 1);
    }
  };

  const prevSlide = () => {
    if (currentSlide > 0) {
      setCurrentSlide((prev) => prev - 1);
    }
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') nextSlide();
      if (e.key === 'ArrowLeft') prevSlide();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentSlide]);

  // Autoplay
  useEffect(() => {
    if (currentSlide === slides.length - 1) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev < slides.length - 1 ? prev + 1 : prev));
    }, 5000);
    return () => clearInterval(timer);
  }, [currentSlide]);

  if (eventQuery.isLoading) {
    return <div className="text-center text-white/40 font-mono mt-20">INITIALIZING_PROLOGUE...</div>;
  }

  const isLastSlide = currentSlide === slides.length - 1;

  return (
    <div className="h-full w-full max-w-7xl mx-auto flex flex-col p-4 md:p-8 space-y-6" style={{ minHeight: 'calc(100vh - 80px)' }}>
      
      {/* Top Header / Subtle Skip */}
      <div className="flex justify-between items-center px-2">
        <div className="flex items-center gap-2">
          <span className={`px-3 py-1 rounded-sm font-mono text-xs tracking-wider ${glass.badge.live}`}>
            {eventConfig.story.prologueTitle}
          </span>
          <span className="font-mono text-xs text-white/50">{event?.name || eventConfig.story.title}</span>
        </div>
        <button
          onClick={handleBeginMission}
          className="text-xs font-mono text-white/40 hover:text-white transition-colors uppercase tracking-widest"
        >
          [ Skip Intro ]
        </button>
      </div>

      {/* Main Cinematic Container */}
      <div className={`relative flex-1 rounded-2xl overflow-hidden border border-white/10 shadow-2xl bg-[#0a0a0c] min-h-[500px]`}>
        <AnimatePresence mode="wait">
          <motion.div
            key={currentSlide}
            initial={{ opacity: 0, scale: 1.05, filter: 'blur(10px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, filter: 'blur(5px)' }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="absolute inset-0 z-0"
          >
            {/* Background blurred image to fill space seamlessly */}
            <img 
              src={slides[currentSlide].image} 
              alt="" 
              className="absolute inset-0 w-full h-full object-cover opacity-20 blur-3xl scale-110 pointer-events-none" 
            />
            
            {/* Main composition, properly contained */}
            <img 
              src={slides[currentSlide].image} 
              alt={slides[currentSlide].title} 
              className="absolute inset-0 w-full h-full object-contain opacity-95 drop-shadow-2xl" 
            />
            
            {/* Cinematic Gradients for text readability */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0c] via-[#0a0a0c]/60 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0c]/90 via-[#0a0a0c]/30 to-transparent" />
          </motion.div>
        </AnimatePresence>

        {/* Slide Content Layer */}
        <div className="absolute inset-0 z-10 flex flex-col justify-end p-8 md:p-16 pointer-events-none">
          <div className="max-w-2xl">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentSlide}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.5, delay: 0.2 }}
              >
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center backdrop-blur-md border border-white/20">
                    {slides[currentSlide].icon}
                  </div>
                  <h2 className="text-3xl md:text-5xl font-bold font-mono text-white tracking-tight drop-shadow-lg">
                    {slides[currentSlide].title}
                  </h2>
                </div>
                <p className="text-lg md:text-xl text-white/80 leading-relaxed drop-shadow-md">
                  {slides[currentSlide].description}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Controls & Progress */}
          <div className="mt-12 flex flex-col md:flex-row md:items-center justify-between gap-8 border-t border-white/10 pt-8 pointer-events-auto">
            
            {/* Progress Dots */}
            <div className="flex gap-3">
              {slides.map((_, idx) => (
                <div 
                  key={idx}
                  className={`h-1.5 rounded-full transition-all duration-500 ${idx === currentSlide ? 'w-12 bg-theme shadow-[0_0_15px_rgba(var(--theme-accent-color),0.5)]' : 'w-4 bg-white/20'}`}
                />
              ))}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-4">
              <button
                onClick={prevSlide}
                disabled={currentSlide === 0}
                className="px-5 py-4 bg-white/5 hover:bg-white/10 backdrop-blur-md text-white rounded-lg transition-colors font-medium border border-white/10 disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-2"
              >
                <ArrowLeft size={20} />
                <span className="hidden sm:inline">PREVIOUS</span>
              </button>

              {isLastSlide ? (
                <motion.button
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  onClick={handleBeginMission}
                  disabled={enterEventMutation.isPending}
                  className="px-8 py-4 bg-theme hover:bg-theme/[0.8] text-white rounded-lg transition-colors font-bold text-lg disabled:opacity-50 flex items-center gap-3 shadow-[0_0_30px_rgba(var(--theme-accent-color),0.3)]"
                >
                  {enterEventMutation.isPending ? 'DEPLOYING...' : 'BEGIN MISSION'}
                  <ChevronRight size={24} />
                </motion.button>
              ) : (
                <button
                  onClick={nextSlide}
                  className="px-8 py-4 bg-white/10 hover:bg-white/20 backdrop-blur-md text-white rounded-lg transition-colors font-medium border border-white/20 flex items-center gap-3"
                >
                  NEXT
                  <ArrowRight size={20} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

