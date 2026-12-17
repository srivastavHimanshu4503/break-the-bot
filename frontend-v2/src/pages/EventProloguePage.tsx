import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useParams } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, ArrowRight, ArrowLeft } from 'lucide-react';
import { api } from '@/lib/api';
import { glass } from '@/lib/glass';
import { useEventConfig } from '@/lib/experience-context';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';


export function EventProloguePage() {
  const eventConfig = useEventConfig();
  // With reduced motion, slides cross-fade instead of zooming in from a blur.
  const reduced = usePrefersReducedMotion();
  // The event's own slides when it uploaded some, otherwise the base pack's (ADR-0014).
  const slides = eventConfig.prologueSlides;
  const lastSlide = slides.length - 1;
  const [, setLocation] = useLocation();
  const params = useParams();
  const eventId = params.id;
  const queryClient = useQueryClient();
  const [selectedSlide, setCurrentSlide] = useState(0);
  // An admin may remove slides while this page is open; never point past the last one.
  const currentSlide = Math.min(selectedSlide, lastSlide);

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

  const { mutate: enterEvent, isPending: isEntering } = enterEventMutation;

  const handleBeginMission = useCallback(() => {
    if (eventId) {
      localStorage.setItem(`prologue_completed_${eventId}`, 'true');
    }
    enterEvent();
  }, [eventId, enterEvent]);

  const nextSlide = useCallback(() => {
    setCurrentSlide((prev) => Math.min(prev + 1, lastSlide));
  }, [lastSlide]);

  const prevSlide = useCallback(() => {
    setCurrentSlide((prev) => Math.max(prev - 1, 0));
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') nextSlide();
      if (e.key === 'ArrowLeft') prevSlide();
      if (e.key === 'Enter' && currentSlide === lastSlide && !isEntering) {
        handleBeginMission();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentSlide, lastSlide, isEntering, nextSlide, prevSlide, handleBeginMission]);

  if (eventQuery.isLoading) {
    return <div className="text-center text-white/40 font-mono mt-20">INITIALIZING_PROLOGUE...</div>;
  }

  const isLastSlide = currentSlide === lastSlide;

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
      <div className={`relative w-full my-auto rounded-2xl overflow-hidden border border-white/10 shadow-2xl bg-[#0a0a0c]`}>
        {/* Invisible spacer to maintain perfect aspect ratio based on the image itself */}
        <img 
          src={slides[0].image} 
          alt="" 
          className="w-full h-auto opacity-0 pointer-events-none block" 
        />
        <AnimatePresence mode="wait">
          <motion.div
            key={currentSlide}
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.05, filter: 'blur(10px)' }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, filter: 'blur(0px)' }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, filter: 'blur(5px)' }}
            transition={{ duration: reduced ? 0.2 : 0.8, ease: "easeOut" }}
            className="absolute inset-0 z-0"
          >
            {/* Blurred background fallback to fill the gaps cinematically */}
            <img 
              src={slides[currentSlide].image} 
              alt="" 
              className="absolute inset-0 w-full h-full object-cover opacity-30 blur-3xl scale-110 pointer-events-none" 
            />
            
            {/* Main image properly contained so text isn't cut off */}
            <img 
              src={slides[currentSlide].image} 
              alt={slides[currentSlide].title} 
              className="relative w-full h-full object-contain drop-shadow-2xl z-10" 
            />
          </motion.div>
        </AnimatePresence>

        {/* Slide Content Layer */}
        <div className="absolute inset-0 z-10 flex flex-col justify-end p-8 md:p-16 pointer-events-none">
          {/* Controls & Progress */}
          <div className="mt-auto flex flex-col md:flex-row md:items-center justify-between gap-8 pointer-events-auto">
            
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
                  disabled={isEntering}
                  className="px-8 py-4 bg-theme hover:bg-theme/[0.8] text-white rounded-lg transition-colors font-bold text-lg disabled:opacity-50 flex items-center gap-3 shadow-[0_0_30px_rgba(var(--theme-accent-color),0.3)]"
                >
                  {isEntering ? 'DEPLOYING...' : 'BEGIN MISSION'}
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

