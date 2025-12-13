import { Card, PlayerStatus, GameState, Rules } from '../../../common';

import { AIBase } from './AIBase';

import { GetValidVariations, GetExtremalValueCards, GetPlayerThatPlayedLastGroupIfThePlayerIsNotDone, ArePlayersInSameTeam } from './AIUtilities';

function GetLeastValuablePossibleGroup(playerID: number, gameState: GameState): Card[]
{
  const currentHand = gameState.players[playerID].hand;
  const existingGroup = gameState.playedCards.length > 0 ? gameState.playedCards[gameState.playedCards.length - 1].cards : [];

  let candidate : Card[] = [];

  const variations = GetValidVariations(currentHand, existingGroup);
  for (const variation of variations)
  {
    // Use a very crude way to find the least valuable candidate variation: Check the minimal value card of the group.
    // @note: This obviously does not take all aspects into account. E.g. groups that use less wild cards could be preferred over
    // those that use more, straights could be preferred over straight flushes, and there are likely more scenarios like that.
    // However, these considerations are left to more advanced AIs.
    if ((candidate.length === 0) ||
      (Rules.GetComparisonValue(GetExtremalValueCards(variation)[0]) < Rules.GetComparisonValue(GetExtremalValueCards(candidate)[0])))
    {
      candidate = variation;
    }
  }

  return candidate;
}

export class AIBot implements AIBase
{
  public GetName(): string
  {
    return "Bot";
  }

  public GetGroupToPlay(playerID: number, gameState: GameState): Card[]
  {
    // do not play over teammate's group, unless teammate is done
    const playerWhoPlayedLastGroup = GetPlayerThatPlayedLastGroupIfThePlayerIsNotDone(gameState);

    if ((playerWhoPlayedLastGroup !== -1) && ArePlayersInSameTeam(playerID, playerWhoPlayedLastGroup))
      return [];

    // find the least valuable possible group to play
    // if none found, pass
    return GetLeastValuablePossibleGroup(playerID, gameState);
  }

  public GiveHighestCardAway(playerID: number, gameState: GameState): Card
  {
    const [lowCard, highCard] = GetExtremalValueCards(gameState.players[playerID].hand);
    return highCard;
  }

  public GiveAnyCardAway(playerID: number, gameState: GameState): Card
  {
    const [lowCard, highCard] = GetExtremalValueCards(gameState.players[playerID].hand);
    return lowCard;
  }

  public ReceiveCard(playerID: number, gameState: GameState): boolean
  {
    return (Rules.GetComparisonValue(gameState.handoverCard1) > Rules.GetComparisonValue(gameState.handoverCard2));
  }
}
