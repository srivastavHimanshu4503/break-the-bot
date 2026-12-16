import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, AlertTriangle } from 'lucide-react';
import { glass } from '@/lib/glass';
import { useEscapeKey } from '@/hooks/useEscapeKey';

export interface ConfirmDialogProps {
  isOpen: boolean;
  title?: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
}

export function ConfirmDialog({
  isOpen,
  title = "Confirm Action",
  message,
  onConfirm,
  onCancel,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  isDestructive = false
}: ConfirmDialogProps) {
  // Escape cancels, like the Cancel button and the close icon.
  useEscapeKey(isOpen, onCancel);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
          initial={{ opacity: 0 }} 
          animate={{ opacity: 1 }} 
          exit={{ opacity: 0 }} 
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        >
          <motion.div 
            initial={{ scale: 0.95, y: 20 }} 
            animate={{ scale: 1, y: 0 }} 
            exit={{ scale: 0.95, y: 20 }} 
            className={`w-full max-w-md p-8 ${glass.card} bg-[#0d0d14]`}
          >
            <div className="flex items-start gap-4">
              <div className={`p-3 rounded-full ${isDestructive ? 'bg-red-500/10 text-red-500' : 'bg-theme/10 text-theme'}`}>
                <AlertTriangle size={24} />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-xl font-bold text-white">{title}</h2>
                  <button onClick={onCancel} className="text-white/40 hover:text-white transition-colors">
                    <X size={20} />
                  </button>
                </div>
                <p className="text-white/70 mb-8">{message}</p>
                
                <div className="flex justify-end gap-3">
                  <button 
                    onClick={onCancel} 
                    className="px-4 py-2 text-white/60 hover:text-white transition-colors"
                  >
                    {cancelLabel}
                  </button>
                  <button 
                    onClick={() => {
                      onConfirm();
                    }} 
                    className={`px-6 py-2 rounded-lg font-medium transition-colors ${
                      isDestructive 
                        ? 'bg-red-500 hover:bg-red-600 text-white' 
                        : 'bg-theme hover:bg-theme/80 text-white'
                    }`}
                  >
                    {confirmLabel}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
