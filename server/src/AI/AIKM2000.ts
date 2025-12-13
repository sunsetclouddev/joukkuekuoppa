import { Card, CardToString, GameState, Rules } from '../../../common';

import { SelectIndex } from '../Random';

import { AIBase } from './AIBase';

import { GetHighestValueResolvedWildCardVariation, GetValidVariations, GetExtremalValueCards,
  GetPlayerThatPlayedLastGroupIfThePlayerIsNotDone, ArePlayersInSameTeam } from './AIUtilities';

type Goal =
{
  readonly name: string;
  readonly priority: number;
  readonly play: Card[];
}

function GetPartitions(cards: Card[]): Card[][][]
{
  if (cards.length === 0)
    return [];

  const card = cards[0];

  if (cards.length === 1)
    return [[[card]]];

  const subPartitions = GetPartitions(cards.slice(1));

  let result : Card[][][] = [];
  for (const subPartition of subPartitions)
  {
    // add as its own partition
    result.push([[card], ...subPartition]);

    // add as part of existing partitions
    for (let i = 0; i < subPartition.length; i++)
    {
      let subResult = [...subPartition];
      subResult[i] = [card, ...subResult[i]];
      result.push(subResult);
    }
  }

  return result;
}

function GetValidPartitions(cards: Card[]): Card[][][]
{
  let result: Card[][][] = [];

  const partitions = GetPartitions(cards);
  for (const partition of partitions)
  {
    const valid = partition.reduce(
      (validity, group) => { return (validity && (Rules.IdentifyGroup(GetHighestValueResolvedWildCardVariation(group)) !== -1)); },
      true);

    if (valid)
      result.push(partition);
  }

  return result;
}

function Clamp(value: number, low: number, high: number)
{
  return Math.min(Math.max(low, value), high);
}

function LikelyhoodOfWinningTrick(group: Card[], highestAvailableValue: number): number
{
  const resolvedCards = GetHighestValueResolvedWildCardVariation(group);

  const highValue = group.length > 0 ? Rules.GetComparisonValue(GetExtremalValueCards(resolvedCards)[1]) : 0;

  const valueFactor = [1.0, 0.9, 0.7, 0.0][Clamp(highestAvailableValue - highValue, 0, 3)];

  let identityFactor = 0.0;
  switch (Rules.IdentifyGroup(resolvedCards))
  {
    case 1: identityFactor = [0.95, 0.7, 0.1, 0.0][Clamp(4 - group.length, 0, 3)]; break;
    case 2: identityFactor = [0.99, 0.9, 0.7, 0.3, 0.0][Clamp(6 - group.length, 0, 4)]; break;
    case 3: identityFactor = 0.95; break;
    case 4: identityFactor = 1.0; break;
    default: // nop
  }

  return Math.max(valueFactor, identityFactor);
}

function SameGroupAndLength(group1: Card[], group2: Card[]): boolean
{
  return ((group1.length === group2.length) &&
    (Rules.IdentifyGroup(GetHighestValueResolvedWildCardVariation(group1)) === Rules.IdentifyGroup(GetHighestValueResolvedWildCardVariation(group2))));
}

function CalculatePriceOfPartition(partition: Card[][], highestAvailableValue: number): number
{
  const threshold = 0.7;

  const goodGroups = partition.filter((group: Card[]) => (LikelyhoodOfWinningTrick(group, highestAvailableValue) >= threshold));
  const badGroups = partition.filter((group: Card[]) => (LikelyhoodOfWinningTrick(group, highestAvailableValue) < threshold));

  let result = 0.0;

  for (const group of goodGroups)
  {
    result += (1.0 - LikelyhoodOfWinningTrick(group, highestAvailableValue));
  }

  for (const group of badGroups)
  {
    const goodAmount = goodGroups.reduce((count, element) => { return SameGroupAndLength(group, element) ? count + 1 : count; }, 0);
    const badAmount = badGroups.reduce((count, element) => { return SameGroupAndLength(group, element) ? count + 1 : count; }, 0);

    result += (1.0 - LikelyhoodOfWinningTrick(group, highestAvailableValue)) * ((goodAmount >= badAmount) ? 0.5 : 1.0);
  }

  return result;
}

function DetermineCardWithMinimumPriceOfRemainingGroup(iteratedGroup: Card[], wholeGroup: Card[]): [Card, number]
{
  let selectedCard = new Card();
  let minPrice = 10;

  for (const card of iteratedGroup)
  {
    let price = 10;

    const groupWithoutSpecificCard = wholeGroup.filter((c: Card) => (!Card.AreSame(card, c)));
    const validPartitions = GetValidPartitions(groupWithoutSpecificCard);

    for (const partition of validPartitions)
      price = Math.min(price, CalculatePriceOfPartition(partition, 17));

    if (price < minPrice)
    {
      selectedCard = card;
      minPrice = price;
    }
  }

  return [selectedCard, minPrice];
}

function SelectFromGoals(goals: Goal[]): Card[]
{
  // for testing purposes
  /*
  for (const goal of goals)
    console.log(goal.name + ' ' + goal.priority + ' ' + goal.play.map(CardToString).join(' '));
  */

  const weights = goals.map((goal: Goal) => goal.priority);

  const index = SelectIndex(weights);

  return goals[index].play;
}

