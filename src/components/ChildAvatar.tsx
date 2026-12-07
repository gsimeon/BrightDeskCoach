import { useState } from 'react';
import { STUDIO_IMAGES } from '../data/avatars';

interface ChildAvatarProps {
  avatarKey: string;
  name: string;
  className?: string;
}

export function ChildAvatar({ avatarKey, name, className = 'w-20 h-20' }: ChildAvatarProps) {
  const [failed, setFailed] = useState(false);
  const src = STUDIO_IMAGES[avatarKey] || STUDIO_IMAGES.coach;
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (failed || !src) {
    return (
      <div
        className={`${className} rounded-2xl bg-gradient-to-br from-sky-100 via-white to-amber-50 border border-slate-200 flex items-center justify-center shrink-0`}
        aria-label={name}
      >
        <span className="font-display font-bold text-slate-700 text-xl">{initials}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${name} studio portrait`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} rounded-2xl object-cover border border-slate-200 bg-slate-50 shrink-0`}
    />
  );
}
