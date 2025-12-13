import * as C from './Constants';

// @note: Not using 'export default' here or in other places where there is only one export,
// due to reasons given e.g. in here: https://basarat.gitbook.io/typescript/main-1/defaultisbad

export class GameSettings
{
  // list of available AIs
  private _aiProgramNames: string[];

  // for each player, AI name for a player that is driven by AI, empty string otherwise
  private _aiPlayers: string[];

  // 'true' if all cards should be sent face up to all players (for e.g. testing or teaching purposes)
  private _openCards: boolean;

  public get aiProgramNames(): string[] { return this._aiProgramNames; }
  public get aiPlayers(): string[] { return this._aiPlayers; }
  public get openCards(): boolean { return this._openCards; }

  public set aiPlayers(s: string[]) { this._aiPlayers = s; }
  public set openCards(b: boolean) { this._openCards = b; }

  constructor(AIProgramNames?: string[])
  {
    this._aiProgramNames = AIProgramNames ?? [];
    this._aiPlayers = [];
    this._aiPlayers.push('');
    for (let i = 1; i < C.players; i++)
      this._aiPlayers.push((this._aiProgramNames.length > 0) ? this._aiProgramNames[0] : '');

    this._openCards = false;
  }

  public IsAIPlayer(n: number) : boolean { return ((n >= 0) && (n < C.players) && (this._aiPlayers[n] !== '')); }
  public GetPlayerAIProgramName(n: number) : string { return ((n >= 0) && (n < C.players)) ? this._aiPlayers[n] : ''; }
  public PlayingWithOpenCards() : boolean { return this._openCards; }
}
