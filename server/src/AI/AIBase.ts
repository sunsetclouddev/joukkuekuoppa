import { Card, GameState } from '../../../common';

// To create an AI:
// a) create a class that implements the following AIBase interface, and
// b) add an object of the class to the AIPrograms array in AI.ts.

export interface AIBase
{
  // Return the name of the AI.
  // Keep the name fairly short (e.g. less than 20 characters) as it will be used in the UI.
  GetName(): string;

  // Given a player and the current game state, return a subset of cards from
  // the player's hand that is a valid play for the game state situation.
  GetGroupToPlay(playerID: number, gameState: GameState): Card[];

  // Given a player and the current game state, in a handover scenario where the player
  // needs to hand out their highest value card, return the card that will be handed out.
  GiveHighestCardAway(playerID: number, gameState: GameState): Card;

  // Given a player and the current game state, in a handover scenario where the player
  // needs to hand out any one of their cards, return the card that will be handed out.
  GiveAnyCardAway(playerID: number, gameState: GameState): Card;

  // Given a player and the current game state, in a handover scenario where the player
  // will receive a card from the two options on the table ('handoverCard1' and
  // 'handoverCard2' in game state), return 'true' to receive 'handoverCard1' or
  // 'false' to receive 'handoverCard2'.
  ReceiveCard(playerID: number, gameState: GameState): boolean;
}
