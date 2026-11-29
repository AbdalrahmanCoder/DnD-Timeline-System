import React from 'react';
import { Crown, MapPin, Shield, Sparkles, User } from 'lucide-react';
import type { Tag, TagCategory } from '../types';

export function CategoryIcon({
  category,
  className = 'w-3.5 h-3.5',
  style,
}: {
  category: TagCategory;
  className?: string;
  style?: React.CSSProperties;
}) {
  switch (category) {
    case 'major':
      return <Crown className={className} style={style} />;
    case 'character':
      return <User className={className} style={style} />;
    case 'region':
      return <MapPin className={className} style={style} />;
    case 'faction':
      return <Shield className={className} style={style} />;
    case 'theme':
      return <Sparkles className={className} style={style} />;
  }
}

interface TagPillProps {
  tag: Tag;
  active?: boolean;
  size?: 'xs' | 'sm';
  count?: number;
  onClick?: (e: React.MouseEvent) => void;
  title?: string;
}

export const TagPill: React.FC<TagPillProps> = ({
  tag,
  active = false,
  size = 'xs',
  count,
  onClick,
  title,
}) => {
  const baseClasses =
    size === 'sm'
      ? 'px-2.5 py-1 text-xs gap-1.5'
      : 'px-2 py-0.5 text-[11px] gap-1';

  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? `${tag.name} (${tag.category})`}
      style={{
        borderColor: active ? tag.color : `${tag.color}40`,
        backgroundColor: active ? `${tag.color}28` : `${tag.color}14`,
        color: active ? '#fff8eb' : '#dfd8c8',
      }}
      className={`inline-flex items-center rounded-full border font-medium transition-all ${baseClasses} ${
        onClick
          ? 'cursor-pointer hover:brightness-125 active:scale-[0.98]'
          : 'cursor-default'
      }`}
    >
      {tag.imageUrl ? (
        <img
          src={tag.imageUrl}
          alt={tag.name}
          className={`${
            size === 'sm' ? 'w-4 h-4' : 'w-3.5 h-3.5'
          } rounded-full object-cover shrink-0`}
        />
      ) : (
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: tag.color }}
        />
      )}
      <span className="truncate max-w-[160px]">{tag.name}</span>
      {typeof count === 'number' && (
        <span className="font-mono-num text-[10px] opacity-70 ml-0.5">{count}</span>
      )}
    </button>
  );
};
