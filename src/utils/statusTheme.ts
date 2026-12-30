import { PrimaryStatus } from '../types/hltb';

export const STATUS_COLORS: Record<
  PrimaryStatus,
  { text: string; bar: string; hex: string; label: string }
> = {
  Completed: {
    text: 'text-emerald-400',
    bar: 'bg-emerald-500',
    hex: '#22C55E',
    label: 'Completed',
  },
  Playing: {
    text: 'text-sky-400',
    bar: 'bg-sky-400',
    hex: '#38BDF8',
    label: 'Playing',
  },
  Paused: {
    text: 'text-amber-400',
    bar: 'bg-amber-500',
    hex: '#F59E0B',
    label: 'Paused',
  },
  Backlog: {
    text: 'text-indigo-300',
    bar: 'bg-indigo-400',
    hex: '#818CF8',
    label: 'Backlog',
  },
  Retired: {
    text: 'text-rose-400',
    bar: 'bg-rose-500',
    hex: '#F43F5E',
    label: 'Retired',
  },
  Unsure: {
    text: 'text-slate-400',
    bar: 'bg-slate-500',
    hex: '#64748B',
    label: 'Unsure',
  },
};
