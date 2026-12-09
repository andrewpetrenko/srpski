import React from 'react';
import { Footprints, Gem, Flame, BookOpen, Library, Type, RotateCcw, Trophy, Zap, Coins, Moon, Award, Lock, MapPin, ShieldCheck, NotebookPen } from 'lucide-react';
import { cx } from './ui.jsx';

const ICONS = { Footprints, Gem, Flame, BookOpen, Library, Type, RotateCcw, Trophy, Zap, Coins, Moon, MapPin, ShieldCheck, NotebookPen };
export const ACH_BG = {
  accent: 'bg-accent [--sh:#1E4FA8]', violet: 'bg-violet [--sh:#22263A]', flame: 'bg-flame [--sh:#9E3F2B]',
  err: 'bg-err [--sh:#9E3F2B]', ok: 'bg-ok [--sh:#2F6B3D]', gold: 'bg-gold [--sh:#B9831A]',
};

export function AchIcon({ a, got = true, size = 56 }) {
  const Icon = ICONS[a.icon] || Award;
  return (
    <span className={cx('btn3d rounded-2xl flex items-center justify-center shrink-0', got ? cx(ACH_BG[a.color], 'text-white') : 'bg-line text-faint [--sh:rgb(var(--line2))]')} style={{ width: size, height: size }}>
      {got ? <Icon size={size * 0.46} strokeWidth={2.6} /> : <Lock size={size * 0.36} strokeWidth={2.6} />}
    </span>
  );
}
