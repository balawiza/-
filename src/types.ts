export type UserRole = 'admin' | 'moderator' | 'manager' | 'member';
export type VerificationStatus = 'pending' | 'verified' | 'rejected' | 'suspended';

export interface User {
  id: number;
  username: string;
  display_name: string;
  roblox_username: string;
  email: string;
  role: UserRole;
  club_id: number | null;
  is_active: number;
  created_at?: string;
}

export interface Club {
  id: number;
  name: string;
  short_name: string;
  logo_data: string | null;
  city: string;
  manager_name: string;
  coach_name: string;
  stadium: string;
  founded_year: number;
  description: string;
  formation: string;
  owner_user_id: number | null;
  owner_username?: string | null;
  owner_display_name?: string | null;
  verification_status: VerificationStatus;
  rejection_reason: string;
  verified_at: string | null;
  created_at: string;
  is_featured: number;
  matches_played: number;
  wins: number;
  draws: number;
  losses: number;
  goals_for: number;
  goals_against: number;
  trophies: number;
  player_count?: number;
}

export interface Player {
  id: number;
  name: string;
  roblox_username: string;
  position: string;
  jersey_number: number;
  current_club_id: number | null;
  current_club_name?: string | null;
  current_club_short?: string | null;
  current_club_logo?: string | null;
  current_club_verified?: number;
  is_starter: number;
  tactical_slot: string;
  bio: string;
  previous_clubs: string;
  appearances: number;
  goals: number;
  assists: number;
  clean_sheets: number;
  rating: number | null;
  created_at?: string;
}

export interface TournamentStanding {
  id: number;
  tournament_id: number;
  group_name: string;
  club_id: number;
  club_name: string;
  club_short: string;
  club_logo: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface MatchEvent {
  minute: string;
  team: 'home' | 'away';
  player: string;
  assist: string;
  type: string;
}

export interface MatchLineup {
  formation?: string;
  players?: string[];
}

export interface MatchStats {
  possessionHome?: number;
  possessionAway?: number;
  shotsHome?: number;
  shotsAway?: number;
  onTargetHome?: number;
  onTargetAway?: number;
  cornersHome?: number;
  cornersAway?: number;
  yellowHome?: number;
  yellowAway?: number;
}

export interface Match {
  id: number;
  tournament_id: number | null;
  tournament_name?: string | null;
  round_name: string;
  stage: string;
  home_club_id: number;
  away_club_id: number;
  home_name: string;
  home_short: string;
  home_logo: string | null;
  away_name: string;
  away_short: string;
  away_logo: string | null;
  home_score: number | null;
  away_score: number | null;
  match_date: string;
  status: string;
  venue: string;
  home_lineup: string;
  away_lineup: string;
  stats: string;
  events: string;
}

export interface Tournament {
  id: number;
  name: string;
  season: string;
  type: string;
  status: string;
  champion_club_id: number | null;
  champion_name?: string | null;
  champion_short?: string | null;
  champion_logo?: string | null;
  description: string;
  start_date: string;
  standings: TournamentStanding[];
  matches: Match[];
}

export interface Transfer {
  id: number;
  player_id: number;
  player_name: string;
  roblox_username: string;
  position: string;
  from_club_id: number | null;
  to_club_id: number | null;
  from_club_name?: string | null;
  from_club_short?: string | null;
  to_club_name?: string | null;
  to_club_short?: string | null;
  transfer_type: string;
  fee: string;
  transfer_date: string;
  status: string;
  requested_by_user_id: number | null;
  requested_by_name?: string | null;
  notes: string;
}

export interface NewsArticle {
  id: number;
  title: string;
  category: string;
  summary: string;
  content: string;
  club_id: number | null;
  club_name?: string | null;
  club_verified?: number;
  author_user_id?: number | null;
  author_name: string;
  published_at: string;
  is_featured: number;
}

export interface HomeData {
  latestNews: NewsArticle[];
  featuredClubs: Club[];
  latestTransfers: Transfer[];
  upcomingMatches: Match[];
  recentResults: Match[];
  champions: Tournament[];
  counts: {
    clubs: number;
    players: number;
    matches: number;
    tournaments: number;
  };
}
