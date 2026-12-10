export type Position = 'GK' | 'DEF' | 'MID' | 'FWD';
export type Formation = '4-4-2' | '4-3-3' | '5-3-2';
export type PlayStyle = 'Possession' | 'Counter-attack' | 'High press';
export type LegacyTempo = 'Defensive' | 'Balanced' | 'Attacking';
export type PlayerRole='Key player'|'Starter'|'Rotation'|'Squad';
export type Attributes = Record<'passing' | 'shooting' | 'tackling' | 'speed' | 'stamina' | 'composure', number>;
export interface PotentialRange { min:number; max:number }
export interface PlayerContract {
  weeklyWage:number;endSeason:number;role:PlayerRole;
  attemptsSeason:number;attempts:number;talksClosedUntilSeason?:number;leaveAtExpiry?:boolean;
}
export interface PlayerSeasonStats {
  season:number;clubId:string;clubName:string;appearances:number;goals:number;assists:number;
  averageRating:number;ratingTotal:number;yellowCards:number;redCards:number;playerOfMatch:number;cleanSheets:number;
}
export interface Player extends Attributes {
  id: number; name: string; position: Position; subPosition: string; age: number;
  overall: number; potential: number; injury: number; ban: number; history: number[];
  joinedSeason?:number;
  contract:PlayerContract;seasonStats:PlayerSeasonStats[];
  academyGraduate?:boolean;
  wonderkidGem?:boolean;
  wonderkidDiscovered?:boolean;
  onLoan?:boolean;
  potentialRange?:PotentialRange;
}
export interface AcademyCandidate extends Player {
  potentialRange:PotentialRange;
  scouted:boolean;
}
export interface AcademyPlayer extends Player {
  potentialRange:PotentialRange;
  scouted:boolean;
  keptThroughSeason?:number;
}
export type LoanPlayingTime='High'|'Regular'|'Medium'|'Low';
export type LoanSource='academy'|'first_team';
export interface LoanOffer { clubId:string; playingTime:LoanPlayingTime }
export interface LoanOfferSet { playerId:number; source:LoanSource; offers:LoanOffer[] }
export interface LoanRecord {
  playerId:number; source:LoanSource; clubId:string; playingTime:LoanPlayingTime;
  season:number; appearances:number; ratingTrend:number[];
}
export interface YouthAcademy {
  level:number; players:AcademyPlayer[]; candidates:AcademyCandidate[];
  intakeSeason:number|null; signedThisIntake:number;
  offers:LoanOfferSet[]; loans:LoanRecord[];
}
export interface Club {
  id: string; name: string; squad: Player[]; formation: Formation; style: PlayStyle;
  lineup: (number | null)[]; fanInterest: number; division: number;
}
export interface TableRow {
  clubId: string; p: number; w: number; d: number; l: number; gf: number; ga: number; pts: number;
}
export interface Fixture { homeId: string; awayId: string }
export type ChanceType='open_play'|'through_ball'|'cross'|'set_piece'|'counter_attack'|'pressing_turnover';
export interface ChanceData {
  attackerId:number; assisterId?:number; goalkeeperId?:number;
  danger?:number;
  type:ChanceType; outcome:'goal'|'save'|'wide'|'blocked';
}
export interface MatchEvent {
  minute: number; type: 'goal' | 'yellow' | 'red' | 'sub' | 'save' | 'wide' | 'blocked' | 'injury';
  clubId: string; playerId: number; text: string; assistId?: number;
  chance?:ChanceData;
  replacedPlayerId?:number;
  playerName?:string;assistName?:string;replacedPlayerName?:string;
}
export interface PlayerMatchStats {
  playerId: number; goals: number; assists: number; yellow: number; red: boolean; rating: number;
  playerOfMatch?:boolean;
  playerName?:string;
  academyGraduate?:boolean; wonderkidGem?:boolean; wonderkidDiscovered?:boolean;
}
export interface MatchResult extends Fixture {
  homeGoals: number; awayGoals: number; homeShots: number; awayShots: number;
  homeSOT: number; awaySOT: number; homePossession: number; homeCorners: number; awayCorners: number;
  homeFouls: number; awayFouls: number; events: MatchEvent[];
  homePlayers: PlayerMatchStats[]; awayPlayers: PlayerMatchStats[];
  possessions?:{home:number;away:number};
  homeLateInjuryRisk?:number;awayLateInjuryRisk?:number;
}
export interface MatchEngineState extends Fixture {
  homeBonus:number;
  nextMinute:number;
  activePlayerIds:{home:number[];away:number[]};
  usedPlayerIds:{home:number[];away:number[]};
  playerStats:{home:PlayerMatchStats[];away:PlayerMatchStats[]};
  homeGoals:number;awayGoals:number;homeShots:number;awayShots:number;
  homeSOT:number;awaySOT:number;homePossession:number;
  homeCorners:number;awayCorners:number;homeFouls:number;awayFouls:number;
  possessions:{home:number;away:number};
  substitutionsUsed:{home:number;away:number};
  events:MatchEvent[];
}
export interface PendingRoundState {
  stage:'firstHalfPlayback'|'halftime';
  before:MatchResult[];
  match:MatchEngineState;
  originalChoices?:PreMatchChoices;
}
export interface PreMatchChoices {
  clubId:string;formation:Formation;style:PlayStyle;lineup:(number|null)[];
}
export interface HalfTimeChoices {
  formation?:Formation;
  style?:PlayStyle;
  substitutions?:{outId:number;inId:number}[];
}
export type SideObjectiveKind='academy_appearances'|'positive_cash'|'stadium_occupancy'|'young_signings'|'clean_sheets';
export interface SeasonObjective {
  id:string;kind:'position'|SideObjectiveKind;title:string;target:number;progress:number;completed:boolean;
}
export interface SeasonObjectives {
  season:number;main:SeasonObjective;side:SeasonObjective;
}
export interface ObjectiveReview {
  main:SeasonObjective;side:SeasonObjective;
  mainCashReward:number;mainFanChange:number;sideCashReward:number;sideFanChange:number;
}
export interface LedgerEntry { season: number; round: number; description: string; amount: number }
export interface MarketPlayer { player: Player; price: number; clubId?:string }
export interface Offer { id: number; clubId: string; amount: number }
export interface Listing { playerId: number; offers: Offer[]; maxOffers: number; askingPrice?:number }
export type TransferWindow='summer'|'january';
export type TransferBidStatus='waiting'|'countered'|'contract talks'|'rejected'|'completed'|'collapsed'|'expired';
export interface TransferBid {
  id:number;playerId:number;clubId:string;amount:number;season:number;window:TransferWindow;
  submittedRound:number;attempt:number;status:TransferBidStatus;counterAmount?:number;
  agreedAmount?:number;termsAttempts?:number;termsClosed?:boolean;
}
export type IncomingBidStatus='waiting'|'countered'|'accepted'|'rejected'|'expired';
export interface IncomingBid {
  id:number;playerId:number;clubId:string;amount:number;season:number;window:TransferWindow;
  submittedRound:number;status:IncomingBidStatus;counterAmount?:number;
}
export interface PreContract {
  playerId:number;fromClubId:string;toClubId:string;season:number;
  weeklyWage:number;length:number;role:PlayerRole;source:'player'|'ai';
}
export interface SeasonSummary {
  season: number; division: number; position: number; cash: number; averageAge: number;
  goals: number; games: number; homeWins: number; draws: number; awayWins: number;
  retired: number; operatingNet: number; outcome: string;
  totalIncome: number; totalWages: number; topAiClubs: AiClubSnapshot[];
  divisionStats: { division: number; games: number; goals: number }[];
  aiClubs: AiClubSnapshot[];
  clubOverall?:number;prizeMoney:number;promotionBonus:number;debtWarning:boolean;forcedSale:string|null;forcedSaleAmount:number;
  objectiveReview?:ObjectiveReview;
}
export interface AiClubSnapshot { clubId: string; name: string; division: number; overall: number }
export interface MatchTotals { goals: number; games: number; homeWins: number; draws: number; awayWins: number }
export interface SeasonTotals extends MatchTotals { operatingNet: number; totalIncome: number; totalWages: number }
export interface DivisionState { division: number; table: TableRow[]; schedule: Fixture[][]; totals: MatchTotals }
export interface GameState {
  version: 5; rng: number; nextId: number; ownClubId: string; clubs: Club[];
  season: number; round: number; division: number; cash: number; progressIndex: number; facilities:string[];
  leagues: DivisionState[]; market: MarketPlayer[]; listings: Listing[];freeAgents:Player[];shortlist:number[];
  transferBids:TransferBid[];incomingBids:IncomingBid[];preContracts:PreContract[];
  ledger: LedgerEntry[]; lastMatch: MatchResult | null; lastRound: MatchResult[];
  pendingRound?:PendingRoundState;
  academy:YouthAcademy;
  objectives:SeasonObjectives;
  summaries: SeasonSummary[]; totals: SeasonTotals;
  aiQualityTargets?:number[];
  aiTransfers?:{season:number;clubId:string;playerId:number;replacedId?:number;reason:'vacancy'|'signing'|'market'}[];
  debtWarning?:boolean;
}
export type LegacyPlayer=Omit<Player,'contract'|'seasonStats'>&{contract?:PlayerContract;seasonStats?:PlayerSeasonStats[]};
export type LegacyGameState = Omit<GameState,'version'|'facilities'|'leagues'|'clubs'|'totals'|'summaries'|'objectives'|'academy'|'freeAgents'|'shortlist'|'market'|'transferBids'|'incomingBids'|'preContracts'> & {
  version: 2; clubs: (Omit<Club,'division'|'style'|'squad'> & {squad:LegacyPlayer[];tempo:LegacyTempo})[];
  market:{player:LegacyPlayer;price:number}[];
  table: TableRow[]; schedule: Fixture[][];
  totals: Omit<SeasonTotals,'totalIncome'|'totalWages'>;
  summaries: Omit<SeasonSummary,'totalIncome'|'totalWages'|'topAiClubs'|'divisionStats'|'aiClubs'|'prizeMoney'|'promotionBonus'|'debtWarning'|'forcedSale'|'forcedSaleAmount'>[];
};
export type Random = () => number;
