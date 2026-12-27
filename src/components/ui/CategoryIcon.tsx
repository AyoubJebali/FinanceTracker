import { MoreHorizontal } from 'lucide-react';
import { ICON_MAP } from './categoryIcons';

interface Props {
  iconName: string;
  color: string;
  size?: number;
}

export function CategoryIcon({ iconName, color, size = 16 }: Props) {
  // hasOwnProperty so names like "constructor" don't resolve to Object.prototype members
  const Icon = Object.prototype.hasOwnProperty.call(ICON_MAP, iconName) ? ICON_MAP[iconName] : MoreHorizontal;
  return <Icon size={size} style={{ color }} />;
}
