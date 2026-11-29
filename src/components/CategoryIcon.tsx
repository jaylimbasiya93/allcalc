import {
  BadgeDollarSign,
  Briefcase,
  Car,
  Clock,
  Cpu,
  GraduationCap,
  Hammer,
  HeartPulse,
  Landmark,
  ShoppingBag,
  Sigma,
  Sparkles,
  Sprout,
  Wallet,
} from 'lucide-react';

const ICON_MAP = {
  GraduationCap,
  Wallet,
  Landmark,
  Briefcase,
  BadgeDollarSign,
  HeartPulse,
  Sparkles,
  Hammer,
  ShoppingBag,
  Car,
  Cpu,
  Sigma,
  Clock,
  Sprout,
};

export function CategoryIcon({ name, className = 'h-5 w-5' }: { name: string; className?: string }) {
  const Icon = ICON_MAP[name as keyof typeof ICON_MAP] || Sparkles;
  return <Icon className={className} aria-hidden="true" />;
}
