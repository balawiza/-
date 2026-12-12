import React from 'react';
import type { Match } from '../types';
import { ClubCrest } from './ClubCrest';

interface MatchCardProps {
  match: Match;
  onSelect: (match: Match) => void;
}

export const MatchCard: React.FC<MatchCardProps> = ({ match, onSelect }) => {
  const isFinished = match.status === 'منتهية';
  return (
    <button
      type="button"
      onClick={() => onSelect(match)}
      className="w-full text-right bg-white border border-neutral-200 rounded-md p-4 hover:border-neutral-900 transition-colors cursor-pointer flex flex-col gap-3"
    >
      <div className="w-full flex items-center justify-between text-xs text-neutral-500 border-b border-neutral-200 pb-2">
        <span className="truncate">
          {match.tournament_name || 'مباراة ودية'} · {match.round_name}
        </span>
        <span
          className={`px-2 py-0.5 text-[11px] font-bold rounded border whitespace-nowrap shrink-0 ${
            isFinished
              ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
              : 'bg-neutral-100 text-neutral-800 border-neutral-300'
          }`}
        >
          {match.status}
        </span>
      </div>

      <div className="w-full grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex items-center justify-center sm:justify-start gap-2.5 font-extrabold text-sm">
          <ClubCrest shortName={match.home_short} logoData={match.home_logo} featured size="sm" />
          <span>{match.home_name}</span>
        </div>

        <div
          className={`px-3.5 py-1.5 rounded font-mono-num text-center min-w-[76px] font-black ltr-inline ${
            isFinished ? 'bg-[#0A0A0A] text-white text-base' : 'bg-neutral-200 text-[#0A0A0A] text-xs'
          }`}
        >
          {isFinished ? `${match.home_score ?? 0} - ${match.away_score ?? 0}` : 'VS'}
        </div>

        <div className="flex items-center justify-center sm:justify-end gap-2.5 font-extrabold text-sm">
          <span className="sm:order-1 order-2">{match.away_name}</span>
          <div className="sm:order-2 order-1">
            <ClubCrest shortName={match.away_short} logoData={match.away_logo} featured={false} size="sm" />
          </div>
        </div>
      </div>

      <div className="w-full flex items-center justify-between text-xs text-neutral-500">
        <span>{match.venue ? `الملعب: ${match.venue}` : 'ملعب رسمي'}</span>
        <span className="font-mono-num ltr-inline">{match.match_date}</span>
      </div>
    </button>
  );
};
