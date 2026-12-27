import type { ComponentType } from 'react';
import {
  Home, ShoppingCart, Car, Zap, UtensilsCrossed, Tv,
  Heart, TrendingUp, MoreHorizontal, PiggyBank,
  CreditCard, Coffee, BookOpen, Music, Briefcase,
  Gift, Plane, Dumbbell, ShoppingBag, Baby,
  Users, Banknote, ArrowLeftRight,
  type LucideProps,
} from 'lucide-react';

export const ICON_MAP: Record<string, ComponentType<LucideProps>> = {
  Home, ShoppingCart, Car, Zap, UtensilsCrossed, Tv,
  Heart, TrendingUp, MoreHorizontal, PiggyBank,
  CreditCard, Coffee, BookOpen, Music, Briefcase,
  Gift, Plane, Dumbbell, ShoppingBag, Baby,
  Users, Banknote, ArrowLeftRight,
};

export const SUPPORTED_ICONS = Object.keys(ICON_MAP);