function CalculateHighestAvailableValue(gameState: GameState): number
{
  let values = [0, 0, 0, ...Array(13).fill(4), 1, 1];

  for (const playedCardGroup of [...gameState.discardPile, ...gameState.playedCards])
    for (const card of playedCardGroup.cards)
      values[Rules.GetComparisonValue(card)] -= 1;

  for (let i = 17; i >= 3; i--)
    if (values[i] > 0)
      return i;

  return 0;
}

export class AIKM2000 implements AIBase
{
  public GetName(): string
  {
    return "KuoppaMaster2000";
  }

  public GetGroupToPlay(playerID: number, gameState: GameState): Card[]
  {
    const highestAvailableValue = CalculateHighestAvailableValue(gameState);

    const currentHand = gameState.players[playerID].hand;
    const existingGroup = gameState.playedCards.length > 0 ? gameState.playedCards[gameState.playedCards.length - 1].cards : [];

    // find a play candidate

    let minPriceOfPartitionCurrent = 10;
    for (const partition of GetValidPartitions(currentHand))
      minPriceOfPartitionCurrent = Math.min(minPriceOfPartitionCurrent, CalculatePriceOfPartition(partition, highestAvailableValue));

    let candidatePrice = 10;
    let candidate: Card[] = [];

    const possibilities = GetValidVariations(currentHand, existingGroup);
    for (const possibility of possibilities)
    {
      let handCopy = [...currentHand];
      possibility.forEach((card) => { handCopy = handCopy.filter((c : Card) => { return (!Card.AreSame(c, card)); }); });

      let minPriceOfPartitionCopy = handCopy.length > 0 ? 10 : 0;
      for (const partition of GetValidPartitions(handCopy))
        minPriceOfPartitionCopy = Math.min(minPriceOfPartitionCopy, CalculatePriceOfPartition(partition, highestAvailableValue));

      const priceOfPossibility = CalculatePriceOfPartition([possibility], highestAvailableValue);

      const price = minPriceOfPartitionCopy + priceOfPossibility;

      const possibilityMinValue = possibility.length > 0 ? Rules.GetComparisonValue(GetExtremalValueCards(possibility)[0]) : 0;
      const candidateMinValue = candidate.length > 0 ? Rules.GetComparisonValue(GetExtremalValueCards(candidate)[0]) : 0;

      if (((Math.abs(price - candidatePrice) < 0.01) && (possibilityMinValue < candidateMinValue)) || (price < candidatePrice))
      {
        candidatePrice = price;
        candidate = possibility;
      }
    }

    // if there is no existing group, must play the candidate

    if (existingGroup.length === 0)
      return candidate;

    // calculate play per goal and select one of them

    let goals: Goal[] = [];

    const play = (candidatePrice < (minPriceOfPartitionCurrent + 0.01));

    const winPlay = play ? candidate : [];
    const winScore = play ? (1.0 - candidatePrice * 0.1) : 0.5;

    goals.push({ name: 'win', priority: winScore, play: winPlay });

    const playerWhoPlayedLastGroup = GetPlayerThatPlayedLastGroupIfThePlayerIsNotDone(gameState);

    if ((playerWhoPlayedLastGroup !== -1) && (!ArePlayersInSameTeam(playerID, playerWhoPlayedLastGroup)) && (candidate.length > 0))
    {
      const sabotageScore = 1.0 - (0.1 * (gameState.players[playerWhoPlayedLastGroup].hand.length - 1));
      goals.push({ name: 'sabotage', priority: sabotageScore, play: candidate });
    }

    if ((playerWhoPlayedLastGroup !== -1) && ArePlayersInSameTeam(playerID, playerWhoPlayedLastGroup))
    {
      goals.push({ name: 'help', priority: 5.0, play: [] });
    }

    return SelectFromGoals(goals);
  }

  public GiveHighestCardAway(playerID: number, gameState: GameState): Card
  {
    const currentHand = gameState.players[playerID].hand;

    const values = currentHand.map((card: Card) => Rules.GetComparisonValue(card));
    const maxValue = Math.max(...values);

    const highestCards = currentHand.filter((card: Card, index: number) => { return (values[index] === maxValue); });

    const [card, _] = DetermineCardWithMinimumPriceOfRemainingGroup(highestCards, currentHand);

    return card;
  }

  public GiveAnyCardAway(playerID: number, gameState: GameState): Card
  {
    const currentHand = gameState.players[playerID].hand;

    const [card, _] = DetermineCardWithMinimumPriceOfRemainingGroup(currentHand, currentHand);

    return card;
  }

  public ReceiveCard(playerID: number, gameState: GameState): boolean
  {
    const currentHand = gameState.players[playerID].hand;

    let minPrice = 10;
    let selection = true;

    for (const which of [true, false])
    {
      const withSelection = [...currentHand, (which ? gameState.handoverCard1 : gameState.handoverCard2)];

      const [_, price] = DetermineCardWithMinimumPriceOfRemainingGroup(withSelection, withSelection);

      if (price < minPrice)
      {
        minPrice = price;
        selection = which;
      }
    }

    return selection;
  }
}
