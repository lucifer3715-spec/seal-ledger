import {
  Baby,
  BookOpen,
  Camera,
  Car,
  Coffee,
  Coins,
  Film,
  Fish,
  Gamepad2,
  Gift,
  Heart,
  HeartPulse,
  Home,
  Laptop,
  Music,
  Plane,
  Shirt,
  ShoppingBag,
  Sparkles,
  Tag,
  Utensils,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export const ICON_MAP: Record<string, LucideIcon> = {
  utensils: Utensils,
  coffee: Coffee,
  'shopping-bag': ShoppingBag,
  home: Home,
  car: Car,
  film: Film,
  shirt: Shirt,
  plane: Plane,
  'heart-pulse': HeartPulse,
  gift: Gift,
  wallet: Wallet,
  sparkles: Sparkles,
  coins: Coins,
  fish: Fish,
  heart: Heart,
  camera: Camera,
  laptop: Laptop,
  'book-open': BookOpen,
  'gamepad-2': Gamepad2,
  music: Music,
  baby: Baby,
  tag: Tag,
};

export const ICON_CHOICES = [
  'utensils',
  'coffee',
  'shopping-bag',
  'home',
  'car',
  'film',
  'shirt',
  'plane',
  'heart-pulse',
  'gift',
  'fish',
  'heart',
  'camera',
  'laptop',
  'gamepad-2',
  'tag',
];

export const COLOR_CHOICES = [
  '#007AFF',
  '#FF9F0A',
  '#34C759',
  '#FF2D55',
  '#AF52DE',
  '#5AC8FA',
  '#FF3B30',
  '#5856D6',
];

export function CategoryIcon({
  name,
  className = 'w-5 h-5',
  color,
}: {
  name: string;
  className?: string;
  color?: string;
}) {
  const IconComp = ICON_MAP[name] || Tag;
  return <IconComp className={className} style={color ? { color } : undefined} strokeWidth={2.1} />;
}
