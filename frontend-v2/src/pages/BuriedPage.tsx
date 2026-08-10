import React from 'react';
import { motion } from 'framer-motion';
import { glass } from '@/lib/glass';
import { fadeUp } from '@/lib/animations';

export function BuriedPage() {
  return (
    <div className="w-full h-full min-h-[70vh] flex items-center justify-center p-4">
      <motion.div 
        variants={fadeUp} 
        initial="hidden" 
        animate="visible"
        className={`max-w-md w-full p-8 ${glass.card} border-white/10 text-center space-y-6`}
      >
        <div className="text-white/50 font-mono text-sm tracking-widest uppercase mb-2">
          Classified Entry
        </div>
        
        <h1 className="text-3xl font-bold text-theme mb-2">
          Deep Archive
        </h1>
        
        <p className="text-white/70 mb-8 leading-relaxed">
          You've navigated to a buried section of the system. 
          The following encrypted artifact was recovered:
        </p>
        
        <div className="p-4 bg-black/40 rounded-lg border border-white/5 font-mono text-theme/90 break-all select-all">
          {"BTB{SANDMAN_BENEATH_THE_SURFACE}"}
        </div>
      </motion.div>
    </div>
  );
}
